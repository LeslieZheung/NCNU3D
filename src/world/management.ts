// 管理學院（2026-12-22 使用者：按現實空拍重劃）。依據：2025/1 空拍全景（正門上空，往西北、往北各一張）、衛星圖。
//  - 一長條南棟＋西翼＋東翼，中間是大門：兩座素紅磚方塔（深灰平頂、天線）夾著門廳（門面在 buildingGeometry 的 mgmtFront，使用者附照片，照舊）
//  - 屋頂：每一段都架一整片太陽能棚（淺綠邊框），棚下露出淺藍灰的斜屋簷；頂樓往內退，簷下一排白窗
//  - 下面四層：紅磚柱列、內凹陽台、冷氣室外機
//  - 西翼東邊：半圓頭的紅磚大鼓（四樓高、一根根磚肋、清水混凝土腰帶），頂上是白色地板的露台（2026-12-08 使用者）
//  - 東翼西邊：獨立一塊，北半五樓有太陽能棚，南半矮一樓、紅磚露台
//  - 東西兩端各有一座米色的樓梯
import type { P2 } from '../lib/geo';
import { block, capPoly, FLOOR_H, sweep, tube } from './buildingGeometry';
import { frame, makeKit, turned, type Box, type Kit, type KitCtx, type Side } from './campusKit';

const SKY = 'roof:sky' as const;

export function buildManagement(ctx: KitCtx): number {
  const { A, baseY, footY } = ctx;
  const F = frame([-221.7, -195.4], 7), K = makeKit(ctx, F), T = makeKit(ctx, turned(F));
  const y4 = K.yF(4), y5 = K.yF(5);

  /** 一段教室：四層紅磚柱列、五樓往內退＋淺藍灰斜屋簷 */
  const wing = (bx: Box, sides: Array<[Side, number]>, plain: Side[] = []) => {
    K.mass(bx, 5, 5);
    for (const [s, n] of sides) {
      const L = K.lenOf(bx, s);
      K.gallery(bx, s, 4, n, { mat: 'wall:coral', depth: 1.3 });
      K.wallBlock('brick:cap', bx, s, 0, L, 1, 1.35, y4, y4 + 0.1, 0.008); // 四樓頂的磚砌花台
      K.wallBlock('wall:white', bx, s, 0, L, 0, 0.1, y4 + 0.12, y5 - 0.1, 0.004); // 五樓一整排白窗
      K.windows(bx, s, 4, 5, Math.round(n * 1.6));
      const D = 3.4, e: Box = s === 'S' ? [bx[0], bx[1], bx[3] - D, bx[3]] : s === 'N' ? [bx[0], bx[1], bx[2], bx[2] + D] : s === 'W' ? [bx[0], bx[0] + D, bx[2], bx[3]] : [bx[1] - D, bx[1], bx[2], bx[3]];
      K.slope(e, s, y5, 0.2, 2.2, SKY, 'wall:coral');
    }
    for (const s of plain) K.slits(bx, s, 5, 1);
  };
  const yc = y5 + 0.34;

  // 南棟西段、西翼
  const sw: Box = [2.4, 47.2, 57.6, 72], w: Box = [0.6, 14.6, 14, 57.6];
  wing(sw, [['S', 9], ['N', 6]], ['W']);
  wing(w, [['W', 9], ['E', 8]]);
  K.solarCanopy([0.8, 47.4, 57, 71.4], yc, { rise: 0.2, post: y5 });
  T.solarCanopy([15, 56.4, -14.4, -0.6], yc, { rise: 0.2, post: y5 });
  // 西翼北端：素紅磚小塔（深灰平頂）＋最北一塊也有太陽能棚
  tower(K, [1, 14.2, 7, 14.4], 5.35);
  const nw: Box = [1.4, 12.6, -7.7, 7];
  wing(nw, [['W', 3], ['E', 3]], ['N']);
  T.solarCanopy([-8.4, 6.4, -13, -1], yc, { rise: 0.2, post: y5 });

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

  // 大門：門廳（比兩旁矮）＋兩座紅磚方塔；門廳後面一小片淺藍屋頂
  const hall: Box = [55, 66.3, 57.6, 70.6];
  K.mass(hall, 5, 5);
  capPoly(A('roof:brick'), K.box(hall, -0.03), y5 + 0.012);
  K.slope([55.4, 65.9, 57.8, 63.5], 'N', y5 + 0.06, 0.2, 1.4, SKY, 'wall:beige');
  K.windows(hall, 'N', 0, 5, 5);
  for (const t of [[47, 55.3, 59.8, 71.6], [66, 74.4, 59.8, 71.6]] as Box[]) {
    tower(K, t, 5.75);
    // 正面靠大門那一側：一道米色石材、上面一個窗
    const s0 = t[0] < 50 ? 5.2 : 0.6;
    K.wallBlock('wall:beige', t, 'S', s0, s0 + 2.6, 0, 0.5, footY, K.yF(4.2), 0.01);
    K.face('glass', t, 'S', s0 + 0.5, s0 + 2.1, 0.53, K.yF(3.1), K.yF(3.9));
    K.slits(t, 'N', 5, 1);
  }

  // 南棟東段、東翼
  const se: Box = [74.2, 119, 57.6, 72], e: Box = [104.5, 119.4, 12.3, 57.6];
  wing(se, [['S', 9], ['N', 5]], ['E']);
  wing(e, [['E', 10], ['W', 9]], ['N']);
  K.solarCanopy([74.4, 120.6, 57, 71.4], yc, { rise: 0.2, post: y5 });
  T.solarCanopy([10.5, 56.4, -120, -103.6], yc, { rise: 0.2, post: y5 });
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

  function tower(k: Kit, b: Box, f: number) {
    const y = k.yF(f);
    block(A('wall:coral'), k.box(b), footY, y, 0.012);
    for (const s of ['N', 'S', 'E', 'W'] as const) k.wallBlock('brick:cap', b, s, 0, k.lenOf(b, s), -0.4, 0.06, y, y + 0.08, 0.01);
    capPoly(A('roof:deck'), k.box(b, -0.03), y + 0.012);
    if (f > 5.5) { const c: P2 = [(b[0] + b[1]) / 2, (b[2] + b[3]) / 2]; tube(A('pole'), k.at(c[0], c[1], y), k.at(c[0], c[1], y + 0.42), 0.014, 0.006, 6); }
    k.raise(y + 0.08);
  }
}
