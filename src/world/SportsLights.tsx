// 夜間球場、田徑場照明（2026-12-09 使用者：體育館旁的球場群、操場晚上亮到 21:30）
// 每塊場地四周幾根高燈桿，燈頭發光；場地上鋪一層暖白色的加亮光罩（加法混合）。
// 天黑（skyNow.night）而且時間在 21:30 以前才亮。

import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import campus from '../data/campus.json';
import type { CampusData } from '../data/types';
import { CLAY, M } from '../lib/config';
import { bbox, pointInPoly, type P2 } from '../lib/geo';
import { live } from '../state/store';
import { Acc, quad, tube, type V3 } from './buildingGeometry';
import { getGrid, groundY } from './grid';
import { skyNow } from './skyNow';

const data = campus as unknown as CampusData;
import { SPORTS_OFF } from './campusLights';
const OFF_HOUR = SPORTS_OFF; // 跟建築物、投光燈同一個熄燈時間（campusLights.ts）

function build() {
  const g = getGrid();
  const gy = (x: number, z: number) => groundY(g, x, z) ?? 0;
  const pole = new Acc(), head = new Acc(), glow = new Acc();
  for (const a of [pole, head, glow]) a.b = -1;
  const fields = data.areas.filter((a) => a.kind === 'court' || (a.kind === 'track' && a.name === '田徑場'));
  // 球場群合成一塊大範圍放燈桿；田徑場另外一塊
  const groups: P2[][][] = [fields.filter((a) => a.kind === 'court').map((a) => a.poly), fields.filter((a) => a.kind === 'track').map((a) => a.poly)];
  for (const polys of groups) {
    if (!polys.length) continue;
    const all = polys.flat();
    const b = bbox(all);
    const top = Math.max(...all.map(([x, z]) => gy(x, z)));
    const H = 1.6; // 燈桿高（場景單位，約 16 公尺）
    const pad = 3;
    const xs = [b.minX - pad, (b.minX + b.maxX) / 2, b.maxX + pad], zs = [b.minZ - pad, (b.minZ + b.maxZ) / 2, b.maxZ + pad];
    for (const x of xs) for (const z of zs) {
      if (x === xs[1] && z === zs[1]) continue;
      const y0 = gy(x, z);
      tube(pole, [x * M, y0 - 0.05, z * M], [x * M, top + H, z * M], 0.02, 0.014, 5);
      // 燈頭：一排四顆，朝場地中心
      const cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;
      const dx = cx - x, dz = cz - z, l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l, vx = -uz, vz = ux;
      const hy = top + H;
      for (let k = -1.5; k <= 1.5; k += 1) {
        const c: V3 = [x * M + vx * k * 0.06 + ux * 0.03, hy, z * M + vz * k * 0.06 + uz * 0.03];
        const r = 0.04;
        quad(head, [[c[0] - vx * r, c[1] - r, c[2] - vz * r], [c[0] + vx * r, c[1] - r, c[2] + vz * r], [c[0] + vx * r, c[1] + r, c[2] + vz * r], [c[0] - vx * r, c[1] + r, c[2] - vz * r]], [ux, 0.3, uz]);
        quad(head, [[c[0] + vx * r, c[1] - r, c[2] + vz * r], [c[0] - vx * r, c[1] - r, c[2] - vz * r], [c[0] - vx * r, c[1] + r, c[2] - vz * r], [c[0] + vx * r, c[1] + r, c[2] + vz * r]], [-ux, 0.3, -uz]);
      }
    }
    // 場地光罩：在每塊場地上方貼一層（格子取樣地形高度）
    for (const poly of polys) {
      const pb = bbox(poly);
      let yTop = -Infinity;
      for (let x = pb.minX; x <= pb.maxX; x += 2) for (let z = pb.minZ; z <= pb.maxZ; z += 2) if (pointInPoly(x, z, poly)) yTop = Math.max(yTop, gy(x, z));
      // 用多邊形本身三角化（邊緣平滑，不會一格一格）
      const shape = new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x * M, z * M)));
      const sg = new THREE.ShapeGeometry(shape);
      const pos = sg.getAttribute('position'), idx = sg.getIndex();
      const P = (k: number): V3 => [pos.getX(k), yTop + 0.03, pos.getY(k)];
      if (idx) for (let t = 0; t < idx.count; t += 3) quad(glow, [P(idx.getX(t)), P(idx.getX(t + 1)), P(idx.getX(t + 2)), P(idx.getX(t + 2))], [0, 1, 0]);
      sg.dispose();
    }
  }
  return { pole: pole.geometry(), head: head.geometry(), glow: glow.geometry() };
}

export function SportsLights() {
  const geo = useMemo(build, []);
  const poleMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#8A949C', ...CLAY }), []);
  const headMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#E8ECEF', emissive: '#FFF4D6', emissiveIntensity: 0, ...CLAY }), []);
  const glowMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#FFF1CF', side: THREE.DoubleSide, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }), []);
  const on = useRef(0);
  useFrame((_, dt) => {
    const h = ((live.hour % 24) + 24) % 24;
    const want = skyNow.night > 0.35 && h > 12 && h < OFF_HOUR ? skyNow.lightsOn : 0; // 全黑星空模式（lightsOn=0）時也關
    on.current += (want - on.current) * Math.min(1, dt * 3);
    headMat.emissiveIntensity = 4 * on.current;
    glowMat.opacity = 0.45 * on.current;
  });
  return (
    <group>
      <mesh geometry={geo.pole} material={poleMat} castShadow frustumCulled={false} />
      <mesh geometry={geo.head} material={headMat} frustumCulled={false} />
      <mesh geometry={geo.glow} material={glowMat} frustumCulled={false} renderOrder={2} />
    </group>
  );
}
