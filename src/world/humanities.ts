// 人文學院（2026-12-22 使用者：「人文學院 按照現實空拍重劃」）。
// 依據：Google 地圖上的空拍全景（2024/12 南側、2025/1 東北側）、街景（2026/9 西側）、衛星圖。
//  - 四個角各一塊紅磚方塊：下面紅磚、頂樓白色，南北兩面是一階一階往中間疊高的牆，外側一道淺灰斜瓦，其餘是深灰平頂
//  - 每個方塊旁邊一座高一層的樓梯塔：東西兩道階梯牆夾著平頂、水塔，南北兩端各一片斜瓦；紅磚面、一組三扇的小窄窗
//  - 南、北兩條長樓：外側是白色柱列＋每層陽台，一整片淺灰斜瓦；中間深灰平頂；面中庭正中凸出一座有天窗的樓
//  - 西樓矮一層：兩面斜瓦夾一條平頂，朝大草原是一格一格的深色開口
//  - 東側只有一層半的矮屋，靠中庭那半是綠色透光棚
//  - 西側中庭、只有一層樓的外側走廊、西南角廣場：HumCourt.tsx（2026-12-22 使用者附 2026/10 環景）
//  - 四周屋簷都是斜的屋瓦、中間空的中庭（2026-12-08 使用者）照舊
import { hash2 } from '../lib/rng';
import { block, capPoly, plate, tube } from './buildingGeometry';
import { HUM_O, HUM_U, HUM_V } from './campusExtras';
import { makeKit, type Box, type KitCtx, type Side, type Steps } from './campusKit';

export function buildHumanities(ctx: KitCtx): number {
  const { A, baseY } = ctx;
  const K = makeKit(ctx, { O: HUM_O, U: HUM_U, V: HUM_V });
  const { xz, at, box, rotOf, yF, onWall, lenOf, wallBlock, face, mass, slope, stepWall, windows, gallery, corner, stair, door } = K;

  const FL = 5;
  /** 黃色橫紋磚的那一層：灰牆腳、磚、一條條橫紋、上緣一道灰帶（f＝樓層） */
  const rib = (bx: Box, sd: Side, s0: number, s1: number, f: number, y0 = yF(f)) => {
    const y1 = yF(f + 1);
    wallBlock('wall:tan', bx, sd, s0, s1, -0.1, 0.035, y0, y1, 0);
    wallBlock('wall:greystone', bx, sd, s0, s1, -0.1, 0.12, y0 - 0.3, y0 + 0.16, 0);
    for (let y = y0 + 0.2; y < y1 - 0.08; y += 0.052) face('brick:cap', bx, sd, s0, s1, 0.042, y, y + 0.008);
    wallBlock('band:grey', bx, sd, s0 - 0.1, s1 + 0.1, 0, 0.3, y1 - 0.05, y1 + 0.05, 0);
  };
  /** 冷氣室外機：掛在窗邊 */
  const ac = (bx: Box, sd: Side, list: Array<[number, number]>) => { for (const [s, y] of list) wallBlock('wall:white', bx, sd, s - 0.45, s + 0.45, 0.05, 0.6, y, y + 0.13, 0.006); };
  // ── 四個角的紅磚方塊 ───────────────────────────────────────────────
  const NW: Box = [4.4, 14.6, 0, 17], NE: Box = [75, 86, 0, 18], SW: Box = [4.4, 13.6, 50, 69], SE: Box = [73, 86, 50, 68];
  corner(NW, 'W', 'N');
  corner(NE, 'E', 'N');
  corner(SW, 'W', 'S');
  corner(SE, 'E', 'S');
  // 角塊的底層：西面（中庭那一層）、東面都是黃色橫紋磚；中庭側掛著冷氣（2026/10、2014/4 環景）
  for (const [bx, L] of [[NW, 17], [SW, 19]] as Array<[Box, number]>) {
    rib(bx, 'W', 0, L, 1, yF(1) - 0.22);
    windows(bx, 'W', 1, 2, 3);
    ac(bx, 'W', [[0.6, yF(1) + 0.02], [L * 0.33, yF(1) + 0.3], [L * 0.38, yF(1) - 0.02], [L * 0.66, yF(1) + 0.3], [L * 0.7, yF(1)], [L * 0.3, yF(3) + 0.12], [L * 0.64, yF(3) + 0.12]]);
  }
  for (const [bx, L] of [[NE, 18], [SE, 18]] as Array<[Box, number]>) { rib(bx, 'E', 0, L, 0); windows(bx, 'E', 0, 1, 3); }

  // ── 樓梯塔：比兩旁高一層 ───────────────────────────────────────────
  const tNW: Box = [17, 28, 1, 20], tNE: Box = [64, 74, 1, 20], tSW: Box = [14, 24, 49, 67.5], tSE: Box = [62, 72, 49, 67.5];
  stair(tNW, 'N');
  stair(tNE, 'N');
  stair(tSW, 'S');
  stair(tSE, 'S');
  // 塔與方塊之間那一小段凹進去的連接（暗暗的）
  for (const bx of [[14.6, 17, 3, 15], [74, 75, 3, 16], [13.6, 14, 52, 66], [72, 73, 52, 66]] as Box[]) mass(bx, FL - 0.4, FL);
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
    const bx: Box = [5.4, 18, 17, 50], y = yF(4);
    mass(bx, 4, 0);
    gallery(bx, 'W', 4, 8, { open: true, depth: 1.2, f0: 1 });
    gallery(bx, 'E', 4, 8, { depth: 1.5 });
    slope([5.4, 9.6, 17, 50], 'W', y, 0.32, 1.6);
    slope([12.5, 18, 17, 50], 'E', y, 0.32, 1.9);
  }

  // ── 東側矮屋＋綠色透光棚 ───────────────────────────────────────────
  {
    // 2014/4 環景：兩層樓。下層黃色橫紋磚、上層紅磚，中間一道灰帶；一組組直條小窗，北端一條穿過去的通道
    const low: Box = [68, 78, 20, 50], y = yF(2);
    mass(low, 2, 2);
    rib(low, 'E', 0, 30, 0);
    for (const [f, n, m] of [[0, 4, 4], [1, 6, 3]] as const) for (let k = 0; k < n; k++) for (let i = 0; i < m; i++) {
      const s = (f ? 2.6 : 11) + k * (f ? 4.9 : 4.9) + (i - (m - 1) / 2) * 0.72;
      face('trim', low, 'E', s - 0.32, s + 0.32, 0.06, yF(f) + 0.2, yF(f) + 0.5);
      face('glass', low, 'E', s - 0.22, s + 0.22, 0.09, yF(f) + 0.215, yF(f) + 0.485);
    }
    face('shadow', low, 'E', 1.4, 6.6, 0.1, baseY + 0.1, yF(1) - 0.06);
    wallBlock('band:grey', low, 'E', 1, 7, 0, 0.35, yF(1) - 0.08, yF(1) - 0.02, 0);
    slope([72.5, 78, 20, 50], 'E', y, 0.16, 1.2);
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

  // 西側的中庭、外側走廊、弧形平台、西南角廣場、圓柱、雕塑、東側廣場都在 HumCourt.tsx
  return K.top();
}
