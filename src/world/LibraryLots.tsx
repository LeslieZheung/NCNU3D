// 全校停車場裡停的車（2026-12-22 使用者：停車場重繪、含機車）：位置照 parking.ts 的一排排停車格，圖書館機車停車場另外排。
// 汽車：有車窗、車頂、輪子、頭燈的小轎車；機車：前叉、龍頭、踏板、座墊、兩個輪子。
// 細節用頂點顏色（輪胎、玻璃深色），車身顏色用 instanceColor 乘上去；依位置分成幾群，鏡頭沒拍到的那幾群不畫。

import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CLAY, M } from '../lib/config';
import { pointInPoly, type P2 } from '../lib/geo';
import { mulberry32 } from '../lib/rng';
import { getGrid, groundY } from './grid';
import { parkingRows, STALL } from './parking';
import { carEdge } from './roadNet';
import { LIB_MOTO_LOT } from './spotsHidden';

/** 車子跟著停車格的比例（格子是真實尺寸），高度跟建築一樣放大一點 */
const S = M * 1.16, H = M * 1.5;
const SCOOTER_COLORS = ['#EDEAE3', '#4B5A70', '#B9403C', '#3C3C40', '#8DB3CF', '#D9C27A', '#6F8F7A'];
const CAR_COLORS = ['#F4F4F1', '#F4F4F1', '#F0EFEA', '#A7ADB3', '#4A5057', '#8A2A2E', '#4A6A98']; // 校園裡白車最多（空拍）

export interface Parked { x: number; y: number; z: number; color: string; rot: number }

export function parkedVehicles(): { cars: Parked[]; scooters: Parked[] } {
  const g = getGrid(), rnd = mulberry32(1208);
  const cars: Parked[] = [], scooters: Parked[] = [];
  const pick = (c: string[]) => c[Math.floor(rnd() * c.length)];
  const LIFT = 0.04;
  const add = (list: Parked[], x: number, z: number, rot: number, colors: string[]) => {
    if (list === scooters && carEdge(x, z) < -0.3) return; // 停車場中間穿過去的車道上不停
    const y = groundY(g, x, z);
    if (y !== null) list.push({ x, z, y: y + LIFT, rot, color: pick(colors) });
  };
  for (const r of parkingRows()) {
    const L = Math.hypot(r.b[0] - r.a[0], r.b[1] - r.a[1]) || 1, e: P2 = [(r.b[0] - r.a[0]) / L, (r.b[1] - r.a[1]) / L], n: P2 = [-e[1], e[0]];
    const m = Math.max(1, Math.round(L / STALL[r.kind])), st = L / m, mid = r.depth / 2;
    const P = (u: number, v: number): P2 => [r.a[0] + e[0] * u + n[0] * v, r.a[1] + e[1] * u + n[1] * v];
    const inward = Math.atan2(n[0] * r.depth, n[1] * r.depth), along = Math.atan2(e[0], e[1]);
    for (let k = 0; k < m; k++) {
      if (r.kind === 'moto') {
        // 一格停兩三台；整格空著的也有
        if (rnd() > r.occ + 0.25) continue;
        const c = Math.max(1, Math.floor((st - 0.3) / 0.95));
        for (let i = 0; i < c; i++) if (rnd() < r.occ + 0.15) add(scooters, ...P(k * st + 0.15 + ((i + 0.5) * (st - 0.3)) / c, mid + (rnd() - 0.5) * 0.15), inward + (rnd() - 0.5) * 0.12, SCOOTER_COLORS);
      } else if (rnd() < r.occ) {
        const flip = rnd() < 0.3 ? Math.PI : 0; // 有些倒車停
        add(cars, ...P((k + 0.5) * st, mid), (r.kind === 'side' ? along : inward) + flip + (rnd() - 0.5) * 0.03, CAR_COLORS);
      }
    }
  }
  // 圖書館機車停車場：東西向一排排
  const xs = LIB_MOTO_LOT.map((p) => p[0]), zs = LIB_MOTO_LOT.map((p) => p[1]), z0 = Math.min(...zs);
  for (let z = z0 + 2, i = 0; z < Math.max(...zs) - 1.5; z += 4, i++) for (let x = Math.min(...xs) + 1; x < Math.max(...xs) - 0.8; x += 1.05)
    if (rnd() > 0.22 && pointInPoly(x, z, LIB_MOTO_LOT)) add(scooters, x, z, (i % 2) * Math.PI, SCOOTER_COLORS);
  return { cars, scooters };
}

/** 上色的零件：側面輪廓 [z, y] 沿 x 擠出寬 w；taper＝上緣往內縮多少 */
function prism(prof: P2[], w: number, color: number, taper = 0) {
  const ys = prof.map((p) => p[1]), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const X = (y: number, s: number) => s * (w / 2 - (taper * (y - y0)) / (y1 - y0 || 1));
  const pos: number[] = [], n = prof.length;
  const tri = (...v: number[][]) => pos.push(...v.flat());
  const V = (i: number, s: number) => { const [z, y] = prof[i % n]; return [X(y, s), y, z]; };
  for (let i = 1; i < n - 1; i++) { tri(V(0, 1), V(i, 1), V(i + 1, 1)); tri(V(0, -1), V(i + 1, -1), V(i, -1)); }
  for (let i = 0; i < n; i++) { tri(V(i, 1), V(i, -1), V(i + 1, -1)); tri(V(i, 1), V(i + 1, -1), V(i + 1, 1)); }
  return paint(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)), color);
}
function paint(geo: THREE.BufferGeometry, color: number) {
  const q = geo.index ? geo.toNonIndexed() : geo, c = new THREE.Color(color), n = q.getAttribute('position').count;
  for (const k of Object.keys(q.attributes)) if (k !== 'position') q.deleteAttribute(k);
  q.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(), 3));
  return q;
}
const wheel = (x: number, z: number, r: number, w: number, seg: number) => paint(new THREE.CylinderGeometry(r, r, w, seg).rotateZ(Math.PI / 2).translate(x, r, z), 0x26282c);
const boxP = (w: number, h: number, d: number, x: number, y: number, z: number, color: number) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), color);
const finish = (parts: THREE.BufferGeometry[]) => { const g = mergeGeometries(parts)!; g.scale(S, H, S); g.computeVertexNormals(); return g; };

/** 小轎車：車頭朝 +z，長 4.3、寬 1.75 公尺 */
function carGeometry() {
  return finish([
    prism([[-2.12, 0.28], [2.1, 0.28], [2.15, 0.55], [1.95, 0.74], [1.0, 0.86], [-1.75, 0.9], [-2.1, 0.8]], 1.75, 0xffffff, 0.06),
    prism([[-1.72, 0.88], [1.02, 0.84], [0.3, 1.36], [-1.2, 1.38]], 1.56, 0x3c4a58, 0.14),
    prism([[-1.26, 1.36], [0.36, 1.34], [0.26, 1.42], [-1.16, 1.44]], 1.34, 0xffffff, 0.02),
    ...[-0.76, 0.76].flatMap((x) => [wheel(x, 1.32, 0.31, 0.24, 8), wheel(x, -1.32, 0.31, 0.24, 8)]),
    ...[-0.6, 0.6].flatMap((x) => [boxP(0.36, 0.12, 0.05, x, 0.62, 2.1, 0xfff6dc), boxP(0.34, 0.13, 0.05, x, 0.7, -2.1, 0xc23a34)]),
  ]);
}
/** 機車：車頭朝 +z，長 1.8 公尺 */
function scooterGeometry() {
  return finish([
    wheel(0, 0.66, 0.25, 0.13, 7), wheel(0, -0.62, 0.25, 0.13, 7),
    prism([[-0.92, 0.42], [-0.3, 0.3], [-0.22, 0.62], [-0.86, 0.74]], 0.34, 0xffffff, 0.03), // 車尾
    prism([[-0.3, 0.28], [0.42, 0.28], [0.42, 0.36], [-0.3, 0.36]], 0.32, 0x55585e), // 踏板
    prism([[0.36, 0.3], [0.62, 0.34], [0.5, 0.98], [0.36, 0.98]], 0.36, 0xffffff, 0.05), // 前擋板
    prism([[-0.88, 0.74], [-0.12, 0.68], [-0.14, 0.8], [-0.86, 0.84]], 0.3, 0x2d2d31, 0.02), // 座墊
    boxP(0.66, 0.05, 0.06, 0, 1.02, 0.4, 0x2d2d31), // 龍頭
    boxP(0.16, 0.12, 0.06, 0, 0.88, 0.56, 0xfff6dc), // 頭燈
  ]);
}

const CLUSTER = 160; // 公尺
function Fleet({ list, geo, mat }: { list: Parked[]; geo: THREE.BufferGeometry; mat: THREE.Material }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const o = new THREE.Object3D(), c = new THREE.Color();
    list.forEach((s, i) => {
      o.position.set(s.x * M, s.y, s.z * M);
      o.rotation.set(0, s.rot, 0);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      m.setColorAt(i, c.set(s.color));
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
  }, [list]);
  return <instancedMesh ref={ref} args={[geo, mat, list.length]} castShadow receiveShadow />;
}

export function LibraryLots() {
  const groups = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({ ...CLAY, vertexColors: true, flatShading: true });
    const { cars, scooters } = parkedVehicles();
    const split = (list: Parked[], geo: THREE.BufferGeometry) => {
      const by = new Map<string, Parked[]>();
      for (const v of list) { const k = `${Math.floor(v.x / CLUSTER)},${Math.floor(v.z / CLUSTER)}`; (by.get(k) ?? by.set(k, []).get(k)!).push(v); }
      return [...by.values()].map((l) => ({ list: l, geo, mat }));
    };
    return [...split(cars, carGeometry()), ...split(scooters, scooterGeometry())];
  }, []);
  return <group>{groups.map((q, i) => <Fleet key={i} {...q} />)}</group>;
}
