// 圖資大樓正對面、勵學坡起點的玻璃圓頂（使用者提供的 Google 街景截圖 2026-12-07）：
// 大學路東側一座方形石台，上面一個玻璃半球（金屬肋條、朝圖書館那一側開一道口），
// 裡面幾根高低不一的白色石柱；石台前角一塊黑色石碑，靠馬路那一側一排方形石樁。
// 跟街景比放大約 1.6 倍（Q 版：不放大的話鳥瞰時只有一個小點）。夜晚白石柱微微亮。

import { useFrame } from '@react-three/fiber';
import { useMemo } from 'react';
import * as THREE from 'three';
import { campus } from '../data/types';
import { CLAY, M } from '../lib/config';
import { Acc, block, capPoly, fillet, rectAt, tube, type V3 } from './buildingGeometry';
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

  // 玻璃半球的位置：石台中央略偏北
  const R = 0.27 * S, dcA = 0.05 * S, dcB = 0.06 * S;
  const dc = xz(dcA, dcB);
  // 肋條：每 30 度一條經線（開口那一段不做），底圈、頂圈
  const OPEN0 = Math.PI * 0.82, OPEN1 = Math.PI * 1.18; // 開口朝 -u（朝大學路、圖書館）
  const yaw = Math.atan2(u[1], u[0]);
  const onSphere = (az: number, el: number): V3 => {
    const a = yaw + az;
    return [dc[0] + Math.cos(a) * Math.cos(el) * R, top + Math.sin(el) * R * 1.1, dc[1] + Math.sin(a) * Math.cos(el) * R];
  };
  const rib = (az: number, r: number) => {
    const N = 8;
    for (let i = 0; i < N; i++) tube(steel, onSphere(az, (i / N) * Math.PI / 2), onSphere(az, ((i + 1) / N) * Math.PI / 2), r, r, 6);
  };
  for (let k = 0; k < 12; k++) {
    const az = (k / 12) * Math.PI * 2;
    if (az > OPEN0 + 0.05 && az < OPEN1 - 0.05) continue;
    rib(az, 0.008);
  }
  rib(OPEN0, 0.014);
  rib(OPEN1, 0.014);
  // 底圈（開口處不封）
  const NB = 36;
  for (let i = 0; i < NB; i++) {
    const a0 = (i / NB) * Math.PI * 2, a1 = ((i + 1) / NB) * Math.PI * 2;
    if (a1 > OPEN0 && a0 < OPEN1) continue;
    tube(steel, onSphere(a0, 0.02), onSphere(a1, 0.02), 0.014, 0.014, 6);
  }
  // 腰圈
  for (let i = 0; i < NB; i++) {
    const a0 = (i / NB) * Math.PI * 2, a1 = ((i + 1) / NB) * Math.PI * 2;
    if (a1 > OPEN0 && a0 < OPEN1) continue;
    tube(steel, onSphere(a0, 0.62), onSphere(a1, 0.62), 0.007, 0.007, 5);
  }

  // 圓頂裡的白色石柱：五根，高低不一，排成一道弧
  const hs = [0.2, 0.3, 0.36, 0.27, 0.17];
  hs.forEach((h, i) => {
    const a = (i - 2) * 0.32;
    const [px, pz] = [dc[0] + Math.cos(yaw + a + Math.PI * 0.12) * R * 0.38, dc[1] + Math.sin(yaw + a + Math.PI * 0.12) * R * 0.38];
    block(white, rectAt(px, pz, u, n, 0.022 * S, 0.016 * S), top, top + h * S * 0.7, 0.006);
  });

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

  // 玻璃半球（開口那一段不長玻璃）
  const glass = new THREE.SphereGeometry(R, 40, 14, 0, Math.PI * 2 - (OPEN1 - OPEN0), 0, Math.PI / 2);
  // SphereGeometry 的 phi 從 +x 往 -z 量；轉到開口朝 -u
  glass.rotateY(-(yaw + OPEN1));
  glass.scale(1, 1.1, 1);
  glass.translate(dc[0], top, dc[1]);

  return {
    parts: [
      { geo: stone.geometry(), color: '#B8B4AB' },
      { geo: white.geometry(), color: '#F7F4EE', glow: true },
      { geo: steel.geometry(), color: '#8E9BA8' },
      { geo: dark.geometry(), color: '#3B3C42' },
    ],
    glass,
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
  const glassMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#CDEDEF', roughness: 0.08, metalness: 0.15, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide }),
    [],
  );
  useFrame(() => {
    // 夜裡石柱微微亮（像館前的投射燈）
    mats[1].emissiveIntensity = 0.55 * skyNow.night;
  });
  return (
    <group>
      {built.parts.map((p, i) => (
        <mesh key={i} geometry={p.geo} material={mats[i]} castShadow receiveShadow />
      ))}
      <mesh geometry={built.glass} material={glassMat} renderOrder={2} />
    </group>
  );
}
