// 耐震實驗室（2026-12-22 使用者附 2021/5 街景重畫；屋頂、位置照 Google 衛星圖）。
//  - 後面是高一截的實驗廠房：淺藍灰色弧形金屬屋頂（屋脊東西向）、屋脊上四顆白色通風球、簷下一道淺色採光牆
//  - 前面（朝大學路）是兩層樓灰色清水模：三個開間、上下兩層都是內凹陽台（黑色細欄杆、深青色落地窗、白色冷氣），
//    中間厚厚的水泥柱、二樓大樑往外挑；左邊是入口：薄薄一片水泥雨庇、一根細柱；右邊一片薄屋簷架在圓柱上
//  - 門前兩層低矮的水泥擋土牆花台、草坡，東側一條柏油車道
import { block, capPoly, FLOOR_H as F, quad, tube, type V3 } from './buildingGeometry';
import type { Box } from './campusKit';
import { makeProps, PropMeshes } from './propsKit';

const COLORS = {
  concrete: '#B7B5AD', light: '#C7C5BE', dark: '#97958D', stain: '#A19F96', glass: '#4F6F74', frame: '#55595B', rail: '#2F3134',
  roof: '#A9BCD0', rib: '#97ABC1', wallLight: '#DCE0E0', deck: '#83817A', ac: '#EFEEEA', vent: '#F4F4F1', red: '#9E5140', lamp: '#F6F2E4', green: '#5E9A49', mint: '#C9D8C4',
};

function build() {
  const P = makeProps(COLORS), { A } = P;
  // 原點＝前後兩塊相接的那道牆中點；a 往東、b 往南，整棟斜 4.5 度
  const O: [number, number] = [-215, -702.4], K = P.at(O, -4.5, Math.max(P.gy(-214.5, -694.5), 3.4), 0.9), y = (v: number) => K.baseY + v;

  // ---- 後面的廠房 ----
  const hall: Box = [-14, 14.6, -16.6, 0], yE = 1.62, rise = 0.5, hb = (hall[2] + hall[3]) / 2, hw = (hall[3] - hall[2]) / 2 + 0.7;
  K.bx('concrete', hall, -0.9, yE - 0.42);
  K.bx('wallLight', hall, yE - 0.42, yE);
  for (const s of ['N', 'E', 'W'] as const) {
    const L = K.lenOf(hall, s);
    for (let i = 1; i < L / 1.9; i++) K.fc('stain', hall, s, i * 1.9 - 0.05, i * 1.9 + 0.05, 0.04, -0.3, yE - 0.42);
    for (const h of [0.35, 0.7, 1.05]) K.fc('stain', hall, s, 0, L, 0.045, h - 0.004, h + 0.004);
    for (let i = 0; i < Math.round(L / 3); i++) { const q = L / Math.round(L / 3); K.fc('glass', hall, s, i * q + 0.3, (i + 1) * q - 0.3, 0.06, yE - 0.34, yE - 0.08); }
  }
  // 東側大鐵捲門（車道這一側）
  K.fc('frame', hall, 'E', 4.6, 11.4, 0.08, 0, 0.96); K.fc('light', hall, 'E', 5, 11, 0.12, 0, 0.9);
  for (let h = 0.08; h < 0.88; h += 0.08) K.fc('stain', hall, 'E', 5, 11, 0.14, h, h + 0.012);
  // 弧形屋頂
  const N = 14, prof = Array.from({ length: N + 1 }, (_, i) => { const t = -1 + (2 * i) / N; return [hb + t * hw, yE + rise * (1 - t * t)] as [number, number]; });
  const a0 = hall[0] - 0.5, a1 = hall[1] + 0.5, S = K.dirOf('S');
  for (let i = 1; i <= N; i++) {
    const [b0, y0] = prof[i - 1], [b1, y1] = prof[i], sl = -(y1 - y0) / ((b1 - b0) * 0.1), up: V3 = [S[0] * sl, 1, S[1] * sl];
    quad(A('roof'), [K.at(a0, b0, y(y0)), K.at(a1, b0, y(y0)), K.at(a1, b1, y(y1)), K.at(a0, b1, y(y1))], up);
    quad(A('roof'), [K.at(a0, b0, y(y0 - 0.05)), K.at(a1, b0, y(y0 - 0.05)), K.at(a1, b1, y(y1 - 0.05)), K.at(a0, b1, y(y1 - 0.05))], [-up[0], -1, -up[2]]);
    for (const [a, sd] of [[a0, 'W'], [a1, 'E']] as const) { const d = K.dirOf(sd); quad(A('rib'), [K.at(a, b0, y(y0 - 0.05)), K.at(a, b1, y(y1 - 0.05)), K.at(a, b1, y(y1)), K.at(a, b0, y(y0))], [d[0], 0, d[1]]); }
    // 兩端弧形山牆
    for (const [a, sd] of [[hall[0], 'W'], [hall[1], 'E']] as const) { const d = K.dirOf(sd); quad(A('wallLight'), [K.at(a, b0, y(yE - 0.06)), K.at(a, b1, y(yE - 0.06)), K.at(a, b1, y(y1 - 0.05)), K.at(a, b0, y(y0 - 0.05))], [d[0], 0, d[1]]); }
    for (let a = a0 + 0.6; a < a1; a += 1.2) tube(A('rib'), K.at(a, b0, y(y0 + 0.004)), K.at(a, b1, y(y1 + 0.004)), 0.007, 0.007, 3);
  }
  for (const a of [-9, -3, 3, 9]) { // 屋脊上的通風球
    tube(A('vent'), K.at(a, hb, y(yE + rise)), K.at(a, hb, y(yE + rise + 0.07)), 0.045, 0.045, 8);
    tube(A('vent'), K.at(a, hb, y(yE + rise + 0.07)), K.at(a, hb, y(yE + rise + 0.13)), 0.075, 0.045, 10);
  }

  // ---- 前面兩層樓 ----
  const H = 2 * F + 0.12, an: Box = [-14.9, 11.6, 0, 8.1], FR = 10; // FR＝陽台前緣
  K.bx('concrete', an, -0.9, H);
  capPoly(A('deck'), K.box([an[0] + 0.3, an[1] - 0.3, 0, FR - 0.3]), y(H - 0.07));
  // 三個開間：從東到西
  const bays: Array<[number, number]> = [[5.3, 11.0], [-1.5, 4.3], [-8.4, -2.7]];
  const piers: Array<[number, number]> = [[11.0, 11.6], [4.3, 5.3], [-2.7, -1.5], [-9.2, -8.4]];
  for (const [p, q] of piers) K.bx(q - p > 0.9 ? 'concrete' : 'light', [p, q, an[3], FR], -0.9, H);
  for (const [k, [p, q]] of bays.entries()) {
    for (let f = 0; f < 2; f++) {
      const y0 = f * F, sl = f ? 0.1 : 0.06;
      K.bx('light', [p, q, an[3], FR], y0 - (f ? 0.09 : 0.6), y0 + sl - 0.03); // 樓板
      const w: Box = [p, q, 0, an[3]];
      // 落地窗（四扇）、上面一條窗
      const L = q - p;
      K.fc('frame', w, 'S', 0.3, L - 0.3, 0.06, y0 + sl, y0 + 0.76 * F);
      for (let i = 0; i < 4; i++) { const u = (L - 0.9) / 4; K.fc('glass', w, 'S', 0.45 + i * u, 0.45 + (i + 1) * u - 0.12, 0.1, y0 + sl + 0.02, y0 + 0.72 * F); }
      // 冷氣掛在右上角
      const [c, d] = [q - 1.3, q - 0.4]; K.bx('ac', [c, d, an[3] + 0.1, an[3] + 0.6], y0 + 0.62 * F, y0 + 0.78 * F);
      // 欄杆：上下兩道橫桿、一根根細直桿
      const r0 = y0 + sl, rh = 0.19;
      for (const h of [0.03, rh]) K.rod('rail', [p, FR - 0.15, r0 + h], [q, FR - 0.15, r0 + h], h > 0.1 ? 0.011 : 0.007);
      for (let a = p + 0.35; a < q; a += 0.42) K.rod('rail', [a, FR - 0.15, r0 + 0.03], [a, FR - 0.15, r0 + rh], 0.005, 4);
    }
    // 雨痕
    for (const t of [0.2, 0.55, 0.8]) K.fc('stain', [p, q, 0, FR + 0.52], 'S', (q - p) * t, (q - p) * t + 0.35 + 0.2 * k, 0.02, H - 0.2, H - 0.06);
  }
  // 二樓頂的大樑往外挑（一整條）、女兒牆
  K.bx('concrete', [-9.6, an[1], an[3], FR + 0.5], H - 0.21, H);
  K.bx('dark', [-9.6, an[1], FR + 0.3, FR + 0.52], H - 0.225, H - 0.2);
  // 右邊：薄屋簷＋圓柱
  K.bx('light', [an[1], an[1] + 2.8, 3.4, FR + 0.9], H - 0.3, H - 0.24);
  K.rod('light', [an[1] + 2.1, FR, -0.6], [an[1] + 2.1, FR, H - 0.3], 0.034, 10);
  // 左邊入口：退進去的牆、薄雨庇、細柱、小窗、玻璃門
  const en: Box = [an[0], -9.2, 0, 8.9];
  K.bx('concrete', en, -0.9, H - 0.02);
  K.fc('frame', en, 'S', 2.9, 5.2, 0.06, 0.02, 0.72 * F); K.fc('glass', en, 'S', 3.0, 4.0, 0.1, 0.04, 0.68 * F); K.fc('glass', en, 'S', 4.1, 5.1, 0.1, 0.04, 0.68 * F);
  for (const [s, f] of [[0.7, 0], [0.7, 1], [2.4, 1], [4.1, 1]]) { K.fc('frame', en, 'S', s - 0.05, s + 1.05, 0.05, f * F + 0.3 * F, f * F + 0.72 * F); K.fc('glass', en, 'S', s + 0.05, s + 0.95, 0.09, f * F + 0.34 * F, f * F + 0.68 * F); }
  K.bx('light', [-13.4, -8.8, en[3], en[3] + 3.4], 0.82 * F, 0.82 * F + 0.045);
  K.rod('light', [-13, en[3] + 3, -0.5], [-13, en[3] + 3, 0.82 * F], 0.024, 8);
  K.bx('light', [-13.4, -8.8, en[3], en[3] + 3.6], -0.6, 0.035);
  // 東西兩面、背面的小窗
  for (const f of [0, 1]) { for (const s of [1.6, 5]) K.fc('glass', an, 'E', s, s + 1.4, 0.06, f * F + 0.32 * F, f * F + 0.7 * F); for (const s of [2.5, 5.4]) K.fc('glass', en, 'W', s, s + 1.3, 0.06, f * F + 0.32 * F, f * F + 0.7 * F); }
  // 屋頂：西南角白色樓梯間＋小耳朵、天窗
  K.bx('concrete', [an[0] - 6, an[0], 1.6, 9.4], -0.9, H + 0.1);
  K.bx('light', [an[0] - 6.2, an[0] + 0.1, 1.4, 9.6], H + 0.1, H + 0.14);
  for (const f of [0, 1]) K.fc('glass', [an[0] - 6, an[0], 1.6, 9.4], 'S', 2, 4, 0.06, f * F + 0.3 * F, f * F + 0.7 * F);
  { const c = K.at(an[0] - 2.4, 5, y(H + 0.14)); tube(A('frame'), c, [c[0], c[1] + 0.12, c[2]], 0.012, 0.012, 5); tube(A('ac'), [c[0], c[1] + 0.1, c[2]], [c[0] + 0.05, c[1] + 0.17, c[2] + 0.08], 0.02, 0.1, 12); }
  K.bx('vent', [6, 7.2, 3.2, 4.4], H - 0.07, H + 0.04);
  // 西北邊紅瓦小棚（淺綠牆）、北面貼著一排矮矮的藍灰斜棚、東側一圈水泥矮牆的平台
  K.bx('mint', [-23, -18.6, -17.6, -6], -0.9, 0.7 * F);
  K.bx('red', [-23.3, -18.3, -17.9, -5.7], 0.7 * F, 0.7 * F + 0.05);
  K.bx('roof', [-8, 5, -19.4, -17], 0.62 * F, 0.62 * F + 0.05); K.bx('concrete', [-7.8, 4.8, -19.2, -17], -0.9, 0.62 * F);
  K.bx('concrete', [14.8, 19.5, -9.6, 5.2], -0.9, 0.12); for (const w of [[19.2, 19.5, -9.6, 5.2], [14.8, 19.5, 4.9, 5.2]] as Box[]) K.bx('light', w, 0.12, 0.26);

  // ---- 門前：兩層低擋土牆花台 ----
  for (const [b0, b1, h] of [[11.6, 13.4, 0.15], [13.4, 15.2, 0.07]] as const) {
    K.bx('light', [-6.8, 10.6, b1 - 0.35, b1], -0.6, h); K.bx('light', [-6.8, -6.45, b0, b1], -0.6, h); K.bx('light', [10.25, 10.6, b0, b1], -0.6, h);
    block(A('green'), K.box([-6.45, 10.25, b0 - 0.2, b1 - 0.35]), y(-0.4), y(h - 0.02), 0);
  }
  // 白色圓球燈
  { const c = K.at(-8, 13.2, y(K.gr(-8, 13.2))); tube(A('ac'), c, [c[0], c[1] + 0.55, c[2]], 0.012, 0.012, 6); tube(A('lamp'), [c[0], c[1] + 0.55, c[2]], [c[0], c[1] + 0.63, c[2]], 0.045, 0.045, 10); }
  return P.parts();
}

export const SeismicLab = () => <PropMeshes build={build} />;
