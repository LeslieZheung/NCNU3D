// 人文學院（2026-12-22 使用者：「人文學院 按照現實空拍重劃」）。
// 依據：Google 地圖上的空拍全景（2024/12 南側、2025/1 東北側）、街景（2026/9 西側）、衛星圖。
//  - 四個角各一塊紅磚方塊：下面紅磚、頂樓白色，南北兩面是一階一階往中間疊高的牆，外側一道淺灰斜瓦，其餘是深灰平頂
//  - 每個方塊旁邊一座高一層的樓梯塔：東西兩道階梯牆夾著平頂、水塔，南北兩端各一片斜瓦；紅磚面、一組三扇的小窄窗
//  - 南、北兩條長樓：外側是白色柱列＋每層陽台，一整片淺灰斜瓦；中間深灰平頂；面中庭正中凸出一座有天窗的樓
//  - 西樓矮一層：兩面斜瓦夾一條平頂，朝大草原是一格一格的深色開口
//  - 東側只有一層半的矮屋，靠中庭那半是綠色透光棚
//  - 西南角：跟大草原同高的平台，南緣一排矮屋（屋頂低一階），南面朝停車場開窗
//  - 四周屋簷都是斜的屋瓦、中間空的中庭（2026-12-08 使用者）照舊
import { hash2 } from '../lib/rng';
import { block, capPoly, FLOOR_H, plate, rectAt, tube } from './buildingGeometry';
import { HUM_O, HUM_PASSAGE, HUM_TERRACE, HUM_U, HUM_V, humAt } from './campusExtras';
import { groundY } from './grid';
import { makeKit, type Box, type KitCtx, type Side, type Steps } from './campusKit';

export function buildHumanities(ctx: KitCtx): number {
  const { A, baseY, footY } = ctx;
  const K = makeKit(ctx, { O: HUM_O, U: HUM_U, V: HUM_V });
  const { g, xz, at, box, rotOf, yF, onWall, lenOf, wallBlock, face, mass, slope, stepWall, windows, gallery, corner, stair, door } = K;

  const FL = 5;
  // ── 四個角的紅磚方塊 ───────────────────────────────────────────────
  const NW: Box = [0, 14, 0, 17], NE: Box = [75, 86, 0, 18], SW: Box = [0, 13, 50, 69], SE: Box = [73, 86, 50, 68];
  corner(NW, 'W', 'N');
  corner(NE, 'E', 'N');
  corner(SW, 'W', 'S');
  corner(SE, 'E', 'S');

  // ── 樓梯塔：比兩旁高一層 ───────────────────────────────────────────
  const tNW: Box = [17, 28, 1, 20], tNE: Box = [64, 74, 1, 20], tSW: Box = [14, 24, 49, 67.5], tSE: Box = [62, 72, 49, 67.5];
  stair(tNW, 'N');
  stair(tNE, 'N');
  stair(tSW, 'S');
  stair(tSE, 'S');
  // 塔與方塊之間那一小段凹進去的連接（暗暗的）
  for (const bx of [[14, 17, 3, 15], [74, 75, 3, 16], [13, 14, 52, 66], [72, 73, 52, 66]] as Box[]) mass(bx, FL - 0.4, FL);
  for (const [bx, sd] of [[tSW, 'S'], [tSE, 'S'], [tNW, 'S']] as Array<[Box, Side]>) {
    const q = onWall(bx, sd, lenOf(bx, sd) / 2, 0.12), p = xz(q[0], q[1]);
    door(p[0], baseY + 0.16, p[1], rotOf(sd));
  }

  // ── 南、北長樓 ─────────────────────────────────────────────────────
  const long = (bx: Box, bay: Box, outer: 'N' | 'S') => {
    const inner = outer === 'N' ? 'S' : 'N', N = outer === 'N';
    const [a0, a1, b0, b1] = bx, y = yF(FL);
    mass(bx, FL, FL);
    gallery(bx, outer, FL, 9);
    slope(N ? [a0, a1, b0, b0 + 5] : [a0, a1, b1 - 5, b1], outer, y, 0.3, 2.1);
    // 屋頂平台上一排冷氣室外機
    for (let a = a0 + 2; a < a1 - 2; a += 2.6) {
      if (hash2(Math.round(a), N ? 1 : 2, 9) < 0.35) continue;
      const b = N ? b0 + 6.6 : b1 - 6.6;
      block(A('wall:stone'), box([a - 0.6, a + 0.6, b - 0.4, b + 0.4]), y, y + 0.13, 0.01);
    }
    // 中庭側：凸出的那一座兩旁是外走廊＋斜瓦
    for (const [s0, s1] of [[a0, bay[0]], [bay[1], a1]]) {
      const part: Box = [s0, s1, b0, b1];
      gallery(part, inner, FL, Math.max(2, Math.round((s1 - s0) / 4)));
      slope(N ? [s0, s1, b1 - 4, b1] : [s0, s1, b0, b0 + 4], inner, y, 0.26, 2);
    }
    // 凸出的樓：紅磚側面、頂樓白、兩道階梯牆、中庭端一片斜瓦、中間白色天窗
    mass(bay, FL, 4);
    const inEnd = N ? bay[3] : bay[2], back = N ? bay[2] : bay[3];
    const ST: Steps = [[1, 0.24], [1, 0.48], [1.2, 0.74], [2.2, 0.5], [1.2, 0.26]];
    for (const a of [bay[0] + 0.35, bay[1] - 0.35]) stepWall('b', a, inEnd, back, y, ST);
    slope(N ? [bay[0] + 0.7, bay[1] - 0.7, bay[3] - 4.5, bay[3]] : [bay[0] + 0.7, bay[1] - 0.7, bay[2], bay[2] + 4.5], inner, y - 0.02, 0.28);
    gallery(bay, inner, FL, 3, { depth: 0.9 });
    const ca = (bay[0] + bay[1]) / 2, cb = N ? (back + inEnd - 4.5) / 2 : (back + inEnd + 4.5) / 2;
    block(A('wall:white'), box([ca - 3.4, ca + 3.4, cb - 1.4, cb + 1.4]), y, y + 0.13, 0.015);
    for (let i = 0; i < 6; i++) capPoly(A('glass'), box([ca - 3.1 + i * 1.05, ca - 2.2 + i * 1.05, cb - 1.1, cb + 1.1]), y + 0.136);
  };
  long([28, 64, 0, 14], [39.5, 52.5, 9, 24], 'N');
  long([24, 62, 55, 68], [36, 49, 45, 61], 'S');

  // ── 西樓：矮一層，兩面斜瓦夾一條平頂 ────────────────────────────────
  {
    const bx: Box = [1.5, 18, 17, 50], y = yF(4);
    mass(bx, 4, 0);
    gallery(bx, 'W', 4, 8, { open: true, depth: 1.2, f0: 1 });
    gallery(bx, 'E', 4, 8, { depth: 1.5 });
    slope([1.5, 7, 17, 50], 'W', y, 0.32, 1.6);
    slope([12.5, 18, 17, 50], 'E', y, 0.32, 1.9);
  }

  // ── 東側矮屋＋綠色透光棚 ───────────────────────────────────────────
  {
    const low: Box = [68, 78, 20, 50], y = yF(1.5);
    mass(low, 1.5, 1.5);
    windows(low, 'E', 0, 1, 6);
    slope([72.5, 78, 20, 50], 'E', y, 0.2, 1);
    const c0 = 57, c1 = 68, N = 6, yc = yF(1.55);
    const hy = (t: number) => yc + Math.sin(t * Math.PI) * 0.3;
    for (let i = 0; i < N; i++) {
      const t0 = i / N, t1 = (i + 1) / N, a = c0 + (c1 - c0) * t0, a2 = c0 + (c1 - c0) * t1;
      plate(A('canopy:green'), [at(a, 22, hy(t0)), at(a2, 22, hy(t1)), at(a2, 48, hy(t1)), at(a, 48, hy(t0))], 0.015);
    }
    for (let b = 22; b <= 48; b += 5.2) {
      for (let i = 0; i < N; i++) tube(A('wall:white'), at(c0 + ((c1 - c0) * i) / N, b, hy(i / N) + 0.01), at(c0 + ((c1 - c0) * (i + 1)) / N, b, hy((i + 1) / N) + 0.01), 0.014, 0.014, 4);
      tube(A('wall:white'), at(c0 + 0.2, b, baseY - 0.1), at(c0 + 0.2, b, yc), 0.03, 0.03, 8);
    }
  }

  // ── 大門進來的白色地磚廣場：跟西側墊高的地面同高，北端幾階台階下到大門 ──
  {
    const [a0, a1, b0, b1] = HUM_PASSAGE;
    let y = baseY + 0.5 * FLOOR_H;
    for (let a = a0; a <= a1; a += 2) for (let b = b0; b <= b1; b += 2) {
      const p = humAt(a, b);
      y = Math.max(y, (groundY(g, p[0], p[1]) ?? -Infinity) + 0.03);
    }
    block(A('wall:greystone'), box([a0, a1, b0, b1]), footY, y, 0.01);
    capPoly(A('plaza:pink'), box([a0, a1, b0, b1], -0.02), y + 0.004);
    // 兩道淺色長帶、一格一格的分隔線
    for (const a of [a0 + 3.4, a1 - 3.4]) capPoly(A('wall:stone'), box([a - 0.6, a + 0.6, b0 + 0.3, b1 - 0.3]), y + 0.007);
    for (let b = b0 + 5; b < b1; b += 5) capPoly(A('wall:greystone'), box([a0 + 0.3, a1 - 0.3, b - 0.1, b + 0.1]), y + 0.009);
    const q = humAt(-7, 2), yG = groundY(g, q[0], q[1]) ?? baseY, N = 8;
    for (let i = 0; i < N; i++) {
      const b2 = b0 - (N - i - 1) * 0.75;
      let ys = yG + ((y - yG) * (i + 1)) / (N + 1);
      for (let a = a0 + 1; a <= a1; a += 1.5) { const p = humAt(a, b2); ys = Math.max(ys, (groundY(g, p[0], p[1]) ?? ys) + 0.012); } // 不讓草地穿出來
      block(A('wall:stone'), box([a0 + 1, a1 - 0.5, b2 - 0.75, b2]), footY, Math.min(y, ys), 0.008);
    }
  }

  // ── 西南角的平台與南緣矮屋 ─────────────────────────────────────────
  {
    // 平台跟大草原那一側的地面同高（高一層）；取範圍內最高的地面，才不會被草地蓋掉
    let yT = baseY + 0.9 * FLOOR_H;
    const [ta, tb, tc, td] = HUM_TERRACE;
    for (let a = ta; a <= tb; a += 3) for (let b = tc; b <= td; b += 3) {
      const p = humAt(a, b);
      yT = Math.max(yT, (groundY(g, p[0], p[1]) ?? -Infinity) + 0.05);
    }
    const pave = (bx: Box, y: number) => {
      block(A('wall:stone'), box(bx), footY - 0.3, y, 0.01);
      capPoly(A('roof:deck'), box(bx, -0.03), y + 0.005);
      // 鋪面分格線
      for (let a = bx[0] + 3; a < bx[1]; a += 3) capPoly(A('wall:greystone'), box([a - 0.12, a + 0.12, bx[2] + 0.4, bx[3] - 0.4]), y + 0.008);
    };
    pave([ta, tb, 71, 80], yT);
    pave([ta, -1.5, tc, 71], yT);
    // 平台南緣的白色矮牆（一段一段），東段高一點
    for (let a = ta; a < tb - 1; a += 5.5) wallBlock('wall:white', [ta, tb, tc, 80], 'S', a - ta + 0.2, Math.min(tb, a + 5.3) - ta, -0.4, 0, yT, yT + (a > tb - 12 ? 0.34 : 0.2), 0.008);
    // 南緣矮屋：屋頂低一階，南面開窗，紅褐壓頂
    const low: Box = [ta, tb, 80, 88], yL = yT - 0.16;
    pave(low, yL);
    wallBlock('wall:white', low, 'S', 0, tb - ta, -0.3, 0.05, yL - 0.02, yL + 0.09, 0.008);
    wallBlock('brick:cap', low, 'S', 0, tb - ta, -0.35, 0.1, yL + 0.09, yL + 0.12, 0.006);
    for (let s = 2; s < tb - ta - 5; s += 6.4) face('glass', low, 'S', s, s + 4.6, 0.06, yL - 0.34, yL - 0.06);
    // 東端一小片綠色棚
    plate(A('canopy:green'), [at(tb, 80, yL + 0.12), at(tb + 3.4, 80, yL - 0.04), at(tb + 3.4, 88, yL - 0.04), at(tb, 88, yL + 0.12)], 0.02);
    for (const b of [80.5, 87.5]) tube(A('wall:white'), at(tb + 3.2, b, baseY - 0.3), at(tb + 3.2, b, yL - 0.04), 0.025, 0.025, 6);
    // 平台上一座深色雕塑
    const c = at(-14, 72.5, yT);
    for (const [dx, dz, h, r] of [[0, 0, 0.3, 0.05], [0.1, 0.03, 0.2, 0.045], [-0.09, 0.05, 0.16, 0.05]]) tube(A('shadow'), [c[0] + dx, yT, c[2] + dz], [c[0] + dx * 0.4, yT + h, c[2] + dz], r, r * 0.6, 7);
    block(A('shadow'), rectAt(c[0], c[2], HUM_U, HUM_V, 0.17, 0.06), yT + 0.26, yT + 0.32, 0.02);
  }
  return K.top();
}
