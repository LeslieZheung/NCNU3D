// 星空廣場（2026-12-08 使用者：學生活動中心旁的半弧形廣場，街景拍不到，照 Google 衛星）：
//  - 學生活動中心（學生會）南邊、體育健康中心東北、大學路西側；OSM 有「星空廣場」這塊
//  - 衛星：中間一塊圓形草地，外面一圈淺色鋪面，北半邊是一階一階的弧形座位（像小型劇場），南邊切平成一條舞台邊
//  - 四周一整圈濃密的樹（樹在 grid.ts 用樹列種，南邊留一個開口）
//  - 「星空」：鋪面外緣一圈小地燈，晚上會亮

import { useFrame } from '@react-three/fiber';
import { useMemo } from 'react';
import * as THREE from 'three';
import { CLAY, M } from '../lib/config';
import { type P2 } from '../lib/geo';
import { drapePad } from './AreaPads';
import { Acc, tube, type V3 } from './buildingGeometry';
import { getGrid, groundY } from './grid';
import { skyNow } from './skyNow';
import { STAR_PLAZA } from './spotsHidden';

const K = M * 1.6;

function build() {
  const g = getGrid();
  const { c, r, cut } = STAR_PLAZA;
  const y0 = groundY(g, c[0], c[1]) ?? 0;
  const keys = ['pave', 'step', 'lawn', 'curb', 'stage', 'post'] as const;
  const A = Object.fromEntries(keys.map((k) => [k, new Acc()])) as Record<(typeof keys)[number], Acc>;
  for (const a of Object.values(A)) a.b = -1;
  const toScene = (poly: P2[]): P2[] => poly.map(([x, z]) => [x * M, z * M]);
  const at = (rad: number, deg: number): P2 => [c[0] + Math.cos((deg * Math.PI) / 180) * rad, c[1] + Math.sin((deg * Math.PI) / 180) * rad];

  /** 半徑 rad 的圓，南邊（+z）在 z＝c.z＋cut 切平 */
  const cutDisc = (rad: number): P2[] => {
    const out: P2[] = [];
    for (let a = 0; a < 360; a += 6) {
      const p = at(rad, a);
      out.push([p[0], Math.min(p[1], c[1] + cut)]);
    }
    return out;
  };
  // 外圈淺色鋪面
  drapePad(A.pave, toScene(cutDisc(r)), 0.07, y0);
  // 北半邊兩階弧形座位：一段一段的弧形矮台（角度只取在切線北邊的部分）
  const arcBand = (r0: number, r1: number, h: number) => {
    const a0 = (Math.asin(Math.min(1, cut / r1)) * 180) / Math.PI; // 切線跟外圓的交角
    const from = 180 - a0, to = 360 + a0;
    const seg = 10;
    for (let a = from; a < to - 0.1; a += seg) {
      const b = Math.min(to, a + seg - 1.2);
      const pts: P2[] = [];
      for (let t = a; t <= b + 1e-6; t += (b - a) / 4) pts.push(at(r1, t));
      for (let t = b; t >= a - 1e-6; t -= (b - a) / 4) pts.push(at(r0, t));
      const yb = Math.min(...pts.map((p) => groundY(g, p[0], p[1]) ?? y0));
      // 用薄板疊出台階（block 不能做弧形，改用細分的四邊形掃出來）
      const poly = toScene(pts);
      const top = yb + h * K;
      const base = yb - 0.15;
      const n = poly.length;
      for (let i = 0; i < n; i++) {
        const p = poly[i], q = poly[(i + 1) % n];
        const nx = q[1] - p[1], nz = -(q[0] - p[0]);
        const l = Math.hypot(nx, nz) || 1;
        const i0 = A.step.pos.length / 3;
        A.step.v(p[0], base, p[1], nx / l, 0, nz / l); A.step.v(q[0], base, q[1], nx / l, 0, nz / l);
        A.step.v(q[0], top, q[1], nx / l, 0, nz / l); A.step.v(p[0], top, p[1], nx / l, 0, nz / l);
        A.step.idx.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3, i0, i0 + 2, i0 + 1, i0, i0 + 3, i0 + 2);
      }
      const tris = THREE.ShapeUtils.triangulateShape(poly.map(([x, z]) => new THREE.Vector2(x, z)), []);
      const i0 = A.step.pos.length / 3;
      for (const [x, z] of poly) A.step.v(x, top, z, 0, 1, 0);
      for (const [a1, b1, c1] of tris) A.step.idx.push(i0 + a1, i0 + b1, i0 + c1, i0 + a1, i0 + c1, i0 + b1);
    }
  };
  arcBand(r * 0.62, r * 0.74, 0.35);
  arcBand(r * 0.8, r * 0.93, 0.7);
  // 中間圓形草地＋一圈白色緣石
  drapePad(A.curb, toScene(cutDisc(r * 0.52)), 0.09, y0);
  drapePad(A.lawn, toScene(cutDisc(r * 0.47)), 0.11, y0);
  // 南邊切平的那一條：石材舞台邊
  {
    const hw = Math.sqrt(Math.max(0, r * r - cut * cut));
    const z0 = c[1] + cut - 1.2, z1 = c[1] + cut + 1.4;
    drapePad(A.stage, toScene([[c[0] - hw, z0], [c[0] + hw, z0], [c[0] + hw, z1], [c[0] - hw, z1]]), 0.1, y0);
  }
  // 「星空」地燈：鋪面外緣一圈短柱（燈頭另外畫成會發光的小球）
  const lamps: V3[] = [];
  for (let a = 0; a < 360; a += 20) {
    const p = at(r - 0.6, a);
    if (p[1] > c[1] + cut - 0.5) continue;
    const yb = groundY(g, p[0], p[1]) ?? y0;
    tube(A.post, [p[0] * M, yb, p[1] * M], [p[0] * M, yb + 0.45 * K, p[1] * M], 0.05 * K, 0.05 * K, 6);
    lamps.push([p[0] * M, yb + 0.5 * K, p[1] * M]);
  }
  const colors: Record<(typeof keys)[number], string> = {
    pave: '#CFCAC0', step: '#DDD8CD', lawn: '#7FBF5A', curb: '#F1EEE7', stage: '#B9B3A8', post: '#4C5358',
  };
  return { parts: keys.map((k) => ({ geo: A[k].geometry(), color: colors[k] })), lamps };
}

export function StarPlaza() {
  const built = useMemo(build, []);
  const mats = useMemo(() => built.parts.map((p) => new THREE.MeshStandardMaterial({ color: p.color, ...CLAY })), [built]);
  const lampGeo = useMemo(() => new THREE.SphereGeometry(0.09 * K, 10, 8), []);
  const lampMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#FFF3C4', emissive: '#FFD970', emissiveIntensity: 0, ...CLAY }), []);
  useFrame(() => { lampMat.emissiveIntensity = 1.6 * skyNow.night; });
  return (
    <group>
      {built.parts.map((p, i) => <mesh key={i} geometry={p.geo} material={mats[i]} receiveShadow castShadow={i === 1} />)}
      {built.lamps.map((l, i) => <mesh key={i} geometry={lampGeo} material={lampMat} position={l} />)}
    </group>
  );
}
