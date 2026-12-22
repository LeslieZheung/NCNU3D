// 學生宿舍（男生、女生；2026-12-22 使用者：照人文學院的方式，按現實空拍重劃）。
// 依據：Google 衛星圖、2025/3 球場上空的空拍全景；樓層數照 2026-12-09 使用者（四樓）。
//  - 牆照 OSM 輪廓、直角收邊：一樓紅磚，二樓以上白牆、每層一道紅磚色橫帶；每間房一扇窗，窗下一台冷氣和磚色花台
//  - 每一翼屋頂上架一座雙斜的太陽能棚（細鋼柱、米色邊框）；女生宿舍東翼、南翼是舊的深灰平頂，沒有太陽能板
//  - 翼和翼相接的轉角各一座紅磚樓梯塔：高出屋頂一層半，深灰瓦雙坡頂，長長的白框十字窗、上面一個圓窗
//  - 每一翼兩側中間各一段紅磚山牆，頂上一個圓窗
import { campus } from '../data/types';
import { M } from '../lib/config';
import { offsetPoly, pointInPoly, type P2 } from '../lib/geo';
import { hash2 } from '../lib/rng';
import { block, capPoly, FLOOR_H, quad, sweep, type MatKey } from './buildingGeometry';
import { frame, makeKit, type Box, type KitCtx, type Side } from './campusKit';

/** 一翼：中心（公尺）、長邊角度（度）、長、寬、有沒有太陽能棚；g＝兩側要不要做山牆 [左(N), 右(S)] */
interface Arm { c: P2; deg: number; L: number; W: number; pv: boolean; g?: [boolean, boolean] }
interface Hall { arms: Arm[]; /** 樓梯塔：中心、角度 */ towers: Array<[number, number, number]> }

const HALLS: Record<string, Hall> = {
  男生宿舍: {
    arms: [
      { c: [-472.7, 282.9], deg: -29, L: 23, W: 12.4, pv: true },
      { c: [-440.6, 289.6], deg: 58, L: 22, W: 11.6, pv: true },
      { c: [-436.4, 305.2], deg: 101, L: 11, W: 11, pv: true, g: [false, false] },
      { c: [-480.8, 317], deg: 57.5, L: 23, W: 12.6, pv: true },
      { c: [-458.5, 341.2], deg: 14.4, L: 28, W: 13.6, pv: true },
      { c: [-487, 353.7], deg: -32, L: 25, W: 13, pv: true },
      { c: [-498.5, 389.4], deg: 60, L: 24, W: 12.8, pv: true },
      { c: [-465.4, 397.3], deg: -33, L: 24, W: 12.6, pv: true },
    ],
    towers: [[-457.6, 277.3, 0], [-485, 299, 80], [-478.8, 337.2, 20], [-501.6, 367.5, 80], [-486.6, 402.2, 10]],
  },
  女生宿舍: {
    arms: [
      { c: [-413.6, 138.8], deg: -11, L: 21, W: 12.4, pv: true },
      { c: [-387, 159], deg: 80, L: 24, W: 13, pv: false },
      { c: [-434.4, 170.4], deg: 77, L: 24, W: 12.2, pv: true },
      { c: [-419.8, 198], deg: 21.5, L: 29, W: 13.6, pv: true },
      { c: [-451.4, 205.4], deg: -20.5, L: 25, W: 12.8, pv: true },
      { c: [-466, 236.6], deg: 69, L: 25, W: 11.6, pv: true },
      { c: [-434, 252.6], deg: -21, L: 20, W: 11.4, pv: false },
    ],
    towers: [[-397.6, 141, 35], [-434.6, 149.6, 60], [-438, 190.6, 10], [-469.4, 213.4, 60], [-459, 253.4, 10]],
  },
};

export function buildDorm(name: string, ctx: KitCtx): number {
  const { A, baseY, footY } = ctx, H = HALLS[name], FL = 4, F = FLOOR_H;
  const pm = campus.buildings.find((b) => b.name === name)!.poly as P2[];
  let poly = pm.map(([x, z]) => [x * M, z * M] as P2);
  // sweep／offsetPoly 要「往內為正」的方向：試一下，反了就倒過來
  const area = (q: P2[]) => Math.abs(q.reduce((s, p, i) => { const n = q[(i + 1) % q.length]; return s + p[0] * n[1] - n[0] * p[1]; }, 0));
  if (area(offsetPoly(poly, 0.05)) > area(poly)) poly = [...poly].reverse();
  const yF = (f: number) => baseY + f * F, yR = yF(FL), yC = yR + 0.62 * F;

  // ---- 牆身、每層磚色橫帶、女兒牆、平頂 ----
  const band = (k: MatKey, d: number, y0: number, y1: number) => sweep(A(k), poly, [[0, y0, 0, -1], [d, y0, 0, -1], [d, y0, 1, 0], [d, y1, 1, 0], [d, y1, 0, 1], [0, y1, 0, 1]]);
  band('trim', 0.03, footY, baseY + 0.1);
  sweep(A('wall:coral'), poly, [[0, footY, 1, 0], [0, yF(1), 1, 0]]);
  sweep(A('wall:white'), poly, [[0, yF(1), 1, 0], [0, yR + 0.12, 1, 0]]);
  for (let f = 1; f <= FL; f++) band('wall:coral', 0.02, yF(f) - 0.045, yF(f) + 0.035);
  band('trim', 0.03, yR + 0.12, yR + 0.15);
  capPoly(A('roof:deck'), poly, yR + 0.02);
  const inner = offsetPoly(poly, 0.035);
  for (let i = 0; i < poly.length; i++) { // 女兒牆的裡面和頂面
    const j = (i + 1) % poly.length, a = inner[i], b = inner[j], p = poly[i], q = poly[j], dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz) || 1;
    let n: P2 = [dz / l, -dx / l];
    if ((a[0] - p[0]) * n[0] + (a[1] - p[1]) * n[1] < 0) n = [-n[0], -n[1]];
    quad(A('wall:white'), [[a[0], yR, a[1]], [b[0], yR, b[1]], [b[0], yR + 0.15, b[1]], [a[0], yR + 0.15, a[1]]], [n[0], 0, n[1]]);
    quad(A('trim'), [[p[0], yR + 0.15, p[1]], [q[0], yR + 0.15, q[1]], [b[0], yR + 0.15, b[1]], [a[0], yR + 0.15, a[1]]], [0, 1, 0]);
  }

  // ---- 每間房一扇窗、窗下冷氣＋花台；樓梯塔和山牆的位置不開 ----
  const kits = H.arms.map((a) => makeKit(ctx, frame(a.c, a.deg))), tk = H.towers.map(([x, z, d]) => makeKit(ctx, frame([x, z], d)));
  const solid = (x: number, z: number) => H.towers.some(([tx, tz]) => Math.hypot(x - tx, z - tz) < 4.4)
    || H.arms.some((a, i) => a.g?.[0] !== false && (() => { const O = kits[i].kAt(0, 0), U = kits[i].dirOf('E'), V = kits[i].dirOf('S'), da = (x - O[0]) * U[0] + (z - O[1]) * U[1], db = (x - O[0]) * V[0] + (z - O[1]) * V[1]; return Math.abs(da) < 4 && Math.abs(Math.abs(db) - a.W / 2) < 2.6; })());
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length], dx = q[0] - p[0], dz = q[1] - p[1], L = Math.hypot(dx, dz);
    if (L < 0.24) continue;
    const u: P2 = [dx / L, dz / L];
    let n: P2 = [u[1], -u[0]];
    if (pointInPoly((p[0] + q[0]) / 2 + n[0] * 0.02, (p[1] + q[1]) / 2 + n[1] * 0.02, poly)) n = [-n[0], -n[1]];
    const m = Math.max(1, Math.round(L / 0.42)), rot = Math.atan2(n[0], n[1]);
    for (let k = 0; k < m; k++) {
      const s = (L * (k + 0.5)) / m, x = p[0] + u[0] * s, z = p[1] + u[1] * s;
      if (solid(x / M, z / M)) continue;
      const slab = (mk: MatKey, h: number, o: number, y0: number, y1: number, ds = 0) => {
        const c = (d: number, e: number): P2 => [x + u[0] * (d + ds) + n[0] * e, z + u[1] * (d + ds) + n[1] * e];
        block(A(mk), [c(-h, 0), c(h, 0), c(h, o), c(-h, o)], y0, y1, 0);
      };
      for (let f = 0; f < FL; f++) {
        ctx.window(x + n[0] * 0.006, yF(f + 0.54), z + n[1] * 0.006, rot);
        if (f === 0 || L < 0.7) continue;
        slab('wall:coral', 0.15, 0.075, yF(f) + 0.035, yF(f) + 0.07);
        if (hash2(i * 31 + k, f * 17, 9) < 0.7) slab('wall:stone', 0.055, 0.07, yF(f) + 0.07, yF(f) + 0.145, hash2(k, i + f, 3) < 0.5 ? -0.07 : 0.07);
      }
    }
  }

  // ---- 每一翼：太陽能棚或舊平頂、兩側紅磚山牆 ----
  H.arms.forEach((a, i) => {
    const K = kits[i], h: Box = [-a.L / 2, a.L / 2, -a.W / 2, a.W / 2];
    if (a.pv) K.solarCanopy([h[0], h[1], h[2] - 0.4, h[3] + 0.4], yC, { mat: 'trim', rise: 0.2, post: yR, edge: 0.7 });
    else for (let k = 0; k < 5; k++) { // 舊平頂：水塔、冷氣主機、一間小屋
      const x = h[0] + 3 + k * ((a.L - 6) / 4), w = k === 2 ? 2.2 : 0.9;
      block(A(k === 2 ? 'wall:white' : 'wall:greystone'), K.box([x - w, x + w, -w, w]), yR, yR + (k === 2 ? 0.34 : 0.2), 0);
    }
    (['N', 'S'] as const).forEach((sd, j) => {
      if (a.g?.[j] === false) return;
      const b = sd === 'N' ? h[2] : h[3], o = sd === 'N' ? -1 : 1, q = K.kAt(0, b + o * 3.4);
      if (pointInPoly(q[0], q[1], pm)) return; // 貼著別翼的那一側不做
      const G = makeKit(ctx, frame(K.kAt(0, b), a.deg + 90)), c: Box = o > 0 ? [-1.5, 1.7, -2.8, 2.8] : [-1.7, 1.5, -2.8, 2.8], out: Side = o > 0 ? 'E' : 'W'; // G：a 沿原本的 b
      block(A('wall:coral'), G.box(c), footY, yR + 0.42 * F, 0);
      G.gableRoof(c, yR + 0.42 * F, 0.19, 0.5, 'roof:shingle', 'wall:coral', [out]);
      for (let f = 0; f < FL; f++) for (const s of [-1.3, 1.3]) { const p = G.onWall(c, out, 2.8 + s, 0.06), w = G.xz(p[0], p[1]); ctx.window(w[0], yF(f + 0.54), w[1], G.rotOf(out)); }
      for (let f = 1; f <= FL; f++) block(A('trim'), G.box(c, 0.012), yF(f) - 0.015, yF(f) + 0.015, 0);
    });
  });

  // ---- 轉角的紅磚樓梯塔 ----
  H.towers.forEach((_, i) => {
    const K = tk[i], c: Box = [-3.4, 3.4, -3.2, 3.2], y1 = yR + 1.35 * F;
    block(A('wall:coral'), K.box(c), footY, y1, 0);
    for (const y of [yR + 0.12, y1 - 0.04]) block(A('trim'), K.box(c, 0.015), y - 0.015, y + 0.015, 0);
    K.gableRoof(c, y1, 0.24, 0.7, 'roof:shingle', 'wall:coral', ['E', 'W']);
    for (const s of ['N', 'S', 'E', 'W'] as Side[]) {
      const L = K.lenOf(c, s), y0 = yR + 0.3 * F, yT = yR + 1.08 * F;
      K.face('trim', c, s, L / 2 - 1.05, L / 2 + 1.05, 0.05, y0, yT);
      K.face('glass:act', c, s, L / 2 - 0.9, L / 2 - 0.08, 0.08, y0 + 0.015, yT - 0.015);
      K.face('glass:act', c, s, L / 2 + 0.08, L / 2 + 0.9, 0.08, y0 + 0.015, yT - 0.015);
      K.face('trim', c, s, L / 2 - 0.9, L / 2 + 0.9, 0.1, (y0 + yT) / 2 + 0.06, (y0 + yT) / 2 + 0.08);
      for (let f = 0; f < FL; f++) K.face('glass:act', c, s, L / 2 - 0.7, L / 2 + 0.7, 0.07, yF(f) + 0.35 * F, yF(f) + 0.75 * F);
    }
  });
  return Math.max(yC + 0.2, ...kits.map((k) => k.top()), ...tk.map((k) => k.top()));
}
