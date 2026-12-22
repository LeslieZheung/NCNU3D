// 學生宿舍前、體育館旁的球場（2026-12-08 使用者：「籃球場、羽球場、排球場為何只有淺藍色底，需要變成是可以辨識出是運動場；
// 靠戶外中心有高低差，需要有樓梯走下來以及斜坡」）。
//  - 每塊 OSM 球場（4 點的矩形）裡照實際尺寸排幾面球場：上色的場地＋白線＋籃框／球網，外圍一圈綠色圍網
//  - 東側（往機車道、戶外探索教育中心）是長草、種樹的坡，一座樓梯、一條斜坡往下走到路邊；北端靠體育館是機車騎上去的水泥斜坡
// 空拍（2026-12-08）：籃球、排球場是綠色場地、外圍紅褐色；羽球場是藍色
// AreaPads 畫的淺藍底留著當外圍；這裡算同一個高度（top），場地和線疊在上面。

import { useMemo } from 'react';
import * as THREE from 'three';
import { CLAY, M } from '../lib/config';
import { bbox, pointInPoly, type P2 } from '../lib/geo';
import { campus } from '../data/types';
import { Acc, block, quad, rectAt, tube, type V3 } from './buildingGeometry';
import { getGrid, groundY } from './grid';
import { MOTO_RAMP, stadium, TRACK } from './spotsHidden';

const K = M * 1.6;
type Sport = 'basketball' | 'volleyball' | 'badminton';
const SPEC: Record<Sport, { cl: number; cw: number; gap: number; color: string }> = {
  basketball: { cl: 28, cw: 15, gap: 3, color: '#3E7C63' },
  volleyball: { cl: 18, cw: 9, gap: 5, color: '#3E7C63' },
  badminton: { cl: 13.4, cw: 6.1, gap: 2.4, color: '#3E86C8' },
};

/** 東側坡面上的樓梯、斜坡（OSM 公尺；坡面是草皮＋樹，沒有擋土牆）：牆沿球場群東緣；樓梯在籃球場東邊正中往東下、斜坡在南段沿牆往南下 */
// 樓梯接 OSM 那條從機車道往球場的步道（z 約 362）；北端（靠體育館）是機車騎上去的斜坡，牆從斜坡南邊開始
export const COURT_EDGE = { x: -235.5, z0: 334, z1: 400 };
const STAIR = { z: 362, x0: -235.5, x1: -214, hw: 2.0 };
const RAMP = { x: -232, z0: 374, z1: 399, hw: 1.5 };

function areaTop(poly: P2[]) {
  const g = getGrid();
  const hs: number[] = [];
  for (const [x, z] of poly) { const y = groundY(g, x, z); if (y !== null) hs.push(y); }
  const b = bbox(poly);
  for (let x = b.minX; x <= b.maxX; x += 3) for (let z = b.minZ; z <= b.maxZ; z += 3) {
    if (!pointInPoly(x, z, poly)) continue;
    const y = groundY(g, x, z);
    if (y !== null) hs.push(y);
  }
  const lo = Math.min(...hs), hi = Math.max(...hs);
  return (hi - lo < 0.5 ? hi : (lo + hi) / 2) + 0.05;
}

function build() {
  const g = getGrid();
  const gy = (x: number, z: number) => groundY(g, x, z) ?? 0;
  const keys = ['line', 'basketball', 'volleyball', 'badminton', 'key', 'post', 'board', 'rim', 'net', 'fence', 'wall', 'step', 'rail', 'roofGreen', 'pv', 'vent', 'truss'] as const;
  const A = Object.fromEntries(keys.map((k) => [k, new Acc()])) as Record<(typeof keys)[number], Acc>;
  for (const a of Object.values(A)) a.b = -1;
  let courtTop = -Infinity;

  for (const area of campus.areas) {
    if (area.kind !== 'court' || area.poly.length !== 4) continue;
    const sport = (area.sport === 'tennis' ? 'badminton' : area.sport) as Sport;
    if (!SPEC[sport]) continue;
    const top = areaTop(area.poly);
    courtTop = Math.max(courtTop, top);
    const p = area.poly;
    const e1: P2 = [p[1][0] - p[0][0], p[1][1] - p[0][1]], e2: P2 = [p[2][0] - p[1][0], p[2][1] - p[1][1]];
    const l1 = Math.hypot(...e1), l2 = Math.hypot(...e2);
    // u＝長邊、n＝短邊；球場的長軸沿短邊（n），一面面沿 u 排
    const [U, L, W] = l1 >= l2 ? [[e1[0] / l1, e1[1] / l1] as P2, l1, l2] : [[e2[0] / l2, e2[1] / l2] as P2, l2, l1];
    const N: P2 = [-U[1], U[0]];
    const C: P2 = [(p[0][0] + p[1][0] + p[2][0] + p[3][0]) / 4, (p[0][1] + p[1][1] + p[2][1] + p[3][1]) / 4];
    const at = (a: number, b: number): P2 => [C[0] + U[0] * a + N[0] * b, C[1] + U[1] * a + N[1] * b];
    const V = (a: number, b: number, y: number): V3 => { const q = at(a, b); return [q[0] * M, y, q[1] * M]; };
    const flat = (acc: Acc, a0: number, a1: number, b0: number, b1: number, y: number) =>
      quad(acc, [V(a0, b0, y), V(a0, b1, y), V(a1, b1, y), V(a1, b0, y)], [0, 1, 0]);
    const S = SPEC[sport];
    const rows = Math.max(1, Math.floor((W - 2) / (S.cl + 3)));
    const per = Math.max(1, Math.floor((L - 2) / (S.cw + S.gap)));
    const yS = top + 0.006, yL = top + 0.012, LW = 0.14;
    const line = (a0: number, b0: number, a1: number, b1: number) => {
      const da = a1 - a0, db = b1 - b0, l = Math.hypot(da, db) || 1, oa = (-db / l) * LW, ob = (da / l) * LW;
      quad(A.line, [V(a0 - oa, b0 - ob, yL), V(a0 + oa, b0 + ob, yL), V(a1 + oa, b1 + ob, yL), V(a1 - oa, b1 - ob, yL)], [0, 1, 0]);
    };
    const arc = (ca: number, cb: number, r: number, t0: number, t1: number, seg = 16) => {
      for (let i = 0; i < seg; i++) {
        const a = t0 + ((t1 - t0) * i) / seg, b = t0 + ((t1 - t0) * (i + 1)) / seg;
        line(ca + Math.cos(a) * r, cb + Math.sin(a) * r, ca + Math.cos(b) * r, cb + Math.sin(b) * r);
      }
    };
    const post = (a: number, b: number, h: number, r = 0.08) => tube(A.post, V(a, b, top - 0.02), V(a, b, top + h * K), r * K, r * K, 6);

    for (let r = 0; r < rows; r++) {
      const cbRow = (r - (rows - 1) / 2) * (S.cl + 3);
      for (let i = 0; i < per; i++) {
        const ca = (i - (per - 1) / 2) * (S.cw + S.gap);
        const hw = S.cw / 2, hl = S.cl / 2;
        // 場地（長軸沿 b）
        flat(A[sport], ca - hw, ca + hw, cbRow - hl, cbRow + hl, yS);
        line(ca - hw, cbRow - hl, ca + hw, cbRow - hl); line(ca + hw, cbRow - hl, ca + hw, cbRow + hl);
        line(ca + hw, cbRow + hl, ca - hw, cbRow + hl); line(ca - hw, cbRow + hl, ca - hw, cbRow - hl);
        line(ca - hw, cbRow, ca + hw, cbRow);
        if (sport === 'basketball') {
          arc(ca, cbRow, 1.8, 0, Math.PI * 2, 20);
          for (const s of [-1, 1]) {
            const base = cbRow + s * hl;
            // 禁區（上色）＋罰球圈＋三分線
            flat(A.key, ca - 2.45, ca + 2.45, Math.min(base, base - s * 5.8), Math.max(base, base - s * 5.8), yS + 0.002);
            line(ca - 2.45, base, ca - 2.45, base - s * 5.8); line(ca + 2.45, base, ca + 2.45, base - s * 5.8); line(ca - 2.45, base - s * 5.8, ca + 2.45, base - s * 5.8);
            arc(ca, base - s * 5.8, 1.8, s > 0 ? Math.PI : 0, s > 0 ? Math.PI * 2 : Math.PI, 10);
            line(ca - 6.6, base, ca - 6.6, base - s * 3); line(ca + 6.6, base, ca + 6.6, base - s * 3);
            arc(ca, base - s * 1.6, 6.75, s > 0 ? Math.PI + 0.29 : 0.29, s > 0 ? Math.PI * 2 - 0.29 : Math.PI - 0.29, 18);
            // 籃架：場外一根柱子、往場內伸的臂、白色籃板、橘色籃框
            const pb = base + s * 1.2;
            tube(A.post, V(ca, pb, top - 0.02), V(ca, pb, top + 3.4 * K), 0.12 * K, 0.1 * K, 8);
            tube(A.post, V(ca, pb, top + 3.3 * K), V(ca, base - s * 0.3, top + 3.3 * K), 0.07 * K, 0.07 * K, 6);
            const bb = base - s * 0.3;
            quad(A.board, [V(ca - 0.9, bb, top + 2.9 * K), V(ca + 0.9, bb, top + 2.9 * K), V(ca + 0.9, bb, top + 3.95 * K), V(ca - 0.9, bb, top + 3.95 * K)], [N[0] * -s, 0, N[1] * -s]);
            quad(A.board, [V(ca - 0.9, bb, top + 2.9 * K), V(ca - 0.9, bb, top + 3.95 * K), V(ca + 0.9, bb, top + 3.95 * K), V(ca + 0.9, bb, top + 2.9 * K)], [N[0] * s, 0, N[1] * s]);
            const rc = base - s * 0.75, NR = 10;
            for (let k = 0; k < NR; k++) {
              const a0 = (k / NR) * Math.PI * 2, a1 = ((k + 1) / NR) * Math.PI * 2;
              tube(A.rim, V(ca + Math.cos(a0) * 0.45, rc + Math.sin(a0) * 0.45, top + 3.05 * K), V(ca + Math.cos(a1) * 0.45, rc + Math.sin(a1) * 0.45, top + 3.05 * K), 0.035 * K, 0.035 * K, 4);
            }
          }
        } else {
          // 排球、羽球：發球／攻擊線＋網柱＋球網
          const d = sport === 'volleyball' ? 3 : 1.98;
          line(ca - hw, cbRow - d, ca + hw, cbRow - d); line(ca - hw, cbRow + d, ca + hw, cbRow + d);
          if (sport === 'badminton') {
            line(ca - hw + 0.46, cbRow - hl, ca - hw + 0.46, cbRow + hl); line(ca + hw - 0.46, cbRow - hl, ca + hw - 0.46, cbRow + hl);
            line(ca - hw, cbRow - hl + 0.76, ca + hw, cbRow - hl + 0.76); line(ca - hw, cbRow + hl - 0.76, ca + hw, cbRow + hl - 0.76);
          }
          const nh = sport === 'volleyball' ? 2.43 : 1.55, ph = sport === 'volleyball' ? 1 : 0.76;
          for (const s of [-1, 1]) post(ca + s * (hw + 0.6), cbRow, nh + 0.1);
          const a0 = ca - hw - 0.6, a1 = ca + hw + 0.6;
          for (const sg of [1, -1]) {
            const pts = [V(a0, cbRow, top + (nh - ph) * K), V(a1, cbRow, top + (nh - ph) * K), V(a1, cbRow, top + nh * K), V(a0, cbRow, top + nh * K)];
            quad(A.net, sg > 0 ? pts : [pts[0], pts[3], pts[2], pts[1]], [N[0] * sg, 0, N[1] * sg]);
          }
          tube(A.board, V(a0, cbRow, top + nh * K), V(a1, cbRow, top + nh * K), 0.03 * K, 0.03 * K, 4);
        }
      }
    }

    // 太陽能光電球場（2026-12-22 衛星圖、2026/10 街景：2025 年 3 月還是露天，之後加了頂棚）：
    // 四邊開放、鋼柱撐著淡綠色雙斜屋頂。最西邊那塊排球場、網球場沒有頂棚。
    const roof = C[0] > -330 && sport === 'basketball' ? 'part' : (sport === 'volleyball' && C[0] > -340) || sport === 'basketball' ? 'full' : null;
    if (roof) {
      const hl = L / 2 + 1, hw = W / 2 + 1, ye = top + 6.4 * K, rise = 0.16, Y = (b: number) => ye + rise * (1 - Math.abs(b) / hw);
      for (const s of [-1, 1]) {
        const up: V3 = [N[0] * s * 0.08, 1, N[1] * s * 0.08];
        quad(A.roofGreen, [V(-hl, 0, Y(0)), V(hl, 0, Y(0)), V(hl, s * hw, ye), V(-hl, s * hw, ye)], up);
        quad(A.roofGreen, [V(-hl, 0, Y(0) - 0.05), V(hl, 0, Y(0) - 0.05), V(hl, s * hw, ye - 0.05), V(-hl, s * hw, ye - 0.05)], [-up[0], -1, -up[2]]);
        tube(A.truss, V(-hl, s * hw, ye - 0.03), V(hl, s * hw, ye - 0.03), 0.035, 0.035, 5);
        for (const e of [-1, 1]) tube(A.truss, V(e * hl, 0, Y(0) - 0.025), V(e * hl, s * hw, ye - 0.025), 0.03, 0.03, 5);
      }
      const nc = Math.round(L / 9);
      for (let i = 0; i <= nc; i++) {
        const a = -L / 2 + 0.4 + ((L - 0.8) * i) / nc;
        for (const s of [-1, 1]) { tube(A.truss, V(a, s * (W / 2 - 0.2), top - 0.3), V(a, s * (W / 2 - 0.2), ye - 0.03), 0.045, 0.045, 8); tube(A.truss, V(a, 0, Y(0) - 0.07), V(a, s * hw, ye - 0.05), 0.025, 0.025, 4); }
        tube(A.truss, V(a, -W / 2, ye - 0.12), V(a, W / 2, ye - 0.12), 0.02, 0.02, 4);
      }
      const PW = 2.05, PD = 1.75, ni = Math.floor((hl * 2 - 2) / PW), nj = Math.floor((hw - 1.6) / PD);
      for (let i = 0; i < ni; i++) for (const s of [-1, 1]) for (let j = 0; j < nj; j++) {
        if (i % 6 === 5) continue; // 每五片一條走道
        const a0 = -hl + (hl * 2 - ni * PW) / 2 + i * PW, b0 = s * (0.9 + j * PD), b1 = s * (0.9 + (j + 1) * PD - 0.15), z = at(a0, b1)[1], x = at(a0, b1)[0];
        if (roof === 'part' && !(x > C[0] - 4 && z > C[1] + 5 + (x - C[0]) * 0.12)) continue; // 籃球場那座：只有東南角一片
        quad(A.pv, [V(a0 + 0.08, b0, Y(b0) + 0.02), V(a0 + PW - 0.08, b0, Y(b0) + 0.02), V(a0 + PW - 0.08, b1, Y(b1) + 0.02), V(a0 + 0.08, b1, Y(b1) + 0.02)], [N[0] * s * 0.08, 1, N[1] * s * 0.08]);
      }
      if (roof === 'part') for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { // 白色採光／通風條，在西半邊
        const wa = at(-hl + 5, 0)[0] < C[0] ? -1 : 1, a = wa * (hl - 4 - i * 4.4), b0 = s * 7, b1 = s * 14;
        quad(A.vent, [V(a - 0.7, b0, Y(b0) + 0.03), V(a + 0.7, b0, Y(b0) + 0.03), V(a + 0.7, b1, Y(b1) + 0.03), V(a - 0.7, b1, Y(b1) + 0.03)], [N[0] * s * 0.08, 1, N[1] * s * 0.08]);
      }
    }

    // 外圍圍網：沿 OSM 範圍的四邊，柱子每 4 公尺，半透明的綠網；東側（擋土牆那邊）不圍，留給樓梯、斜坡出入
    const FH = 3.2;
    for (let s = 0; s < 4; s++) {
      const a = p[s], b = p[(s + 1) % 4];
      if (Math.min(a[0], b[0]) > COURT_EDGE.x - 9 && Math.abs(a[0] - b[0]) < 6) continue;
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]), nseg = Math.max(1, Math.round(len / 4));
      for (let k = 0; k <= nseg; k++) {
        const x = a[0] + ((b[0] - a[0]) * k) / nseg, z = a[1] + ((b[1] - a[1]) * k) / nseg;
        tube(A.fence, [x * M, top - 0.02, z * M], [x * M, top + FH * K, z * M], 0.05 * K, 0.05 * K, 5);
      }
      tube(A.fence, [a[0] * M, top + FH * K, a[1] * M], [b[0] * M, top + FH * K, b[1] * M], 0.04 * K, 0.04 * K, 5);
      const nx = -(b[1] - a[1]) / len, nz = (b[0] - a[0]) / len;
      const q: V3[] = [[a[0] * M, top, a[1] * M], [b[0] * M, top, b[1] * M], [b[0] * M, top + FH * K, b[1] * M], [a[0] * M, top + FH * K, a[1] * M]];
      quad(A.net, q, [nx, 0, nz]);
      quad(A.net, [q[0], q[3], q[2], q[1]], [-nx, 0, -nz]);
    }
  }

  // ---------- 東側坡面的樓梯、斜坡、北端機車斜坡 ----------
  if (Number.isFinite(courtTop)) {
    const { x: wx, z0, z1 } = COURT_EDGE;
    // 2026-12-08 使用者：擋土牆拿掉，球場東側的坡都是草皮跟樹（樹在 grid.ts 的 treeRows）；只留樓梯、斜坡
    const yBot = Math.min(gy(wx + 3, z0), gy(wx + 3, z1)) - 0.3;

    // 機車斜坡（MOTO_RAMP）：順著地形鋪一條水泥坡道（貼地、沒有側牆），一路上到體育館東南角（上面沒有停車場）
    {
      const { a, b, hw } = MOTO_RAMP;
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]), du: P2 = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], dn: P2 = [-du[1], du[0]];
      const NA = 14, NB = 4;
      const P = (t: number, s2: number): V3 => {
        const x = a[0] + du[0] * L * t + dn[0] * s2 * hw, z = a[1] + du[1] * L * t + dn[1] * s2 * hw;
        return [x * M, gy(x, z) + 0.035, z * M];
      };
      for (let i = 0; i < NA; i++) for (let j = 0; j < NB; j++) {
        const t0 = i / NA, t1 = (i + 1) / NA, s0 = -1 + (2 * j) / NB, s1 = -1 + (2 * (j + 1)) / NB;
        quad(A.step, [P(t0, s0), P(t0, s1), P(t1, s1), P(t1, s0)], [0, 1, 0]);
      }
      // 兩側收邊：往下一小圈，從側面看不露縫
      for (const s2 of [-1, 1]) for (let i = 0; i < NA; i++) {
        const p0 = P(i / NA, s2), p1 = P((i + 1) / NA, s2);
        const q: V3[] = [[p0[0], p0[1] - 0.06, p0[2]], [p1[0], p1[1] - 0.06, p1[2]], p1, p0];
        quad(A.step, s2 > 0 ? q : [q[0], q[3], q[2], q[1]], [dn[0] * s2, 0, dn[1] * s2]);
      }
    }

    // 樓梯：從球場高度一階一階往東下到地面，兩側扶手
    const U: P2 = [1, 0], Nn: P2 = [0, 1];
    const yEnd = gy(STAIR.x1, STAIR.z);
    const run = STAIR.x1 - STAIR.x0, nStep = Math.max(6, Math.round((courtTop - yEnd) / (0.16 * K)));
    for (let i = 0; i < nStep; i++) {
      const t0 = i / nStep, t1 = (i + 1) / nStep;
      const x = STAIR.x0 + run * (t0 + t1) / 2, yTop = courtTop - (courtTop - yEnd) * t1 + 0.02;
      block(A.step, rectAt(x * M, STAIR.z * M, U, Nn, (run / nStep / 2) * M + 0.002, STAIR.hw * M), Math.min(yEnd, gy(x, STAIR.z)) - 0.2, yTop, 0.004);
    }
    for (const s of [-1, 1]) {
      const zr = STAIR.z + s * (STAIR.hw - 0.15);
      const p0: V3 = [STAIR.x0 * M, courtTop + 0.9 * K, zr * M], p1: V3 = [STAIR.x1 * M, yEnd + 0.9 * K, zr * M];
      tube(A.rail, p0, p1, 0.035 * K, 0.035 * K, 5);
      for (let k = 0; k <= 4; k++) {
        const t = k / 4, x = STAIR.x0 + run * t, y = courtTop - (courtTop - yEnd) * t;
        tube(A.rail, [x * M, y, zr * M], [x * M, y + 0.9 * K, zr * M], 0.03 * K, 0.03 * K, 4);
      }
    }

    // 斜坡：牆外側一條沿牆往南下的坡道（球場高度 → 南端地面），兩側扶手
    const yR1 = gy(RAMP.x, RAMP.z1), NSEG = 10;
    for (let i = 0; i < NSEG; i++) {
      const t0 = i / NSEG, t1 = (i + 1) / NSEG;
      const za = RAMP.z0 + (RAMP.z1 - RAMP.z0) * t0, zb = RAMP.z0 + (RAMP.z1 - RAMP.z0) * t1;
      const ya = courtTop + 0.02 - (courtTop - yR1) * t0, yb = courtTop + 0.02 - (courtTop - yR1) * t1;
      const xa = (RAMP.x - RAMP.hw) * M, xb = (RAMP.x + RAMP.hw) * M;
      const slope = (ya - yb) / ((zb - za) * M);
      const nl = Math.hypot(slope, 1);
      quad(A.step, [[xa, ya, za * M], [xa, yb, zb * M], [xb, yb, zb * M], [xb, ya, za * M]], [0, 1 / nl, slope / nl]);
      // 坡道側面（往下包到地面）
      for (const xx of [xa, xb]) {
        const g0 = Math.min(gy(xx / M, za), ya) - 0.2, g1 = Math.min(gy(xx / M, zb), yb) - 0.2;
        quad(A.wall, [[xx, g0, za * M], [xx, g1, zb * M], [xx, yb, zb * M], [xx, ya, za * M]], [xx === xa ? -1 : 1, 0, 0]);
      }
    }
    // 坡道上端接球場：一小塊平台穿過牆
    block(A.step, [[(COURT_EDGE.x - 1) * M, (RAMP.z0 - 2) * M], [(RAMP.x + RAMP.hw) * M, (RAMP.z0 - 2) * M], [(RAMP.x + RAMP.hw) * M, RAMP.z0 * M], [(COURT_EDGE.x - 1) * M, RAMP.z0 * M]], yBot, courtTop + 0.02, 0.004);
    for (const xr of [RAMP.x - RAMP.hw + 0.1, RAMP.x + RAMP.hw - 0.1]) {
      tube(A.rail, [xr * M, courtTop + 0.9 * K, RAMP.z0 * M], [xr * M, yR1 + 0.9 * K, RAMP.z1 * M], 0.035 * K, 0.035 * K, 5);
      for (let k = 0; k <= 6; k++) {
        const t = k / 6, z = RAMP.z0 + (RAMP.z1 - RAMP.z0) * t, y = courtTop - (courtTop - yR1) * t;
        tube(A.rail, [xr * M, y, z * M], [xr * M, y + 0.9 * K, z * M], 0.03 * K, 0.03 * K, 4);
      }
    }
  }

  // ---------- 田徑場的分道線（白線，寬度一致的 8 道）----------
  {
    const tr = campus.areas.find((x) => x.kind === 'track' && x.name === '田徑場');
    if (tr) {
      const yT = areaTop(tr.poly) + 0.008, LW = 0.12;
      for (let i = 1; i <= TRACK.lanes; i++) {
        const ring = stadium(TRACK.r + i * TRACK.lw, 32);
        for (let k = 0; k < ring.length; k++) {
          const a0 = ring[k], a1 = ring[(k + 1) % ring.length];
          const dx = a1[0] - a0[0], dz = a1[1] - a0[1], l = Math.hypot(dx, dz) || 1, ox = (-dz / l) * LW, oz = (dx / l) * LW;
          quad(A.line, [[(a0[0] - ox) * M, yT, (a0[1] - oz) * M], [(a0[0] + ox) * M, yT, (a0[1] + oz) * M], [(a1[0] + ox) * M, yT, (a1[1] + oz) * M], [(a1[0] - ox) * M, yT, (a1[1] - oz) * M]], [0, 1, 0]);
        }
      }
    }
  }

  const colors: Record<(typeof keys)[number], string> = {
    line: '#FFFFFF', basketball: '#3E7C63', volleyball: '#3E7C63', badminton: '#3E86C8', key: '#B5503F', post: '#3B4A5A', board: '#F4F4F2', rim: '#E8742E',
    net: '#2C3B33', fence: '#3E6B4C', wall: '#B8B4AC', step: '#D3CFC7', rail: '#6F7B86',
    roofGreen: '#A9C2A6', pv: '#3F5E92', vent: '#F2F2EC', truss: '#C9CDC8',
  };
  return keys.map((k) => ({ k, geo: A[k].geometry(), color: colors[k] }));
}

export function Courts() {
  const parts = useMemo(build, []);
  const mats = useMemo(() => parts.map((p) => p.k === 'net'
    ? new THREE.MeshStandardMaterial({ color: p.color, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide })
    : new THREE.MeshStandardMaterial({ color: p.color, ...CLAY, ...(p.k === 'line' || p.k === 'key' || p.k in SPEC ? { polygonOffset: true, polygonOffsetFactor: -2 } : {}) })), [parts]);
  return (
    <group>
      {parts.map((p, i) => <mesh key={p.k} geometry={p.geo} material={mats[i]} frustumCulled={false} receiveShadow castShadow={p.k === 'post' || p.k === 'board' || p.k === 'wall' || p.k === 'step' || p.k === 'rail' || p.k === 'roofGreen'} />)}
    </group>
  );
}
