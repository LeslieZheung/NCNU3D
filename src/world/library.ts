// 圖書資訊大樓（2026-12-22 使用者：照人文學院的方式，按現實空拍重劃；轉角都是直角，不要圓弧收邊）。
// 依據：Google 地圖空拍全景（2025/1，正面）、街景（2026/10 南側下沉廣場、2025/3 西側機車道）。
//  - 灰白混凝土框架，左右對稱：中央一整片橫條玻璃，兩旁各一座高一階的塔；左右兩翼往前凸，兩端各一座塔頭（挑出的平簷、上面一圈空心矮框）
//  - 兩翼立面：頂樓「方窗、斜撐、兩道細窗、斜撐、方窗」（斜撐合起來是 V 字）；三、四樓是一根根直柱夾細長直窗；
//    一、二樓紅磚牆退在後面，前面一排高柱頂著一片片折板（∧∧∧∧）雨庇
//  - 屋頂：深灰平頂，兩座屋頂小屋（南邊有頂、北邊只剩框）、冷氣主機、六座衛星接收器；沒有太陽能板
//  - 南北兩端後面各一塊三層樓的矮樓：下面兩層紅磚、上面一層灰白，轉角一座塔頭
// 正門的大雨庇、階梯、廣場照 2026-12-09 使用者附的街景，在 buildingGeometry 的 libraryFront。
// 局部座標（公尺，已含 1.14 倍放大）：原點＝正面中央退進去那面牆的中點；a 往東（正面）、b 往南。
import type { P2 } from '../lib/geo';
import { block, capPoly, FLOOR_H, quad, tube, type V3 } from './buildingGeometry';
import { frame, makeKit, type Box, type KitCtx, type Side } from './campusKit';

export function buildLibrary(ctx: KitCtx): number {
  const { A, baseY, footY } = ctx;
  const K = makeKit(ctx, frame([-310.2, -96.63], 6.6));
  const { yF } = K;
  const S = 'wall:stone' as const, FL = 5;

  /** 灰白混凝土量體；red＝下面幾層是紅磚 */
  const mass = (bx: Box, floors: number, red = 0) => {
    const y1 = yF(floors);
    if (red) block(A('wall:coral'), K.box(bx), footY, yF(red), 0);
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
      K.face(red ? 'wall:coral' : 'shadow', bx, s, L / 2 - w, L / 2 + w, 0.08, y + h * 0.18, y + h * 0.72);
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
  /** 一、二樓：紅磚牆＋方窗，前面一排高柱頂著折板雨庇（中間幾片 ∧、兩端平的） */
  const colonnade = (bx: Box, side: Side, D: number, folds: number, s0 = 0, s1 = K.lenOf(bx, side)) => {
    const y1 = yF(2) - 0.05, P = (s: number, o: number, y: number): V3 => { const q = K.onWall(bx, side, s, o); return K.at(q[0], q[1], y); };
    const L = s1 - s0, d = K.dirOf(side), e: P2 = side === 'E' || side === 'W' ? K.dirOf('S') : K.dirOf('E');
    K.face('wall:coral', bx, side, s0, s1, 0.05, footY, y1);
    const n = Math.max(3, Math.round(L / 4.4));
    for (let f = 0; f < 2; f++) for (let i = 0; i < n; i++) {
      const s = s0 + (L * (i + 0.5)) / n, y = yF(f);
      K.face('trim', bx, side, s - 1.05, s + 1.05, 0.09, y + FLOOR_H * 0.24, y + FLOOR_H * 0.78);
      K.face('glass:lib', bx, side, s - 0.9, s + 0.9, 0.13, y + FLOOR_H * 0.28, y + FLOOR_H * 0.74);
      K.face('trim', bx, side, s - 0.05, s + 0.05, 0.15, y + FLOOR_H * 0.28, y + FLOOR_H * 0.74);
    }
    // 柱子：每個開間兩根靠在一起
    for (let i = 0; i <= n; i++) for (const k of i === 0 ? [0.4] : i === n ? [-0.4] : [-0.55, 0.55]) {
      const s = s0 + (L * i) / n + k;
      K.wallBlock('wall:white', bx, side, s - 0.3, s + 0.3, D - 0.7, D - 0.1, footY, y1, 0);
    }
    K.wallBlock('wall:white', bx, side, s0 - 0.3, s1 + 0.3, D - 0.8, D, y1 - 0.09, y1 + 0.02, 0);
    // 折板
    const w = (L * 0.72) / folds, f0 = s0 + L * 0.14, h = 0.24, yb = y1 + 0.02, sl = h / (w * 0.05);
    for (const [q0, q1] of [[s0 - 0.5, f0], [f0 + w * folds, s1 + 0.5]]) K.wallBlock('wall:white', bx, side, q0, q1, 0, D + 0.4, yb, yb + 0.07, 0);
    for (let i = 0; i < folds; i++) {
      const c0 = f0 + w * i, c1 = c0 + w, m = (c0 + c1) / 2, O = D + 0.5;
      quad(A('wall:white'), [P(c0, 0, yb), P(c0, O, yb), P(m, O, yb + h), P(m, 0, yb + h)], [-e[0] * sl, 1, -e[1] * sl]);
      quad(A('wall:white'), [P(c1, 0, yb), P(c1, O, yb), P(m, O, yb + h), P(m, 0, yb + h)], [e[0] * sl, 1, e[1] * sl]);
      quad(A('wall:white'), [P(c0, 0, yb - 0.03), P(c0, O, yb - 0.03), P(m, O, yb + h - 0.03), P(m, 0, yb + h - 0.03)], [e[0] * sl, -1, e[1] * sl]);
      quad(A('wall:white'), [P(c1, 0, yb - 0.03), P(c1, O, yb - 0.03), P(m, O, yb + h - 0.03), P(m, 0, yb + h - 0.03)], [-e[0] * sl, -1, -e[1] * sl]);
      quad(A('shadow'), [P(c0 + w * 0.2, O - 0.35, yb), P(c1 - w * 0.2, O - 0.35, yb), P(m, O - 0.35, yb + h * 0.6), P(m, O - 0.35, yb + h * 0.6)], [d[0], 0, d[1]]);
      for (const [x0, x1, y0, yy] of [[c0, m, yb, yb + h], [m, c1, yb + h, yb]]) tube(A('wall:white'), P(x0, O, y0), P(x1, O, yy), 0.022, 0.022, 5);
      tube(A('wall:white'), P(m, 0, yb + h), P(m, O, yb + h), 0.02, 0.02, 5);
    }
  };

  // ── 主體 ──
  const main: Box = [-59.7, 0, -37.7, 44.5];
  mass(main, FL);
  parapet(main, FL, ['N', 'S', 'W', 'E']);

  // ── 正面左右兩翼（完全對稱）──
  for (const m of [-1, 1] as const) {
    const wing: Box = m < 0 ? [-1, 5.9, -37.7, -15.3] : [-1, 5.9, 15.3, 37.7];
    mass(wing, FL);
    parapet(wing, FL, ['E'], 0.1);
    colonnade(wing, 'E', 3.3, 4);
    fins(wing, 'E', 2.6, 19.8, 10, yF(2) + 0.32, yF(4) - 0.08);
    topBand(wing, 'E', 1, 21.4);
    for (const b of [wing[2] - 0.35, wing[3] - 3.95]) head([1.9, 6.2, b, b + 4.3], yF(FL), 0.34, ['E', m < 0 ? 'N' : 'S', 'W']);
    // 外側後面再一座塔頭（往外、往後退一階）
    head(m < 0 ? [-9, -4.6, -37.9, -33.4] : [-4.4, 0.1, 39.9, 44.6], yF(FL), 0.3, ['E', m < 0 ? 'N' : 'S', 'W']);
    // 中央兩旁高一階的塔
    const tw: Box = m < 0 ? [-6.2, 1.1, -15.3, -9.3] : [-6.2, 1.1, 9.3, 15.3];
    block(A(S), K.box(tw), footY, yF(FL) + 0.2, 0);
    louvres(tw, 'E', m < 0 ? 0.9 : 0.6, m < 0 ? 5.4 : 5.1, yF(1), yF(FL) - 0.2);
    for (const f of [2, 3, 4]) K.wallBlock(S, tw, 'E', 0, 6, 0, 0.45, yF(f) - 0.05, yF(f) + 0.05, 0);
    head(tw, yF(FL) + 0.2, 0.36, ['E', 'W', m < 0 ? 'S' : 'N'], true);
    // 塔的正面還有一個開口
    K.face('shadow', tw, 'E', m < 0 ? 3.9 : 0.8, m < 0 ? 5.2 : 2.1, 0.1, yF(FL) + 0.24, yF(FL) + 0.46);
  }

  // ── 中央：三大片橫條玻璃，中間柱子一路到頂，二、三樓之間一道厚樓板 ──
  const mid: Box = [-3, 0.2, -9.3, 9.3];
  for (const [s0, s1] of [[0.6, 4.6], [5.6, 13], [14, 18]]) {
    louvres(mid, 'E', s0, s1, yF(3) + 0.06, yF(FL) - 0.24);
    louvres(mid, 'E', s0, s1, yF(1) + 0.1, yF(3) - 0.08);
  }
  for (const s of [0.1, 5.1, 13.5, 18.5]) K.wallBlock(S, mid, 'E', s - 0.42, s + 0.42, 0, 0.75, footY, yF(FL), 0);
  K.wallBlock(S, mid, 'E', 0, 18.6, 0, 0.6, yF(3) - 0.07, yF(3) + 0.06, 0);
  K.wallBlock(S, mid, 'E', 0, 18.6, 0, 1, yF(FL) - 0.22, yF(FL) + 0.12, 0);
  K.face('glass:lib', mid, 'E', 1, 17.6, 0.14, baseY + 0.24, yF(1) - 0.08);

  // ── 南北兩側的長牆：東段一、二樓也有柱廊；三、四樓直柱細窗；頂樓橫長開口 ──
  for (const side of ['N', 'S'] as const) {
    const L0 = 27, L1 = 58.6, y0 = yF(2) + 0.32; // s 從西端量；西段被後面的矮樓擋住
    fins(main, side, L0, L1, 15, y0, yF(4) - 0.08);
    const n = 6, w = (L1 - L0) / n;
    for (let i = 0; i < n; i++) {
      K.face(i % 3 === 2 ? 'glass:lib' : 'shadow', main, side, L0 + w * i + 0.5, L0 + w * (i + 1) - 0.5, 0.06, yF(4) + 0.18, yF(FL) - 0.14);
      K.wallBlock(S, main, side, L0 + w * i + 0.5, L0 + w * (i + 1) - 0.5, 0, 0.3, yF(4) + 0.26, yF(4) + 0.29, 0);
    }
    colonnade(main, side, 1.5, 5, 30, 59.7);
    // 矮樓上方露出來的西段：一道道直窗
    fins(main, side, 2, L0 - 1.5, 8, yF(3) + 0.25, yF(FL) - 0.3);
  }

  // ── 西側（後面，靠機車道）：兩端灰白＋紅磚的樓梯塔，中間兩層樓高的大玻璃、二樓露臺 ──
  {
    const L = K.lenOf(main, 'W');
    fins(main, 'W', 26, L - 22, 12, yF(2) + 0.3, yF(FL) - 0.2);
    fins(main, 'W', 3, 15, 5, yF(1), yF(FL) - 0.3);
    fins(main, 'W', L - 12, L - 2, 5, yF(1), yF(FL) - 0.3);
    for (const [b0, b1] of [[-21, -13.4], [24.4, 32]]) {
      const t: Box = [-63, -58, b0, b1];
      mass(t, FL + 0.55, 3);
      for (let f = 0; f < FL; f++) K.face('glass:lib', t, 'W', 3.4, 4.2, 0.06, yF(f) + FLOOR_H * 0.35, yF(f) + FLOOR_H * 0.7);
      K.wallBlock(S, t, 'W', 0, 7.6, -5, 0.2, yF(FL + 0.55), yF(FL + 0.55) + 0.06, 0);
    }
    const pod: Box = [-65.5, -59, -12, 22];
    mass(pod, 2);
    for (let i = 0; i < 5; i++) K.face('glass:lib', pod, 'W', 2 + i * 6.4, 6.6 + i * 6.4, 0.06, baseY + 0.3, yF(2) - 0.2);
    for (let i = 0; i <= 17; i++) tube(A('steel:light'), K.at(pod[0] + 0.3, pod[2] + i * 2, yF(2)), K.at(pod[0] + 0.3, pod[2] + i * 2, yF(2) + 0.17), 0.01, 0.01, 4);
    for (const h of [0.09, 0.17]) tube(A('steel:light'), K.at(pod[0] + 0.3, pod[2], yF(2) + h), K.at(pod[0] + 0.3, pod[3], yF(2) + h), 0.01, 0.01, 4);
  }

  // ── 南北兩端後面的三層矮樓：紅磚兩層＋灰白一層，轉角塔頭 ──
  for (const m of [-1, 1] as const) {
    const side: Side = m < 0 ? 'N' : 'S';
    const near: Box = m < 0 ? [-59.9, -34.4, -50.6, -37.5] : [-59.5, -36.7, 44.3, 51.7];
    const far: Box = m < 0 ? [-50, -30.3, -62, -50.4] : [-49.9, -31.6, 44.3, 62.8];
    mass(near, 3, 1.9);
    mass(far, 3, 1.9);
    for (const bx of [near, far]) {
      parapet(bx, 3, ['N', 'S', 'E', 'W'], 0.08);
      K.wallBlock(S, bx, side, 0, K.lenOf(bx, side), 0, 0.12, yF(1.9) - 0.03, yF(1.9) + 0.03, 0);
    }
    head(m < 0 ? [far[1] - 5, far[1] + 0.2, far[2] - 0.2, far[2] + 5] : [far[1] - 5, far[1] + 0.2, far[3] - 5, far[3] + 0.2], yF(3), 0.36, ['E', side, 'W']);
    for (let f = 0; f < 3; f++) for (const s of f < 2 ? [2.6, 6.4, 12, 16] : [3, 9, 15]) {
      K.face('trim', far, side, s - 0.7, s + 0.7, 0.07, yF(f) + FLOOR_H * 0.26, yF(f) + FLOOR_H * 0.78);
      K.face('glass:lib', far, side, s - 0.55, s + 0.55, 0.1, yF(f) + FLOOR_H * 0.3, yF(f) + FLOOR_H * 0.74);
    }
    for (let f = 0; f < 3; f++) for (const s of [3, 7.6]) {
      K.face('trim', far, 'E', s - 0.7, s + 0.7, 0.07, yF(f) + FLOOR_H * 0.26, yF(f) + FLOOR_H * 0.78);
      K.face('glass:lib', far, 'E', s - 0.55, s + 0.55, 0.1, yF(f) + FLOOR_H * 0.3, yF(f) + FLOOR_H * 0.74);
    }
    for (let f = 0; f < 3; f++) for (let i = 0; i < 3; i++) K.face('glass:lib', near, 'W', 2 + i * 2.4, 3.2 + i * 2.4, 0.07, yF(f) + FLOOR_H * 0.3, yF(f) + FLOOR_H * 0.74);
  }

  // ── 屋頂 ──
  const yR = yF(FL);
  // 南邊那座：兩層高的小屋＋平簷；北邊那座：只剩框架，中間空的
  {
    const s: Box = [-37, -29.5, 13, 21], n: Box = [-37, -29.5, -21, -13];
    block(A(S), K.box(s), yR, yR + 0.95, 0);
    for (const sd of ['E', 'N', 'S', 'W'] as const) { K.face('shadow', s, sd, 1.2, 3, 0.06, yR + 0.55, yR + 0.8); K.face('shadow', s, sd, 4.6, 6.2, 0.06, yR + 0.55, yR + 0.8); }
    block(A(S), K.box(s, 0.11), yR + 0.95, yR + 1.03, 0);
    capPoly(A('roof:deck'), K.box(s, 0.05), yR + 1.036);
    block(A(S), K.box(n), yR, yR + 0.6, 0);
    capPoly(A('roof:deck'), K.box(n, -0.02), yR + 0.606);
    for (const [a, b] of [[n[0], n[2]], [n[1] - 1, n[2]], [n[0], n[3] - 1], [n[1] - 1, n[3] - 1]]) block(A(S), K.box([a, a + 1, b, b + 1]), yR + 0.6, yR + 0.95, 0);
    for (const q of [[n[0], n[1], n[2], n[2] + 1.1], [n[0], n[1], n[3] - 1.1, n[3]], [n[0], n[0] + 1.1, n[2] + 1.1, n[3] - 1.1], [n[1] - 1.1, n[1], n[2] + 1.1, n[3] - 1.1]] as Box[]) block(A(S), K.box(q, 0.04), yR + 0.95, yR + 1.07, 0);
    K.raise(yR + 1.07);
  }
  // 冷氣主機、管線（北邊）
  for (let i = 0; i < 4; i++) block(A('roof:metal'), K.box([-20 + i * 3.4, -17.4 + i * 3.4, -11, -7]), yR, yR + 0.24, 0);
  for (const b of [-6, -5.3]) tube(A('band:grey'), K.at(-27, b, yR + 0.08), K.at(-6, b, yR + 0.08), 0.03, 0.03, 6);
  // 一條條低矮的天窗、六座衛星接收器（碟面朝南）
  for (let i = 0; i < 4; i++) block(A('shadow'), K.box([-14 + i * 2.6, -12.8 + i * 2.6, -1, 6]), yR, yR + 0.05, 0);
  const tilt = 0.75, ax: V3 = [0, Math.sin(tilt), Math.cos(tilt)];
  for (let i = 0; i < 6; i++) {
    const p = K.at(-25 + (i % 2) * 4.6, -2 + Math.floor(i / 2) * 5.4, yR), r = 0.17, y = p[1] + 0.26;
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
