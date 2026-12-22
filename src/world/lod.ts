// 遠近兩三種精細度的大量實例（2026-12-22 流暢度）：
// 全島六千多棵樹、三千多扇窗原本不管多遠都畫最精細的模型，一格畫面要畫三千萬個三角形，縮放、旋轉就會頓。
// 這裡把同一批東西依「離鏡頭多遠」分到不同精細度的 InstancedMesh：近的用細緻版、遠的用簡化版（遠處只有幾十個像素，看不出差別）。
//  - 分組只在鏡頭移動超過一小段距離時重算，靜止時完全不花時間
//  - 有遲滯（要多走 12% 才換回來），鏡頭在分界附近微動時不會一直換
//  - 所有等級加起來永遠是全部的實例（不做視野剔除），靜態陰影貼圖隨時重畫都是完整的

import * as THREE from 'three';

export interface LodLevel { geo: THREE.BufferGeometry; mat: THREE.Material; /** 離鏡頭多遠以內用這一級（場景單位）；最後一級填 Infinity */ far: number }
export interface LodOptions {
  count: number;
  matrices: Float32Array; // count × 16
  colors?: Float32Array; // count × 3
  /** 每個實例一個數字的自訂屬性 */
  attrs?: Record<string, Float32Array>;
  castShadow?: boolean;
  receiveShadow?: boolean;
}

export class LodInstances extends THREE.Group {
  private meshes: THREE.InstancedMesh[] = [];
  private level: Uint8Array;
  private last = new THREE.Vector3(Infinity, 0, 0);
  private lastCount = -1;
  private cam = new THREE.Vector3();
  /** 畫前面幾個（畫質降級時變少） */
  drawCount: number;

  constructor(private levels: LodLevel[], private o: LodOptions) {
    super();
    this.drawCount = o.count;
    this.level = new Uint8Array(o.count).fill(levels.length - 1);
    const n = Math.max(1, o.count);
    // 全部實例的包圍球（每一級共用，視野外整批跳過）
    const box = new THREE.Box3(), p = new THREE.Vector3();
    for (let i = 0; i < o.count; i++) box.expandByPoint(p.set(o.matrices[i * 16 + 12], o.matrices[i * 16 + 13], o.matrices[i * 16 + 14]));
    const sphere = box.getBoundingSphere(new THREE.Sphere());
    sphere.radius += 3;
    for (const l of levels) {
      const geo = l.geo;
      for (const k of Object.keys(o.attrs ?? {})) geo.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(n), 1).setUsage(THREE.DynamicDrawUsage));
      const m = new THREE.InstancedMesh(geo, l.mat, n);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      if (o.colors) m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage);
      m.castShadow = !!o.castShadow;
      m.receiveShadow = !!o.receiveShadow;
      m.boundingSphere = sphere;
      m.count = 0;
      this.meshes.push(m);
      this.add(m);
    }
    this.fill();
  }

  /** 每一格呼叫；鏡頭沒動就直接返回 */
  update(camera: THREE.Camera) {
    this.cam.setFromMatrixPosition(camera.matrixWorld);
    this.worldToLocal(this.cam);
    const moved = this.cam.distanceTo(this.last);
    if (moved < 1.5 && this.lastCount === this.drawCount) return;
    this.last.copy(this.cam);
    const { matrices: M } = this.o, L = this.levels, { x, y, z } = this.cam;
    let changed = this.lastCount !== this.drawCount;
    for (let i = 0; i < this.o.count; i++) {
      const dx = M[i * 16 + 12] - x, dy = M[i * 16 + 13] - y, dz = M[i * 16 + 14] - z;
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz), cur = this.level[i];
      let k = 0;
      while (k < L.length - 1 && d > L[k].far * (cur <= k ? 1.12 : 1)) k++;
      if (k !== cur) { this.level[i] = k; changed = true; }
    }
    if (changed) this.fill();
  }

  private fill() {
    const { matrices, colors, attrs, count } = this.o;
    const n = Math.min(count, this.drawCount);
    const at = new Uint32Array(this.levels.length);
    const keys = Object.keys(attrs ?? {});
    for (let i = 0; i < n; i++) {
      const k = this.level[i], m = this.meshes[k], j = at[k]++;
      const im = m.instanceMatrix.array as Float32Array;
      for (let q = 0, a = j * 16, b = i * 16; q < 16; q++) im[a + q] = matrices[b + q];
      if (colors) { const ic = m.instanceColor!.array as Float32Array; ic[j * 3] = colors[i * 3]; ic[j * 3 + 1] = colors[i * 3 + 1]; ic[j * 3 + 2] = colors[i * 3 + 2]; }
      for (const key of keys) ((m.geometry.getAttribute(key) as THREE.InstancedBufferAttribute).array as Float32Array)[j] = attrs![key][i];
    }
    this.meshes.forEach((m, k) => {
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

  dispose() { for (const m of this.meshes) m.dispose(); }
}
