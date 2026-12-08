// 空拍（2026-12-08 使用者附 YouTube 空拍截圖）補的小細節：
//  - 科技學院中間的圓形花台：一圈矮牆、十字步道、四棵椰子樹
//  - 大草原上那條彎彎曲曲、長滿草的淺水溝

import { useMemo } from 'react';
import * as THREE from 'three';
import { CLAY, M } from '../lib/config';
import { Acc, block, FLOOR_H, quad, rectAt, tube, type V3 } from './buildingGeometry';
import { CAFE_COURT, LAWN_DITCH, TECH_PLAZA } from './campusExtras';
import { getGrid, groundY } from './grid';

function build() {
  const g = getGrid();
  const gy = (x: number, z: number) => groundY(g, x, z) ?? 0;
  const A = { curb: new Acc(), soil: new Acc(), path: new Acc(), trunk: new Acc(), leaf: new Acc(), ditch: new Acc(), brick: new Acc(), dark: new Acc(), lattice: new Acc(), band: new Acc(), metal: new Acc(), post: new Acc(), court: new Acc(), red: new Acc(), step: new Acc() };
  for (const a of Object.values(A)) a.b = -1;

  // 圓形花台
  const [cx, cz] = TECH_PLAZA.c, R = TECH_PLAZA.r;
  const y0 = gy(cx, cz);
  const N = 40;
  for (let i = 0; i < N; i++) {
    const a0 = (i / N) * Math.PI * 2, a1 = ((i + 1) / N) * Math.PI * 2;
    const p = (a: number, r: number, y: number): V3 => [(cx + Math.cos(a) * r) * M, y, (cz + Math.sin(a) * r) * M];
    const yT = y0 + 0.06, yB = y0 - 0.05;
    for (const [r, s] of [[R, 1], [R - 0.6, -1]] as const) quad(A.curb, [p(a0, r, yB), p(a1, r, yB), p(a1, r, yT), p(a0, r, yT)], [Math.cos((a0 + a1) / 2) * s, 0, Math.sin((a0 + a1) / 2) * s]);
    quad(A.curb, [p(a0, R - 0.6, yT), p(a0, R, yT), p(a1, R, yT), p(a1, R - 0.6, yT)], [0, 1, 0]);
    quad(A.soil, [[cx * M, y0 + 0.04, cz * M], p(a0, R - 0.6, y0 + 0.04), p(a1, R - 0.6, y0 + 0.04), [cx * M, y0 + 0.04, cz * M]], [0, 1, 0]);
  }
  // 十字步道
  const W = 0.9, L = R - 0.6;
  for (const [ux, uz] of [[1, 0], [0, 1]]) {
    const vx = -uz, vz = ux, y = y0 + 0.045;
    const q = (a: number, b: number): V3 => [(cx + ux * a + vx * b) * M, y, (cz + uz * a + vz * b) * M];
    quad(A.path, [q(-L, -W), q(L, -W), q(L, W), q(-L, W)], [0, 1, 0]);
  }
  const palm = (bx: number, bz: number, yb: number, h: number, seed: number) => {
    const lean = seed + 0.6, lx = Math.cos(lean) * 0.7, lz = Math.sin(lean) * 0.7;
    let prev: V3 = [bx * M, yb, bz * M];
    for (let i = 1; i <= 5; i++) {
      const t = i / 5;
      const cur: V3 = [(bx + lx * t * t) * M, yb + h * t * M, (bz + lz * t * t) * M];
      tube(A.trunk, prev, cur, (0.3 - 0.08 * t) * M, (0.3 - 0.08 * t) * M, 7);
      prev = cur;
    }
    const crown = prev;
    for (let f = 0; f < 9; f++) {
      const fa = (f / 9) * Math.PI * 2 + seed;
      const dx = Math.cos(fa), dz = Math.sin(fa), Lf = 3.6;
      const pts: V3[] = [];
      for (let s2 = 0; s2 <= 4; s2++) {
        const t = s2 / 4, r = Lf * t * M, drop = (Math.sin(t * Math.PI * 0.5) * 0.6 - t * t * 2.0) * M;
        pts.push([crown[0] + dx * r, crown[1] + drop, crown[2] + dz * r]);
      }
      const sx = -dz, sz = dx;
      for (let s2 = 0; s2 < 4; s2++) {
        const w0 = (Math.sin((s2 / 4) * Math.PI) * 0.6 + 0.05) * M, w1 = (Math.sin(((s2 + 1) / 4) * Math.PI) * 0.6 + 0.02) * M;
        const a0 = pts[s2], a1 = pts[s2 + 1];
        const q: V3[] = [[a0[0] - sx * w0, a0[1], a0[2] - sz * w0], [a1[0] - sx * w1, a1[1], a1[2] - sz * w1], [a1[0] + sx * w1, a1[1], a1[2] + sz * w1], [a0[0] + sx * w0, a0[1], a0[2] + sz * w0]];
        quad(A.leaf, q, [0, 1, 0]);
        quad(A.leaf, q, [0, -1, 0]);
      }
    }
  };

  // ── 學生餐廳：半弧形翼＋下沉廣場（地下室那層）──
  {
    const [qx, qz] = CAFE_COURT.c, RI = CAFE_COURT.r, RO = CAFE_COURT.outer;
    const yC = gy(qx, qz); // 下沉廣場地面（grid 已降一層）
    let yG = -Infinity;
    for (let t = 0; t < 8; t++) { const a = CAFE_COURT.a0 + ((CAFE_COURT.a1 - CAFE_COURT.a0) * (t + 0.5)) / 8; yG = Math.max(yG, gy(qx + Math.cos(a) * (RO + 3), qz + Math.sin(a) * (RO + 3))); }
    yG = Math.max(yG, yC + FLOOR_H * 0.8);
    const yTop = yG + 2 * FLOOR_H;
    const P = (a: number, r: number, y: number): V3 => [(qx + Math.cos(a) * r) * M, y, (qz + Math.sin(a) * r) * M];
    const NA = 24, da = (CAFE_COURT.a1 - CAFE_COURT.a0) / NA;
    // 弧形翼：外牆、頂板、底板、兩端牆
    const RW = RI + 2.2; // 柱廊後面的內牆
    for (let i = 0; i < NA; i++) {
      const a0 = CAFE_COURT.a0 + i * da, a1 = a0 + da, am = a0 + da / 2;
      const no: V3 = [Math.cos(am), 0, Math.sin(am)];
      quad(A.brick, [P(a0, RO, yC - 0.3), P(a1, RO, yC - 0.3), P(a1, RO, yTop), P(a0, RO, yTop)], no);
      quad(A.dark, [P(a1, RW, yC), P(a0, RW, yC), P(a0, RW, yTop), P(a1, RW, yTop)], [-no[0], 0, -no[2]]);
      quad(A.band, [P(a0, RI - 0.4, yTop + 0.12), P(a0, RO + 0.3, yTop + 0.12), P(a1, RO + 0.3, yTop + 0.12), P(a1, RI - 0.4, yTop + 0.12)], [0, 1, 0]);
      // 每層樓板的灰色簷帶（往外凸，朝廣場那面）
      for (let f = 1; f <= 2; f++) {
        const y = yC + f * FLOOR_H;
        quad(A.band, [P(a0, RI - 0.5, y), P(a0, RW, y), P(a1, RW, y), P(a1, RI - 0.5, y)], [0, 1, 0]);
        quad(A.band, [P(a1, RI - 0.5, y - 0.25 * M * 4), P(a0, RI - 0.5, y - 0.25 * M * 4), P(a0, RI - 0.5, y), P(a1, RI - 0.5, y)], [-no[0], 0, -no[2]]);
        // 綠色鏤空欄杆（二、三層外廊）
        const yl = y + 0.02;
        quad(A.lattice, [P(a1, RI - 0.2, yl), P(a0, RI - 0.2, yl), P(a0, RI - 0.2, yl + FLOOR_H * 0.32), P(a1, RI - 0.2, yl + FLOOR_H * 0.32)], [-no[0], 0, -no[2]]);
      }
    }
    // 頂樓外廊頂上的簷帶
    for (let i = 0; i < NA; i++) {
      const a0 = CAFE_COURT.a0 + i * da, a1 = a0 + da, am = a0 + da / 2;
      quad(A.band, [P(a1, RI - 0.5, yTop - 0.25), P(a0, RI - 0.5, yTop - 0.25), P(a0, RI - 0.5, yTop + 0.12), P(a1, RI - 0.5, yTop + 0.12)], [-Math.cos(am), 0, -Math.sin(am)]);
    }
    for (const a of [CAFE_COURT.a0, CAFE_COURT.a1]) {
      const n: V3 = [-Math.sin(a), 0, Math.cos(a)];
      const s = a === CAFE_COURT.a0 ? -1 : 1;
      quad(A.brick, [P(a, RI - 0.5, yC - 0.3), P(a, RO, yC - 0.3), P(a, RO, yTop), P(a, RI - 0.5, yTop)], [n[0] * s, 0, n[2] * s]);
    }
    // 紅磚方柱（柱廊）
    const NC = 10;
    for (let c = 0; c <= NC; c++) {
      const a = CAFE_COURT.a0 + ((CAFE_COURT.a1 - CAFE_COURT.a0) * c) / NC;
      const [x, , z] = P(a, RI, 0);
      const u: [number, number] = [-Math.sin(a), Math.cos(a)], n: [number, number] = [Math.cos(a), Math.sin(a)];
      block(A.brick, rectAt(x, z, u, n, 0.06, 0.06), yC - 0.05, yTop, 0.01);
    }
    // 頂樓的架空鐵皮棚
    const yR = yTop + 0.45;
    for (let c = 0; c <= NC; c++) {
      const a = CAFE_COURT.a0 + ((CAFE_COURT.a1 - CAFE_COURT.a0) * c) / NC;
      for (const r of [RI + 0.3, RO - 0.4]) tube(A.post, P(a, r, yTop + 0.12), P(a, r, yR), 0.018, 0.018, 4);
    }
    for (let i = 0; i < NA; i++) {
      const a0 = CAFE_COURT.a0 + i * da, a1 = a0 + da;
      quad(A.metal, [P(a0, RI - 0.8, yR - 0.06), P(a0, RO + 0.6, yR + 0.08), P(a1, RO + 0.6, yR + 0.08), P(a1, RI - 0.8, yR - 0.06)], [0, 1, 0]);
      quad(A.metal, [P(a1, RI - 0.8, yR - 0.1), P(a1, RO + 0.6, yR + 0.04), P(a0, RO + 0.6, yR + 0.04), P(a0, RI - 0.8, yR - 0.1)], [0, -1, 0]);
    }
    // 下沉廣場地面
    const NG = 40;
    for (let i = 0; i < NG; i++) {
      const a0 = (i / NG) * Math.PI * 2, a1 = ((i + 1) / NG) * Math.PI * 2;
      quad(A.court, [[qx * M, yC + 0.02, qz * M], P(a0, RI + 0.2, yC + 0.02), P(a1, RI + 0.2, yC + 0.02), [qx * M, yC + 0.02, qz * M]], [0, 1, 0]);
    }
    // 開口那一側（東南）的紅磚擋土牆，中間留一道往上的樓梯
    const SA = Math.PI * 0.25, SW = 2.6 / RI; // 樓梯方向（東南）、半寬（弧度）
    const NW = 36;
    for (let i = 0; i < NW; i++) {
      const a0 = CAFE_COURT.a1 + ((Math.PI * 2 - (CAFE_COURT.a1 - CAFE_COURT.a0)) * i) / NW;
      const a1 = CAFE_COURT.a1 + ((Math.PI * 2 - (CAFE_COURT.a1 - CAFE_COURT.a0)) * (i + 1)) / NW;
      const am = (a0 + a1) / 2;
      const dd = Math.atan2(Math.sin(am - SA), Math.cos(am - SA));
      if (Math.abs(dd) < SW) continue;
      const n: V3 = [Math.cos(am), 0, Math.sin(am)];
      const yT = Math.max(gy(qx + Math.cos(am) * (RI + 1.5), qz + Math.sin(am) * (RI + 1.5)), yG) + 0.1;
      quad(A.brick, [P(a1, RI + 0.2, yC - 0.1), P(a0, RI + 0.2, yC - 0.1), P(a0, RI + 0.2, yT), P(a1, RI + 0.2, yT)], [-n[0], 0, -n[2]]);
      quad(A.brick, [P(a0, RI + 0.2, yT), P(a0, RI + 1.0, yT), P(a1, RI + 1.0, yT), P(a1, RI + 0.2, yT)], [0, 1, 0]);
      quad(A.brick, [P(a0, RI + 1.0, yT - 0.6), P(a1, RI + 1.0, yT - 0.6), P(a1, RI + 1.0, yT), P(a0, RI + 1.0, yT)], n);
    }
    // 樓梯：從廣場往東南爬上地面
    const NS = 12, ux = Math.cos(SA), uz = Math.sin(SA), vx = -uz, vz = ux, HWs = 2.4;
    const yTopS = Math.max(gy(qx + ux * (RI + 9), qz + uz * (RI + 9)), yG);
    for (let k = 0; k < NS; k++) {
      const r0 = RI - 1 + (k * 10) / NS, r1 = r0 + 10 / NS + 0.05;
      const yk = yC + ((yTopS - yC) * (k + 1)) / NS;
      const q = (r: number, w: number, y: number): V3 => [(qx + ux * r + vx * w) * M, y, (qz + uz * r + vz * w) * M];
      quad(A.step, [q(r0, -HWs, yk), q(r0, HWs, yk), q(r1, HWs, yk), q(r1, -HWs, yk)], [0, 1, 0]);
      quad(A.step, [q(r0, HWs, yk - (yTopS - yC) / NS), q(r0, -HWs, yk - (yTopS - yC) / NS), q(r0, -HWs, yk), q(r0, HWs, yk)], [-ux, 0, -uz]);
    }
    // 地面上的紅色壓花地坪廣場（樓梯口一圈）＋幾棵椰子樹
    const NP = 30;
    for (let i = 0; i < NP; i++) {
      const a0 = -Math.PI * 0.35 + (i / NP) * Math.PI * 1.2, a1 = a0 + (Math.PI * 1.2) / NP;
      for (let r = RI + 1; r < RI + 11; r += 2) {
        const v = (a: number, rr: number): V3 => { const x = qx + Math.cos(a) * rr, z = qz + Math.sin(a) * rr; return [x * M, Math.max(gy(x, z), yG - 0.02) + 0.03, z * M]; };
        quad(A.red, [v(a0, r), v(a0, r + 2), v(a1, r + 2), v(a1, r)], [0, 1, 0]);
      }
    }
    for (const [a, r] of [[-0.15, RI + 6], [0.05, RI + 8], [0.9, RI + 7], [1.15, RI + 9]] as const) {
      const x = qx + Math.cos(a) * r, z = qz + Math.sin(a) * r;
      palm(x, z, Math.max(gy(x, z), yG - 0.02), 11, a * 3);
    }
  }

  // 四棵椰子樹（在十字步道之間的四塊草地上）
  for (let k = 0; k < 4; k++) {
    const ang = Math.PI / 4 + (k * Math.PI) / 2;
    const bx = cx + Math.cos(ang) * 4.2, bz = cz + Math.sin(ang) * 4.2, h = 9 + (k % 2) * 1.5;
    const lean = ang + 0.6, lx = Math.cos(lean) * 0.7, lz = Math.sin(lean) * 0.7;
    let prev: V3 = [bx * M, y0, bz * M];
    for (let i = 1; i <= 5; i++) {
      const t = i / 5;
      const cur: V3 = [(bx + lx * t * t) * M, y0 + h * t * M, (bz + lz * t * t) * M];
      tube(A.trunk, prev, cur, (0.3 - 0.08 * t) * M, (0.3 - 0.08 * t) * M, 7);
      prev = cur;
    }
    const crown = prev;
    for (let f = 0; f < 9; f++) {
      const fa = (f / 9) * Math.PI * 2 + k;
      const dx = Math.cos(fa), dz = Math.sin(fa), Lf = 3.6;
      const pts: V3[] = [];
      for (let s = 0; s <= 4; s++) {
        const t = s / 4, r = Lf * t * M, drop = (Math.sin(t * Math.PI * 0.5) * 0.6 - t * t * 2.0) * M;
        pts.push([crown[0] + dx * r, crown[1] + drop, crown[2] + dz * r]);
      }
      const sx = -dz, sz = dx;
      for (let s = 0; s < 4; s++) {
        const w0 = (Math.sin((s / 4) * Math.PI) * 0.6 + 0.05) * M, w1 = (Math.sin(((s + 1) / 4) * Math.PI) * 0.6 + 0.02) * M;
        const a0 = pts[s], a1 = pts[s + 1];
        const q: V3[] = [[a0[0] - sx * w0, a0[1], a0[2] - sz * w0], [a1[0] - sx * w1, a1[1], a1[2] - sz * w1], [a1[0] + sx * w1, a1[1], a1[2] + sz * w1], [a0[0] + sx * w0, a0[1], a0[2] + sz * w0]];
        quad(A.leaf, q, [0, 1, 0]);
        quad(A.leaf, q, [0, -1, 0]);
      }
    }
  }

  // 大草原的水溝：沿折線每 1.5 公尺切一段，寬約 1.6 公尺的深綠色淺溝（貼地）
  const curve = new THREE.CatmullRomCurve3(LAWN_DITCH.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
  const sm = curve.getSpacedPoints(160).map((p) => [p.x, p.z] as [number, number]);
  const HW = 1.2;
  for (let i = 1; i < sm.length; i++) {
    const [ax, az] = sm[i - 1], [bx, bz] = sm[i];
    const l = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / l, nz = (bx - ax) / l;
    const v = (x: number, z: number): V3 => [x * M, gy(x, z) + 0.02, z * M];
    quad(A.ditch, [v(ax - nx * HW, az - nz * HW), v(bx - nx * HW, bz - nz * HW), v(bx + nx * HW, bz + nz * HW), v(ax + nx * HW, az + nz * HW)], [0, 1, 0]);
  }

  const colors: Record<keyof typeof A, string> = { curb: '#D8D3C9', soil: '#6FA35A', path: '#B9B3A8', trunk: '#8E7B66', leaf: '#4E8F3E', ditch: '#4F8040', brick: '#C9654F', dark: '#5A4A44', lattice: '#5E9C86', band: '#A9A49C', metal: '#9AA3AB', post: '#7D858C', court: '#B8B2A7', red: '#B5584A', step: '#D3CFC7' };
  return (Object.keys(A) as Array<keyof typeof A>).map((k) => ({ k, geo: A[k].geometry(), color: colors[k] }));
}

export function CampusDetails() {
  const parts = useMemo(build, []);
  const mats = useMemo(() => parts.map((p) => new THREE.MeshStandardMaterial({ color: p.color, ...CLAY, side: p.k === 'leaf' || p.k === 'metal' || p.k === 'lattice' ? THREE.DoubleSide : THREE.FrontSide, polygonOffset: true, polygonOffsetFactor: -2 })), [parts]);
  return (
    <group>
      {parts.map((p, i) => <mesh key={p.k} geometry={p.geo} material={mats[i]} castShadow={p.k === 'trunk' || p.k === 'leaf'} receiveShadow frustumCulled={false} />)}
    </group>
  );
}
