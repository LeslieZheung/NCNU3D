// 校園裡的小動物（真實比例）：一個元件管全部。離鏡頭遠、看不到的時候完全不畫也不算；第一次靠近（或在生態雷達點牠）才把模型捏出來，不影響載入。
// 大小：模型用公分設計，進場景直接是真實大小（青蛙 3～7 公分），所以平常看全島是看不到的，要拉近或用「跟隨」。
import { useFrame } from '@react-three/fiber';
import { useMemo } from 'react';
import * as THREE from 'three';
import { animalsAt, FAUNA } from '../../data/fauna';
import { campus } from '../../data/types';
import { CELL_M, M } from '../../lib/config';
import { centroid, type P2 } from '../../lib/geo';
import { live, store, type AnimalKey } from '../../state/store';
import { C, getGrid } from '../grid';
import { skyNow } from '../skyNow';
import { getSolids } from '../solids';
import { critterMaterial, nightFill } from './clay';
import { critterHomes, GLIDE, SQUIRREL_SPOTS, surfaceY } from './homes';
import { bigLeaf, lilyPads, lowBranch, MODELS, REEDS, reeds, snag, tuft } from './models';

const TAU = Math.PI * 2, clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp, smooth = THREE.MathUtils.smoothstep;
const hash = (n: number) => { const v = Math.sin(n * 127.1 + 3.7) * 43758.5453; return v - Math.floor(v); };

interface Actor { o: THREE.Mesh; u: ReturnType<typeof critterMaterial>['u']; blob: THREE.Mesh | null; i: number }
/** 一個窩：x、z 公尺；act 每一幀擺姿勢，位置用「離窩幾公尺」寫 */
interface Den {
  key: AnimalKey; x: number; z: number; y0: number; n: number; blob: number; lead: boolean; glass?: boolean;
  props?: () => Array<[THREE.BufferGeometry, number, number, number, number]>; // 幾何、x、y、z（公尺）、轉向
  act: (a: Actor, t: number, d: Den) => void;
  g: THREE.Group; actors: Actor[]; geo?: THREE.BufferGeometry; pres: number; reach: number; /** 在天上到處飛，沒有固定的家 */ sky?: boolean;
}

const BLOB_GEO = new THREE.CircleGeometry(0.5, 18).rotateX(-Math.PI / 2);
const BLOB_MAT = new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.24, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
let propMat: THREE.MeshStandardMaterial | null = null;

/** 離窩 (dx, dz) 公尺的地面，相對窩的高度（公尺） */
const rel = (d: Den, dx: number, dz: number) => (surfaceY(d.x + dx, d.z + dz) - d.y0) / M;
/** 放到地面上：順著坡傾斜（L＝身體半長，公尺） */
function ground(a: Actor, d: Den, x: number, z: number, yaw: number, L: number, up = 0) {
  const s = Math.sin(yaw), c = Math.cos(yaw);
  const f = rel(d, x + s * L, z + c * L), b = rel(d, x - s * L, z - c * L), r = rel(d, x + c * L, z - s * L), l = rel(d, x - c * L, z + s * L);
  a.o.position.set(x * M, ((f + b) / 2 + up) * M, z * M);
  a.o.rotation.set(-Math.atan2(f - b, 2 * L), yaw, Math.atan2(r - l, 2 * L), 'YXZ');
}

// ───────────── 動作 ─────────────

interface Loop { rx: number; rz: number; v: number; walk: number; rest: number; gap?: number; L: number; stride: number; peck?: number }
/** 繞小圈：走一段、停下來看看或低頭找東西吃 */
function roam(p: Loop) {
  return (a: Actor, t0: number, d: Den) => {
    const t = t0 + a.i * 2.3, T = p.walk + p.rest, n = Math.floor(t / T), c = t - n * T, on = c < p.walk;
    const run = n * p.walk + Math.min(c, p.walk), R = (p.rx + p.rz) / 2, k = 1 - a.i * (p.gap ?? 0);
    const th = (run * p.v) / R - a.i * 0.55 + 0.6, x = Math.cos(th) * p.rx * k, z = Math.sin(th) * p.rz * k;
    ground(a, d, x, z, Math.atan2(-Math.sin(th) * p.rx, Math.cos(th) * p.rz), p.L);
    const e = on ? Math.min(1, c / 0.25, (p.walk - c) / 0.25) : 0, q = on ? 0 : Math.min(1, (c - p.walk) / 0.4, (T - c) / 0.4);
    a.u.uStep.value = ((run * p.v) / p.stride) * TAU; a.u.uGait.value = 0.55 * e;
    a.u.uLook.value = q * Math.sin(t * 1.1 + a.i) * (p.peck ? 0.25 : 0.55);
    a.u.uNod.value = q * (p.peck ?? 0) * (0.75 + 0.25 * Math.sin(t * 7)) + e * 0.05 * Math.sin(t * 9);
    a.u.uTail.value = 0.16 * Math.sin(t * 1.7 + a.i);
  };
}
/** 蛇：身體沿著自己的 S 形往前滑（波長、振幅都是公尺） */
function slither(rx: number, rz: number, v: number, wave: number, lambda: number, L: number) {
  return (a: Actor, t: number, d: Den) => {
    const T = 13, n = Math.floor(t / T), c = t - n * T, run = n * 9 + (c < 9 ? c - Math.sin((c / 9) * TAU) * 0.6 : 9), s = run * v;
    const th = s / ((rx + rz) / 2) + 0.4;
    ground(a, d, Math.cos(th) * rx, Math.sin(th) * rz, Math.atan2(-Math.sin(th) * rx, Math.cos(th) * rz), L);
    a.u.uWave.value = wave * M; a.u.uWaveK.value = TAU / (lambda * M); a.u.uWaveT.value = (s / lambda) * TAU;
  };
}
/** 停在高處：轉頭、偶爾換方向（y 公尺） */
function perch(x: number, y: number, z: number, yaw: number, look: number, call = 0) {
  return (a: Actor, t: number, _d: Den) => {
    a.o.position.set(x * M, y * M, z * M);
    const n = Math.floor(t / 2.6), k = smooth(t / 2.6 - n, 0, 0.16);
    a.o.rotation.set(0, yaw + (hash(Math.floor(t / 11)) - 0.5) * 0.5, 0, 'YXZ');
    a.u.uLook.value = lerp(hash(n) - 0.5, hash(n + 1) - 0.5, k) * 2 * look;
    // 叫的時候點頭：一陣一陣
    a.u.uNod.value = call && t % 9 < 4 ? Math.max(0, Math.sin(t * TAU * 2.2)) * call : 0.04 * Math.sin(t * 1.3);
    a.u.uTail.value = 0; a.u.uWing.value = 0.02 * Math.sin(t * 2.1);
  };
}
/** 跳來跳去：spot(i, n)＝第 i 隻第 n 次落腳的地方（公尺；y 是離那裡地面多高） */
function hopper(spot: (i: number, n: number, d: Den) => [number, number, number], every: number, air: number, high: number, breathe = 0) {
  return (a: Actor, t0: number, d: Den) => {
    const T = every * (0.8 + hash(a.i + 11) * 0.5), t = t0 + hash(a.i + 5) * T, n = Math.floor(t / T), c = t - n * T;
    const [x0, y0, z0] = spot(a.i, n, d), [x1, y1, z1] = spot(a.i, n + 1, d), k = clamp(c / air, 0, 1), q = k * k * (3 - 2 * k), D = Math.hypot(x1 - x0, z1 - z0);
    a.o.position.set(lerp(x0, x1, q) * M, (lerp(y0, y1, q) + (D > 0.01 ? 4 * k * (1 - k) * high : 0)) * M, lerp(z0, z1, q) * M);
    const yaw = D > 0.01 ? Math.atan2(x1 - x0, z1 - z0) : 0.7;
    a.o.rotation.set(D > 0.01 && k < 1 ? -Math.cos(k * Math.PI) * 0.45 : 0, k < 1 ? yaw : yaw + smooth(c, air + 0.4, air + 0.7) * (hash(n * 3 + a.i) - 0.5) * 1.6, 0, 'YXZ');
    a.u.uLook.value = breathe ? 0 : Math.sin(Math.floor(t * 2.2) * 2.4) * 0.6; a.u.uNod.value = breathe ? 0 : c > every * 0.45 && c < every * 0.7 ? 0.7 : 0; a.u.uTail.value = 0.12 * Math.sin(t * 5);
    a.u.uWing.value = k < 1 && !breathe ? Math.sin(t * 60) * 0.9 : 0;
    if (breathe) a.o.scale.y *= 1 + breathe * Math.sin(t * 7 + a.i); // 喉嚨、身體一鼓一鼓
  };
}
/** 貼在樹幹上：y 公尺、headUp＝頭朝上 */
const TRUNK = 0.1;
function cling(a: Actor, x: number, y: number, z: number, side: number, up: boolean) {
  const dx = Math.sin(side), dz = Math.cos(side);
  a.o.position.set((x + dx * TRUNK) * M, y * M, (z + dz * TRUNK) * M);
  a.o.rotation.set(up ? -Math.PI / 2 : Math.PI / 2, up ? Math.atan2(-dx, -dz) : side, 0, 'YXZ');
}
/** 赤腹松鼠：在樹幹上爬上爬下，停下來甩尾巴 */
function climb(a: Actor, t: number, _d: Den) {
  const T = 16, c = (t + a.i * 5) % T, up = c < 8, s = up ? c : c - 8, y = 0.35 + (up ? smooth(s, 0, 3.2) : 1 - smooth(s, 0, 3.2)) * 1.6, moving = s < 3.2;
  cling(a, 0, y, 0, 0.66, up);
  a.u.uStep.value = t * 26; a.u.uGait.value = moving ? 0.5 : 0; a.u.uLook.value = moving ? 0 : Math.sin(t * 1.4) * 0.6; a.u.uNod.value = moving ? 0 : -0.35;
  a.u.uTail.value = moving ? 0.1 : Math.sin(t * 9) * 0.45 * Math.max(0, Math.sin(t * 1.3));
}
const SNAG_H = 4.6;
/** 大赤鼯鼠：從一棵樹頂滑翔 20 多公尺到另一棵樹的下半段，爬上去，再滑回來 */
function glide(a: Actor, t: number, d: Den) {
  const T = 30, c = t % T, back = c >= T / 2, s = back ? c - T / 2 : c, gy = rel(d, GLIDE[0], GLIDE[1]);
  const A = [0, 0, 0], B = [GLIDE[0], gy, GLIDE[1]], [P, Q] = back ? [B, A] : [A, B], top = P[1] + SNAG_H - 0.45, low = Q[1] + 1.1, fly = 3.4;
  const dir = Math.atan2(Q[0] - P[0], Q[2] - P[2]);
  if (s < fly) {
    const k = s / fly, e = k, y = lerp(top, low, smooth(k, 0.02, 0.94)) - Math.sin(k * Math.PI) * 0.35;
    a.o.position.set(lerp(P[0], Q[0] - Math.sin(dir) * 0.2, e) * M, y * M, lerp(P[2], Q[2] - Math.cos(dir) * 0.2, e) * M);
    a.o.rotation.set(k > 0.88 ? -smooth(k, 0.88, 1) * 1.3 : 0.2, dir, Math.sin(t * 2) * 0.08, 'YXZ');
    a.u.uTail.value = Math.sin(t * 3) * 0.12; a.u.uLook.value = 0; a.u.uNod.value = 0;
    a.o.scale.x *= smooth(k, 0, 0.06) * 0.58 + 0.42;
  } else {
    const k = smooth(s, fly + 0.6, fly + 7), y = lerp(low, Q[1] + SNAG_H - 0.45, k), moving = s > fly + 0.6 && s < fly + 7;
    cling(a, Q[0], y, Q[2], dir + Math.PI + (moving ? Math.sin(t * 6) * 0.05 : 0), true);
    a.o.scale.x *= 0.42; // 皮膜收起來
    a.u.uTail.value = Math.sin(t * 2.2) * 0.2; a.u.uLook.value = moving ? 0 : Math.sin(t * 1.2) * 0.5; a.u.uNod.value = 0;
  }
}
/** 蜻蜓：停在蘆葦頂端，飛出去繞一圈再停回來 */
function dart(a: Actor, t0: number, _d: Den) {
  const T = 9 + a.i * 1.7, t = t0 + a.i * 3.1, c = t % T, [rx, ry, rz] = REEDS[a.i], f = T - 3.4, w = 1.3 + a.i * 0.35;
  const at = (s: number): [number, number, number] => { const q = s * TAU; return [Math.sin(q) * w, 0.12 * Math.sin(s * Math.PI) + 0.1 * Math.sin(q * 2), (1 - Math.cos(q)) * w * 0.55 * (a.i % 2 ? -1 : 1)]; };
  let yaw = 0.75 + a.i * 0.9, s = 0;
  if (c > f) { const k = (c - f) / 3.4; s = k * k * (3 - 2 * k); const p = at(s), q = at(Math.min(1, s + 0.01)); yaw = Math.atan2(q[0] - p[0], q[2] - p[2]); if (k > 0.94 || k < 0.03) yaw = 0.75 + a.i * 0.9; }
  const p = at(s);
  a.o.position.set((rx / 100 + p[0]) * M, (ry / 100 + p[1] + 0.001) * M, (rz / 100 + p[2]) * M);
  a.o.rotation.set(c > f ? 0.05 : -0.16, yaw, 0, 'YXZ');
  a.u.uWing.value = c > f ? Math.sin(t * 71) * 0.5 : -0.12 + 0.03 * Math.sin(t * 2);
}

// ───────────── 原本就有的：藍鵲、大冠鷲、山羌、野兔（改成真實大小） ─────────────

const area = (n: string, fb: P2) => { const a = campus.areas.find((x) => x.name === n); return a ? centroid(a.poly) : fb; };
/** 藍鵲的橢圓航線：櫻花步道 ↔ 大草原，飛在樹梢和屋頂上面一點（場景單位） */
function magpieRoute() {
  const A = area('櫻花步道大草皮', [-26, -316]), B = area('大草原', [-155, 19]), mid: P2 = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], ax: P2 = [(B[0] - A[0]) / 2, (B[1] - A[1]) / 2], len = Math.hypot(ax[0], ax[1]);
  const N = 36, pts = Array.from({ length: N }, (_, i) => {
    const th = (i / N) * TAU, x = mid[0] + ax[0] * 1.15 * Math.sin(th) - (ax[1] / len) * 70 * Math.cos(th), z = mid[1] + ax[1] * 1.15 * Math.sin(th) + (ax[0] / len) * 70 * Math.cos(th);
    let top = -Infinity;
    for (let a = 0; a < 8; a++) for (const r of [0, 9, 18]) top = Math.max(top, surfaceY(x + Math.cos(a) * r, z + Math.sin(a) * r) + 2.3, getSolids().safe((x + Math.cos(a) * r) * M, (z + Math.sin(a) * r) * M) + 0.5);
    return [x * M, top, z * M];
  });
  const y = pts.map((_, i) => { let m = -Infinity; for (let k = -2; k <= 2; k++) m = Math.max(m, pts[(i + k + N) % N][1]); return m; });
  return new THREE.CatmullRomCurve3(pts.map((p, i) => new THREE.Vector3(p[0], (y[(i + N - 1) % N] + y[i] * 2 + y[(i + 1) % N]) / 4 + Math.sin(i * 0.9) * 0.15, p[2])), true, 'centripetal');
}
/** 櫻花步道大草皮的林緣（草地旁邊就是樹林）與沿著林緣的方向 */
function muntjacSpot(): { x: number; z: number; dx: number; dz: number } {
  const g = getGrid(), ai = campus.areas.findIndex((a) => a.name === '櫻花步道大草皮'), c = area('櫻花步道大草皮', [-26, -316]);
  let best = { x: c[0], z: c[1], dx: 1, dz: 0 }, bd = Infinity;
  for (let id = 0; ai >= 0 && id < g.cover.length; id++) {
    if (g.area[id] !== ai) continue;
    const nb = [[-1, 0], [1, 0], [0, -1], [0, 1]].find(([dx, dz]) => g.cover[id + dx + dz * g.nx] === C.Forest);
    if (!nb) continue;
    const x = g.x0 + ((id % g.nx) + 0.5) * CELL_M, z = g.z0 + (Math.floor(id / g.nx) + 0.5) * CELL_M, q = Math.hypot(x - c[0] + 60, z - c[1]);
    if (q < bd) { bd = q; best = { x, z, dx: -nb[1], dz: nb[0] }; }
  }
  return best;
}

function buildDens(): Den[] {
  const H = critterHomes(), out: Den[] = [], v = new THREE.Vector3(), w = new THREE.Vector3();
  const add = (key: AnimalKey, n: number, blob: number, act: Den['act'], o: Partial<Den> = {}) => {
    const x = o.x ?? H[key].x, z = o.z ?? H[key].z, y0 = o.y0 ?? surfaceY(x, z, H[key]?.ground === 'pond' ? 'hw' : 'h');
    const g = new THREE.Group();
    g.position.set(x * M, y0, z * M); g.visible = false;
    out.push({ key, n, blob, act, x, z, y0, g, actors: [], pres: animalsAt(live.hour).includes(key) ? 1 : 0, reach: 0, lead: true, ...o });
  };
  const R = 0.7; // 面向跟隨鏡頭那一側
  // 哺乳類
  add('mongoose', 1, 0.5, roam({ rx: 3.4, rz: 2.4, v: 0.55, walk: 5, rest: 4, L: 0.2, stride: 0.34, peck: 0.5 }), { props: () => [[tuft(26, 26, 210, 120, 7), 0, 0, 0, 0]] });
  [[H.squirrel.x, H.squirrel.z], ...SQUIRREL_SPOTS].forEach(([x, z], i) => add('squirrel', 1, 0, climb, { x, z, lead: !i, props: () => [[snag(3.4, 2.5), 0, 0, 0, i]] }));
  add('flyingSquirrel', 1, 0, glide, { props: () => [[snag(SNAG_H, 3), 0, 0, 0, 2.4], [snag(SNAG_H, 3), GLIDE[0], NaN, GLIDE[1], 0.5]], reach: GLIDE[0] });
  { const q = muntjacSpot(), yaw = Math.atan2(q.dx, q.dz);
    add('muntjac', 1, 0.55, (a, t, d) => {
      const c = t % 26, walk = c < 5 || (c >= 13 && c < 18), k = c < 5 ? c / 5 : c < 13 ? 1 : c < 18 ? 1 - (c - 13) / 5 : 0, s = (k - 0.5) * 3, back = c >= 13, turn = smooth(c, 12, 13) - smooth(c, 25, 26);
      ground(a, d, q.dx * s, q.dz * s, yaw + turn * Math.PI, 0.2);
      const e = walk ? 1 : 0, head = smooth(c, 5.2, 6) - smooth(c, 11, 11.8) + smooth(c, 18.2, 19) - smooth(c, 24, 24.8);
      a.u.uStep.value = (Math.abs(s) / 0.42) * TAU * (back ? -1 : 1); a.u.uGait.value = 0.42 * e; a.u.uNod.value = head * (1.28 + 0.06 * Math.sin(t * 6.5)); a.u.uLook.value = (1 - head) * (1 - e) * Math.sin(t * 2) * 0.5; a.u.uTail.value = 0.5 * Math.sin(t * 8) * Math.max(0, Math.sin(t * 0.7));
    }, { x: q.x, z: q.z }); }
  { const c = area('大草原', [-155, 19]);
    // 五步一停；兩隻各繞各的圈
    add('hare', 2, 0.32, (a, t0, d) => {
      const t = t0 + a.i * 3.4, T = 3.8, n = Math.floor(t / T), q = t - n * T, on = q < 2.2, hop = (n + Math.min(q, 2.2) / 2.2) * 5, f = hop - Math.floor(hop), th = hop * 0.075 * (a.i ? 1.3 : 1) + a.i * 2.3, rx = a.i ? 5 : 8, rz = a.i ? 7 : 5.5;
      ground(a, d, Math.cos(th) * rx, Math.sin(th) * rz, Math.atan2(-Math.sin(th) * rx, Math.cos(th) * rz), 0.18, on ? 4 * f * (1 - f) * 0.13 : 0);
      if (on) a.o.rotation.x += -Math.cos(f * Math.PI) * 0.3;
      a.u.uStep.value = Math.PI / 2; a.u.uGait.value = on ? Math.sin(f * TAU) * 0.6 : 0; a.u.uNod.value = on ? 0 : 0.75 * smooth(q, 2.4, 2.8) * (1 - smooth(q, 3.4, 3.7)); a.u.uLook.value = 0;
    }, { x: c[0], z: c[1], reach: 9 }); }
  // 鳥類
  { let route: THREE.CatmullRomCurve3 | null = null;
    add('magpie', 5, 0, (a, t) => {
      route ??= magpieRoute();
      const u = (((t * 0.0085 - a.i * 0.0035) % 1) + 1) % 1, off = a.i ? (a.i % 2 ? 0.22 : -0.24) : 0;
      route.getPointAt(u, v); route.getTangentAt(u, w);
      a.o.position.set(v.x + w.z * off, v.y + Math.sin(t * 1.3 + a.i) * 0.03 + a.i * 0.02, v.z - w.x * off);
      route.getTangentAt((u + 0.01) % 1, v);
      a.o.rotation.set(-w.y * 0.6, Math.atan2(w.x, w.z), clamp(-(w.x * v.z - w.z * v.x) * 14, -0.5, 0.5), 'YXZ');
      const flap = Math.sin(t * 0.9 + a.i * 1.7) > 0.1;
      a.u.uWing.value = flap ? Math.sin(t * 24 + a.i) * 0.7 : 0.1 + Math.sin(t * 2 + a.i) * 0.04; a.u.uTail.value = 0.05 * Math.sin(t * 2);
    }, { x: 0, z: 0, y0: 0, sky: true }); }
  { const g0 = surfaceY(-80, 0) + 14;
    add('eagle', 1, 0, (a, t) => {
      const th = t * 0.05, r = 17 + Math.sin(t * 0.05) * 4;
      a.o.position.set(-8 + Math.cos(th) * r, g0 + Math.sin(t * 0.2) * 1.2, -2 + Math.sin(th) * r);
      a.o.rotation.set(0, Math.atan2(-Math.sin(th), Math.cos(th)), -0.3, 'YXZ');
      a.u.uWing.value = 0.16 + Math.sin(t * 1.4) * 0.04; a.u.uLook.value = Math.sin(t * 0.8) * 0.3;
    }, { x: 0, z: 0, y0: 0, sky: true }); }
  add('scopsOwl', 1, 0, perch(0.3, 2.236, 0.03, R, 1.3), { props: () => [[snag(3.4, 2.2), 0, 0, 0, 0]] });
  add('grassOwl', 1, 0.3, perch(0, 0, 0, R, 1.1), { props: () => [[tuft(70, 75, 260, 45, 21), 0, 0, 0, 0]] });
  add('barbet', 1, 0, perch(0.32, 2.036, 0.03, 0.5, 0.7, 0.5), { props: () => [[snag(3.2, 2), 0, 0, 0, 0]] });
  add('partridge', 5, 0.2, roam({ rx: 2.4, rz: 1.8, v: 0.22, walk: 3.2, rest: 3.4, gap: 0.12, L: 0.08, stride: 0.13, peck: 0.9 }), { props: () => [[tuft(24, 24, 260, 40, 5), 0, 0, 0, 0]] });
  const scatter = (r: number) => (i: number, n: number, d: Den): [number, number, number] => { const s = i * 91 + n, an = hash(s) * TAU, q = r * Math.sqrt(hash(s + 0.5)); return [Math.cos(an) * q, rel(d, Math.cos(an) * q, Math.sin(an) * q), Math.sin(an) * q]; };
  add('babbler', 3, 0.09, hopper(scatter(0.55), 1.3, 0.22, 0.09), { props: () => [[tuft(40, 30, 130, 60, 9), 0, 0, 0, 0]] });
  add('fulvetta', 6, 0, hopper((i, n) => [0, 0.484, -0.42 + ((i + 0.25 + 0.5 * hash(i * 31 + n)) / 6) * 0.84], 1.5, 0.2, 0.05), { props: () => [[lowBranch(), 0, 0, 0, 0]] });
  // 兩棲爬蟲
  add('boxTurtle', 1, 0.2, roam({ rx: 1.6, rz: 1.2, v: 0.05, walk: 9, rest: 5, L: 0.07, stride: 0.09 }), { props: () => [[tuft(16, 16, 200, 130, 3), 0, 0, 0, 0]] });
  const PADS = [[0, 0], [0.26, 0.09], [0, 0], [-0.22, 0.16]];
  add('goldFrog', 1, 0, hopper((_, n) => { const p = PADS[((n % 4) + 4) % 4]; return [p[0], 0.024, p[1]]; }, 7, 0.36, 0.1, 0.03), { props: () => [[lilyPads(), 0, 0.015, 0, 0]] });
  add('moltrecht', 1, 0, hopper((_, n) => [hash(Math.floor(n / 2)) * 0.04 - 0.02, 0.6, 0.02 + hash(Math.floor(n / 2) + 9) * 0.05], 6, 0.24, 0.03, 0.03), { props: () => [[bigLeaf(60), 0, 0, 0, 0.7]] });
  add('idiootocus', 1, 0, hopper((_, n) => [hash(Math.floor(n / 2)) * 0.04 - 0.02, 0.45, 0.02 + hash(Math.floor(n / 2) + 9) * 0.05], 8, 0.24, 0.02, 0.03), { props: () => [[bigLeaf(45), 0, 0, 0, 0.7]] });
  add('adenopleura', 2, 0.07, hopper((i, n, d) => { const p = scatter(0.35)(i, Math.floor(n / 2), d); return [p[0] + i * 0.4, rel(d, p[0] + i * 0.4, p[2]), p[2]]; }, 6, 0.32, 0.1, 0.035), { props: () => [[tuft(26, 26, 110, 55, 13), 0.1, 0, 0, 0]] });
  add('latouchii', 2, 0.06, hopper((i, n, d) => { const p = scatter(0.3)(i + 4, Math.floor(n / 2), d); return [p[0] - i * 0.35, rel(d, p[0] - i * 0.35, p[2]), p[2]]; }, 5, 0.3, 0.09, 0.035), { props: () => [[tuft(18, 18, 110, 55, 17), 0, 0, 0, 0]] });
  add('keelback', 1, 0, slither(1, 0.8, 0.12, 0.035, 0.26, 0.3));
  add('stejnegeri', 1, 0, (a, t) => { a.o.position.set(0, 0.478 * M, 0); a.o.rotation.set(0, 0.05, 0); a.u.uWave.value = 0.022 * M; a.u.uWaveK.value = TAU / (0.2 * M); a.u.uWaveT.value = Math.sin(t * 0.35) * 0.9; }, { props: () => [[lowBranch(), 0, 0, 0, 0]] });
  add('habu', 1, 0, slither(1.7, 1.3, 0.1, 0.05, 0.36, 0.35));
  add('ratSnake', 1, 0, slither(3, 2.2, 0.28, 0.085, 0.62, 0.7));
  // 昆蟲（蝴蝶在 Butterflies.tsx）
  for (const k of ['slimRed', 'variegated', 'triangulare'] as const) add(k, k === 'slimRed' ? 3 : 4, 0, dart, { glass: true, props: () => [[reeds(), 0, 0, 0, 0]] });
  return out;
}

/** 第一次看到才捏模型 */
function wake(d: Den) {
  const geo = (d.geo = MODELS[d.key]!());
  geo.computeBoundingSphere();
  propMat ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  for (let i = 0; i < d.n; i++) {
    const { mat, u } = critterMaterial(d.glass), o = new THREE.Mesh(geo, mat);
    o.name = d.key; o.frustumCulled = false; // 姿勢在著色器裡變形；離得遠整窩都不畫，不必再逐隻判斷
    const blob = d.blob ? new THREE.Mesh(BLOB_GEO, BLOB_MAT) : null;
    if (blob) { blob.scale.setScalar(d.blob * M); blob.renderOrder = 1; d.g.add(blob); }
    d.g.add(o); d.actors.push({ o, u, blob, i });
  }
  for (const [g, x, y, z, r] of d.props?.() ?? []) {
    const m = new THREE.Mesh(g, propMat);
    m.position.set(x * M, (Number.isNaN(y) ? rel(d, x, z) : y) * M, z * M); m.rotation.y = r;
    d.g.add(m);
  }
}

export function Critters() {
  const root = useMemo(() => new THREE.Group(), []);
  const dens = useMemo(() => { const d = buildDens(); d.forEach((q) => root.add(q.g)); return d; }, [root]);
  const p = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ clock, camera }, dtRaw) => {
    const t = clock.elapsedTime, dt = Math.min(dtRaw, 0.1), on = animalsAt(live.hour), who = store.get().follow, y = camera.position.y - live.floatY;
    nightFill.value = who ? 0.22 * skyNow.night : 0.05 * skyNow.night;
    root.updateWorldMatrix(true, false);
    for (const d of dens) {
      const here = on.includes(d.key), size = FAUNA[d.key].size * M;
      d.pres = THREE.MathUtils.damp(d.pres, here ? 1 : 0, 2.2, dt);
      if (Math.abs(d.pres - (here ? 1 : 0)) < 0.002) d.pres = here ? 1 : 0;
      const follow = who === d.key && d.lead, a0 = d.sky ? live.animalPos[d.key] : d.g.position;
      // 在畫面上小於約 1.5 個像素就不畫；有枯木、蘆葦的窩跟著道具一起出現
      const far = Math.hypot(camera.position.x - a0.x, d.sky ? camera.position.y - a0.y : y - d.y0, camera.position.z - a0.z) - d.reach * M;
      const vis = (follow || far < Math.max(size * 800, d.props ? 34 : 0)) && (d.pres > 0.005 || !!d.props);
      if (d.sky) { if (here || vis) pos(d, t, p); } // 天上飛的：位置一直算，才知道離鏡頭多遠
      else if (!vis && d.lead) root.localToWorld(live.animalPos[d.key].set(d.g.position.x, d.y0 + size * 0.3, d.g.position.z)); // 按下「跟隨」那一刻的目的地
      d.g.visible = vis;
      if (!vis) continue;
      if (!d.geo) wake(d);
      for (const a of d.actors) {
        a.o.visible = d.pres > 0.005;
        if (!a.o.visible) { if (a.blob) a.blob.visible = false; continue; }
        a.o.scale.setScalar(d.pres);
        d.act(a, t, d);
        if (a.blob) { a.blob.visible = true; a.blob.position.set(a.o.position.x, (rel(d, a.o.position.x / M, a.o.position.z / M) + 0.004) * M, a.o.position.z); }
      }
      if (d.lead && !d.sky) pos(d, t, p);
    }
  }, -1); // 比鏡頭（CameraRig）先算：鏡頭跟的是這一格的位置，動物很小，慢一格就跑出畫面
  return <primitive object={root} />;
}
/** 帶頭那一隻身體中間的世界座標（鏡頭跟著牠） */
const mid = new Map<AnimalKey, THREE.Vector3>();
function pos(d: Den, t: number, v: THREE.Vector3) {
  let a = d.actors[0];
  if (!a) { wake(d); a = d.actors[0]; a.o.scale.setScalar(1); }
  if (d.sky) d.act(a, t, d); // 天上飛的先算這一格的位置（其他的在呼叫之前已經擺好了）
  let c = mid.get(d.key);
  if (!c) { d.geo!.computeBoundingBox(); c = d.geo!.boundingBox!.getCenter(new THREE.Vector3()); if (d.key === 'magpie') c.z = 0; mid.set(d.key, c); }
  a.o.updateMatrix();
  d.g.parent!.localToWorld(live.animalPos[d.key].copy(v.copy(c).applyMatrix4(a.o.matrix)).add(d.g.position)); // 島會飄、會微微傾斜
}
