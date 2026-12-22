// 行政大樓（2026-12-22 使用者：按現實空拍重劃）。依據：2025/1 空拍全景（西側）、2025/9 與 2026/10 街景（東側）、衛星圖。
//  - 東面（正門）：三層紅磚＋頂樓灰色、白窗台，兩端往前凸；中央塔樓、紅柱門廊在 buildingGeometry 的 adminFront（使用者附照片，照舊）
//  - 西面（向廣場）：整面往內彎的弧形，一樓是粗紅磚柱的騎樓，上面兩層一片片白色直立遮陽板，頂上紅磚女兒牆；
//    兩端米色方塔、淺藍色四坡小屋頂
//  - 屋頂：綠色防水平頂，東、北、南三邊一圈淺藍斜屋簷；中央大屋頂兩旁各架一片太陽能棚；北端有機房
import { M } from '../lib/config';
import type { P2 } from '../lib/geo';
import { block, capPoly, FLOOR_H, quad, rectAt, tube, type V3 } from './buildingGeometry';
import { ADMIN_FRAME } from './campusExtras';
import { makeKit, turned, type Box, type KitCtx } from './campusKit';

const SKY = 'roof:sky' as const;
/** 西面弧形的牆線：b（南北）→ a（東西） */
const arc = (b: number) => 11.2 - 5.4 * ((b - 41.2) / 29) ** 2;

export function buildAdmin(ctx: KitCtx): number {
  const { A, baseY, footY } = ctx;
  const K = makeKit(ctx, ADMIN_FRAME), T = makeKit(ctx, turned(ADMIN_FRAME)), { at, xz, yF } = K;
  const y3 = yF(3), y4 = yF(4), B0 = 12.2, B1 = 70.2, N = 12;

  // ── 量體 ──
  const line: P2[] = [];
  for (let i = 0; i <= N; i++) { const b = B0 + ((B1 - B0) * i) / N; line.push([arc(b), b]); }
  const body = [...line.map(([a, b]) => xz(a, b)).reverse(), xz(30.6, B0), xz(30.6, B1)] as P2[];
  block(A('trim'), body, footY, baseY + 0.12, 0);
  block(A('wall:coral'), body, footY, y4 + 0.02, 0);
  capPoly(A('roof:green'), body, y4 + 0.026);
  const ends: Box[] = [[7.5, 32.2, 0, B0], [7.5, 32.2, B1, 81.5]];
  for (const e of ends) { K.mass(e, 4, 4); capPoly(A('roof:green'), K.box(e, -0.02), y4 + 0.03); }
  // 東、北、南：頂樓灰色、樓板線白色橫帶、一扇扇白窗
  const main: Box = [11, 30.6, B0, B1];
  const faces: Array<[Box, 'E' | 'N' | 'S', number]> = [[main, 'E', 12], [ends[0], 'E', 3], [ends[1], 'E', 3], [ends[0], 'N', 6], [ends[1], 'S', 6]];
  for (const [b, s, n] of faces) {
    const L = K.lenOf(b, s);
    K.wallBlock('wall:greystone', b, s, 0, L, -0.3, 0.07, y3, y4, 0.004);
    for (const f of [1, 3]) K.wallBlock('trim', b, s, 0, L, -0.3, 0.22, yF(f) - 0.03, yF(f) + 0.03, 0.01);
    K.wallBlock('wall:greystone', b, s, 0, L, -0.3, 0.2, footY, baseY + 0.16, 0.01);
    K.windows(b, s, 0, 4, n);
  }

  // ── 西面 ──
  const seg = (i: number) => {
    const p = xz(...line[i]), q = xz(...line[i + 1]), L = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const u: P2 = [(q[0] - p[0]) / L, (q[1] - p[1]) / L], n: P2 = [-u[1], u[0]]; // n 朝西
    const at2 = (t: number, o: number): P2 => [p[0] + u[0] * t * L + n[0] * o * M, p[1] + u[1] * t * L + n[1] * o * M];
    const slab = (k: Parameters<typeof A>[0], t0: number, t1: number, o0: number, o1: number, ya: number, yb: number, r = 0) => {
      const c = at2((t0 + t1) / 2, (o0 + o1) / 2);
      block(A(k), rectAt(c[0], c[1], u, n, ((t1 - t0) * L) / 2, ((o1 - o0) * M) / 2), ya, yb, r);
    };
    const face = (k: Parameters<typeof A>[0], t0: number, t1: number, o: number, ya: number, yb: number) => {
      const c = at2(t0, o), d = at2(t1, o);
      quad(A(k), [[c[0], ya, c[1]], [d[0], ya, d[1]], [d[0], yb, d[1]], [c[0], yb, c[1]]] as V3[], [n[0], 0, n[1]]);
    };
    return { slab, face, L: L / M };
  };
  const yA = yF(1.4), yM = yF(2.5), yP = yF(3.55);
  for (let i = 0; i < N; i++) {
    const { slab, face, L } = seg(i), mid = i >= 4 && i < 8;
    // 騎樓：深色的廊道、粗紅磚柱、柱頂一道灰樑
    face('shadow', 0, 1, 0.06, footY, yA);
    slab('wall:coral', -0.13, 0.13, 0, 1.7, footY, yA + 0.02, 0.012);
    slab('band:grey', 0, 1, 0, 1.5, yA, yA + 0.1, 0.008);
    // 兩層白色直立遮陽板；中央四個開間是米色框、柱子疏一點
    for (const [a, b] of [[yA + 0.1, yM - 0.06], [yM + 0.06, yP]]) {
      face('glass', 0, 1, 0.08, a, b);
      const nf = mid ? 3 : Math.round(L / 0.95);
      for (let k = 0; k < nf; k++) slab(mid ? 'wall:beige' : 'wall:white', (k + 0.5) / nf - (mid ? 0.06 : 0.035), (k + 0.5) / nf + (mid ? 0.06 : 0.035), 0, 1, a + 0.02, b - 0.02);
    }
    slab(mid ? 'wall:beige' : 'wall:coral', 0, 1, 0, 1.05, yM - 0.06, yM + 0.06, 0.006);
    // 紅磚女兒牆＋灰壓頂
    slab(mid ? 'wall:beige' : 'wall:coral', 0, 1, -0.3, 1.15, yP, y4 + 0.12, 0.006);
    slab('band:grey', 0, 1, -0.4, 1.25, y4 + 0.12, y4 + 0.15, 0.006);
  }
  for (const i of [4, 8]) { // 中央兩側凸出的磚柱，頂上灰藍色小斜屋頂
    const { slab } = seg(Math.min(i, N - 1));
    slab('wall:coral', -0.32, 0.32, 0, 1.9, yA + 0.1, yP + 0.05, 0.012);
    slab('roof:slate', -0.36, 0.36, 0, 2.2, yP + 0.05, yP + 0.16, 0.03);
  }
  // 兩端米色方塔＋淺藍四坡小屋頂
  for (const [b0, b1] of [[0.3, B0], [B1 - 0.2, 81.2]]) {
    const t: Box = [-0.6, 8.4, b0, b1];
    block(A('wall:beige'), K.box(t), footY, y4 + 0.2, 0.015);
    K.hip(t, y4 + 0.2, 0.42, 1, SKY);
    K.slits(t, b0 < 10 ? 'S' : 'N', 4, 1);
    for (let f = 1; f < 4; f++) K.wallBlock('trim', t, 'W', 0, b1 - b0, 0, 0.12, yF(f) - 0.012, yF(f) + 0.012);
  }

  // ── 屋頂 ──
  const e = y4 + 0.03;
  K.slope([27.2, 32.2, 0.5, 28.6], 'E', e, 0.24, 1.6, SKY, 'wall:greystone');
  K.slope([27.2, 32.2, 53.8, 81], 'E', e, 0.24, 1.6, SKY, 'wall:greystone');
  K.slope([9.4, 31.4, 0, 3.6], 'N', e, 0.2, 1.4, SKY, 'wall:greystone');
  K.slope([9.4, 31.4, 77.9, 81.5], 'S', e, 0.2, 1.4, SKY, 'wall:greystone');
  // 太陽能棚：北側只有靠中央那一片、南側整片（T 座標：a＝南北、b＝−東西，屋脊沿南北）
  T.solarCanopy([13, 28.4, -27.2, -8.6], e + 0.3, { rise: 0.14, ridge: -22, post: e });
  T.solarCanopy([54, 77.4, -27.2, -7.4], e + 0.3, { rise: 0.14, ridge: -22, post: e });
  // 北端機房：白色大冷氣主機
  for (const [a, b, w, d, h] of [[14.5, 7.6, 3, 2, 0.3], [18.6, 7.4, 1.6, 1.6, 0.18], [11, 7, 1.2, 1.2, 0.14]]) {
    block(A('wall:white'), K.box([a - w / 2, a + w / 2, b - d / 2, b + d / 2]), e, e + h, 0.015);
    tube(A('band:grey'), at(a, b, e + h), at(a, b, e + h + 0.025), 0.07, 0.07, 12);
  }
  // 中央大屋頂西側一排冷氣
  for (let k = 0; k < 5; k++) block(A('wall:white'), K.box([14.4, 15.8, 36 + k * 2.2, 37.8 + k * 2.2]), e, e + 0.13, 0.01);
  return Math.max(K.top(), T.top(), y4 + 0.7 * FLOOR_H);
}
