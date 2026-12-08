// 圖資大樓正對面、勵學坡起點的裝置藝術（使用者提供的 Google 街景截圖 2026-12-07）：
// 大學路東側一座方形石台，上面一顆灰色半圓球、朝圖書館那一面一個凸起的「+」（2026-12-08 使用者：原本畫的玻璃遮罩改成灰色半球）；
// 石台前角一塊黑色石碑，靠馬路那一側一排方形石樁。
// 跟街景比放大約 1.6 倍（Q 版：不放大的話鳥瞰時只有一個小點）。

import { useFrame } from '@react-three/fiber';
import { useMemo } from 'react';
import * as THREE from 'three';
import { campus } from '../data/types';
import { CLAY, M } from '../lib/config';
import { Acc, block, capPoly, fillet, rectAt, type V3 } from './buildingGeometry';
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

  // 灰色半圓球（2026-12-08 使用者：先改成金屬色圓盤＋「+」，再改成「半弧形圓球灰色」）：
  // 石台中央略偏北一顆實心灰色半球，朝圖書館與大學路（-u）那一面留著凸起的「+」
  const R = 0.27 * S;
  const dc = xz(0.05 * S, 0.06 * S);
  const dome = new THREE.SphereGeometry(R, 48, 18, 0, Math.PI * 2, 0, Math.PI / 2);
  dome.translate(dc[0], top, dc[1]);
  const el = 0.55; // 「+」在半球上的仰角
  const nrm: V3 = [-u[0] * Math.cos(el), Math.sin(el), -u[1] * Math.cos(el)];
  const plus: THREE.BufferGeometry[] = [];
  for (const [ly, lz] of [[R * 0.2, R * 0.75], [R * 0.75, R * 0.2]]) {
    const bx = new THREE.BoxGeometry(0.025, ly, lz);
    bx.rotateZ(el);
    bx.rotateY(Math.atan2(u[1], -u[0]));
    bx.translate(dc[0] + nrm[0] * R, top + nrm[1] * R, dc[1] + nrm[2] * R);
    plus.push(bx);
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
    metal: [dome],
    plus,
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
  // 灰色半球（霧面石材感）、「+」淺一點的灰
  const metalMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#9A9EA3', ...CLAY }), []);
  const plusMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#C9CCD0', ...CLAY }), []);
  useFrame(() => {
    // 夜裡石柱微微亮（像館前的投射燈）
    mats[1].emissiveIntensity = 0.55 * skyNow.night;
  });
  return (
    <group>
      {built.parts.map((p, i) => (
        <mesh key={i} geometry={p.geo} material={mats[i]} castShadow receiveShadow />
      ))}
      {built.metal.map((g, i) => (
        <mesh key={`m${i}`} geometry={g} material={metalMat} castShadow receiveShadow />
      ))}
      {built.plus.map((g, i) => (
        <mesh key={`p${i}`} geometry={g} material={plusMat} castShadow />
      ))}
    </group>
  );
}
