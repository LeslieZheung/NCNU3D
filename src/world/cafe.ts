// 學生餐廳主樓（L 形；2026-12-22 使用者：照人文學院的方式重劃）。弧形翼和下沉廣場（地下室那層）在 CampusDetails.tsx。
// 依據：Google 衛星圖、2026/9～10 街景與環景、2016/5 騎樓環景；兩層樓、騎樓、一樓內縮照 2026-12-08 使用者的說明。
//  - 整棟深紅磚、直角收邊；朝中庭那兩面一樓是紅磚方柱騎樓，店面玻璃退在後面，柱頂一道灰色樓板帶
//  - 二樓：紅磚矮牆＋一長條白框窗；「好食森林」入口上方紅磚三角山牆配白色斜框
//  - 屋頂：米色邊框的鐵皮棚，主翼三條、東翼一條，全部鋪滿太陽能板，中間留走道；西側一間單層的附屬棚也有
import { block, capPoly, FLOOR_H, quad, tube, type V3 } from './buildingGeometry';
import { frame, makeKit, turned, type Box, type KitCtx, type Side } from './campusKit';

export function buildCafe(ctx: KitCtx): number {
  const { A, baseY, footY } = ctx, f = frame([-379.7, 48.3], 10.2), K = makeKit(ctx, f), T = makeKit(ctx, turned(f)), F = FLOOR_H;
  const { yF } = K, y2 = yF(2);
  const M1: Box = [-8.6, 17.4, 3.6, 57.7], M2: Box = [-0.2, 17.4, 57.7, 62], E: Box = [17.4, 40, 0, 14.4], W: Box = [-13.2, -8.6, 11.2, 44.6];
  for (const [bx, y1] of [[M1, y2], [M2, y2], [E, y2], [W, yF(1)]] as Array<[Box, number]>) {
    block(A('wall:granite'), K.box(bx, 0.02), footY, baseY + 0.08, 0);
    block(A('wall:coral'), K.box(bx), footY, y1 + 0.14, 0);
    block(A('trim'), K.box(bx, 0.02), y1 + 0.14, y1 + 0.17, 0);
    capPoly(A('roof:deck'), K.box(bx, -0.02), y1 + 0.175);
  }
  /** 一長條白框窗：n 格 */
  const strip = (bx: Box, side: Side, s0: number, s1: number, y0: number, y1: number, o = 0) => {
    const n = Math.max(1, Math.round((s1 - s0) / 1.7));
    K.face('trim', bx, side, s0 - 0.15, s1 + 0.15, o + 0.05, y0 - 0.02, y1 + 0.02);
    for (let i = 0; i < n; i++) K.face('glass:act', bx, side, s0 + ((s1 - s0) * i) / n + 0.06, s0 + ((s1 - s0) * (i + 1)) / n - 0.06, o + 0.09, y0, y1);
  };
  /** 一般外牆：磚柱分格，每格每層一條長窗 */
  const wall = (bx: Box, side: Side, s0: number, s1: number, floors: number, f0 = 0) => {
    const n = Math.max(1, Math.round((s1 - s0) / 6.4)), st = (s1 - s0) / n;
    for (let k = 0; k <= n; k++) { const s = Math.min(s1 - 0.4, Math.max(s0 + 0.4, s0 + k * st)); K.wallBlock('wall:coral', bx, side, s - 0.4, s + 0.4, 0, 0.45, footY, yF(floors) + 0.1, 0); }
    for (let l = f0; l < floors; l++) for (let k = 0; k < n; k++) strip(bx, side, s0 + k * st + 1, s0 + (k + 1) * st - 1, yF(l) + 0.4 * F, yF(l) + 0.76 * F);
    if (floors > 1) K.wallBlock('wall:greystone', bx, side, s0, s1, 0, 0.3, yF(1) - 0.05, yF(1) + 0.04, 0);
  };
  wall(M1, 'W', 0, 7.4, 2); wall(M1, 'W', 41.2, 54.1, 2); wall(M1, 'W', 7.6, 41, 2, 1);
  wall(M1, 'N', 0, 26, 2); wall(M1, 'S', 0, 8.2, 2); wall(M2, 'S', 0, 17.6, 2); wall(M2, 'W', 0, 4.3, 2);
  wall(E, 'N', 0, 22.6, 2); wall(E, 'E', 0, 14.4, 2);
  wall(W, 'W', 0, 33.4, 1); wall(W, 'N', 0, 4.6, 1); wall(W, 'S', 0, 4.6, 1);

  // ---- 朝中庭的騎樓：主翼東面、東翼南面 ----
  const D = 3.4;
  for (const [bx, side, s0, s1] of [[[-8.6, 17.4, 0, 62], 'E', 14.4, 62], [E, 'S', 0, 22.6]] as Array<[Box, Side, number, number]>) {
    const n = Math.round((s1 - s0) / 5.4), st = (s1 - s0) / n;
    K.wallBlock('plaza:beige', bx, side, s0, s1, 0, D, footY, baseY + 0.078, 0);
    // 店面：一格一格的玻璃，中間夾木色門板
    K.face('shadow', bx, side, s0, s1, 0.05, baseY + 0.06, yF(1) - 0.05);
    for (let k = 0; k < n; k++) strip(bx, side, s0 + k * st + 0.5, s0 + (k + 1) * st - 0.5, baseY + (k % 3 === 1 ? 0.08 : 0.2), baseY + 0.72 * F, 0.04);
    K.wallBlock('wall:greystone', bx, side, s0, s1, 0, D + 0.15, yF(1) - 0.1, yF(1) + 0.03, 0);
    K.wallBlock('wall:coral', bx, side, s0, s1, D - 0.35, D, yF(1) + 0.03, yF(1) + 0.17, 0);
    K.wallBlock('trim', bx, side, s0, s1, D - 0.42, D + 0.05, yF(1) + 0.17, yF(1) + 0.19, 0);
    for (let k = 0; k <= n; k++) {
      const s = Math.min(s1 - 0.45, Math.max(s0 + 0.45, s0 + k * st));
      K.wallBlock('wall:coral', bx, side, s - 0.45, s + 0.45, D - 0.9, D, footY, yF(1) - 0.1, 0);
      if (k < n) strip(bx, side, s0 + k * st + 0.5, s0 + (k + 1) * st - 0.5, yF(1) + 0.34 * F, yF(1) + 0.8 * F);
    }
  }
  // 入口：四個紅磚三角、白色斜框（東翼南面正中）；旁邊一條綠白招牌（郵局 ATM、i 郵箱）
  {
    const n = K.dirOf('S'), nn: V3 = [n[0], 0, n[1]], y0 = yF(1) + 0.03, P = (s: number, y: number, o = 0) => { const p = K.onWall(E, 'S', 11.3 + s, D + 0.15 + o); return K.at(p[0], p[1], y); };
    for (let i = -2; i < 2; i++) {
      const s = i * 3.2, h = i % 2 === 0 ? 0.34 : 0.25;
      quad(A('wall:coral'), [P(s, y0), P(s + 3.2, y0), P(s + 1.6, y0 + h), P(s + 1.6, y0 + h)], nn);
      quad(A('wall:coral'), [P(s, y0), P(s + 3.2, y0), P(s + 1.6, y0 + h), P(s + 1.6, y0 + h)], [-n[0], 0, -n[1]]);
      for (const [p, q] of [[0, 1.6], [1.6, 3.2]]) tube(A('wall:white'), P(s + p, y0 + (p ? h : 0), 0.1), P(s + q, y0 + (p ? 0 : h), 0.1), 0.014, 0.014, 4);
    }
    tube(A('wall:white'), P(-6.8, y0, 0.1), P(6.8, y0, 0.1), 0.016, 0.016, 4);
    K.wallBlock('paint:teal', E, 'E', 5, 13.6, 0, 0.5, yF(1) - 0.12, yF(1) + 0.06, 0);
    K.wallBlock('wall:marble', E, 'E', 8.6, 9.4, 0, 0.55, yF(1) - 0.12, yF(1) + 0.06, 0);
  }

  // ---- 屋頂：太陽能棚 ----
  const c = y2 + 0.42 * F, opt = { mat: 'trim' as const, rise: 0.07, post: y2 + 0.1, edge: 0.45 };
  for (const [a0, a1, b0, b1] of [[-9, -0.6, 3, 58.2], [0, 8.6, 3, 62.6], [9.2, 18, 3, 62.6]]) T.solarCanopy([b0, b1, -a1, -a0], c, opt);
  K.solarCanopy([18.6, 40.8, -0.6, 14.8], c, { ...opt, rise: 0.14 });
  K.solarCanopy([21.5, 40.4, 15, 18.6], yF(1) + 0.62 * F, { ...opt, rise: 0.04, post: yF(1) + 0.03 });
  T.solarCanopy([10.8, 45, 9.2, 13.8], yF(1) + 0.4 * F, { ...opt, rise: 0.05, post: yF(1) + 0.1 });
  for (const [bx, side, s] of [[M1, 'N', 13], [E, 'E', 2.6]] as Array<[Box, Side, number]>) { const q = K.onWall(bx, side, s, 0.5), p = K.xz(q[0], q[1]); ctx.door(p[0], baseY + 0.05, p[1], K.rotOf(side)); }
  return Math.max(K.top(), T.top());
}
