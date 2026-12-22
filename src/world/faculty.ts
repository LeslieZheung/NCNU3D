// 學人宿舍、教師宿舍區（2026-12-22 使用者：23.948028, 120.934456，照人文學院的方式最後重繪）。
// 依據：Google 衛星圖、2026/10 街景（環狀大學路、學人會館迴車道）。位置在 facultyData.ts。
//  - 學人會館：四層白牆、每層一道灰帶，長邊每間房一個小陽台；雙坡屋頂鋪滿太陽能板（guestRoof 在 buildingGeometry.ts）
//  - 教職員公寓：五層白色小磁磚牆、米黃色陽台欄牆、深色窗；灰平頂，樓梯間凸出屋頂、磚紅色四角錐瓦頂
//  - 教師宿舍（雙併）：buildTwin，照正射影像 2023；校長／副校長宿舍：兩層白牆灰帶，前後兩排雙坡深褐瓦頂、中間一道低的平台，門口小雨庇、二樓陽台
import type { Building } from '../data/types';
import type { P2 } from '../lib/geo';
import { block, capPoly, FLOOR_H, plate, quad, tube } from './buildingGeometry';
import { frame, makeKit, turned, type Box, type KitCtx, type Side } from './campusKit';
import { FAC_APTS, FAC_HOUSES, GUEST_WINGS } from './facultyData';

/** 學人會館主樓：三段，跟著大樓斜 6.3 度；a、b 就是 guestRoof 用的 (u, v) */
export function buildGuest(ctx: KitCtx): number {
  const { A, baseY, footY } = ctx, K = makeKit(ctx, frame([0, 0], (Math.atan2(4, 36) * 180) / Math.PI)), F = FLOOR_H, { yF } = K;
  const wings: Array<[Box, Side[], Side[]]> = [
    [GUEST_WINGS[0], ['W', 'E'], ['N', 'S']], [GUEST_WINGS[1], ['N', 'S'], ['W', 'E']], [GUEST_WINGS[2], ['N', 'S'], ['W', 'E']],
  ];
  const covered = (a: number, b: number, me: Box) => wings.some(([q]) => q !== me && a > q[0] && a < q[1] && b > q[2] && b < q[3]);
  for (const [bx, long, ends] of wings) {
    block(A('wall:granite'), K.box(bx, 0.025), footY, baseY + 0.12, 0);
    block(A('wall:white'), K.box(bx), footY, yF(4) + 0.02, 0);
    for (let f = 1; f <= 4; f++) block(A('wall:greystone'), K.box(bx, 0.015), yF(f) - 0.09, yF(f) + 0.03, 0);
    for (const side of long) {
      const L = K.lenOf(bx, side), n = Math.round(L / 4.4), st = L / n;
      for (let k = 0; k < n; k++) {
        const s = (k + 0.5) * st, [a, b] = K.onWall(bx, side, s, 1.4);
        if (covered(a, b, bx)) continue;
        for (let f = 0; f < 4; f++) {
          K.face('trim', bx, side, s - 1.35, s + 1.35, 0.05, yF(f) + 0.1, yF(f) + 0.74 * F);
          K.face('glass', bx, side, s - 1.2, s - 0.05, 0.08, yF(f) + 0.12, yF(f) + 0.72 * F);
          K.face('glass', bx, side, s + 0.05, s + 1.2, 0.08, yF(f) + 0.12, yF(f) + 0.72 * F);
          if (!f) continue;
          K.wallBlock('wall:greystone', bx, side, s - st / 2 + 0.15, s + st / 2 - 0.15, 0, 1.2, yF(f) - 0.05, yF(f) + 0.02, 0);
          for (const h of [0.09, 0.15, 0.21]) K.wallBlock('band:grey', bx, side, s - st / 2 + 0.2, s + st / 2 - 0.2, 1.08, 1.16, yF(f) + h, yF(f) + h + 0.012, 0);
          for (const e of [-1, 1]) K.wallBlock('wall:white', bx, side, s + e * (st / 2) - 0.12, s + e * (st / 2) + 0.12, 0, 1.25, yF(f), yF(f) + 0.24, 0);
        }
      }
    }
    for (const side of ends) { // 端牆：整片白牆，中間走道窗
      const L = K.lenOf(bx, side), [a, b] = K.onWall(bx, side, L / 2, 1);
      if (covered(a, b, bx)) continue;
      K.panes(bx, side, 0, 4, 1, { s0: L / 2 - 1.6, s1: L / 2 + 1.6, w: 2 });
    }
  }
  const q = K.onWall(wings[2][0], 'E', 5, 0.1), p = K.xz(q[0], q[1]);
  ctx.door(p[0], baseY + 0.05, p[1], K.rotOf('E'));
  return yF(4) + 0.02;
}

/** 教職員公寓的一塊（id：fac-apt-棟-塊） */
export function buildApt(ctx: KitCtx, b: Building): number {
  const { A, baseY, footY } = ctx, [, , i, k] = String(b.id).split('-').map(Number), apt = FAC_APTS[i], F = FLOOR_H;
  const [x0, z0, x1, z1] = apt.slabs[k], K = makeKit(ctx, frame([(x0 + x1) / 2, (z0 + z1) / 2], 6)), { yF } = K, y1 = yF(5);
  const bx: Box = [(x0 - x1) / 2, (x1 - x0) / 2, (z0 - z1) / 2, (z1 - z0) / 2];
  block(A('wall:granite'), K.box(bx, 0.02), footY, baseY + 0.1, 0);
  block(A('wall:marble'), K.box(bx), footY, y1 + 0.16, 0);
  capPoly(A('band:grey'), K.box(bx, -0.03), y1 + 0.165);
  for (const s of ['N', 'S', 'E', 'W'] as Side[]) K.wallBlock('wall:greystone', bx, s, 0, K.lenOf(bx, s), -0.35, 0.05, y1 + 0.16, y1 + 0.24, 0);
  // 屋頂：一排白色通風塔、水塔
  for (let a = bx[0] + 3; a < bx[1] - 2; a += 3.4) block(A('wall:white'), K.box([a, a + 1.5, k ? 3.4 : -5, k ? 4.6 : -3.8]), y1 + 0.16, y1 + 0.3, 0);
  // 南北兩面：一戶一戶的陽台（米黃欄牆、深色落地窗），中間夾一般窗
  for (const side of ['N', 'S'] as Side[]) {
    const L = K.lenOf(bx, side), n = Math.round(L / 6.2), st = L / n;
    for (let u = 0; u < n; u++) for (let f = 0; f < 5; f++) {
      const s = (u + 0.5) * st, inner = (side === 'S') === (k === 0); // 兩塊相接的那一面
      K.face('shadow', bx, side, s - 2.4, s + 0.8, 0.05, yF(f) + 0.06, yF(f) + 0.78 * F);
      K.face('glass', bx, side, s - 2.2, s - 0.8, 0.09, yF(f) + 0.1, yF(f) + 0.7 * F);
      K.face('trim', bx, side, s + 1.25, s + 2.55, 0.05, yF(f) + 0.34 * F, yF(f) + 0.76 * F);
      K.face('glass', bx, side, s + 1.35, s + 2.45, 0.08, yF(f) + 0.36 * F, yF(f) + 0.74 * F);
      if (!f || inner) continue;
      K.wallBlock('wall:greystone', bx, side, s - 2.6, s + 1, 0, 1.3, yF(f) - 0.04, yF(f) + 0.02, 0);
      K.wallBlock('wall:beige', bx, side, s - 2.7, s + 1.1, 1.1, 1.4, yF(f) - 0.05, yF(f) + 0.13, 0);
      for (const h of [0.18, 0.23]) K.wallBlock('shadow', bx, side, s - 2.6, s + 1, 1.2, 1.28, yF(f) + h, yF(f) + h + 0.012, 0);
    }
  }
  for (const side of ['E', 'W'] as Side[]) K.panes(bx, side, 0, 5, 2, { w: 1.6 });
  if (apt.pink && k === 1) for (const s of [4, 20]) K.wallBlock('wall:salmon', bx, 'S', s - 0.5, s + 0.5, 0, 0.3, baseY + 0.1, y1 + 0.24, 0);
  // 樓梯間：高出屋頂，磚紅色四角錐瓦頂（整棟只畫一次）
  if (k === 0) for (const p of apt.stairs) {
    const S = makeKit(ctx, frame(p, 6)), c: Box = [-3.2, 3.2, -3.4, 3.4];
    block(A('wall:marble'), S.box(c), y1, y1 + 0.85 * F, 0);
    for (const s of ['N', 'S', 'E', 'W'] as Side[]) S.face('glass', c, s, S.lenOf(c, s) / 2 - 0.8, S.lenOf(c, s) / 2 + 0.8, 0.06, y1 + 0.42 * F, y1 + 0.68 * F);
    S.hip(c, y1 + 0.85 * F, 0.3, 0.7, 'roof:brick');
    K.raise(S.top());
  }
  return K.top();
}

/** 雙併教師宿舍（正射影像）：後面一整條、前面左右兩翼，中間凹進去的前庭搭紅色雨遮；一道屋脊、前後兩坡的深褐屋頂，屋脊中間凸一塊 */
function buildTwin(ctx: KitCtx, i: number): number {
  const { A, baseY, footY } = ctx, h = FAC_HOUSES[i], F = FLOOR_H, deg = (Math.atan2(h.f[1], h.f[0]) * 180) / Math.PI - 90;
  const K = makeKit(ctx, frame(h.p, deg)), { yF } = K, y2 = yF(2), RISE = 0.27, yr = y2 + RISE, RB = 0.3, tone = i % 5 === 3 ? 'roof:brick' as const : 'roof:umber' as const;
  const main: Box = [-7.6, 7.6, -7.2, RB], wings: Box[] = [[-7.6, -2.7, RB, 7], [2.7, 7.6, RB, 7]];
  for (const bx of [main, ...wings]) {
    block(A('wall:granite'), K.box(bx, 0.02), footY, baseY + 0.09, 0);
    block(A('wall:white'), K.box(bx), footY, y2, 0);
    for (const y of [yF(1), y2 - 0.04]) block(A('wall:greystone'), K.box(bx, 0.012), y - 0.035, y + 0.035, 0);
  }
  // 屋頂：後坡整片、前坡只有兩翼；紅色屋脊蓋、一道道接縫
  const slab = (a0: number, a1: number, b0: number) => {
    const s = b0 < RB ? -1 : 1, d = Math.abs(b0 - RB), yE = y2 - (RISE * 0.6) / d;
    plate(A(tone), [K.at(a0, b0 + s * 0.6, yE), K.at(a1, b0 + s * 0.6, yE), K.at(a1, RB, yr), K.at(a0, RB, yr)], 0.035);
    for (let a = a0 + 1.2; a < a1 - 0.5; a += 1.6) tube(A(tone), K.at(a, b0 + s * 0.6, yE + 0.006), K.at(a, RB, yr + 0.006), 0.008, 0.008, 3);
  };
  slab(-8.1, 8.1, -7.2); slab(-8.1, -2.3, 7); slab(2.3, 8.1, 7);
  tube(A('roof:brick'), K.at(-8.1, RB, yr + 0.005), K.at(8.1, RB, yr + 0.005), 0.022, 0.022, 6);
  const tri = (a: number, b0: number, b1: number, out: number) => { const d = K.dirOf(out > 0 ? 'E' : 'W'); quad(A('wall:white'), [K.at(a, b0, y2), K.at(a, b1, y2), K.at(a, RB, yr - 0.02), K.at(a, RB, yr - 0.02)], [d[0], 0, d[1]]); };
  for (const s of [-1, 1]) { tri(s * 7.6, -7.2, 7, s); tri(s * 2.7, RB, 7, -s); }
  block(A('wall:white'), K.box([-3.2, 3.2, -2.3, RB + 0.1]), y2, yr + 0.02, 0); block(A(tone), K.box([-3.5, 3.5, -2.6, RB + 0.5]), yr + 0.02, yr + 0.055, 0);
  // 窗、二樓陽台
  K.panes(main, 'N', 0, 2, 4, { w: 1.8 });
  for (const s of ['E', 'W'] as Side[]) K.panes(main, s, 0, 2, 2, { w: 1.5 });
  wings.forEach((w, k) => {
    K.panes(w, k ? 'E' : 'W', 0, 2, 1, { w: 1.7 }); K.panes(w, 'S', 0, 2, 1, { w: 2.4 });
    K.wallBlock('wall:greystone', w, 'S', 0.5, 4.4, 0, 1.1, yF(1) - 0.05, yF(1) + 0.02, 0); K.wallBlock('wall:white', w, 'S', 0.5, 4.4, 0.95, 1.1, yF(1) + 0.02, yF(1) + 0.16, 0);
    for (const s of [0.5, 4.25]) K.wallBlock('wall:white', w, 'S', s, s + 0.15, 0, 1.1, yF(1) + 0.02, yF(1) + 0.16, 0);
    K.wallBlock('wall:greystone', w, 'S', 0, 4.9, 1.5, 1.7, footY, baseY + 0.13, 0); // 前院矮牆
    K.wallBlock('wall:greystone', w, 'S', k ? 4.7 : 0, k ? 4.9 : 0.2, 0, 1.7, footY, baseY + 0.13, 0);
  });
  // 前庭：兩戶的門、紅色雨遮、鋪面、中間的隔牆
  block(A('wall:granite'), K.box([-2.7, 2.7, RB, 9]), footY, baseY + 0.03, 0);
  for (const s of [-1, 1]) {
    const m = 7.6 + s * 1.45;
    K.face('trim', main, 'S', m - 0.75, m + 0.75, 0.05, baseY + 0.04, baseY + 0.72 * F); K.face('wall:wood', main, 'S', m - 0.6, m + 0.6, 0.09, baseY + 0.04, baseY + 0.68 * F);
    K.face('glass', main, 'S', m - 0.8, m + 0.8, 0.05, yF(1) + 0.3 * F, yF(1) + 0.72 * F);
    tube(A('trim'), K.at(s * 1.9, 3.5, baseY), K.at(s * 1.9, 3.5, yF(0.82)), 0.012, 0.012, 6);
  }
  plate(A('roof:red'), [K.at(-2.2, RB, yF(0.95)), K.at(2.2, RB, yF(0.95)), K.at(2.2, 3.8, yF(0.83)), K.at(-2.2, 3.8, yF(0.83))], 0.025);
  block(A('wall:greystone'), K.box([-0.1, 0.1, 3.8, 8.6]), footY, baseY + 0.13, 0);
  return yr + 0.055;
}

/** 校長／副校長宿舍：輪廓第一條邊是背面，對面那邊是正面 */
export function buildHouse(ctx: KitCtx, b: Building): number {
  if (String(b.id).startsWith('fac-house-')) return buildTwin(ctx, Number(String(b.id).split('-')[2]));
  const { A, baseY, footY } = ctx, P = b.poly as P2[], F = FLOOR_H;
  // 取最長邊的方向
  let e = 0, best = 0;
  P.forEach((p, i) => { const q = P[(i + 1) % P.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l > best + 0.5) { best = l; e = i; } });
  const p0 = P[e], p1 = P[(e + 1) % P.length], deg = (Math.atan2(p1[1] - p0[1], p1[0] - p0[0]) * 180) / Math.PI;
  const c: P2 = [P.reduce((s, p) => s + p[0], 0) / P.length, P.reduce((s, p) => s + p[1], 0) / P.length];
  const f = frame(c, deg), K = makeKit(ctx, f), T = makeKit(ctx, turned(f)), { yF } = K;
  const h = Math.max(6, best / 2), tone = 'roof:brick' as const, y2 = yF(2), m = -1; // m：前後兩排左右錯開的方向
  const back: Box = [-h + (m > 0 ? 0 : 1.2), h - (m > 0 ? 1.2 : 0), -5.9, -0.9], front: Box = [-h + (m > 0 ? 1.2 : 0), h - (m > 0 ? 0 : 1.2), 0.9, 5.6], mid: Box = [-h + 1.6, h - 1.6, -0.9, 0.9];
  block(A('wall:white'), K.box(mid), footY, yF(1.7), 0);
  capPoly(A('roof:brick'), K.box(mid, -0.01), yF(1.7) + 0.005);
  for (const bx of [back, front]) {
    block(A('wall:granite'), K.box(bx, 0.02), footY, baseY + 0.09, 0);
    block(A('wall:white'), K.box(bx), footY, y2, 0);
    for (const y of [yF(1), y2 - 0.04]) block(A('wall:greystone'), K.box(bx, 0.012), y - 0.035, y + 0.035, 0);
    K.gableRoof(bx, y2, 0.2, 0.7, tone, 'wall:white', []);
    const out: Side = bx === back ? 'N' : 'S';
    K.panes(bx, out, 0, 2, 4, { w: 1.8 });
    for (const s of ['E', 'W'] as Side[]) K.panes(bx, s, 0, 2, 1, { w: 1.7 });
  }
  block(A('wall:greystone'), K.box([-0.12, 0.12, front[2], front[3] + 1.8]), footY, yF(1.45), 0); // 兩戶之間的隔牆
  // 每戶門口：門、小雨庇、二樓陽台
  for (const s of [-1, 1]) {
    const a = s * 1.8, pc: Box = [Math.min(a - 1.4, a + 1.4), Math.max(a - 1.4, a + 1.4), front[3], front[3] + 1.7];
    block(A('wall:greystone'), K.box(pc), yF(1) - 0.05, yF(1) + 0.02, 0);
    K.wallBlock('wall:white', pc, 'S', 0, 2.8, -0.2, 0, yF(1) + 0.02, yF(1) + 0.17, 0);
    for (const sd of ['E', 'W'] as Side[]) K.wallBlock('wall:white', pc, sd, 0, 1.7, -0.2, 0, yF(1) + 0.02, yF(1) + 0.17, 0);
    for (const d of [-1.25, 1.25]) tube(A('wall:white'), K.at(a + d, front[3] + 1.5, footY), K.at(a + d, front[3] + 1.5, yF(1) - 0.05), 0.018, 0.018, 6);
    block(A('wall:granite'), K.box([a - 1.2, a + 1.2, front[3], front[3] + 3.4]), footY, baseY + 0.05, 0);
    const len = K.lenOf(front, 'S'), s0 = a - front[0], sm = Math.abs(K.onWall(front, 'S', s0, 0)[0] - a) < 0.1 ? s0 : len - s0;
    K.face('trim', front, 'S', sm - 0.75, sm + 0.75, 0.1, baseY + 0.05, baseY + 0.72 * F);
    K.face('wall:wood', front, 'S', sm - 0.6, sm + 0.6, 0.14, baseY + 0.05, baseY + 0.68 * F);
    if (s === m) { T.slope([front[3] + 1.7, front[3] + 3.2, -a - 1.6, -a + 1.6], 'E', yF(0.86), 0.06, 0.2, 'roof:red', 'wall:white'); }
  }
  return Math.max(K.top(), T.top());
}
