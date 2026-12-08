// 空拍（2026-12-08 使用者附 YouTube 空拍截圖）補的小細節：
//  - 科技學院中間的圓形花台：一圈矮牆、十字步道、四棵椰子樹
//  - 大草原上那條彎彎曲曲、長滿草的淺水溝

import { useMemo } from 'react';
import * as THREE from 'three';
import { CLAY, M } from '../lib/config';
import { Acc, quad, tube, type V3 } from './buildingGeometry';
import { LAWN_DITCH, TECH_PLAZA } from './campusExtras';
import { getGrid, groundY } from './grid';

function build() {
  const g = getGrid();
  const gy = (x: number, z: number) => groundY(g, x, z) ?? 0;
  const A = { curb: new Acc(), soil: new Acc(), path: new Acc(), trunk: new Acc(), leaf: new Acc(), ditch: new Acc() };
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

  const colors: Record<keyof typeof A, string> = { curb: '#D8D3C9', soil: '#6FA35A', path: '#B9B3A8', trunk: '#8E7B66', leaf: '#4E8F3E', ditch: '#4F8040' };
  return (Object.keys(A) as Array<keyof typeof A>).map((k) => ({ k, geo: A[k].geometry(), color: colors[k] }));
}

export function CampusDetails() {
  const parts = useMemo(build, []);
  const mats = useMemo(() => parts.map((p) => new THREE.MeshStandardMaterial({ color: p.color, ...CLAY, side: p.k === 'leaf' ? THREE.DoubleSide : THREE.FrontSide, polygonOffset: true, polygonOffsetFactor: -2 })), [parts]);
  return (
    <group>
      {parts.map((p, i) => <mesh key={p.k} geometry={p.geo} material={mats[i]} castShadow={p.k === 'trunk' || p.k === 'leaf'} receiveShadow frustumCulled={false} />)}
    </group>
  );
}
