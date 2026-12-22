// 樹的幾何（照參考圖）：
//  - 闊葉樹、櫻花：一叢 6～7 顆圓鼓鼓的團塊（略扁的球）組成樹冠，紅棕色的粗樹幹、往上分叉
//  - 松樹：四層往下垂的裙擺，每層下緣是一圈圓圓的波浪（像聖誕樹）
// 全部是有索引的平滑網格（法向量平滑＝軟陶感），單位公尺，實例矩陣再縮放進場景。

import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { LITE } from '../lib/config';
import type { SeasonColors } from './season';

const TRUNK = new THREE.Color('#A8603E');
const TRUNK_DARK = new THREE.Color('#8A4C33');

/** 只留 position、normal（之後加 color），才能合併 */
function clean(geo: THREE.BufferGeometry) {
  for (const k of Object.keys(geo.attributes)) if (k !== 'position' && k !== 'normal') geo.deleteAttribute(k);
  return geo;
}

/** 平滑的單位球（有索引：頂點共用，平滑法向量＝位置本身） */
function unitBall(detail: number) {
  const g = new THREE.IcosahedronGeometry(1, detail);
  g.deleteAttribute('normal');
  g.deleteAttribute('uv');
  const m = mergeVertices(g, 1e-5);
  const p = m.getAttribute('position');
  const n = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const l = Math.hypot(x, y, z) || 1;
    n[i * 3] = x / l; n[i * 3 + 1] = y / l; n[i * 3 + 2] = z / l;
  }
  m.setAttribute('normal', new THREE.BufferAttribute(n, 3));
  return m;
}
/** 精細度：0 近看、1 中距離、2 遠景（見 lod.ts）；3 只給大草原那一棵特大的樹（放大四倍，面數少會看到稜角） */
export type TreeLod = 0 | 1 | 2 | 3;
// 樹冠的團塊：近看 180 面、中距離 80 面、遠景 20 面（法向量平滑，遠遠看還是圓滾滾的）
const BALLS = [unitBall(LITE ? 1 : 2), unitBall(1), unitBall(0), unitBall(LITE ? 3 : 5)];

function paint(geo: THREE.BufferGeometry, f: (i: number, nx: number, ny: number, nz: number, y: number) => THREE.Color) {
  const n = geo.getAttribute('normal'), p = geo.getAttribute('position');
  const arr = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const c = f(i, n.getX(i), n.getY(i), n.getZ(i), p.getY(i));
    arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}

function trunkParts(h: number, r0: number, r1: number, branches: number, lod: TreeLod) {
  const simple = LITE || lod === 1 || lod === 2;
  if (lod === 2) branches = 0;
  const parts: THREE.BufferGeometry[] = [];
  const tmp = new THREE.Color();
  const shade = (_i: number, nx: number, _ny: number, nz: number) => tmp.copy(TRUNK).lerp(TRUNK_DARK, 0.5 - 0.5 * (nx * 0.6 + nz * 0.8));
  const main = clean(new THREE.CylinderGeometry(r1, r0, h, lod === 2 ? 4 : simple ? 6 : 9, simple ? 1 : 2, lod === 2));
  main.translate(0, h / 2, 0);
  parts.push(paint(main, shade));
  for (let b = 0; b < branches; b++) {
    const ang = (b / branches) * Math.PI * 2 + 0.4;
    const br = clean(new THREE.CylinderGeometry(r1 * 0.5, r1 * 0.85, h * 0.62, simple ? 5 : 7, 1));
    br.translate(0, h * 0.31, 0);
    br.applyMatrix4(new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(Math.sin(ang), 0, -Math.cos(ang)), 0.62));
    br.translate(0, h * 0.78, 0);
    parts.push(paint(br, shade));
  }
  return parts;
}

export interface TreeGeo { geo: THREE.BufferGeometry; canopy: Array<{ start: number; count: number; pal: SeasonColors; shade: Float32Array }> }

/** 團塊樹冠：lumps = [x, y, z, rx, ry, rz]；每顆團塊上亮下暗 */
function blobTree(lumps: number[][], pal: SeasonColors[], trunkH: number, trunkR: number, lod: TreeLod): TreeGeo {
  const parts = trunkParts(trunkH, trunkR, trunkR * 0.7, 3, lod);
  // 二十面體的頂點在球面上、面在球面內，遠景版放大一點補回體積
  const grow = lod === 2 ? 1.12 : 1;
  let yLo = Infinity, yHi = -Infinity;
  for (const [, y, , , ry] of lumps) { yLo = Math.min(yLo, y - ry); yHi = Math.max(yHi, y + ry); }
  const shades: Float32Array[] = [];
  for (const [x, y, z, rx, ry, rz] of lumps) {
    const g = BALLS[lod].clone();
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(rx * grow, ry * grow, rz * grow)));
    const n = g.getAttribute('normal'), p = g.getAttribute('position');
    const sh = new Float32Array(p.count);
    for (let i = 0; i < p.count; i++) {
      const up = 0.5 + 0.5 * n.getY(i); // 朝上 1、朝下 0
      const hRel = (p.getY(i) - yLo) / (yHi - yLo);
      sh[i] = Math.min(1.12, 0.6 + 0.36 * up + 0.2 * hRel);
    }
    shades.push(sh);
    paint(g, () => new THREE.Color(1, 1, 1)); // 換季時由 season.ts 寫入
    parts.push(g);
  }
  const geo = mergeGeometries(parts, false)!;
  const canopy: TreeGeo['canopy'] = [];
  let start = 0;
  const trunkCount = parts.length - lumps.length;
  for (let i = 0; i < parts.length; i++) {
    const count = parts[i].getAttribute('position').count;
    if (i >= trunkCount) {
      const li = i - trunkCount;
      canopy.push({ start, count, pal: pal[li % pal.length], shade: shades[li] });
    }
    start += count;
  }
  parts.forEach((p) => p.dispose());
  return { geo, canopy };
}

export function broadTree(pal: SeasonColors[], lod: TreeLod = 0): TreeGeo {
  return blobTree(
    [
      [0, 5.2, 0, 2.5, 2.1, 2.5],
      [1.9, 4.6, 0.7, 1.8, 1.55, 1.8],
      [-1.8, 4.7, 0.8, 1.75, 1.5, 1.75],
      [0.4, 4.4, -1.9, 1.8, 1.5, 1.8],
      [-1.2, 4.5, -1.4, 1.5, 1.3, 1.5],
      [1.0, 6.5, -0.2, 1.65, 1.4, 1.65],
      [-0.9, 6.3, 0.5, 1.45, 1.25, 1.45],
    ],
    pal, 4.0, 0.42, lod,
  );
}

export function cherryTree(pal: SeasonColors[], lod: TreeLod = 0): TreeGeo {
  return blobTree(
    [
      [0, 4.6, 0, 2.4, 1.8, 2.4],
      [1.9, 4.3, 0.5, 1.7, 1.35, 1.7],
      [-1.8, 4.2, 0.7, 1.6, 1.3, 1.6],
      [0.3, 4.1, -1.8, 1.65, 1.3, 1.65],
      [-0.6, 5.7, -0.4, 1.5, 1.2, 1.5],
      [0.9, 5.6, 0.8, 1.3, 1.1, 1.3],
    ],
    pal, 3.5, 0.38, lod,
  );
}

// ---------- 松樹 ----------
const PINE_LIGHT = new THREE.Color('#5E9B4A');
const PINE_DARK = new THREE.Color('#2E6234');

/** 一層裙擺：上面是圓錐、下緣一圈往下垂的圓波浪、底面微微內凹 */
function pineTier(R: number, H: number, y0: number, lobes: number, phase: number, lod: TreeLod) {
  // [離中心比例, 高度比例, 波浪權重]
  const full: Array<[number, number, number]> = [
    [0.1, 0.92, 0], [0.28, 0.72, 0.04], [0.48, 0.5, 0.14], [0.68, 0.29, 0.34], [0.85, 0.12, 0.64],
    [0.96, 0.02, 0.9], [1.0, -0.07, 1], [0.95, -0.14, 1], [0.78, -0.14, 0.8], [0.45, -0.08, 0.3], [0.14, -0.04, 0],
  ];
  const prof = lod === 0 ? full : full.filter((_, i) => (lod === 1 ? [1, 3, 5, 6, 7, 9] : [3, 6, 8]).includes(i));
  // 遠景版不做波浪（一圈 8 段取樣不到 7 個波，會歪），直接用平均半徑
  const SEG = lod === 2 ? 8 : lobes * (LITE || lod === 1 ? 3 : 5);
  const pos: number[] = [];
  pos.push(0, y0 + H, 0); // 頂點
  for (let k = 0; k < SEG; k++) {
    const ph = (k / SEG) * Math.PI * 2;
    const w = lod === 2 ? 0.45 : Math.pow(0.5 + 0.5 * Math.cos(lobes * ph + phase), 1.4);
    for (const [rho, yy, e] of prof) {
      const r = rho * R * (1 + 0.15 * e * w);
      pos.push(Math.cos(ph) * r, y0 + yy * H - 0.17 * H * e * w, Math.sin(ph) * r);
    }
  }
  pos.push(0, y0 - 0.04 * H, 0); // 底
  const NP = prof.length, bottom = 1 + SEG * NP;
  const idx: number[] = [];
  for (let k = 0; k < SEG; k++) {
    const k1 = (k + 1) % SEG;
    const a0 = 1 + k * NP, b0 = 1 + k1 * NP;
    idx.push(0, b0, a0);
    for (let i = 0; i < NP - 1; i++) idx.push(a0 + i, b0 + i, a0 + i + 1, b0 + i, b0 + i + 1, a0 + i + 1);
    idx.push(a0 + NP - 1, b0 + NP - 1, bottom);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  // 方向檢查：第 0 根的上表面要朝外
  const n = g.getAttribute('normal');
  if (n.getX(1 + (lod === 0 ? 3 : 0)) < 0) {
    for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
    g.setIndex(idx);
    g.computeVertexNormals();
  }
  const tmp = new THREE.Color();
  return paint(g, (_i, _nx, ny, _nz, y) => {
    const up = 0.5 + 0.5 * ny;
    const hRel = (y - y0) / H;
    return tmp.copy(PINE_DARK).lerp(PINE_LIGHT, Math.min(1, 0.25 + 0.75 * up * (0.75 + 0.35 * hRel)));
  });
}

export function pineTree(lod: TreeLod = 0): THREE.BufferGeometry {
  const parts = trunkParts(2.0, 0.34, 0.26, 0, lod);
  const tiers: Array<[number, number, number]> = [[2.6, 2.3, 1.3], [2.1, 2.0, 2.75], [1.6, 1.8, 4.0], [1.05, 1.6, 5.1]];
  tiers.forEach(([R, H, y0], i) => parts.push(pineTier(R, H, y0, 7, i * 0.45, lod)));
  const geo = mergeGeometries(parts, false)!;
  parts.forEach((p) => p.dispose());
  return geo;
}
