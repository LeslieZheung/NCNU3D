// 圖書資訊大樓（2026-12-22 使用者：照人文學院的方式，按現實空拍重劃；轉角都是直角，不要圓弧收邊）。
// 依據：Google 地圖空拍全景（2025/1，正面）、街景（2026/10 南側下沉廣場、2025/3 西側機車道）。
//  - 灰白混凝土框架，左右對稱：中央一整片橫條玻璃，兩旁各一座高一階的塔；左右兩翼往前凸，兩端各一座塔頭（挑出的平簷、上面一圈空心矮框）
//  - 兩翼立面：頂樓「方窗、斜撐、兩道細窗、斜撐、方窗」（斜撐合起來是 V 字）；三、四樓是一根根直柱夾細長直窗；
//    一、二樓灰粉紅牆退在後面，外面是四公尺深、走得進去的柱廊：成對的方柱、橫樑上一片片折板（∧∧∧∧）；
//    走廊從正面兩翼繞過轉角接到南北兩側，再往西變成一層樓高、頂上是露臺（2026-12-22 使用者：「兩側也有走廊」）
//  - 屋頂：深灰平頂；西側南北各一座高一層的長方小屋（外側貼一座空心樓梯塔）、正面塔樓後面各一座矮屋、
//    四角空心矮框、南北屋緣各一片白色斜屋面、北邊一籠冷氣主機＋一條白色大水管、七座白色圓碟；沒有太陽能板
//  - 南北兩端後面各一塊三層樓的矮樓：下面兩層紅磚、上面一層灰白，轉角一座塔頭
// 正門的大雨庇、階梯、廣場照 2026-12-09 使用者附的街景，在 buildingGeometry 的 libraryFront、LibraryFront.tsx。
// 平面、屋頂的尺寸：國土測繪中心 2023 正射影像量的（1:1，不再放大；OSM 外框也對得上）。
// 局部座標（公尺）：原點＝正面中央退進去那面牆的中點；a 往東（正面）、b 往南。
import type { P2 } from '../lib/geo';
import { block, capPoly, FLOOR_H, quad, tri, tube, type V3 } from './buildingGeometry';
import { frame, makeKit, type Box, type KitCtx, type Side } from './campusKit';
import { LIB_ARCADE, LIB_FRAME, LIB_H } from './librarySunkenData';

export function buildLibrary(ctx: KitCtx): number {
  const { A, baseY, footY } = ctx;
  const K = makeKit(ctx, frame(LIB_FRAME.O, LIB_FRAME.deg));
  const { yF } = K;
  const S = 'wall:stone' as const, FL = 5;
  const yP = baseY + LIB_H.floor, y2 = yF(2) - 0.05; // 走廊地板（跟門廊同高）、走廊天花

  /** 灰白混凝土量體；red＝下面幾層是紅磚 */
  const mass = (bx: Box, floors: number, red = 0) => {
    const y1 = yF(floors);
    if (red) block(A('wall:rose'), K.box(bx), footY, yF(red), 0);
    block(A(S), K.box(bx, red ? 0.006 : 0), red ? yF(red) - 0.02 : footY, y1, 0);
    capPoly(A('roof:deck'), K.box(bx, -0.03), y1 + 0.004);
    K.raise(y1);
  };
  /** 女兒牆：沿某幾面 */
  const parapet = (bx: Box, floors: number, sides: Side[], h = 0.12) => {
    for (const s of sides) K.wallBlock(S, bx, s, 0, K.lenOf(bx, s), -0.45, 0.12, yF(floors) - 0.05, yF(floors) + h, 0);
  };
  /** 塔頭：四面開口的小方塔，頂上一片挑出去的平簷、再一圈空心矮框 */
  const head = (bx: Box, y: number, h: number, faces: Side[], red = false) => {
    const y1 = y + h;
    block(A(S), K.box(bx), y - 0.02, y1, 0);
    for (const s of faces) {
      const L = K.lenOf(bx, s), w = Math.min(1.15, L * 0.24);
      K.face(red ? 'wall:rose' : 'shadow', bx, s, L / 2 - w, L / 2 + w, 0.08, y + h * 0.18, y + h * 0.72);
      K.face('trim', bx, s, L / 2 - w, L / 2 + w, 0.12, y + h * 0.72, y + h * 0.78);
    }
    block(A(S), K.box(bx, 0.085), y1, y1 + 0.075, 0);
    const [a0, a1, b0, b1] = bx, yr = y1 + 0.075, yt = yr + 0.13;
    for (const q of [[a0, a1, b0, b0 + 0.7], [a0, a1, b1 - 0.7, b1], [a0, a0 + 0.7, b0 + 0.7, b1 - 0.7], [a1 - 0.7, a1, b0 + 0.7, b1 - 0.7]] as Box[]) block(A(S), K.box(q), yr, yt, 0);
    capPoly(A('roof:deck'), K.box(bx, -0.02), yr + 0.01);
    K.raise(yt);
  };
  /** 直柱夾細長直窗：s0～s1 之間 n 道，y0～y1 */
  const fins = (bx: Box, side: Side, s0: number, s1: number, n: number, y0: number, y1: number, out = 0.55) => {
    const w = (s1 - s0) / n;
    K.face('glass:lib', bx, side, s0, s1, 0.06, y0, y1);
    for (let i = 0; i <= n; i++) K.wallBlock(S, bx, side, s0 + w * i - w * 0.22, s0 + w * i + w * 0.22, 0, out, y0 - 0.02, y1 + 0.02, 0);
    for (let y = y0 + FLOOR_H * 0.5; y < y1 - 0.1; y += FLOOR_H * 0.5) K.wallBlock('shadow', bx, side, s0, s1, 0, 0.1, y - 0.008, y + 0.008, 0);
  };
  /** 一整片橫條玻璃（中央）：一道道深色橫桿 */
  const louvres = (bx: Box, side: Side, s0: number, s1: number, y0: number, y1: number) => {
    K.face('glass:lib', bx, side, s0, s1, 0.06, y0, y1);
    const n = Math.max(2, Math.round((y1 - y0) / 0.13));
    for (let i = 1; i < n; i++) { const y = y0 + ((y1 - y0) * i) / n; K.wallBlock('shadow', bx, side, s0, s1, 0, 0.18, y - 0.009, y + 0.009, 0); }
  };
  /** 一、二樓的玻璃帷幕（門廊後面、兩旁的塔）：從地坪到二樓頂，一道道細橫桿、n 等分的直桿，一樓頂那截樓板是淺色玻璃 */
  const curtain = (bx: Box, s0: number, s1: number, n: number) => {
    const y0 = yP + 0.005, y1 = yF(2) - 0.2, m = 8;
    K.face('glass:lib', bx, 'E', s0, s1, 0.08, y0, y1);
    K.face('glass', bx, 'E', s0, s1, 0.1, yF(1) - 0.06, yF(1) + 0.06);
    for (let i = 1; i < m; i++) { const y = y0 + ((y1 - y0) * i) / m; K.wallBlock('shadow', bx, 'E', s0, s1, 0, 0.16, y - 0.005, y + 0.005, 0); }
    for (let i = 1; i < n; i++) { const s = s0 + ((s1 - s0) * i) / n; K.wallBlock('shadow', bx, 'E', s - 0.05, s + 0.05, 0, 0.18, y0, y1, 0); }
  };
  /** 頂樓一條：方窗、斜撐、兩道細窗、斜撐、方窗 */
  const topBand = (bx: Box, side: Side, s0: number, s1: number) => {
    const w = (s1 - s0) / 7, y0 = yF(4) + 0.12, y1 = yF(5) - 0.16;
    const P = (s: number, o: number, y: number): V3 => { const q = K.onWall(bx, side, s, o); return K.at(q[0], q[1], y); };
    for (const k of [0.5, 6.5]) { // 兩端方窗（退進去、上面一片小簷）
      K.face('glass:lib', bx, side, s0 + w * k - w * 0.3, s0 + w * k + w * 0.3, 0.06, y0 + 0.06, y1);
      K.wallBlock(S, bx, side, s0 + w * k - w * 0.42, s0 + w * k + w * 0.42, 0, 0.8, y1, y1 + 0.05, 0);
    }
    for (const [k, dir] of [[1.9, 1], [5.1, -1]] as const) { // 斜撐：兩個開口合起來是 V 字
      const a = s0 + w * (k - 0.75), b = s0 + w * (k + 0.75);
      K.face('shadow', bx, side, a, b, 0.06, y0, y1);
      const [p, q] = dir > 0 ? [[a, y1], [b, y0]] : [[a, y0], [b, y1]], t = 0.045;
      for (const o of [0.45]) {
        quad(A(S), [P(p[0], o, p[1] - t), P(q[0], o, q[1] - t), P(q[0], o, q[1] + t), P(p[0], o, p[1] + t)], [K.dirOf(side)[0], 0, K.dirOf(side)[1]]);
        quad(A(S), [P(p[0], o, p[1] + t), P(q[0], o, q[1] + t), P(q[0], 0, q[1] + t), P(p[0], 0, p[1] + t)], [0, 1, 0]);
        quad(A(S), [P(p[0], o, p[1] - t), P(q[0], o, q[1] - t), P(q[0], 0, q[1] - t), P(p[0], 0, p[1] - t)], [0, -1, 0]);
      }
      for (const s of [a, b]) K.wallBlock(S, bx, side, s - 0.28, s + 0.28, 0, 0.5, y0 - 0.02, y1 + 0.02, 0);
    }
    for (const k of [3.2, 3.8]) K.face('glass:lib', bx, side, s0 + w * k - w * 0.12, s0 + w * k + w * 0.12, 0.06, y0, y1);
  };
  /**
   * 柱廊走道（2026/10 環景）：外牆退在後面，走道 4 公尺深，外緣一排成對的方柱（下面一塊淺色柱腳），柱頂一道橫樑。
   * al0～al1：沿牆的局部座標、wall：外牆在哪（a 或 |b|）、n：幾個開間；two＝兩層樓高、樑上每間一片折板山形，否則一層樓高、頂上是露臺
   */
  const arcade = (side: 'E' | 'N' | 'S', al0: number, al1: number, wall: number, n: number, two: boolean, endPosts: [boolean, boolean] = [true, true]) => {
    const D = LIB_ARCADE, d = K.dirOf(side), e: P2 = side === 'E' ? K.dirOf('S') : K.dirOf('E'), W = 'wall:white' as const;
    /** 沿牆 s0～s1、離牆 o0～o1 的範圍 */
    const q = (s0: number, s1: number, o0: number, o1: number): Box => (side === 'E' ? [wall + o0, wall + o1, s0, s1] : side === 'S' ? [s0, s1, wall + o0, wall + o1] : [s0, s1, -wall - o1, -wall - o0]);
    const P = (s: number, o: number, y: number): V3 => (side === 'E' ? K.at(wall + o, s, y) : K.at(s, side === 'S' ? wall + o : -wall - o, y));
    const bx = (k: Parameters<typeof A>[0], s0: number, s1: number, o0: number, o1: number, y0: number, y1: number) => block(A(k), K.box(q(s0, s1, o0, o1)), y0, y1, 0);
    const f = (k: Parameters<typeof A>[0], s0: number, s1: number, o: number, y0: number, y1: number) => quad(A(k), [P(s0, o, y0), P(s1, o, y0), P(s1, o, y1), P(s0, o, y1)], [d[0], 0, d[1]]);
    const yT = two ? y2 : yF(1) + 0.06, st = (al1 - al0) / n;
    // 牆：紅磚到二樓窗台，上面淺灰；每間一樓一扇大窗（上緣一道花格）、二樓一扇小窗
    f('wall:rose', al0, al1, 0.05, footY, two ? yF(1) + 0.2 : yT);
    if (two) f('trim', al0, al1, 0.07, yF(1) + 0.19, yF(1) + 0.215);
    for (let i = 0; i < n; i++) {
      const s = al0 + st * (i + 0.5), w = Math.min(1.25, st * 0.3), y0 = yP + 0.1, y1 = yF(1) - 0.05;
      f('trim', s - w - 0.12, s + w + 0.12, 0.08, y0 - 0.02, y1 + 0.05); f('glass:lib', s - w, s + w, 0.12, y0, y1);
      for (const t of [0.72, 0.86]) f('trim', s - w, s + w, 0.15, y0 + (y1 - y0) * t, y0 + (y1 - y0) * t + 0.01);
      for (const c of [-w * 0.45, w * 0.45]) f('trim', s + c - 0.05, s + c + 0.05, 0.15, y0, y1);
      if (two) { f('trim', s - 0.85, s + 0.85, 0.08, yF(1) + 0.25, yF(1) + 0.5); f('glass:lib', s - 0.72, s + 0.72, 0.12, yF(1) + 0.27, yF(1) + 0.48); }
    }
    // 柱子：每個開間線上兩根並排
    for (let i = 0; i <= n; i++) {
      if ((i === 0 && !endPosts[0]) || (i === n && !endPosts[1])) continue;
      const c = i === 0 ? al0 + 0.95 : i === n ? al1 - 0.95 : al0 + st * i, h = two ? 0.2 : 0.1;
      bx(W, c - 0.95, c + 0.95, D - 1.15, D, yP - 0.02, yP + h);
      for (const k of [-0.5, 0.5]) bx(W, c + k - 0.34, c + k + 0.34, D - 1.05, D - 0.14, yP + h, yT - 0.02);
      bx(W, c - 0.3, c + 0.3, 0, D - 0.9, yT - 0.1, yT - 0.005); // 走道上方的小樑
    }
    // 橫樑、天花板
    bx(W, al0, al1, D - 1.05, D - 0.05, yT - 0.13, yT + 0.045);
    bx(W, al0, al1, -0.05, D + 0.12, yT, yT + 0.045);
    // 矮欄杆：南北兩側才有（正面是綠籬）
    if (side !== 'E') for (let i = 0; i < n; i++) {
      const s0 = al0 + st * i + (i === 0 ? 1.9 : 0.95), s1 = al0 + st * (i + 1) - (i === n - 1 ? 1.9 : 0.95), L = s1 - s0;
      bx(W, s0, s1, D - 0.5, D - 0.15, yP + 0.1, yP + 0.135); bx(W, s0, s1, D - 0.5, D - 0.15, yP, yP + 0.03);
      for (const t of [0.2, 0.5, 0.8]) bx('wall:rose', s0 + L * t - 0.14, s0 + L * t + 0.14, D - 0.45, D - 0.2, yP + 0.03, yP + 0.1);
    }
    if (!two) { // 一層樓的那段：頂上是露臺（矮牆、欄杆、幾台冷氣）
      bx(W, al0, al1, D - 0.1, D + 0.12, yT + 0.045, yT + 0.11);
      tube(A('steel:light'), P(al0, D, yT + 0.19), P(al1, D, yT + 0.19), 0.009, 0.009, 5);
      for (let i = 0; i <= n * 3; i++) { const s = al0 + ((al1 - al0) * i) / (n * 3); tube(A('steel:light'), P(s, D, yT + 0.1), P(s, D, yT + 0.19), 0.007, 0.007, 5); }
      for (const t of [0.3, 0.52, 0.8]) { const s = al0 + (al1 - al0) * t; bx(W, s - 0.6, s + 0.6, 0.5, 1.3, yT + 0.045, yT + 0.2); }
    } else for (let i = 0; i < n; i++) fold(P, al0 + st * (i + 0.5), Math.min(4.2, st * 0.8), D + 0.4, d, e);
  };
  /** 樑上的折板：一片山形（屋脊跟牆垂直），前面是三角形的玻璃 */
  const fold = (P: (s: number, o: number, y: number) => V3, m: number, w: number, O: number, d: P2, e: P2) => {
    const h = 0.25, yb = y2 + 0.045, c0 = m - w / 2, c1 = m + w / 2, sl = h / (w * 0.05), W = 'wall:white' as const;
    for (const [c, g] of [[c0, -1], [c1, 1]] as const) {
      quad(A(W), [P(c, 0, yb), P(c, O, yb), P(m, O, yb + h), P(m, 0, yb + h)], [e[0] * sl * g, 1, e[1] * sl * g]);
      tube(A(W), P(c, O, yb + 0.012), P(m, O, yb + h), 0.024, 0.024, 5);
      tri(A('glass:lib'), [P(c, O - 0.25, yb), P(m, O - 0.25, yb), P(m, O - 0.25, yb + h - 0.012)], false, [d[0], 0, d[1]]);
    }
    tube(A(W), P(m, 0, yb + h), P(m, O, yb + h), 0.018, 0.018, 5); tube(A(W), P(m, O - 0.2, yb), P(m, O - 0.2, yb + h), 0.012, 0.012, 5);
    K.raise(yb + h);
  };

  // ── 主體：中間往西多伸 9 公尺、南北兩塊對稱 ──
  const BN = -34.6, BS = 35.4;
  const mainN: Box = [-38, 0, BN, -14], mainS: Box = [-38, 0, 14, BS], main: Box = [-47, 0, -15, 15];
  for (const [m, sd] of [[mainN, ['N', 'E']], [mainS, ['S', 'E']], [main, ['W']]] as Array<[Box, Side[]]>) { mass(m, FL); parapet(m, FL, sd); }

  // ── 正面左右兩翼（完全對稱）；上面三層跟一、二樓的牆同一面，走廊凸在外面 ──
  const WE = 4;
  for (const m of [-1, 1] as const) {
    const wing: Box = m < 0 ? [-1, WE, BN, -13.2] : [-1, WE, 13.5, BS];
    const Lw = wing[3] - wing[2], s3: Side = m < 0 ? 'N' : 'S';
    mass(wing, FL);
    parapet(wing, FL, ['E'], 0.1);
    const v0 = m < 0 ? -BN : BS;
    if (m > 0) arcade('E', 13.5, BS, WE, 4, true); else arcade('E', BN, -13.2, WE, 4, true);
    { // 轉角：走廊從正面繞到側面，只有柱子、兩面都是空的
      const D = LIB_ARCADE, W = 'wall:white' as const, b = (t: number) => m * (v0 + t), q = (a0: number, a1: number, t0: number, t1: number): Box => [a0, a1, Math.min(b(t0), b(t1)), Math.max(b(t0), b(t1))];
      const bk = (a0: number, a1: number, t0: number, t1: number, y0: number, y1: number) => block(A(W), K.box(q(a0, a1, t0, t1)), y0, y1, 0);
      bk(WE + D - 1.9, WE + D, D - 1.15, D, yP - 0.02, yP + 0.2); bk(WE + D - 1.15, WE + D, D - 1.9, D - 1.1, yP - 0.02, yP + 0.2);
      for (const [a0, t0] of [[WE + D - 0.82, D - 0.82], [WE + D - 1.82, D - 0.82], [WE + D - 0.82, D - 1.82]]) bk(a0, a0 + 0.68, t0, t0 + 0.68, yP + 0.2, y2 - 0.02);
      bk(WE - 0.05, WE + D + 0.12, 0, D + 0.12, y2, y2 + 0.045);
      bk(WE, WE + D - 0.05, D - 1.05, D - 0.05, y2 - 0.13, y2 + 0.045); bk(WE + D - 1.05, WE + D - 0.05, 0, D - 0.05, y2 - 0.13, y2 + 0.045);
      fold((s2, o, y) => K.at(WE + o, s2, y), b(D / 2), 3.4, D + 0.4, K.dirOf('E'), K.dirOf('S'));
    }
    fins(wing, 'E', 2.4, Lw - 2.4, 10, yF(2) + 0.32, yF(4) - 0.08);
    topBand(wing, 'E', 0.9, Lw - 0.9);
    // 四座空心塔頭：正面兩角、退後一座
    const far = m < 0 ? BN - 0.2 : BS - 5, near = m < 0 ? -18.5 : 13.6;
    for (const b of [far, near]) head([-0.8, 4.3, b, b + 5.2], yF(FL), 0.34, ['E', s3, 'W']);
    head([-13.8, -7.8, far, far + 5.2], yF(FL), 0.34, ['E', s3, 'W']);
    // 屋緣那片白色斜屋面
    K.slope(m < 0 ? [-28.8, -14.2, BN + 0.2, BN + 3.8] : [-28.8, -14.2, BS - 3.8, BS - 0.2], s3, yF(FL) + 0.06, 0.13, 0.3, 'wall:white', S);
    // 中央兩旁高一階的塔，後面接一座矮屋
    const long: Box = m < 0 ? [-14, -1, -17, -10.8] : [-14, -1, 10.8, 17];
    block(A(S), K.box(long), yF(FL) - 0.02, yF(FL) + 0.42, 0);
    block(A(S), K.box(long, 0.05), yF(FL) + 0.42, yF(FL) + 0.48, 0);
    capPoly(A('roof:deck'), K.box(long, -0.02), yF(FL) + 0.485);
    const tw: Box = m < 0 ? [-6.2, 1.1, -13.2, -7.8] : [-6.2, 1.1, 7.8, 13.2];
    block(A(S), K.box(tw), footY, yF(FL) + 0.2, 0);
    louvres(tw, 'E', 0.7, 4.7, yF(2), yF(FL) - 0.2);
    for (const f of [3, 4]) K.wallBlock(S, tw, 'E', 0, 5.4, 0, 0.45, yF(f) - 0.05, yF(f) + 0.05, 0);
    // 一、二樓：退進去的整片玻璃，上面一塊挑出來的厚樓板（Google 地圖的正面照）
    curtain(tw, 0.7, 4.7, 1);
    K.wallBlock(S, tw, 'E', -0.2, 5.6, 0, 1.5, yF(2) - 0.24, yF(2) + 0.02, 0);
    head(tw, yF(FL) + 0.2, 0.36, ['E', 'W', m < 0 ? 'S' : 'N'], true);
    K.face('shadow', tw, 'E', m < 0 ? 3.5 : 0.7, m < 0 ? 4.7 : 1.9, 0.1, yF(FL) + 0.24, yF(FL) + 0.46);
  }

  // ── 中央：三大片橫條玻璃，中間柱子一路到頂，二、三樓之間一道厚樓板 ──
  const mid: Box = [-3, 0.2, -7.8, 7.8];
  for (const [s0, s1] of [[0.5, 3.8], [4.7, 10.9], [11.8, 15.1]]) {
    louvres(mid, 'E', s0, s1, yF(3) + 0.06, yF(FL) - 0.24);
    louvres(mid, 'E', s0, s1, yF(2) + 0.02, yF(3) - 0.08);
  }
  for (const s of [0.1, 4.25, 11.35, 15.5]) K.wallBlock(S, mid, 'E', s - 0.42, s + 0.42, 0, 0.75, footY, yF(FL), 0);
  K.wallBlock(S, mid, 'E', 0, 15.6, 0, 0.6, yF(3) - 0.07, yF(3) + 0.06, 0);
  K.wallBlock(S, mid, 'E', 0, 15.6, 0, 1, yF(FL) - 0.22, yF(FL) + 0.12, 0);
  // 門廊後面：兩層樓高的玻璃帷幕，上緣一道橫樑（中間掛校徽，LibraryFront.tsx），正中一組自動門
  for (const [s0, s1, n] of [[0.5, 3.8, 1], [4.7, 10.9, 3], [11.8, 15.1, 1]]) curtain(mid, s0, s1, n);
  K.wallBlock(S, mid, 'E', 0, 15.6, 0, 0.7, yF(2) - 0.26, yF(2) + 0.02, 0);
  { // 自動門：深色門框、兩扇玻璃、上面一塊門楣
    const c = 7.8, y1 = yP + 0.3;
    K.face('glass', mid, 'E', c - 1.5, c + 1.5, 0.3, yP + 0.005, y1);
    for (const s of [c - 1.5, c, c + 1.5]) K.wallBlock('shadow', mid, 'E', s - 0.06, s + 0.06, 0.1, 0.36, yP, y1, 0);
    K.wallBlock('shadow', mid, 'E', c - 1.6, c + 1.6, 0.1, 0.5, y1, y1 + 0.035, 0);
  }

  // ── 南北兩側的長牆：東段一、二樓也有柱廊；三、四樓直柱細窗；頂樓橫長開口（西端被後面的矮樓擋住）──
  for (const side of ['N', 'S'] as const) {
    const v0 = side === 'N' ? -BN : BS, W0 = side === 'N' ? -30.2 : -32.2, AX = -15;
    const bx: Box = side === 'N' ? [-38, WE, BN, -14] : [-38, WE, 14, BS], s = (a: number) => a + 38;
    // 走廊：東段四間兩層樓高、西段三間一層樓高
    arcade(side, AX, WE, v0, 4, true); arcade(side, W0, AX, v0, 3, false);
    fins(bx, side, s(-28.6), s(3.2), 15, yF(2) + 0.32, yF(4) - 0.08);
    fins(bx, side, s(-28.6), s(AX - 0.6), 7, yF(1) + 0.24, yF(2) - 0.1, 0.4); // 西段二樓：露臺後面一排直窗
    // 頂樓：東段是方窗、斜撐，西段三個橫長開口
    topBand(bx, side, s(-13.6), s(3.4));
    for (let i = 0; i < 3; i++) {
      const w = 4.9, a = -28.8 + i * w;
      K.face('shadow', bx, side, s(a + 0.35), s(a + w - 0.35), 0.06, yF(4) + 0.18, yF(FL) - 0.14);
      K.wallBlock(S, bx, side, s(a + 0.35), s(a + w - 0.35), 0, 0.3, yF(4) + 0.26, yF(4) + 0.29, 0);
    }
    const bw: Box = side === 'N' ? mainN : mainS;
    fins(bx, side, 0.6, 8, 3, yF(3) + 0.25, yF(FL) - 0.3); // 矮樓上方露出來的西段
    fins(bw, 'W', 0.8, bw[3] - bw[2] - 0.8, 6, yF(3) + 0.25, yF(FL) - 0.3);
  }

  // ── 西側（後面，靠機車道）：中間一面直柱細窗、前面兩層樓高的大玻璃＋露臺；兩邊各一座高一層的小屋＋空心樓梯塔 ──
  {
    fins(main, 'W', 1.2, 28.8, 14, yF(2) + 0.3, yF(FL) - 0.2);
    for (const [b0, b1, a1] of [[-24.4, -15, -31.8], [16, 26, -33]]) {
      const t: Box = [-49.7, a1, b0, b1];
      mass(t, FL + 0.8);
      K.wallBlock(S, t, 'W', 0, b1 - b0, -0.4, 0.15, yF(FL + 0.8), yF(FL + 0.8) + 0.07, 0);
      for (const sd of ['N', 'S', 'E'] as const) K.wallBlock(S, t, sd, 0, K.lenOf(t, sd), -0.4, 0.1, yF(FL + 0.8), yF(FL + 0.8) + 0.07, 0);
      // 樓梯塔：三層以下紅磚、上面灰白，頂上空心
      const st: Box = [-54.5, -49.6, b0 + 0.3, b1 - 0.3], ys = yF(FL + 0.35);
      {
        block(A('wall:rose'), K.box(st), footY, yF(3), 0);
        block(A(S), K.box(st, 0.006), yF(3) - 0.02, ys, 0);
        for (let f = 0; f < FL; f++) K.face('glass:lib', st, 'W', 3.9, 4.8, 0.06, yF(f) + FLOOR_H * 0.35, yF(f) + FLOOR_H * 0.7);
        for (const sd of ['N', 'S', 'E', 'W'] as const) K.wallBlock(S, st, sd, 0, K.lenOf(st, sd), -0.5, 0.12, ys - 0.02, ys + 0.14, 0);
        capPoly(A('shadow'), K.box(st, -0.04), ys + 0.004);
        K.raise(ys + 0.14);
      }
    }
    const pod: Box = [-52.6, -46.8, -14.9, 16];
    mass(pod, 2);
    for (let i = 0; i < 5; i++) K.face('glass:lib', pod, 'W', 1 + i * 5.9, 5.8 + i * 5.9, 0.06, baseY + 0.3, yF(2) - 0.2);
    for (let i = 0; i <= 15; i++) tube(A('steel:light'), K.at(pod[0] + 0.3, pod[2] + i * 2, yF(2)), K.at(pod[0] + 0.3, pod[2] + i * 2, yF(2) + 0.17), 0.01, 0.01, 4);
    for (const h of [0.09, 0.17]) tube(A('steel:light'), K.at(pod[0] + 0.3, pod[2], yF(2) + h), K.at(pod[0] + 0.3, pod[3], yF(2) + h), 0.01, 0.01, 4);
  }

  // ── 南北兩端後面的三層矮樓：紅磚兩層＋灰白一層，轉角塔頭；南邊屋頂有一塊綠色防水漆 ──
  for (const m of [-1, 1] as const) {
    const side: Side = m < 0 ? 'N' : 'S';
    const near: Box = m < 0 ? [-52.5, -30.2, -44.4, -24.4] : [-52.2, -32.2, 26, 45.4];
    const far: Box = m < 0 ? [-43.8, -26.6, -54.4, -44.3] : [-43.8, -27.7, 45.3, 55.1];
    mass(near, 3, 1.9);
    mass(far, 3, 1.9);
    if (m > 0) capPoly(A('roof:green'), K.box([-51.6, -45.6, 28.6, 37.6]), yF(3) + 0.012);
    for (const bx of [near, far]) {
      for (const sd of (bx === near ? ['W', side] : ['E', 'W', side]) as Side[]) K.wallBlock(S, bx, sd, 0, K.lenOf(bx, sd), -0.45, 0.12, yF(3) - 0.05, yF(3) + 0.08, 0);
      K.wallBlock(S, bx, side, 0, K.lenOf(bx, side), 0, 0.12, yF(1.9) - 0.03, yF(1.9) + 0.03, 0);
    }
    head(m < 0 ? [far[1] - 5, far[1] + 0.2, far[2] - 0.2, far[2] + 5] : [far[1] - 5, far[1] + 0.2, far[3] - 5, far[3] + 0.2], yF(3), 0.36, ['E', side, 'W']);
    for (let f = 0; f < 3; f++) for (const s of f < 2 ? [2.4, 5.8, 11, 14.4] : [2.6, 8, 13.4]) {
      K.face('trim', far, side, s - 0.7, s + 0.7, 0.07, yF(f) + FLOOR_H * 0.26, yF(f) + FLOOR_H * 0.78);
      K.face('glass:lib', far, side, s - 0.55, s + 0.55, 0.1, yF(f) + FLOOR_H * 0.3, yF(f) + FLOOR_H * 0.74);
    }
    for (let f = 0; f < 3; f++) for (const s of [2.8, 7]) {
      K.face('trim', far, 'E', s - 0.7, s + 0.7, 0.07, yF(f) + FLOOR_H * 0.26, yF(f) + FLOOR_H * 0.78);
      K.face('glass:lib', far, 'E', s - 0.55, s + 0.55, 0.1, yF(f) + FLOOR_H * 0.3, yF(f) + FLOOR_H * 0.74);
    }
    for (let f = 0; f < 3; f++) for (let i = 0; i < 5; i++) K.face('glass:lib', near, 'W', 2 + i * 3.4, 3.4 + i * 3.4, 0.07, yF(f) + FLOOR_H * 0.3, yF(f) + FLOOR_H * 0.74);
  }

  // ── 屋頂 ──
  const yR = yF(FL);
  // 北邊一籠冷氣主機：藍色水管圍一圈，裡面白色主機、兩座鋼架
  for (const [p, q] of [[[-43, -13.6], [-17, -13.6]], [[-43, -7], [-17, -7]], [[-43, -13.6], [-43, -7]], [[-17, -13.6], [-17, -7]]] as Array<[P2, P2]>) tube(A('steel:blue'), K.at(p[0], p[1], yR + 0.07), K.at(q[0], q[1], yR + 0.07), 0.022, 0.022, 6);
  for (const [a, b] of [[-41, -12], [-41, -9], [-37.6, -12], [-37.6, -9], [-34.6, -12], [-34.6, -9]]) block(A('wall:white'), K.box([a - 1.1, a + 1.1, b - 1.1, b + 1.1]), yR, yR + 0.22, 0);
  for (const a of [-28.6, -21]) {
    for (const [da, db] of [[-1.6, -2.6], [1.6, -2.6], [-1.6, 2.6], [1.6, 2.6]]) tube(A('steel:light'), K.at(a + da, -10.4 + db, yR), K.at(a + da, -10.4 + db, yR + 0.34), 0.016, 0.016, 5);
    for (const [p, q] of [[[-1.6, -2.6], [1.6, 2.6]], [[1.6, -2.6], [-1.6, 2.6]], [[-1.6, -2.6], [1.6, -2.6]], [[-1.6, 2.6], [1.6, 2.6]], [[-1.6, -2.6], [-1.6, 2.6]], [[1.6, -2.6], [1.6, 2.6]]]) tube(A('steel:light'), K.at(a + p[0], -10.4 + p[1], yR + 0.34), K.at(a + q[0], -10.4 + q[1], yR + 0.34), 0.016, 0.016, 5);
    block(A('band:grey'), K.box([a - 1.2, a + 1.2, -12.2, -8.6]), yR, yR + 0.2, 0);
  }
  // 白色大水管：沿西側南北一整條，往東兩條橫的
  tube(A('wall:white'), K.at(-40, -13.6, yR + 0.1), K.at(-40, 15.4, yR + 0.1), 0.045, 0.045, 8);
  for (const b of [-1.6, 2.6]) tube(A('wall:white'), K.at(-44.6, b, yR + 0.09), K.at(-26, b, yR + 0.09), 0.026, 0.026, 6);
  // 七座白色圓碟（碟面朝南）
  const tilt = 0.75, ax: V3 = [0, Math.sin(tilt), Math.cos(tilt)];
  for (const [da, db] of [[-42.3, 1], [-38, 1], [-34, 1.4], [-42.3, 5.2], [-38.1, 5.1], [-41.8, -3.1], [-25.9, -2.6]]) {
    const p = K.at(da, db, yR), r = 0.14, y = p[1] + 0.26;
    tube(A('pole'), [p[0], p[1], p[2]], [p[0], y - 0.05, p[2]], 0.022, 0.022, 6);
    const c: V3 = [p[0], y, p[2]], N = 18, up: V3 = [0, ax[2], -ax[1]];
    const at = (t: number, k: number, d: number): V3 => { const s = Math.cos(t) * r * k, q = Math.sin(t) * r * k; return [c[0] + s + ax[0] * d, c[1] + up[1] * q + ax[1] * d, c[2] + up[2] * q + ax[2] * d]; };
    for (let j = 0; j < N; j++) {
      const t0 = (j / N) * Math.PI * 2, t1 = ((j + 1) / N) * Math.PI * 2, o = at(0, 0, -0.045);
      quad(A('wall:white'), [at(t0, 1, 0.02), at(t1, 1, 0.02), o, o], ax);
      quad(A('band:grey'), [at(t0, 1, 0.02), at(t1, 1, 0.02), o, o], [-ax[0], -ax[1], -ax[2]]);
    }
    tube(A('pole'), at(0, 0, -0.03), at(0, 0, 0.12), 0.008, 0.008, 5);
  }
  return K.top();
}
