// 人文學院西側與四周（2026-12-22 使用者附 2026/10 環景：「靠外側單獨走廊，沒有再加屋簷，只有一樓」；四面照街景逐面核對）：
//  - 大門進來一整片淺灰地磚中庭，白色長條把它分成一格一格，跟大門、走廊、外面的草地同一個高度
//  - 外側走廊：L 形、只有一層樓。兩排方柱（柱腳深灰）、水泥橫樑，兩側一道窄窄的灰瓦邊；平頂鋪紅磚、一圈細欄杆，上面沒有屋頂。
//    北端、西南角各一道露天樓梯上平頂；走廊北端一道矮牆接到大門柱子
//  - 主樓往中庭凸出一塊圓弧形的平台：下面黃色橫紋磚牆、一扇灰門，上面水泥護牆、欄杆
//  - 走廊南端外面：兩組高聳的圓柱（頂上白球）用橫樑連起來、一座滿是洞的黑石雕塑、灰磚廣場、花台、一道灰瓦矮屋
//  - 東側：人字鋪紅磚廣場、灰石板條、綠籬、黑色矮路燈
import type { P2 } from '../lib/geo';
import { plate, quad, type V3 } from './buildingGeometry';
import { HUM_O, HUM_PASSAGE, HUM_TERRACE, humAt } from './campusExtras';
import { type Box } from './campusKit';
import { makeProps, PropMeshes } from './propsKit';

const DEG = 8.235;
const COLORS = {
  floor: '#D2D1CC', strip: '#F5F3EE', conc: '#C9C7C1', foot: '#8F9090', slate: '#8E9598', rib: '#7B8286', deck: '#D08A63', seam: '#B97652',
  steel: '#C5CCCF', wall: '#D9C08C', line: '#B99C63', dark: '#35383D', door: '#9A9B98', paver: '#B4B2AC', paver2: '#8F8D89', ball: '#F4F3EF',
  stone: '#33363A', hole: '#17191C', plant: '#5E9A48', flower: '#C78FB8', brick: '#C79C86', slab: '#A9ABA9', lamp: '#2C2F33', glow: '#FFF3D0', white: '#F2F1EC', sign: '#F1C232', glass: '#5E8EA6', cap: '#B8654F', green: '#7DB79A',
};

/** 中庭地磚的高度：取範圍裡最高的地面再高一點 */
function levelOf(gy: (x: number, z: number) => number, [a0, a1, b0, b1]: readonly number[]) {
  let y = -Infinity;
  for (let a = a0; a <= a1; a += 2) for (let b = b0; b <= b1; b += 2) y = Math.max(y, gy(...humAt(a, b)));
  return y + 0.02;
}

function build() {
  const S = makeProps(COLORS), [pa0, pa1, pb0, pb1] = HUM_PASSAGE;
  const Y = Math.max(levelOf(S.gy, [-24, pa1, pb0, pb1]), S.gy(...humAt(-7, 0)) + 0.045);
  const k = S.at(HUM_O, DEG, Y);
  /** 平面上的一塊顏色 */
  const flat = (c: keyof typeof COLORS, a0: number, a1: number, b0: number, b1: number, y: number) => quad(S.A(c), [k.at(a0, b0, Y + y), k.at(a1, b0, Y + y), k.at(a1, b1, Y + y), k.at(a0, b1, Y + y)], [0, 1, 0]);
  /** 細欄杆：兩道橫桿＋立柱 */
  const rail = (pts: P2[], y: number, h = 0.13) => {
    for (let i = 1; i < pts.length; i++) {
      const [p, q] = [pts[i - 1], pts[i]], m = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 1.8));
      for (const t of [0.5, 1]) k.rod('steel', [p[0], p[1], y + h * t], [q[0], q[1], y + h * t], t === 1 ? 0.0085 : 0.006, 5);
      for (let j = 0; j <= m; j++) { const t = j / m, a = p[0] + (q[0] - p[0]) * t, b = p[1] + (q[1] - p[1]) * t; k.rod('steel', [a, b, y - 0.02], [a, b, y + h], 0.007, 4); }
    }
  };

  // ── 中庭地磚：淺灰底、白色長條（兩側各兩道，中間每 9 公尺一道） ──
  k.bx('floor', [pa0, pa1, pb0, pb1], -0.4, 0); k.bx('floor', [pa0 - 8, pa0 + 0.1, 8.6, 58.4], -0.4, 0);
  for (const a of [pa0 + 0.4, pa0 + 3.2, pa1 - 5.4, pa1 - 0.4]) flat('strip', a - 0.45, a + 0.45, pb0, 52, 0.004);
  for (let b = pb0 + 0.5; b < 52; b += 9.2) flat('strip', pa0, pa1, b - 0.45, b + 0.45, 0.005);

  // ── 外側走廊 ──
  const T = 0.6, arm = [-21.4, -15.4] as const, N = 11, bA = 9.4, bB = 57.6;
  const col = (a: number, b: number) => { k.bx('conc', [a - 0.42, a + 0.42, b - 0.42, b + 0.42], 0, T - 0.08); k.bx('foot', [a - 0.44, a + 0.44, b - 0.44, b + 0.44], -0.3, 0.12); };
  for (let i = 0; i <= N; i++) for (const a of arm) { const b = bA + ((bB - bA) * i) / N; if (a > -16 && b > 53.6 && b < 57) continue; col(a, b); }
  for (let i = 1; i <= 5; i++) for (const b of [52.8, 57.6]) col(-15.4 + i * 3.5, b);
  const beam = (bx: Box) => k.bx('conc', bx, T - 0.13, T - 0.01);
  for (const a of arm) beam([a - 0.36, a + 0.36, bA - 0.4, a > -16 ? 53.2 : bB + 0.4]);
  for (const b of [52.8, 57.6]) beam([b < 55 ? -15.8 : -21.8, 4.2, b - 0.36, b + 0.36]);
  // 平頂：水泥板＋紅磚地
  const roofs: Box[] = [[-21.9, -14.9, bA - 0.6, 58.1], [-14.9, 4.2, 52.3, 58.1]];
  for (const r of roofs) { k.bx('conc', r, T - 0.02, T + 0.05); k.bx('deck', [r[0] + 0.35, r[1] - (r[1] < 0 ? 0.35 : 0), r[2] + 0.35, r[3] - 0.35], T + 0.05, T + 0.058); }
  k.bx('deck', [-15.4, -14.4, 52.65, 57.75], T + 0.05, T + 0.058);
  for (let b = bA + 1.5; b < 57.5; b += 2) flat('seam', -21.5, -15.3, b - 0.05, b + 0.05, T + 0.061);
  for (let a = -13; a < 4; a += 2) flat('seam', a - 0.05, a + 0.05, 52.7, 57.7, T + 0.061);
  // 兩側的窄瓦邊（外側寬一點），往外斜
  const eave = (p: P2, q: P2, o: P2) => {
    const y0 = Y + T + 0.05, y1 = Y + T - 0.03, up: V3 = [0, 1, 0];
    const P = (t: number, d: number, y: number): V3 => k.at(p[0] + (q[0] - p[0]) * t + o[0] * d, p[1] + (q[1] - p[1]) * t + o[1] * d, y);
    quad(S.A('slate'), [P(0, 0, y0), P(1, 0, y0), P(1, 1, y1), P(0, 1, y1)], up);
    quad(S.A('conc'), [P(0, 0, y1 - 0.02), P(1, 0, y1 - 0.02), P(1, 1, y1 - 0.02), P(0, 1, y1 - 0.02)], [0, -1, 0]);
    const d = Math.hypot(o[0], o[1]), nn = k.at(o[0] / d, o[1] / d, 0), z = k.at(0, 0, 0), out: V3 = [nn[0] - z[0], 0, nn[2] - z[2]];
    quad(S.A('rib'), [P(0, 1, y1 - 0.02), P(1, 1, y1 - 0.02), P(1, 1, y1), P(0, 1, y1)], out);
    const m = Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 1.1);
    for (let i = 0; i <= m; i++) { const u = P(i / m, 0, y0 + 0.003), v = P(i / m, 1, y1 + 0.003); quad(S.A('rib'), [u, [u[0] + 0.012, u[1], u[2] + 0.012], [v[0] + 0.012, v[1], v[2] + 0.012], v], up); }
  };
  eave([-21.9, bA - 0.6], [-21.9, 58.1], [-1.5, 0]);
  eave([-14.9, bA - 0.6], [-14.9, 52.3], [1, 0]);
  eave([-14.9, 52.3], [4.2, 52.3], [0, -1]);
  eave([-15, 58.1], [4.2, 58.1], [0, 1.4]);
  // 平頂的欄杆（樓梯口留開）
  rail([[-21.7, 11.6], [-21.7, 54.4]], T + 0.05);
  rail([[-21.7, bA - 0.45], [-15.1, bA - 0.45], [-15.1, 52.45], [4, 52.45]], T + 0.05);
  rail([[-21.7, 57.95], [4, 57.95]], T + 0.05);
  // 北端第一格是矮牆；再一道矮牆往北接到大門的柱子
  k.bx('conc', [-15.65, -15.15, bA, bA + 4.4], 0, 0.13); k.bx('foot', [-15.7, -15.1, bA, bA + 4.4], 0, 0.1);
  k.bx('conc', [-21.4, -15.4, bA - 0.3, bA + 0.2], 0, 0.13);
  k.bx('conc', [-15.1, -14.5, 0.6, bA], -0.35, 0.15); k.bx('foot', [-15.16, -14.44, 0.5, bA], -0.35, 0.09);
  /** 露天樓梯：從平頂往外（西）下半層，轉角平台，再轉向下到地面 */
  const stairs = (b: number, dir: 1 | -1) => {
    const w = 1.9, b0 = b, b1 = b + w, top = T + 0.05, half = top * 0.5, S1 = 6;
    for (let i = 0; i < S1; i++) k.bx('conc', [-23.4 - (i + 1) * 0.55, -23.4 - i * 0.55, b0, b1], top - ((i + 1) * (top - half)) / S1 - 0.09, top - ((i + 1) * (top - half)) / S1);
    k.bx('conc', [-23.5, -21.6, b0, b1], top - 0.07, top);
    k.bx('conc', [-28.6, -26.7, b0, b1], half - 0.08, half);
    k.bx('conc', [-28, -27.3, b0 + 0.6, b1 - 0.6], -0.4, half);
    for (let i = 0; i < S1; i++) {
      const s0 = dir > 0 ? b1 + i * 0.6 : b0 - (i + 1) * 0.6, y = half - ((i + 1) * half) / (S1 + 1);
      k.bx('conc', [-28.6, -26.7, s0, s0 + 0.6], Math.max(-0.35, y - 0.09), y);
    }
    const Lr = (p: [number, number, number], q: [number, number, number]) => { for (const d of [0.07, 0.14]) k.rod('steel', [p[0], p[1], p[2] + d], [q[0], q[1], q[2] + d], 0.007, 4); k.rod('steel', p, [p[0], p[1], p[2] + 0.14], 0.007, 4); k.rod('steel', q, [q[0], q[1], q[2] + 0.14], 0.007, 4); };
    for (const s of [b0 + 0.1, b1 - 0.1]) Lr([-23.4, s, top], [-26.7, s, half]);
    Lr([-28.5, b0 + 0.1, half], [-28.5, b1 - 0.1, half]);
    for (const a of [-28.5, -26.8]) Lr(dir > 0 ? [a, b1, half] : [a, b0, half], dir > 0 ? [a, b1 + 3.6, 0] : [a, b0 - 3.6, 0]);
  };
  stairs(bA - 0.4, 1);
  stairs(55.4, -1);
  k.bx('foot', [-26, -24.3, 14.6, 16.4], -0.3, 0.15); // 樓梯旁一座水泥方墩

  // ── 主樓往中庭凸出的圓弧平台 ──
  {
    const c: P2 = [6.3, 39.3], R = 9.2, M0 = Math.PI - 1.36, M1 = Math.PI + 1.36, seg = 26, up = 0.66;
    const P = (t: number, r: number, y: number): V3 => k.at(c[0] + Math.cos(t) * r, c[1] + Math.sin(t) * r, Y + y);
    const ring = (col0: keyof typeof COLORS, r: number, y0: number, y1: number, s0 = 0, s1 = 1) => {
      for (let i = 0; i < seg; i++) {
        const t0 = M0 + (M1 - M0) * (s0 + ((s1 - s0) * i) / seg), t1 = M0 + (M1 - M0) * (s0 + ((s1 - s0) * (i + 1)) / seg), m = (t0 + t1) / 2, o = k.at(Math.cos(m), Math.sin(m), 0), z = k.at(0, 0, 0);
        quad(S.A(col0), [P(t0, r, y0), P(t1, r, y0), P(t1, r, y1), P(t0, r, y1)], [o[0] - z[0], 0, o[2] - z[2]]);
      }
    };
    const disc = (col0: keyof typeof COLORS, r: number, y: number) => { for (let i = 0; i < seg; i++) { const t0 = M0 + ((M1 - M0) * i) / seg, t1 = M0 + ((M1 - M0) * (i + 1)) / seg; quad(S.A(col0), [k.at(c[0], c[1], Y + y), P(t0, r, y), P(t1, r, y), k.at(c[0], c[1], Y + y)], [0, 1, 0]); } };
    ring('foot', R + 0.08, -0.3, 0.12); disc('foot', R + 0.08, 0.12);
    ring('wall', R, 0.1, 0.42);
    for (let y = 0.15; y < 0.4; y += 0.042) ring('line', R + 0.03, y, y + 0.008);
    ring('conc', R + 0.22, 0.42, 0.46); disc('conc', R + 0.22, 0.46);
    ring('conc', R + 0.05, 0.46, up); disc('conc', R + 0.05, up);
    disc('paver', R - 0.4, up + 0.004);
    for (const d of [0.055, 0.11, 0.16]) for (let i = 0; i < seg; i++) { const a = (t: number): [number, number, number] => [c[0] + Math.cos(t) * (R - 0.15), c[1] + Math.sin(t) * (R - 0.15), up + d]; k.rod('steel', a(M0 + ((M1 - M0) * i) / seg), a(M0 + ((M1 - M0) * (i + 1)) / seg), 0.007, 4); }
    for (let i = 0; i <= seg; i += 2) { const t = M0 + ((M1 - M0) * i) / seg, a = c[0] + Math.cos(t) * (R - 0.15), b = c[1] + Math.sin(t) * (R - 0.15); k.rod('steel', [a, b, up], [a, b, up + 0.16], 0.008, 4); }
    ring('conc', R + 0.1, 0, 0.37, 0.7, 0.86); ring('door', R + 0.14, 0, 0.34, 0.72, 0.84); // 灰色鐵門、水泥門框
  }

  // ── 走廊南端外面：灰磚廣場 ──
  const [ta, tb, tc, td] = HUM_TERRACE;
  k.bx('conc', [ta, 4.2, tc - 0.6, 69.2], -0.55, -0.004); k.bx('conc', [ta, tb, 69.2, td], -0.55, -0.004);
  k.bx('paver', [ta + 0.4, 4.2, tc - 0.8, 69.3], -0.02, 0); k.bx('paver', [ta + 0.4, tb - 0.3, 69.3, td - 1.6], -0.02, 0);
  for (let a = ta + 2.4; a < tb - 1; a += 2.6) for (let b = 60; b < td - 3; b += 2.6) { // 深淺兩色的方格
    if (b < 70 && a > 2.4) continue;
    if ((Math.round((a - ta) / 2.6) + Math.round(b / 2.6)) % 2) flat('paver2', a - 0.85, a + 0.85, b - 0.85, b + 0.85, 0.004);
  }
  k.bx('conc', [ta - 0.25, ta + 0.25, 58.8, td + 0.6], -0.4, 0.13); // 西緣矮牆
  k.bx('conc', [tb - 0.4, tb, 70, td], -0.55, 0.13); k.bx('conc', [3.4, 13.8, 73.6, 74], 0, 0.09); // 東緣護牆、中間一道矮牆
  k.bx('sign', [ta - 0.32, ta - 0.26, 73.4, 74.2], 0, 0.11); // 小心高低差的黃色告示
  // 兩組圓柱：各 2×2 根，頂上白球；一人多高的地方有橫樑連起來
  const H = 1.95, by = 0.74, G = [-11.3, -8.6, 0.2, 2.9], B = [61.4, 63.9];
  for (const a of G) for (const b of B) {
    k.rod('conc', [a, b, 0.14], [a, b, H], 0.05, 16); k.rod('foot', [a, b, -0.2], [a, b, 0.14], 0.054, 16);
    k.rod('ball', [a, b, H], [a, b, H + 0.04], 0.044, 14); k.rod('ball', [a, b, H + 0.04], [a, b, H + 0.07], 0.028, 12);
  }
  for (const b of B) k.bx('conc', [-12, 3.6, b - 0.26, b + 0.26], by, by + 0.1);
  for (const a of G) k.bx('conc', [a - 0.24, a + 0.24, 60.9, 64.4], by - 0.03, by + 0.07);
  // 黑石雕塑：一塊大石頭，滿是方孔，一個拱門洞，頂上蓋一片石板
  {
    const s = S.at(humAt(-6.6, 71.4), DEG + 22, Y);
    s.bx('stone', [-1.15, 1.15, -0.85, 0.85], 0, 0.36);
    s.bx('stone', [-1.3, 1.3, -1, 1], 0.355, 0.4); s.bx('stone', [-0.9, 0.9, -0.7, 0.7], 0.4, 0.425);
    for (const [sd, L] of [['N', 2.3], ['S', 2.3], ['E', 1.7], ['W', 1.7]] as const) {
      const f: Box = [-1.15, 1.15, -0.85, 0.85];
      s.fc('hole', f, sd, L / 2 - 0.3, L / 2 + 0.3, 0.03, 0, 0.13);
      for (const [x, y] of [[0.3, 0.27], [0.62, 0.29], [0.95, 0.24], [0.4, 0.19], [0.84, 0.31], [0.2, 0.12], [0.88, 0.13]]) s.fc('hole', f, sd, L * x - 0.1, L * x + 0.1, 0.03, y, y + 0.026);
    }
  }
  // 南緣：一道灰瓦矮屋（面廣場是素面灰牆）、前面兩座大花台；再往南低一階的平台，南面朝停車場開窗
  k.bx('conc', [-13.4, tb + 1, td - 1.2, td], 0, 0.42); k.bx('foot', [-13.5, tb + 1.1, td - 1.3, td + 0.1], -0.5, 0.1);
  plate(S.A('slate'), [k.at(-14, td - 2, Y + 0.4), k.at(tb + 1.6, td - 2, Y + 0.4), k.at(tb + 1.6, td + 0.4, Y + 0.5), k.at(-14, td + 0.4, Y + 0.5)], 0.03);
  for (let a = -13.6; a < tb + 1.5; a += 1.1) k.rod('rib', [a, td - 2, 0.42], [a, td + 0.4, 0.52], 0.008, 4);
  for (const [a0, a1] of [[-12.6, -9.6], [-9, -6], [-5.4, -2.4], [-1.8, 1.2]]) {
    k.bx('foot', [a0, a1, td - 3.6, td - 1.6], 0, 0.13); k.bx('plant', [a0 + 0.15, a1 - 0.15, td - 3.45, td - 1.75], 0.12, 0.17);
    for (let i = 0; i < 6; i++) k.rod(i % 2 ? 'flower' : 'plant', [a0 + 0.4 + i * 0.44, td - 2.6 + ((i * 7) % 5) * 0.16, 0.16], [a0 + 0.4 + i * 0.44, td - 2.6 + ((i * 7) % 5) * 0.16, 0.21 + (i % 3) * 0.015], 0.02, 5);
  }
  {
    const low: Box = [-13.4, tb, td, 89], yL = -0.03;
    k.bx('conc', low, -0.7, yL); k.bx('paver', [low[0] + 0.3, low[1] - 0.3, td + 0.3, 88.6], yL - 0.01, yL + 0.004);
    for (let a = low[0] + 3; a < low[1]; a += 3) flat('conc', a - 0.1, a + 0.1, td + 0.4, 88.6, yL + 0.007);
    k.wallBlock('conc' as never, low, 'S', 0, low[1] - low[0], -0.3, 0.05, Y + yL - 0.01, Y + yL + 0.08, 0);
    k.wallBlock('cap' as never, low, 'S', 0, low[1] - low[0], -0.35, 0.1, Y + yL + 0.08, Y + yL + 0.11, 0);
    for (let s = 1.4; s < low[1] - low[0] - 4; s += 5.6) k.fc('glass', low, 'S', s, s + 4, 0.06, yL - 0.19, yL - 0.04);
    plate(S.A('green'), [k.at(tb, td, Y + yL + 0.12), k.at(tb + 3, td, Y + yL - 0.02), k.at(tb + 3, 89, Y + yL - 0.02), k.at(tb, 89, Y + yL + 0.12)], 0.02);
    for (const b of [td + 0.5, 88.5]) k.rod('white', [tb + 2.8, b, -0.6], [tb + 2.8, b, yL - 0.02], 0.02);
  }

  // ── 東側廣場：灰石板條、綠籬、黑色矮路燈、樹穴 ──
  {
    const e = (a: number, b: number) => S.gy(...humAt(a, b)) - Y + 0.05;
    const band = (p: P2, q: P2, w: number) => {
      const L = Math.hypot(q[0] - p[0], q[1] - p[1]), m = Math.ceil(L / 2), u: P2 = [(q[0] - p[0]) / L, (q[1] - p[1]) / L], o: P2 = [-u[1] * w, u[0] * w];
      for (let i = 0; i < m; i++) {
        const A: P2 = [p[0] + ((q[0] - p[0]) * i) / m, p[1] + ((q[1] - p[1]) * i) / m], C: P2 = [p[0] + ((q[0] - p[0]) * (i + 1)) / m, p[1] + ((q[1] - p[1]) * (i + 1)) / m];
        const V = (x: P2, s: number): V3 => { const a = x[0] + o[0] * s, b = x[1] + o[1] * s; return k.at(a, b, Y + e(a, b) + 0.008); };
        quad(S.A('slab'), [V(A, -1), V(C, -1), V(C, 1), V(A, 1)], [0, 1, 0]);
      }
    };
    band([88, -3], [88, 50], 0.6); band([96.4, -3], [96.4, 50], 0.6); band([79, 24], [101, 24], 0.7); band([88, 10], [101, 3], 0.5); band([88, 38], [101, 45], 0.5);
    for (const [a0, a1, b0, b1] of [[80.6, 82.4, 27.6, 33.2], [87.2, 88.8, 12, 19.4], [80.6, 82.4, 37, 42], [87.2, 88.8, 0, 6]]) { const y = e((a0 + a1) / 2, (b0 + b1) / 2); k.bx('plant', [a0, a1, b0, b1], y - 0.15, y + 0.13); }
    for (const [a, b] of [[80, 26.8], [89.6, 10], [97.4, 14], [97.4, 34], [80, 44]]) {
      const y = e(a, b);
      k.rod('lamp', [a, b, y - 0.05], [a, b, y + 0.05], 0.022, 8); k.rod('lamp', [a, b, y], [a, b, y + 0.44], 0.0095, 6);
      k.rod('glow', [a, b, y + 0.44], [a, b, y + 0.5], 0.024, 6); k.rod('lamp', [a, b, y + 0.5], [a, b, y + 0.525], 0.032, 6);
    }
  }
  return S.parts();
}

export const HumCourt = () => <PropMeshes build={build} />;
