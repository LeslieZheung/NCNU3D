// 耐震實驗室（2026-12-08 使用者：在科技學院那，灰色清水模建築；位置照 Google 衛星）。
// 一棟高的單一量體（實驗廠房）：清水模牆面（一格格模板分割線＋繫結孔）、高處一排長條窗、南面大鐵捲門＋小門、
// 淺灰色金屬雙坡屋頂（前面的空地、材料照使用者意思拿掉，只留房子）。資料在 spotsHidden.ts 的 SEISMIC。

import { useMemo } from 'react';
import * as THREE from 'three';
import { CLAY, M } from '../lib/config';
import { type P2 } from '../lib/geo';
import { Acc, block, quad, tube, type V3 } from './buildingGeometry';
import { getGrid, groundY } from './grid';
import { SEISMIC } from './spotsHidden';

const K = M * 1.6;

function build() {
  const g = getGrid();
  const gy = (x: number, z: number) => groundY(g, x, z) ?? 0;
  const keys = ['concrete', 'seam', 'hole', 'roof', 'ridge', 'glass', 'door', 'steel'] as const;
  const A = Object.fromEntries(keys.map((k) => [k, new Acc()])) as Record<(typeof keys)[number], Acc>;
  for (const a of Object.values(A)) a.b = -1;
  const { c, hu, hn, h } = SEISMIC;
  const x0 = c[0] - hu, x1 = c[0] + hu, z0 = c[1] - hn, z1 = c[1] + hn;
  const yb = Math.min(gy(x0, z0), gy(x1, z0), gy(x0, z1), gy(x1, z1));
  const H = h * K * 0.62; // Q 版：壓低一點（跟其他建築一樣）
  const yt = yb + H;
  const S = (x: number, z: number): [number, number] => [x * M, z * M];

  // 牆體
  block(A.concrete, [S(x0, z0), S(x1, z0), S(x1, z1), S(x0, z1)], yb - 0.4, yt, 0.01);
  // 清水模分割線＋繫結孔（四面）：每 1.8 公尺一條直線、每「一層模板」一條橫線，格子裡 2×2 個小孔
  const faces: Array<{ a: P2; b: P2; n: V3 }> = [
    { a: [x0, z1], b: [x1, z1], n: [0, 0, 1] }, { a: [x1, z0], b: [x0, z0], n: [0, 0, -1] },
    { a: [x1, z1], b: [x1, z0], n: [1, 0, 0] }, { a: [x0, z0], b: [x0, z1], n: [-1, 0, 0] },
  ];
  const PW = 1.8, PH = 0.9 * K;
  for (const f of faces) {
    const L = Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]);
    const du: P2 = [(f.b[0] - f.a[0]) / L, (f.b[1] - f.a[1]) / L];
    const off = 0.004;
    const P = (s: number, y: number): V3 => [(f.a[0] + du[0] * s) * M + f.n[0] * off, y, (f.a[1] + du[1] * s) * M + f.n[2] * off];
    for (let s = PW; s < L - 0.3; s += PW) quad(A.seam, [P(s - 0.04, yb), P(s + 0.04, yb), P(s + 0.04, yt), P(s - 0.04, yt)], f.n);
    for (let y = yb + PH; y < yt - 0.05; y += PH) quad(A.seam, [P(0, y - 0.003), P(L, y - 0.003), P(L, y + 0.003), P(0, y + 0.003)], f.n);
    for (let s = 0; s + PW <= L + 0.01; s += PW) for (let y = yb; y + PH <= yt + 0.001; y += PH) {
      for (const fs of [0.27, 0.73]) for (const fy of [0.3, 0.7]) {
        const cs = s + PW * fs, cy = y + PH * fy, r = 0.07;
        quad(A.hole, [P(cs - r, cy - r * M * 1.2), P(cs + r, cy - r * M * 1.2), P(cs + r, cy + r * M * 1.2), P(cs - r, cy + r * M * 1.2)], f.n);
      }
    }
    // 高處一排長條窗（長邊才有）
    if (L > 20) {
      const wy0 = yt - 0.24 * H, wy1 = yt - 0.1 * H;
      for (let s = 2.5; s < L - 2.5; s += 3.6) quad(A.glass, [P(s, wy0), P(s + 2.6, wy0), P(s + 2.6, wy1), P(s, wy1)].map((v) => [v[0] + f.n[0] * 0.002, v[1], v[2] + f.n[2] * 0.002] as V3), f.n);
    }
  }
  // 南面（朝大學路）：大鐵捲門＋旁邊的小門、門上一條雨遮
  {
    const zF = z1 * M + 0.008;
    const dw = 6, dx = c[0] - 4, dh = 0.55 * H;
    quad(A.door, [[(dx - dw / 2) * M, yb, zF], [(dx + dw / 2) * M, yb, zF], [(dx + dw / 2) * M, yb + dh, zF], [(dx - dw / 2) * M, yb + dh, zF]], [0, 0, 1]);
    for (let y = yb + 0.03; y < yb + dh; y += 0.035) quad(A.steel, [[(dx - dw / 2) * M, y, zF + 0.001], [(dx + dw / 2) * M, y, zF + 0.001], [(dx + dw / 2) * M, y + 0.006, zF + 0.001], [(dx - dw / 2) * M, y + 0.006, zF + 0.001]], [0, 0, 1]);
    const sx = c[0] + 6;
    quad(A.steel, [[(sx - 0.6) * M, yb, zF], [(sx + 0.6) * M, yb, zF], [(sx + 0.6) * M, yb + 0.23 * K * 1.6, zF], [(sx - 0.6) * M, yb + 0.23 * K * 1.6, zF]], [0, 0, 1]);
    block(A.steel, [S(dx - dw / 2 - 0.6, z1), S(dx + dw / 2 + 0.6, z1), S(dx + dw / 2 + 0.6, z1 + 1.2), S(dx - dw / 2 - 0.6, z1 + 1.2)], yb + dh + 0.03, yb + dh + 0.06, 0.003);
  }
  // 金屬雙坡屋頂（屋脊東西向）：一條條縱向浪板線
  {
    const rise = 0.14 * H, ov = 0.5;
    const ya = yt, yr = yt + rise;
    const e = (x: number, z: number, y: number): V3 => [x * M, y, z * M];
    const xa = x0 - ov, xb = x1 + ov, za = z0 - ov, zb = z1 + ov;
    const nS = Math.hypot(rise, hn * M);
    quad(A.roof, [e(xa, zb, ya), e(xb, zb, ya), e(xb, c[1], yr), e(xa, c[1], yr)], [0, (hn * M) / nS, rise / nS]);
    quad(A.roof, [e(xb, za, ya), e(xa, za, ya), e(xa, c[1], yr), e(xb, c[1], yr)], [0, (hn * M) / nS, -rise / nS]);
    // 山牆三角（清水模）
    for (const xx of [x0, x1]) {
      const sgn = xx === x0 ? -1 : 1;
      const tri: V3[] = [e(xx, z1, yt), e(xx, z0, yt), e(xx, c[1], yr - 0.01)];
      A.concrete.idx.push(...(sgn > 0 ? [0, 1, 2] : [0, 2, 1]).map((i) => A.concrete.v(tri[i][0], tri[i][1], tri[i][2], sgn, 0, 0)));
    }
    for (let x = xa + 0.8; x < xb; x += 0.8) {
      tube(A.ridge, e(x, zb, ya + 0.004), e(x, c[1], yr + 0.004), 0.006, 0.006, 3);
      tube(A.ridge, e(x, za, ya + 0.004), e(x, c[1], yr + 0.004), 0.006, 0.006, 3);
    }
    tube(A.ridge, e(xa, c[1], yr + 0.01), e(xb, c[1], yr + 0.01), 0.02, 0.02, 5);
  }

  const colors: Record<(typeof keys)[number], string> = {
    concrete: '#A9AAA6', seam: '#979893', hole: '#7C7D79', roof: '#B9BEC2', ridge: '#9EA4A9', glass: '#5E7A90', door: '#8E9497', steel: '#6C7378',
  };
  return keys.map((k) => ({ k, geo: A[k].geometry(), color: colors[k] }));
}

export function SeismicLab() {
  const parts = useMemo(build, []);
  const mats = useMemo(() => parts.map((p) => new THREE.MeshStandardMaterial({ color: p.color, ...CLAY, side: p.k === 'roof' ? THREE.DoubleSide : THREE.FrontSide, ...(p.k === 'seam' || p.k === 'hole' || p.k === 'glass' ? { polygonOffset: true, polygonOffsetFactor: -2 } : {}) })), [parts]);
  return (
    <group>
      {parts.map((p, i) => <mesh key={p.k} geometry={p.geo} material={mats[i]} frustumCulled={false} receiveShadow castShadow={p.k !== 'seam' && p.k !== 'hole' && p.k !== 'glass'} />)}
    </group>
  );
}
