// 遠近兩三種精細度的大量實例（2026-12-22 流暢度）：
// 全島六千多棵樹、三千多扇窗原本不管多遠都畫最精細的模型，一格畫面要畫三千萬個三角形，縮放、旋轉就會頓。
// 這裡把同一批東西依「離鏡頭多遠」分到不同精細度的 InstancedMesh：近的用細緻版、遠的用簡化版（遠處只有幾十個像素，看不出差別）。
//  - 分組只在鏡頭移動、轉向超過一點點時重算，靜止時完全不花時間
//  - 有遲滯（要多走 12% 才換回來），鏡頭在分界附近微動時不會一直換
//  - 畫面外的用最粗的那一級；所有等級加起來永遠是全部的實例，靜態陰影貼圖隨時重畫都是完整的

import * as THREE from 'three';

/** geo 可以給函式：第一次有東西要用到這一級時才做網格（一格最多做幾毫秒，還沒做好先用下一級） */
export interface LodLevel { geo: THREE.BufferGeometry | (() => THREE.BufferGeometry); mat: THREE.Material; /** 離鏡頭多遠以內用這一級（場景單位）；最後一級填 Infinity（填數字＝超過就不畫） */ far: number }
export interface LodOptions {
  count: number;
  matrices: Float32Array; // count × 16
  colors?: Float32Array; // count × 3
  /** 每個實例一個數字的自訂屬性 */
  attrs?: Record<string, Float32Array>;
  castShadow?: boolean;
  /** 陰影另外用的材質（頂點有變形的東西） */
  depth?: THREE.Material;
  receiveShadow?: boolean;
}

/** 開發用：?perf=1（無頭瀏覽器截圖、量效能）一格就全部做好；正式打包不會有 */
const EAGER = import.meta.env.DEV && location.search.includes('perf=1');

export class LodInstances extends THREE.Group {
  private meshes: Array<THREE.InstancedMesh | null> = [];
  private sphere: THREE.Sphere;
  /** 這一格還可以花多少毫秒做網格（所有 LodInstances 共用） */
  private static budget = { frame: -1, left: 0 };
  private level: Uint8Array;
  private last = new THREE.Vector3(Infinity, 0, 0);
  private lastCount = -1;
  /** 有等級還沒做好，暫時用比較粗的 */
  private missing = false;
  private cam = new THREE.Vector3();
  private dir = new THREE.Vector3();
  private lastDir = new THREE.Vector3();
  /** 畫前面幾個（畫質降級時變少） */
  drawCount: number;

  constructor(private levels: LodLevel[], private o: LodOptions) {
    super();
    this.drawCount = o.count;
    this.level = new Uint8Array(o.count).fill(levels.length - 1);
    // 全部實例的包圍球（每一級共用，視野外整批跳過）
    const box = new THREE.Box3(), p = new THREE.Vector3();
    for (let i = 0; i < o.count; i++) box.expandByPoint(p.set(o.matrices[i * 16 + 12], o.matrices[i * 16 + 13], o.matrices[i * 16 + 14]));
    this.sphere = box.getBoundingSphere(new THREE.Sphere());
    this.sphere.radius += 3;
    // 給函式的先不做；最遠那一級一定要先有
    levels.forEach((l, k) => { this.meshes.push(null); if (typeof l.geo !== 'function' || k === levels.length - 1) this.make(k); });
    this.fill();
  }

  private make(k: number) {
    const { o } = this, l = this.levels[k], n = Math.max(1, o.count), geo = typeof l.geo === 'function' ? l.geo() : l.geo;
    for (const key of Object.keys(o.attrs ?? {})) geo.setAttribute(key, new THREE.InstancedBufferAttribute(new Float32Array(n), 1).setUsage(THREE.DynamicDrawUsage));
    const m = new THREE.InstancedMesh(geo, l.mat, n);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (o.colors) m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage);
    m.castShadow = !!o.castShadow;
    m.receiveShadow = !!o.receiveShadow;
    if (o.depth) m.customDepthMaterial = o.depth;
    m.boundingSphere = this.sphere;
    m.count = 0;
    this.meshes[k] = m;
    this.add(m);
  }

  /** 有沒有還沒做、但已經用得到的等級：做一個（一格最多花 8 毫秒），回傳有沒有做 */
  private build(frame: number) {
    const b = LodInstances.budget;
    if (b.frame !== frame) { b.frame = frame; b.left = EAGER ? Infinity : 8; }
    let made = false;
    for (let k = 0; k < this.levels.length && b.left > 0; k++) {
      if (this.meshes[k] || !this.level.includes(k)) continue;
      const t = performance.now();
      this.make(k);
      b.left -= performance.now() - t;
      made = true;
    }
    return made;
  }

  /** 每一格呼叫；鏡頭沒動就直接返回 */
  update(camera: THREE.Camera, frame = 0) {
    if (this.missing && this.build(frame)) this.fill();
    this.cam.setFromMatrixPosition(camera.matrixWorld);
    this.worldToLocal(this.cam);
    camera.getWorldDirection(this.dir);
    const moved = this.cam.distanceTo(this.last), pc = camera as THREE.PerspectiveCamera;
    if (moved < 1.5 && this.lastCount === this.drawCount && this.dir.dot(this.lastDir) > 0.992) return; // 移動 1.5、轉 7 度以內不用重分
    this.last.copy(this.cam);
    this.lastDir.copy(this.dir);
    // 畫面外的（半對角視角再加 14 度）一律用最遠那一級：照樣有影子，但不浪費三角形
    const half = Math.tan(THREE.MathUtils.degToRad((pc.fov ?? 40) / 2)), cone = Math.cos(Math.min(1.5, Math.atan(half * Math.hypot(1, pc.aspect ?? 1.6)) + 0.25));
    const { matrices: M } = this.o, L = this.levels, { x, y, z } = this.cam, D = this.dir;
    let changed = this.lastCount !== this.drawCount;
    for (let i = 0; i < this.o.count; i++) {
      const dx = M[i * 16 + 12] - x, dy = M[i * 16 + 13] - y, dz = M[i * 16 + 14] - z;
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz), cur = this.level[i];
      let k = 0;
      while (k < L.length && d > L[k].far * (cur <= k ? 1.12 : 1)) k++; // k＝L.length：太遠，不畫
      if (k < L.length - 1 && d > 3 && dx * D.x + dy * D.y + dz * D.z < cone * d) k = L.length - 1;
      if (k !== cur) { this.level[i] = k; changed = true; }
    }
    if (changed) this.fill();
  }

  private fill() {
    const { matrices, colors, attrs, count } = this.o;
    const n = Math.min(count, this.drawCount);
    const at = new Uint32Array(this.levels.length);
    const keys = Object.keys(attrs ?? {});
    this.missing = false;
    for (let i = 0; i < n; i++) {
      let k = this.level[i];
      if (k >= this.levels.length) continue;
      while (!this.meshes[k]) { this.missing = true; k++; }
      const m = this.meshes[k]!, j = at[k]++;
      const im = m.instanceMatrix.array as Float32Array;
      for (let q = 0, a = j * 16, b = i * 16; q < 16; q++) im[a + q] = matrices[b + q];
      if (colors) { const ic = m.instanceColor!.array as Float32Array; ic[j * 3] = colors[i * 3]; ic[j * 3 + 1] = colors[i * 3 + 1]; ic[j * 3 + 2] = colors[i * 3 + 2]; }
      for (const key of keys) ((m.geometry.getAttribute(key) as THREE.InstancedBufferAttribute).array as Float32Array)[j] = attrs![key][i];
    }
    this.meshes.forEach((m, k) => {
      if (!m) return;
      m.count = at[k];
      m.visible = at[k] > 0;
      const up = (a: THREE.InstancedBufferAttribute, size: number) => { a.clearUpdateRanges(); a.addUpdateRange(0, at[k] * size); a.needsUpdate = true; };
      if (!at[k]) return;
      up(m.instanceMatrix, 16);
      if (m.instanceColor) up(m.instanceColor, 3);
      for (const key of keys) up(m.geometry.getAttribute(key) as THREE.InstancedBufferAttribute, 1);
    });
    this.lastCount = this.drawCount;
  }

  dispose() { for (const m of this.meshes) m?.dispose(); }
}
