// 體育館／體育健康中心（2026-12-22 使用者：照人文學院的方式，按現實空拍重劃）。
// 依據：Google 衛星圖、2025/3 球場上空兩張空拍全景、2026/10 街景（東北入口）。
// 2026-12-22 使用者：「體育館屋頂也再度確認」→ 位置、寬度、太陽能板一排一排照 2026 衛星圖（每公尺約 15 像素）重量。
//  - 南北兩座大館，都是淡綠色弧形金屬屋頂、整片一組一組的太陽能板；屋簷往外挑很遠，白色斜撐從磚柱頂上撐出去
//  - 南館：弧線沿南北向（南邊低、往北拱上去）；北館：弧線沿東西向，東邊那一段低一截、中間一道高窗
//  - 牆：紅磚、一根根扶壁柱、幾道白色橫帶，下面一排深色長窗、簷下一條高窗
//  - 西側是平頂的紅磚服務棟：機房、白色鋼架，最上面一座招牌塔；一座人行橋接到大學路
import type { P2 } from '../lib/geo';
import { block, capPoly, FLOOR_H, quad, tube, type MatKey, type V3 } from './buildingGeometry';
import { frame, makeKit, turned, type Box, type Kit, type KitCtx, type Side } from './campusKit';
import { groundY } from './grid';

const GYM = frame([-297.1, 262.6], 6.9);
const area = (a0: number, a1: number, b0: number, b1: number) => ([[a0, b0], [a1, b0], [a1, b1], [a0, b1]] as Array<[number, number]>).map(([a, b]): [number, number] => [GYM.O[0] + GYM.U[0] * a + GYM.V[0] * b, GYM.O[1] + GYM.U[1] * a + GYM.V[1] * b]);
/** 體育館實際佔的範圍（屋簷、人行橋、東北門廊）：樹、路燈都避開 */
export const GYM_CLEAR = [area(-26, 62, -4, 46), area(-46, 24, -52, -4), area(-88, -44, -9.5, 2.5)];
/** 橋的兩旁、東北門口再讓開一點（樹冠會伸過來） */
export const GYM_NO_TREE = [area(-86, -44, -14, 7), area(10, 42, -30, 0)];

/** 蓋好之後的一樓高度、燈箱招牌底部的高度（GymFront.tsx 貼字用） */
export const GYM_POS = { O: [-297.1, 262.6] as P2, deg: 6.9, base: 0, lamp: 0 };

export function buildGym(ctx: KitCtx): number {
  const { A, baseY, footY } = ctx, f = GYM, K = makeKit(ctx, f), T = makeKit(ctx, turned(f));
  const { yF } = K, F = FLOOR_H;
  GYM_POS.base = baseY;

  /**
   * 南館東面（2026-12-23 使用者：「體育館比較靠外側這其實是有陽台的」，附早年街景）：
   *  - 磚牆頂跟著屋頂彎成弧形，上面一條寬寬的白色弧帶，再上去是灰白牆板；牆上一道道淺灰橫帶，沒有斜撐
   *  - 二樓一整條凸出的陽台：白色樓板、白色橫桿欄杆、上方厚厚的平雨庇、兩端磚牆收邊，後面是白框門窗
   *  - 一樓四組藍綠色大玻璃窗，北邊那組外面有小陽台＋短梯；東北角地面低一層，有地下室入口（黑色門洞、黃色護欄）；牆角兩支白色落水管
   */
  function eastFace(bx: Box, Y: (b: number) => number) {
    const L = K.lenOf(bx, 'E'), B0 = bx[2], W = (k: MatKey, s0: number, s1: number, o0: number, o1: number, y0: number, y1: number) => K.wallBlock(k, bx, 'E', s0, s1, o0, o1, y0, y1, 0);
    const P = (s: number, o: number, y: number): V3 => { const q = K.onWall(bx, 'E', s, o); return K.at(q[0], q[1], y); };
    const top = (s: number) => { const t = Math.min(1, s / 13), r = Y(B0 + s); const p = yF(2.72) + 0.36 * F * t * (2 - t), q = r - 0.5 * F, m = 0.5 * F, u = Math.max(0, Math.min(1, 0.5 + (q - p) / (2 * m))); return q + (p - q) * u - m * u * (1 - u) * 0.5; };
    for (const y of [0.55, 0.68, 1.2, 1.66, 2.05, 2.44]) W('band:grey', 0, L, 0, 0.09, yF(y) - 0.011, yF(y) + 0.011);
    const N = 34, d = K.dirOf('E'), nn: V3 = [d[0], 0, d[1]];
    for (let i = 0; i < N; i++) {
      const s0 = (L * i) / N, s1 = (L * (i + 1)) / N, a0 = top(s0), a1 = top(s1), h0 = Math.min(0.3 * F, Y(B0 + s0) - 0.1 - a0), h1 = Math.min(0.3 * F, Y(B0 + s1) - 0.1 - a1);
      quad(A('wall:coral'), [P(s0, 0.05, yF(2.4)), P(s1, 0.05, yF(2.4)), P(s1, 0.05, a1), P(s0, 0.05, a0)], nn);
      quad(A('wall:greystone'), [P(s0, 0.1, a0), P(s1, 0.1, a1), P(s1, 0.1, Y(B0 + s1) - 0.06), P(s0, 0.1, Y(B0 + s0) - 0.06)], nn);
      quad(A('wall:white'), [P(s0, 0.5, a0), P(s1, 0.5, a1), P(s1, 0.5, a1 + h1), P(s0, 0.5, a0 + h0)], nn);
      quad(A('wall:white'), [P(s0, 0, a0 + h0), P(s1, 0, a1 + h1), P(s1, 0.5, a1 + h1), P(s0, 0.5, a0 + h0)], [0, 1, 0]);
      quad(A('wall:white'), [P(s0, 0, a0), P(s1, 0, a1), P(s1, 0.5, a1), P(s0, 0.5, a0)], [0, -1, 0]);
      if (i && i % 3 === 0) quad(A('trim'), [P(s0 - 0.06, 0.14, a0 + h0), P(s0 + 0.06, 0.14, a0 + h0), P(s0 + 0.06, 0.14, Y(B0 + s0) - 0.06), P(s0 - 0.06, 0.14, Y(B0 + s0) - 0.06)], nn);
    }
    /** 白色橫桿欄杆 */
    const rail = (s0: number, s1: number, o: number, y: number, h = 0.17, step = 1.5) => {
      for (const t of [0.22, 0.42, 0.62, 0.81, 1]) tube(A('trim'), P(s0, o, y + h * t), P(s1, o, y + h * t), t === 1 ? 0.0085 : 0.005, t === 1 ? 0.0085 : 0.005, 5);
      const n = Math.max(1, Math.round(Math.abs(s1 - s0) / step));
      for (let i = 0; i <= n; i++) { const c = s0 + ((s1 - s0) * i) / n; tube(A('trim'), P(c, o, y), P(c, o, y + h), 0.0075, 0.0075, 5); }
    };
    // 二樓長陽台
    const a = 4.2, z = 38, D = 2.7, f2 = yF(1.78), c0 = yF(2.44), c1 = yF(2.57);
    W('trim', a, z, 0, D, yF(1.66), f2); W('wall:greystone', a, z, 0, D + 0.15, c0, c1);
    for (const s of [a - 0.35, z]) { W('wall:coral', s, s + 0.35, 0, D, yF(1.66), c0); W('band:grey', s - 0.02, s + 0.37, 0, D + 0.04, yF(2.05) - 0.011, yF(2.05) + 0.011); W('wall:greystone', s - 0.03, s + 0.38, D - 0.25, D + 0.15, yF(1.66), c1); }
    rail(a + 0.3, z - 0.3, D - 0.15, f2);
    for (const [s0, s1] of [[5.6, 11.4], [12.9, 19.4], [20.9, 27.4], [28.9, 35.4]]) {
      W('trim', s0 - 0.15, s1 + 0.15, 0, 0.12, f2, yF(2.36)); K.face('glass:act', bx, 'E', s0, s1, 0.15, f2 + 0.012, yF(2.34));
      const n = Math.round((s1 - s0) / 0.95);
      for (let i = 0; i <= n; i++) { const c = s0 + ((s1 - s0) * i) / n; W('trim', c - 0.06, c + 0.06, 0.1, 0.24, f2, yF(2.34)); }
      for (const y of [2.1, 2.22]) W('trim', s0, s1, 0.1, 0.22, yF(y) - 0.007, yF(y) + 0.007);
    }
    // 一樓：四組大玻璃窗
    const g1 = yF(0.7), g2 = yF(1.4);
    for (const [s0, s1] of [[6, 12.6], [14, 20.8], [22.2, 29], [30.4, 37.2]]) {
      W('trim', s0 - 0.15, s1 + 0.15, 0, 0.1, g1 - 0.02, g2 + 0.02); K.face('paint:teal', bx, 'E', s0, s1, 0.13, g1, g2);
      for (let i = 0; i <= 7; i++) { const c = s0 + ((s1 - s0) * i) / 7; W('trim', c - 0.05, c + 0.05, 0.1, 0.22, g1, i % 2 && i < 7 ? yF(1.18) : g2); }
      W('trim', s0, s1, 0.1, 0.2, yF(1.18) - 0.006, yF(1.18) + 0.006);
    }
    W('shadow', 8.2, 10, 0.12, 0.2, g1, yF(1.16));
    // 一樓小陽台＋往南下到草坡的短梯
    W('trim', 5.2, 11.6, 0, 1.9, yF(0.6), yF(0.67)); rail(5.3, 11.6, 1.75, yF(0.67), 0.15, 1.6);
    for (const t of [0.4, 0.7, 1]) tube(A('trim'), P(5.3, 0.1, yF(0.67) + 0.15 * t), P(5.3, 1.75, yF(0.67) + 0.15 * t), 0.006, 0.006, 5);
    for (let i = 0; i < 4; i++) W('trim', 11.6 + i * 0.42, 12.02 + i * 0.42, 0.5, 1.9, yF(0.3), yF(0.67) - ((i + 1) * F * 0.2) / 5);
    for (const t of [0.6, 1]) tube(A('trim'), P(11.6, 1.75, yF(0.67) + 0.15 * t), P(13.4, 1.75, yF(0.5) + 0.15 * t), 0.006, 0.006, 5);
    // 東北角：地下室入口、百葉窗、落水管
    W('band:grey', 1.2, 4.5, 0, 0.12, yF(0) - 0.05, yF(0.49)); K.face('shadow', bx, 'E', 1.4, 4.3, 0.16, yF(0) - 0.05, yF(0.46));
    W('paint:gold', 2, 3.9, 1.3, 1.9, footY, yF(0) + 0.12);
    W('band:grey', 1.4, 3.2, 0, 0.12, yF(0.76), yF(1.44)); K.face('shadow', bx, 'E', 1.5, 3.1, 0.15, yF(0.78), yF(1.42));
    for (let i = 1; i < 9; i++) W('wall:greystone', 1.5, 3.1, 0.12, 0.22, yF(0.78 + i * 0.071) - 0.004, yF(0.78 + i * 0.071) + 0.004);
    for (const s of [0.28, 0.62]) tube(A('trim'), P(s, 0.28, footY), P(s, 0.28, yF(2.66)), 0.0135, 0.0135, 8);
  }

  /**
   * 南館北面東段（同一張街景）：一根根磚柱頂著白色 V 形斜撐，往外托住寬寬的屋簷；磚柱之間是灰色百葉高窗，上面一排遮陽片
   * 前面獨立一道高磚牆（館名在上面，字在 GymFront.tsx），牆和大樓之間是樓梯
   */
  function northFace(bx: Box, YN: (b: number) => number) {
    const nb: Box = [22, bx[1], bx[2], bx[3]], L = K.lenOf(nb, 'N'), n = 6, st = L / n, yp = yF(1.86);
    const P = (s: number, o: number, y: number): V3 => { const q = K.onWall(nb, 'N', s, o); return K.at(q[0], q[1], y); };
    const W = (k: MatKey, s0: number, s1: number, o0: number, o1: number, y0: number, y1: number) => K.wallBlock(k, nb, 'N', s0, s1, o0, o1, y0, y1, 0);
    for (const y of [0.55, 1.2, 1.66]) W('band:grey', 0, L, 0, 0.09, yF(y) - 0.011, yF(y) + 0.011);
    for (let k = 0; k <= n; k++) {
      const s = Math.min(L - 0.55, Math.max(0.55, k * st)), e = (o: number) => YN(bx[2] - o) - 0.09;
      W('wall:coral', s - 0.5, s + 0.5, 0, 1.1, footY, yp); W('wall:greystone', s - 0.56, s + 0.56, 0, 1.2, yp, yp + 0.03);
      W('trim', s - 0.3, s + 0.3, 0, 0.45, yp, yF(2.72));
      const o: V3 = P(s, 1, yp + 0.03);
      block(A('trim'), [P(s - 0.16, 0.8, 0), P(s + 0.16, 0.8, 0), P(s + 0.16, 1.2, 0), P(s - 0.16, 1.2, 0)].map((v) => [v[0], v[2]] as P2), yp + 0.03, yp + 0.09, 0);
      for (const [ds, out, r] of [[0, 1.2, 0.012], [0.2, 4.3, 0.02], [-1.5, 3, 0.014], [1.5, 3, 0.014]]) tube(A('trim'), o, P(Math.min(L + 0.8, Math.max(-0.8, s + ds)), out, e(out)), r, r, 6);
      tube(A('trim'), P(s, 0.4, yF(2.45)), P(s, 4.3, e(4.3)), 0.016, 0.016, 6);
    }
    for (let k = 0; k < n; k++) {
      const s0 = k * st + 0.95, s1 = (k + 1) * st - 0.95, y0 = yF(1.98), y1 = yF(2.4);
      W('wall:greystone', s0 - 0.12, s1 + 0.12, 0, 0.14, y0 - 0.02, y1 + 0.02); K.face('glass:act', nb, 'N', s0, s1, 0.17, y0, y1);
      for (let i = 1; i < 8; i++) W('trim', s0, s1, 0.16, 0.26, y0 + ((y1 - y0) * i) / 8 - 0.004, y0 + ((y1 - y0) * i) / 8 + 0.004);
      K.face('glass:act', nb, 'N', s0, s1, 0.12, y1 + 0.03, yF(2.68));
      const m = 7; for (let i = 0; i < m; i++) { const c = s0 + ((s1 - s0) * (i + 0.5)) / m; W('trim', c - 0.26, c + 0.26, 0.14, 0.6, yF(2.56), yF(2.56) + 0.012); }
    }
    // 館名那道磚牆：一直接到門廊；牆後面的樓梯從東北角往西上
    const w: Box = [26, 57.4, -5.1, -4.6], yw = yF(1.5);
    block(A('wall:coral'), K.box(w), footY - 0.1, yw, 0); block(A('band:grey'), K.box(w, 0.05), yw, yw + 0.025, 0);
    for (const y of [0.4, 0.8, 1.2]) for (const sd of ['N', 'S', 'E'] as const) K.wallBlock('band:grey', w, sd, 0, K.lenOf(w, sd), 0, 0.06, yF(y) - 0.009, yF(y) + 0.009, 0);
    const N = 12, x0 = 56.6, x1 = 48;
    for (let i = 0; i < N; i++) { const p = x0 + ((x1 - x0) * i) / N, q = x0 + ((x1 - x0) * (i + 1)) / N; block(A('wall:greystone'), K.box([q, p, -4.6, -1.9]), footY, baseY + 0.02 + ((yF(1) - baseY) * (i + 1)) / N, 0); }
    block(A('wall:greystone'), K.box([40, x1, -4.6, -1.9]), footY, yF(1) + 0.02, 0);
    K.face('shadow', nb, 'N', 58.5 - 47, 58.5 - 45, 0.14, yF(1) + 0.02, yF(1.55)); // 樓梯平台上的門
    tube(A('trim'), K.at(x0, -2.1, baseY + 0.18), K.at(x1, -2.1, yF(1) + 0.18), 0.008, 0.008, 5); tube(A('trim'), K.at(x1, -2.1, yF(1) + 0.18), K.at(40, -2.1, yF(1) + 0.18), 0.008, 0.008, 5);
  }

  /** 弧形屋頂：沿 kit 的 b 方向彎；prof＝[b, y]，a0..a1＝長度；pv＝一片片太陽能板的範圍 [a0, a1, b0, b1] */
  const vault = (Q: Kit, a0: number, a1: number, prof: Array<[number, number]>, pv: Box[]) => {
    const P = (a: number, b: number, y: number): V3 => Q.at(a, b, y);
    const Y = (b: number) => { for (let i = 1; i < prof.length; i++) if (b <= prof[i][0]) { const [p, q] = [prof[i - 1], prof[i]]; return p[1] + ((q[1] - p[1]) * (b - p[0])) / (q[0] - p[0]); } return prof[prof.length - 1][1]; };
    const dN = Q.dirOf('S');
    for (let i = 1; i < prof.length; i++) {
      const [b0, y0] = prof[i - 1], [b1, y1] = prof[i], sl = -(y1 - y0) / ((b1 - b0) * 0.1), up: V3 = [dN[0] * sl, 1, dN[1] * sl];
      quad(A('roof:sage'), [P(a0, b0, y0), P(a1, b0, y0), P(a1, b1, y1), P(a0, b1, y1)], up);
      quad(A('roof:sage'), [P(a0, b0, y0 - 0.06), P(a1, b0, y0 - 0.06), P(a1, b1, y1 - 0.06), P(a0, b1, y1 - 0.06)], [-up[0], -1, -up[2]]);
      for (const [a, s] of [[a0, 'W'], [a1, 'E']] as Array<[number, Side]>) { const d = Q.dirOf(s); quad(A('trim'), [P(a, b0, y0 - 0.07), P(a, b1, y1 - 0.07), P(a, b1, y1 + 0.012), P(a, b0, y0 + 0.012)], [d[0], 0, d[1]]); }
    }
    for (const [b, y] of [prof[0], prof[prof.length - 1]]) tube(A('trim'), P(a0, b, y - 0.03), P(a1, b, y - 0.03), 0.04, 0.04, 6);
    for (const [g0, g1, r0, r1] of pv) {
      const n = Math.max(1, Math.round((g1 - g0) / 2.05)), w = (g1 - g0) / n, m = Math.max(1, Math.round((r1 - r0) / 1.8)), h = (r1 - r0) / m;
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
        const p0 = g0 + i * w + 0.07, p1 = g0 + (i + 1) * w - 0.07, q0 = r0 + j * h + 0.07, q1 = r0 + (j + 1) * h - 0.07;
        const up: V3 = [dN[0] * (Y(q0) - Y(q1)) * 5, 1, dN[1] * (Y(q0) - Y(q1)) * 5];
        quad(A('pv'), [P(p0, q0, Y(q0) + 0.03), P(p1, q0, Y(q0) + 0.03), P(p1, q1, Y(q1) + 0.03), P(p0, q1, Y(q1) + 0.03)], up);
      }
    }
    Q.raise(Math.max(...prof.map((p) => p[1])));
    return Y;
  };
  /** 端牆：把牆頂到弧形屋頂之間補滿（上面白、下面磚） */
  const gable = (Q: Kit, a: number, side: 'E' | 'W', b0: number, b1: number, y0: number, Y: (b: number) => number) => {
    const d = Q.dirOf(side), n = 14;
    for (let i = 0; i < n; i++) {
      const p = b0 + ((b1 - b0) * i) / n, q = b0 + ((b1 - b0) * (i + 1)) / n;
      for (const s of [1, -1]) quad(A('wall:white'), [Q.at(a, p, y0), Q.at(a, q, y0), Q.at(a, q, Y(q) - 0.05), Q.at(a, p, Y(p) - 0.05)], [d[0] * s, 0, d[1] * s]);
    }
  };
  /** 磚牆：扶壁柱、白橫帶、下排長窗、簷下高窗；strut＝往外撐屋簷的白色斜撐 */
  const hallWall = (bx: Box, side: Side, y1: number, n: number, opt: { win?: boolean; strut?: { out: number; y: number } }) => {
    const L = K.lenOf(bx, side), st = L / n, yw = yF(1.05);
    for (const y of [0.55, 1.0, 1.62, 2.1]) if (yF(y) < y1 - 0.1) K.wallBlock('band:grey', bx, side, 0, L, 0, 0.12, yF(y) - 0.012, yF(y) + 0.012, 0);
    face3('glass:act', bx, side, 0.4, L - 0.4, 0.08, y1 - 0.3 * F, y1 - 0.08 * F);
    for (let k = 0; k <= n; k++) {
      const s = Math.min(L - 0.5, Math.max(0.5, k * st));
      K.wallBlock('wall:coral', bx, side, s - 0.45, s + 0.45, 0, 1, footY, y1 - 0.32 * F, 0);
      K.wallBlock('trim', bx, side, s - 0.12, s + 0.12, 0, 0.3, y1 - 0.32 * F, y1, 0);
      if (opt.strut) {
        const p = K.onWall(bx, side, s, 1), q = K.onWall(bx, side, s, opt.strut.out);
        tube(A('trim'), K.at(p[0], p[1], yF(1.25)), K.at(q[0], q[1], opt.strut.y - 0.05), 0.022, 0.022, 6);
        const m = K.onWall(bx, side, s, 0.2);
        tube(A('trim'), K.at(m[0], m[1], y1 - 0.03), K.at(q[0], q[1], opt.strut.y - 0.05), 0.02, 0.02, 6);
      }
      if (k < n && opt.win) {
        K.face('glass:act', bx, side, s + 0.9, s + st - 0.9, 0.07, yw, yw + 0.36 * F);
        for (let j = 0; j <= 5; j++) { const c = s + 0.9 + ((st - 1.8) * j) / 5; K.face('trim', bx, side, c - 0.07, c + 0.07, 0.11, yw, yw + 0.36 * F); }
        for (const y of [yw, yw + 0.36 * F]) K.wallBlock('trim', bx, side, s + 0.8, s + st - 0.8, 0, 0.16, y - 0.012, y + 0.012, 0);
      }
    }
  };
  const face3 = (k: MatKey, bx: Box, side: Side, s0: number, s1: number, o: number, y0: number, y1: number) => {
    K.face(k, bx, side, s0, s1, o, y0, y1);
    for (let s = s0 + 1.6; s < s1; s += 1.6) K.face('trim', bx, side, s - 0.06, s + 0.06, o + 0.03, y0, y1);
  };

  // ---- 南館 ----
  {
    const bx: Box = [-22, 58.5, -0.8, 42.5], yS = yF(2.75), B = 12.6; // B＝屋頂中間那道高低差
    block(A('trim'), K.box(bx, 0.03), footY, baseY + 0.1, 0);
    block(A('wall:coral'), K.box(bx), footY, yS, 0);
    // 北邊一片：北簷挑出將近 5 公尺，往南微微拱高；過了高低差，南邊一大片往南越來越陡
    const pn: Array<[number, number]> = [], ps: Array<[number, number]> = [];
    for (let i = 0; i <= 7; i++) { const t = i / 7; pn.push([-5.6 + (B + 5.6) * t, yS + F * (0.22 + 0.78 * (1 - (1 - t) ** 2))]); }
    for (let i = 0; i <= 13; i++) { const t = i / 13; ps.push([B + (46.5 - B) * t, yS + 0.02 + 1.32 * F * (1 - t * t)]); }
    const YN = vault(K, -25.4, 62.6, pn, [[-19.2, 62, 0.5, 4.7], [-19.2, 62, 5.8, 10]]);
    const YS = vault(K, -24.6, 61.6, ps, [[-19.2, 51.4, 14.2, 19], [-19.4, 51, 19.7, 23.3], [-19.7, 57.4, 24, 27.6], [-20.2, 57, 28.7, 33.6], [-21, 56.4, 34.9, 41]]);
    const Y = (b: number) => (b < B ? YN(b) : YS(b));
    for (const [a, sd] of [[bx[0], 'W'], [bx[1], 'E']] as Array<[number, 'E' | 'W']>) { gable(K, a, sd, bx[2], B, yS - 0.02, YN); gable(K, a, sd, B, bx[3], yS - 0.02, YS); }
    block(A('wall:white'), K.box([bx[0], bx[1], bx[2], bx[2] + 0.4]), yS - 0.02, Y(bx[2]) - 0.05, 0);
    {
      // 高低差那道立面（朝北）：白框＋一整排高窗
      const st: Box = [-24.6, 61.6, B + 0.05, B + 0.5];
      block(A('wall:white'), K.box(st), YN(B) - 0.1, YS(B) - 0.05, 0);
      face3('glass:act', st, 'N', 1, K.lenOf(st, 'N') - 1, 0.06, YN(B) + 0.05, YS(B) - 0.08);
    }
    // 東端屋頂上的空調設備；最東邊那個方箱是白色的燈箱招牌（字在 GymFront.tsx）
    GYM_POS.lamp = Y(15) + 0.02;
    block(A('wall:white'), K.box([58.1, 61.1, 13.6, 16.6]), Y(15) - 0.06, Y(15) + 0.5, 0);
    for (const [a0, a1, b0, b1, h] of [[53.4, 56.4, 14, 16.2, 0.16], [50.4, 52, 14.2, 15.6, 0.1]]) block(A('wall:greystone'), K.box([a0, a1, b0, b1]), Y((b0 + b1) / 2) - 0.03, Y((b0 + b1) / 2) + h, 0);
    hallWall(bx, 'S', yS, 12, { win: true, strut: { out: 3.9, y: Y(46.4) } });
    eastFace(bx, Y);
    northFace(bx, YN);
  }
  // ---- 北館：弧線沿東西向，用轉過的 kit（新的 a＝b，新的 b＝−a） ----
  {
    const bx: Box = [-40, 15, -47.6, -10.4], yE = yF(2.7), yW = yF(2.9), S0 = 1.2; // S0＝高低差的位置（−a）
    block(A('trim'), K.box(bx, 0.03), footY, baseY + 0.1, 0);
    block(A('wall:coral'), K.box(bx), footY, yE, 0);
    // 東段（低）：a −1.2..18.5；西段（高）：a −43.5..−1.2
    const lo: Array<[number, number]> = [], hi: Array<[number, number]> = [];
    const yL = yE + 0.75 * F, yH = yE + 1.4 * F;
    for (let i = 0; i <= 6; i++) { const b = -18.5 + ((18.5 + S0) * i) / 6, t = 1 - i / 6; lo.push([b, yE + 0.04 + (yL - yE) * (1 - t * t)]); }
    for (let i = 0; i <= 12; i++) { const b = S0 + ((43.5 - S0) * i) / 12, t = i / 12; hi.push([b, yW + (yH - yW) * (1 - t * t * 0.96)]); }
    const cells = (rows: Array<[number, number]>, cols: Array<[number, number]>) => rows.flatMap(([r0, r1]) => cols.map(([c0, c1]) => [r0, r1, -c1, -c0] as Box));
    const YL = vault(T, -51, -8, lo, cells([[-48, -42], [-41, -28], [-27, -11.6]], [[0.4, 5], [5.6, 10], [10.8, 16.4]]));
    const YH = vault(T, -51, -8, hi, cells([[-46.4, -32], [-31.1, -25.5], [-24.6, -11.6]], [[-38.6, -33], [-31.7, -26.2], [-25.2, -19.9], [-18.9, -13.6], [-12.8, -7.8], [-7.4, -2.6]]));
    // 高低差那道立面：白牆＋一排高窗
    const st: Box = [-1.6, -S0, -50, -9];
    block(A('wall:white'), K.box(st), yL - 0.1, yH - 0.05, 0);
    face3('glass:act', st, 'E', 0.6, 40.4, 0.06, yL + 0.09, yH - 0.1);
    for (const [a, s] of [[bx[2], 'W'], [bx[3], 'E']] as Array<[number, 'E' | 'W']>) { gable(T, a, s, -bx[1], S0, yE - 0.02, YL); gable(T, a, s, S0, -bx[0], yE - 0.02, YH); }
    hallWall(bx, 'N', yE, 7, { strut: { out: 2.8, y: yE + 0.3 } });
    hallWall(bx, 'E', yE, 6, { strut: { out: 3, y: yE + 0.06 } });
    // 東牆：五片菱形的藍綠玻璃（2026/10 街景），兩旁各一組白門
    for (const s of [9, 31.5]) K.face('trim', bx, 'E', s - 1, s + 1, 0.16, baseY, yF(0.5));
    for (let k = 0; k < 5; k++) {
      const s = 12 + k * 4.2, y = yF(1.45), r = 1.05, P = (ds: number, dy: number) => { const p = K.onWall(bx, 'E', s + ds, 0.14); return K.at(p[0], p[1], y + dy); }, d = K.dirOf('E');
      quad(A('paint:teal'), [P(-r, 0), P(0, -0.2), P(r, 0), P(0, 0.2)], [d[0], 0, d[1]]);
    }
  }
  // ---- 兩館之間：東北玻璃入口＋連接段 ----
  {
    const c: Box = [-40, 15, -10.4, -0.8], e: Box = [15, 20, -9.6, -1];
    block(A('wall:coral'), K.box(c), footY, yF(1.9), 0);
    capPoly(A('roof:deck'), K.box(c, -0.02), yF(1.9) + 0.006);
    block(A('glass:act'), K.box(e), footY, yF(1.25), 0);
    for (let s = 0; s <= 8.6; s += 2.1) K.wallBlock('trim', e, 'E', s - 0.1, s + 0.1, 0, 0.12, baseY, yF(1.25), 0);
    block(A('trim'), K.box([15, 24.6, -10, -0.8]), yF(1.25), yF(1.25) + 0.08, 0);
    for (const b of [-9.2, -6.8, -4.2, -1.6]) { const g = groundY(K.g, ...K.kAt(23.8, b)) ?? baseY; tube(A('trim'), K.at(23.8, b, Math.min(g, baseY) - 0.05), K.at(23.8, b, yF(1.25)), 0.05, 0.05, 10); }
  }
  // ---- 西側服務棟 ----
  const flat = (bx: Box, y1: number, wins: Side[]) => {
    block(A('trim'), K.box(bx, 0.03), footY, baseY + 0.1, 0);
    block(A('wall:coral'), K.box(bx), footY, y1, 0);
    capPoly(A('roof:deck'), K.box(bx, -0.04), y1 + 0.006);
    for (const s of ['N', 'S', 'E', 'W'] as const) { K.wallBlock('wall:coral', bx, s, 0, K.lenOf(bx, s), -0.35, 0, y1, y1 + 0.12, 0); K.wallBlock('trim', bx, s, 0, K.lenOf(bx, s), -0.4, 0.05, y1 + 0.12, y1 + 0.145, 0); }
    for (const s of wins) K.panes(bx, s, 0, Math.floor((y1 - baseY) / F), Math.max(1, Math.round(K.lenOf(bx, s) / 5)), { w: 2.8, glass: 'glass:act' });
    K.raise(y1 + 0.15);
  };
  const N1: Box = [-54, -40, -49, -9], S1: Box = [-58.5, -41, -0.4, 7.4], C1: Box = [-41, -22, -2, 13], C2: Box = [-41, -27, 14, 41.4], G1: Box = [-46.5, -40, -9, -0.4];
  flat(N1, yF(2.25), ['W', 'N', 'S']);
  flat(S1, yF(2), ['W', 'S', 'N']);
  flat(C1, yF(2.5), ['W']);
  flat(C2, yF(2), ['W', 'S', 'N']);
  block(A('wall:coral'), K.box(G1), footY, yF(2), 0);
  capPoly(A('roof:deck'), K.box(G1, -0.02), yF(2) + 0.006);
  {
    // 靠大學路那一塊屋頂：三個圓形通風口、一條白色風管從北館拉過來
    const y = yF(2.5);
    for (const a of [-38, -32.4, -26.8]) { tube(A('wall:greystone'), K.at(a, 8, y), K.at(a, 8, y + 0.12), 0.13, 0.13, 16); tube(A('shadow'), K.at(a, 8, y + 0.12), K.at(a, 8, y + 0.125), 0.09, 0.09, 16); }
    block(A('wall:white'), K.box([-30.6, -29.4, -9.5, 12]), y + 0.05, y + 0.14, 0);
    block(A('wall:white'), K.box([-34, -29.4, 11, 12.2]), y + 0.05, y + 0.14, 0);
    // 屋頂機房：兩間淡綠色鐵皮屋；大的那間有八根白樑接到南館屋頂
    const y2 = yF(2);
    block(A('roof:sage'), K.box([-37.6, -33, 19.4, 28.2]), y2, y2 + 0.3, 0);
    for (const a of [-36.2, -34.8]) block(A('shadow'), K.box([a - 0.35, a + 0.35, 20.4, 26]), y2 + 0.29, y2 + 0.305, 0);
    block(A('roof:sage'), K.box([-32.2, -26.6, 20.4, 34]), y2, y2 + 0.42, 0);
    for (let k = 0; k < 8; k++) tube(A('trim'), K.at(-26.8, 21 + k * 1.75, y2 + 0.36), K.at(-22.6, 21 + k * 1.75, y2 + 0.5), 0.022, 0.022, 5);
    // 招牌塔：鋼架上一塊白底藍字的長牌（朝西、朝南）
    const s0 = yF(2.5), t: Box = [-40, -34.6, -0.8, 4.6];
    for (const a of [t[0], t[1]]) for (const b of [t[2], t[3]]) tube(A('trim'), K.at(a, b, s0), K.at(a, b, s0 + 1.15), 0.024, 0.024, 6);
    for (const h of [0.3, 0.6]) for (const s of ['N', 'S', 'E', 'W'] as const) K.wallBlock('trim', t, s, 0, 5.4, -0.08, 0.08, s0 + h - 0.012, s0 + h + 0.012, 0);
    block(A('wall:marble'), K.box([t[0] - 0.8, t[1] + 0.8, t[2] - 0.8, t[3] + 0.8]), s0 + 0.76, s0 + 1.15, 0);
    for (const s of ['W', 'S'] as const) for (let k = 0; k < 7; k++) K.face('flag:blue', [t[0] - 0.8, t[1] + 0.8, t[2] - 0.8, t[3] + 0.8], s, 0.5 + k * 0.9, 1.1 + k * 0.9, 0.05, s0 + 0.87, s0 + 1.04);
    K.raise(s0 + 1.15);
  }
  // 西側人行橋（2026-12-22 使用者附 2021/5 街景：「學生宿舍前有通道可以通往體育館」）：
  // 從宿舍前那條路的東側路緣直直接到二樓，灰粉色方地磚；北側灰色三道橫桿欄杆、南側矮水泥牆，盡頭是凹進去的一排玻璃門
  {
    const [b0, b1] = [-6.2, -1], a0 = -87.6, a1 = -46.4, gr = groundY(K.g, ...K.kAt(a0, -3.6)) ?? baseY, y0 = gr + 0.075;
    let y1 = Math.max(y0, baseY + 0.12);
    for (let a = a0; a <= -59; a += 4) y1 = Math.max(y1, (groundY(K.g, ...K.kAt(a, -3.6)) ?? 0) + 0.07);
    const Yb = (a: number) => (a < a0 + 9 ? y0 + ((y1 - y0) * (a - a0)) / 9 : y1);
    const cuts = [a0, a0 + 9, a1];
    for (let i = 1; i < cuts.length; i++) {
      const [p, q] = [cuts[i - 1], cuts[i]], P = (a: number, b: number, d = 0): V3 => K.at(a, b, Yb(a) - d);
      quad(A('tile:rose'), [P(p, b0), P(q, b0), P(q, b1), P(p, b1)], [0, 1, 0]);
      for (const [b, sg] of [[b0, -1], [b1, 1]] as const) { const d = K.dirOf('S'); quad(A('wall:greystone'), [P(p, b, 0.5), P(q, b, 0.5), P(q, b), P(p, b)], [d[0] * sg, 0, d[1] * sg]); }
    }
    // 地磚縫
    for (let a = a0 + 1; a < a1; a += 1.3) quad(A('band:grey'), [K.at(a - 0.05, b0, Yb(a) + 0.004), K.at(a + 0.05, b0, Yb(a) + 0.004), K.at(a + 0.05, b1, Yb(a) + 0.004), K.at(a - 0.05, b1, Yb(a) + 0.004)], [0, 1, 0]);
    for (let b = b0 + 1.3; b < b1 - 0.4; b += 1.3) for (let i = 1; i < cuts.length; i++) quad(A('band:grey'), [K.at(cuts[i - 1], b - 0.05, Yb(cuts[i - 1]) + 0.004), K.at(cuts[i], b - 0.05, Yb(cuts[i]) + 0.004), K.at(cuts[i], b + 0.05, Yb(cuts[i]) + 0.004), K.at(cuts[i - 1], b + 0.05, Yb(cuts[i - 1]) + 0.004)], [0, 1, 0]);
    // 欄杆從離路 6 公尺處開始（路口留給人行道）
    const r0 = a0 + 6, h = 0.17;
    for (const b of [b0 + 0.15, b1 - 0.15]) {
      block(A('band:grey'), K.box([r0, a1, b - 0.15, b + 0.15]), y1 - 0.5, y1 + 0.045, 0);
      const e = b < -3 ? a1 : -59;
      for (let a = r0; a <= e + 0.01; a += (e - r0) / Math.round((e - r0) / 2.4)) block(A('wall:greystone'), K.box([a - 0.13, a + 0.13, b - 0.13, b + 0.13]), y1, y1 + h, 0);
      for (const f of [0.45, 0.72, 1]) tube(A('wall:greystone'), K.at(r0, b, y1 + h * f - 0.008), K.at(e, b, y1 + h * f - 0.008), 0.012, 0.012, 5);
    }
    for (const a of [-72, -60]) block(A('wall:greystone'), K.box([a - 0.5, a + 0.5, b0 + 0.8, b1 - 0.8]), footY - 0.2, y1 - 0.06, 0);
    // 盡頭：六扇玻璃門，上面一條白框氣窗、一道磚樑
    const yd = y1 + 0.42;
    K.face('glass:act', G1, 'W', 0.5, 8.1, 0.08, y1, yd);
    for (let k = 0; k <= 6; k++) K.wallBlock('trim', G1, 'W', 0.44 + k * 1.27, 0.56 + k * 1.27, 0, 0.14, y1, yd, 0);
    for (const y of [y1 + 0.3, yd]) K.wallBlock('trim', G1, 'W', 0.44, 8.2, 0, 0.14, y - 0.012, y + 0.012, 0);
    K.wallBlock('wall:coral', G1, 'W', 0, 8.6, 0, 1.6, yd + 0.05, yF(2) + 0.08, 0);
  }
  for (const [bx, side, s] of [[[15, 20, -9.6, -1], 'E', 4.3]] as Array<[Box, Side, number]>) { const q = K.onWall(bx, side, s, 0.12), p = K.xz(q[0], q[1]); ctx.door(p[0], baseY + 0.05, p[1], K.rotOf(side)); }
  return Math.max(K.top(), T.top());
}
