// 學生活動中心與學生餐廳之間、往宿舍方向的三角形綠地（2026-12-08 使用者，照 Google 衛星與街景）：
//  - 三邊都是路：東北邊大學路、另外兩邊往宿舍車道；綠地是草皮
//  - 沿大學路一排修剪成方塊的低矮綠籬，綠籬後面一條紅葉灌木花圃
//  - 中間偏南一座深色銅雕（往上捲起的鳥／浪形），立在黑色圓石座上，旁邊幾顆大石頭、前面一排扁平踏石
// 位置資料在 spotsHidden.ts（TRI_POLY、STATUE）。

import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { CLAY, M } from '../lib/config';
import { type P2 } from '../lib/geo';
import { mulberry32 } from '../lib/rng';
import { drapePad } from './AreaPads';
import { Acc, block, rectAt, tube, type V3 } from './buildingGeometry';
import { getGrid, groundY } from './grid';
import { STATUE, TRI_POLY } from './spotsHidden';

const K = M * 1.6;
const SCULPT = 2.4; // 雕像放大一點，從遠處也看得出來

interface Inst { pos: THREE.Vector3; scale: THREE.Vector3; rot: THREE.Euler; shade: number }

function build() {
  const g = getGrid();
  const gy = (x: number, z: number) => groundY(g, x, z) ?? 0;
  const rnd = mulberry32(5521);
  const keys = ['lawn', 'hedge', 'redbed', 'soil', 'plinth', 'bronze'] as const;
  const A = Object.fromEntries(keys.map((k) => [k, new Acc()])) as Record<(typeof keys)[number], Acc>;
  for (const a of Object.values(A)) a.b = -1;
  const stones: Inst[] = [];
  const toScene = (poly: P2[]): P2[] => poly.map(([x, z]) => [x * M, z * M]);
  const y0 = gy(STATUE[0], STATUE[1]);

  // 草皮
  drapePad(A.lawn, toScene(TRI_POLY), 0.03, y0);

  // 沿大學路（TRI_POLY 前兩段：北角 → 中段 → 東角）的方塊綠籬，每段之間留縫；後面一條紅葉花圃
  for (let s = 1; s <= 2; s++) {
    const [ax, az] = TRI_POLY[s - 1], [bx, bz] = TRI_POLY[s];
    const L = Math.hypot(bx - ax, bz - az), u: P2 = [(bx - ax) / L, (bz - az) / L];
    const n: P2 = [-u[1], u[0]]; // 往三角形裡面（TRI_POLY 是順時針：北→東→西南）
    const inward = (() => {
      const cx = (TRI_POLY[0][0] + TRI_POLY[2][0] + TRI_POLY[3][0]) / 3, cz = (TRI_POLY[0][1] + TRI_POLY[2][1] + TRI_POLY[3][1]) / 3;
      return ((cx - ax) * n[0] + (cz - az) * n[1]) > 0 ? 1 : -1;
    })();
    const ni: P2 = [n[0] * inward, n[1] * inward];
    for (let d = 3; d < L - 3; d += 5.6) {
      const len = Math.min(4.8, L - 3 - d);
      if (len < 1.5) break;
      const c: P2 = [ax + u[0] * (d + len / 2) + ni[0] * 1.6, az + u[1] * (d + len / 2) + ni[1] * 1.6];
      const yb = gy(c[0], c[1]);
      block(A.hedge, toScene(rectAt(c[0], c[1], u, ni, len / 2, 1.0)), yb - 0.2, yb + 0.95 * K, 0.06);
    }
    if (s === 1) {
      const c: P2 = [ax + u[0] * L * 0.55 + ni[0] * 4.6, az + u[1] * L * 0.55 + ni[1] * 4.6];
      const yb = gy(c[0], c[1]);
      block(A.redbed, toScene(rectAt(c[0], c[1], u, ni, L * 0.32, 1.4)), yb - 0.2, yb + 0.5 * K, 0.08);
    }
  }

  // 雕像：黑色圓石座＋往上捲的銅雕（一串由粗到細的圓管沿螺旋往上、最上面一顆頭和兩片尾羽）
  const [sx, sz] = STATUE;
  const P = (a: number, b: number, h: number): V3 => [sx * M + a * K * SCULPT, y0 + h * K * SCULPT, sz * M + b * K * SCULPT];
  tube(A.plinth, P(0, 0, -0.3), P(0, 0, 0.42), 0.6 * K * SCULPT, 0.66 * K * SCULPT, 16);
  tube(A.plinth, P(0, 0, 0.42), P(0, 0, 0.5), 0.56 * K * SCULPT, 0.5 * K * SCULPT, 16);
  {
    // 銅雕：從石座往一側彎出去、再往上往回捲成一道大浪（照街景：像昂首的鳥／捲起的浪），頂端一排浪花尖
    const pts: V3[] = [];
    const N = 22, cH = 1.35, R = 0.62;
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const th = (270 - t * 250) * (Math.PI / 180); // 270° 底下 → 180° 左邊 → 90° 頂上 → 20° 往右前方
      const r = R * (1 - 0.12 * t);
      pts.push(P(Math.cos(th) * r, 0.08 * Math.sin(t * Math.PI), cH + Math.sin(th) * r * 1.1));
    }
    pts[0] = P(0, 0, 0.5);
    for (let i = 1; i < pts.length; i++) {
      const r0 = (0.3 - 0.2 * ((i - 1) / N)) * K * SCULPT, r1 = (0.3 - 0.2 * (i / N)) * K * SCULPT;
      tube(A.bronze, pts[i - 1], pts[i], r0, r1, 12);
    }
    // 浪花尖：沿頂上那一段往外上方伸出幾根
    for (const [i, len] of [[12, 0.32], [14, 0.4], [16, 0.34], [18, 0.26]] as const) {
      const p = pts[i], q = pts[i + 1];
      const dx = q[0] - p[0], dy = q[1] - p[1];
      const l = Math.hypot(dx, dy) || 1;
      // 垂直於曲線、往外（遠離圓心）
      const cx = pts[0][0], cy = P(0, 0, cH)[1];
      let nx = -dy / l, ny = dx / l;
      if ((p[0] - cx) * nx + (p[1] - cy) * ny < 0) { nx = -nx; ny = -ny; }
      tube(A.bronze, p, [p[0] + nx * len * K * SCULPT, p[1] + ny * len * K * SCULPT, p[2]], 0.09 * K * SCULPT, 0.02 * K * SCULPT, 8);
    }
  }
  // 座旁的大石頭
  for (const [a, b, s] of [[0.95, 0.4, 0.55], [-0.85, 0.55, 0.5], [0.2, 1.05, 0.45], [-0.4, -0.9, 0.4]]) {
    stones.push({ pos: new THREE.Vector3(...P(a, b, s * 0.25)), scale: new THREE.Vector3(s, s * 0.7, s * 0.85).multiplyScalar(K * SCULPT), rot: new THREE.Euler(0, rnd() * 6, 0), shade: 0.55 + rnd() * 0.1 });
  }
  // 前面一排扁平踏石（往西南、往宿舍那一側）
  const toward: P2 = (() => { const dx = TRI_POLY[3][0] - sx, dz = TRI_POLY[3][1] - sz, l = Math.hypot(dx, dz); return [dx / l, dz / l]; })();
  for (let k = 0; k < 5; k++) {
    const d = 3 + k * 1.6, side = (k % 2 ? 0.5 : -0.5);
    const px = sx + toward[0] * d - toward[1] * side, pz = sz + toward[1] * d + toward[0] * side;
    stones.push({ pos: new THREE.Vector3(px * M, gy(px, pz) + 0.02, pz * M), scale: new THREE.Vector3(0.5, 0.12, 0.38).multiplyScalar(K * SCULPT), rot: new THREE.Euler(0, rnd() * 6, 0), shade: 0.82 + rnd() * 0.1 });
  }

  const colors: Record<(typeof keys)[number], string> = {
    lawn: '#79B957', hedge: '#3F8A3A', redbed: '#B4413F', soil: '#7A5A3E', plinth: '#55565A', bronze: '#3E4448',
  };
  return { parts: keys.map((k) => ({ geo: A[k].geometry(), color: colors[k] })), stones };
}

export function StudentTriangle() {
  const built = useMemo(build, []);
  const mats = useMemo(() => built.parts.map((p) => new THREE.MeshStandardMaterial({ color: p.color, ...CLAY })), [built]);
  const stoneGeo = useMemo(() => new THREE.IcosahedronGeometry(1, 1), []);
  const stoneMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#9A9890', ...CLAY, flatShading: true }), []);
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
    built.stones.forEach((s, i) => {
      mesh.setMatrixAt(i, m.compose(s.pos, q.setFromEuler(s.rot), s.scale));
      mesh.setColorAt(i, c.setScalar(s.shade));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [built]);
  return (
    <group>
      {built.parts.map((p, i) => <mesh key={i} geometry={p.geo} material={mats[i]} receiveShadow castShadow={i > 0} />)}
      <instancedMesh ref={ref} args={[stoneGeo, stoneMat, built.stones.length]} castShadow />
    </group>
  );
}
