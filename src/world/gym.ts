// 體育館／體育健康中心（2026-12-22 使用者：照人文學院的方式，按現實空拍重劃）。
// 依據：Google 衛星圖、2025/3 球場上空兩張空拍全景、2026/10 街景（東北入口）。
//  - 南北兩座大館，都是淡綠色弧形金屬屋頂、整片一組一組的太陽能板；屋簷往外挑很遠，白色斜撐從磚柱頂上撐出去
//  - 南館：弧線沿南北向（南邊低、往北拱上去）；北館：弧線沿東西向，東邊那一段低一截、中間一道高窗
//  - 牆：紅磚、一根根扶壁柱、幾道白色橫帶，下面一排深色長窗、簷下一條高窗
//  - 西側是平頂的紅磚服務棟：機房、白色鋼架，最上面一座招牌塔；一座人行橋接到大學路
import { block, capPoly, FLOOR_H, quad, tube, type MatKey, type V3 } from './buildingGeometry';
import { frame, makeKit, turned, type Box, type Kit, type KitCtx, type Side } from './campusKit';
import { groundY } from './grid';

export function buildGym(ctx: KitCtx): number {
  const { A, baseY, footY } = ctx, f = frame([-297.1, 262.6], 6.9), K = makeKit(ctx, f), T = makeKit(ctx, turned(f));
  const { yF } = K, F = FLOOR_H;

  /** 弧形屋頂：沿 kit 的 b 方向彎；prof＝[b, y]，a0..a1＝長度；groups＝沿長邊分幾組太陽能板 */
  const vault = (Q: Kit, a0: number, a1: number, prof: Array<[number, number]>, groups: number, pv: Array<[number, number]>) => {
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
    // 太陽能板：每組之間留走道
    const GW = (a1 - a0 - 5) / groups;
    for (let g = 0; g < groups; g++) {
      const g0 = a0 + 2.5 + g * GW + 0.5, n = Math.floor((GW - 1) / 2.05), w = (GW - 1) / n;
      for (const [r0, r1] of pv) {
        const m = Math.max(1, Math.round((r1 - r0) / 1.8)), h = (r1 - r0) / m;
        for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
          const p0 = g0 + i * w + 0.07, p1 = g0 + (i + 1) * w - 0.07, q0 = r0 + j * h + 0.07, q1 = r0 + (j + 1) * h - 0.07;
          const up: V3 = [dN[0] * (Y(q0) - Y(q1)) * 5, 1, dN[1] * (Y(q0) - Y(q1)) * 5];
          quad(A('pv'), [P(p0, q0, Y(q0) + 0.03), P(p1, q0, Y(q0) + 0.03), P(p1, q1, Y(q1) + 0.03), P(p0, q1, Y(q1) + 0.03)], up);
        }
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
    const bx: Box = [-29.5, 52.4, 0.6, 47], yS = yF(2.75);
    block(A('trim'), K.box(bx, 0.03), footY, baseY + 0.1, 0);
    block(A('wall:coral'), K.box(bx), footY, yS, 0);
    // 屋頂剖面：北簷 → 最高 → 往南越來越陡
    const prof: Array<[number, number]> = [];
    const R = 1.25 * F, bp = 11; // 屋脊
    for (let i = 0; i <= 18; i++) { const b = -2.4 + (53.6 * i) / 18, t = b < bp ? ((bp - b) / (bp + 2.4)) * 0.62 : (b - bp) / (51.2 - bp); prof.push([b, yS + 0.02 + R * (1 - t * t)]); }
    const Y = vault(K, -33, 56.4, prof, 5, [[0.6, 9.6], [12.4, 27], [28, 43]]);
    for (const [a, s] of [[bx[0], 'W'], [bx[1], 'E']] as Array<[number, 'E' | 'W']>) gable(K, a, s, bx[2], bx[3], yS - 0.02, Y);
    block(A('wall:white'), K.box([bx[0], bx[1], bx[2], bx[2] + 0.4]), yS - 0.02, Y(bx[2]) - 0.05, 0);
    hallWall(bx, 'S', yS, 12, { win: true, strut: { out: 3.9, y: Y(50.9) } });
    hallWall(bx, 'E', yS, 7, { strut: { out: 3.6, y: yS + 0.1 } });
    hallWall([bx[0] + 44, bx[1], bx[2], bx[3]], 'N', yS, 5, {});
    // 北牆東段的館名（銅色字帶）
    K.face('paint:gold', bx, 'N', 66, 72.5, 1.12, yF(1.5), yF(1.5) + 0.12);
  }
  // ---- 北館：弧線沿東西向，用轉過的 kit（新的 a＝b，新的 b＝−a） ----
  {
    const bx: Box = [-36, 10.4, -46.6, -9.4], yE = yF(2.7), yW = yF(2.9);
    block(A('trim'), K.box(bx, 0.03), footY, baseY + 0.1, 0);
    block(A('wall:coral'), K.box(bx), footY, yE, 0);
    // 東段（低）：a −1.6..13.6；西段（高）：a −38..−1.6
    const lo: Array<[number, number]> = [], hi: Array<[number, number]> = [];
    const yL = yE + 0.75 * F, yH = yE + 1.4 * F;
    for (let i = 0; i <= 6; i++) { const b = -13.6 + (15.2 * i) / 6, t = 1 - i / 6; lo.push([b, yE + 0.04 + (yL - yE) * (1 - t * t)]); }
    for (let i = 0; i <= 12; i++) { const b = 1.6 + (37 * i) / 12, t = i / 12; hi.push([b, yW + (yH - yW) * (1 - t * t * 0.96)]); }
    const YL = vault(T, -49.6, -7.4, lo, 3, [[-12, 0]]), YH = vault(T, -49.6, -7.4, hi, 4, [[3, 9.4], [10.4, 16.8], [17.8, 24.2], [25.2, 34]]);
    // 高低差那道立面：白牆＋一排高窗
    const st: Box = [-2, -1.6, -48.6, -8.4];
    block(A('wall:white'), K.box(st), yL - 0.1, yH - 0.05, 0);
    face3('glass:act', st, 'E', 0.6, 39.6, 0.06, yL + 0.09, yH - 0.1);
    for (const [a, s] of [[bx[2], 'W'], [bx[3], 'E']] as Array<[number, 'E' | 'W']>) { gable(T, a, s, -bx[1], 1.6, yE - 0.02, YL); gable(T, a, s, 1.6, -bx[0], yE - 0.02, YH); }
    hallWall(bx, 'N', yE, 7, { strut: { out: 2.8, y: yE + 0.3 } });
    hallWall(bx, 'E', yE, 6, { strut: { out: 3, y: yE + 0.06 } });
    // 東牆靠入口那一段：四片菱形的藍綠玻璃
    for (let k = 0; k < 4; k++) {
      const s = 25.5 + k * 3, y = yF(1.45), r = 1.05, P = (ds: number, dy: number) => { const p = K.onWall(bx, 'E', s + ds, 0.14); return K.at(p[0], p[1], y + dy); }, d = K.dirOf('E');
      quad(A('paint:teal'), [P(-r, 0), P(0, -0.2), P(r, 0), P(0, 0.2)], [d[0], 0, d[1]]);
    }
  }
  // ---- 兩館之間：東北玻璃入口＋連接段 ----
  {
    const c: Box = [-36, 10.4, -9.4, 0.6], e: Box = [10.4, 16.6, -8.8, 0.4];
    block(A('wall:coral'), K.box(c), footY, yF(1.9), 0);
    capPoly(A('roof:deck'), K.box(c, -0.02), yF(1.9) + 0.006);
    block(A('glass:act'), K.box(e), footY, yF(1.25), 0);
    for (let s = 0; s <= 9.2; s += 2.3) K.wallBlock('trim', e, 'E', s - 0.1, s + 0.1, 0, 0.12, baseY, yF(1.25), 0);
    block(A('trim'), K.box([10.4, 20.6, -9.6, 0.9]), yF(1.25), yF(1.25) + 0.08, 0);
    for (const b of [-8.6, -0.2]) { const g = groundY(K.g, ...K.kAt(19.8, b)) ?? baseY; tube(A('trim'), K.at(19.8, b, Math.min(g, baseY) - 0.05), K.at(19.8, b, yF(1.25)), 0.05, 0.05, 10); }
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
  flat([-46.4, -36, -48.6, -9], yF(2.25), ['W', 'N']);
  flat([-51.8, -36, -9, 9.6], yF(2.5), ['W', 'N']);
  flat([-46.4, -29.5, 9.6, 46.4], yF(2), ['W', 'S']);
  {
    // 屋頂機房：白色鋼架圍著冷卻水塔、一間淡綠色鐵皮小屋
    const y = yF(2);
    for (const [b0, b1] of [[13, 21], [31, 41]]) {
      const c: Box = [-44, -35.5, b0, b1];
      for (const [a, b] of [[c[0], c[2]], [c[1], c[2]], [c[0], c[3]], [c[1], c[3]]]) tube(A('trim'), K.at(a, b, y), K.at(a, b, y + 0.42), 0.022, 0.022, 5);
      for (const h of [0.14, 0.28, 0.42]) for (const s of ['N', 'S', 'E', 'W'] as const) K.wallBlock('trim', c, s, 0, K.lenOf(c, s), -0.1, 0.1, y + h - 0.012, y + h + 0.012, 0);
      block(A('wall:greystone'), K.box([c[0] + 1.2, c[1] - 1.2, c[2] + 1.2, c[3] - 1.2]), y, y + 0.32, 0);
    }
    block(A('wall:white'), K.box([-43, -35, 22.8, 29]), y, y + 0.3, 0);
    block(A('roof:sage'), K.box([-43.6, -34.4, 22.2, 29.6]), y + 0.3, y + 0.35, 0);
    // 招牌塔：鋼架上一塊白底藍字的長牌（朝西、朝南）
    const s0 = yF(2.5), t: Box = [-49, -43.6, -4.6, 0.8];
    for (const a of [t[0], t[1]]) for (const b of [t[2], t[3]]) tube(A('trim'), K.at(a, b, s0), K.at(a, b, s0 + 1.15), 0.024, 0.024, 6);
    for (const h of [0.3, 0.6]) for (const s of ['N', 'S', 'E', 'W'] as const) K.wallBlock('trim', t, s, 0, 5.4, -0.08, 0.08, s0 + h - 0.012, s0 + h + 0.012, 0);
    block(A('wall:marble'), K.box([t[0] - 0.8, t[1] + 0.8, t[2] - 0.8, t[3] + 0.8]), s0 + 0.76, s0 + 1.15, 0);
    for (const s of ['W', 'S'] as const) for (let k = 0; k < 7; k++) K.face('flag:blue', [t[0] - 0.8, t[1] + 0.8, t[2] - 0.8, t[3] + 0.8], s, 0.5 + k * 0.9, 1.1 + k * 0.9, 0.05, s0 + 0.87, s0 + 1.04);
    K.raise(s0 + 1.15);
  }
  // 西側人行橋：從大學路人行道接到服務棟
  {
    const b0 = -15.4, b1 = -12, a0 = -72, a1 = -46.4, y = Math.max(groundY(K.g, ...K.kAt(a0, -13.7)) ?? baseY, groundY(K.g, ...K.kAt(-58, -13.7)) ?? baseY, baseY) + 0.05;
    block(A('wall:rose'), K.box([a0, a1, b0, b1]), y - 0.09, y, 0);
    for (const b of [b0 + 0.1, b1 - 0.1]) { for (const h of [0.08, 0.16]) tube(A('trim'), K.at(a0, b, y + h), K.at(a1, b, y + h), 0.012, 0.012, 4); for (let a = a0; a <= a1; a += 3.2) tube(A('trim'), K.at(a, b, y), K.at(a, b, y + 0.16), 0.012, 0.012, 4); }
    for (const a of [-64, -54]) block(A('wall:greystone'), K.box([a - 0.4, a + 0.4, b0 + 0.8, b1 - 0.8]), footY, y - 0.08, 0);
  }
  for (const [bx, side, s] of [[[10.4, 16.6, -8.8, 0.4], 'E', 4.6], [[-51.8, -36, -9, 9.6], 'W', 9]] as Array<[Box, Side, number]>) { const q = K.onWall(bx, side, s, 0.12), p = K.xz(q[0], q[1]); ctx.door(p[0], baseY + 0.05, p[1], K.rotOf(side)); }
  return Math.max(K.top(), T.top());
}
