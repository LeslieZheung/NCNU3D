// 管理學院（2026-12-22 使用者：按現實空拍重劃）。依據：2025/1 空拍全景（正門上空，往西北、往北各一張）、衛星圖。
//  - 一長條南棟＋西翼＋東翼，中間是大門：兩座素紅磚方塔（深灰平頂、天線）夾著門廳
//  - 屋頂：每一段都架一整片太陽能棚（淺綠邊框），棚下露出淺藍灰的斜屋簷；頂樓往內退，簷下一排白窗
//  - 下面四層：紅磚柱列、內凹陽台、冷氣室外機
//  - 西翼東邊：半圓頭的紅磚大鼓（四樓高、一根根磚肋），頂上是白色地板的露台（2026-12-08 使用者）；
//    外圈繞著一條半弧形的露天走廊（2026-12-23 使用者：「管理學院內 半弧形有露天走廊喔」）：橘紅地磚、外側一道弧形磚欄牆，
//    北端從平台沿弧線一階一階往上，繞過東邊、接到南側西翼的三樓（2014/10 環景從北露台俯拍、2023 正射影像看得到整圈）
//  - 東翼西邊：獨立一塊，北半五樓有太陽能棚，南半矮一樓、紅磚露台
//  - 東西兩端各有一座米色的樓梯
// 2026-12-22 再照 2026/10、2022/5 環景跟 NLSC 2023 正射影像核對：太陽能板蓋滿整個屋頂寬度，西翼、東翼北端各一塊橘紅地磚露台；
// 正門改成灰石材大門框＋玻璃帷幕、右塔一長條玻璃窗；西側入口的水泥大門框。門前台階、坡道、字牌在 MgmtYard.tsx。
import type { P2 } from '../lib/geo';
import { block, capPoly, quad, sweep, tube } from './buildingGeometry';
import { groundY } from './grid';
import { frame, makeKit, turned, type Box, type Kit, type KitCtx, type Side } from './campusKit';

const SKY = 'roof:sky' as const;

/** 大樓的局部座標（a 往東、b 往南）；base＝一樓地面的高度，蓋好之後才有 */
export const MGMT = { O: [-221.7, -195.4] as P2, deg: 7, base: 0 };

export function buildManagement(ctx: KitCtx): number {
  const { A, baseY, footY } = ctx;
  const F = frame(MGMT.O, MGMT.deg), K = makeKit(ctx, F), T = makeKit(ctx, turned(F));
  const y4 = K.yF(4), y5 = K.yF(5);
  MGMT.base = baseY;

  /** 一段教室：四層紅磚柱列、五樓往內退＋淺藍灰斜屋簷 */
  const wing = (bx: Box, sides: Array<[Side, number]>, plain: Side[] = [], court: Side[] = []) => {
    K.mass(bx, 5, 5);
    for (const [s, n] of sides) {
      const L = K.lenOf(bx, s);
      if (!(court.includes(s) && s === 'E')) fifth(bx, s);
      if (court.includes(s)) { if (s === 'E') { courtFace(bx, s, n, { wine: true }); fifth(bx, s, 8); } else courtFace(bx, s, n, { white: s === 'W' ? 0 : -1 }); const e: Box = s === 'S' ? [bx[0], bx[1], bx[3] - 3.4, bx[3]] : s === 'N' ? [bx[0], bx[1], bx[2], bx[2] + 3.4] : s === 'W' ? [bx[0], bx[0] + 3.4, bx[2], bx[3]] : [bx[1] - 3.4, bx[1], bx[2], bx[3]]; K.slope(e, s, y5, 0.2, 2.2, SKY, 'wall:coral'); continue; }
      K.gallery(bx, s, 4, n, { mat: 'wall:coral', depth: 1.3 });
      K.wallBlock('brick:cap', bx, s, 0, L, 1, 1.35, y4, y4 + 0.1, 0.008); // 四樓頂的磚砌花台
      // 最底下那一層貼灰色石材、一排裝鐵窗的小窗（街景）；南面二樓的陽台外掛一片片直立的水泥遮陽板
      const g0 = s === 'W' ? 1 : 0;
      K.wallBlock('wall:granite', bx, s, 0, L, 1.3, 1.5, g0 ? K.yF(1) - 0.1 : footY, K.yF(g0 + 1) - 0.06, 0.006);
      for (let k = 0; k < n; k++) for (const d of [0.3, 0.7]) { const c = (L * (k + d)) / n; K.face('trim', bx, s, c - 0.72, c + 0.72, 1.53, K.yF(g0) + 0.2, K.yF(g0) + 0.44); K.face('shadow', bx, s, c - 0.6, c + 0.6, 1.56, K.yF(g0) + 0.215, K.yF(g0) + 0.425); }
      if (s === 'S') for (let k = 0; k < n; k++) for (const d of [0.24, 0.4, 0.6, 0.76]) { const c = (L * (k + d)) / n; K.wallBlock('wall:greystone', bx, s, c - 0.13, c + 0.13, 1.15, 1.75, K.yF(1) + 0.1, K.yF(2) - 0.12, 0.004); }
      const D = 3.4, e: Box = s === 'S' ? [bx[0], bx[1], bx[3] - D, bx[3]] : s === 'N' ? [bx[0], bx[1], bx[2], bx[2] + D] : s === 'W' ? [bx[0], bx[0] + D, bx[2], bx[3]] : [bx[1] - D, bx[1], bx[2], bx[3]];
      K.slope(e, s, y5, 0.2, 2.2, SKY, 'wall:coral');
    }
    for (const s of plain) K.slits(bx, s, 5, 1);
  };
  /** 五樓：一組一組的窗——三片直窗、上下兩截，中間夾兩道凸出來的清水混凝土直片；冷氣一組塞在中間那片上面、一組掛在窗下（使用者附照片） */
  function fifth(bx: Box, s: Side, m = Math.max(1, Math.round(K.lenOf(bx, s) / 4))) {
    const L = K.lenOf(bx, s), ya = y4 + 0.2, yb = y5 - 0.08, ym = ya + (yb - ya) * 0.62;
    for (let k = 0; k < m; k++) {
      const c = (L * (k + 0.5)) / m, ac = k % 2 ? ya - 0.1 : ym + 0.02;
      for (const d of [-1.02, 0, 1.02]) { K.face('trim', bx, s, c + d - 0.42, c + d + 0.42, 0.04, ya - 0.01, yb + 0.01); K.face('glass', bx, s, c + d - 0.36, c + d + 0.36, 0.06, ya, yb); }
      K.wallBlock('wall:greystone', bx, s, c - 1.5, c + 1.5, 0, 0.3, ym - 0.012, ym + 0.012, 0);
      for (const d of [-0.52, 0.52]) K.wallBlock('wall:greystone', bx, s, c + d - 0.15, c + d + 0.15, 0, 0.55, ya - 0.05, yb + 0.04, 0);
      K.wallBlock('trim', bx, s, c - 0.36, c + 0.36, 0, 0.5, ac, ac + 0.11, 0); K.face('shadow', bx, s, c - 0.2, c + 0.2, 0.52, ac + 0.02, ac + 0.09);
    }
  }
  /**
   * 面向中庭那幾面（使用者附照片 2026/2、遊客照片）：大柱子之間每層都是開放走廊——實心矮牆、中間一塊凸出來的小墩、上面細細的不鏽鋼扶手，
   * 後面白牆、門和格子窗。西翼整面漆成暗紅色；南棟、東翼是紅磚，矮牆上壓一道淺灰橫條。white＝矮牆是灰白石材的開間（東翼最北那一間）
   */
  function courtFace(bx: Box, s: Side, n: number, o: { wine?: boolean; white?: number } = {}) {
    const L = K.lenOf(bx, s), D = 1.6, W = o.wine ? ('paint:wine' as const) : ('wall:coral' as const), CW = o.wine ? 0.62 : 0.55;
    const cs = Array.from({ length: n + 1 }, (_, k) => Math.min(L - CW, Math.max(CW, (L * k) / n)));
    K.wallBlock(W, bx, s, 0, L, 0, D + 0.06, y4 - 0.09, o.wine ? y4 + 0.2 : y4 + 0.12, 0);
    if (o.wine) { K.wallBlock(W, bx, s, 0, L, 0, 0.03, y4 + 0.12, y5, 0); K.wallBlock(W, bx, s, 0, L, 0, D - 0.1, footY, K.yF(1) - 0.02, 0); }
    else { K.face('shadow', bx, s, 0, L, 0.05, footY, K.yF(1) - 0.04); K.wallBlock('wall:granite', bx, s, 0, L, 0, D, footY, baseY + 0.02, 0); }
    for (const c of cs) {
      K.wallBlock(W, bx, s, c - CW, c + CW, 0, D + 0.14, o.wine ? footY : K.yF(1), o.wine ? y4 + 0.2 : y4 + 0.12, 0);
      if (!o.wine) K.wallBlock('wall:granite', bx, s, c - 0.6, c + 0.6, 0, D + 0.2, footY, K.yF(1), 0);
    }
    for (let f = 1; f < 4; f++) {
      const y = K.yF(f), top = y + 0.17;
      K.face('wall:white', bx, s, 0, L, 0.06, y + 0.02, y + 0.46); K.face('shadow', bx, s, 0, L, 0.05, y + 0.46, K.yF(f + 1) - 0.08);
      for (let k = 0; k < n; k++) {
        const a = cs[k] + CW, b = cs[k + 1] - CW, w = b - a, m = (a + b) / 2, stone = o.white === k, P = stone ? ('wall:marble' as const) : W;
        for (const h of [0, 1]) { // 每個開間兩間教室：一扇深色門、一排格子窗
          const u = a + (w / 2) * h, q = w / 2;
          K.face('shadow', bx, s, u + q * 0.08, u + q * 0.26, 0.08, y + 0.02, y + 0.42);
          K.face('trim', bx, s, u + q * 0.3, u + q * 0.86, 0.08, y + 0.17, y + 0.43);
          for (let i = 0; i < 3; i++) for (const [e0, e1] of [[0.19, 0.31], [0.32, 0.42]]) K.face('glass', bx, s, u + q * (0.32 + i * 0.18), u + q * (0.48 + i * 0.18), 0.1, y + e0, y + e1);
        }
        K.wallBlock(P, bx, s, a, b, D - 0.25, D, y - 0.09, top, 0); K.wallBlock('trim', bx, s, a, b, 0, D - 0.25, y - 0.05, y + 0.01, 0);
        const T = o.wine ? W : ('wall:greystone' as const);
        if (!stone) { if (!o.wine) K.wallBlock(T, bx, s, a, b, D - 0.27, D + 0.05, top - 0.035, top, 0); else K.wallBlock(T, bx, s, a, b, D - 0.27, D + 0.05, top, top + 0.012, 0); K.wallBlock(T, bx, s, m - 0.3, m + 0.3, D - 0.25, D + 0.16, y + (o.wine ? 0.05 : 0), top + 0.06, 0); }
        K.wallBlock('trim', bx, s, a, b, D - 0.16, D - 0.08, top + 0.05, top + 0.06, 0);
      }
    }
    if (o.wine) for (const u of [0.16, 0.42]) { const c = L * (1 - 0.25 * u), y = K.yF(3) - 0.02; K.wallBlock('shadow', bx, s, c - 0.22, c + 0.22, D, D + 0.25, y, y + 0.05, 0); K.face('trim', bx, s, c - 0.17, c + 0.17, D + 0.27, y + 0.008, y + 0.042); } // 兩盞投光燈
  }
  const yc = y5 + 0.34;

  // 南棟西段、西翼
  const sw: Box = [2.4, 47.2, 57.6, 72], w: Box = [0.6, 14.6, 26, 57.6];
  wing(sw, [['S', 9], ['N', 6]], ['W'], ['N']);
  wing(w, [['W', 7], ['E', 4]], [], ['E']);
  K.solarCanopy([-0.6, 47.2, 56.4, 73.4], yc, { rise: 0.2, post: y5 });
  T.solarCanopy([26.4, 56.2, -16.8, 0.8], yc, { rise: 0.2, post: y5 });
  // 西側入口那一段（深灰平頂）：灰色水泥大門框，框裡內凹、橘紅磚側牆、綠玻璃；門開在二樓高（靠大學路那側地面高一層）
  {
    const g: Box = [1.6, 13.6, 17, 26], y1 = K.yF(1), L = 9;
    tower(K, g, 5.2);
    // 2026-12-23 使用者：「靠馬路那側門口是否正確」→ 照 2022/5、2026/10 環景重做：寬寬的門洞兩層樓高、深深退進去，
    // 上面一整塊清水混凝土（右半邊兩排方格開口），左邊一片伸出來的水泥大柱，右邊是凸出的石牆（館名）
    const yt = K.yF(2.72), yb = K.yF(4.08), R = 3.2;
    K.wallBlock('wall:greystone', g, 'W', 1, L + 0.05, 0, R, yt, yb, 0); K.wallBlock('trim', g, 'W', 1.3, L - 0.3, 0.1, R - 0.2, yt - 0.012, yt, 0);
    K.wallBlock('wall:greystone', g, 'W', 0.2, 1, -0.2, R + 0.5, footY, K.yF(3.75), 0); // 左邊那片大柱
    K.wallBlock('wall:coral', g, 'W', 1, 1.9, 0, 2.3, footY, yt, 0); K.wallBlock('wall:coral', g, 'W', L - 0.45, L + 0.05, 0, R - 0.1, footY, yt, 0); // 門洞兩側磚牆
    K.wallBlock('shadow', g, 'W', 1.4, 1.62, 2.3, 2.42, K.yF(1.5), K.yF(1.66), 0);
    for (const [q0, q1] of [[3.02, 3.32], [3.46, 3.76]]) for (let i = 0; i < 4; i++) { const c = 4 + i * 1.24; K.face('shadow', g, 'W', c - 0.5, c + 0.5, R + 0.02, K.yF(q0), K.yF(q1)); K.face('glass', g, 'W', c - 0.5, c - 0.02, R + 0.03, K.yF(q0) + 0.02, K.yF(q1) - 0.02); K.wallBlock('trim', g, 'W', c - 0.56, c + 0.56, R - 0.02, R + 0.1, K.yF(q0) - 0.014, K.yF(q0), 0); }
    // 退進去的玻璃帷幕（綠玻璃、深色細框）、一道磚樑、整排玻璃門
    const w0 = 1.9, w1 = L - 0.45, yl = y1 + 0.42;
    K.face('glass:act', g, 'W', w0, w1, 0.08, y1, yt);
    for (let i = 0; i <= 7; i++) { const c = w0 + ((w1 - w0) * i) / 7; K.wallBlock('shadow', g, 'W', c - 0.05, c + 0.05, 0.05, 0.2, y1, yt, 0); }
    for (let i = 1; i < 7; i++) { const y = yl + 0.09 + ((yt - yl - 0.09) * i) / 7; K.wallBlock('shadow', g, 'W', w0, w1, 0.05, 0.18, y - 0.005, y + 0.005, 0); }
    K.wallBlock('brick:cap', g, 'W', w0, w1, 0, 0.6, yl, yl + 0.09, 0);
    K.face('shadow', g, 'W', w0 + 1.6, w0 + 4.6, 0.12, y1, yl); for (const d of [1.6, 2.35, 3.1, 3.85, 4.6]) K.wallBlock('trim', g, 'W', w0 + d - 0.05, w0 + d + 0.05, 0.1, 0.24, y1, yl, 0);
    // 五樓還是一排窗
    K.wallBlock('wall:white', g, 'W', 1.4, L - 0.4, 0, 0.08, K.yF(4.25), K.yF(4.85), 0); for (let i = 0; i < 5; i++) K.face('glass', g, 'W', 1.55 + i * 1.42, 2.8 + i * 1.42, 0.11, K.yF(4.28), K.yF(4.82));
    // 右邊凸出的石牆：頂上一道壓頂、牆腳兩扇小窗
    const wx: Box = [0.6, 14.6, 26, 57.6];
    K.wallBlock('wall:granite', wx, 'W', 0, 7.6, 0, 2, footY, K.yF(2.12), 0); K.wallBlock('wall:greystone', wx, 'W', -0.1, 7.75, 0, 2.15, K.yF(2.12), K.yF(2.2), 0);
    for (let i = 1; i < 5; i++) K.wallBlock('wall:greystone', wx, 'W', i * 1.52 - 0.02, i * 1.52 + 0.02, 2, 2.02, footY, K.yF(2.12), 0);
    for (const c of [2, 5.6]) { K.face('trim', wx, 'W', c - 0.75, c + 0.75, 2.03, K.yF(1.2), K.yF(1.56)); K.face('glass:act', wx, 'W', c - 0.64, c + 0.64, 2.05, K.yF(1.22), K.yF(1.54)); }
  }
  // 同一段面向中庭：五樓一整排玻璃、上面一道清水混凝土橫樑；四樓、三樓是露出來的走廊口（使用者附照片右上角）
  {
    const g: Box = [1.6, 14.2, 19.9, 26], L = 6.1;
    K.wallBlock('wall:coral', g, 'E', 0, L, 0, 0.4, footY, y5, 0); K.wallBlock('wall:greystone', g, 'E', 0, L, 0, 0.9, y5 - 0.02, y5 + 0.14, 0);
    K.face('trim', g, 'E', 0.2, L - 0.1, 0.44, y4 + 0.2, y5 - 0.08); for (let i = 0; i < 6; i++) for (const [p, q] of [[0.23, 0.42], [0.435, 0.545]]) K.face('glass', g, 'E', 0.3 + i * 0.95, 1.17 + i * 0.95, 0.47, y4 + p, y4 + q);
    for (const f of [2, 3]) K.face('shadow', g, 'E', 0.3, 3.4, 0.44, K.yF(f) + 0.02, K.yF(f) + 0.5);
  }
  // 中庭西南角：灰色水泥的樓梯間，一高一低兩塊，北面一格一格的直開口（使用者附照片左邊）
  {
    const t: Box = [15.8, 22, 54.4, 57.6], l: Box = [15.8, 28, 53.4, 57.6], yt = K.yF(3) + 0.2, yl = K.yF(2) + 0.17;
    block(A('wall:greystone'), K.box(t), footY, yt, 0); block(A('wall:greystone'), K.box(l), footY, yl, 0);
    const slot = (bx: Box, a: number, y0: number, y1: number) => K.face('shadow', bx, 'N', a - bx[0] - 0.75, a - bx[0] + 0.75, 0.04, y0, y1);
    for (const a of [17.6, 20.2]) { slot(t, a, yl + 0.06, yt - 0.12); block(A('steel:blue'), K.box([a - 0.55, a + 0.55, 54.2, 54.42]), yl + 0.1, yl + 0.26, 0); }
    for (const a of [17.4, 20, 22.8, 25.8]) slot(l, a, baseY, yl - 0.12);
    for (const [bx, y0, y1] of [[t, yl, yt], [l, baseY, yl]] as Array<[Box, number, number]>) for (let i = 1; i < 6; i++) { const y = y0 + ((y1 - y0) * i) / 6; K.wallBlock('trim', bx, 'E', 0, bx[3] - bx[2], 0, 0.012, y - 0.003, y + 0.003, 0); }
  }
  // 西翼最北一段：五樓有太陽能棚；最北端矮一樓，橘紅地磚露台
  const nw: Box = [0.6, 14.4, -0.4, 17], no: Box = [1, 12.8, -7.7, -0.4];
  wing(nw, [['W', 4], ['E', 4]]);
  T.solarCanopy([-0.8, 17.2, -17.2, 0.8], yc, { rise: 0.2, post: y5 });
  terrace(no, ['N', 'W', 'E'], 3, 3); // 比西翼矮兩層（2014 環景：露台離北邊停車場約兩層樓）

  // 半圓頭的紅磚大鼓＋外圈的弧形露天走廊（尺寸照 2023 正射影像：內圈牆半徑 10.25、外圈欄牆 12.15，南側走道最寬）
  {
    const c: P2 = [30.8, 9.6], r = 10.25, c2: P2 = [30.8, 10.25], R = 12.15, aW = 13.6, P = (q: P2, y: number) => K.at(q[0], q[1], y);
    // 圓筒本體從 a＝19.5 起；靠西翼那一小段比較矮，牆頂像溜滑梯一樣彎下來（使用者附照片右邊、2014 環景）
    const aS = 19.5, S = (t: number) => { const u = Math.max(0, Math.min(1, t)); return u * u * (3 - 2 * u); }, yLow = K.yF(3.3), yTop = y4 + 0.2, topI = (a: number) => yLow + (yTop - yLow) * S((a - 14.8) / (aS - 14.8));
    const ring: P2[] = [K.xz(aS, c[1] - r)];
    for (let i = 0; i <= 28; i++) { const t = -Math.PI / 2 + (Math.PI * i) / 28; ring.push(K.xz(c[0] + Math.cos(t) * r, c[1] + Math.sin(t) * r)); }
    ring.push(K.xz(aS, c[1] + r));
    sweep(A('wall:coral'), ring, [[0, footY, 1, 0], [0, y4 + 0.16, 1, 0]]);
    sweep(A('brick:cap'), ring, [[0, y4 + 0.12, 0.2, -1], [0.025, y4 + 0.13, 1, 0], [0.025, y4 + 0.2, 1, 0], [-0.07, y4 + 0.2, 0, 1], [-0.07, y4 + 0.04, -1, 0]]);
    capPoly(A('flag:white'), ring, y4 + 0.05); // 白色地板的露台（使用者）
    block(A('wall:greystone'), K.box([aW, aS, c[1] - r + 0.4, c[1] + r - 0.4]), footY, yLow - 0.1, 0);
    for (const sg of [-1, 1]) for (let i = 0; i < 12; i++) { // 彎下來的那一段牆
      const a = aW + ((aS - aW) * i) / 12, b = aW + ((aS - aW) * (i + 1)) / 12, bo = c[1] + sg * r, bi = c[1] + sg * (r - 0.4), up: [number, number, number] = [0, 1, 0], o = K.xz(0, sg), z = K.xz(0, 0), l = Math.hypot(o[0] - z[0], o[1] - z[1]), nO: [number, number, number] = [(o[0] - z[0]) / l, 0, (o[1] - z[1]) / l];
      quad(A('wall:coral'), [P([a, bo], footY), P([b, bo], footY), P([b, bo], topI(b)), P([a, bo], topI(a))], nO);
      quad(A('wall:coral'), [P([a, bi], yLow - 0.12), P([b, bi], yLow - 0.12), P([b, bi], topI(b)), P([a, bi], topI(a))], [-nO[0], 0, -nO[2]]);
      quad(A('brick:cap'), [P([a, bo], topI(a)), P([b, bo], topI(b)), P([b, bi], topI(b)), P([a, bi], topI(a))], up);
    }
    // 沿著走廊的參數：t 0→1＝北端平台 → 繞過東邊 → 南側接西翼；回傳內牆、外牆上的點和朝外的方向
    const a0 = 19.5, sN = c[0] - a0, sS = c[0] - aW, arc = Math.PI * 11.2, L = sN + arc + sS;
    const at = (t: number): { i: P2; o: P2; n: P2 } => {
      const d = t * L;
      if (d < sN) return { i: [a0 + d, c[1] - r], o: [a0 + d, c2[1] - R], n: [0, -1] };
      if (d > sN + arc) { const a = c[0] - (d - sN - arc); return { i: [a, c[1] + r], o: [a, c2[1] + R], n: [0, 1] }; }
      const q = -Math.PI / 2 + ((d - sN) / arc) * Math.PI, n: P2 = [Math.cos(q), Math.sin(q)];
      return { i: [c[0] + n[0] * r, c[1] + n[1] * r], o: [c2[0] + n[0] * R, c2[1] + n[1] * R], n };
    };
    const nor = (n: P2, sg = 1): [number, number, number] => { const p = K.xz(0, 0), q = K.xz(n[0], n[1]); const l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [((q[0] - p[0]) / l) * sg, 0, ((q[1] - p[1]) / l) * sg]; };
    // 走道高度：東邊最高（使用者附照片）；北端一階一階往下到平台（一樓半），南端像溜滑梯一樣彎到西翼三樓
    const yA = K.yF(1.5), yM = K.yF(2.5), yB = K.yF(2.02), t0 = (sN - 2) / L, t1 = (sN + 17) / L, t2 = 1 - (sS + 3) / L, t3 = 1 - (sS - 8) / L, NS = 18, NE = 10;
    const slope = (t: number) => (t <= t0 ? yA : t < t1 ? yA + ((yM - yA) * (t - t0)) / (t1 - t0) : t <= t2 ? yM : t < t3 ? yM + (yB - yM) * S((t - t2) / (t3 - t2)) : yB);
    const fl = (t: number) => (t > t0 && t < t1 ? yA + ((yM - yA) * Math.ceil(((t - t0) / (t1 - t0)) * NS)) / NS : slope(t));
    const cuts = [...new Set([0, ...Array.from({ length: NS + 1 }, (_, i) => t0 + ((t1 - t0) * i) / NS), ...Array.from({ length: 15 }, (_, i) => t1 + ((t2 - t1) * i) / 14), ...Array.from({ length: NE + 1 }, (_, i) => t2 + ((t3 - t2) * i) / NE), 1])];
    const mix = (p: P2, q: P2, u: number): P2 => [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u];
    for (let e = 1; e < cuts.length; e++) {
      const ta = cuts[e - 1], tb = cuts[e], p = at(ta), q = at(tb), stair = ta >= t0 - 1e-6 && tb <= t1 + 1e-6, y = fl((ta + tb) / 2), ya = stair ? y : slope(ta), yb = stair ? y : slope(tb), ha = slope(ta) + 0.2, hb = slope(tb) + 0.2, W = 0.35, wp = Math.hypot(p.o[0] - p.i[0], p.o[1] - p.i[1]), wq = Math.hypot(q.o[0] - q.i[0], q.o[1] - q.i[1]);
      const pi = mix(p.o, p.i, W / wp), qi = mix(q.o, q.i, W / wq);
      quad(A('roof:brick'), [P(p.i, ya), P(q.i, yb), P(qi, yb), P(pi, ya)], [0, 1, 0]);
      if (e > 1 && stair && y > fl((cuts[e - 2] + ta) / 2) + 1e-4) { const y0 = fl((cuts[e - 2] + ta) / 2), n2 = nor([p.n[1], -p.n[0]]); quad(A('brick:cap'), [P(p.i, y0), P(pi, y0), P(pi, y), P(p.i, y)], n2); }
      const no = nor(mix(p.n, q.n, 0.5)), ni: [number, number, number] = [-no[0], 0, -no[2]];
      quad(A('wall:coral'), [P(p.o, footY), P(q.o, footY), P(q.o, hb), P(p.o, ha)], no); quad(A('wall:coral'), [P(pi, ya - 0.02), P(qi, yb - 0.02), P(qi, hb), P(pi, ha)], ni);
      quad(A('brick:cap'), [P(p.o, ha), P(q.o, hb), P(qi, hb), P(pi, ha)], [0, 1, 0]);
    }
    /** 貼在弧牆上的小方片：which＝內牆或外牆，t＝位置，w＝寬（公尺） */
    const patch = (k: 'shadow' | 'trim' | 'glass:act' | 'brick:cap', which: 'i' | 'o', t: number, w: number, y0: number, y1: number, o: number) => {
      const p = at(t - w / 2 / L), q = at(t + w / 2 / L), n = nor(at(t).n), f = (m: { i: P2; o: P2; n: P2 }): P2 => [m[which][0] + m.n[0] * o, m[which][1] + m.n[1] * o];
      quad(A(k), [P(f(p), y0), P(f(q), y0), P(f(q), y1), P(f(p), y1)], n);
    };
    for (let i = 0; i < 30; i++) { const m = at((i + 0.5) / 30), q: P2 = [m.i[0] + m.n[0] * 0.02, m.i[1] + m.n[1] * 0.02]; tube(A('wall:coral'), P(q, yA), P(q, topI(q[0]) - 0.04), 0.02, 0.02, 5); } // 內牆一根根直的磚肋
    for (let i = 0; i < 11; i++) { // 黑色壁燈、窄窄的直窗
      const t = 0.06 + (i * 0.9) / 10, y = fl(t), m = at(t), n = m.n, b = (o: number): P2 => [m.i[0] + n[0] * o, m.i[1] + n[1] * o];
      tube(A('shadow'), P(b(0.22), y + 0.3), P(b(0.22), y + 0.42), 0.02, 0.02, 6); tube(A('trim'), P(b(0.22), y + 0.33), P(b(0.22), y + 0.39), 0.0215, 0.0215, 6);
      if (i < 9) { patch('trim', 'i', t + 0.045, 0.85, y, y + 0.44, 0.24); patch('shadow', 'i', t + 0.045, 0.62, y, y + 0.42, 0.26); }
      if (i % 3 === 1 && at(t).i[0] > 21) { patch('trim', 'i', t + 0.02, 1.5, K.yF(3.4), K.yF(3.58), 0.24); patch('shadow', 'i', t + 0.02, 1.3, K.yF(3.42), K.yF(3.56), 0.26); }
    }
    for (let i = 0; i < 12; i++) { const t = 0.1 + (i * 0.86) / 11; for (const f of [0.35, 1.2]) if (K.yF(f + 0.55) < slope(t)) { patch('trim', 'o', t, 1.02, K.yF(f) - 0.015, K.yF(f + 0.5) + 0.015, 0.03); patch('glass:act', 'o', t, 0.8, K.yF(f), K.yF(f + 0.5), 0.05); } } // 外牆下面兩層的直窗
    for (const f of [0.95, 1.8]) for (let e = 1; e < cuts.length; e++) { const p = at(cuts[e - 1]), q = at(cuts[e]); if (K.yF(f) > slope(cuts[e - 1]) - 0.05) continue; const g = (m: { o: P2; n: P2 }): P2 => [m.o[0] + m.n[0] * 0.05, m.o[1] + m.n[1] * 0.05]; quad(A('brick:cap'), [P(g(p), K.yF(f) - 0.014), P(g(q), K.yF(f) - 0.014), P(g(q), K.yF(f) + 0.014), P(g(p), K.yF(f) + 0.014)], nor(mix(p.n, q.n, 0.5))); }
    K.face('shadow', [aW - 12, aW, 17, 26], 'E', 3.1, 5.2, 0.1, yB, yB + 0.42); // 南端：進西翼三樓的門
    // 北端平台（橘紅地磚）＋從水泥地上來的樓梯
    const dk: Box = [14.4, a0, -7.6, c[1] - r], st: Box = [a0, 23, -1.9 - 10.4, -1.9];
    block(A('wall:coral'), K.box(dk), footY, yA, 0); capPoly(A('roof:brick'), K.box(dk, -0.02), yA + 0.006);
    K.wallBlock('wall:coral', dk, 'N', 0, dk[1] - dk[0], -0.3, 0, yA, yA + 0.19, 0); K.wallBlock('wall:coral', dk, 'E', 0, dk[3] - dk[2] - 1.4, -0.3, 0, yA, yA + 0.19, 0);
    const N = 15, yg = groundY(K.g, ...K.kAt(21, -13)) ?? baseY;
    for (let i = 0; i < N; i++) { const b0 = st[2] + ((st[3] - st[2]) * i) / N; block(A('wall:greystone'), K.box([st[0], st[1], b0, st[3]]), i ? yg + ((yA - yg) * i) / N : footY, yg + ((yA - yg) * (i + 1)) / N, 0); }
    for (const a of [st[0] + 0.1, st[1] - 0.1]) for (const h of [0.1, 0.17]) tube(A('trim'), K.at(a, st[2], yg + h), K.at(a, st[3], yA + h), 0.0075, 0.0075, 5);
    for (const a of [st[0] + 0.1, st[1] - 0.1]) for (let i = 0; i <= 6; i++) { const b = st[2] + ((st[3] - st[2]) * i) / 6, y = yg + ((yA - yg) * i) / 6; tube(A('trim'), K.at(a, b, y), K.at(a, b, y + 0.17), 0.007, 0.007, 5); }
    K.raise(y4 + 0.2);
  }

  // 大門（2026/10 街景）：後面一段門廳有淺藍屋頂，前面三樓高、橘紅地磚露台；兩旁紅磚方塔，塔腳貼灰石材
  const hall: Box = [55, 66.3, 57.6, 63.5], hf: Box = [55, 66.3, 63.5, 67.5];
  K.mass(hall, 5, 5);
  K.slope([55.4, 65.9, 57.8, 63.5], 'N', y5 + 0.06, 0.2, 1.4, SKY, 'wall:beige');
  K.windows(hall, 'N', 0, 5, 5); K.windows(hall, 'S', 3, 5, 3);
  K.mass(hf, 3, 3); capPoly(A('roof:brick'), K.box(hf, -0.03), K.yF(3) + 0.012); K.wallBlock('brick:cap', hf, 'S', 0, 11.3, -0.35, 0.05, K.yF(3), K.yF(3) + 0.14, 0.006);
  const tw: Box = [47, 55.3, 59.8, 71.6], te: Box = [66, 74.4, 59.8, 71.6], y24 = K.yF(2.4);
  for (const t of [tw, te]) { tower(K, t, 5.75); K.slits(t, 'N', 5, 1); }
  K.wallBlock('wall:granite', tw, 'S', 2.6, 8.3, 0, 0.7, footY, y24, 0.01); K.wallBlock('wall:granite', tw, 'E', 7.5, 12.4, 0, 0.1, footY, y24, 0);
  K.wallBlock('wall:greystone', tw, 'S', 5.1, 7.9, 0, 0.45, y24, K.yF(5.3), 0.008); K.face('trim', tw, 'S', 5.5, 7.5, 0.48, K.yF(4.1), K.yF(4.85)); K.face('glass', tw, 'S', 5.62, 7.38, 0.52, K.yF(4.13), K.yF(4.82));
  K.windows([47, 51.6, 59.8, 71.6], 'S', 1, 5, 1);
  K.wallBlock('wall:granite', te, 'S', 0, 6.4, 0, 0.7, footY, y24, 0.01); K.wallBlock('wall:granite', te, 'W', 7.5, 12.4, 0, 0.1, footY, y24, 0);
  curtain(te, 'S', 1.5, 6, 0.3, y24, K.yF(5.45), 4, 17); curtain(te, 'W', 9.2, 10.9, 0.1, K.yF(3.2), K.yF(5.4), 2, 12);
  // 中間：灰石材大門框，二樓高的玻璃帷幕退在裡面，正中再凸出一座小門框；門框頂上是露台、不鏽鋼欄杆
  {
    const P: Box = [55.3, 66, 67.5, 73], L = 10.7, y0 = baseY + 0.1, yl = K.yF(1.72), yt = K.yF(2.12);
    block(A('wall:granite'), K.box(P), footY, y0, 0.006); // 門前平台
    for (const [s0, s1] of [[0, 1.25], [L - 1.25, L]]) K.wallBlock('wall:granite', P, 'S', s0, s1, -1.4, 0, footY, yl, 0.008);
    K.wallBlock('wall:granite', P, 'S', 0, L, -5.4, 0.12, yl, yt, 0.01); K.wallBlock('trim', P, 'S', 0, L, -5.4, 0.2, yt, yt + 0.025, 0.004);
    curtain([P[0], P[1], P[2], 69], 'S', 1.1, L - 1.1, 0, y0, yl, 8, 7);
    const d: Box = [58.4, 62.9, 69, 70.6];
    for (const [s0, s1] of [[0, 0.55], [3.95, 4.5]]) K.wallBlock('wall:greystone', d, 'S', s0, s1, -1.6, 0, y0, y0 + 0.62, 0.006);
    K.wallBlock('wall:greystone', d, 'S', 0, 4.5, -1.6, 0, y0 + 0.62, y0 + 0.72, 0.006);
    K.face('shadow', d, 'S', 0.55, 3.95, -1.1, y0, y0 + 0.62);
    for (const s of [1.4, 2.25, 3.1]) K.wallBlock('pole', d, 'S', s - 0.04, s + 0.04, -1.1, -1, y0, y0 + 0.62, 0);
    for (const [h, r] of [[0.09, 0.007], [0.16, 0.01]]) tube(A('pole'), K.at(55.5, 72.8, yt + h), K.at(65.8, 72.8, yt + h), r, r, 6);
    for (let i = 0; i <= 8; i++) { const a = 55.5 + i * 1.2875; tube(A('pole'), K.at(a, 72.8, yt), K.at(a, 72.8, yt + 0.16), 0.008, 0.008, 5); }
    // 露台後面三樓：中間往外鼓的弧形玻璃
    const bow = [[57.2, 67.5], [58.6, 68.5], [60.65, 68.9], [62.7, 68.5], [64.1, 67.5]] as P2[];
    for (let i = 0; i < 4; i++) { const p = bow[i], q = bow[i + 1], m = K.dirOf('S'); quad(A('glass'), [K.at(p[0], p[1], yt + 0.03), K.at(q[0], q[1], yt + 0.03), K.at(q[0], q[1], K.yF(2.8)), K.at(p[0], p[1], K.yF(2.8))], [m[0], 0, m[1]]); tube(A('pole'), K.at(q[0], q[1], yt), K.at(q[0], q[1], K.yF(2.8)), 0.01, 0.01, 5); }
    capPoly(A('wall:greystone'), bow.map((p) => K.xz(p[0], p[1])), K.yF(2.8) + 0.004);
  }

  // 南棟東段、東翼
  const se: Box = [74.2, 119, 57.6, 72], e: Box = [104.5, 119.4, 22.8, 57.6], ek: Box = [104.5, 119.4, 12.3, 22.8], eo: Box = [102.6, 113.2, 5.4, 12.3];
  wing(se, [['S', 9], ['N', 5]], ['E'], ['N']);
  wing(e, [['E', 8], ['W', 5]], [], ['W']);
  // 東翼北端：一塊深灰平頂，再北邊矮一樓的橘紅地磚露台
  K.mass(ek, 5, 5); K.windows(ek, 'E', 0, 5, 3); K.slits(ek, 'N', 5, 1);
  for (const s of ['N', 'E', 'W'] as const) K.wallBlock('brick:cap', ek, s, 0, K.lenOf(ek, s), -0.35, 0.04, y5, y5 + 0.12, 0.008);
  terrace(eo, ['N', 'W', 'E'], 3);
  K.solarCanopy([74.6, 120.8, 56, 73.2], yc, { rise: 0.2, post: y5 });
  T.solarCanopy([22.9, 55.8, -120.8, -103.2], yc, { rise: 0.2, post: y5 });
  // 東翼西邊那一塊：北半五樓（太陽能棚）、南半四樓（紅磚露台）
  const nb: Box = [81.5, 101.3, 11.2, 23], nt: Box = [80.1, 96.5, 23, 32.6];
  wing(nb, [['N', 5]], ['W']);
  T.solarCanopy([10, 23.4, -101.7, -80.7], yc, { rise: 0.1, post: y5 });
  K.mass(nt, 4, 4);
  capPoly(A('roof:brick'), K.box(nt, -0.03), y4 + 0.012);
  for (const s of ['S', 'W'] as const) { K.wallBlock('wall:coral', nt, s, 0, K.lenOf(nt, s), -0.35, 0.03, y4, y4 + 0.15, 0.008); K.windows(nt, s, 0, 4, s === 'S' ? 5 : 3); }
  tower(K, [101.3, 105, 11, 20.8], 5.2);

  // 東西兩端米色的樓梯：一階一階的矮牆＋梯間
  for (const [a0, a1] of [[-1.6, 2.6], [118.8, 123]]) {
    for (let i = 0; i < 4; i++) block(A('wall:beige'), K.box([a0, a1, 58.5 + i * 3.1, 61.8 + i * 3.1]), footY, K.yF(1.2 + i * 0.75), 0.012);
    block(A('wall:beige'), K.box([a0 + 0.4, a1 - 0.4, 67, 71]), footY, K.yF(4.6), 0.012);
    capPoly(A('roof:deck'), K.box([a0 + 0.7, a1 - 0.7, 67.3, 70.7]), K.yF(4.6) + 0.004);
  }
  return Math.max(K.top(), T.top());

  /** 橘紅地磚的露台：fl＝幾層樓高 */
  function terrace(b: Box, sides: Side[], n: number, fl = 4) {
    const y = K.yF(fl);
    K.mass(b, fl, fl); capPoly(A('roof:brick'), K.box(b, -0.03), y + 0.012);
    for (const s of sides) { K.wallBlock('wall:coral', b, s, 0, K.lenOf(b, s), -0.35, 0.03, y, y + 0.15, 0.008); K.windows(b, s, 0, fl, s === 'N' ? n : 2); }
  }

  /** 一整片玻璃帷幕：nx 直排、ny 橫排的細框 */
  function curtain(b: Box, s: Side, s0: number, s1: number, o: number, ya: number, yb: number, nx: number, ny: number) {
    K.wallBlock('trim', b, s, s0 - 0.15, s1 + 0.15, 0, o + 0.02, ya, yb + 0.03, 0);
    K.face('glass', b, s, s0, s1, o + 0.06, ya, yb);
    for (let i = 0; i <= nx; i++) { const c = s0 + ((s1 - s0) * i) / nx; K.wallBlock('pole', b, s, c - 0.045, c + 0.045, o + 0.05, o + 0.13, ya, yb, 0); }
    for (let i = 1; i < ny; i++) { const y = ya + ((yb - ya) * i) / ny; K.wallBlock('pole', b, s, s0, s1, o + 0.05, o + 0.12, y - 0.0045, y + 0.0045, 0); }
  }

  function tower(k: Kit, b: Box, f: number) {
    const y = k.yF(f);
    block(A('wall:coral'), k.box(b), footY, y, 0.012);
    for (const s of ['N', 'S', 'E', 'W'] as const) k.wallBlock('brick:cap', b, s, 0, k.lenOf(b, s), -0.4, 0.06, y, y + 0.08, 0.01);
    capPoly(A('roof:deck'), k.box(b, -0.03), y + 0.012);
    if (f > 5.5) { const c: P2 = [(b[0] + b[1]) / 2, (b[2] + b[3]) / 2]; tube(A('pole'), k.at(c[0], c[1], y), k.at(c[0], c[1], y + 0.42), 0.014, 0.006, 6); }
    k.raise(y + 0.08);
  }
}
