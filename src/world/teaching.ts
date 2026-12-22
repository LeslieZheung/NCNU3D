// 教育學院、綜合教學大樓（2026-12-22 使用者：照人文學院的方式，按現實空拍重劃）。
// 依據：Google 地圖空拍全景（2025/1，東南側與西側）、街景（2026/9 北側）、衛星圖。
//  - 教育學院：主樓屋頂上架著一整片淺綠鋼架的太陽能棚（中間挖一個長方形採光口），棚下露出南側的淺灰斜瓦；
//    東西各一座樓梯塔（東塔頂上一座木色圍籬的水塔）；東端角塊屋頂東緣兩層斜瓦，南面紅磚外包淺藍色 X 型補強鋼架；
//    東北角一塊矮一點的樓（暗紅地磚平頂）；西邊矮三層的樓；北端獨立的紅磚圓筒＋紅色地磚的二樓平台
//  - 綜合教學大樓：北樓三層、整片太陽能棚（西側一個方形採光口）；西翼淺灰藍平頂、幾道東西向的階梯牆；
//    南樓平頂上滿滿的水塔、冷氣和淺藍色水管；東側一條架空走廊圍出中庭
//  - 靠勵學坡的柱子包藍色鋼板（921 補強，2026-12-08 使用者）照舊；教育學院北面凸出的陽台量體、布條在 buildingGeometry 的 eduFrame
import { M } from '../lib/config';
import type { P2 } from '../lib/geo';
import { block, capPoly, FLOOR_H, sweep, tube } from './buildingGeometry';
import { frame, makeKit, turned, type Box, type Kit, type KitCtx, type Steps } from './campusKit';

const PENT: Steps = [[1, 0.24], [1, 0.48], [1.4, 0.74], [1, 0.48], [1, 0.24]];

/** 圓筒（教育學院北端）：下段石紋、上段紅磚、兩道灰白環帶，深灰平頂 */
function drum(K: Kit, A: KitCtx['A'], footY: number, baseY: number, a: number, b: number, r: number) {
  const N = 36, ring: P2[] = [], c = K.xz(a, b);
  for (let i = 0; i < N; i++) { const t = (i / N) * Math.PI * 2; ring.push([c[0] + Math.cos(t) * r * M, c[1] + Math.sin(t) * r * M]); }
  const y1 = baseY + 1.05 * FLOOR_H, y2 = baseY + 2.1 * FLOOR_H;
  sweep(A('wall:granite'), ring, [[0.03, footY, 1, 0], [0.03, baseY + 0.18, 1, 0], [0, baseY + 0.2, 0.3, 1]]);
  sweep(A('wall:tan'), ring, [[0, baseY + 0.18, 1, 0], [0, y1, 1, 0]]);
  for (let i = 1; i < 7; i++) sweep(A('wall:tan'), ring, [[0.012, baseY + 0.18 + i * 0.11, 1, 0], [0.012, baseY + 0.22 + i * 0.11, 1, 0]]); // 橫向石紋
  sweep(A('wall:coral'), ring, [[0, y1, 1, 0], [0, y2, 1, 0]]);
  for (const [y, h] of [[y1, 0.09], [y2 - 0.05, 0.17]]) sweep(A('band:grey'), ring, [[0, y, 0.2, -1], [0.03, y + 0.01, 1, 0], [0.03, y + h, 1, 0], [-0.07, y + h + 0.01, 0, 1]]);
  capPoly(A('roof:deck'), ring, y2 + 0.03);
  K.raise(y2 + 0.13);
}

/** 屋頂上的冷氣、水塔、淺藍色水管 */
function plant(K: Kit, A: KitCtx['A'], bx: Box, y: number) {
  const [a0, a1, b0, b1] = bx, m = (b0 + b1) / 2;
  for (let i = 0; i < 3; i++) block(A('wall:stone'), K.box([a0 + 1 + i * 2.4, a0 + 2.6 + i * 2.4, b0 + 0.8, b0 + 2.2]), y, y + 0.16 + (i % 2) * 0.05, 0.01);
  for (const a of [a1 - 1.6, a1 - 3.9]) { tube(A('roof:metal'), K.at(a, m, y), K.at(a, m, y + 0.26), 0.09, 0.09, 12); }
  const P: P2[] = [[a0 + 1, b1 - 0.8], [a0 + 6, b1 - 0.8], [a0 + 6, m], [a1 - 5.4, m]];
  for (let i = 1; i < P.length; i++) for (const d of [0, 0.35]) tube(A('steel:light'), K.at(P[i - 1][0], P[i - 1][1] - d, y + 0.07), K.at(P[i][0], P[i][1] - d, y + 0.07), 0.018, 0.018, 5);
}

export function buildEducation(ctx: KitCtx): number {
  const { A, baseY, footY } = ctx;
  const K = makeKit(ctx, frame([23.7, -99.9], 7.2));
  const FL = 5, y5 = K.yF(FL), y3 = K.yF(3);

  // 主樓：南面柱列（下兩層包藍鋼板）＋斜瓦；北面柱列；屋頂上架高的太陽能棚
  const main: Box = [6, 39, 0, 24];
  K.mass(main, FL, FL);
  K.gallery(main, 'S', FL, 8, { steel: true });
  K.gallery(main, 'N', FL, 8, { depth: 1.1 });
  K.slope([6, 39, 19, 24], 'S', y5, 0.26, 2.1);
  K.slope([6, 39, 0, 4], 'N', y5, 0.22, 1.6);
  K.solarCanopy([5.4, 39.4, -1.2, 21.5], y5 + 0.42, { hole: [16.5, 29, 8.6, 12.6], rise: 0.2, ridge: 14.4, post: y5 });

  // 東西兩座樓梯塔
  const tW: Box = [-4, 6, 1, 23], tE: Box = [39, 49, 1, 23];
  K.stair(tW, 'S', FL, false);
  K.stair(tE, 'S', FL, false);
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

  // 東北角：矮兩層、暗紅地磚平頂，外牆整片紅磚
  const nE: Box = [38.5, 60, -22, 0];
  K.mass(nE, 3, 3);
  capPoly(A('roof:brick'), K.box(nE, -0.02), y3 + 0.01);
  for (const s of ['N', 'E', 'W'] as const) K.wallBlock('wall:white', nE, s, 0, K.lenOf(nE, s), -0.5, 0.05, y3, y3 + 0.12, 0.01);
  K.slits(nE, 'W', 3, 2);
  K.slits(nE, 'N', 3, 3);

  // 西邊三層樓：頂樓白、下面紅磚，西面一長排窗＋斜瓦，南端階梯牆
  const wB: Box = [-20, -4, 2.4, 23];
  K.mass(wB, 3, 2.35);
  K.slope([-20, -15.5, 2.8, 22.4], 'W', y3, 0.24, 1.2);
  K.stepWall('a', 22.7, -20, -4, y3, PENT);
  K.stepWall('a', 2.7, -20, -4, y3, PENT);
  K.windows(wB, 'W', 0, 3, 5);
  K.windows(wB, 'N', 0, 3, 3);
  K.gallery(wB, 'S', 3, 4, { steel: true, depth: 1 });

  // 圓筒＋接到兩棟之間的紅色地磚平台（二樓高，底下架空）
  drum(K, A, footY, baseY, -11.9, -24.8, 11);
  {
    const y = K.yF(1) + 0.02;
    for (const p of [[-21.5, -2.3, -14, 0.5], [-36.5, -21.5, -16, -12.3]] as Box[]) {
      block(A('band:grey'), K.box(p), y - 0.1, y, 0.01);
      capPoly(A('brick:cap'), K.box(p, -0.03), y + 0.004);
      for (const s of ['W', 'N', 'E'] as const) K.wallBlock('wall:coral', p, s, 0, K.lenOf(p, s), -0.3, 0, y, y + 0.15, 0.006);
      for (let a = p[0] + 1; a < p[1]; a += 4.6) for (let b = p[2] + 1; b < p[3]; b += 4.6) { const q = K.xz(a, b); block(A('wall:coral'), K.box([a - 0.3, a + 0.3, b - 0.3, b + 0.3]), footY, y - 0.1, 0.01); void q; }
    }
  }
  return K.top();
}

export function buildGeneral(ctx: KitCtx): number {
  const { A, baseY, footY } = ctx;
  const F = frame([-57.9, -150.2], 6.72), K = makeKit(ctx, F), T = makeKit(ctx, turned(F)); // T：轉 90 度（a＝K 的 b、b＝−K 的 a）
  const y3 = K.yF(3), y4 = K.yF(4);

  // 北樓：下層石紋、上面紅磚、灰白環帶，屋頂上整片太陽能棚（西側方形採光口，底下綠色平頂）
  const n: Box = [0, 47.5, 0, 29];
  K.mass(n, 3, 3);
  for (const s of ['N', 'E', 'W'] as const) {
    const L = K.lenOf(n, s);
    K.wallBlock('wall:tan', n, s, 0, L, 0, 0.12, footY, K.yF(1), 0.006);
    for (let i = 1; i < 6; i++) K.wallBlock('wall:tan', n, s, 0, L, 0, 0.22, baseY + 0.12 + i * 0.09, baseY + 0.15 + i * 0.09, 0);
    for (const f of [1, 3]) K.wallBlock('band:grey', n, s, -0.2, L + 0.2, 0, 0.35, K.yF(f) - 0.05, K.yF(f) + 0.06, 0.01);
    K.slits(n, s, 3, s === 'N' ? 5 : 3);
  }
  capPoly(A('roof:green'), K.box(n, -0.03), y3 + 0.012);
  K.solarCanopy([-1.4, 49, -1.6, 27.5], y3 + 0.4, { hole: [5, 14, 7, 16], rise: 0.24, ridge: 12, post: y3 });
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) block(A('wall:white'), K.box([6 + i * 2.6, 8.2 + i * 2.6, 8 + j * 2.6, 10.2 + j * 2.6]), y3 + 0.012, y3 + 0.14, 0.012); // 採光口裡一格格白色天窗
  { const q = K.onWall(n, 'E', 20, 0.3), p = K.xz(q[0], q[1]); K.door(p[0], baseY + 0.16, p[1], K.rotOf('E')); }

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

  // 東側架空走廊：紅磚柱、二樓粉紅地磚走道，外側一道斜瓦
  {
    const c: Box = [39.5, 45.5, 29, 51], y = K.yF(1.05);
    block(A('band:grey'), K.box(c), y - 0.1, y, 0.01);
    capPoly(A('brick:cap'), K.box(c, -0.03), y + 0.004);
    for (let b = 31; b < 51; b += 4) for (const a of [40, 45]) block(A('wall:coral'), K.box([a - 0.35, a + 0.35, b - 0.35, b + 0.35]), footY, a > 42 ? y + 0.42 : y - 0.1, 0.01);
    K.slope([42, 45.5, 29.5, 50.5], 'E', y + 0.42, 0.14, 0.8);
    K.wallBlock('wall:coral', c, 'W', 0, 22, -0.3, 0, y, y + 0.15, 0.006);
  }
  return Math.max(K.top(), T.top());
}
