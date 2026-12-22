// 學生活動中心東側、研究生宿舍廣場的小東西（位置對 NLSC 2023 正射影像）
//  - 活動中心（2022/5、2025/3 環景）：大樓前的水泥平台，邊上一道矮擋土牆；兩座七階的寬台階，兩側斜牆頂上藍色扶手；
//    台階兩旁的尖塔形羅漢松、柱子邊的雙球燈
//  - 研究生宿舍（2025/9 街景、正射影像）：棋盤格廣場西緣兩道平行的矮牆（中間是斜坡道）、牆邊綠籬；
//    女研門口步道旁的橘色活動路障、石砌配電箱，廣場上的石凳
import { frame } from './campusKit';
import { GRAD_TERRACE } from './pavings';
import { makeProps, PropMeshes } from './propsKit';

const COLORS = {
  conc: '#BDBAB3', cap: '#A9A69F', step: '#B1AEA7', edge: '#93908A', blue: '#3F6FC4', leaf: '#3F7D3A', hedge: '#5C9A45', soil: '#6E5A45', pole: '#C6C9C8', globe: '#FBF3DC', orange: '#E8892B', stone: '#8F8A82', bench: '#D2CEC5',
};

function build() {
  const S = makeProps(COLORS);
  // ── 學生活動中心東側 ──
  {
    const O: [number, number] = [-201.3, 165], k = S.at(O, 6.7), y0 = k.gr(-5, 0) + 0.02, B0 = -13.6, B1 = 25.8, STAIRS: Array<[number, number]> = [[-3.6, 3.6], [15.2, 21.6]];
    k.bx('conc', [-7.6, 0, B0, B1], y0 - 0.5, y0);
    for (let b = B0 + 3.3; b < B1; b += 3.3) k.bx('edge', [-7.6, 0, b - 0.04, b + 0.04], y0, y0 + 0.003);
    let from = B0;
    for (const [b0, b1] of [...STAIRS, [B1, B1]]) { k.bx('conc', [-0.1, 0.4, from, b0], y0 - 0.5, y0 + 0.055); k.bx('cap', [-0.2, 0.5, from, b0], y0 + 0.055, y0 + 0.07); from = b1; }
    for (const [b0, b1] of STAIRS) {
      const N = 7, R = 0.44, end = N * R, yb = k.gr(end + 0.6, (b0 + b1) / 2) + 0.03;
      for (let i = 0; i < N; i++) { const y = y0 - ((y0 - yb) * (i + 1)) / (N + 0.6); k.bx('step', [i * R, (i + 1) * R, b0, b1], y - 0.4, y); k.bx('edge', [(i + 1) * R - 0.06, (i + 1) * R, b0, b1], y, y + 0.003); }
      for (const b of [b0 - 0.25, b1 + 0.25]) {
        for (let i = 0; i < 4; i++) k.bx('conc', [(i * end) / 4, ((i + 1) * end) / 4 + 0.02, b - 0.25, b + 0.25], yb - 0.35, y0 + 0.07 - ((y0 - yb) * (i + 0.5)) / 4);
        const p = (t: number, h: number): [number, number, number] => [0.2 + (end - 0.3) * t, b, y0 + 0.07 - (y0 - yb) * t + h];
        for (const h of [0.035, 0.07]) k.rod('blue', p(0, h), p(1, h), 0.011, 6);
        for (const t of [0, 0.33, 0.67, 1]) k.rod('blue', p(t, -0.03), p(t, 0.07), 0.011, 6);
      }
    }
    // 羅漢松：一球一球往上縮
    for (const [a, b, r] of [[-1.6, -6.4, 0.13], [-1.6, 6.4, 0.13], [-1.6, 12.6, 0.12], [-1.6, 24, 0.12], [-1.8, -11.4, 0.11]]) {
      k.rod('soil', [a, b, y0], [a, b, y0 + 0.1], 0.02, 6);
      for (let i = 0; i < 5; i++) k.ball('leaf', [a, b, y0 + 0.13 + i * r * 0.78], r * (1 - i * 0.19), 0.85);
    }
    for (const b of [-9, -4.6, 9, 14, 22.6]) { // 雙球燈
      k.rod('pole', [-4.6, b, y0], [-4.6, b, y0 + 0.36], 0.01, 6); k.rod('pole', [-4.6, b - 0.55, y0 + 0.34], [-4.6, b + 0.55, y0 + 0.34], 0.007, 5);
      for (const d of [-0.55, 0.55]) k.ball('globe', [-4.6, b + d, y0 + 0.375], 0.036, 1);
    }
  }

  // ── 研究生宿舍廣場 ──
  {
    const [wN, wS] = [GRAD_TERRACE[7], GRAD_TERRACE[6]], L = Math.hypot(wS[0] - wN[0], wS[1] - wN[1]), deg = (Math.atan2(wS[1] - wN[1], wS[0] - wN[0]) * 180) / Math.PI;
    const k = S.at(wN, deg), out = frame(wN, deg).V[0] < 0 ? 1 : -1; // b 往廣場外（西北）
    const bb = (p: number, q: number): [number, number] => (out > 0 ? [p, q] : [-q, -p]), seg = Math.round(L / 3);
    for (let i = 0; i < seg; i++) { // 兩道矮牆順著地勢；中間的坡道北高南低
      const a0 = (L * i) / seg, a1 = (L * (i + 1)) / seg, am = (a0 + a1) / 2, yi = Math.max(...[a0, am, a1].map((a) => k.gr(a, -out * 0.3))), yo = k.gr(am, out * 3.2), mid = Math.max(...[a0, am, a1].flatMap((a) => [0.4, 1.4, 2.6].map((q) => k.gr(a, out * q))));
      k.bx('conc', [a0, a1, ...bb(0, 0.3)], Math.min(yi, yo) - 0.2, yi + 0.1); k.bx('conc', [a0, a1, ...bb(2.6, 2.9)], yo - 0.25, mid + 0.1);
      k.bx('step', [a0, a1, ...bb(0.3, 2.6)], Math.min(yi, yo) - 0.3, mid + 0.02);
      if (i % 2 === 0) k.bx('hedge', [a0 + 0.2, a1 + 1.6, ...bb(-1.1, -0.2)], yi - 0.05, yi + 0.09);
    }
    // 女研門口：橘色路障、石砌配電箱
    const g = S.at([-430, 457.6], 14), y = g.gr(0, 0);
    g.bx('orange', [-0.9, 0.9, -0.4, 0.4], y, y + 0.05); g.bx('orange', [-0.75, 0.75, -0.2, 0.2], y + 0.05, y + 0.14); g.bx('stone', [2.6, 5, 0.2, 1.4], y - 0.05, y + 0.13); g.bx('cap', [2.5, 5.1, 0.1, 1.5], y + 0.13, y + 0.145);
    for (const [x, z] of [[-431, 486], [-436, 491], [-424, 479], [-441, 496]]) { const q = S.at([x, z], 45), h = q.gr(0, 0) + 0.05; q.bx('bench', [-1, 1, -0.3, 0.3], h + 0.045, h + 0.07); for (const a of [-0.7, 0.7]) q.bx('stone', [a - 0.12, a + 0.12, -0.24, 0.24], h - 0.05, h + 0.045); }
  }
  return S.parts();
}

export const SacGradYard = () => <PropMeshes build={build} />;
