// 中區戶外探索教育中心（2026-12-23 使用者：「在幫我找一下網路上圖片再作細部修正 目前看起來那個戶外中心超像半吊子的建模」→ 整個重畫）。
// 依據：暨大 2025/5「中區戶外探索教育基地 OT 案政策公告」的全區示意圖、低空區與中高空區現場照片；國土測繪 2023 正射影像、Google 2026 衛星圖與環景。
//  - 中高空繩索場：碎石地上 8 座門形原木柱（兩排各 4 座，16 根，約 10.5 公尺高），兩層平台、木樁、斜板、浪橋、白桶、繩網，
//    東南端是之字形木梯，還有一張白色大繩網從七公尺高斜拉到地面；柱頂的鋼索拉到四周地上
//  - 階梯看台（水泥四階）＋西側樓梯，把上層的低空區和下層的繩索場接起來
//  - 低空探索區：碎石地、深色木牆、平衡木、矮木箱、帶輪胎的木柱、大搖板、伸縮門、綠色網圍籬
//  - 2026 年加蓋的兩片太陽能鋼架棚（只有白色鋼柱、沒有牆）；西北角 L 形的白色貨櫃屋（辦公室、器材、置物櫃）和水泥平台
// 舊版的索道、一整排封閉的白色房子、輪胎陣都是錯的，已拿掉。田徑場西側看台棚、往田徑場的土路照舊。
// 位置（OSM 公尺）在 spotsHidden.ts 的 OUTDOOR。

import { useMemo } from 'react';
import * as THREE from 'three';
import { CLAY, M } from '../lib/config';
import { type P2 } from '../lib/geo';
import { drapePad } from './AreaPads';
import { Acc, block, quad, tube, type V3 } from './buildingGeometry';
import { getGrid, groundY } from './grid';
import { DIRT_PATH, OUTDOOR, STAND, trackAt } from './spotsHidden';

const K = M * 1.6;

function build() {
  const g = getGrid();
  const gy = (x: number, z: number) => groundY(g, x, z) ?? 0;
  const keys = ['gravel', 'conc', 'concDark', 'log', 'logDark', 'timber', 'plank', 'steel', 'cable', 'rope', 'barrel', 'tunnel', 'white', 'rib', 'glass', 'solar', 'frame', 'mint', 'fence', 'mesh', 'red', 'yellow', 'seat', 'path'] as const;
  type Key = (typeof keys)[number];
  const A = Object.fromEntries(keys.map((k) => [k, new Acc()])) as Record<Key, Acc>;
  for (const a of Object.values(A)) a.b = -1;
  const toScene = (poly: P2[]): P2[] => poly.map(([x, z]) => [x * M, z * M]);
  const lerp = (p: P2, q: P2, t: number): P2 => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  const mean = (poly: P2[]) => poly.reduce((s, [x, z]) => s + gy(x, z), 0) / poly.length;
  /** 以 c 為中心、長邊朝 u 的長方形（公尺）→ 場景座標 */
  const rot = (c: P2, u: P2, l: number, w: number): P2[] => {
    const n: P2 = [-u[1], u[0]], q = (a: number, b: number): P2 => [(c[0] + u[0] * a + n[0] * b) * M, (c[1] + u[1] * a + n[1] * b) * M];
    return [q(-l / 2, -w / 2), q(l / 2, -w / 2), q(l / 2, w / 2), q(-l / 2, w / 2)];
  };
  const dir = (p: P2, q: P2): P2 => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; };
  /** 沿著折線鋪一條貼地的路 */
  const strip = (k: Key, pts: P2[], w: number, lift = 0.035) => {
    for (let i = 1; i < pts.length; i++) {
      const u = dir(pts[i - 1], pts[i]), L = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]), n = Math.max(1, Math.ceil(L / 1.5)), h = w / 2;
      for (let j = 0; j < n; j++) {
        const P = (t: number, sg: number): V3 => { const q = lerp(pts[i - 1], pts[i], t), x = q[0] - u[1] * h * sg, z = q[1] + u[0] * h * sg; return [x * M, gy(x, z) + lift, z * M]; };
        quad(A[k], [P(j / n, -1), P((j + 1) / n, -1), P((j + 1) / n, 1), P(j / n, 1)], [0, 1, 0]);
      }
    }
  };

  // ── 地面 ──
  const yT = mean(OUTDOOR.low), yF = gy(-155, 380); // 上層平台、下層繩索場
  drapePad(A.gravel, toScene(OUTDOOR.low), 0.032, yT);
  drapePad(A.gravel, toScene(OUTDOOR.field), 0.032, yF);
  drapePad(A.conc, toScene(OUTDOOR.deck), 0.04, yT);
  strip('red', [[-184.2, 328.6], [-188.5, 337]], 0.22, 0.046);
  strip('conc', [[-188.4, 337.6], [-184.4, 342.6], [-172, 341.2], [-157, 342.4]], 1.5);
  strip('red', [[-184.2, 341.7], [-172, 340.3], [-157.2, 341.5]], 0.2, 0.044);
  strip('conc', [[-184.6, 342.8], [-183.2, 348]], 2.2);
  strip('conc', [[-184, 358.6], [-172, 360.8], [-158, 363.6], [-145, 366.6]], 1.3);
  strip('path', [[-197.5, 291], [-196.5, 306], [-191, 318], [-190.5, 328]], 2.6, 0.03);

  // ── 中高空繩索場 ──
  {
    const { o, step, gap, pair, n } = OUTDOOR.ropes, C = Math.SQRT1_2;
    const XZ = (s: number, t: number): P2 => [o[0] + (s - t) * C, o[1] + (s + t) * C];
    const P = (s: number, t: number, h: number): V3 => { const q = XZ(s, t); return [q[0] * M, yF + h * K, q[1] * M]; };
    const G = (s: number, t: number): V3 => { const q = XZ(s, t); return [q[0] * M, gy(q[0], q[1]) + 0.02, q[1] * M]; };
    const rod = (k: Key, a: V3, b: V3, r: number, seg = 5) => tube(A[k], a, b, r, r, seg);
    const wire = (a: V3, b: V3, r = 0.0032, k: Key = 'cable') => tube(A[k], a, b, r, r, 3);
    const plate = (k: Key, s0: number, s1: number, t0: number, t1: number, h0: number, h1: number) => block(A[k], [P(s0, t0, 0), P(s1, t0, 0), P(s1, t1, 0), P(s0, t1, 0)].map((v) => [v[0], v[2]] as P2), yF + h0 * K, yF + h1 * K, 0.002);
    const L1 = 4.5, L2 = 7.7, LOW = 1.25, rows = [0, gap];

    rows.forEach((t0, r) => {
      const ta = t0 - pair / 2, tb = t0 + pair / 2;
      for (let i = 0; i < n; i++) {
        const s = i * step, H = 10.5 + (i === n - 1 ? 0.7 : 0) + ((i * 3 + r) % 3) * 0.12;
        for (const t of [ta, tb]) { tube(A.log, P(s, t, -0.6), P(s, t, H), 0.024, 0.019, 9); rod('steel', P(s, t, H), P(s, t, H + 0.12), 0.016, 8); }
        // 柱頂前後兩道橫樑、中間斜撐；兩層平台；低處一道橫木
        for (const [h, w] of [[H - 0.35, 0.42], [H - 1.15, 0.42]]) for (const d of [-w / 2, w / 2]) rod('steel', P(s + d, ta - 0.35, h), P(s + d, tb + 0.35, h), 0.0085);
        for (let q = 0; q < 4; q++) { const u = (a: number) => ta + ((tb - ta) * a) / 4; rod('steel', P(s - 0.2, u(q), H - (q % 2 ? 0.35 : 1.15)), P(s - 0.2, u(q + 1), H - (q % 2 ? 1.15 : 0.35)), 0.004, 4); }
        for (const h of [L1, L2]) {
          plate('plank', s - 0.62, s + 0.62, ta - 0.62, ta + 0.5, h - 0.09, h); plate('plank', s - 0.62, s + 0.62, tb - 0.5, tb + 0.62, h - 0.09, h);
          for (const d of [-0.24, 0.24]) rod('timber', P(s + d, ta - 0.6, h - 0.2), P(s + d, tb + 0.6, h - 0.2), 0.012, 4);
          wire(P(s, ta, h + 1.15), P(s, tb, h + 1.15));
        }
        plate('timber', s - 0.14, s + 0.14, ta, tb, LOW - 0.16, LOW);
      }
      // 兩座之間的項目
      const span = (i: number, h: number, kind: string) => {
        const s0 = i * step + 0.65, s1 = (i + 1) * step - 0.65, L = s1 - s0, at = (u: number) => s0 + L * u, sag = (u: number) => 0.22 * 4 * u * (1 - u);
        if (h > 2) for (const d of [-0.55, 0.55]) { wire(P(s0 - 0.6, t0 + d, h + 1.15), P(s1 + 0.6, t0 + d, h + 1.15)); }
        wire(P(s0 - 0.6, t0, h + 2.45), P(s1 + 0.6, t0, h + 2.45), 0.004);
        if (kind === 'stakes') for (let q = 0; q < 10; q++) { // 一根根直立的吊木樁
          const u = (q + 0.5) / 10, d = q % 2 ? 0.28 : -0.28; tube(A.logDark, P(at(u), t0 + d, h - 0.55), P(at(u), t0 + d, h + 1.25), 0.0135, 0.0135, 7); wire(P(at(u), t0 + d, h + 1.25), P(at(u), t0, h + 2.45), 0.002);
        } else if (kind === 'steps') for (let q = 0; q < 9; q++) { // 橫的短木，像浪橋
          const u = (q + 0.5) / 9, y = h - 0.05 - sag(u); rod('logDark', P(at(u), t0 - 0.6, y), P(at(u), t0 + 0.6, y), 0.013, 7); for (const d of [-0.55, 0.55]) wire(P(at(u), t0 + d, y), P(at(u), t0 + d, h + 1.15), 0.002);
        } else if (kind === 'planks') for (let q = 0; q < 5; q++) { // 一片高一片低的斜板
          const u = (q + 0.5) / 5, y = h - 0.05, k = q % 2 ? 0.5 : -0.5, a = at(u) - 0.62, b = at(u) + 0.62, nn: V3 = [0, 1, 0];
          for (const [dy, m] of [[0, nn], [-0.09, [0, -1, 0] as V3]] as Array<[number, V3]>) quad(A.logDark, [P(a, t0 - 0.36, y - k + dy), P(b, t0 - 0.36, y + k + dy), P(b, t0 + 0.36, y + k + dy), P(a, t0 + 0.36, y - k + dy)], m);
          for (const d of [-0.3, 0.3]) { wire(P(a, t0 + d, y - k), P(a, t0, h + 2.45), 0.002); wire(P(b, t0 + d, y + k), P(b, t0, h + 2.45), 0.002); }
        } else if (kind === 'barrels') for (let q = 0; q < 5; q++) { // 吊著的白色塑膠桶
          const u = (q + 0.5) / 5, d = q % 2 ? 0.2 : -0.2; tube(A.barrel, P(at(u), t0 + d, h - 0.75), P(at(u), t0 + d, h + 0.1), 0.028, 0.028, 10); wire(P(at(u), t0 + d, h + 0.1), P(at(u), t0, h + 2.45), 0.0022);
        } else if (kind === 'net') { // 直立的繩網
          for (let q = 0; q <= 13; q++) wire(P(at(q / 13), t0, h - 1.5), P(at(q / 13), t0, h + 1.15), 0.0027, 'rope');
          for (let q = 0; q <= 6; q++) wire(P(s0, t0, h - 1.5 + (q * 2.65) / 6), P(s1, t0, h - 1.5 + (q * 2.65) / 6), 0.0027, 'rope');
        } else if (kind === 'tunnel') for (let q = 0; q < 5; q++) { // 一截一截的黑色大桶，用爬的
          tube(A.tunnel, P(at(q / 5 + 0.012), t0, h + 0.12), P(at((q + 1) / 5 - 0.012), t0, h + 0.12), 0.062, 0.062, 12);
        } else if (kind === 'beam') { rod('log', P(s0 - 0.6, t0, h), P(s1 + 0.6, t0, h), 0.017, 8);
        } else if (kind === 'ropes') for (const d of [-0.4, 0, 0.4]) wire(P(s0 - 0.6, t0 + d, h - (d ? 0 : 0.12)), P(s1 + 0.6, t0 + d, h - (d ? 0 : 0.12)), 0.005, 'rope');
      };
      const plan = r ? [['steps', 'planks', 'stakes'], ['stakes', 'net', 'barrels'], ['beam', 'ropes', 'steps']] : [['stakes', 'planks', 'stakes'], ['steps', 'barrels', 'net'], ['tunnel', 'beam', 'ropes']];
      [L2, L1, LOW].forEach((h, l) => plan[l].forEach((kind, i) => span(i, h, kind)));
      // 柱頂沿著一排的鋼索、拉到地上的斜索（底下套黃色護管）
      for (const t of [ta, tb]) for (const h of [10.1, 9.3]) wire(P(0, t, h), P((n - 1) * step, t, h), 0.0035);
      const guy = (s: number, t: number, sg: number, tg: number) => { const a = P(s, t, 10.3), b = G(sg, tg), m = (k: number): V3 => [b[0] + (a[0] - b[0]) * k, b[1] + (a[1] - b[1]) * k, b[2] + (a[2] - b[2]) * k]; wire(a, b, 0.0035); tube(A.yellow, b, m(0.2), 0.006, 0.006, 5); block(A.concDark, rot([b[0] / M, b[2] / M], [C, C], 0.7, 0.7), b[1] - 0.05, b[1] + 0.02, 0.002); };
      for (let i = 0; i < n; i++) guy(i * step, r ? tb : ta, i * step, r ? tb + 5.2 : ta - 4.6);
      for (const t of [ta, tb]) { guy(0, t, -5.6, t); guy((n - 1) * step, t, (n - 1) * step + 5.8, t + (r ? 0.8 : -0.8)); }
    });

    // 兩排之間：每座中間一道橋；東南端是之字形的木梯，從地面上到第二層平台
    const c0 = pair / 2, c1 = gap - pair / 2;
    for (let i = 0; i < n - 1; i++) for (const h of i % 2 ? [L1] : [L1, L2]) {
      for (const d of [-0.5, 0.5]) { wire(P(i * step + d, c0, h + 1.1), P(i * step + d, c1, h + 1.1)); wire(P(i * step + d, c0, h - 0.05), P(i * step + d, c1, h - 0.05), 0.004); }
      for (let q = 0; q < 6; q++) { const t = c0 + 0.55 + ((c1 - c0 - 1.1) * (q + 0.5)) / 6; rod('logDark', P(i * step - 0.6, t, h - 0.06), P(i * step + 0.6, t, h - 0.06), 0.012, 6); }
    }
    const sE = (n - 1) * step, runs = 5, dh = L2 / runs;
    for (let q = 0; q < runs; q++) {
      const s0 = sE + (q % 2 ? 0.75 : -0.75), a = q % 2 ? c1 : c0, b = q % 2 ? c0 : c1, h0 = q * dh, h1 = h0 + dh;
      for (const d of [-0.55, 0.55]) { rod('timber', P(s0 + d, a, h0), P(s0 + d, b, h1), 0.0155, 4); wire(P(s0 + d, a, h0 + 1), P(s0 + d, b, h1 + 1), 0.004); }
      for (let m = 0; m < 6; m++) { const u = (m + 0.5) / 6, t = a + (b - a) * u; plate('timber', s0 - 0.52, s0 + 0.52, t - 0.17, t + 0.17, h0 + dh * u - 0.05, h0 + dh * u + 0.03); }
      plate('plank', sE - 1.3, sE + 1.3, b - 0.45 * Math.sign(b - a) - 0.4, b - 0.45 * Math.sign(b - a) + 0.4, h1 - 0.09, h1);
    }
    for (const d of [-1.35, 1.35]) for (const t of [c0, c1]) rod('timber', P(sE + d, t, -0.4), P(sE + d, t, L2 + 0.9), 0.0145, 4);

    // 斜拉到地上的白色大繩網：兩邊翻高，像一條溜槽
    {
      const U = 30, W = 9, t0 = gap + pair / 2, t1 = t0 + 11.6, sw = pair * 0.92;
      const N = (u: number, w: number): V3 => {
        const v = (w / W) * 2 - 1, half = (sw / 2) * (1 - 0.14 * u), h = 7.1 * (1 - u) + 0.15 - 1.5 * u * (1 - u), lip = 0.85 * v * v * (0.45 + 0.55 * (1 - u));
        return P(sE + v * half, t0 + (t1 - t0) * u, h + lip);
      };
      for (let w = 0; w <= W; w++) for (let u = 0; u < U; u++) wire(N(u / U, w), N((u + 1) / U, w), w === 0 || w === W ? 0.0065 : 0.0034, 'rope');
      for (let u = 0; u <= U; u++) for (let w = 0; w < W; w++) wire(N(u / U, w), N(u / U, w + 1), u === 0 || u === U ? 0.0065 : 0.0034, 'rope');
      for (const v of [-1, 1]) { rod('timber', P(sE + (v * sw) / 2 - 0.2 * v, t1 + 0.2, -0.3), P(sE + (v * sw) / 2 - 0.2 * v, t1 + 0.2, 1.1), 0.017, 6); wire(P(sE + (v * sw) / 2, t0 - 0.2, 7.9), P(sE + (v * sw) / 2, t1, 1), 0.003); }
    }
    // 東南端地上一根根深咖啡色的方木樁；繩圍籬：木樁＋兩道繩子
    for (const [s, t] of [[25.6, 2.2], [26.4, 3.1], [25.7, 4.2], [26.6, 5.1], [25.6, 6], [22.4, 3.2], [21.6, 4.3], [26.9, 7.2], [27.1, 1.3]]) { const q = XZ(s, t); block(A.timber, rot(q, [C, C], 0.34, 0.26), yF - 0.1, yF + (1.05 + ((s * 7 + t * 5) % 3) * 0.2) * K, 0.002); }
    const fence: P2[] = [[-183.6, 361.6], [-171, 364], [-158.5, 366.4], [-147, 368.6], [-142.8, 379], [-139.8, 388], [-145.4, 398.4]];
    for (let i = 1; i < fence.length; i++) {
      const L = Math.hypot(fence[i][0] - fence[i - 1][0], fence[i][1] - fence[i - 1][1]), m = Math.max(1, Math.round(L / 3)), V = (t: number, h: number): V3 => { const q = lerp(fence[i - 1], fence[i], t); return [q[0] * M, gy(q[0], q[1]) + h * K, q[1] * M]; };
      for (let j = 0; j < m; j++) { rod('timber', V(j / m, -0.2), V(j / m, 1.05), 0.011, 5); for (const h of [0.45, 0.85]) wire(V(j / m, h), V((j + 1) / m, h), 0.004, 'rope'); }
    }
  }

  // ── 階梯看台（四階，中間微微轉折）＋西側樓梯 ──
  {
    const top: P2[] = [[-179.4, 347.6], [-171, 347.9], [-162.4, 349]], bot: P2[] = [[-182.6, 357.8], [-171.6, 358.8], [-164.4, 360]], T = 4;
    const S = (e: number, k: number) => lerp(top[e], bot[e], k), yb = Math.min(gy(-171, 361), yF + 0.06), foot = yb - 0.35;
    const yt = (k: number) => yT + 0.03 + (yb - yT) * (k / (T + 0.4));
    for (let k = 0; k < T; k++) for (let e = 0; e < 2; e++) {
      const a = S(e, k / T), b = S(e + 1, k / T), c = S(e + 1, (k + 1) / T), d = S(e, (k + 1) / T), y = yt(k);
      block(A.conc, toScene([a, b, c, d]), foot, y, 0.002);
      block(A.plank, toScene([S(e, (k + 0.74) / T), S(e + 1, (k + 0.74) / T), S(e + 1, (k + 0.96) / T), S(e, (k + 0.96) / T)]), y, y + 0.014, 0.002); // 階緣的木條座
    }
    // 樓梯：兩側矮牆、扶手
    const sa: P2[] = [[-183.4, 347.4], [-180, 347.5]], sb: P2[] = [[-186.6, 357.4], [-183.2, 357.7]], N = 13;
    for (let i = 0; i < N; i++) block(A.conc, toScene([lerp(sa[0], sb[0], i / N), lerp(sa[1], sb[1], i / N), lerp(sa[1], sb[1], (i + 1) / N), lerp(sa[0], sb[0], (i + 1) / N)]), foot, yT + 0.03 + (yb - yT) * ((i + 0.5) / N), 0.001);
    for (const e of [0, 1]) for (const h of [0.5, 0.95]) tube(A.steel, [sa[e][0] * M, yT + h * K, sa[e][1] * M], [sb[e][0] * M, yb + h * K, sb[e][1] * M], 0.0065, 0.0065, 5);
    for (const e of [0, 1]) for (let i = 0; i <= 5; i++) { const q = lerp(sa[e], sb[e], i / 5), y = yT + (yb - yT) * (i / 5); tube(A.steel, [q[0] * M, y - 0.05, q[1] * M], [q[0] * M, y + 0.95 * K, q[1] * M], 0.006, 0.006, 5); }
  }

  // ── 兩片太陽能鋼架棚：高水泥墩、白色鋼柱、桁架，沒有牆 ──
  const canopy = (R: P2[], hN: number, hS: number, nx: number, nz: number, na: number, nc: number) => {
    const Q = (u: number, v: number): P2 => lerp(lerp(R[0], R[1], u), lerp(R[3], R[2], u), v), Y = (v: number) => hN + (hS - hN) * v;
    const V = (u: number, v: number, d = 0): V3 => { const q = Q(u, v); return [q[0] * M, Y(v) + d, q[1] * M]; };
    const rod = (a: V3, b: V3, r: number, seg = 5) => tube(A.frame, a, b, r, r, seg);
    const U = (i: number) => 0.04 + (0.92 * i) / nx, W = (j: number) => 0.07 + (0.86 * j) / nz, D = 0.075;
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) {
      const q = Q(U(i), W(j)), y0 = gy(q[0], q[1]), pier = y0 + 1.05 * K;
      block(A.concDark, rot(q, dir(R[0], R[1]), 0.75, 0.75), y0 - 0.12, pier, 0.003);
      rod([q[0] * M, pier - 0.01, q[1] * M], V(U(i), W(j), -D), 0.0155, 8);
      for (const s of [-1, 1]) rod([q[0] * M, Y(W(j)) - D - 0.17, q[1] * M], V(Math.min(1, Math.max(0, U(i) + s * 0.045)), W(j), -D), 0.0075);
    }
    const truss = (a: [number, number], b: [number, number], m: number) => {
      const at = (t: number, d: number) => V(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, d);
      rod(at(0, -0.018), at(1, -0.018), 0.0085); rod(at(0, -D), at(1, -D), 0.0085);
      for (let i = 0; i < m; i++) rod(at(i / m, i % 2 ? -D : -0.018), at((i + 1) / m, i % 2 ? -0.018 : -D), 0.0048, 4);
    };
    for (let j = 0; j <= nz; j++) truss([0, W(j)], [1, W(j)], na);
    for (let i = 0; i <= nx; i++) truss([U(i), 0], [U(i), 1], Math.round(na / 2));
    for (let j = 1; j < nc; j++) rod(V(0, j / nc, -0.012), V(1, j / nc, -0.012), 0.005, 4);
    // 板子：一片一片，中間留縫
    const gu = 0.05 / na, gv = 0.05 / nc;
    for (let i = 0; i < na; i++) for (let j = 0; j < nc; j++) {
      const u0 = i / na + gu, u1 = (i + 1) / na - gu, v0 = j / nc + gv, v1 = (j + 1) / nc - gv;
      quad(A.solar, [V(u0, v0, 0.008), V(u0, v1, 0.008), V(u1, v1, 0.008), V(u1, v0, 0.008)], [0, 1, 0]);
      quad(A.frame, [V(u0, v0, 0), V(u0, v1, 0), V(u1, v1, 0), V(u1, v0, 0)], [0, -1, 0]);
    }
    for (const [a, b] of [[[0, 0], [1, 0]], [[1, 0], [1, 1]], [[1, 1], [0, 1]], [[0, 1], [0, 0]]] as Array<[[number, number], [number, number]]>) rod(V(a[0], a[1], 0), V(b[0], b[1], 0), 0.0095, 4);
  };
  canopy(OUTDOOR.roofN, yT + 5.3 * K, yT + 5 * K, 4, 1, 22, 9);
  canopy(OUTDOOR.roofS, yT + 4.9 * K, yT + 3 * K, 3, 1, 17, 10);

  // ── 低空探索區 ──
  {
    const at = (x: number, z: number, h: number): V3 => [x * M, yT + 0.032 + h * K, z * M];
    const rod = (k: Key, a: V3, b: V3, r: number, seg = 6) => tube(A[k], a, b, r, r, seg);
    const bx = (k: Key, c: P2, u: P2, l: number, w: number, h0: number, h1: number) => block(A[k], rot(c, u, l, w), yT + 0.032 + h0 * K, yT + 0.032 + h1 * K, 0.002);
    // 深色木牆：直條木板＋背後兩根斜撐
    { const c: P2 = [-160.6, 336], u: P2 = [0.03, 1], w = 4.6; for (let i = 0; i < 18; i++) { const d = -w / 2 + (w * (i + 0.5)) / 18; bx('logDark', [c[0] + u[0] * d + (i % 2 ? 0.02 : 0), c[1] + d], u, w / 18 - 0.03, 0.16, 0, 3.7); } bx('timber', [c[0] + 0.16, c[1]], u, w + 0.1, 0.14, 1.1, 1.3); bx('timber', [c[0] + 0.16, c[1]], u, w + 0.1, 0.14, 2.9, 3.1); for (const d of [-1.7, 1.7]) { rod('timber', at(c[0] + 0.2, c[1] + d, 3), at(c[0] + 2, c[1] + d, 0), 0.012); } }
    // 平衡木、三個矮木箱、帶輪胎的木柱
    rod('log', at(-171.4, 336.3, 0.42), at(-165, 335, 0.42), 0.026, 10);
    for (const t of [0.18, 0.82]) { const x = -171.4 + 6.4 * t, z = 336.3 - 1.3 * t; bx('logDark', [x, z], [0.2, 0.98], 2, 0.3, 0, 0.25); }
    for (const [x, z, l] of [[-163.6, 338.6, 1.1], [-166, 339, 1.7], [-168.5, 339.1, 1]]) { bx('logDark', [x, z], [1, -0.05], l, 0.8, 0.3, 0.46); for (const d of [-0.36, 0.36]) bx('logDark', [x + d * l, z], [1, -0.05], 0.2, 0.7, 0, 0.3); }
    tube(A.logDark, at(-175.6, 338.6, -0.4), at(-175.6, 338.6, 4.5), 0.021, 0.018, 9);
    for (const h of [0.14, 0.38]) for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2, b = ((i + 1) / 14) * Math.PI * 2, r = 0.52; rod('tunnel', at(-175.9 + Math.cos(a) * r, 338.7 + Math.sin(a) * r, h), at(-175.9 + Math.cos(b) * r, 338.7 + Math.sin(b) * r, h), 0.017, 6); }
    // 大搖板：一整片木板平台架在中間一根橫木上，往東南傾
    { const c: P2 = [-181, 334.6], u: P2 = [0.86, 0.5], n: P2 = [-0.5, 0.86], q = (a: number, b: number, h: number): V3 => at(c[0] + u[0] * a + n[0] * b, c[1] + u[1] * a + n[1] * b, h), hy = (a: number) => 0.62 - a * 0.13;
      for (let i = 0; i < 9; i++) { const b0 = -1.9 + (i * 3.8) / 9, b1 = b0 + 3.8 / 9 - 0.035; quad(A.plank, [q(-2.5, b0, hy(-2.5)), q(2.5, b0, hy(2.5)), q(2.5, b1, hy(2.5)), q(-2.5, b1, hy(-2.5))], [0, 1, 0]); }
      for (const b of [-1.9, 1.9]) quad(A.logDark, [q(-2.5, b, hy(-2.5)), q(2.5, b, hy(2.5)), q(2.5, b, hy(2.5) - 0.24), q(-2.5, b, hy(-2.5) - 0.24)], [n[0] * Math.sign(b), 0, n[1] * Math.sign(b)]);
      for (const a of [-2.5, 2.5]) quad(A.logDark, [q(a, -1.9, hy(a)), q(a, 1.9, hy(a)), q(a, 1.9, hy(a) - 0.24), q(a, -1.9, hy(a) - 0.24)], [u[0] * Math.sign(a), 0, u[1] * Math.sign(a)]);
      rod('timber', q(0, -2, 0.2), q(0, 2, 0.2), 0.03, 8); }
    // 收起來的不鏽鋼伸縮門
    for (let i = 0; i < 9; i++) { const x = -184.4 + i * 0.42, z = 329.4 + i * 0.07, hh = 1.35; for (const d of [-0.32, 0.32]) rod('steel', at(x, z + d, 0), at(x, z + d, hh), 0.0055, 5); rod('steel', at(x, z - 0.32, hh), at(x, z, hh + 0.32), 0.0055, 5); rod('steel', at(x, z, hh + 0.32), at(x, z + 0.32, hh), 0.0055, 5); for (const h of [0.35, 0.95]) rod('steel', at(x, z - 0.32, h), at(x, z + 0.32, h), 0.004, 4); }
    // 白色小棚（淺綠屋頂）
    { const c: P2 = [-163.8, 321.4], u: P2 = [0.99, 0.13]; const Y0 = gy(c[0], c[1]); for (const a of [-6.6, 0, 6.6]) for (const b of [-3.4, 3.4]) { const q: P2 = [c[0] + u[0] * a - u[1] * b, c[1] + u[1] * a + u[0] * b]; tube(A.frame, [q[0] * M, gy(q[0], q[1]) - 0.03, q[1] * M], [q[0] * M, Y0 + 3 * K, q[1] * M], 0.013, 0.013, 6); }
      block(A.frame, rot(c, u, 14.6, 8.4), Y0 + 2.9 * K, Y0 + 3.02 * K, 0.002); block(A.mint, rot(c, u, 15, 8.8), Y0 + 3.02 * K, Y0 + 3.14 * K, 0.002); }
    // 木電線桿
    { const x = -152.6, z = 338.4, y = gy(x, z); tube(A.logDark, [x * M, y - 0.05, z * M], [x * M, y + 8.6 * K, z * M], 0.018, 0.013, 8); tube(A.timber, [(x - 0.9) * M, y + 8 * K, z * M], [(x + 0.9) * M, y + 8 * K, z * M], 0.008, 0.008, 5); }
  }

  // ── 綠色網圍籬 ──
  for (const line of [[[-183.8, 327.4], [-170, 329.4], [-156.6, 331.4], [-156.6, 341.2]], [[-156.6, 342.8], [-150.6, 351.5], [-145.2, 360.4]], [[-198.4, 344.6], [-191, 345], [-184.8, 343.6]]] as P2[][])
    for (let i = 1; i < line.length; i++) {
      const L = Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]), m = Math.max(1, Math.round(L / 2.6)), V = (t: number, h: number): V3 => { const q = lerp(line[i - 1], line[i], t); return [q[0] * M, gy(q[0], q[1]) + h * K, q[1] * M]; }, u = dir(line[i - 1], line[i]);
      for (let j = 0; j < m; j++) {
        tube(A.fence, V(j / m, -0.2), V(j / m, 1.85), 0.0085, 0.0085, 5);
        for (const h of [0.12, 1.8]) tube(A.fence, V(j / m, h), V((j + 1) / m, h), 0.0045, 0.0045, 4);
        quad(A.mesh, [V(j / m, 0.12), V((j + 1) / m, 0.12), V((j + 1) / m, 1.8), V(j / m, 1.8)], [-u[1], 0, u[0]]);
      }
      tube(A.fence, V(1, -0.2), V(1, 1.85), 0.0085, 0.0085, 5);
    }

  // ── 白色貨櫃屋：L 形，三座；浪板直紋、門窗、屋頂邊框 ──
  {
    const box = (c: P2, u: P2, l: number, w: number, face: 1 | -1, open: Array<[number, number, 'door' | 'win']>) => {
      const y0 = Math.max(gy(c[0], c[1]), yT) + 0.05, h = 2.75 * K, n: P2 = [-u[1], u[0]];
      block(A.concDark, rot(c, u, l - 0.4, w - 0.4), y0 - 0.2, y0, 0.002); block(A.white, rot(c, u, l, w), y0, y0 + h, 0.004); block(A.rib, rot(c, u, l + 0.12, w + 0.12), y0 + h - 0.028, y0 + h + 0.006, 0.002);
      const R = Math.round(l / 0.45);
      for (const sg of [-1, 1]) for (let i = 1; i < R; i++) { const a = -l / 2 + (l * i) / R; if (sg === face && open.some((o) => Math.abs(a - o[0]) < o[1] / 2 + 0.25)) continue; block(A.rib, rot([c[0] + u[0] * a + n[0] * sg * (w / 2 + 0.02), c[1] + u[1] * a + n[1] * sg * (w / 2 + 0.02)], u, 0.1, 0.07), y0 + 0.02, y0 + h - 0.03, 0.001); }
      for (const [a, ww, k] of open) { const q: P2 = [c[0] + u[0] * a + n[0] * face * (w / 2 + 0.03), c[1] + u[1] * a + n[1] * face * (w / 2 + 0.03)], b = k === 'door' ? 0.01 : 0.95 * K; block(A.rib, rot(q, u, ww + 0.2, 0.1), y0 + b - (k === 'door' ? 0 : 0.012), y0 + 2.12 * K + 0.012, 0.001); block(A.glass, rot([q[0] + n[0] * face * 0.04, q[1] + n[1] * face * 0.04], u, ww, 0.08), y0 + b, y0 + 2.12 * K, 0.001); }
    };
    const u: P2 = [0.99, 0.13], v: P2 = [-0.13, 0.99];
    box([-191.6, 328.2], u, 9, 2.6, 1, [[-2.6, 1, 'door'], [-0.6, 1.5, 'win'], [2.2, 1.5, 'win']]);
    box([-197.4, 330.2], v, 6, 2.6, -1, [[0.9, 1, 'door'], [-1.2, 1.4, 'win']]);
    box([-198.2, 336.4], v, 6, 2.6, -1, [[-1.6, 1, 'door'], [0.8, 1.6, 'win']]);
  }

  // ---------- 田徑場西側看台棚 ----------
  // 2026-12-08 使用者：「不要那麼長，四周都是柱子，上方才是太陽能板」
  // 地上四排矮階座位；四周一圈鋼柱（前、後、兩端都有，沒有牆，整個通透）撐著鋼樑，屋頂就是一整片太陽能板。
  {
    const { al0, al1, ac0, ac1 } = STAND;
    const W = (al: number, ac: number): P2 => { const q = trackAt(al, ac); return [q[0] * M, q[1] * M]; };
    const V = (al: number, ac: number, y: number): V3 => { const q = trackAt(al, ac); return [q[0] * M, y, q[1] * M]; };
    const box = (b0: number, b1: number, c0: number, c1: number): P2[] => [W(b0, c0), W(b1, c0), W(b1, c1), W(b0, c1)];
    const gyT = (al: number, ac: number) => { const q = trackAt(al, ac); return gy(q[0], q[1]); };
    let yF = Infinity, yB = -Infinity;
    for (let al = al0; al <= al1; al += 4) { yF = Math.min(yF, gyT(al, ac1)); yB = Math.max(yB, gyT(al, ac0)); }
    yF += 0.02;
    // 座位：前面一條走道＋四排矮階（每階前緣一條藍色座椅），兩端各留 1.5 公尺給柱子
    const s0 = al0 + 1.5, s1 = al1 - 1.5, TIERS = 4, depth = (ac1 - 1.2 - (ac0 + 1.2)) / TIERS;
    const rise = Math.max(0.04, Math.min(0.08, (yB + 0.03 - yF) / TIERS));
    const foot = yF - 0.5;
    block(A.white, box(s0, s1, ac1 - 1.2, ac1), foot, yF, 0.01);
    for (let i = 0; i < TIERS; i++) {
      const cA = ac1 - 1.2 - depth * (i + 1), cB = ac1 - 1.2 - depth * i, yt = Math.max(yF + rise * (i + 1), gyT((s0 + s1) / 2, cA) + 0.03);
      block(A.white, box(s0, s1, cA, cB), foot, yt, 0.006);
      block(A.seat, box(s0 + 0.5, s1 - 0.5, cB - 0.55, cB - 0.1), yt, yt + 0.025, 0.004);
    }
    // 屋頂：前低後高的單斜面，前、後緣都比座位高出一個人以上
    const yTop = Math.max(yF + rise * TIERS, yB);
    const yRF = yTop + 3.0 * K, yRB = yTop + 3.4 * K;
    const yAt = (ac: number) => yRF + (yRB - yRF) * ((ac1 - ac) / (ac1 - ac0));
    const nrm: V3 = [0, 1, 0];
    // 四周的柱子：前、後兩排每 6 公尺一根，兩端中間再各一根
    const NA = Math.max(2, Math.round((al1 - al0) / 6)), col = 0.07 * K;
    const post = (al: number, ac: number) => tube(A.steel, V(al, ac, gyT(al, ac) - 0.02), V(al, ac, yAt(ac) - 0.02), col, col, 6);
    for (let i = 0; i <= NA; i++) { const al = al0 + ((al1 - al0) * i) / NA; post(al, ac1); post(al, ac0); }
    for (const al of [al0, al1]) post(al, (ac0 + ac1) / 2);
    // 鋼樑：四周一圈＋每根柱子上一條橫樑
    const beam = (a: V3, b: V3) => tube(A.steel, a, b, col * 0.75, col * 0.75, 6);
    const yb = (ac: number) => yAt(ac) - 0.03;
    beam(V(al0, ac1, yb(ac1)), V(al1, ac1, yb(ac1)));
    beam(V(al0, ac0, yb(ac0)), V(al1, ac0, yb(ac0)));
    for (let i = 0; i <= NA; i++) { const al = al0 + ((al1 - al0) * i) / NA; beam(V(al, ac1, yb(ac1)), V(al, ac0, yb(ac0))); }
    // 太陽能板：整個屋頂鋪滿（板與板之間留細縫，看得出一片一片），底下一層薄薄的鋁框
    const e = 0.4;
    quad(A.steel, [V(al0 - e, ac0 - e, yAt(ac0 - e) - 0.012), V(al1 + e, ac0 - e, yAt(ac0 - e) - 0.012), V(al1 + e, ac1 + e, yAt(ac1 + e) - 0.012), V(al0 - e, ac1 + e, yAt(ac1 + e) - 0.012)], [0, -1, 0]);
    quad(A.steel, [V(al0 - e, ac0 - e, yAt(ac0 - e) - 0.006), V(al0 - e, ac1 + e, yAt(ac1 + e) - 0.006), V(al1 + e, ac1 + e, yAt(ac1 + e) - 0.006), V(al1 + e, ac0 - e, yAt(ac0 - e) - 0.006)], nrm);
    const PA = Math.round((al1 - al0 + 2 * e) / 2), PC = 4, gap = 0.12;
    const la = (al1 - al0 + 2 * e) / PA, lc = (ac1 - ac0 + 2 * e) / PC;
    for (let i = 0; i < PA; i++) for (let j = 0; j < PC; j++) {
      const a0 = al0 - e + la * i + gap, a1 = al0 - e + la * (i + 1) - gap, c0 = ac0 - e + lc * j + gap, c1 = ac0 - e + lc * (j + 1) - gap;
      quad(A.solar, [V(a0, c0, yAt(c0) + 0.004), V(a0, c1, yAt(c1) + 0.004), V(a1, c1, yAt(c1) + 0.004), V(a1, c0, yAt(c0) + 0.004)], nrm);
    }
  }

  // ---------- 唯一下到田徑場的土路（沿馬路那側，順著地形）----------
  for (let i = 1; i < DIRT_PATH.length; i++) {
    const [ax, az] = DIRT_PATH[i - 1], [bx, bz] = DIRT_PATH[i];
    const L = Math.hypot(bx - ax, bz - az), nx = (-(bz - az) / L) * 1.2, nz = ((bx - ax) / L) * 1.2, NS = Math.max(2, Math.ceil(L / 2));
    for (let k = 0; k < NS; k++) {
      const t0 = k / NS, t1 = (k + 1) / NS;
      const p = (t: number, sgn: number): V3 => { const x = ax + (bx - ax) * t + nx * sgn, z = az + (bz - az) * t + nz * sgn; return [x * M, gy(x, z) + 0.03, z * M]; };
      quad(A.path, [p(t0, -1), p(t1, -1), p(t1, 1), p(t0, 1)], [0, 1, 0]);
    }
  }

  const colors: Record<Key, string> = {
    gravel: '#B7B4AE', conc: '#D9D3C6', concDark: '#B9B5AC', log: '#B98B5A', logDark: '#54392B', timber: '#7A4A30', plank: '#8A5B45', steel: '#A9B0B5', cable: '#5A5F64', rope: '#F0EBDD', barrel: '#F3F2EC', tunnel: '#2F3033',
    white: '#F4F3EE', rib: '#D5D8D8', glass: '#5C7C99', solar: '#2E4A78', frame: '#EEF0EF', mint: '#BFD8C6', fence: '#2F7A4D', mesh: '#5FA67C', red: '#B4553F', yellow: '#F0C22E', seat: '#3E6FA8', path: '#B8925E',
  };
  return { parts: keys.map((k) => ({ geo: A[k].geometry(), color: colors[k], k })) };
}

const FLAT = new Set(['gravel', 'conc', 'path', 'mesh', 'cable', 'red']);
export function OutdoorCenter() {
  const built = useMemo(build, []);
  const mats = useMemo(() => built.parts.map((p) => p.k === 'mesh'
    ? new THREE.MeshStandardMaterial({ color: p.color, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide })
    : new THREE.MeshStandardMaterial({ color: p.color, ...CLAY, ...(p.k === 'solar' ? { metalness: 0.25, roughness: 0.4 } : {}), ...(p.k === 'logDark' || p.k === 'frame' ? { side: THREE.DoubleSide } : {}) })), [built]);
  return (
    <group>
      {built.parts.map((p, i) => <mesh key={i} geometry={p.geo} material={mats[i]} receiveShadow castShadow={!FLAT.has(p.k)} />)}
    </group>
  );
}
