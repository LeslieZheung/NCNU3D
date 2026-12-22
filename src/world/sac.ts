// 學生活動中心（2026-12-22 使用者：照人文學院的方式，按現實空拍重劃）。
// 依據：Google 衛星圖、2025/3 球場上空的空拍全景、2025/9 與 2026/10 街景、2015/11 三樓平台的環景；沿用 2026-12-09 使用者的說明。
//  - 中間：兩層樓高的台座，頂上（三樓）是一整片紅磚大平台，往西伸出一塊多角形平台；平台上 4×4 的方格天窗
//  - 南北兩翼：一樓米白（北面是方柱騎樓、南面西端是拱門通道）、二三樓紅磚、四樓白牆；中段灰色斜屋頂、屋脊靠中庭，
//    兩端各一座階梯形白色樓梯塔、紅磚壓頂，再過去是平頂；沒有太陽能板
//  - 朝中庭那一側是柱廊：三樓清水模花台、四樓紅磚欄牆＋藍色欄杆；前後兩道露天空橋
//  - 南面西段一座露天樓梯塔，每層藍色欄杆；東面挑空構架和弧形雨庇在 buildingGeometry.ts 的 sacFront
import type { P2 } from '../lib/geo';
import { block, capPoly, FLOOR_H, quad, tube } from './buildingGeometry';
import { frame, makeKit, type Box, type KitCtx, type Side } from './campusKit';

export function buildSac(ctx: KitCtx): number {
  const { A, baseY, footY } = ctx, K = makeKit(ctx, frame([-253.3, 167.6], 6.1));
  const { yF, wallBlock, face } = K, F = FLOOR_H;
  const yP = yF(2), y3 = yF(3), y4 = yF(4), yT = yF(4.35); // 三樓平台、四樓樓板、四樓頂、女兒牆頂
  const N: Box = [-19.5, 36.6, -21.3, -12.4], S: Box = [-21.2, 36.6, 10.8, 19.6];
  const grey = 'wall:greystone' as const;

  // ---- 台座與三樓平台 ----
  const mid: Box = [-21, 30, -12.6, 11];
  const west = ([[-20.5, -18.6], [-39.6, -16.6], [-46.9, -10.2], [-46.9, 1.6], [-40.4, 6.6], [-29.3, 6.3], [-23.6, 13.6], [-20.5, 13.6]] as P2[]).map(([a, b]) => K.xz(a, b));
  block(A('wall:stone'), K.box([30, 36.6, -12.6, 11]), footY, yF(1), 0); // 東端挑空的天井：只到二樓樓板
  for (const p of [K.box(mid), west]) {
    block(A('wall:stone'), p, footY, yF(1), 0);
    block(A('wall:coral'), p, yF(1), yP, 0);
    capPoly(A('brick:paving'), p, yP + 0.006);
  }
  // 西邊多角形平台：每一邊一道磚欄牆、灰色壓頂，下面兩層各一排窗、樓板灰帶
  for (let i = 0; i < west.length - 1; i++) {
    const p = west[i], q = west[i + 1], L = Math.hypot(q[0] - p[0], q[1] - p[1]), u: P2 = [(q[0] - p[0]) / L, (q[1] - p[1]) / L];
    const cx = west.reduce((s, v) => s + v[0], 0) / west.length, cz = west.reduce((s, v) => s + v[1], 0) / west.length;
    let n: P2 = [-u[1], u[0]];
    if ((p[0] - cx) * n[0] + (p[1] - cz) * n[1] < 0) n = [-n[0], -n[1]];
    const wall = (k: Parameters<typeof A>[0], s0: number, s1: number, o0: number, o1: number, y0: number, y1: number) => {
      const P = (s: number, o: number): P2 => [p[0] + u[0] * s + n[0] * o, p[1] + u[1] * s + n[1] * o];
      block(A(k), [P(s0, o0), P(s1, o0), P(s1, o1), P(s0, o1)], y0, y1, 0);
    };
    wall('wall:coral', 0, L, -0.035, 0, yP, yP + 0.17);
    wall(grey, 0, L, -0.05, 0.015, yP + 0.17, yP + 0.2);
    for (const y of [yF(1), yP]) wall(grey, 0, L, 0, 0.02, y - 0.035, y + 0.035);
    const m = Math.floor(L / 0.45);
    for (let f = 0; f < 2; f++) for (let k = 0; k < m; k++) {
      const s = (L * (k + 0.5)) / m, y0 = yF(f) + 0.28 * F, y1 = yF(f) + 0.74 * F;
      const P = (d: number, y: number, o: number): [number, number, number] => [p[0] + u[0] * (s + d) + n[0] * o, y, p[1] + u[1] * (s + d) + n[1] * o];
      quad(A('trim'), [P(-0.15, y0 - 0.02, 0.005), P(0.15, y0 - 0.02, 0.005), P(0.15, y1 + 0.02, 0.005), P(-0.15, y1 + 0.02, 0.005)], [n[0], 0, n[1]]);
      for (const d of [-0.07, 0.07]) quad(A('glass:act'), [P(d - 0.06, y0, 0.009), P(d + 0.06, y0, 0.009), P(d + 0.06, y1, 0.009), P(d - 0.06, y1, 0.009)], [n[0], 0, n[1]]);
    }
  }
  // 方格天窗：4×4 個小方錐
  block(A(grey), K.box([-6.8, -0.2, -6.2, 0.4]), yP, yP + 0.03, 0);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    const a = -6.5 + i * 1.6, b = -5.9 + j * 1.6, c: P2[] = [[a, b], [a + 1.4, b], [a + 1.4, b + 1.4], [a, b + 1.4]], y = yP + 0.03;
    for (let e = 0; e < 4; e++) {
      const p = c[e], q = c[(e + 1) % 4], d = K.dirOf((['N', 'E', 'S', 'W'] as const)[e]);
      quad(A('wall:marble'), [K.at(p[0], p[1], y), K.at(q[0], q[1], y), K.at(a + 0.7, b + 0.7, y + 0.07), K.at(a + 0.7, b + 0.7, y + 0.07)], [d[0], 1, d[1]]);
    }
  }
  block(A('hedge'), K.box([-22.4, -21, -10, 8]), yP, yP + 0.13, 0.02);

  // ---- 兩翼 ----
  for (const [bx, out, inn] of [[N, 'N', 'S'], [S, 'S', 'N']] as Array<[Box, Side, Side]>) {
    const s = (a: number) => a - bx[0]; // a 座標 → 沿牆
    const L = bx[1] - bx[0];
    block(A('trim'), K.box(bx, 0.03), footY, baseY + 0.12, 0);
    block(A('wall:stone'), K.box(bx), footY, yF(1), 0);
    block(A('wall:coral'), K.box(bx), yF(1), y3, 0);
    block(A('wall:white'), K.box(bx, 0.004), y3, y4 + 0.02, 0);
    capPoly(A('roof:deck'), K.box(bx, -0.02), y4 + 0.026);
    for (const y of [yF(1), yP, y3]) block(A(grey), K.box(bx, 0.02), y - 0.035, y + 0.035, 0);
    block(A(grey), K.box(bx, 0.016), y4 - 0.02, y4 + 0.02, 0);
    // 女兒牆（四邊），外側一條條橫向透空縫
    for (const sd of [out, inn, 'W', 'E'] as Side[]) wallBlock('wall:white', bx, sd, 0, K.lenOf(bx, sd), -0.35, 0.05, y4, yT, 0);
    for (const [a0, a1] of [[bx[0] + 0.8, -9], [28.5, 36]]) for (let a = a0; a < a1 - 2; a += 2.9) face('shadow', bx, out, s(a), s(a) + 2.2, 0.08, y4 + 0.12, y4 + 0.155);

    // 中段灰色斜屋頂：外側是屋簷、屋脊靠中庭；屋脊一排小通風口
    const D = 6.6, rf: Box = out === 'N' ? [-1, 27, bx[2], bx[2] + D] : [-1, 27, bx[3] - D, bx[3]];
    K.slope(rf, out, yT, 0.34, 0.7, 'roof:metal', 'wall:white');
    for (let k = 0; k < 9; k++) { const a = 1 + k * 3; block(A('wall:white'), K.box(out === 'N' ? [a, a + 1.1, rf[3] - 1, rf[3] + 0.3] : [a, a + 1.1, rf[2] - 0.3, rf[2] + 1]), yT + 0.2, yT + 0.44, 0); }

    // 兩端樓梯塔：兩道階梯牆夾一間小屋，紅磚壓頂
    for (const a of [-5, 29.8]) {
      const ST: Array<[number, number]> = [[1, 0.35], [1, 0.72], [1.3, 1.08], [1, 0.72], [1, 0.35]];
      for (const d of [-2.6, 2.6]) K.stepWall('b', a + d, bx[2] + 0.4, bx[3] - 0.4, y4, ST);
      const m = (bx[2] + bx[3]) / 2, pent: Box = [a - 2.3, a + 2.3, m - 2, m + 2];
      block(A('wall:white'), K.box(pent), y4, y4 + 0.92 * F, 0);
      block(A('wall:coral'), K.box(pent, 0.02), y4 + 0.92 * F, y4 + 1.02 * F, 0);
      face('glass:act', pent, out, 1.4, 3.2, 0.05, y4 + 0.62 * F, y4 + 0.82 * F);
      K.raise(y4 + 1.1 * F);
    }

    // 外側的窗：中段每層整排窗，兩端每層兩組小窗
    const midW = [-0.6, 27] as const;
    K.panes(bx, out, out === 'N' ? 1 : 0, 3, 7, { s0: s(midW[0]), s1: s(midW[1]), w: 3, glass: 'glass:act' });
    K.panes(bx, out, 3, 4, 14, { s0: s(midW[0]), s1: s(midW[1]), w: 1.1, glass: 'glass:act', lo: 0.36, hi: 0.72 });
    for (const [a0, a1] of [[bx[0] + 1, -9], [28.5, 36]]) for (let f = 1; f < 4; f++) {
      if (out === 'N' && a0 > 0) continue; // 北面東端是入口塔
      const n = f === 3 ? 4 : 2;
      for (let k = 0; k < n; k++) for (const d of f === 3 ? [0] : [-0.65, 0.65]) {
        const c = s(a0 + ((a1 - a0) * (k + 0.5)) / n) + d;
        face('trim', bx, out, c - 0.48, c + 0.48, 0.05, yF(f) + 0.3 * F, yF(f) + 0.74 * F);
        face('glass:act', bx, out, c - 0.36, c + 0.36, 0.08, yF(f) + 0.33 * F, yF(f) + 0.71 * F);
      }
    }
    if (out === 'S') for (let f = 0; f < 3; f++) wallBlock(grey, bx, out, s(-0.8), s(27.5), 0, 1.3, yF(f) + 0.84 * F, yF(f) + 0.89 * F, 0); // 南面每層橫向遮陽板

    // 露天樓梯塔：兩根磚柱夾著一層層平台，藍色欄杆（南面突出較多）
    {
      const q = out === 'S' ? 3.2 : 1.6, t: Box = out === 'S' ? [-8.2, -1.6, bx[3], bx[3] + q] : [-8.2, -1.6, bx[2] - q, bx[2]];
      for (const [a0, a1] of [[t[0], t[0] + 1.5], [t[1] - 1.5, t[1]]]) {
        block(A('wall:coral'), K.box([a0, a1, t[2], t[3]]), footY, y3, 0);
        block(A('wall:white'), K.box([a0, a1, t[2], t[3]]), y3, y4 + 0.75 * F, 0);
        block(A('brick:cap'), K.box([a0, a1, t[2], t[3]], 0.02), y4 + 0.75 * F, y4 + 0.75 * F + 0.05, 0);
      }
      const inB: Box = [t[0] + 1.5, t[1] - 1.5, t[2], t[3]];
      face('shadow', bx, out, s(inB[0]), s(inB[1]), 0.06, baseY, y4);
      for (let f = 1; f <= 4; f++) {
        block(A(grey), K.box(inB), yF(f) - 0.05, yF(f) + 0.02, 0);
        if (f < 4) for (const h of [0.08, 0.14, 0.2]) { const p = K.onWall(inB, out, 0, -0.1), e = K.onWall(inB, out, inB[1] - inB[0], -0.1); tube(A('steel:blue'), K.at(p[0], p[1], yF(f) + h), K.at(e[0], e[1], yF(f) + h), 0.011, 0.011, 4); }
      }
      K.raise(y4 + 0.85 * F);
    }

    // 朝中庭的柱廊（從三樓平台起）：灰柱、三樓花台、四樓磚欄牆＋藍欄杆
    const DP = 2.2, nC = 10;
    for (let k = 0; k <= nC; k++) { const c = Math.min(L - 0.5, Math.max(0.5, (L * k) / nC)); wallBlock(grey, bx, inn, c - 0.35, c + 0.35, DP - 0.7, DP, yP, y4 + 0.02, 0); }
    wallBlock(grey, bx, inn, 0, L, 0, DP, y3 - 0.05, y3 + 0.03, 0);
    wallBlock('wall:coral', bx, inn, 0, L, DP - 0.3, DP - 0.05, y3 + 0.03, y3 + 0.17, 0);
    wallBlock(grey, bx, inn, 0, L, DP - 0.36, DP, y3 + 0.17, y3 + 0.195, 0);
    wallBlock('steel:blue', bx, inn, 0, L, DP - 0.22, DP - 0.14, y3 + 0.235, y3 + 0.255, 0);
    wallBlock('wall:white', bx, inn, 0, L, 0, DP + 0.2, y4 - 0.08, y4 + 0.05, 0);
    for (let k = 0; k < nC; k++) if (k !== 4 && k !== 8) wallBlock(grey, bx, inn, (L * k) / nC + 0.8, (L * (k + 1)) / nC - 0.8, DP - 0.5, DP + 0.3, yP + 0.04, yP + 0.15, 0);
    face('wall:beige', bx, inn, 0, L, 0.06, yP, y3 - 0.05);
    K.panes(bx, inn, 2, 4, nC, { w: 3.6, glass: 'glass:act', lo: 0.34 });
  }

  // 南翼西端：米白色一樓的拱門通道
  {
    const c = 6.4, R = 2.7, y0 = baseY, yA = baseY + 0.42 * F, P = (d: number, y: number, o: number) => { const p = K.onWall(S, 'S', c + d, o); return K.at(p[0], p[1], y); };
    const n = K.dirOf('S'), nn: [number, number, number] = [n[0], 0, n[1]];
    face('shadow', S, 'S', c - R, c + R, 0.08, y0, yA);
    for (let i = 0; i < 10; i++) {
      const t0 = (Math.PI * i) / 10, t1 = (Math.PI * (i + 1)) / 10, h = 0.34 * F;
      quad(A('shadow'), [P(R * Math.cos(t0), yA, 0.08), P(R * Math.cos(t0), yA + h * Math.sin(t0), 0.08), P(R * Math.cos(t1), yA + h * Math.sin(t1), 0.08), P(R * Math.cos(t1), yA, 0.08)], nn);
      tube(A(grey), P(R * Math.cos(t0), yA + h * Math.sin(t0), 0.1), P(R * Math.cos(t1), yA + h * Math.sin(t1), 0.1), 0.025, 0.025, 5);
    }
  }

  // 北面：一樓方柱騎樓；東端紅磚入口塔（拱門、名牌、每層藍欄杆小陽台）
  face(grey, N, 'N', 0.5, 52, 0.1, baseY, yF(1) - 0.05);
  for (let k = 0; k <= 10; k++) wallBlock(grey, N, 'N', 0.6 + k * 5, 1.5 + k * 5, 1.1, 2, footY, yF(1), 0);
  wallBlock(grey, N, 'N', 0, 52.5, 0, 2.2, yF(1) - 0.07, yF(1) + 0.02, 0);
  {
    const t: Box = [34, 42.4, -24.2, -20.6], y1 = y3 + 0.5 * F, c = 4.2;
    block(A('wall:coral'), K.box(t), footY, y1, 0);
    block(A(grey), K.box(t, 0.02), y1, y1 + 0.05, 0);
    face(grey, t, 'N', c - 2.1, c + 2.1, 0.06, baseY, baseY + 0.8 * F);
    face('glass:act', t, 'N', c - 1.6, c + 1.6, 0.1, baseY, baseY + 0.7 * F);
    face('trim', t, 'N', c - 1.9, c + 1.9, 0.08, baseY + 0.84 * F, baseY + 0.97 * F);
    for (let f = 1; f < 4; f++) {
      if (f < 3) K.panes(t, 'N', f, f + 1, 2, { w: 1.6, glass: 'glass:act' });
      wallBlock('wall:white', t, 'N', -4.4, -0.2, -3, 0, yF(f) - 0.04, yF(f) + 0.02, 0);
      for (const h of [0.08, 0.15]) wallBlock('steel:blue', t, 'N', -4.4, -0.2, -0.2, -0.1, yF(f) + h, yF(f) + h + 0.02, 0);
    }
    K.raise(y1);
  }

  // 前後兩道露天空橋（四樓高）：橋面紅磚、兩側矮牆
  for (const a of [-16.3, 25]) {
    const b: Box = [a - 2.6, a + 2.6, -10.4, 8.8];
    block(A(grey), K.box(b), y3 - 0.07, y3, 0);
    capPoly(A('brick:paving'), K.box(b, -0.01), y3 + 0.004);
    for (const sd of ['W', 'E'] as Side[]) { wallBlock('wall:white', b, sd, 0, 19.2, -0.4, 0, y3, y3 + 0.12, 0); wallBlock(grey, b, sd, 0, 19.2, -0.45, 0.05, y3 + 0.12, y3 + 0.14, 0); }
    for (const b0 of [-3.8, 2.6]) block(A(grey), K.box([a - 0.4, a + 0.4, b0, b0 + 0.8]), yP, y3 - 0.06, 0);
  }
  block(A('wall:granite'), K.box([36.6, 52, -20.4, 18.6]), footY, baseY + 0.02, 0); // 架空層的地坪，接到東邊的鋪面
  // 東端天井上方的格子梁
  for (const b of [-7.4, -3.4, 0.6, 4.6]) block(A(grey), K.box([30, 37, b, b + 0.5]), y3 - 0.08, y3, 0);
  for (const a of [30, 33.2]) block(A(grey), K.box([a, a + 0.5, -10.4, 8.8]), y3 - 0.08, y3, 0);
  return K.top();
}
