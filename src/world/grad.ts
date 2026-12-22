// 研究生宿舍（男研、女研；2026-12-22 使用者：照人文學院的方式，按現實空拍重劃）。
// 依據：Google 衛星圖、2025/3 球場上空的空拍全景；樓層數、入口、棋盤格鋪面照 2026-12-09 使用者的街景（gradEntry 在 buildingGeometry.ts）。
//  - 兩翼排成 L 形，六層；兩翼的外端各低一層
//  - 淺灰瓦雙斜屋頂，兩端清水模山牆高出屋面一點；L 的轉角一座再高一層半的塔，自己一片雙斜屋頂
//  - 牆：米黃牆面、灰色壁柱與樓板，每間房一扇窗、小陽台黑欄杆、冷氣；一樓一圈灰色花崗石；沒有太陽能板
import { hash2 } from '../lib/rng';
import type { P2 } from '../lib/geo';
import { block, FLOOR_H, plate } from './buildingGeometry';
import { frame, makeKit, turned, type Box, type KitCtx, type Side } from './campusKit';

interface Bar { bx: Box; along: 'a' | 'b'; floors: number; /** 外端：中間一道窄縫 */ end?: boolean }
interface Hall { O: P2; deg: number; bars: Bar[]; tower: Bar }

const HALLS: Record<string, Hall> = {
  男研究生宿舍: {
    O: [-472, 508.9], deg: -4.8,
    bars: [
      { bx: [0, 35.4, 0, 17.7], along: 'a', floors: 6 }, { bx: [35.4, 44.4, 0, 17.7], along: 'a', floors: 5, end: true },
      { bx: [0, 18.1, 17.7, 40.6], along: 'b', floors: 6 }, { bx: [0, 18.1, 40.6, 50.1], along: 'b', floors: 5, end: true },
    ],
    tower: { bx: [8.6, 22.6, 8.8, 24.4], along: 'b', floors: 7.3 },
  },
  女研究生宿舍: {
    O: [-419, 447.4], deg: -4.3,
    bars: [
      { bx: [0, 39.6, 0, 17.6], along: 'a', floors: 6 }, { bx: [39.6, 49, 0, 17.6], along: 'a', floors: 5, end: true },
      { bx: [0, 18, 17.6, 34.4], along: 'b', floors: 6 }, { bx: [0, 18, 34.4, 44.5], along: 'b', floors: 5, end: true },
    ],
    tower: { bx: [9, 26.4, 5, 19.2], along: 'a', floors: 7.3 },
  },
};

export function buildGrad(name: string, ctx: KitCtx): number {
  const { A, baseY, footY } = ctx, H = HALLS[name], f = frame(H.O, H.deg), K = makeKit(ctx, f), T = makeKit(ctx, turned(f)), F = FLOOR_H;
  const { yF } = K, grey = 'wall:greystone' as const;
  const covered = (a: number, b: number, me: Bar, fl: number) => [...H.bars, H.tower].some((q) => q !== me && fl < q.floors && (q !== H.tower || fl > 5) && a > q.bx[0] && a < q.bx[1] && b > q.bx[2] && b < q.bx[3]);

  for (const bar of [...H.bars, H.tower]) {
    const { bx, along, floors, end } = bar, y1 = yF(floors), tower = bar === H.tower;
    block(A('wall:tan'), K.box(bx), tower ? yF(5.5) : footY, y1, 0);
    if (!tower) block(A('wall:granite'), K.box(bx, 0.012), footY, baseY + 0.75 * F, 0);
    block(A(grey), K.box(bx, 0.03), y1 - 0.09, y1, 0);
    // 屋頂：屋脊沿長邊，兩端清水模山牆
    const r: Box = along === 'a' ? bx : [bx[2], bx[3], -bx[1], -bx[0]], Q = along === 'a' ? K : T;
    const rise = tower ? 0.3 : 0.27;
    Q.gableRoof(r, y1, rise, 0.9, 'roof:tile', grey, []);
    for (const a of [r[0], r[1]]) { // 山牆：比屋面高一點的斜邊收頭
      const m = (r[2] + r[3]) / 2, sl = rise / ((r[3] - r[2]) / 2);
      for (const b of [r[2] - 1, r[3] + 1]) {
        const yb = y1 - sl + 0.05, yt = y1 + rise + 0.05;
        plate(A(grey), [Q.at(a - 0.35, b, yb), Q.at(a + 0.35, b, yb), Q.at(a + 0.35, m, yt), Q.at(a - 0.35, m, yt)], 0.09);
      }
    }
    if (end) { // 外端中間一道窄縫（衛星圖：兩片屋頂之間的天溝與梯間）
      const m = (r[2] + r[3]) / 2, out = Math.abs(r[0]) > Math.abs(r[1]) ? r[0] : r[1], s = out === r[1] ? 1 : -1;
      block(A('wall:white'), Q.box([Math.min(out, out - s * 6), Math.max(out, out - s * 6), m - 0.9, m + 0.9]), y1, y1 + rise + 0.09, 0);
      block(A('shadow'), Q.box([Math.min(out, out - s * 6) + 0.5, Math.max(out, out - s * 6) - 0.5, m - 0.45, m + 0.45]), y1 + rise + 0.06, y1 + rise + 0.095, 0);
    }
    for (const side of ['N', 'S', 'E', 'W'] as Side[]) {
      const L = K.lenOf(bx, side), n = Math.max(1, Math.round(L / 5.4)), st = L / n;
      for (let k = 0; k <= n; k++) { // 灰色壁柱
        const s = Math.min(L - 0.4, Math.max(0.4, k * st)), [a, b] = K.onWall(bx, side, s, 0.8), f0 = [0, 1, 2, 3, 4, 5, 6].find((q) => q < floors && !covered(a, b, bar, q));
        if (f0 === undefined || (tower && f0 < 5)) continue;
        if (k % 2 === 0 || k === n) K.wallBlock(grey, bx, side, s - 0.4, s + 0.4, 0, 0.55, f0 ? yF(f0) : footY, y1 - 0.05, 0);
      }
      for (let fl = tower ? 6 : 0; fl < Math.floor(floors); fl++) for (let k = 0; k < n; k++) {
        const s = (k + 0.5) * st, [a, b] = K.onWall(bx, side, s, 0.8);
        if (covered(a, b, bar, fl)) continue;
        const q = K.onWall(bx, side, s, 0.08), p = K.xz(q[0], q[1]);
        ctx.window(p[0], yF(fl + 0.52), p[1], K.rotOf(side));
        K.wallBlock(grey, bx, side, s - st / 2, s + st / 2, 0, fl ? 0.95 : 0.3, yF(fl) - 0.04, yF(fl) + 0.02, 0);
        if (!fl || tower) continue;
        // 小陽台：黑色欄杆、冷氣
        for (const h of [0.08, 0.14, 0.2]) K.wallBlock('shadow', bx, side, s - st / 2 + 0.45, s + st / 2 - 0.45, 0.84, 0.92, yF(fl) + h, yF(fl) + h + 0.012, 0);
        for (let i = 0; i <= 4; i++) { const c = s - st / 2 + 0.5 + ((st - 1) * i) / 4; K.wallBlock('shadow', bx, side, c - 0.04, c + 0.04, 0.84, 0.92, yF(fl) + 0.02, yF(fl) + 0.2, 0); }
        if (hash2(k * 7 + fl, Math.round(bx[0] + bx[2]) + side.charCodeAt(0), 4) < 0.6) K.wallBlock('wall:stone', bx, side, s + st / 2 - 1.3, s + st / 2 - 0.55, 0.1, 0.7, yF(fl) + 0.02, yF(fl) + 0.13, 0);
      }
    }
  }
  return Math.max(K.top(), T.top());
}
