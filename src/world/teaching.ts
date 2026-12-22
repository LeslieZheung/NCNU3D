// 教育學院、綜合教學大樓（2026-12-22 使用者：照人文學院的方式，按現實空拍重劃）。
// 依據：Google 地圖空拍全景（2025/1，東南側與西側）、街景（2026/9 北側）、衛星圖。
//  - 教育學院：主樓屋頂上架著一整片淺綠鋼架的太陽能棚（中間挖一個長方形採光口），棚下露出南側的淺灰斜瓦；
//    東西各一座樓梯塔（東塔頂上一座木色圍籬的水塔）；東端角塊屋頂東緣兩層斜瓦，南面紅磚外包淺藍色 X 型補強鋼架；
//    東北角一塊矮一點的樓（暗紅地磚平頂）；西邊矮三層的樓；北端獨立的紅磚圓筒
//  - 綜合教學大樓：北樓三層、整片太陽能棚（西側一個方形採光口）；西翼淺灰藍平頂、幾道東西向的階梯牆；
//    南樓平頂上滿滿的水塔、冷氣和淺藍色水管
//  - 靠勵學坡的柱子包藍色鋼板（921 補強，2026-12-08 使用者）照舊；教育學院北面凸出的陽台量體、布條在 buildingGeometry 的 eduFrame
import { M } from '../lib/config';
import type { P2 } from '../lib/geo';
import { block, capPoly, FLOOR_H, sweep, tube } from './buildingGeometry';
import { hash2 } from '../lib/rng';
import { getGrid, groundY } from './grid';
import { EDU_F, GEN_F } from './pavings';
import { frame, makeKit, turned, type Box, type Kit, type KitCtx, type Steps } from './campusKit';

const PENT: Steps = [[1, 0.24], [1, 0.48], [1.4, 0.74], [1, 0.48], [1, 0.24]];

/** 圓筒（教育學院北端）：下段石紋、上段紅磚、兩道灰白環帶，深灰平頂 */
function drum(K: Kit, A: KitCtx['A'], footY: number, baseY: number, a: number, b: number, r: number) {
  const N = 36, ring: P2[] = [], c = K.xz(a, b);
  for (let i = 0; i < N; i++) { const t = (i / N) * Math.PI * 2; ring.push([c[0] + Math.cos(t) * r * M, c[1] + Math.sin(t) * r * M]); }
  const y1 = baseY + 1.05 * FLOOR_H, y2 = baseY + 2.1 * FLOOR_H;
  sweep(A('wall:granite'), ring, [[0.03, footY, 1, 0], [0.03, baseY + 0.26, 1, 0], [0, baseY + 0.28, 0.3, 1]]);
  sweep(A('wall:tan'), ring, [[0, baseY + 0.18, 1, 0], [0, y1, 1, 0]]);
  for (let y = baseY + 0.31; y < y1 - 0.02; y += 0.045) sweep(A('brick:cap'), ring, [[0.008, y, 1, 0], [0.008, y + 0.007, 1, 0]]); // 橫向石紋
  sweep(A('wall:coral'), ring, [[0, y1, 1, 0], [0, y2, 1, 0]]);
  for (const [y, h] of [[y1, 0.09], [y2 - 0.05, 0.17]]) sweep(A('band:grey'), ring, [[0, y, 0.2, -1], [0.03, y + 0.01, 1, 0], [0.03, y + h, 1, 0], [-0.07, y + h + 0.01, 0, 1]]);
  capPoly(A('roof:deck'), ring, y2 + 0.03);
  K.raise(y2 + 0.13);
}

/** 教育學院北端的紅磚圓筒（教育學院局部座標，公尺；位置照正射影像扣掉傾斜） */
export const DRUM = { a: -12.2, b: -25.6, r: 11 };

/** 黃色橫紋磚的底層：灰牆腳、磚、一條條橫紋、上緣一道灰帶 */
function ribBand(K: Kit, bx: Box, s: 'N' | 'E' | 'W', footY: number, baseY: number) {
  const L = K.lenOf(bx, s), y1 = K.yF(1);
  K.wallBlock('wall:tan', bx, s, 0, L, -0.1, 0.04, footY, y1, 0);
  K.wallBlock('wall:granite', bx, s, 0, L, -0.1, 0.12, footY, baseY + 0.2, 0);
  for (let y = baseY + 0.24; y < y1 - 0.08; y += 0.045) K.face('brick:cap', bx, s, 0, L, 0.05, y, y + 0.007);
  K.wallBlock('band:grey', bx, s, -0.3, L + 0.3, 0, 0.35, y1 - 0.05, y1 + 0.07, 0);
}

/**
 * 教育學院正面（北面，朝大學路；2026-12-22 使用者附 2026/10 環景重畫）：
 * 灰色清水模柱框分成五格，兩側各兩格是一大兩小的三連窗、窗下紅磚、窗外掛冷氣；正中一大格是四層深陽台，
 * 「教育學院」金字掛在中間那道欄牆上（EduNorth.tsx）；最上面一層白牆，一排細長小窗；底下灰色基座。
 */
function northFace(K: Kit, A: KitCtx['A'], bx: Box, footY: number) {
  const L = K.lenOf(bx, 'N'), P = [0, 5.5, 11, L - 11, L - 5.5, L], y4 = K.yF(4), wb = (k: Parameters<KitCtx['A']>[0], s0: number, s1: number, o0: number, o1: number, y0: number, y1: number) => K.wallBlock(k, bx, 'N', s0, s1, o0, o1, y0, y1, 0);
  wb('wall:granite', 0, L, 0, 1.1, footY, K.yF(0) + 0.12);
  for (const s of P) wb('wall:granite', Math.max(0, s - 0.32), Math.min(L, s + 0.32), 0, 1.15, footY, y4 + 0.03);
  for (let f = 1; f <= 4; f++) wb('wall:granite', 0, L, 0, 0.95, K.yF(f) - 0.045, K.yF(f) + 0.03);
  for (let f = 0; f < 4; f++) {
    const y = K.yF(f), lo = y + 0.24, hi = y + 0.57;
    for (const i of [0, 1, 3, 4]) {
      const s0 = P[i] + 0.32, s1 = P[i + 1] - 0.32, w = s1 - s0;
      wb('wall:coral', s0, s1, 0, 0.45, y + 0.03, lo - 0.02);
      wb('trim', s0, s1, 0, 0.6, lo - 0.025, lo);
      K.face('trim', bx, 'N', s0, s1, 0.1, lo, hi);
      for (const [p, q] of [[0.02, 0.2], [0.26, 0.74], [0.8, 0.98]]) {
        K.face('glass', bx, 'N', s0 + w * p, s0 + w * q, 0.14, lo + 0.012, hi - 0.012);
        K.face('trim', bx, 'N', s0 + w * p, s0 + w * q, 0.17, lo + 0.2, lo + 0.212);
      }
      for (const p of [0.23, 0.77]) wb('wall:granite', s0 + w * p - 0.12, s0 + w * p + 0.12, 0, 0.55, lo - 0.02, hi);
      const h = hash2(f * 7 + i, 13, 4); // 冷氣室外機一台、兩台不等
      if (h > 0.2) wb('wall:white', s0 + w * 0.3, s0 + w * 0.3 + 0.85, 0.45, 0.95, lo + 0.02, lo + 0.13);
      if (h > 0.55) wb('wall:white', s0 + w * 0.55, s0 + w * 0.55 + 0.85, 0.45, 0.95, lo + 0.02, lo + 0.13);
    }
    // 正中：深陽台、欄牆、一根扶手
    K.face('shadow', bx, 'N', P[2] + 0.32, P[3] - 0.32, 0.12, y + 0.12, K.yF(f + 1) - 0.045);
    if (f) wb(f === 2 ? 'wall:coral' : 'wall:granite', P[2] + 0.32, P[3] - 0.32, 0.8, 1.02, y + 0.03, y + 0.2);
    const r0 = K.onWall(bx, 'N', P[2] + 0.4, 0.9), r1 = K.onWall(bx, 'N', P[3] - 0.4, 0.9);
    tube(A('steel:light'), K.at(r0[0], r0[1], y + 0.25), K.at(r1[0], r1[1], y + 0.25), 0.008, 0.008, 4);
  }
  wb('wall:white', 0, L, 0, 0.7, y4 + 0.03, K.yF(5));
  for (let i = 0; i < 20; i++) { const s = 1.4 + (i * (L - 2.8)) / 19; K.face('shadow', bx, 'N', s - 0.26, s + 0.26, 0.74, y4 + 0.2, y4 + 0.42); }
  wb('wall:granite', -0.1, L + 0.1, 0, 1, K.yF(5) - 0.03, K.yF(5) + 0.04);
}

/** 屋頂上的冷氣、水塔、淺藍色水管 */
function plant(K: Kit, A: KitCtx['A'], bx: Box, y: number) {
  const [a0, a1, b0, b1] = bx, m = (b0 + b1) / 2;
  for (let i = 0; i < 3; i++) block(A('wall:stone'), K.box([a0 + 1 + i * 2.4, a0 + 2.6 + i * 2.4, b0 + 0.8, b0 + 2.2]), y, y + 0.16 + (i % 2) * 0.05, 0.01);
  for (const a of [a1 - 1.6, a1 - 3.9]) { tube(A('roof:metal'), K.at(a, m, y), K.at(a, m, y + 0.26), 0.09, 0.09, 12); }
  const P: P2[] = [[a0 + 1, b1 - 0.8], [a0 + 6, b1 - 0.8], [a0 + 6, m], [a1 - 5.4, m]];
  for (let i = 1; i < P.length; i++) for (const d of [0, 0.35]) tube(A('steel:light'), K.at(P[i - 1][0], P[i - 1][1] - d, y + 0.07), K.at(P[i][0], P[i][1] - d, y + 0.07), 0.018, 0.018, 5);
}

/** 兩棟之間的二樓廣場、天橋的高度（兩棟同一個高度，走得通）：中庭瓷磚地面往上一層 */
export const deckY = () => (groundY(getGrid(), -8, -95) ?? 0) + 0.075 + 0.66;

export function buildEducation(ctx: KitCtx): number {
  const { A, baseY, footY } = ctx;
  const K = makeKit(ctx, frame(EDU_F.O, EDU_F.deg));
  const FL = 5, y5 = K.yF(FL), y3 = K.yF(3);

  // 主樓：南面柱列（下兩層包藍鋼板）＋斜瓦；北面柱列；屋頂上架高的太陽能棚
  const main: Box = [6, 39, 0, 24];
  K.mass(main, FL, FL);
  K.gallery(main, 'S', FL, 8, { steel: true });
  northFace(K, A, main, footY);
  K.slope([6, 39, 19, 24], 'S', y5, 0.26, 2.1);
  K.slope([6, 39, 0, 4], 'N', y5, 0.22, 1.6);
  K.solarCanopy([5.4, 39.4, -1.2, 21.5], y5 + 0.42, { hole: [16.5, 29, 8.6, 12.6], rise: 0.2, ridge: 14.4, post: y5 });

  // 東西兩座樓梯塔
  const tW: Box = [-4, 6, 1, 23], tE: Box = [39, 49, 1, 23];
  K.stair(tW, 'S', FL, false);
  K.stair(tE, 'S', FL, false);
  // 兩座塔的北面：白牆，中間一格深陽台、兩旁小窗（2026/10 環景）
  for (const [t, L] of [[tW, 10], [tE, 10]] as Array<[Box, number]>) {
    K.wallBlock('wall:white', t, 'N', 0, L, 0, 0.3, K.yF(1), y5, 0);
    for (let f = 0; f < FL; f++) {
      const y = K.yF(f), open = f === 2 || f === 3;
      K.face(open ? 'shadow' : 'glass', t, 'N', 2.4, 7.4, 0.34, y + 0.2, y + 0.54);
      if (f) K.wallBlock('wall:coral', t, 'N', 2.2, 7.6, 0.2, 0.55, y + 0.04, y + 0.19, 0);
      for (const c of [1, 8.8]) K.face('glass', t, 'N', c - 0.35, c + 0.35, 0.34, y + 0.24, y + 0.48);
    }
  }
  {
    // 東塔頂上木色圍籬的水塔（上面露出鋼架）
    const y = y5 + 0.62 * FLOOR_H, t: Box = [42.6, 47.6, 8, 12.4];
    block(A('wall:tank'), K.box(t), y, y + 0.44, 0.01);
    for (let i = 1; i < 6; i++) block(A('brick:cap'), K.box(t, 0.004), y + i * 0.073, y + i * 0.073 + 0.008, 0);
    capPoly(A('roof:metal'), K.box(t, -0.03), y + 0.446);
    for (const a of [43, 45.1, 47.2]) tube(A('steel:light'), K.at(a, 8.3, y + 0.47), K.at(a, 12.1, y + 0.47), 0.016, 0.016, 5);
    for (const b of [8.3, 10.2, 12.1]) tube(A('steel:light'), K.at(43, b, y + 0.47), K.at(47.2, b, y + 0.47), 0.016, 0.016, 5);
    K.raise(y + 0.5);
  }

  // 東端角塊：東緣兩層斜瓦、南面紅磚外包淺藍色 X 型補強鋼架
  const eC: Box = [49, 62, 0, 24.3];
  K.corner(eC, 'E', 'S');
  K.slope([58.6, 62.3, 1, 23.3], 'E', y5 - 0.2, 0.16, 1.5);
  {
    const S = K.lenOf(eC, 'S'), P = (s: number, y: number) => { const q = K.onWall(eC, 'S', s, 0.55); return K.at(q[0], q[1], y); };
    const lv = [0.35, 1.25, 2.15, 3.05, 3.95].map((f) => K.yF(f));
    for (const s of [0.5, S - 0.5]) K.wallBlock('steel:light', eC, 'S', s - 0.45, s + 0.45, 0, 0.8, footY, lv[4], 0.01);
    for (const y of lv) K.wallBlock('steel:light', eC, 'S', 0.3, S - 0.3, 0.2, 0.8, y - 0.035, y + 0.035, 0.008);
    for (let i = 1; i < lv.length; i++) for (const s of [0.8, S - 0.8]) tube(A('steel:light'), P(s, lv[i - 1] + 0.04), P(S / 2, lv[i] - 0.04), 0.032, 0.032, 6); // 倒 V 形斜撐
  }

  // 東端角塊北面上半段也有一組淺藍色倒 V 形補強鋼架（2025/4 環景）
  {
    const P = (s: number, y: number) => { const q = K.onWall(eC, 'N', s, 0.4); return K.at(q[0], q[1], y); }, L = K.lenOf(eC, 'N');
    for (const y of [K.yF(2.1), K.yF(3.1), K.yF(4)]) tube(A('steel:light'), P(0.6, y), P(L - 0.6, y), 0.03, 0.03, 6);
    for (const [a, b] of [[2.1, 3.1], [3.1, 4]]) for (const s of [0.8, L - 0.8]) tube(A('steel:light'), P(s, K.yF(a)), P(L / 2, K.yF(b)), 0.028, 0.028, 6);
  }

  // 東北角：兩層樓。下層黃色橫紋磚、上層紅磚、中間灰帶；紅地磚平頂，四周一圈往外挑的灰瓦斜簷（2026/10 環景）
  const nE: Box = [38, 58.6, -21.5, 0], y2 = K.yF(2);
  K.mass(nE, 2, 2);
  for (const s of ['N', 'E', 'W'] as const) ribBand(K, nE, s, footY, baseY);
  capPoly(A('roof:brick'), K.box([40.2, 56.4, -19.3, 0]), y2 + 0.2);
  for (const [s, bx] of [['N', [38, 58.6, -21.5, -19.3]], ['W', [38, 40.2, -21.5, 0]], ['E', [56.4, 58.6, -21.5, 0]]] as Array<['N' | 'W' | 'E', Box]>) K.slope(bx, s, y2 + 0.06, 0.14, 1.5, 'roof:shingle', 'wall:greystone');
  K.slits(nE, 'E', 2, 3);
  for (const f of [0, 1]) { for (const s of [7, 15]) for (const d of [-0.45, 0.45]) K.face('shadow', nE, 'W', s + d - 0.28, s + d + 0.28, 0.09, K.yF(f) + 0.2, K.yF(f) + 0.5); }

  // 西邊三層樓：頂樓白、下面紅磚，西面一長排窗＋斜瓦，南端階梯牆
  const wB: Box = [-20, -4, 2.4, 23];
  K.mass(wB, 3, 2.35);
  K.slope([-20, -15.5, 2.8, 22.4], 'W', y3, 0.24, 1.2);
  K.stepWall('a', 22.7, -20, -4, y3, PENT);
  K.stepWall('a', 2.7, -20, -4, y3, PENT);
  K.windows(wB, 'W', 1, 3, 5); // 一樓是黃色橫紋磚牆、停車間（TeachCourt.tsx）
  K.gallery(wB, 'S', 3, 4, { steel: true, depth: 1 });

  // 圓筒；兩棟之間的紅磚二樓廣場與天橋在 TeachCourt.tsx（deckY 那一層）
  drum(K, A, footY, baseY, DRUM.a, DRUM.b, DRUM.r);
  { const q = K.onWall(wB, 'N', 10.6, 0.1), p = K.xz(q[0], q[1]); K.door(p[0], deckY(), p[1], K.rotOf('N')); } // 二樓通往廣場的門
  return K.top();
}

export function buildGeneral(ctx: KitCtx): number {
  const { A, baseY, footY } = ctx;
  const F = frame(GEN_F.O, GEN_F.deg), K = makeKit(ctx, F), T = makeKit(ctx, turned(F)); // T：轉 90 度（a＝K 的 b、b＝−K 的 a）
  const y4 = K.yF(4);

  // 北樓：下層石紋、上面紅磚、灰白環帶，屋頂上整片太陽能棚（西側方形採光口，底下綠色平頂）
  const n: Box = [0, 47.5, 0, 29];
  // 2026/10 環景：只有兩層樓高，下層黃色橫紋磚、上層整片紅磚；屋簷一圈灰色水泥板，上面細欄杆，架一片太陽能棚
  const yn = K.yF(2.1);
  K.mass(n, 2.1, 2.1);
  for (const s of ['N', 'E', 'W'] as const) {
    const L = K.lenOf(n, s);
    ribBand(K, n, s, footY, baseY);
    K.wallBlock('band:grey', n, s, -1.1, L + 1.1, -0.2, 1.1, yn - 0.04, yn + 0.05, 0);
    for (const h of [0.09, 0.17]) { const p = K.onWall(n, s, -0.8, 0.8), q = K.onWall(n, s, L + 0.8, 0.8); tube(A('steel:light'), K.at(p[0], p[1], yn + 0.05 + h), K.at(q[0], q[1], yn + 0.05 + h), 0.008, 0.008, 4); }
    for (let t = 0; t <= L; t += 2.4) { const p = K.onWall(n, s, t, 0.8); tube(A('steel:light'), K.at(p[0], p[1], yn + 0.04), K.at(p[0], p[1], yn + 0.22), 0.007, 0.007, 4); }
  }
  K.slits(n, 'W', 2, 3);
  K.panes(n, 'N', 1, 2, 5, { s0: 2, s1: 25, w: 2.6 });
  for (let i = 0; i < 4; i++) { K.face('glass', n, 'N', 3 + i * 5.4, 6.4 + i * 5.4, 0.09, baseY + 0.3, baseY + 0.44); K.wallBlock('wall:white', n, 'N', 6.9 + i * 5.4, 7.7 + i * 5.4, 0.05, 0.6, baseY + 0.1, baseY + 0.22, 0); }
  // 北面東段：兩扇門、一對對直條小窗；東面北段：一座大鐵門（水泥門框）、角落一根白色落水管
  for (const s of [30, 40, 43.4]) for (const d of [-0.5, 0.5]) K.face('shadow', n, 'N', s + d - 0.25, s + d + 0.25, 0.09, baseY + 0.24, baseY + 0.5);
  K.wallBlock('wall:granite', n, 'N', 35.2, 37.8, 0, 0.35, footY, baseY + 0.52, 0); K.face('brick:cap', n, 'N', 35.6, 37.4, 0.38, baseY + 0.04, baseY + 0.47);
  K.face('wall:utility', n, 'N', 45, 46.4, 0.1, baseY + 0.02, baseY + 0.42);
  K.wallBlock('wall:granite', n, 'E', 4.4, 13, 0, 0.45, footY, K.yF(1) - 0.05, 0); K.face('shadow', n, 'E', 5.1, 12.3, 0.5, baseY + 0.02, K.yF(1) - 0.12);
  for (let i = 1; i < 6; i++) K.face('wall:granite', n, 'E', 5.1 + i * 1.2 - 0.05, 5.1 + i * 1.2 + 0.05, 0.53, baseY + 0.02, K.yF(1) - 0.12);
  tube(A('wall:white'), K.at(47.8, -0.35, footY), K.at(47.8, -0.35, yn), 0.02, 0.02, 8);
  capPoly(A('roof:green'), K.box(n, -0.03), yn + 0.012);
  K.solarCanopy([-1.4, 49, -1.6, 27.5], yn + 0.4, { hole: [5, 14, 7, 16], rise: 0.24, ridge: 12, post: yn });
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) block(A('wall:white'), K.box([6 + i * 2.6, 8.2 + i * 2.6, 8 + j * 2.6, 10.2 + j * 2.6]), yn + 0.012, yn + 0.14, 0.012); // 採光口裡一格格白色天窗

  // 西翼：淺灰藍平頂、西緣斜瓦；南北各一座東西向的階梯牆樓梯塔
  const w: Box = [0.5, 23, 33.5, 46.5];
  K.mass(w, 4, 3);
  capPoly(A('roof:pale'), K.box(w, -0.02), y4 + 0.01);
  K.slope([0.5, 5.5, 33.8, 46.2], 'W', y4, 0.26, 1.4);
  K.wallBlock('wall:white', w, 'E', 0, 13, -1, 0.1, y4, y4 + 0.2, 0.01);
  K.windows(w, 'W', 0, 4, 3);
  K.gallery(w, 'E', 4, 3, { depth: 1.2 });
  // 轉過的樓梯塔：T 的 'S' ＝ K 的 'W'
  for (const [b0, b1] of [[27.5, 33.5], [46.5, 54]]) {
    const t: Box = [b0, b1, -23, -0.5];
    T.mass(t, 4, 4);
    for (const a of [b0 + 0.35, b1 - 0.35]) T.stepWall('b', a, -23, -0.5, y4, [[1, 0.24], [1, 0.5], [1.2, 0.78], [1.6, 1.05], [1.2, 0.78], [1, 0.5], [1, 0.24]]);
    T.slope([b0 + 0.7, b1 - 0.7, -7, -0.5], 'S', y4 - 0.02, 0.24);
    T.slits(t, 'S', 4, 1);
    const p: Box = [b0 + 0.7, b1 - 0.7, -15.5, -8.5];
    block(A('wall:coral'), T.box(p), y4, y4 + 0.6 * FLOOR_H, 0.01);
    capPoly(A('roof:deck'), T.box(p, -0.02), y4 + 0.6 * FLOOR_H + 0.004);
    T.raise(y4 + 0.6 * FLOOR_H);
  }

  // 西南角塊：西、南兩面斜瓦，平頂上滿是冷氣和水管
  const sw: Box = [2.3, 19, 54, 66.5];
  K.mass(sw, 4, 3);
  K.slope([2.3, 6.5, 54.4, 66.1], 'W', y4, 0.24, 1.2);
  K.stepWall('a', 66.1, 2.3, 19, y4, PENT);
  K.stepWall('b', 18.7, 54, 66.5, y4, PENT);
  K.windows(sw, 'W', 0, 4, 3);
  K.gallery(sw, 'S', 4, 4, { steel: true, depth: 1 });
  plant(K, A, [7.5, 17.8, 55.5, 64.5], y4);

  // 南樓：北面斜瓦、中間平頂（水塔、冷氣、淺藍水管）、南面白色斜屋面；東端階梯牆
  const s: Box = [19, 50, 51, 66.9];
  K.mass(s, 4, 4);
  K.gallery(s, 'S', 4, 7, { steel: true });
  K.gallery(s, 'N', 4, 7, { depth: 1.2 });
  K.slope([19, 50, 51, 55], 'N', y4, 0.24, 1.8);
  K.slope([19, 50, 62.4, 66.9], 'S', y4, 0.24, 2);
  K.stepWall('b', 49.6, 51, 66.9, y4, PENT);
  K.stepWall('b', 34.5, 55, 62.4, y4, [[1, 0.3], [1.4, 0.5], [1, 0.3]]);
  K.slits(s, 'E', 4, 2);
  plant(K, A, [21, 33.5, 55.8, 61.8], y4);
  plant(K, A, [36, 48, 55.8, 61.8], y4);

  // 二樓通往天橋（東面）、露台（南面）的門洞；露台、天橋在 TeachCourt.tsx
  K.face('shadow', n, 'E', 23.6, 28.2, 0.14, deckY(), deckY() + 0.46);
  K.face('shadow', n, 'S', 40, 45, 0.14, deckY(), deckY() + 0.46);
  K.wallBlock('wall:coral', n, 'E', 28.1, 29, 0, 0.3, deckY(), deckY() + 0.5, 0.006);
  return Math.max(K.top(), T.top());
}
