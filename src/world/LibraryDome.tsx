// 圖資大樓正對面、勵學坡起點的裝置藝術（使用者提供的 Google 街景截圖 2026-12-07）：
// 大學路東側一座方形石台，上面圓形底座＋鏡面玻璃半球（鋼拱、裡面小拱）、三根白色方柱（2026-12-08 使用者附照片）；
// 石台前角一塊黑色石碑，靠馬路那一側一排方形石樁。
// 跟街景比放大約 1.6 倍（Q 版：不放大的話鳥瞰時只有一個小點）。

import { useFrame } from '@react-three/fiber';
import { useMemo } from 'react';
import * as THREE from 'three';
import { campus } from '../data/types';
import { CLAY, M } from '../lib/config';
import { Acc, block, capPoly, fillet, rectAt } from './buildingGeometry';
import { getGrid, groundY } from './grid';
import { skyNow } from './skyNow';

/** 位置：勵學坡第一段的方向；石台中心在大學路東側路緣往裡約 8 公尺 */
export function domeSpot() {
  const r = campus.roads.find((x) => x.name === '勵學坡');
  const a = r?.pts[0] ?? [-272, -90], b = r?.pts[1] ?? [-215, -83];
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
  return { x: a[0] + ux * 13, z: a[1] + uz * 13, ux, uz };
}

const S = 1.6; // Q 版放大

function buildDome() {
  const g = getGrid();
  const sp = domeSpot();
  const cx = sp.x * M, cz = sp.z * M;
  const u: [number, number] = [sp.ux, sp.uz], n: [number, number] = [sp.uz, -sp.ux];
  const xz = (a: number, bb: number): [number, number] => [cx + u[0] * a + n[0] * bb, cz + u[1] * a + n[1] * bb];
  const y0 = (groundY(g, sp.x, sp.z) ?? 0);
  const top = y0 + 0.07;
  const stone = new Acc(), white = new Acc(), steel = new Acc(), dark = new Acc();
  for (const acc of [stone, white, steel, dark]) acc.b = -1;

  // 方形石台（12 × 9 公尺 × 1.6）
  const hw = 0.6, hd = 0.45;
  const plat = fillet(rectAt(cx, cz, u, n, hw * S, hd * S), 0.05, 3);
  block(stone, plat, y0 - 0.25, top, 0);
  // 石台上緣淺色收邊
  capPoly(white, fillet(rectAt(cx, cz, u, n, hw * S - 0.04, hd * S - 0.04), 0.04, 3), top + 0.004);

  // 鏡面玻璃半球（2026-12-08 使用者附街景照：金屬圓盤、灰色半球都不對，改成照片那樣）：
  // 圓形深色底座＋石材收邊環，上面一座鏡面玻璃半球；正面一道半圓鋼拱、頂上一道鋼骨往後，
  // 裡面一個小拱，底座左側（-n）三根白色方柱
  const R = 0.3 * S;
  const dc = xz(0.05 * S, 0.04 * S);
  const RB = R * 1.18; // 底座半徑
  const ring = (r: number, k = 48): [number, number][] =>
    Array.from({ length: k }, (_, i) => {
      const t = (i / k) * Math.PI * 2;
      return [dc[0] + Math.cos(t) * r, dc[1] + Math.sin(t) * r];
    });
  block(stone, ring(RB), top, top + 0.035, 0);
  capPoly(steel, ring(RB - 0.03), top + 0.038); // 底座面：中灰（太黑的話玻璃看起來像實心）
  const yb = top + 0.038;
  const dome = new THREE.SphereGeometry(R, 48, 18, 0, Math.PI * 2, 0, Math.PI / 2);
  dome.translate(dc[0], yb, dc[1]);
  // 鋼拱：沿半圓排一串細方塊（tube 用不到曲線，這樣比較省）
  const arc = (r: number, ax: [number, number], y: number, w: number) => {
    const K = 20;
    for (let i = 0; i < K; i++) {
      const t0 = (i / K) * Math.PI, t1 = ((i + 1) / K) * Math.PI;
      const p0: [number, number, number] = [dc[0] + ax[0] * Math.cos(t0) * r, y + Math.sin(t0) * r, dc[1] + ax[1] * Math.cos(t0) * r];
      const p1: [number, number, number] = [dc[0] + ax[0] * Math.cos(t1) * r, y + Math.sin(t1) * r, dc[1] + ax[1] * Math.cos(t1) * r];
      const d = new THREE.Vector3(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]);
      const bx = new THREE.BoxGeometry(w, d.length() + w * 0.6, w);
      bx.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
      bx.translate((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, (p0[2] + p1[2]) / 2);
      ribs.push(bx);
    }
  };
  const ribs: THREE.BufferGeometry[] = [];
  arc(R * 1.01, n, yb, 0.035); // 正面那道（跨在 n 方向，面向圖書館與大學路）
  arc(R * 1.01, u, yb, 0.022); // 頂上往後那道
  arc(R * 0.42, n, yb, 0.02); // 裡面的小拱
  const inner = new THREE.SphereGeometry(R * 0.42, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2);
  inner.translate(dc[0], yb, dc[1]);
  // 三根白色方柱：底座左前方，前高後低
  for (const [k, hgt] of [[0, 0.62], [1, 0.55], [2, 0.5]] as const) {
    const [px, pz] = xz(-R * 0.55 + k * 0.1, -RB - 0.07 + k * 0.02);
    block(white, rectAt(px, pz, u, n, 0.035, 0.035), top, top + hgt * R * 1.6, 0.006);
  }

  // 黑色石碑（石台前角，上面斜斜的）
  const tb = xz(-hw * S + 0.16, -hd * S + 0.14);
  block(dark, rectAt(tb[0], tb[1], u, n, 0.07, 0.05), top, top + 0.06, 0.01);
  block(dark, rectAt(tb[0], tb[1], u, n, 0.05, 0.035), top + 0.06, top + 0.1, 0.008);

  // 靠大學路那一側一排方形石樁
  for (let k = -3; k <= 3; k++) {
    const [bx, bz] = xz(-hw * S - 0.18, k * 0.22);
    const gy = groundY(g, bx / M, bz / M) ?? y0;
    block(stone, rectAt(bx, bz, u, n, 0.03, 0.03), gy - 0.05, gy + 0.05, 0.008);
  }

  return {
    parts: [
      { geo: stone.geometry(), color: '#B8B4AB' },
      { geo: white.geometry(), color: '#F7F4EE', glow: true },
      { geo: steel.geometry(), color: '#8E9BA8' },
      { geo: dark.geometry(), color: '#3B3C42' },
    ],
    glass: [dome, inner],
    ribs,
  };
}

export function LibraryDome() {
  const built = useMemo(buildDome, []);
  const mats = useMemo(
    () =>
      built.parts.map((p) =>
        new THREE.MeshStandardMaterial({ color: p.color, ...CLAY, ...(p.glow ? { emissive: new THREE.Color('#FFE9C4'), emissiveIntensity: 0 } : {}) }),
      ),
    [built],
  );
  // 鏡面玻璃（半透明、帶一點金屬反光，看得到裡面的小拱）、不鏽鋼拱
  const glassMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#D6ECF5', emissive: new THREE.Color('#A8D2E6'), emissiveIntensity: 0.18, metalness: 0.1, roughness: 0.05, transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false }),
    [],
  );
  const ribMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#C3C8CD', metalness: 0.3, roughness: 0.35 }), []);
  useFrame(() => {
    // 夜裡石柱微微亮（像館前的投射燈）
    mats[1].emissiveIntensity = 0.55 * skyNow.night;
  });
  return (
    <group>
      {built.parts.map((p, i) => (
        <mesh key={i} geometry={p.geo} material={mats[i]} castShadow receiveShadow />
      ))}
      {built.ribs.map((g, i) => (
        <mesh key={`r${i}`} geometry={g} material={ribMat} castShadow />
      ))}
      {built.glass.map((g, i) => (
        <mesh key={`g${i}`} geometry={g} material={glassMat} renderOrder={2} />
      ))}
    </group>
  );
}
