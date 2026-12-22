// 圖書館南北兩側的下沉庭院（左右對稱；2026-12-22 對 2023 正射影像、2026/10 環景重排，尺寸都是正射影像量的）：
//  - 貼著大樓：走廊下面那面紅牆，中間一扇雙開門（白色雨庇），西段一扇窗、冷氣主機
//  - 靠西：削一個角的花圃（矮牆、草、兩棵樹、一盞燈）
//  - 紅牆外面：來回折返八趟的無障礙坡道（正射影像上那一排條紋），每趟兩邊扶手
//  - 再外面：一階階高上去的花台、有扶手的窄階梯、花台、十階的寬階梯，最外面一道平頂石牆
// 局部座標：a 往東、t＝離南北外牆多遠（往外為正）；高度是絕對的場景高度（librarySunkenData.ts）。
import { capPoly, quad, tube, type V3 } from './buildingGeometry';
import { getGrid } from './grid';
import { COURT, LIB_ARCADE, LIB_FRAME, LIB_H, LIB_SITE, libWall, PLAZA_B, plazaY } from './librarySunkenData';
import { makeProps, PropMeshes } from './propsKit';

const COLORS = {
  floor: '#DAD4CB', joint: '#C5BEB4', step: '#D3CEC6', edge: '#AFABA4', wall: '#BCB9B3', cap: '#CFCCC6', rose: '#B5615E', band: '#D5D2CC', lawn: '#86C25E', soil: '#8A7355', hedge: '#5E9E4A',
  steel: '#D5D9DB', glass: '#33424E', frame: '#E8E6E1', ac: '#DDE0E0', trunk: '#7B5A40', leaf: '#5C9B43', lamp: '#F1EDDF', pole: '#A7ADB0', yellow: '#F0D23C', path: '#C9C3B8',
};

function build() {
  getGrid(); // LIB_SITE.base
  const S = makeProps(COLORS), B = LIB_SITE.base, F = B + LIB_H.court, G = B + LIB_H.lawn, L1 = B + LIB_H.floor;
  type C = keyof typeof COLORS;
  const k = S.at(LIB_FRAME.O, LIB_FRAME.deg, 0);
  for (const m of [1, -1] as const) {
    const w0 = libWall(m), b = (t: number) => m * (w0 + t), at = (a: number, t: number, y: number): V3 => k.at(a, b(t), y);
    const box = (c: C, a0: number, a1: number, t0: number, t1: number, y0: number, y1: number) => k.bx(c, [a0, a1, Math.min(b(t0), b(t1)), Math.max(b(t0), b(t1))], y0, y1);
    const nT = k.dirOf(m > 0 ? 'S' : 'N'), nA = k.dirOf('E');
    /** 斜的實心塊：a0～a1、t0～t1，頂面高度四個角各自給（[a0t0, a1t0, a1t1, a0t1]） */
    const wedge = (c: C, a0: number, a1: number, t0: number, t1: number, low: number, y: [number, number, number, number], side: C = c) => {
      const P = [[a0, t0], [a1, t0], [a1, t1], [a0, t1]] as const, N: V3[] = [[-nT[0], 0, -nT[1]], [nA[0], 0, nA[1]], [nT[0], 0, nT[1]], [-nA[0], 0, -nA[1]]];
      quad(S.A(c), P.map(([a, t], i) => at(a, t, y[i])) as [V3, V3, V3, V3], [0, 1, 0]);
      for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; quad(S.A(side), [at(...P[i], low), at(...P[j], low), at(...P[j], y[j]), at(...P[i], y[i])], N[i]); }
    };
    const rod = (c: C, p: V3, q: V3, r = 0.008, seg = 5) => tube(S.A(c), at(p[0], p[1], p[2]), at(q[0], q[1], q[2]), r, r, seg);
    /** 扶手：兩道橫桿＋立柱 */
    const rail = (p: V3, q: V3, n: number, hs: number[] = [0.075, 0.14]) => {
      for (const h of hs) rod('steel', [p[0], p[1], p[2] + h], [q[0], q[1], q[2] + h]);
      for (let i = 0; i <= n; i++) { const u = i / n, x = p[0] + (q[0] - p[0]) * u, t = p[1] + (q[1] - p[1]) * u, y = p[2] + (q[2] - p[2]) * u; rod('steel', [x, t, y - 0.02], [x, t, y + Math.max(...hs)]); }
    };
    const { e: E, t1: T1, t2: T2, t3: T3, w2: W2, w3: W3, w1: W1 } = COURT, D = LIB_ARCADE;

    // ── 庭院地板：淺色方磚、細縫 ──
    for (const [a0, t0, t1] of [[W1, -0.5, T1], [W2, T1, T2], [W3, T2, T3]]) {
      box('floor', a0, E, t0, t1, F - 0.12, F);
      for (let a = Math.ceil(a0 / 1.5) * 1.5; a < -8; a += 1.5) quad(S.A('joint'), [at(a, t0, F + 0.0035), at(a + 0.05, t0, F + 0.0035), at(a + 0.05, t1, F + 0.0035), at(a, t1, F + 0.0035)], [0, 1, 0]);
      for (let t = t0; t < t1; t += 1.5) quad(S.A('joint'), [at(a0, t, F + 0.0035), at(-8, t, F + 0.0035), at(-8, t + 0.05, F + 0.0035), at(a0, t + 0.05, F + 0.0035)], [0, 1, 0]);
    }

    // ── 走廊底下的地下層紅牆：上緣一道淺灰帶，門、窗 ──
    const RW = m > 0 ? -32.2 : -30.2, WL = D + 0.05;
    box('rose', RW, E, 0, WL, F - 0.3, L1 - 0.17); // 走廊地板在 library.ts
    const f = (c: C, a0: number, a1: number, y0: number, y1: number, o = 0.06) => quad(S.A(c), [at(a0, WL + o, y0), at(a1, WL + o, y0), at(a1, WL + o, y1), at(a0, WL + o, y1)], [nT[0], 0, nT[1]]);
    const dy = 0.4, DA = -14.6;
    f('frame', DA - 1.5, DA + 1.5, F, F + dy + 0.03); f('glass', DA - 1.25, DA - 0.08, F + 0.01, F + dy, 0.1); f('glass', DA + 0.08, DA + 1.25, F + 0.01, F + dy, 0.1);
    for (const a of [DA - 1.25, DA + 0.08]) for (const h of [0.14, 0.28]) f('frame', a, a + 1.17, F + h, F + h + 0.008, 0.12);
    box('band', DA - 1.9, DA + 1.9, WL, WL + 1.3, F + dy + 0.05, F + dy + 0.1);
    f('frame', -24.6, -20.8, F + 0.14, F + 0.44); f('glass', -24.4, -21, F + 0.16, F + 0.42, 0.1);
    for (const a of [-23.9, -22]) box('ac', a - 0.55, a + 0.55, WL + 0.1, WL + 0.85, F + 0.02, F + 0.15);

    // ── 花圃：矮牆圍著、東南角削掉 ──
    {
      const bed: Array<[number, number]> = [[RW + 0.1, WL + 1.1], [-17.6, WL + 1.1], [-17.6, 11.4], [-21.6, 15.6], [m > 0 ? -27.6 : -26.5, 15.6], [m > 0 ? -27.6 : -26.5, 10], [RW + 0.1, 10]];
      const ring = (d: number) => { const cx = -23, ct = 10.4; return bed.map(([a, t]) => [a + Math.sign(cx - a) * d, t + Math.sign(ct - t) * d] as [number, number]); };
      const P = (q: Array<[number, number]>) => q.map(([a, t]) => k.xz(a, b(t)));
      const h = F + 0.085;
      bed.forEach((p, i) => { const q = bed[(i + 1) % bed.length], dx = q[0] - p[0], dt = q[1] - p[1], L = Math.hypot(dx, dt), o: [number, number] = [dt / L, -dx / L]; const n: V3 = [nA[0] * o[0] + nT[0] * o[1], 0, nA[1] * o[0] + nT[1] * o[1]]; quad(S.A('wall'), [at(p[0], p[1], F - 0.02), at(q[0], q[1], F - 0.02), at(q[0], q[1], h), at(p[0], p[1], h)], n); });
      capPoly(S.A('cap'), P(bed), h); capPoly(S.A('lawn'), P(ring(0.45)), h + 0.006);
      for (const [a, t, r] of [[-20.6, 8.6, 0.3], [-24.4, 12.6, 0.26], [-27.4, 8, 0.22]]) {
        rod('trunk', [a, t, h], [a, t, h + r * 1.5], 0.022, 7);
        for (const [da, dt, dh, q] of [[0, 0, 2, 1], [1.5, 0.6, 1.6, 0.7], [-1.3, 0.8, 1.7, 0.72], [0.2, -1.4, 1.65, 0.68]]) k.ball('leaf', [a + da, b(t + dt), h + r * dh], r * q);
      }
      rod('pole', [-18.6, 12, h], [-18.6, 12, h + 0.62], 0.012, 6); rod('lamp', [-18.6, 12, h + 0.6], [-18.6, 12, h + 0.68], 0.05, 10);
    }

    // ── 折返坡道：八趟、每趟寬 2 公尺，從門邊的庭院一路升到廣場 ──
    {
      const A0 = -12.4, N = 8, P = 2.02, t0 = D + 1, t1 = 13, land = 1.5, top = plazaY(w0 + t1 - 0.8), h = (top - F) / N;
      for (let i = 0; i < N; i++) {
        const a0 = A0 + i * P, a1 = a0 + P, ya = F + h * i + 0.006, yb = F + h * (i + 1) + 0.006, inward = i % 2 === 0; // 偶數趟往大樓走
        const y0 = inward ? yb : ya, y1 = inward ? ya : yb, last = i === N - 1;
        wedge('path', a0, a1, t0 + land, t1 - land, F, [y0, y0, y1, y1], 'wall');
        box('path', a0, inward && !last ? a1 + P : a1, t0, t0 + land, F, y0); // 兩頭的平台（跟下一趟共用）
        if (!inward || i === 0) box('path', a0, inward || last ? a1 : a1 + P, t1 - land, t1, F, y1);
        // 兩趟之間的矮牆、扶手
        const gap: [number, number] = i === 0 ? [t0, t1 - 0.01] : inward ? [t0, t1 - land] : [t0 + land, t1];
        const yAt = (t: number) => { const u = Math.max(0, Math.min(1, (t - t0 - land) / (t1 - t0 - 2 * land))); return y0 + (y1 - y0) * u; };
        wedge('wall', a0 - 0.09, a0 + 0.09, gap[0], gap[1], F, [yAt(gap[0]) + 0.03, yAt(gap[0]) + 0.03, yAt(gap[1]) + 0.03, yAt(gap[1]) + 0.03], 'cap');
        rail([a0, gap[0] + 0.2, yAt(gap[0]) + 0.02], [a0, gap[1] - 0.2, yAt(gap[1]) + 0.02], 4, [0.07, 0.125]);
      }
      box('path', A0 + N * P, E, t1 - land, t1, F, top); // 坡道頂接到廣場旁的步道
      box('wall', A0 + N * P, E, t0, t1 - land, F, top - 0.02); box('hedge', A0 + N * P + 0.15, E - 0.1, t0 + 0.4, t1 - land - 0.3, top - 0.02, top + 0.09);
    }

    // ── 花台、窄階梯、花台、寬階梯（往東上） ──
    const planter = (a0: number, a1: number, t0: number, t1: number, y: number, hh = 0.11) => { box('wall', a0, a1, t0, t1, F - 0.02, y); box('cap', a0 - 0.05, a1 + 0.05, t0 - 0.05, t1 + 0.05, y - 0.02, y + 0.004); box('hedge', a0 + 0.3, a1 - 0.3, t0 + 0.3, t1 - 0.3, y + 0.004, y + hh); };
    const rise = G - F;
    planter(-11.4, -6.6, 13.2, 14.8, F + 0.13); planter(-6.6, -1.2, 13.2, 14.8, F + 0.26); planter(-1.2, E, 13.2, 14.8, G + 0.09);
    const stair = (a0: number, a1: number, t0: number, t1: number, n: number) => {
      const r = (a1 - a0) / n;
      for (let i = 0; i < n; i++) { const y = F + (rise * (i + 1)) / n; box('step', a0 + i * r, i === n - 1 ? E : a0 + (i + 1) * r, t0, t1, F - 0.02, y); box('edge', a0 + i * r, a0 + i * r + 0.09, t0, t1, y, y + 0.003); }
    };
    stair(-6.4, -1.4, 15, 16.8, 10);
    for (const t of [15.1, 16.7]) { rail([-6.4, t, F], [-1.4, t, G], 4); rail([-1.4, t, G], [2.6, t, G], 3); }
    planter(-12.4, -7.2, 17, 19, F + 0.2); planter(-7.2, -2, 17, 19, F + 0.33); planter(-2, E, 17, 19, G + 0.08);
    stair(-12, -2.2, 19.2, 23.9, 10);
    // 庭院外緣的石牆：平頂、頂上可以坐；西緣同一道牆，北端（靠花圃）漆成紅色
    box('wall', W3, E, 23.9, T3, F - 0.1, G + 0.1); box('cap', W3 - 0.1, E, 23.8, T3 + 0.1, G + 0.1, G + 0.12);
    box('wall', W3 - 0.4, W3 + 0.2, T2, T3, F - 0.1, G + 0.1); box('cap', W3 - 0.5, W3 + 0.3, T2, T3, G + 0.1, G + 0.12); box('rose', W3 - 0.5, W3 + 0.3, T2 - 0.7, T2 + 0.1, F - 0.1, G + 0.14);
    box('wall', W2 - 0.2, W3 + 0.2, T2 - 0.3, T2 + 0.1, F - 0.1, G + 0.1); box('cap', W2 - 0.2, W3 - 0.5, T2 - 0.4, T2 + 0.2, G + 0.1, G + 0.12);
    // 東緣：坡道、階梯沒擋到的牆面
    box('wall', E - 0.15, E, D, T3, F - 0.1, Math.min(G, plazaY(w0 + 13)) - 0.02);

    // ── 走廊轉角：五階下到廣場旁的步道，兩邊花台（街景） ──
    {
      const y1 = plazaY(w0 + D), n = 5, r = 0.42;
      for (let i = 0; i < n; i++) box('step', 4.9, 7.4, D, D + 0.3 + (n - i) * r, y1 - 0.15, L1 - ((L1 - y1) * (n - i)) / (n + 0.6) - 0.0);
      for (const [a0, a1] of [[7.5, 8.7]]) planter(a0, a1, D + 0.2, D + 2.6, y1 + 0.13);
      for (const a of [5, 7.3]) rail([a, D + 0.4, L1 - 0.02], [a, D + 2.4, y1], 2);
    }
    // 廣場旁的步道（草坪跟庭院之間）、接到廣場南北兩頭的那一段
    {
      const strip = (a0: number, a1: number, t0: number, t1: number, lift: number) => {
        const n = Math.ceil((t1 - t0) / 1.6);
        for (let i = 0; i < n; i++) { const p = t0 + ((t1 - t0) * i) / n, q = t0 + ((t1 - t0) * (i + 1)) / n, yp = plazaY(w0 + p) + lift, yq = plazaY(w0 + q) + lift; quad(S.A('floor'), [at(a0, p, yp), at(a1, p, yp), at(a1, q, yq), at(a0, q, yq)], [0, 1, 0]); }
      };
      strip(E, 8, D, PLAZA_B - w0, 0);
      box('floor', E, 8, PLAZA_B - w0, T3, G - 0.05, G + 0.006);
    }
  }
  return S.parts();
}

export const LibrarySunken = () => <PropMeshes build={build} />;
