// 照空拍蓋大樓的共用零件（人文學院、教育學院、綜合教學大樓、管理學院、科技學院…都是同一套語彙）：
// 紅磚／白牆量體、淺灰斜瓦、階梯牆（紅褐壓頂）、柱列陽台、樓梯塔、角塊、架高的太陽能棚。
// 每棟用自己的局部座標（公尺）：a 沿 U、b 沿 V（U 順時針轉 90 度），原點 O；要轉 90 度蓋就再開一個轉過的 kit。
import { M } from '../lib/config';
import type { P2 } from '../lib/geo';
import { hash2 } from '../lib/rng';
import { getGrid, groundY } from './grid';
import { block, capPoly, FLOOR_H, plate, quad, rectAt, tube, type Acc, type MatKey, type V3 } from './buildingGeometry';

export interface KitCtx {
  A: (k: MatKey) => Acc;
  /** 窗：x, y, z, 朝向 */
  window: (x: number, y: number, z: number, rot: number) => void;
  door: (x: number, y: number, z: number, rot: number) => void;
  baseY: number;
  footY: number;
}
export interface Frame { O: P2; U: P2; V: P2 }
export type Side = 'N' | 'S' | 'E' | 'W';
/** 局部座標的範圍（公尺）：a 往東、b 往南 */
export type Box = [a0: number, a1: number, b0: number, b1: number];
export type Steps = Array<[number, number]>;

const OUT: Record<Side, P2> = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0] };
/** 角度（度）→ 局部座標；deg＝U 從正東往南轉幾度 */
export const frame = (O: P2, deg: number): Frame => {
  const t = (deg * Math.PI) / 180, U: P2 = [Math.cos(t), Math.sin(t)];
  return { O, U, V: [-U[1], U[0]] };
};
/** 轉 90 度：新的 a＝原本的 b、新的 b＝原本的 −a（新的 N＝原本的 E） */
export const turned = (f: Frame): Frame => ({ O: f.O, U: f.V, V: [-f.U[0], -f.U[1]] });

export function makeKit({ A, door, baseY, footY }: KitCtx, { O, U, V }: Frame) {
  const g = getGrid();
  const kAt = (a: number, b: number): P2 => [O[0] + U[0] * a + V[0] * b, O[1] + U[1] * a + V[1] * b];
  const xz = (a: number, b: number): P2 => { const p = kAt(a, b); return [p[0] * M, p[1] * M]; };
  const at = (a: number, b: number, y: number): V3 => { const p = xz(a, b); return [p[0], y, p[1]]; };
  const box = ([a0, a1, b0, b1]: Box, grow = 0): P2[] => {
    const c = xz((a0 + a1) / 2, (b0 + b1) / 2);
    return rectAt(c[0], c[1], U, V, ((a1 - a0) / 2) * M + grow, ((b1 - b0) / 2) * M + grow);
  };
  const dirOf = (s: Side): P2 => [U[0] * OUT[s][0] + V[0] * OUT[s][1], U[1] * OUT[s][0] + V[1] * OUT[s][1]];
  const rotOf = (s: Side) => { const d = dirOf(s); return Math.atan2(d[0], d[1]); };
  const yF = (f: number) => baseY + f * FLOOR_H;
  let top = baseY;

  /** 牆上的位置：s＝沿牆（公尺）、o＝往外（公尺） */
  const onWall = (bx: Box, side: Side, s: number, o: number): P2 =>
    side === 'N' ? [bx[0] + s, bx[2] - o] : side === 'S' ? [bx[0] + s, bx[3] + o] : side === 'W' ? [bx[0] - o, bx[2] + s] : [bx[1] + o, bx[2] + s];
  const lenOf = (bx: Box, side: Side) => (side === 'N' || side === 'S' ? bx[1] - bx[0] : bx[3] - bx[2]);
  const wallBlock = (k: MatKey, bx: Box, side: Side, s0: number, s1: number, o0: number, o1: number, y0: number, y1: number, r = 0.01) => {
    const [a, b] = onWall(bx, side, s0, o0), [a2, b2] = onWall(bx, side, s1, o1);
    block(A(k), box([Math.min(a, a2), Math.max(a, a2), Math.min(b, b2), Math.max(b, b2)]), y0, y1, r);
  };
  const face = (k: MatKey, bx: Box, side: Side, s0: number, s1: number, o: number, y0: number, y1: number) => {
    const d = dirOf(side), p = onWall(bx, side, s0, o), q = onWall(bx, side, s1, o);
    quad(A(k), [at(p[0], p[1], y0), at(q[0], q[1], y0), at(q[0], q[1], y1), at(p[0], p[1], y1)], [d[0], 0, d[1]]);
  };

  /** 牆身：fRed 層以下紅磚、以上白色；深灰平頂 */
  const mass = (bx: Box, floors: number, fRed: number) => {
    block(A('trim'), box(bx, 0.05), footY, baseY + 0.16, 0.02);
    const p = box(bx), y1 = yF(floors), yr = yF(Math.min(fRed, floors));
    if (fRed > 0) block(A('wall:coral'), p, footY, yr, 0.015);
    if (fRed < floors) block(A('wall:white'), box(bx, 0.006), fRed > 0 ? yr - 0.03 : footY, y1, 0.015);
    if (fRed > 0 && fRed < floors) block(A('trim'), box(bx, 0.03), yr - 0.03, yr + 0.03, 0.01);
    capPoly(A('roof:deck'), box(bx, -0.02), y1 + 0.006);
    top = Math.max(top, y1);
  };

  /** 淺灰斜瓦：屋簷在 side 那一側、往外挑，另一側是屋脊（後面一道白牆） */
  const slope = (bx: Box, side: Side, yE: number, rise: number, over = 0.9, k: MatKey = 'roof:tile', back: MatKey = 'wall:white') => {
    const L = lenOf(bx, side), D = side === 'N' || side === 'S' ? bx[3] - bx[2] : bx[1] - bx[0];
    const P = (s: number, o: number, y: number): V3 => { const q = onWall(bx, side, s, o); return at(q[0], q[1], y); };
    const yR = yE + rise, yLow = yE - (rise * over) / D;
    plate(A(k), [P(0, over, yLow), P(L, over, yLow), P(L, -D, yR), P(0, -D, yR)], 0.035);
    // 一道道瓦脊、屋簷滴水
    const n = Math.max(2, Math.round(L / 1.15));
    for (let i = 0; i <= n; i++) {
      const s = (L * i) / n;
      tube(A(k), P(s, over, yLow + 0.008), P(s, -D, yR + 0.008), 0.016, 0.016, 4);
    }
    tube(A(k), P(0, over, yLow - 0.01), P(L, over, yLow - 0.01), 0.026, 0.026, 6);
    // 屋脊後面的白牆、屋簷下填實
    const [p, q] = [onWall(bx, side, 0, -D), onWall(bx, side, L, -D + 0.5)];
    block(A(back), box([Math.min(p[0], q[0]), Math.max(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[1], q[1])]), yE - 0.05, yR + 0.03, 0.008);
    for (const s of [0, L]) {
      const e: V3 = side === 'N' || side === 'S' ? [U[0] * (s ? 1 : -1), 0, U[1] * (s ? 1 : -1)] : [V[0] * (s ? 1 : -1), 0, V[1] * (s ? 1 : -1)];
      quad(A(back), [P(s, 0, yE - 0.05), P(s, -D, yE - 0.05), P(s, -D, yR - 0.03), P(s, 0, yE - 0.03)], e);
    }
    top = Math.max(top, yR);
  };

  /** 四面斜屋頂（四坡）：屋脊沿長邊 */
  const hip = (bx: Box, y: number, rise: number, over: number, k: MatKey) => {
    const [a0, a1, b0, b1] = [bx[0] - over, bx[1] + over, bx[2] - over, bx[3] + over];
    const h = Math.min(a1 - a0, b1 - b0) / 2, ca = (a0 + a1) / 2, cb = (b0 + b1) / 2, long = a1 - a0 > b1 - b0;
    const r0: P2 = long ? [a0 + h, cb] : [ca, b0 + h], r1: P2 = long ? [a1 - h, cb] : [ca, b1 - h], yT = y + rise;
    const c: P2[] = [[a0, b0], [a1, b0], [a1, b1], [a0, b1]];
    const R = long ? [[r0, r1], [r1, r1], [r1, r0], [r0, r0]] : [[r0, r0], [r0, r1], [r1, r1], [r1, r0]];
    for (let i = 0; i < 4; i++) {
      const p = c[i], q = c[(i + 1) % 4], [u, v] = R[i];
      const n = dirOf((['N', 'E', 'S', 'W'] as const)[i]), sl = rise / (h * M);
      quad(A(k), [at(p[0], p[1], y), at(q[0], q[1], y), at(v[0], v[1], yT), at(u[0], u[1], yT)], [n[0] * sl, 1, n[1] * sl]);
      tube(A(k), at(p[0], p[1], y), at(q[0], q[1], y), 0.024, 0.024, 6);
      tube(A(k), at(p[0], p[1], y), at(u[0], u[1], yT), 0.022, 0.022, 6);
      const L = Math.hypot(q[0] - p[0], q[1] - p[1]), m = Math.max(2, Math.round(L / 1.2)); // 一道道瓦脊
      for (let t = 1; t < m; t++) {
        const s = (L * t) / m, up = Math.min(1, Math.min(s, L - s) / h), e: P2 = [p[0] + ((q[0] - p[0]) * t) / m, p[1] + ((q[1] - p[1]) * t) / m];
        const inn = (['N', 'E', 'S', 'W'] as const)[i], d = OUT[inn];
        tube(A(k), at(e[0], e[1], y + 0.004), at(e[0] - d[0] * h * up, e[1] - d[1] * h * up, y + rise * up + 0.004), 0.013, 0.013, 4);
      }
    }
    if (r0 !== r1) tube(A(k), at(r0[0], r0[1], yT), at(r1[0], r1[1], yT), 0.03, 0.03, 6);
    quad(A(k), [at(a0, b0, y - 0.01), at(a0, b1, y - 0.01), at(a1, b1, y - 0.01), at(a1, b0, y - 0.01)], [0, -1, 0]);
    top = Math.max(top, yT);
  };

  /** 階梯牆：沿一道牆線，steps＝每一階 [長度比例, 高度（樓層）]，紅褐色壓頂 */
  const stepWall = (dir: 'a' | 'b', fixed: number, from: number, to: number, y: number, steps: Array<[number, number]>, down = 0.3) => {
    const sum = steps.reduce((s, q) => s + q[0], 0);
    let t = from;
    for (const [w, h] of steps) {
      const t1 = t + ((to - from) * w) / sum, y1 = y + h * FLOOR_H;
      const lo = Math.min(t, t1), hi = Math.max(t, t1);
      const bx: Box = dir === 'a' ? [lo, hi, fixed - 0.35, fixed + 0.35] : [fixed - 0.35, fixed + 0.35, lo, hi];
      block(A('wall:white'), box(bx, 0.002), y - down, y1, 0.006);
      block(A('brick:cap'), box(bx, 0.024), y1, y1 + 0.05, 0.012);
      top = Math.max(top, y1 + 0.05);
      t = t1;
    }
  };

  /** 紅磚面上一組三扇的小窄窗（空拍：樓梯塔外側） */
  const slits = (bx: Box, side: Side, floors: number, groups: number) => {
    const L = lenOf(bx, side);
    for (let f = 0; f < floors; f++) for (let k = 0; k < groups; k++) for (let i = -1; i <= 1; i++) {
      const s = (L * (k + 0.5)) / groups + i * 0.75;
      face('trim', bx, side, s - 0.33, s + 0.33, 0.05, yF(f) + 0.27 * FLOOR_H, yF(f) + 0.73 * FLOOR_H);
      face('glass', bx, side, s - 0.24, s + 0.24, 0.08, yF(f) + 0.31 * FLOOR_H, yF(f) + 0.69 * FLOOR_H);
    }
  };
  /** 一般窗 */
  /** 白框對開窗（平面、很省）：每層 n 扇，寬 w 公尺；vent＝窗上兩個小方孔 */
  const panes = (bx: Box, side: Side, f0: number, f1: number, n: number, opt: { w?: number; s0?: number; s1?: number; vent?: boolean; glass?: MatKey; lo?: number; hi?: number } = {}) => {
    const s0 = opt.s0 ?? 0, L = (opt.s1 ?? lenOf(bx, side)) - s0, w = Math.min(opt.w ?? 2.6, (L / n) * 0.86) / 2, lo = opt.lo ?? 0.3, hi = opt.hi ?? 0.74, gl = opt.glass ?? 'glass';
    for (let f = f0; f < f1; f++) for (let k = 0; k < n; k++) {
      const s = s0 + (L * (k + 0.5)) / n, y0 = yF(f) + lo * FLOOR_H, y1 = yF(f) + hi * FLOOR_H;
      wallBlock('trim', bx, side, s - w - 0.16, s + w + 0.16, 0, 0.22, y0 - 0.03, y0, 0);
      face('trim', bx, side, s - w - 0.12, s + w + 0.12, 0.05, y0, y1 + 0.02);
      for (const d of [-1, 1]) face(gl, bx, side, s + (d < 0 ? -w : 0.05), s + (d < 0 ? -0.05 : w), 0.08, y0 + 0.012, y1);
      if (opt.vent) for (const d of [-0.55, 0.55]) face('shadow', bx, side, s + d * w - 0.2, s + d * w + 0.2, 0.05, y1 + 0.06, y1 + 0.1);
    }
  };
  /** 一般白框窗：每層 n 扇 */
  const windows = (bx: Box, side: Side, f0: number, f1: number, n: number) => panes(bx, side, f0, f1, n, { w: 2.4, lo: 0.26, hi: 0.78 });
  /** 白色柱列＋每層陽台：柱子從地面到屋簷，每層一道樓板、矮欄牆，後面是窗；有些陽台掛冷氣室外機 */
  const gallery = (bx: Box, side: Side, floors: number, n: number, opt: { depth?: number; open?: boolean; f0?: number; steel?: boolean; mat?: MatKey } = {}) => {
    const L = lenOf(bx, side), D = opt.depth ?? 1.5, f0 = opt.f0 ?? 0, W = opt.mat ?? 'wall:white';
    for (let k = 0; k <= n; k++) {
      const s = Math.min(L - 0.3, Math.max(0.3, (L * k) / n));
      wallBlock(W, bx, side, s - 0.3, s + 0.3, 0, D + 0.12, footY, yF(floors), 0.012);
      if (opt.steel) {
        // 921 地震後的補強：一、二樓的柱子整根包藍色鋼板＋一圈圈鋼箍（2026-12-08 使用者）
        const q = onWall(bx, side, s, D), gy = groundY(g, ...kAt(q[0], q[1])) ?? baseY, y1 = yF(2) - 0.12;
        wallBlock('steel:blue', bx, side, s - 0.55, s + 0.55, D - 0.7, D + 0.4, footY, y1, 0.02);
        for (let h = 0; h < 5; h++) {
          const y = Math.max(gy, footY) + 0.12 + ((y1 - 0.16 - gy) * h) / 4;
          if (y < y1) wallBlock('steel:blue', bx, side, s - 0.7, s + 0.7, D - 0.7, D + 0.55, y - 0.022, y + 0.022, 0.014);
        }
      }
    }
    for (let f = f0; f < floors; f++) {
      const y = yF(f);
      if (f > 0) {
        wallBlock(W, bx, side, 0, L, 0, D, y - 0.045, y + 0.03, 0.006);
        wallBlock(f === floors - 1 ? 'brick:cap' : W, bx, side, 0, L, D - 0.22, D, y + 0.03, y + 0.17, 0.006);
      }
      if (opt.open) face('shadow', bx, side, 0, L, 0.12, y + 0.03, yF(f + 1) - 0.05);
      else for (let k = 0; k < n; k++) {
        if (hash2(k * 7 + Math.round(bx[0]), f * 13 + Math.round(bx[2]), 5) < 0.4) {
          const s = (L * (k + 0.72)) / n;
          wallBlock('wall:stone', bx, side, s - 0.45, s + 0.45, D, D + 0.35, y + 0.04, y + 0.15, 0.008);
        }
      }
    }
    if (!opt.open) windows(bx, side, f0, floors, n);
    wallBlock(W, bx, side, 0, L, 0, D, yF(floors) - 0.07, yF(floors), 0.006);
  };

  /** 角塊：下面紅磚、頂樓白，南北兩道階梯牆，外側一道斜瓦 */
  const corner = (bx: Box, out: 'E' | 'W', outer: 'N' | 'S', FL = 5, fRed = 4) => {
    mass(bx, FL, fRed);
    const y = yF(FL), ST: Array<[number, number]> = [[1, 0.16], [1, 0.34], [1.5, 0.55], [1, 0.34], [1, 0.16]];
    stepWall('a', bx[2] + 0.35, bx[0], bx[1], y, ST);
    stepWall('a', bx[3] - 0.35, bx[0], bx[1], y, ST);
    const D = 4.2;
    slope(out === 'W' ? [bx[0], bx[0] + D, bx[2] + 0.7, bx[3] - 0.7] : [bx[1] - D, bx[1], bx[2] + 0.7, bx[3] - 0.7], out, y - 0.02, 0.26);
    // 朝外那一面有窗；南北端是整片素紅磚，只有頂樓兩個小窗
    windows(bx, out, out === 'W' ? 1 : 0, FL, 3);
    const s = lenOf(bx, outer) / 2;
    face('shadow', bx, outer, s - 0.5, s + 0.5, 0.1, y + 0.1 * FLOOR_H, y + 0.26 * FLOOR_H);
  };

  /** 樓梯塔：比兩旁高一層，東西兩道階梯牆夾平頂小屋，南北兩端斜瓦 */
  const stair = (bx: Box, outer: 'N' | 'S', FL = 5, tank = true) => {
    const inner = outer === 'N' ? 'S' : 'N';
    mass(bx, FL, FL);
    const [a0, a1, b0, b1] = bx, y = yF(FL), N = outer === 'N';
    // 塔身（頂上那一層）：靠中間
    const m0 = b0 + (b1 - b0) * (N ? 0.32 : 0.26), m1 = b0 + (b1 - b0) * (N ? 0.74 : 0.68);
    const pent: Box = [a0 + 0.7, a1 - 0.7, m0, m1];
    block(A('wall:coral'), box(pent), y - 0.02, y + 0.62 * FLOOR_H, 0.01);
    capPoly(A('roof:deck'), box(pent, -0.01), y + 0.62 * FLOOR_H + 0.004);
    for (const sd of ['N', 'S'] as const) wallBlock('brick:cap', pent, sd, 0, a1 - a0 - 1.4, -0.3, 0.1, y + 0.62 * FLOOR_H, y + 0.72 * FLOOR_H, 0.01);
    // 東西兩道階梯牆：中間最高，往兩端一階一階降
    const ST: Array<[number, number]> = [[1.1, 0.3], [1.1, 0.62], [1.2, 0.95], [1.6, 1.22], [1.2, 0.95], [1.1, 0.62], [1.1, 0.3]];
    for (const a of [a0 + 0.35, a1 - 0.35]) stepWall('b', a, b0, b1, y, ST);
    // 兩端的斜瓦
    slope([a0 + 0.7, a1 - 0.7, b0, m0 - 0.4], 'N', y - 0.02, 0.27);
    slope([a0 + 0.7, a1 - 0.7, m1 + 0.4, b1], 'S', y - 0.02, 0.27);
    if (tank) {
      // 水塔、機房
      const c: Box = [(a0 + a1) / 2 - 0.4, (a0 + a1) / 2 + 2.4, (m0 + m1) / 2 - 1.3, (m0 + m1) / 2 + 1.3];
      const yp = y + 0.62 * FLOOR_H;
      block(A('wall:greystone'), box(c), yp, yp + 0.08, 0.01);
      block(A('wall:white'), box(c, -0.02), yp + 0.08, yp + 0.34, 0.03);
      top = Math.max(top, yp + 0.34);
    }
    slits(bx, outer, FL, 2);
    windows(bx, inner, 1, FL, 2);
  };

  /**
   * 架高的太陽能棚：淺綠鋼架撐在屋頂上，板子一格一格；沿 b 方向從中間往兩邊微微斜下（ridge＝屋脊在 b 的哪裡）。
   * hole：中間挖空採光的範圍。
   */
  const solarCanopy = (bx: Box, y: number, opt: { hole?: Box; rise?: number; ridge?: number; post?: number; mat?: MatKey; edge?: number } = {}) => {
    const [a0, a1, b0, b1] = bx, rise = opt.rise ?? 0.16, br = opt.ridge ?? (b0 + b1) / 2, h = opt.hole, cm = opt.mat ?? 'canopy:light', eg = opt.edge ?? 0.6;
    const Y = (b: number) => y + rise * (1 - Math.abs(b - br) / Math.max(br - b0, b1 - br));
    const slab = (p: Box, k: MatKey, dy: number, th: number) => {
      const cut = p[2] < br && p[3] > br ? [p[2], br, p[3]] : [p[2], p[3]];
      for (let i = 1; i < cut.length; i++) plate(A(k), [at(p[0], cut[i - 1], Y(cut[i - 1]) + dy), at(p[1], cut[i - 1], Y(cut[i - 1]) + dy), at(p[1], cut[i], Y(cut[i]) + dy), at(p[0], cut[i], Y(cut[i]) + dy)], th);
    };
    const parts: Box[] = h ? [[a0, a1, b0, h[2]], [a0, a1, h[3], b1], [a0, h[0], h[2], h[3]], [h[1], a1, h[2], h[3]]] : [bx];
    for (const p of parts) slab(p, cm, 0, 0.03);
    const PW = 2.05, PD = 1.75;
    const na = Math.floor((a1 - a0 - eg * 2) / PW), nb = Math.floor((b1 - b0 - eg * 2) / PD), oa = (a1 - a0 - na * PW) / 2, ob = (b1 - b0 - nb * PD) / 2;
    for (let i = 0; i < na; i++) for (let j = 0; j < nb; j++) {
      const p: Box = [a0 + oa + i * PW + 0.09, a0 + oa + (i + 1) * PW - 0.09, b0 + ob + j * PD + 0.09, b0 + ob + (j + 1) * PD - 0.09];
      if (h && p[1] > h[0] - 0.8 && p[0] < h[1] + 0.8 && p[3] > h[2] - 0.8 && p[2] < h[3] + 0.8) continue;
      if (p[2] < br && p[3] > br) continue; // 屋脊留一道走道
      quad(A('pv'), [at(p[0], p[2], Y(p[2]) + 0.014), at(p[1], p[2], Y(p[2]) + 0.014), at(p[1], p[3], Y(p[3]) + 0.014), at(p[0], p[3], Y(p[3]) + 0.014)], [0, 1, 0]);
    }
    const yb = opt.post ?? y - 0.4;
    for (let a = a0 + 0.8; a <= a1 - 0.5; a += (a1 - a0 - 1.6) / Math.max(2, Math.round((a1 - a0) / 5))) for (const b of [b0 + 0.6, br, b1 - 0.6]) {
      if (h && a > h[0] && a < h[1] && b > h[2] && b < h[3]) continue;
      tube(A(cm), at(a, b, yb), at(a, b, Y(b) - 0.02), 0.022, 0.022, 6);
    }
    top = Math.max(top, y + rise + 0.03);
  };

  /** 雙坡瓦頂：屋脊沿 a；兩端山牆，round 那幾面加一個圓窗 */
  const gableRoof = (bx: Box, y: number, rise: number, over: number, k: MatKey, wall: MatKey, round: Side[]) => {
    const [a0, a1, b0, b1] = bx, bm = (b0 + b1) / 2, hw = (b1 - b0) / 2, sl = rise / (hw * M), N = dirOf('N'), yo = y - rise * (over / hw);
    for (const [b, s] of [[b0 - over, 1], [b1 + over, -1]] as const) {
      const up: V3 = [N[0] * sl * s, 1, N[1] * sl * s], P = [at(a0 - over, b, yo), at(a1 + over, b, yo), at(a1 + over, bm, y + rise), at(a0 - over, bm, y + rise)];
      quad(A(k), P, up);
      quad(A(k), P.map(([x, h, z]) => [x, h - 0.03, z] as V3), [-up[0], -1, -up[2]]);
      const m = Math.round((a1 - a0 + over * 2) / 0.9);
      for (let i = 0; i <= m; i++) { const a = a0 - over + ((a1 - a0 + over * 2) * i) / m; tube(A(k), at(a, b, yo + 0.006), at(a, bm, y + rise + 0.006), 0.012, 0.012, 4); }
    }
    tube(A(k), at(a0 - over, bm, y + rise), at(a1 + over, bm, y + rise), 0.022, 0.022, 5);
    for (const [a, sd] of [[a0, 'W'], [a1, 'E']] as Array<[number, Side]>) {
      const d = dirOf(sd), o = sd === 'E' ? 1 : -1, nn: V3 = [d[0], 0, d[1]];
      quad(A(wall), [at(a, b0, y - 0.02), at(a, b1, y - 0.02), at(a, bm, y + rise - 0.02), at(a, bm, y + rise - 0.02)], nn);
      if (!round.includes(sd)) continue;
      for (const [mk, r, off] of [['trim', 0.95, 0.06], ['glass:act', 0.7, 0.1]] as Array<[MatKey, number, number]>) for (let i = 0; i < 10; i += 2) {
        const P = (t: number) => at(a + o * off, bm + Math.cos((t * Math.PI) / 5) * r, y + 0.02 + Math.sin((t * Math.PI) / 5) * r * M);
        quad(A(mk), [at(a + o * off, bm, y + 0.02), P(i), P(i + 1), P(i + 2)], nn);
      }
    }
    top = Math.max(top, y + rise);
  };

  return { g, kAt, xz, at, box, dirOf, rotOf, yF, onWall, lenOf, wallBlock, face, mass, slope, hip, stepWall, slits, windows, panes, gallery, corner, stair, solarCanopy, gableRoof, door, top: () => top, raise: (y: number) => { top = Math.max(top, y); } };
}
export type Kit = ReturnType<typeof makeKit>;
