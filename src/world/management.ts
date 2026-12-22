// 管理學院（2026-12-22 使用者：按現實空拍重劃）。依據：2025/1 空拍全景（正門上空，往西北、往北各一張）、衛星圖。
//  - 一長條南棟＋西翼＋東翼，中間是大門：兩座素紅磚方塔（深灰平頂、天線）夾著門廳
//  - 屋頂：每一段都架一整片太陽能棚（淺綠邊框），棚下露出淺藍灰的斜屋簷；頂樓往內退，簷下一排白窗
//  - 下面四層：紅磚柱列、內凹陽台、冷氣室外機
//  - 西翼東邊：半圓頭的紅磚大鼓（四樓高、一根根磚肋、清水混凝土腰帶），頂上是白色地板的露台（2026-12-08 使用者）
//  - 東翼西邊：獨立一塊，北半五樓有太陽能棚，南半矮一樓、紅磚露台
//  - 東西兩端各有一座米色的樓梯
// 2026-12-22 再照 2026/10、2022/5 環景跟 NLSC 2023 正射影像核對：太陽能板蓋滿整個屋頂寬度，西翼、東翼北端各一塊橘紅地磚露台；
// 正門改成灰石材大門框＋玻璃帷幕、右塔一長條玻璃窗；西側入口的水泥大門框。門前台階、坡道、字牌在 MgmtYard.tsx。
import type { P2 } from '../lib/geo';
import { block, capPoly, FLOOR_H, quad, sweep, tube } from './buildingGeometry';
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
  const wing = (bx: Box, sides: Array<[Side, number]>, plain: Side[] = []) => {
    K.mass(bx, 5, 5);
    for (const [s, n] of sides) {
      const L = K.lenOf(bx, s);
      K.gallery(bx, s, 4, n, { mat: 'wall:coral', depth: 1.3 });
      K.wallBlock('brick:cap', bx, s, 0, L, 1, 1.35, y4, y4 + 0.1, 0.008); // 四樓頂的磚砌花台
      K.wallBlock('wall:white', bx, s, 0, L, 0, 0.1, y4 + 0.12, y5 - 0.1, 0.004); // 五樓一整排白窗
      K.windows(bx, s, 4, 5, Math.round(n * 1.6));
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
  const yc = y5 + 0.34;

  // 南棟西段、西翼
  const sw: Box = [2.4, 47.2, 57.6, 72], w: Box = [0.6, 14.6, 26, 57.6];
  wing(sw, [['S', 9], ['N', 6]], ['W']);
  wing(w, [['W', 7], ['E', 7]]);
  K.solarCanopy([-0.6, 47.2, 56.4, 73.4], yc, { rise: 0.2, post: y5 });
  T.solarCanopy([26.4, 56.2, -16.8, 0.8], yc, { rise: 0.2, post: y5 });
  // 西側入口那一段（深灰平頂）：灰色水泥大門框，框裡內凹、橘紅磚側牆、綠玻璃；門開在二樓高（靠大學路那側地面高一層）
  {
    const g: Box = [1.6, 13.6, 17, 26], y1 = K.yF(1), y3 = K.yF(2.35), L = 9;
    tower(K, g, 5.2);
    K.wallBlock('wall:granite', g, 'W', 0, L, 0, 1.6, y3, K.yF(5), 0.008);
    for (const [s0, s1] of [[0, 1.5], [L - 1.2, L]]) K.wallBlock('wall:granite', g, 'W', s0, s1, 0, 1.6, y1 - 0.1, y3, 0.008);
    for (const s of [1.5, L - 1.35]) K.wallBlock('brick:cap', g, 'W', s, s + 0.15, 0, 1.55, y1, y3, 0);
    K.face('glass', g, 'W', 1.6, L - 1.3, 0.06, y1 + 0.02, y3);
    for (let i = 0; i <= 6; i++) { const c = 1.65 + (i * (L - 3)) / 6; K.wallBlock('shadow', g, 'W', c - 0.05, c + 0.05, 0.05, 0.16, y1, y3, 0); }
    for (let i = 1; i < 6; i++) { const y = y1 + ((y3 - y1) * i) / 6; K.wallBlock('shadow', g, 'W', 1.6, L - 1.3, 0.05, 0.16, y - 0.004, y + 0.004, 0); }
    K.wallBlock('brick:cap', g, 'W', 1.6, L - 1.3, 0, 0.5, y1 + 0.42, y1 + 0.52, 0.004);
    K.face('shadow', g, 'W', 3.4, 6, 0.2, y1, y1 + 0.38);
    // 上面三層一格一格的小方窗
    for (const f of [2.62, 3.05, 3.55, 3.98, 4.45]) for (let i = 0; i < 6; i++) { const s = 1.1 + i * 1.22; K.face('trim', g, 'W', s - 0.05, s + 0.95, 1.63, K.yF(f), K.yF(f) + 0.17); K.face('glass', g, 'W', s + 0.05, s + 0.85, 1.66, K.yF(f) + 0.015, K.yF(f) + 0.155); }
  }
  // 西翼最北一段：五樓有太陽能棚；最北端矮一樓，橘紅地磚露台
  const nw: Box = [0.6, 14.4, -0.4, 17], no: Box = [1, 12.8, -7.7, -0.4];
  wing(nw, [['W', 4], ['E', 4]]);
  T.solarCanopy([-0.8, 17.2, -17.2, 0.8], yc, { rise: 0.2, post: y5 });
  terrace(no, ['N', 'W', 'E'], 3);

  // 半圓頭的紅磚大鼓
  {
    const c: P2 = [30.8, 12.35], r = 10.55, ring: P2[] = [K.xz(14.4, c[1] - r)];
    for (let i = 0; i <= 24; i++) { const t = -Math.PI / 2 + (Math.PI * i) / 24; ring.push(K.xz(c[0] + Math.cos(t) * r, c[1] + Math.sin(t) * r)); }
    ring.push(K.xz(14.4, c[1] + r));
    sweep(A('wall:marble'), ring, [[0.03, footY, 1, 0], [0.03, baseY + 0.42, 1, 0], [0, baseY + 0.44, 0.3, 1]]);
    sweep(A('wall:coral'), ring, [[0, baseY + 0.4, 1, 0], [0, y4 + 0.16, 1, 0]]);
    for (const f of [2.1, 3.1]) sweep(A('brick:cap'), ring, [[0, K.yF(f) - 0.02, 0.2, -1], [0.02, K.yF(f) - 0.015, 1, 0], [0.02, K.yF(f) + 0.015, 1, 0], [0, K.yF(f) + 0.02, 0.2, 1]]);
    sweep(A('brick:cap'), ring, [[0, y4 + 0.12, 0.2, -1], [0.025, y4 + 0.13, 1, 0], [0.025, y4 + 0.2, 1, 0], [-0.07, y4 + 0.2, 0, 1], [-0.07, y4 + 0.04, -1, 0]]);
    capPoly(A('flag:white'), ring, y4 + 0.05); // 白色地板的露台（使用者）
    for (let i = 0; i < 26; i++) { // 一根根磚肋
      const s = i / 25, L = 2 * 16.4 + Math.PI * r, d = s * L;
      const p: P2 = d < 16.4 ? [14.4 + d, c[1] - r] : d > L - 16.4 ? [14.4 + (L - d), c[1] + r] : [c[0] + Math.sin((d - 16.4) / r) * r, c[1] - Math.cos((d - 16.4) / r) * r];
      tube(A('wall:coral'), K.at(p[0], p[1], baseY + 0.42), K.at(p[0], p[1], y4 + 0.12), 0.028, 0.028, 6);
    }
    for (let i = 1; i < 6; i++) { const t = -Math.PI / 2 + (Math.PI * i) / 6, q = K.xz(c[0] + Math.cos(t) * (r + 0.1), c[1] + Math.sin(t) * (r + 0.1)), d = K.xz(c[0] + Math.cos(t) * 20, c[1] + Math.sin(t) * 20); ctx.window(q[0], baseY + 1.3 * FLOOR_H, q[1], Math.atan2(d[0] - q[0], d[1] - q[1])); }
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
  wing(se, [['S', 9], ['N', 5]], ['E']);
  wing(e, [['E', 8], ['W', 7]]);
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

  /** 矮一樓、橘紅地磚的露台 */
  function terrace(b: Box, sides: Side[], n: number) {
    K.mass(b, 4, 4); capPoly(A('roof:brick'), K.box(b, -0.03), y4 + 0.012);
    for (const s of sides) { K.wallBlock('wall:coral', b, s, 0, K.lenOf(b, s), -0.35, 0.03, y4, y4 + 0.15, 0.008); K.windows(b, s, 0, 4, s === 'N' ? n : 2); }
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
