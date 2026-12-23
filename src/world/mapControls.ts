// 地圖式鏡頭操作（2026-12-22 使用者：要跟 Google 地圖一樣絲滑地放大、縮小、旋轉）。
// 不用現成的 camera-controls：它是「繞著一個點轉」的模型，平移、縮放時手指底下的地面會滑走，放手也沒有慣性。
//
//  - 平移：按下去那一點的地面黏在手指／游標底下，放手後照甩的速度滑一段再停
//  - 滾輪、觸控板：往游標那一點平滑縮放（游標底下的地面不動）
//  - 兩指：捏合縮放＋轉動，兩指之間那一點的地面跟著手指走；兩指一起上下滑＝傾斜；放手有慣性
//  - 點兩下放大、點兩下按住上下滑＝單手縮放、兩指輕點一下縮小
//  - 右鍵拖曳／Ctrl、Shift＋左鍵拖曳：轉向、傾斜
//  - 飛行：距離遠的時候先拉高再降落，隨時可以用手打斷
//
// 鏡頭姿勢＝看的點 target ＋ 距離 dist ＋ 方位 az（0＝從南往北看）＋ 仰角 pol（0＝正上方往下看）。

import * as THREE from 'three';

export interface MapControlsHooks {
  /** (x, z) 的地面高度（場景座標）；島外回傳 null */
  ground: (x: number, z: number) => number | null;
  /** 鏡頭在 (x, z) 不能低於的高度（建築屋頂往外、往上各留 1 公尺）；附近沒有建築回傳 -Infinity */
  solid: (x: number, z: number) => number;
  minDist: () => number;
  maxDist: () => number;
  /** 把看的點限制在島的範圍內（直接改 t） */
  clampTarget: (t: THREE.Vector3, dist: number) => void;
  /** 點兩下：有標籤就飛過去並回傳 true；空地回傳 false（改成放大一倍） */
  onDoubleTap: (x: number, y: number) => boolean;
  /** 使用者開始平移（用來取消跟隨動物） */
  onPan: () => void;
  reduced: () => boolean;
}

const MIN_POL = 0.02, MAX_POL = 1.5;
const WHEEL_TAU = 0.085, TURN_TAU = 0.06, GLIDE_TAU = 0.32;
const TAP_MS = 280, DOUBLE_MS = 330, TAP_PX = 10;

const clamp = THREE.MathUtils.clamp;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

interface Ptr { x: number; y: number; type: string }
type Mode = 'none' | 'pan' | 'turn' | 'pinch' | 'tilt' | 'dragZoom';

export class MapControls {
  readonly target = new THREE.Vector3();
  dist = 100;
  az = 0;
  pol = 0.9;

  // 還沒走完的平滑量
  private zoomLeft = 0; // log(距離) 還要變多少
  private zoomAnchor = new THREE.Vector3();
  private zoomTau = WHEEL_TAU;
  private azLeft = 0;
  private polLeft = 0;
  private glide = new THREE.Vector3(); // 平移慣性（單位／秒）
  private flight: null | { t: number; dur: number; a: number[]; b: number[]; hump: number } = null;

  private ptrs = new Map<number, Ptr>();
  private mode: Mode = 'none';
  private grab = new THREE.Vector3();
  private samples: Array<{ t: number; x: number; z: number; l: number }> = [];
  private down = { x: 0, y: 0, t: 0, multi: false, moved: false };
  private lastTap = { x: 0, y: 0, t: -1e9 };
  private pinch = { d: 1, ang: 0, x: 0, y: 0, d0: 1, turn: 0, turning: false, moved: 0, t: 0, ya: 0, yb: 0, xa: 0, xb: 0, decided: false };
  private off: Array<() => void> = [];

  private ray = new THREE.Raycaster();
  private v = new THREE.Vector3();
  private n2 = new THREE.Vector2();

  constructor(private cam: THREE.PerspectiveCamera, private el: HTMLElement, private h: MapControlsHooks) {
    el.style.touchAction = 'none';
    el.style.cursor = 'grab';
    const on = <K extends keyof HTMLElementEventMap>(t: HTMLElement | Window, k: K, f: (e: HTMLElementEventMap[K]) => void, o?: AddEventListenerOptions) => {
      t.addEventListener(k, f as EventListener, o);
      this.off.push(() => t.removeEventListener(k, f as EventListener, o));
    };
    on(el, 'pointerdown', this.onDown);
    on(window, 'pointermove', this.onMove);
    on(window, 'pointerup', this.onUp);
    on(window, 'pointercancel', this.onCancel);
    on(el, 'wheel', this.onWheel, { passive: false });
    on(el, 'contextmenu', (e) => e.preventDefault());
    const blur = () => { this.ptrs.clear(); this.end(); };
    window.addEventListener('blur', blur);
    this.off.push(() => window.removeEventListener('blur', blur));
  }

  dispose() { this.off.forEach((f) => f()); this.el.style.cursor = ''; }

  // ───────────── 給外面呼叫 ─────────────

  /** 停在現在的位置（使用者一碰就打斷飛行與慣性） */
  stop() { this.zoomLeft = this.azLeft = this.polLeft = 0; this.glide.set(0, 0, 0); this.flight = null; }

  setLookAt(px: number, py: number, pz: number, tx: number, ty: number, tz: number, animate: boolean) {
    const d = this.v.set(px - tx, py - ty, pz - tz), dist = Math.max(0.004, d.length());
    this.flyTo({ x: tx, y: ty, z: tz, dist, az: Math.atan2(d.x, d.z), pol: Math.acos(clamp(d.y / dist, -1, 1)) }, animate);
  }

  flyTo(to: { x: number; y: number; z: number; dist: number; az: number; pol: number }, animate = true) {
    this.stop();
    const dist = Math.max(to.dist, 0.004), pol0 = clamp(to.pol, MIN_POL, MAX_POL);
    if (!animate || this.h.reduced()) {
      this.target.set(to.x, to.y, to.z); this.dist = dist; this.az = wrap(to.az); this.pol = pol0;
      this.lift(); this.okPose.set = false;
      this.apply();
      return;
    }
    const move = Math.hypot(to.x - this.target.x, to.z - this.target.z);
    const wide = Math.max(this.dist, dist);
    // 要去的地方在畫面外：中途先拉高，看得到兩邊再降落
    let hump = Math.max(0, Math.log((move * 0.75) / wide));
    // 降落的位置會卡在建築裡 → 仰角抬高到不會碰到；飛行途中會穿過建築 → 中途再拉高一點
    let pol = pol0;
    while (pol > 0.1 && this.sunk(to.x, to.y, to.z, dist, to.az, pol) > 0) pol -= 0.03;
    const da = wrap(to.az - this.az), t0 = this.target, L0 = Math.log(this.dist), L1 = Math.log(dist);
    const blocked = () => {
      for (let i = 1; i < 60; i++) {
        const u = i / 60, e = ease(u);
        if (this.sunk(t0.x + (to.x - t0.x) * e, t0.y + (to.y - t0.y) * e, t0.z + (to.z - t0.z) * e, Math.exp(L0 + (L1 - L0) * e + hump * Math.sin(Math.PI * u)), this.az + da * e, this.pol + (pol - this.pol) * e) > 0) return true;
      }
      return false;
    };
    for (let i = 0; i < 8 && blocked(); i++) hump += 0.15;
    const zoom = Math.abs(Math.log(dist / this.dist)), turn = Math.abs(wrap(to.az - this.az));
    const dur = clamp(0.55 + 0.28 * Math.min(4, move / wide) + 0.22 * zoom + 0.25 * turn + 0.3 * hump, 0.6, 2.4);
    this.flight = {
      t: 0, dur, hump,
      a: [this.target.x, this.target.y, this.target.z, Math.log(this.dist), this.az, this.pol],
      b: [to.x, to.y, to.z, Math.log(dist), this.az + wrap(to.az - this.az), pol],
    };
  }

  /** 縮放 k 倍（>1 拉遠）；沒給位置就以畫面中央為準 */
  zoomBy(k: number, x?: number, y?: number, tau = 0.12) {
    this.flight = null;
    if (x === undefined || y === undefined) this.zoomAnchor.copy(this.target);
    else this.pick(x, y, this.zoomAnchor);
    this.addZoom(Math.log(k), tau);
  }
  turnBy(dAz: number, dPol: number) { this.flight = null; this.azLeft += dAz; this.polLeft += dPol; }
  /** 轉正（北方朝上），也可以順便改傾斜 */
  faceNorth(pol = this.pol) { this.flyTo({ x: this.target.x, y: this.target.y, z: this.target.z, dist: this.dist, az: 0, pol }); }

  /** 跟隨：每一格把看的點往 (x, y, z) 靠過去，縮放、轉向照樣可以用 */
  private seen = new THREE.Vector3();
  private locked = false;
  follow(x: number, y: number, z: number, dt: number) {
    const p = this.seen, first = !this.locked, dx = x - p.x, dy = y - p.y, dz = z - p.z;
    p.set(x, y, z); this.locked = true;
    if (this.flight) { const b = this.flight.b; b[0] = x; b[1] = y; b[2] = z; return; }
    // 牠這一格走了多少，鏡頭就跟著走多少（動物很小、鏡頭很近，慢半拍就會跑出畫面）；剩下的差距再慢慢補
    if (!first) { this.target.x += dx; this.target.y += dy; this.target.z += dz; }
    const k = 1 - Math.exp(-dt / 0.18);
    this.target.x += (x - this.target.x) * k;
    this.target.y += (y - this.target.y) * k;
    this.target.z += (z - this.target.z) * k;
  }

  // ───────────── 不穿過建築 ─────────────

  /** 照目前的姿勢，鏡頭陷進建築（含 1 公尺安全距離）多深；0＝沒碰到 */
  private sunk(tx = this.target.x, ty = this.target.y, tz = this.target.z, dist = this.dist, az = this.az, pol = this.pol) {
    const s = Math.sin(pol) * dist, y = this.h.solid(tx + s * Math.sin(az), tz + s * Math.cos(az));
    return y === -Infinity ? 0 : Math.max(0, y - (ty + Math.cos(pol) * dist));
  }
  /** 上一個沒有碰到建築的姿勢 */
  private okPose = { x: 0, y: 0, z: 0, d: 100, az: 0, pol: 0.9, set: false };
  /**
   * 這一步會讓鏡頭鑽進建築 → 退回來：沿著「上一個安全姿勢 → 這個姿勢」找到最後一個還沒碰到的位置停住（就像撞到牆），
   * 平移時還可以沿著牆滑；縮放、轉動、慣性在這裡結束。
   */
  private keepOut() {
    const o = this.okPose, t = this.target;
    const save = () => { o.x = t.x; o.y = t.y; o.z = t.z; o.d = this.dist; o.az = this.az; o.pol = this.pol; o.set = true; };
    if (!o.set) { if (!this.sunk()) save(); else this.lift(); return; }
    const dAz = wrap(this.az - o.az), L = Math.log(this.dist / o.d);
    const n = { x: t.x - o.x, y: t.y - o.y, z: t.z - o.z, pol: this.pol - o.pol };
    const at = (u: number) => this.sunk(o.x + n.x * u, o.y + n.y * u, o.z + n.z * u, o.d * Math.exp(L * u), o.az + dAz * u, o.pol + n.pol * u);
    // 一步走太遠可能直接跳過整棟樓 → 沿路每 0.1 單位（1 公尺）檢查一次
    const far = Math.hypot(n.x, n.z) + Math.abs(this.dist - o.d) + (Math.abs(dAz) + Math.abs(n.pol)) * Math.max(this.dist, o.d);
    const m = Math.min(240, Math.max(1, Math.ceil(far / 0.1)));
    const s0 = at(0) + 1e-4; // 島在漂浮，屋頂可能自己頂上來一點：只擋「陷得更深」，往外退一定走得動
    let hit = 0;
    for (let i = 1; i <= m; i++) if (at(i / m) > s0) { hit = i; break; }
    if (!hit) { save(); return; }
    let lo = (hit - 1) / m, hi = hit / m;
    for (let i = 0; i < 6; i++) { const u = (lo + hi) / 2; if (at(u) > s0) hi = u; else lo = u; }
    const want = { x: t.x, z: t.z };
    t.set(o.x + n.x * lo, o.y + n.y * lo, o.z + n.z * lo);
    this.dist = o.d * Math.exp(L * lo); this.az = wrap(o.az + dAz * lo); this.pol = o.pol + n.pol * lo;
    // 沿著牆滑：剩下的平移量拆成兩個方向，走得通的那個照走
    if (Math.abs(L) < 1e-6 && Math.abs(dAz) < 1e-6) {
      const rx = want.x - t.x, rz = want.z - t.z, steps = Math.max(1, Math.ceil(Math.hypot(rx, rz) / 0.1));
      for (let i = 0; i < Math.min(steps, 80); i++) {
        if (!this.sunk(t.x + rx / steps, t.y, t.z)) t.x += rx / steps;
        else if (!this.sunk(t.x, t.y, t.z + rz / steps)) t.z += rz / steps;
        else break;
      }
    }
    if (L > 1e-6 && this.pol > 0.3) { // 拉遠時後面剛好是牆：邊往上升邊退，不會卡住縮不出去
      this.azLeft = this.polLeft = 0;
      if (this.sunk(t.x, t.y, t.z, this.dist, this.az, this.pol - 0.035) <= s0) this.pol -= 0.035;
      else if (this.mode === 'none' && this.zoomLeft > 0.02) { // 夾在兩棟樓中間，上下左右都動不了：直接飛到上面
        save();
        this.flyTo({ x: t.x, y: t.y, z: t.z, dist: this.dist * Math.exp(this.zoomLeft), az: this.az, pol: this.pol });
        return;
      }
    } else this.zoomLeft = this.azLeft = this.polLeft = 0;
    if (this.mode === 'none') this.glide.multiplyScalar(0.8);
    save();
  }
  /** 已經在建築裡面（飛行中途、跟著動物走）：把鏡頭抬高到屋頂上面 */
  private lift() { for (let i = 0; i < 60 && this.sunk() > 0 && this.pol > 0.06; i++) this.pol -= 0.03; }

  // ───────────── 每一格 ─────────────

  update(dt: number, following: boolean) {
    dt = Math.min(dt, 0.05);
    if (!following) this.locked = false;
    const f = this.flight;
    if (f) {
      f.t += dt;
      const u = Math.min(1, f.t / f.dur), e = ease(u), q = (i: number) => f.a[i] + (f.b[i] - f.a[i]) * e;
      this.target.set(q(0), q(1), q(2));
      this.dist = Math.exp(q(3) + f.hump * Math.sin(Math.PI * u));
      this.az = q(4); this.pol = q(5);
      if (u >= 1) { this.az = wrap(this.az); this.flight = null; }
      this.lift(); this.okPose.set = false;
      this.apply();
      return;
    }
    const step = (left: number, tau: number) => (Math.abs(left) < 1e-5 ? left : left * (1 - Math.exp(-dt / tau)));
    if (this.zoomLeft) {
      const s = step(this.zoomLeft, this.zoomTau);
      this.zoomLeft -= s;
      this.scaleAbout(following ? this.target : this.zoomAnchor, Math.exp(s));
    }
    if (this.azLeft) { const s = step(this.azLeft, TURN_TAU); this.azLeft -= s; this.az = wrap(this.az + s); }
    if (this.polLeft) { const s = step(this.polLeft, TURN_TAU); this.polLeft -= s; this.pol = clamp(this.pol + s, MIN_POL, MAX_POL); }
    if (this.mode === 'none' && this.glide.lengthSq() > 0) {
      this.target.addScaledVector(this.glide, dt);
      this.glide.multiplyScalar(Math.exp(-dt / GLIDE_TAU));
      if (this.glide.length() < this.dist * 0.004) this.glide.set(0, 0, 0);
    }
    if (!following) this.retarget();
    if (following) { this.lift(); this.okPose.set = false; }
    this.apply(!following);
  }

  /** 看的點貼回地面：沿著視線滑動（鏡頭位置、方向都不變），之後的距離、範圍判斷才準 */
  private retarget() {
    const gy = this.h.ground(this.target.x, this.target.z);
    if (gy === null) return;
    const c = Math.cos(this.pol);
    if (c < 0.12) { this.target.y += (gy - this.target.y) * 0.2; return; }
    // 一次最多滑 5% 的距離：地形起伏時不會跳
    const s = clamp((this.target.y - gy) / c, -this.dist * 0.05, this.dist * 0.05);
    if (Math.abs(s) < 1e-4) return;
    const sp = Math.sin(this.pol);
    this.target.x -= s * sp * Math.sin(this.az); this.target.y -= s * c; this.target.z -= s * sp * Math.cos(this.az);
    this.dist += s;
  }

  private apply(limit = false) {
    if (limit) {
      this.dist = clamp(this.dist, this.h.minDist(), this.h.maxDist());
      this.h.clampTarget(this.target, this.dist);
      this.keepOut();
    }
    this.place();
    // 鏡頭不鑽進山坡：太低就把仰角抬高一點，看的點不動
    for (let i = 0; i < 12; i++) {
      const p = this.cam.position, gy = this.h.ground(p.x, p.z);
      if (gy === null || p.y >= gy + Math.min(0.5, this.dist * 0.12) || this.pol <= 0.1) break;
      this.pol -= 0.03;
      this.place();
    }
    // 近平面跟著距離走：拉遠時深度精度才夠，貼在地上的路面不會閃
    // 貼近牆面、屋頂時再縮小，牆才不會被近平面切開（看起來像穿牆）
    const p = this.cam.position, y0 = p.y;
    let gap = Infinity;
    for (const r of [0, 0.25, 0.5]) for (let i = 0; i < (r ? 8 : 1); i++) {
      const y = this.h.solid(p.x + Math.cos(i * 0.7854) * r, p.z + Math.sin(i * 0.7854) * r);
      if (y !== -Infinity) gap = Math.min(gap, Math.max(r, y0 - y));
    }
    const near = Math.min(this.dist < 2 ? this.dist * 0.1 : clamp(this.dist * 0.04, 0.2, 8), Math.max(0.06, gap * 0.6));
    if (Math.abs(near - this.cam.near) > this.cam.near * 0.1) { this.cam.near = near; this.cam.updateProjectionMatrix(); }
  }
  private place() {
    const s = Math.sin(this.pol) * this.dist;
    this.cam.position.set(this.target.x + s * Math.sin(this.az), this.target.y + Math.cos(this.pol) * this.dist, this.target.z + s * Math.cos(this.az));
    this.cam.lookAt(this.target);
    this.cam.updateMatrixWorld();
  }

  // ───────────── 幾何 ─────────────

  private setRay(x: number, y: number) {
    const r = this.el.getBoundingClientRect();
    this.ray.setFromCamera(this.n2.set(((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2), this.cam);
    return this.ray.ray;
  }
  /** 畫面上一點底下的地面（沿視線找地形；指到天空就用看的點那個高度的平面，太遠就用看的點） */
  private pick(x: number, y: number, out: THREE.Vector3) {
    const { origin: o, direction: d } = this.setRay(x, y);
    const far = this.dist * 3.5;
    let prev = 0;
    for (let i = 1; i <= 72; i++) {
      const t = far * Math.pow(i / 72, 1.5);
      const gy = this.h.ground(o.x + d.x * t, o.z + d.z * t);
      if (gy !== null && o.y + d.y * t < gy) {
        let lo = prev, hi = t;
        for (let k = 0; k < 10; k++) {
          const m = (lo + hi) / 2, g = this.h.ground(o.x + d.x * m, o.z + d.z * m);
          if (g !== null && o.y + d.y * m < g) hi = m; else lo = m;
        }
        return out.copy(d).multiplyScalar(hi).add(o);
      }
      prev = t;
    }
    return this.onPlane(x, y, this.target.y, out) ? out : out.copy(this.target);
  }
  /** 視線跟水平面 y = h 的交點；接近地平線（會飛到很遠）回傳 false */
  private onPlane(x: number, y: number, h: number, out: THREE.Vector3) {
    const { origin: o, direction: d } = this.setRay(x, y);
    const t = (h - o.y) / d.y;
    if (d.y > -0.03 || t <= 0 || t > this.dist * 6) return false;
    out.copy(d).multiplyScalar(t).add(o);
    return true;
  }
  /** 平移到「抓住的那一點」回到 (x, y) 底下 */
  private dragTo(x: number, y: number) {
    const hit = this.v;
    if (!this.onPlane(x, y, this.grab.y, hit)) return false;
    this.target.x += this.grab.x - hit.x;
    this.target.z += this.grab.z - hit.z;
    this.h.clampTarget(this.target, this.dist);
    this.place();
    return true;
  }
  /** 以 a 為中心縮放 k 倍：a 在畫面上的位置完全不動 */
  private scaleAbout(a: THREE.Vector3, k: number) {
    const nd = clamp(this.dist * k, this.h.minDist(), this.h.maxDist());
    k = nd / this.dist;
    if (a !== this.target) this.target.sub(a).multiplyScalar(k).add(a);
    this.dist = nd;
  }
  private addZoom(l: number, tau: number) {
    const goal = clamp(Math.log(this.dist) + this.zoomLeft + l, Math.log(this.h.minDist()), Math.log(this.h.maxDist()));
    this.zoomLeft = goal - Math.log(this.dist);
    this.zoomTau = this.h.reduced() ? 0.001 : tau;
  }

  // ───────────── 手勢 ─────────────

  /** t＝事件本身的時間（畫面忙的時候，程式處理到的時間會晚很多，拿來算速度會失準） */
  private sample(t: number) {
    this.samples.push({ t, x: this.target.x, z: this.target.z, l: Math.log(this.dist) });
    while (this.samples.length > 2 && t - this.samples[0].t > 90) this.samples.shift();
  }
  private begin(mode: Mode) {
    this.mode = mode;
    this.samples = [];
    this.el.style.cursor = mode === 'none' ? 'grab' : mode === 'turn' ? 'move' : 'grabbing';
  }

  private onDown = (e: PointerEvent) => {
    if (this.ptrs.size >= 2) return;
    this.ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, type: e.pointerType });
    const now = performance.now();
    this.stop();
    if (this.ptrs.size === 1) {
      const again = now - this.lastTap.t < DOUBLE_MS && Math.hypot(e.clientX - this.lastTap.x, e.clientY - this.lastTap.y) < 40;
      this.down = { x: e.clientX, y: e.clientY, t: now, multi: false, moved: false };
      this.pick(e.clientX, e.clientY, this.grab);
      if (e.pointerType === 'mouse' && (e.button === 2 || (e.button === 0 && (e.ctrlKey || e.shiftKey)))) this.begin('turn');
      else if (e.pointerType !== 'mouse' && again) { this.zoomAnchor.copy(this.grab); this.begin('dragZoom'); }
      else this.begin('pan');
    } else {
      this.down.multi = true;
      this.startPinch(now);
    }
  };

  private two() { const [a, b] = [...this.ptrs.values()]; return { a, b, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)), ang: Math.atan2(b.y - a.y, b.x - a.x) }; }
  private startPinch(now: number) {
    const q = this.two();
    this.pinch = { d: q.d, ang: q.ang, x: q.x, y: q.y, d0: q.d, turn: 0, turning: false, moved: 0, t: now, xa: q.a.x, ya: q.a.y, xb: q.b.x, yb: q.b.y, decided: false };
    this.pick(q.x, q.y, this.grab);
    this.begin('pinch');
  }

  private onMove = (e: PointerEvent) => {
    const p = this.ptrs.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    if (Math.hypot(p.x - this.down.x, p.y - this.down.y) > (p.type === 'mouse' ? 3 : TAP_PX)) {
      if (!this.down.moved && this.mode === 'pan') this.h.onPan();
      this.down.moved = true;
    }
    const H = this.el.clientHeight || 1;
    if (this.mode === 'pan') {
      if (!this.down.moved) return;
      if (!this.dragTo(p.x, p.y)) {
        // 手指拖到天空：改用畫面比例平移，不會突然飛走
        const s = (2 * this.dist * Math.tan(THREE.MathUtils.degToRad(this.cam.fov / 2))) / H, c = Math.cos(this.az), n = Math.sin(this.az);
        this.target.x -= (dx * c + dy * n) * s; this.target.z -= (-dx * n + dy * c) * s;
      }
      this.sample(e.timeStamp);
    } else if (this.mode === 'turn') {
      this.azLeft -= (dx / H) * 3.4;
      this.polLeft -= (dy / H) * 2.4;
    } else if (this.mode === 'dragZoom') {
      if (this.down.moved) this.addZoom(-(dy / H) * 5, 0.04);
    } else if (this.mode === 'pinch' || this.mode === 'tilt') this.movePinch(dy, e.timeStamp);
  };

  private movePinch(dy: number, t: number) {
    const q = this.two(), s = this.pinch, H = this.el.clientHeight || 1;
    s.moved = Math.max(s.moved, Math.hypot(q.a.x - s.xa, q.a.y - s.ya), Math.hypot(q.b.x - s.xb, q.b.y - s.yb));
    if (!s.decided) {
      // 前幾個像素先看是不是「兩指一起上下滑」（＝傾斜），再決定是捏合還是傾斜
      const ay = q.a.y - s.ya, by = q.b.y - s.yb, ax = q.a.x - s.xa, bx = q.b.x - s.xb;
      if (s.moved < 9) return;
      const both = Math.min(Math.abs(ay), Math.abs(by)) > 3;
      if (!both && s.moved < 16) return; // 另一指還沒動，再等一下
      s.decided = true;
      const level = Math.abs(Math.sin(s.ang)) < 0.75;
      if (both && level && ay * by > 0 && Math.abs(ay) > Math.abs(ax) * 1.5 && Math.abs(by) > Math.abs(bx) * 1.5 && Math.abs(q.d - s.d0) < 14) this.mode = 'tilt';
      s.d = q.d; s.ang = q.ang; s.x = q.x; s.y = q.y;
      if (this.mode !== 'tilt') this.pick(q.x, q.y, this.grab);
      return;
    }
    if (this.mode === 'tilt') { this.polLeft -= (dy / 2 / H) * 3.2; return; }
    // 轉動有門檻：純捏合時手指難免歪一點，超過約 16 像素的弧長才開始轉
    const dA = wrap(q.ang - s.ang);
    s.turn += dA;
    if (!s.turning && Math.abs(s.turn) * q.d * 0.5 > 16) s.turning = true;
    else if (s.turning) {
      const c = Math.cos(dA), n = Math.sin(dA), rx = this.target.x - this.grab.x, rz = this.target.z - this.grab.z;
      this.target.x = this.grab.x + rx * c + rz * n; this.target.z = this.grab.z - rx * n + rz * c;
      this.az = wrap(this.az + dA);
    }
    this.scaleAbout(this.grab, s.d / q.d);
    this.place();
    this.dragTo(q.x, q.y);
    s.d = q.d; s.ang = q.ang; s.x = q.x; s.y = q.y;
    this.sample(t);
  }

  private onUp = (e: PointerEvent) => {
    if (!this.ptrs.delete(e.pointerId)) return;
    const now = performance.now();
    if (this.ptrs.size === 1) {
      // 兩指放開一指：剩下那指繼續平移，先記住捏合的慣性
      const s = this.pinch;
      if (s.moved < TAP_PX && now - s.t < TAP_MS) { this.zoomAnchor.copy(this.grab); this.addZoom(Math.LN2, 0.12); this.begin('none'); return; }
      this.release(true, e.timeStamp);
      const [p] = this.ptrs.values();
      this.pick(p.x, p.y, this.grab);
      this.down = { x: p.x, y: p.y, t: now, multi: true, moved: false };
      this.mode = 'pan';
      return;
    }
    if (this.mode === 'none') return this.begin('none');
    const tap = !this.down.multi && !this.down.moved && now - this.down.t < TAP_MS;
    if (tap && this.mode !== 'turn') {
      if (now - this.lastTap.t < DOUBLE_MS + TAP_MS && Math.hypot(e.clientX - this.lastTap.x, e.clientY - this.lastTap.y) < 40) {
        this.lastTap.t = -1e9;
        if (!this.h.onDoubleTap(e.clientX, e.clientY)) this.zoomBy(0.5, e.clientX, e.clientY, 0.13);
      } else this.lastTap = { x: e.clientX, y: e.clientY, t: now };
    } else if (this.mode === 'pan' && this.down.moved) this.release(false, e.timeStamp);
    this.begin('none');
  };
  private onCancel = (e: PointerEvent) => { if (this.ptrs.delete(e.pointerId)) { this.ptrs.clear(); this.end(); } };
  private end() { this.begin('none'); }

  /** 放手：照最後 90 毫秒的速度繼續滑（停住再放就不滑） */
  private release(zoom: boolean, t: number) {
    const s = this.samples;
    if (this.h.reduced() || s.length < 2) return;
    const a = s[0], b = s[s.length - 1], dt = (b.t - a.t) / 1000;
    if (dt < 0.012 || t - b.t > 60) return;
    if (zoom) {
      const v = clamp((b.l - a.l) / dt, -4, 4);
      if (Math.abs(v) > 0.4) { this.zoomAnchor.copy(this.grab); this.addZoom(v * 0.16, 0.16); }
      return;
    }
    this.glide.set((b.x - a.x) / dt, 0, (b.z - a.z) / dt).clampLength(0, this.dist * 3.5);
    if (this.glide.length() < this.dist * 0.06) this.glide.set(0, 0, 0);
  }

  private onWheel = (e: WheelEvent) => {
    e.preventDefault();
    this.flight = null;
    this.glide.set(0, 0, 0);
    const px = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1);
    // 觸控板兩指捏合＝帶 ctrlKey 的滾輪事件，數字小很多，要乘大一點
    const l = clamp(px * (e.ctrlKey ? 0.011 : 0.0024), -0.7, 0.7);
    if (this.ptrs.size) return;
    this.pick(e.clientX, e.clientY, this.zoomAnchor);
    this.addZoom(l, WHEEL_TAU);
  };
}
