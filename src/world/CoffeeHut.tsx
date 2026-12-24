// 咖啡塾：科技學院轉角的紅磚小屋與四周（2026-12-23 使用者附照片：「科技學院小角落那個房子重繪」「這位置在檢查」）。
// 照使用者的照片、2025/10 環景、2024/12 與 2026/12 空拍環景、2023 正射影像：
//  - 一層樓紅磚屋，四個角都切掉一刀，切角的磚牆往上收成一個尖；四面棕色斜屋面往內斜上去，中間是平的綠色屋頂（下凹一圈）
//  - 西面是門口：深色門、貼海報的磚柱、一大片開口（下半木板）、白色店名牌；西南切角掛一個白色大咖啡杯
//  - 南面素牆只有一根白色直管；北面冷氣室外機、小窗、圓形排風扇
//  - 大學路進來的灰色車道、路口的網狀線、路邊停車格、矮石緣、修剪成圓球的灌木、門口的陽傘與野餐桌、路口木柵圍起來的小亭子
import { useMemo } from 'react';
import * as THREE from 'three';
import { CLAY, M } from '../lib/config';
import type { P2 } from '../lib/geo';
import { drapePad } from './AreaPads';
import { quad, type V3 } from './buildingGeometry';
import { HUT, HUT_BAYS, HUT_DRIVE, HUT_KIOSK, HUT_PATHS, HUT_ROAD, HUT_ROAD_E, HUT_WALL } from './coffeeHutData';
import { makeProps, PropMeshes } from './propsKit';
import { signPlane, signTexture } from './TeachCourt';

const COLORS = {
  brick: '#A9473B', brickDark: '#7F342C', roof: '#8F7B66', rim: '#D3C8B2', well: '#6F685E', flat: '#86B565', worn: '#9B9F92', white: '#F2F0EA', dark: '#2F2B29', glass: '#3E4A4F',
  wood: '#9C7750', plank: '#7B5B3E', conc: '#B7B2A8', drive: '#A9A49B', asphalt: '#A9A2AF', line: '#F5F3EC', net: '#DCCB98', curb: '#8D897E', path: '#CFCBC1', earth: '#A98B5E',
  shrub: '#3E6E34', shrub2: '#57883F', pole: '#C9CCCB', red: '#B8424E', green: '#5B9A7C', beige: '#CDBFA4', steel: '#8A9094', fence: '#5A4637', booth: '#5E6468', orange: '#E8852F', coffee: '#5A3A26', poster: '#7FA48C',
};
type C = keyof typeof COLORS;

function build() {
  const P = makeProps(COLORS), { A } = P;
  const pad = (c: C, poly: P2[], lift: number) => drapePad(A(c), poly.map(([x, z]) => [x * M, z * M] as P2), lift, 0);

  // ── 地面：車道、人行道、路邊停車格（同一個高度上不重疊）──
  pad('drive', HUT_DRIVE, 0.05);
  HUT_PATHS.forEach((q) => pad('path', q, 0.05));
  pad('earth', [[-268.5, -345.8], [-264.5, -347.6], [-260.6, -346.2], [-262.4, -342.8], [-266, -341.6], [-269.4, -342.4]], 0.03);
  pad('earth', [[-261.6, -353.6], [-257.8, -354], [-255.6, -351.6], [-258.4, -350.2]], 0.03);
  const { inn, out, north, south, east, box } = HUT_BAYS;
  const strip = (F: { O: P2; deg: number }, s: 1 | -1, a0: number, a1: number, cells: number) => {
    const K = P.at(F.O, F.deg), R = (c: C, x0: number, x1: number, y0: number, y1: number, lift: number) => drapePad(A(c), ([[x0, y0], [x1, y0], [x1, y1], [x0, y1]] as P2[]).map(([a, b]) => K.xz(a, b)), lift, K.baseY);
    const lo = Math.min(s * inn, s * out), hi = Math.max(s * inn, s * out);
    R('asphalt', a0, a1, lo, hi, 0.078);
    R('line', a0, a1, s * out - 0.07 - s * 0.12, s * out + 0.07 - s * 0.12, 0.09);
    if (cells) for (let i = 0; i <= cells; i++) { const a = a0 + ((a1 - a0) * i) / cells; R('line', Math.max(a0, a - 0.07), Math.min(a1, a + 0.07), lo + 0.1, hi - 0.1, 0.0905); }
    return { K, R, lo, hi };
  };
  for (const [a0, a1, n] of north) strip(HUT_ROAD, -1, a0, a1, n);
  for (const [a0, a1, n] of south) strip(HUT_ROAD, 1, a0, a1, n);
  for (const [a0, a1, n] of east) strip(HUT_ROAD_E, -1, a0, a1, n);
  {
    // 車道口的網狀線
    const { K, lo, hi } = strip(HUT_ROAD, -1, box[0], box[1], 0), y = K.baseY + 0.091, w = 0.09, b0 = lo + 0.3, b1 = hi - 0.05, H = b1 - b0;
    const seg = (p: P2, q: P2) => { const L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, ox = (-(q[1] - p[1]) / L) * w, oz = ((q[0] - p[0]) / L) * w; quad(A('net'), [K.at(p[0] - ox, p[1] - oz, y), K.at(q[0] - ox, q[1] - oz, y), K.at(q[0] + ox, q[1] + oz, y), K.at(p[0] + ox, p[1] + oz, y)] as V3[], [0, 1, 0]); };
    for (let a = box[0] - H; a < box[1]; a += 1.17) for (const d of [1, -1]) {
      // 45 度斜線切在框裡
      const t0 = Math.max(0, (box[0] + 0.1 - a) / H), t1 = Math.min(1, (box[1] - 0.1 - a) / H);
      if (t1 - t0 > 0.05) seg([a + H * t0, d > 0 ? b0 + H * t0 : b1 - H * t0], [a + H * t1, d > 0 ? b0 + H * t1 : b1 - H * t1]);
    }
  }

  // ── 矮石緣、灌木、禁止停車牌 ──
  {
    const K = P.at(HUT_ROAD.O, HUT_ROAD.deg), b = -out - 0.36;
    const curb = (a0: number, a1: number) => { const n = Math.max(1, Math.round((a1 - a0) / 1.9)), L = (a1 - a0) / n; for (let i = 0; i < n; i++) K.bx('curb', [a0 + L * i + 0.03, a0 + L * (i + 1) - 0.03, b - 0.2, b + 0.2], -0.08, 0.122 + 0.005 * (i % 2)); }; // 路面離地 0.078，石緣要高過路面
    curb(-25.3, -7.5); curb(1.3, 22.4);
    const bush = (a: number, bb: number, r: number, c: C = 'shrub') => K.ball(c, [a, bb, r * 0.92 + 0.03], r * 1.12, 1.02);
    bush(2.7, -8.2, 0.074); bush(4, -8.5, 0.062); bush(8.1, -8.3, 0.066); bush(10, -8.1, 0.08); bush(21.6, -8.5, 0.078);
    bush(16.2, -8.9, 0.05, 'shrub2'); bush(17.6, -8.9, 0.046, 'shrub2');
    K.rod('pole', [-9.2, -7.9, 0], [-9.2, -7.9, 0.58], 0.0065); K.bx('white', [-9.24, -9.16, -8.15, -7.65], 0.43, 0.57); K.bx('red', [-9.27, -9.24, -8.08, -7.72], 0.47, 0.55);
    K.rod('pole', [23.6, -8.6, 0], [23.6, -8.6, 0.66], 0.006);
  }
  {
    // 車道東側：一道矮緣石、一排小灌木（正射影像）
    const pts: P2[] = [[-277.7, -319], [-277.6, -321.6], [-277.3, -324.4], [-277.1, -327]];
    pts.forEach((p, i) => { const K = P.at(p, 85); K.ball(i % 2 ? 'shrub2' : 'shrub', [0, -0.35, 0.034], 0.042, 1); if (i) { const q = pts[i - 1], L = Math.hypot(p[0] - q[0], p[1] - q[1]); P.at([(p[0] + q[0]) / 2 - 0.62, (p[1] + q[1]) / 2], (Math.atan2(p[1] - q[1], p[0] - q[0]) * 180) / Math.PI).bx('curb', [-L / 2, L / 2, -0.11, 0.11], -0.05, 0.062); } });
    // 東邊人行道旁一整排圓球灌木
    for (let i = 0; i < 8; i++) { const t = i / 7, K = P.at([-250.4 + 5.8 * t * t + 0.6 * t, -346 - 20.5 * t], 0); K.ball('shrub', [0, 0, 0.045], 0.05, 0.95); }
  }

  // ── 小屋 ──
  const K = P.at(HUT.O, HUT.deg), V = (a: number, b: number, y: number): V3 => K.at(a, b, K.baseY + y) as V3;
  const EAVE = 0.525, TOP = 0.8, RW = 3.35, RD = 4.45, N = HUT_WALL.length;
  /** 一面牆：p→q（局部座標），往外推 o，法向量朝外 */
  const wall = (c: C, p: P2, q: P2, y0: number, y1: number, o = 0) => {
    let n: P2 = [q[1] - p[1], -(q[0] - p[0])]; const L = Math.hypot(...n); n = [n[0] / L, n[1] / L];
    if (n[0] * (p[0] + q[0]) + n[1] * (p[1] + q[1]) < 0) n = [-n[0], -n[1]];
    const a: P2 = [p[0] + n[0] * o, p[1] + n[1] * o], b: P2 = [q[0] + n[0] * o, q[1] + n[1] * o], z = V(0, 0, 0), w = V(n[0], n[1], 0);
    quad(A(c), [V(a[0], a[1], y0), V(b[0], b[1], y0), V(b[0], b[1], y1), V(a[0], a[1], y1)], [(w[0] - z[0]) * 10, 0, (w[2] - z[2]) * 10]);
    return n;
  };
  const ridge = (i: number): P2 => { const [a, b] = HUT_WALL[i]; return [Math.sign(a) * RW, Math.sign(b) * RD]; };
  for (let i = 0; i < N; i++) {
    const p = HUT_WALL[i], q = HUT_WALL[(i + 1) % N], n = wall('brick', p, q, -0.12, EAVE);
    wall('brickDark', p, q, -0.12, 0.035, 0.03); // 勒腳
    const z = V(0, 0, 0), w = V(n[0], n[1], 0), out3 = (y: number): V3 => [(w[0] - z[0]) * 10, y, (w[2] - z[2]) * 10];
    const rp = ridge(i), rq = ridge((i + 1) % N);
    if (i % 2) {
      // 切角：磚牆往上收成一個尖，兩條斜邊收邊
      const top = V(rp[0] + n[0] * 0.02, rp[1] + n[1] * 0.02, TOP), P0 = V(p[0], p[1], EAVE), Q0 = V(q[0], q[1], EAVE);
      quad(A('brick'), [P0, Q0, top, P0], out3(0));
      for (const e of [p, q]) K.rod('rim', [e[0] + n[0] * 0.05, e[1] + n[1] * 0.05, EAVE - 0.008], [rp[0] + n[0] * 0.05, rp[1] + n[1] * 0.05, TOP + 0.004], 0.0085, 6);
    } else {
      // 斜屋面：屋簷往外出來一點
      const o = 0.12, e0: P2 = [p[0] + n[0] * o, p[1] + n[1] * o], e1: P2 = [q[0] + n[0] * o, q[1] + n[1] * o];
      quad(A('roof'), [V(e0[0], e0[1], EAVE - 0.012), V(e1[0], e1[1], EAVE - 0.012), V(rq[0], rq[1], TOP), V(rp[0], rp[1], TOP)], out3(0.6));
      wall('well', p, q, EAVE - 0.03, EAVE - 0.012, o);
      quad(A('well'), [V(p[0], p[1], EAVE - 0.03), V(q[0], q[1], EAVE - 0.03), V(e1[0], e1[1], EAVE - 0.03), V(e0[0], e0[1], EAVE - 0.03)], [0, -1, 0]);
      // 屋面上兩道淺淺的接縫
      for (const t of [0.34, 0.68]) { const m = (u: P2, r: P2): [number, number, number] => [u[0] + (r[0] - u[0]) * t, u[1] + (r[1] - u[1]) * t, EAVE - 0.012 + (TOP - EAVE + 0.012) * t + 0.002]; K.rod('well', m(e0, rp), m(e1, rq), 0.0016, 4); }
      wall('brickDark', p, q, EAVE - 0.075, EAVE - 0.052, 0.012); // 立磚一皮
    }
  }
  // 屋頂中間：一圈壓頂、下凹的綠色平屋頂（一角磨成灰色）、兩個白色小箱、天窗
  const r0 = 0.32;
  for (const [a0, a1, b0, b1] of [[-RW, RW, -RD, -RD + r0], [-RW, RW, RD - r0, RD], [-RW, -RW + r0, -RD + r0, RD - r0], [RW - r0, RW, -RD + r0, RD - r0]] as const) K.bx('rim', [a0, a1, b0, b1], 0.7, TOP + 0.004);
  K.bx('flat', [-RW + r0, RW - r0, -RD + r0, RD - r0], 0.5, 0.722);
  quad(A('worn'), [V(-0.6, -RD + r0, 0.7235), V(RW - r0, -RD + r0, 0.7235), V(RW - r0, 0.9, 0.7235), V(1.2, -0.6, 0.7235)], [0, 1, 0]);
  K.bx('white', [-0.9, -0.1, -3.7, -3], 0.72, 0.775); K.bx('white', [1.5, 2.4, 2.9, 3.7], 0.72, 0.785); K.bx('well', [1.5, 2.3, -2.2, -1.3], 0.72, 0.745);

  // 西面（門口）
  const w = -HUT.hw, W = (c: C, b0: number, b1: number, y0: number, y1: number, o: number) => wall(c, [w, b0], [w, b1], y0, y1, o);
  K.bx('conc', [w - 0.95, w + 0.05, -3.5, 3.4], -0.08, 0.075);
  W('dark', -3.05, -1.75, 0.075, 0.43, 0.012); W('glass', -2.95, -2.45, 0.1, 0.41, 0.022); W('glass', -2.35, -1.85, 0.1, 0.41, 0.022);
  W('poster', -1.42, -0.98, 0.2, 0.37, 0.022); W('white', -1.36, -1.04, 0.3, 0.355, 0.03);
  W('dark', -0.6, 2.95, 0.075, 0.43, 0.012); // 大開口
  for (let i = 0; i < 9; i++) K.bx(i % 3 === 1 ? 'plank' : 'wood', [w - 0.1, w + 0.02, -0.55 + i * 0.385, -0.55 + i * 0.385 + 0.36], 0.075, 0.2);
  K.bx('plank', [w - 0.32, w + 0.02, -0.62, 2.98], 0.2, 0.213);
  for (const b of [0.55, 1.75]) K.bx('plank', [w - 0.05, w + 0.02, b - 0.05, b + 0.05], 0.21, 0.43);
  W('glass', -0.5, 0.48, 0.225, 0.42, 0.02); W('glass', 1.84, 2.88, 0.225, 0.42, 0.02);
  W('brickDark', -3.3, 3.2, 0.43, 0.452, 0.02);
  K.bx('white', [w - 0.1, w, -0.55, 1.35], 0.462, 0.512); // 店名牌底板
  K.bx('dark', [w - 0.3, w, 2.95, 3.25], 0.462, 0.488); // 投射燈
  for (const [b, h] of [[-3.3, 0.06], [3.25, 0.075]] as const) { K.bx('conc', [w - 0.75, w - 0.35, b - 0.2, b + 0.2], 0.075, 0.075 + h); K.ball('shrub2', [w - 0.55, b, 0.085 + h + 0.03], 0.03, 1.2); }

  // 西南切角：白色大咖啡杯＋盤子、掛燈、花圈
  {
    const n = Math.SQRT1_2, cx = (x: number, o: number): P2 => [-HUT.hw + HUT.cut / 2 + x * n - o * n, HUT.hd - HUT.cut / 2 + x * n + o * n];
    const [ca, cb] = cx(0.05, 0.62), y = 0.45, tube = (c: C, y0: number, y1: number, q0: number, q1: number) => K.rod2(c, [ca, cb, y + y0], [ca, cb, y + y1], q0, q1);
    tube('white', 0, 0.012, 0.03, 0.066); tube('white', 0.012, 0.0125, 0.066, 0.001); tube('white', -0.001, 0, 0.001, 0.03);
    tube('white', 0.013, 0.05, 0.026, 0.05); tube('white', 0.05, 0.088, 0.05, 0.054); tube('coffee', 0.08, 0.0805, 0.052, 0.001);
    const hd = Array.from({ length: 7 }, (_, i) => { const t = -1.2 + (i / 6) * 2.4, r = 0.55 + Math.cos(t) * 0.32; return [ca - n * r, cb - n * r, y + 0.05 + Math.sin(t) * 0.027] as [number, number, number]; });
    for (let i = 1; i < hd.length; i++) K.rod('white', hd[i - 1], hd[i], 0.007, 6);
    K.rod('steel', [...cx(0.05, 0), y + 0.004], [ca, cb, y + 0.004], 0.006);
    const [la, lb] = cx(-0.62, 0.16); K.bx('dark', [la - 0.1, la + 0.1, lb - 0.1, lb + 0.1], 0.4, 0.44);
    for (let i = 0; i < 10; i++) { const t0 = (i / 10) * Math.PI * 2, t1 = ((i + 1) / 10) * Math.PI * 2, q = (t: number): [number, number, number] => [...cx(0.15 + Math.cos(t) * 0.3, 0.06), 0.27 + Math.sin(t) * 0.05]; K.rod('shrub', q(t0), q(t1), 0.009, 5); }
  }
  // 南面：白色直管、靠近地面一段橫管；北面：冷氣、小窗、排風扇、管線
  K.rod('white', [0.35, HUT.hd + 0.08, 0.1], [0.35, HUT.hd + 0.08, 0.4], 0.0055); K.rod('white', [0.35, HUT.hd + 0.08, 0.1], [2.5, HUT.hd + 0.08, 0.1], 0.0045);
  K.bx('white', [0.9, 1.8, -HUT.hd - 0.42, -HUT.hd - 0.06], 0.07, 0.19); wall('dark', [1, -HUT.hd], [1.55, -HUT.hd], 0.09, 0.17, 0.43);
  wall('dark', [-1.1, -HUT.hd], [-0.2, -HUT.hd], 0.26, 0.38, 0.015); wall('white', [-1.2, -HUT.hd], [-0.1, -HUT.hd], 0.25, 0.262, 0.03);
  K.rod('white', [-1.9, -HUT.hd - 0.02, 0.2], [-1.9, -HUT.hd - 0.2, 0.2], 0.036, 14); K.rod2('steel', [-1.9, -HUT.hd - 0.2, 0.2], [-1.9, -HUT.hd - 0.205, 0.2], 0.036, 0.001);
  K.rod('white', [0.9, -HUT.hd - 0.08, 0.14], [0.3, -HUT.hd - 0.08, 0.14], 0.005); K.rod('white', [0.3, -HUT.hd - 0.08, 0.14], [0.3, -HUT.hd - 0.08, 0.42], 0.005);

  // ── 門口的陽傘、野餐桌、小涼亭 ──
  const table = (p: P2, deg: number) => { const T = P.at(p, deg); T.bx('wood', [-0.9, 0.9, -0.38, 0.38], 0.118, 0.132); for (const s of [-1, 1]) { T.bx('wood', [-0.9, 0.9, s * 0.78 - 0.14, s * 0.78 + 0.14], 0.066, 0.078); T.rod('plank', [s * 0.62, -0.8, 0], [s * 0.62, 0.8, 0.0], 0.006, 4); T.rod('plank', [s * 0.62, -0.62, 0], [s * 0.62, -0.2, 0.12], 0.006, 4); T.rod('plank', [s * 0.62, 0.62, 0], [s * 0.62, 0.2, 0.12], 0.006, 4); } };
  const umbrella = (p: P2, c: C, r: number, h: number) => { const T = P.at(p, 0); T.rod('pole', [0, 0, 0], [0, 0, h], 0.005); T.rod2(c, [0, 0, h - 0.075], [0, 0, h], r, 0.004, 8); T.rod2('well', [0, 0, h - 0.0755], [0, 0, h - 0.074], r - 0.004, 0.001, 8); };
  table([-280.6, -343.8], 25); umbrella([-280.6, -343.8], 'green', 0.15, 0.44);
  table([-285.6, -340.4], -12); umbrella([-285.6, -340.4], 'red', 0.15, 0.44);
  table([-287.6, -335.4], 70);
  {
    const T = P.at([-284.6, -347.4], 10);
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) T.rod('plank', [a, b, 0], [a, b, 0.38], 0.008);
    T.rod2('beige', [0, 0, 0.37], [0, 0, 0.49], 0.17, 0.006, 10); T.rod2('plank', [0, 0, 0.369], [0, 0, 0.371], 0.168, 0.001, 10);
    T.rod('conc', [0, 0, 0], [0, 0, 0.12], 0.012, 8); T.rod('conc', [0, 0, 0.12], [0, 0, 0.132], 0.055, 12); T.rod2('conc', [0, 0, 0.132], [0, 0, 0.1325], 0.055, 0.001, 12);
  }

  // ── 路口木柵圍起來的小亭子、橘色護欄 ──
  {
    const T = P.at(HUT_KIOSK, HUT_ROAD.deg);
    T.bx('booth', [-0.75, 0.75, -0.75, 0.75], 0, 0.36); T.bx('white', [-0.95, 0.95, -0.95, 0.95], 0.36, 0.395); T.fc('glass', [-0.75, 0.75, -0.75, 0.75], 'S', 0.25, 1.25, 0.02, 0.18, 0.32);
    const fence = (p: P2, q: P2) => { const L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.round(L / 0.3); for (let i = 0; i <= n; i++) { const a = p[0] + ((q[0] - p[0]) * i) / n, b = p[1] + ((q[1] - p[1]) * i) / n; T.bx('fence', [a - 0.09, a + 0.09, b - 0.05, b + 0.05], -0.03, 0.19 + 0.012 * (i % 3)); } T.rod('fence', [...p, 0.07], [...q, 0.07], 0.006, 4); T.rod('fence', [...p, 0.15], [...q, 0.15], 0.006, 4); };
    fence([-3.6, 1.3], [1.4, 1.3]); fence([1.4, 1.3], [1.4, -1.4]); fence([-3.6, 1.3], [-3.6, -1]);
    T.bx('orange', [2.1, 2.5, 0.6, 1.8], 0.05, 0.16); T.bx('white', [2.5, 2.53, 0.85, 1.55], 0.075, 0.145); T.bx('red', [2.53, 2.55, 1, 1.4], 0.09, 0.13);
  }
  return P.parts();
}

export function CoffeeHut() {
  const sign = useMemo(() => {
    const K = makeProps(COLORS).at(HUT.O, HUT.deg);
    return { geo: signPlane(K, -HUT.hw - 0.115, 0.4, 0.487, 'W', 0.17, 0.045), mat: new THREE.MeshStandardMaterial({ map: signTexture('咖啡塾', [], ['#4A2F22', '#3A241A', '#2E1C14'], 720, 190), transparent: true, ...CLAY }) };
  }, []);
  return (
    <group>
      <PropMeshes build={build} />
      <mesh geometry={sign.geo} material={sign.mat} />
    </group>
  );
}
