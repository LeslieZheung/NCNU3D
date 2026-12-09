// 研究生宿舍後方的棒球場、科技學院後方的暨大咖啡園、暨大農場、咆嘯山莊（原暨大狗舍；狗狗在 WutheringHeights.tsx）（位置與說明見 spotsHidden.ts）。
// 地面一律「貼著地形」鋪（drapePad），不會在斜坡上浮起一塊；每種顏色一個 mesh，灌木、咖啡豆、遮蔭樹各一個 InstancedMesh。

import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { CLAY, M } from '../lib/config';
import { centroid, pointInPoly, type P2 } from '../lib/geo';
import { mulberry32 } from '../lib/rng';
import { drapePad } from './AreaPads';
import { Acc, block, quad, rectAt, tube, type V3 } from './buildingGeometry';
import { getGrid, groundY } from './grid';
import { ARCHERY, BALL, BALL_ARC, BALL_SHEDS, COFFEE, COFFEE_POLY, FARM, GOLF_NET, TEMPLE, WH } from './spotsHidden';

const K = M * 1.6; // Q 版公尺（跟校門、校碑一樣）

const rot = (v: P2, a: number): P2 => [v[0] * Math.cos(a) - v[1] * Math.sin(a), v[0] * Math.sin(a) + v[1] * Math.cos(a)];
const add = (p: P2, v: P2, s: number): P2 => [p[0] + v[0] * s, p[1] + v[1] * s];
const toScene = (poly: P2[]): P2[] => poly.map(([x, z]) => [x * M, z * M]);
const norm2 = (v: P2): P2 => { const l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; };
const circle = (c: P2, r: number, N = 24): P2[] => Array.from({ length: N }, (_, i) => add(c, [Math.cos((i / N) * Math.PI * 2), Math.sin((i / N) * Math.PI * 2)], r));

interface Inst { pos: THREE.Vector3; scale: THREE.Vector3 }

function build() {
  const g = getGrid();
  const gy = (x: number, z: number, fb = 0) => groundY(g, x, z) ?? fb;
  const keys = ['outfield', 'dirt', 'infield', 'white', 'fence', 'yellow', 'concrete', 'blueRoof', 'grey', 'litter', 'soil', 'crop', 'fallow', 'house', 'roof', 'dark', 'yard', 'post', 'shedRoof',
    'granite', 'templeRed', 'tile', 'brickRed', 'gold', 'tileWhite', 'steel', 'shedGrey', 'shedRoof2', 'plaza', 'parapet',
    'wall', 'wRoof', 'rRoof', 'bRoof', 'turf', 'straw', 'tgtW', 'tgtK', 'tgtB', 'tgtR', 'tgtY', 'slab', 'stone', 'trunk', 'gateBlue', 'ironRoof', 'warn', 'cement', 'slabRoof'] as const;
  const A = Object.fromEntries(keys.map((k) => [k, new Acc()])) as Record<(typeof keys)[number], Acc>;
  for (const a of Object.values(A)) a.b = -1;
  const net = new Acc(); net.b = -1;
  const shrubs: Inst[] = [], berries: Inst[] = [], shade: Inst[] = [], lanterns: Inst[] = [], golds: Inst[] = [];
  const roundWins: Array<{ pos: THREE.Vector3; yaw: number }> = [];
  const greenhouses: Array<{ pos: THREE.Vector3; len: number; r: number; yaw: number }> = [];
  const rnd = mulberry32(8812);

  /** 地上的方盒子：中心 (x, z)、u 方向、半長寬（公尺，地圖比例）、高度（Q 版公尺） */
  const box = (acc: Acc, x: number, z: number, u: P2, hu: number, hn: number, y0: number, y1: number, r = 0.01) => {
    const yb = gy(x, z);
    block(acc, rectAt(x * M, z * M, u, [-u[1], u[0]], hu * M, hn * M), y0 <= 0 ? yb - 0.3 : yb + y0 * K, yb + y1 * K, r);
  };
  /** 柵欄：沿折線每 step 公尺一根柱子，上下兩道橫桿 */
  const fence = (pts: P2[], h: number, step: number, closed: boolean, postAcc: Acc, railAcc: Acc, panel?: Acc) => {
    const ring = closed ? [...pts, pts[0]] : pts;
    const P: Array<{ x: number; z: number }> = [];
    for (let i = 1; i < ring.length; i++) {
      const [ax, az] = ring[i - 1], [bx, bz] = ring[i];
      const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / step));
      for (let k = 0; k < n; k++) P.push({ x: ax + ((bx - ax) * k) / n, z: az + ((bz - az) * k) / n });
    }
    if (!closed) P.push({ x: ring[ring.length - 1][0], z: ring[ring.length - 1][1] });
    const top = (p: { x: number; z: number }, y: number): V3 => [p.x * M, gy(p.x, p.z) + y * K, p.z * M];
    for (const p of P) tube(postAcc, top(p, -0.1), top(p, h), 0.05 * K, 0.05 * K, 6);
    const last = closed ? P.length : P.length - 1;
    for (let i = 0; i < last; i++) {
      const a = P[i], b = P[(i + 1) % P.length];
      for (const y of [h * 0.35, h * 0.95]) tube(railAcc, top(a, y), top(b, y), 0.03 * K, 0.03 * K, 5);
      if (panel) {
        const a0 = top(a, 0.05), b0 = top(b, 0.05), b1 = top(b, h), a1 = top(a, h);
        const nx = -(b0[2] - a0[2]), nz = b0[0] - a0[0], l = Math.hypot(nx, nz) || 1;
        const quadBoth = (p: V3[], n: V3) => {
          const i0 = panel.pos.length / 3;
          for (const q of p) panel.v(q[0], q[1], q[2], n[0], n[1], n[2]);
          panel.idx.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3, i0, i0 + 2, i0 + 1, i0, i0 + 3, i0 + 2);
        };
        quadBoth([a0, b0, b1, a1], [nx / l, 0, nz / l]);
      }
    }
  };

  // ---------- 棒球場、射箭場、高爾夫球練習場（研究生宿舍後方，照 Google 衛星）----------
  {
    const H = BALL.H, bis = BALL.bis;
    const f1 = rot(bis, Math.PI / 4), f2 = rot(bis, -Math.PI / 4), perp: P2 = [-bis[1], bis[0]];
    const y0 = gy(H[0], H[1]);
    const arc = BALL_ARC;
    drapePad(A.outfield, toScene([H, ...arc]), 0.03, y0);
    // 外野修剪的弧線（衛星上看得到一圈淺色的割草痕）
    const mowArc: P2[] = [];
    for (let a = -45; a <= 45; a += 3) mowArc.push(add(H, rot(bis, (a * Math.PI) / 180), 62 + (a + 45) / 90 * 6));
    for (let i = 1; i < mowArc.length; i++) {
      const p = mowArc[i - 1], q = mowArc[i], m: P2 = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
      const u: P2 = [(q[0] - p[0]), (q[1] - p[1])], l = Math.hypot(u[0], u[1]);
      drapePad(A.infield, toScene(rectAt(m[0], m[1], [u[0] / l, u[1] / l], [-u[1] / l, u[0] / l], l / 2 + 0.2, 0.5)), 0.04, y0);
    }
    // 內野紅土：以投手丘為圓心、半徑 29 公尺的圓，只留界內那一段（衛星上那一大片圓形紅土）
    const mound = add(H, bis, 18.4);
    const inArc: P2[] = [];
    for (let a = -180; a < 180; a += 4) {
      const p = add(mound, rot(bis, (a * Math.PI) / 180), 29);
      const dx = p[0] - H[0], dz = p[1] - H[1], l = Math.hypot(dx, dz);
      if ((dx * bis[0] + dz * bis[1]) / l >= Math.cos(Math.PI / 4)) inArc.push(p);
    }
    drapePad(A.dirt, toScene([add(H, bis, -2), add(H, f2, 8), ...inArc, add(H, f1, 8)]), 0.04, y0);
    drapePad(A.dirt, toScene(circle(mound, 2.8)), 0.06, y0);
    drapePad(A.dirt, toScene(circle(H, 4.2)), 0.06, y0);
    for (const b of [add(H, f1, 27.4), add(H, bis, 38.75), add(H, f2, 27.4), H]) {
      drapePad(A.white, toScene(rectAt(b[0], b[1], f1, f2, 0.75, 0.75)), 0.075, y0);
    }
    drapePad(A.white, toScene(rectAt(mound[0], mound[1], perp, bis, 0.6, 0.18)), 0.075, y0);
    // 兩條界外線
    for (const [f, end] of [[f1, arc[arc.length - 1]], [f2, arc[0]]] as const) {
      const L = Math.hypot(end[0] - H[0], end[1] - H[1]);
      const mid = add(H, f, L / 2), n: P2 = [-f[1], f[0]];
      drapePad(A.white, toScene(rectAt(mid[0], mid[1], f, n, L / 2, 0.22)), 0.07, y0);
    }
    fence(arc, 1.5, 4, false, A.fence, A.yellow, A.fence);
    // 本壘後方的擋球網（衛星上本壘後面一片暗色的網）
    const back: P2[] = [];
    for (let a = 110; a <= 250; a += 14) back.push(add(H, rot(bis, (a * Math.PI) / 180), 9));
    fence(back, 6, 3, false, A.grey, A.grey, net);
    // 兩邊的球員休息區（界外線外側）
    for (const [f, side] of [[f1, 1], [f2, -1]] as const) {
      const n: P2 = [-f[1] * side, f[0] * side];
      const c = add(add(H, f, 15), n, 6);
      box(A.concrete, c[0], c[1], f, 4.5, 1.4, 0, 2.0, 0.01);
      box(A.blueRoof, c[0], c[1], f, 5.0, 1.8, 2.0, 2.25, 0.01);
    }
    // 外野牆外的看台長椅（衛星上西側牆外一排）
    {
      const d = rot(bis, (-8 * Math.PI) / 180), c = add(H, d, 97), u: P2 = [-d[1], d[0]];
      box(A.wall, c[0], c[1], u, 6, 0.9, 0, 0.9, 0.01);
    }

    // 球場旁的建築：白色屋頂（打擊棚、倉庫）、紅色屋頂（資源回收場）、咖啡色小倉庫
    const roofAcc = { white: A.wRoof, red: A.rRoof, brown: A.bRoof } as const;
    for (const s of BALL_SHEDS) {
      const n: P2 = [-s.u[1], s.u[0]];
      const corners = rectAt(s.c[0], s.c[1], s.u, n, s.hu, s.hn);
      const yb = Math.min(...corners.map((p) => gy(p[0], p[1])), gy(s.c[0], s.c[1]));
      const yw = yb + s.h * K;
      block(s.roof === 'red' ? A.house : A.wall, toScene(corners), yb - 0.4, yw, 0.01);
      // 門、窗（長邊兩側各一排）
      for (const side of [1, -1]) {
        for (let a = -s.hu + 2.5; a <= s.hu - 2; a += 4.5) {
          const p = add(add(s.c, s.u, a), n, side * (s.hn + 0.05));
          const isDoor = Math.abs(a + s.hu - 2.5) < 0.1;
          block(A.dark, toScene(rectAt(p[0], p[1], s.u, n, isDoor ? 0.8 : 0.9, 0.06)), yb + (isDoor ? 0.05 : 1.2) * K, yb + (isDoor ? 2.0 : 2.1) * K, 0.003);
        }
      }
      // 山形屋頂：屋脊沿長邊、四周出簷 0.6 公尺
      const o = 0.6, rise = Math.min(s.hn, 5) * 0.32 * (K / M);
      const L = (a: number, b: number, y: number): V3 => {
        const p = add(add(s.c, s.u, a), n, b);
        return [p[0] * M, y, p[1] * M];
      };
      const hu = s.hu + o, hn = s.hn + o, ye = yw - 0.02, yr = yw + rise * M;
      const acc = roofAcc[s.roof];
      for (const side of [1, -1]) {
        const nn: V3 = [n[0] * side * 0.6, 0.8, n[1] * side * 0.6];
        quad(acc, [L(-hu, side * hn, ye), L(hu, side * hn, ye), L(hu, 0, yr), L(-hu, 0, yr)], nn);
        // 屋頂厚度（簷口一圈）
        quad(acc, [L(-hu, side * hn, ye - 0.05), L(hu, side * hn, ye - 0.05), L(hu, side * hn, ye), L(-hu, side * hn, ye)], [n[0] * side, 0, n[1] * side]);
      }
      for (const end of [1, -1]) {
        const ue: V3 = [s.u[0] * end, 0, s.u[1] * end];
        quad(s.roof === 'red' ? A.house : A.wall, [L(end * s.hu, s.hn, yw), L(end * s.hu, -s.hn, yw), L(end * s.hu, 0, yr - 0.01), L(end * s.hu, 0, yr - 0.01)], ue);
      }
    }

    // 高爾夫球練習場：打擊棚南邊用高網圍起來（四周＋上面一層網）
    {
      const hN = 6.5;
      fence(GOLF_NET, hN, 5, true, A.steel, A.steel, net);
      const yTop = Math.max(...GOLF_NET.map((p) => gy(p[0], p[1]))) + hN * K;
      const i0 = net.pos.length / 3;
      for (const p of GOLF_NET) net.v(p[0] * M, yTop, p[1] * M, 0, 1, 0);
      net.idx.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3, i0, i0 + 2, i0 + 1, i0, i0 + 3, i0 + 2);
      // 網裡的人工草皮打擊墊＋距離牌
      const c = centroid(GOLF_NET) as P2;
      drapePad(A.turf, toScene(GOLF_NET.map((p) => [c[0] + (p[0] - c[0]) * 0.92, c[1] + (p[1] - c[1]) * 0.92] as P2)), 0.05, gy(c[0], c[1]));
      const gu = norm2([GOLF_NET[2][0] - GOLF_NET[1][0], GOLF_NET[2][1] - GOLF_NET[1][1]]);
      const gs = norm2([GOLF_NET[0][0] - GOLF_NET[1][0], GOLF_NET[0][1] - GOLF_NET[1][1]]);
      for (let k = -1; k <= 1; k++) {
        const pp = add(add(c, gu, k * 9), gs, 3);
        drapePad(A.white, toScene(circle(pp, 1.4, 16)), 0.07, gy(pp[0], pp[1]));
      }
    }

    // 射箭場：西南邊白色長棚前的射擊線、往東北一排箭靶（草靶＋彩色靶面朝射擊線）
    {
      const S = ARCHERY.shoot, T = ARCHERY.target;
      const ax = norm2([T[0] - S[0], T[1] - S[1]]), side: P2 = [-ax[1], ax[0]];
      drapePad(A.white, toScene(rectAt(S[0], S[1], side, ax, 11, 0.3)), 0.07, gy(S[0], S[1]));
      // 每 10 公尺一條距離線（淡淡的）
      const dist = Math.hypot(T[0] - S[0], T[1] - S[1]);
      for (let d = 10; d < dist - 4; d += 10) {
        const p = add(S, ax, d);
        drapePad(A.infield, toScene(rectAt(p[0], p[1], side, ax, 10, 0.25)), 0.05, gy(p[0], p[1]));
      }
      const faces: Array<[Acc, number]> = [[A.tgtW, 0.62], [A.tgtK, 0.5], [A.tgtB, 0.38], [A.tgtR, 0.26], [A.tgtY, 0.13]];
      for (let k = -2; k <= 2; k++) {
        const p = add(T, side, k * 4);
        const yb = gy(p[0], p[1]);
        // 靶架：草捆（稍微往後仰）
        block(A.straw, toScene(rectAt(p[0], p[1], side, ax, 0.75 * (K / M), 0.35 * (K / M))), yb - 0.2, yb + 1.5 * K, 0.01);
        const cY = yb + 1.0 * K;
        faces.forEach(([acc, r], i) => {
          const fwd = -(0.36 * K / M) - 0.02 * i;
          const c0 = add(p, ax, fwd), c1 = add(p, ax, fwd - 0.03);
          tube(acc, [c0[0] * M, cY, c0[1] * M], [c1[0] * M, cY, c1[1] * M], r * K, r * K, 20);
        });
      }
      // 射擊線上的箭架（幾根細柱）
      for (let k = -3; k <= 3; k += 2) {
        const p = add(add(S, side, k * 2.5), ax, -1.5);
        const yb = gy(p[0], p[1]);
        tube(A.steel, [p[0] * M, yb, p[1] * M], [p[0] * M, yb + 1.0 * K, p[1] * M], 0.04 * K, 0.04 * K, 6);
      }
    }
  }

  // ---------- 暨大咖啡園：森林裡散種的咖啡樹（深綠灌木＋紅色咖啡果），一叢叢散落、中間穿插大樹（大樹在 Trees.tsx）----------
  {
    const c: P2 = [COFFEE.x, COFFEE.z];
    drapePad(A.litter, toScene(COFFEE_POLY), 0.03, gy(c[0], c[1]));
    // 一叢一叢：先撒幾十個叢心，每叢 3～7 棵
    const N = 46;
    for (let q = 0; q < N; q++) {
      let cx = 0, cz = 0;
      for (let tries = 0; tries < 20; tries++) {
        cx = c[0] + (rnd() * 2 - 1) * COFFEE.hu; cz = c[1] + (rnd() * 2 - 1) * COFFEE.hn;
        if (pointInPoly(cx, cz, COFFEE_POLY)) break;
      }
      const cnt = 3 + Math.floor(rnd() * 5);
      for (let k = 0; k < cnt; k++) {
        const t = rnd() * Math.PI * 2, d = 1 + rnd() * 3.2;
        const px = cx + Math.cos(t) * d, pz = cz + Math.sin(t) * d;
        if (!pointInPoly(px, pz, COFFEE_POLY)) continue;
        const y = gy(px, pz);
        const r = 0.65 * K * (0.8 + rnd() * 0.4);
        shrubs.push({ pos: new THREE.Vector3(px * M, y + r * 0.95, pz * M), scale: new THREE.Vector3(r, r * 1.2, r) });
        for (let b2 = 0; b2 < 3; b2++) {
          const tt = rnd() * Math.PI * 2, e = 0.2 + rnd() * 0.6;
          berries.push({ pos: new THREE.Vector3(px * M + Math.cos(tt) * r * 0.95 * Math.cos(e), y + r * 0.95 + Math.sin(e) * r * 1.1, pz * M + Math.sin(tt) * r * 0.95 * Math.cos(e)), scale: new THREE.Vector3(1, 1, 1).multiplyScalar(0.11 * K) });
        }
      }
    }
  }

  // ---------- 暨大農場：空地上的菜畦（有的種了、有的休耕）、一座溫室、一間小工具房 ----------
  {
    drapePad(A.fallow, toScene(FARM), 0.03, gy(-530, -260));
    const u: P2 = [1, 0], n: P2 = [0, 1];
    let i = 0;
    for (let z = -338; z <= -192; z += 9) {
      for (let x = -560; x <= -476; x += 17) {
        const hu = 7, hn = 3.2;
        const corners = rectAt(x, z, u, n, hu + 1, hn + 1);
        if (!corners.every((p) => pointInPoly(p[0], p[1], FARM))) continue;
        if ((x > -500 && z < -318) || (x < -548 && z > -212)) continue; // 溫室、工具房的位置
        i++;
        drapePad(A.soil, toScene(rectAt(x, z, u, n, hu, hn)), 0.045, gy(x, z));
        if (i % 3 !== 0) {
          for (const off of [-2.1, -0.7, 0.7, 2.1]) drapePad(A.crop, toScene(rectAt(x, z + off, u, n, hu - 0.6, 0.42)), 0.06, gy(x, z));
        }
      }
    }
    const gp: P2 = [-484, -332];
    greenhouses.push({ pos: new THREE.Vector3(gp[0] * M, gy(gp[0], gp[1]), gp[1] * M), len: 18 * M, r: 3.4 * K, yaw: 0 });
    box(A.house, -556, -200, u, 2.4, 1.8, 0, 2.4, 0.01);
    box(A.shedRoof, -556, -200, u, 2.8, 2.2, 2.4, 2.6, 0.01);
  }

  // ---------- 咆嘯山莊（原暨大狗舍，2026-12-09 使用者）：石磚階梯 → 鐵網門 → 前棟 → 30 公尺步道 → 30×30 柵欄＋後棟 ----------
  // 狗狗與遛狗動畫在 WutheringHeights.tsx；這裡只有不會動的房子、步道、柵欄
  {
    const W = WH, ax = W.ax;
    const u: P2 = [1, 0], nn: P2 = [0, 1];
    // 服務道路終點接到第一階：一小段泥土路
    drapePad(A.soil, toScene(rectAt(ax, (W.road[1] + W.stepS) / 2 + 1, u, nn, 2.2, 2.2)), 0.03, gy(ax, W.stepS));
    // 上坡踏石（照使用者 2026-12-09 照片）：草坡上一塊一塊單片的長方形米黃踏石，中間露出綠草；左邊（西）是裸露的泥土坡、右邊整片草
    // 每塊都比下面那塊高一點，看得出在爬坡
    drapePad(A.turf, toScene(rectAt(ax + 1.2, (W.stepS + W.stepN) / 2, u, nn, 3.8, (W.stepS - W.stepN) / 2)), 0.03, gy(ax, (W.stepS + W.stepN) / 2));
    drapePad(A.soil, toScene(rectAt(ax - 4.6, (W.stepS + W.stepN) / 2, u, nn, 2.6, (W.stepS - W.stepN) / 2 + 0.5)), 0.035, gy(ax - 4.6, (W.stepS + W.stepN) / 2));
    const rows = Math.round((W.stepS - W.stepN) / 1.25);
    for (let i = 0; i < rows; i++) {
      const z = W.stepS - 0.6 - i * 1.25;
      const off = (i % 2 ? 0.25 : -0.2) + (i % 3 === 0 ? 0.15 : 0);
      const yb = gy(ax, z);
      block(A.stone, rectAt((ax + off) * M, z * M, u, nn, 1.05 * M, 0.38 * M), yb - 0.3, yb + (0.05 + i * 0.045) * K, 0.01);
    }
    // 鐵網門右邊一棵粗壯的大樹（照片右上角）：樹幹＋三團樹冠
    {
      const tx = ax + 4.6, tz = W.gateZ + 1.2, yb = gy(tx, tz);
      tube(A.trunk, [tx * M, yb - 0.05, tz * M], [tx * M, yb + 3.6 * K, tz * M], 0.45 * K, 0.3 * K, 10);
      tube(A.trunk, [tx * M, yb + 2.8 * K, tz * M], [(tx + 1.2) * M, yb + 3.8 * K, (tz + 0.6) * M], 0.16 * K, 0.12 * K, 8);
      for (const [dx, dz, dy, r] of [[0.4, 0.4, 4.8, 2.3], [1.8, 1.2, 4.2, 1.7], [-0.6, 1.4, 4.3, 1.5]] as const) {
        shade.push({ pos: new THREE.Vector3((tx + dx) * M, yb + dy * K, (tz + dz) * M), scale: new THREE.Vector3(r, r * 0.82, r).multiplyScalar(K) });
      }
    }
    // 鐵網圍欄＋鐵網門（照片）：灰藍色鋼管框、整面鐵網，門在中間偏左、兩扇往裡開；黃色警示牌掛在網上
    const gw = W.outer.x1; // 圍欄東端＝外圍大圍欄
    {
      const z = W.gateZ, yb = gy(ax, z), H = 2.1, hw = 1.6;
      const P = (x: number, y: number, zz = z): V3 => [x * M, yb + y * K, zz * M];
      const panel = (x0: number, x1: number) => {
        for (const y of [0.08, H]) tube(A.gateBlue, P(x0, y), P(x1, y), 0.045 * K, 0.045 * K, 6);
        tube(A.gateBlue, P(x1, -0.1), P(x1, H + 0.1), 0.07 * K, 0.07 * K, 8);
        const i0 = net.pos.length / 3;
        for (const q of [P(x0, 0.08), P(x1, 0.08), P(x1, H), P(x0, H)]) net.v(q[0], q[1], q[2], 0, 0, 1);
        net.idx.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3, i0, i0 + 2, i0 + 1, i0, i0 + 3, i0 + 2);
      };
      tube(A.gateBlue, P(W.outer.x0, -0.1), P(W.outer.x0, H + 0.1), 0.07 * K, 0.07 * K, 8);
      for (let x = W.outer.x0; x < ax - hw - 0.1; x += 2.8) panel(x, Math.min(ax - hw, x + 2.8));
      panel(ax + hw, ax + 2.6);
      for (let x = ax + 2.6; x < gw - 0.1; x += 2.8) panel(x, Math.min(gw, x + 2.8));
      // 兩扇門往裡開（北）
      for (const s of [-1, 1]) {
        const hx = ax + s * hw, ex = ax + s * 0.35, ez = z - 1.3;
        for (const y of [0.12, 1.05, 1.95]) tube(A.gateBlue, P(hx, y), P(ex, y, ez), 0.04 * K, 0.04 * K, 6);
        tube(A.gateBlue, P(ex, 0.12, ez), P(ex, 1.95, ez), 0.05 * K, 0.05 * K, 6);
        const i0 = net.pos.length / 3;
        for (const q of [P(hx, 0.12), P(ex, 0.12, ez), P(ex, 1.95, ez), P(hx, 1.95)]) net.v(q[0], q[1], q[2], 0, 0, 1);
        net.idx.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3, i0, i0 + 2, i0 + 1, i0, i0 + 3, i0 + 2);
      }
      // 黃色警示牌（掛在門右邊那片網上）
      block(A.warn, rectAt((ax + hw + 0.55) * M, (z + 0.06) * M, u, nn, 0.4 * M, 0.03 * M), yb + 1.05 * K, yb + 1.75 * K, 0.004);
      block(A.templeRed, rectAt((ax + hw + 0.55) * M, (z + 0.1) * M, u, nn, 0.16 * M, 0.02 * M), yb + 1.45 * K, yb + 1.62 * K, 0.002);
      block(A.dark, rectAt((ax + hw + 0.55) * M, (z + 0.1) * M, u, nn, 0.28 * M, 0.02 * M), yb + 1.15 * K, yb + 1.3 * K, 0.002);
    }
    // 門後一大片鐵皮屋簷（照片）：細鋼柱撐著、往南微微斜，從鐵網圍欄蓋到前棟中段，步道走在底下
    {
      const z0 = W.gateZ - 0.3, z1 = W.front.z - 1, x0 = ax - 5.5, x1 = W.front.x - W.front.hx;
      const yb = gy(ax, (z0 + z1) / 2);
      for (const x of [x0, ax - 1.8, ax + 2]) for (const z of [z0, (z0 + z1) / 2, z1]) {
        if (x === ax - 1.8 || x === ax + 2) { if (z !== z0 && z !== z1) continue; }
        tube(A.steel, [x * M, gy(x, z) - 0.05, z * M], [x * M, yb + (z === z0 ? 2.75 : 3.05) * K, z * M], 0.06 * K, 0.06 * K, 6);
      }
      tube(A.steel, [x0 * M, yb + 2.75 * K, z0 * M], [x1 * M, yb + 2.75 * K, z0 * M], 0.06 * K, 0.06 * K, 6);
      const quadIron = (p: V3[]) => {
        for (const [dy, ny] of [[0, 1], [-0.06 * K, -1]] as const) {
          const q = p.map((v) => [v[0], v[1] + dy, v[2]] as V3);
          quad(A.ironRoof, ny > 0 ? q : [q[0], q[3], q[2], q[1]], [0, ny, 0]);
        }
      };
      quadIron([[(x0 - 0.4) * M, yb + 2.85 * K, (z0 + 0.6) * M], [(x1 + 0.2) * M, yb + 2.85 * K, (z0 + 0.6) * M], [(x1 + 0.2) * M, yb + 3.15 * K, (z1 - 0.4) * M], [(x0 - 0.4) * M, yb + 3.15 * K, (z1 - 0.4) * M]]);
    }
    // 步道：鐵門到柵欄門 30 公尺，一片片米黃石板
    for (let z = W.gateZ - 0.8; z >= W.pathN + 0.5; z -= 1.4) drapePad(A.stone, toScene(rectAt(ax, z, u, nn, 1.5, 0.55)), 0.05, gy(ax, z));
    // 前棟：步道東側、門朝步道（西）；照片是灰白水泥一層樓、平屋頂，屋頂板往外伸出一圈
    {
      const F = W.front, wx = F.x - F.hx;
      box(A.cement, F.x, F.z, nn, F.hz, F.hx, 0, 3.0, 0.012);
      box(A.slabRoof, F.x - 0.3, F.z, nn, F.hz + 0.6, F.hx + 0.9, 3.0, 3.3, 0.012);
      // 屋簷下兩根細柱
      // 西面（朝步道）：兩扇門、三扇窗
      for (const dz of [-3, 4]) box(A.dark, wx - 0.02, F.z + dz, nn, 0.7, 0.04, 0.05, 2.1, 0.003);
      for (const dz of [-6, 0.5, 6.5]) box(A.dark, wx - 0.02, F.z + dz, nn, 0.9, 0.04, 1.2, 2.2, 0.003);
      // 門前水泥地
      drapePad(A.concrete, toScene(rectAt(wx - 1.2, F.z, u, nn, 1.2, F.hz)), 0.04, gy(wx - 1.2, F.z));
    }
    // 圍欄（2026-12-09 使用者標示修改）：
    //  - 前段：鐵網門那一道往北，西側到前棟北端左右、東側到前棟北端；再往北兩側沒有圍欄（前棟與狗籠之間是開放的）
    //  - 後段狗籠：活動空間＋後棟整個圍起來，朝步道那一面（南）中間一扇鐵門正對步道
    {
      const O = W.outer, Y = W.yard, g0 = 1.8;
      const frontN = W.front.z - W.front.hz;
      fence([[O.x0, W.gateZ], [O.x0, frontN + 6]], 2.1, 2.8, false, A.gateBlue, A.gateBlue, net);
      fence([[O.x1, W.gateZ], [O.x1, frontN]], 2.1, 2.8, false, A.gateBlue, A.gateBlue, net);
      fence([[ax + g0, Y.z1], [O.x1, Y.z1], [O.x1, O.z0], [O.x0, O.z0], [O.x0, Y.z1], [ax - g0, Y.z1]], 2.1, 2.8, false, A.gateBlue, A.gateBlue, net);
      // 狗籠鐵門：灰藍鋼管框＋鐵網，兩側門柱較粗，門扇半開（往步道那邊）
      const yb = gy(ax, Y.z1);
      const P = (x: number, y: number, z: number): V3 => [x * M, yb + y * K, z * M];
      for (const sx of [-1, 1]) tube(A.gateBlue, P(ax + sx * g0, -0.1, Y.z1), P(ax + sx * g0, 2.3, Y.z1), 0.08 * K, 0.08 * K, 8);
      tube(A.gateBlue, P(ax - g0, 2.25, Y.z1), P(ax + g0, 2.25, Y.z1), 0.06 * K, 0.06 * K, 6);
      const hx = ax - g0, ex = ax - g0 + 1.4, ez = Y.z1 + 2.6;
      for (const y of [0.12, 1.0, 1.95]) tube(A.gateBlue, P(hx, y, Y.z1), P(ex, y, ez), 0.04 * K, 0.04 * K, 6);
      tube(A.gateBlue, P(ex, 0.12, ez), P(ex, 1.95, ez), 0.05 * K, 0.05 * K, 6);
      const i0 = net.pos.length / 3;
      for (const q of [P(hx, 0.12, Y.z1), P(ex, 0.12, ez), P(ex, 1.95, ez), P(hx, 1.95, Y.z1)]) net.v(q[0], q[1], q[2], 0, 0, 1);
      net.idx.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3, i0, i0 + 2, i0 + 1, i0, i0 + 3, i0 + 2);
    }
    // 開放式 30×30 狗狗活動空間（不另圍柵欄）：一片土黃地、步道走到底、水盆（2026-12-09 使用者：紅色小狗屋拿掉）
    {
      const Y = W.yard;
      drapePad(A.yard, toScene([[Y.x0, Y.z0], [Y.x1, Y.z0], [Y.x1, Y.z1], [Y.x0, Y.z1]]), 0.03, gy(ax, (Y.z0 + Y.z1) / 2));
      for (let z = Y.z1 - 1; z >= Y.z0 + 3; z -= 1.6) drapePad(A.stone, toScene(rectAt(ax, z, u, nn, 1.1, 0.5)), 0.05, gy(ax, z));
      box(A.gateBlue, ax - 5, Y.z1 - 3, u, 0.5, 0.5, 0, 0.25, 0.05);
    }
    // 後棟：活動空間東側、跟前棟一樣（灰白水泥一層樓、平屋頂、長邊往內、門朝步道）
    {
      const B = W.back, wx = B.x - B.hx;
      box(A.cement, B.x, B.z, nn, B.hz, B.hx, 0, 3.0, 0.012);
      box(A.slabRoof, B.x - 0.3, B.z, nn, B.hz + 0.6, B.hx + 0.9, 3.0, 3.3, 0.012);
      for (const dz of [-3, 4]) box(A.dark, wx - 0.02, B.z + dz, nn, 0.7, 0.04, 0.05, 2.1, 0.003);
      for (const dz of [-6, 0.5, 6.5]) box(A.dark, wx - 0.02, B.z + dz, nn, 0.9, 0.04, 1.2, 2.2, 0.003);
      drapePad(A.concrete, toScene(rectAt(wx - 1.2, B.z, u, nn, 1.2, B.hz)), 0.04, gy(wx - 1.2, B.z));
      // 後棟門前到步道邊、往北一直到圍欄：一大片鐵皮屋簷（2026-12-09 使用者：跟前棟門後那片一樣）
      const x0 = ax - 3.5, x1 = wx, z0 = W.yard.z0 + 0.5, z1 = B.z + B.hz + 1;
      const yb = gy((x0 + x1) / 2, (z0 + z1) / 2);
      for (const z of [z0, (z0 + z1) / 2, z1]) tube(A.steel, [x0 * M, gy(x0, z) - 0.05, z * M], [x0 * M, yb + 2.8 * K, z * M], 0.06 * K, 0.06 * K, 6);
      tube(A.steel, [x0 * M, yb + 2.8 * K, z0 * M], [x0 * M, yb + 2.8 * K, z1 * M], 0.06 * K, 0.06 * K, 6);
      for (const [dy, ny] of [[0, 1], [-0.06 * K, -1]] as const) {
        const q: V3[] = [[(x0 - 0.5) * M, yb + 2.85 * K + dy, (z1 + 0.4) * M], [(x1 + 0.2) * M, yb + 3.15 * K + dy, (z1 + 0.4) * M], [(x1 + 0.2) * M, yb + 3.15 * K + dy, (z0 - 0.2) * M], [(x0 - 0.5) * M, yb + 2.85 * K + dy, (z0 - 0.2) * M]];
        quad(A.ironRoof, ny > 0 ? q : [q[0], q[3], q[2], q[1]], [0, ny, 0]);
      }
    }
  }

  // ---------- 埔里大坪福安宮（土地公廟），照街景 ----------
  {
    const T = TEMPLE, f = T.f, u: P2 = [f[1], -f[0]];
    const o: P2 = [T.x, T.z];
    const y0 = gy(o[0], o[1]);
    // 局部座標（Q 版公尺）：a＝左右（u）、b＝前後（f，往前為正）
    const L = (a: number, b: number, y: number): V3 => [o[0] * M + (u[0] * a + f[0] * b) * K, y0 + y * K, o[1] * M + (u[1] * a + f[1] * b) * K];
    const boxL = (acc: Acc, a: number, b: number, ha: number, hb: number, ya: number, yb: number, r = 0.006) => {
      const c = L(a, b, 0);
      block(acc, rectAt(c[0], c[2], u, f, ha * K, hb * K), ya <= 0 ? y0 - 0.3 : y0 + ya * K, y0 + yb * K, r);
    };
    const quad2 = (acc: Acc, p: V3[]) => {
      const ux = p[1][0] - p[0][0], uy = p[1][1] - p[0][1], uz = p[1][2] - p[0][2];
      const vx = p[2][0] - p[0][0], vy = p[2][1] - p[0][1], vz = p[2][2] - p[0][2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const l = Math.hypot(nx, ny, nz) || 1;
      nx /= l; ny /= l; nz /= l;
      if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
      quad(acc, p, [nx, ny, nz]);
    };
    /** 燕尾翹脊的兩坡屋頂：屋脊沿 a 方向；四個簷角往上翹、屋脊兩端往上捲，兩端山牆是紅磚三角 */
    const roof = (a0: number, b0: number, hu: number, hn: number, ye: number, yr: number, gable = true) => {
      quad2(A.tile, [L(a0 - hu, b0 + hn, ye), L(a0 + hu, b0 + hn, ye), L(a0 + hu, b0, yr), L(a0 - hu, b0, yr)]);
      quad2(A.tile, [L(a0 + hu, b0 - hn, ye), L(a0 - hu, b0 - hn, ye), L(a0 - hu, b0, yr), L(a0 + hu, b0, yr)]);
      for (const sb of [1, -1]) tube(A.tile, L(a0 - hu, b0 + sb * hn, ye), L(a0 + hu, b0 + sb * hn, ye), 0.1 * K, 0.1 * K, 6);
      tube(A.tile, L(a0 - hu * 0.92, b0, yr + 0.06), L(a0 + hu * 0.92, b0, yr + 0.06), 0.14 * K, 0.14 * K, 8);
      for (const sa of [1, -1]) {
        tube(A.tile, L(a0 + sa * hu * 0.92, b0, yr + 0.06), L(a0 + sa * (hu * 0.92 + 0.55), b0, yr + 0.62), 0.13 * K, 0.04 * K, 6);
        for (const sb of [1, -1]) tube(A.tile, L(a0 + sa * hu, b0 + sb * hn, ye), L(a0 + sa * (hu + 0.4), b0 + sb * (hn + 0.3), ye + 0.5), 0.1 * K, 0.035 * K, 6);
        if (gable) {
          const ag = a0 + sa * (hu - 0.55);
          const t = L(ag, b0, yr - 0.08);
          quad2(A.brickRed, [L(ag, b0 + hn * 0.78, ye + 0.12), L(ag, b0 - hn * 0.78, ye + 0.12), t, t]);
          const d = L(ag + sa * 0.02, b0, ye + (yr - ye) * 0.45);
          boxL(A.dark, ag + sa * 0.03, b0, 0.03, 0.16, ye + (yr - ye) * 0.38, ye + (yr - ye) * 0.55, 0.002);
          void d;
        }
      }
    };
    boxL(A.concrete, 0, 0.4, 3.1, 3.4, 0, 0.3, 0.012);
    boxL(A.granite, 0, -0.6, 2.0, 1.7, 0.3, 2.85, 0.01);
    boxL(A.dark, 0, 1.12, 0.6, 0.03, 0.3, 2.0, 0.003);
    for (const sa of [1, -1]) {
      tube(A.templeRed, L(sa * 1.75, 2.35, 0.3), L(sa * 1.75, 2.35, 2.65), 0.17 * K, 0.17 * K, 10);
      tube(A.dark, L(sa * 1.75, 2.35, 0.3), L(sa * 1.75, 2.35, 0.55), 0.24 * K, 0.24 * K, 10);
      roundWins.push({ pos: new THREE.Vector3(...L(sa * 2.02, -0.6, 1.65)), yaw: Math.atan2(u[0], u[1]) });
    }
    boxL(A.templeRed, 0, 1.55, 0.9, 0.35, 0.3, 1.05, 0.005);
    roof(0, -0.6, 2.6, 2.3, 2.8, 4.0);
    roof(0, 2.25, 2.3, 1.05, 2.6, 3.2, false);
    tube(A.templeRed, L(0, -0.6, 4.05), L(0, -0.6, 4.35), 0.09 * K, 0.06 * K, 8);
    golds.push({ pos: new THREE.Vector3(...L(0, -0.6, 4.5)), scale: new THREE.Vector3(1, 1.25, 1).multiplyScalar(0.2 * K) });
    // 金色香爐（前左方）
    for (const [la, lb] of [[-0.3, -0.2], [0.3, -0.2], [0, 0.3]]) tube(A.gold, L(-3.3 + la, 4.0 + lb, 0), L(-3.3 + la * 0.6, 4.0 + lb * 0.6, 0.5), 0.05 * K, 0.05 * K, 5);
    tube(A.gold, L(-3.3, 4.0, 0.45), L(-3.3, 4.0, 0.95), 0.42 * K, 0.52 * K, 12);
    tube(A.gold, L(-3.3, 4.0, 0.95), L(-3.3, 4.0, 1.45), 0.36 * K, 0.04 * K, 8);

    // 水泥廣場、外緣一道矮白牆、牆上一整排紅燈籠
    const pc: P2 = [o[0] + f[0] * 4, o[1] + f[1] * 4];
    const PU = 13, PN = 12; // 廣場半寬（地圖公尺）
    const pw = (a: number, b: number): P2 => [pc[0] + u[0] * a + f[0] * b, pc[1] + u[1] * a + f[1] * b];
    drapePad(A.plaza, toScene([pw(-PU, -PN), pw(PU, -PN), pw(PU, PN), pw(-PU, PN)]), 0.035, y0);
    const edge: P2[] = [pw(PU, PN - 2), pw(PU, PN), pw(-PU, PN), pw(-PU, -PN + 3)];
    for (let i = 1; i < edge.length; i++) {
      const [ax, az] = edge[i - 1], [bx, bz] = edge[i];
      const len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(len / 4));
      const ue: P2 = [(bx - ax) / len, (bz - az) / len];
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n, cx = ax + (bx - ax) * t, cz = az + (bz - az) * t;
        box(A.parapet, cx, cz, ue, len / n / 2 + 0.05, 0.25, 0, 0.9, 0.006);
      }
      for (let d = 0; d <= len; d += 6) {
        const px = ax + ue[0] * d, pz = az + ue[1] * d, yb = gy(px, pz);
        tube(A.steel, [px * M, yb + 0.9 * K, pz * M], [px * M, yb + 2.3 * K, pz * M], 0.035 * K, 0.035 * K, 5);
      }
      for (let d = 0.6; d < len; d += 1.2) {
        const px = ax + ue[0] * d, pz = az + ue[1] * d, yb = gy(px, pz);
        lanterns.push({ pos: new THREE.Vector3(px * M, yb + 2.05 * K, pz * M), scale: new THREE.Vector3(0.2, 0.25, 0.2).multiplyScalar(K) });
      }
    }

    // 旁邊白磁磚小屋（橘瓦屋簷、後面架兩個不鏽鋼水塔）
    {
      const so: P2 = [-591, -87], su: P2 = [1, 0], sf: P2 = [0, 1];
      const yb = gy(so[0], so[1]);
      const S = (a: number, b: number, y: number): V3 => [(so[0] + su[0] * a * 1.6 + sf[0] * b * 1.6) * M, yb + y * K, (so[1] + su[1] * a * 1.6 + sf[1] * b * 1.6) * M];
      block(A.tileWhite, rectAt(so[0] * M, so[1] * M, su, sf, 3.2 * K, 1.4 * K), yb - 0.3, yb + 2.4 * K, 0.008);
      for (const sb of [1, -1]) quad2(A.tile, [S(-3.6, sb * 1.8, 2.35), S(3.6, sb * 1.8, 2.35), S(3.6, 0, 2.8), S(-3.6, 0, 2.8)]);
      tube(A.tile, S(-3.4, 0, 2.84), S(3.4, 0, 2.84), 0.1 * K, 0.1 * K, 6);
      for (const sa of [1, -1]) tube(A.tile, S(sa * 3.4, 0, 2.84), S(sa * 3.9, 0, 3.25), 0.1 * K, 0.035 * K, 6);
      block(A.dark, rectAt(...(S(-1.4, 1.42, 0).filter((_, i) => i !== 1) as P2), su, sf, 0.8 * K, 0.03 * K), yb + 1.0 * K, yb + 1.9 * K, 0.002);
      block(A.dark, rectAt(...(S(1.4, 1.42, 0).filter((_, i) => i !== 1) as P2), su, sf, 0.8 * K, 0.03 * K), yb + 1.0 * K, yb + 1.9 * K, 0.002);
      for (const sa of [-1.2, 1.2]) {
        for (const [pa, pb] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) tube(A.steel, S(sa + pa * 0.6, -3.0 + pb * 0.6, 0), S(sa + pa * 0.6, -3.0 + pb * 0.6, 3.0), 0.05 * K, 0.05 * K, 5);
        tube(A.steel, S(sa, -3.0, 3.0), S(sa, -3.0, 4.6), 0.72 * K, 0.72 * K, 14);
        tube(A.steel, S(sa, -3.0, 4.6), S(sa, -3.0, 4.95), 0.72 * K, 0.2 * K, 14);
      }
    }
    // 鐵皮小棚（灰色浪板牆、紅褐色屋頂、正面紅色）
    {
      const so: P2 = [o[0] - u[0] * 9 - f[0] * 3, o[1] - u[1] * 9 - f[1] * 3], su: P2 = [u[0], u[1]], sf: P2 = [f[0], f[1]];
      const yb = gy(so[0], so[1]);
      block(A.shedGrey, rectAt(so[0] * M, so[1] * M, su, sf, 1.7 * K, 1.3 * K), yb - 0.3, yb + 2.2 * K, 0.006);
      block(A.shedRoof2, rectAt(so[0] * M + sf[0] * 0.8 * K, so[1] * M + sf[1] * 0.8 * K, su, sf, 2.3 * K, 2.2 * K), yb + 2.2 * K, yb + 2.35 * K, 0.006);
      block(A.templeRed, rectAt(so[0] * M + sf[0] * 1.31 * K, so[1] * M + sf[1] * 1.31 * K, su, sf, 1.1 * K, 0.03 * K), yb, yb + 1.6 * K, 0.002);
      for (const sa of [1, -1]) tube(A.steel, [so[0] * M + (su[0] * sa * 2.1 + sf[0] * 2.9) * K, yb, so[1] * M + (su[1] * sa * 2.1 + sf[1] * 2.9) * K], [so[0] * M + (su[0] * sa * 2.1 + sf[0] * 2.9) * K, yb + 2.2 * K, so[1] * M + (su[1] * sa * 2.1 + sf[1] * 2.9) * K], 0.05 * K, 0.05 * K, 5);
    }
  }

  const colors: Record<(typeof keys)[number], string> = {
    outfield: '#7CC85E', dirt: '#C98B58', infield: '#68B450', white: '#F6F6F2', fence: '#2F6B3A', yellow: '#E9C23A',
    concrete: '#D9D6CF', blueRoof: '#3E6FB8', grey: '#9EA3A8', litter: '#8C9A58', soil: '#8B5E3C', crop: '#5BAA44',
    fallow: '#A9C46E', house: '#F4F2EC', roof: '#D2D0CA', dark: '#45556A', yard: '#D6C9A8', post: '#5F6B62', shedRoof: '#4E8C4A',
    granite: '#B8B5AE', templeRed: '#C23A2E', tile: '#CC5A34', brickRed: '#A9472F', gold: '#D9A93A', tileWhite: '#EEECE6',
    steel: '#B3B9BF', shedGrey: '#BABEC1', shedRoof2: '#9E4A36', plaza: '#C9C4BA', parapet: '#EDEAE3',
    wall: '#EDEBE5', wRoof: '#E4E8EB', rRoof: '#C4553E', bRoof: '#8A5A3C', turf: '#4FA34A', straw: '#D9B86A',
    tgtW: '#F7F7F2', tgtK: '#2E2E33', tgtB: '#3E8FD8', tgtR: '#D9443A', tgtY: '#F2CF3A', slab: '#A9A7A1',
    stone: '#E6D3A3', trunk: '#7A5636', gateBlue: '#6F8796', ironRoof: '#A7B1B8', warn: '#F2C230', cement: '#D8D9D3', slabRoof: '#BDBFBA',
  };
  return {
    parts: keys.map((k) => ({ geo: A[k].geometry(), color: colors[k] })),
    net: net.geometry(),
    shrubs, berries, shade, greenhouses, lanterns, golds, roundWins,
  };
}

function Instances({ items, geo, mat }: { items: Inst[]; geo: THREE.BufferGeometry; mat: THREE.Material }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const mat4 = new THREE.Matrix4(), q = new THREE.Quaternion();
    items.forEach((it, i) => m.setMatrixAt(i, mat4.compose(it.pos, q, it.scale)));
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
  }, [items]);
  if (!items.length) return null;
  return <instancedMesh ref={ref} args={[geo, mat, items.length]} castShadow receiveShadow />;
}

export function HiddenSpots() {
  const built = useMemo(build, []);
  const mats = useMemo(() => built.parts.map((p) => new THREE.MeshStandardMaterial({ color: p.color, ...CLAY })), [built]);
  const netMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#4A4F55', transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide }), []);
  const ball = useMemo(() => new THREE.SphereGeometry(1, 16, 12), []);
  const shrubMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#3F7E3B', ...CLAY }), []);
  const berryMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#C8372D', ...CLAY }), []);
  const shadeMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#4E9A45', ...CLAY }), []);
  // 紅燈籠晚上會微微發亮
  const lanternMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#E2432B', emissive: new THREE.Color('#FF5A2E'), emissiveIntensity: 0.25, ...CLAY }), []);
  const goldMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#D9A93A', roughness: 0.4, metalness: 0.5 }), []);
  // 土地公廟側面的圓窗：灰色窗框＋深色玻璃（圓柱很薄、軸朝牆的法向）
  const ringGeo = useMemo(() => new THREE.CylinderGeometry(0.62 * K, 0.62 * K, 0.08 * K, 24), []);
  const discGeo = useMemo(() => new THREE.CylinderGeometry(0.48 * K, 0.48 * K, 0.1 * K, 24), []);
  const ringMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#8E8B85', ...CLAY }), []);
  const discMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#4A5664', ...CLAY }), []);
  const ghMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#EEF6F5', transparent: true, opacity: 0.72, roughness: 0.3, side: THREE.DoubleSide }), []);
  const ghGeo = useMemo(() => {
    const c = new THREE.CylinderGeometry(1, 1, 1, 20, 1, false, 0, Math.PI);
    c.rotateZ(Math.PI / 2);
    return c;
  }, []);
  return (
    <group>
      {built.parts.map((p, i) => (
        <mesh key={i} geometry={p.geo} material={mats[i]} receiveShadow castShadow={i > 3} />
      ))}
      <mesh geometry={built.net} material={netMat} />
      <Instances items={built.shrubs} geo={ball} mat={shrubMat} />
      <Instances items={built.berries} geo={ball} mat={berryMat} />
      <Instances items={built.shade} geo={ball} mat={shadeMat} />
      <Instances items={built.lanterns} geo={ball} mat={lanternMat} />
      <Instances items={built.golds} geo={ball} mat={goldMat} />
      {built.roundWins.map((w, i) => (
        <group key={`rw${i}`} position={w.pos} rotation={[0, w.yaw, 0]}>
          <mesh geometry={ringGeo} material={ringMat} rotation={[Math.PI / 2, 0, 0]} />
          <mesh geometry={discGeo} material={discMat} rotation={[Math.PI / 2, 0, 0]} />
        </group>
      ))}
      {built.greenhouses.map((gh, i) => (
        <mesh key={i} geometry={ghGeo} material={ghMat} position={gh.pos} rotation={[0, gh.yaw, 0]} scale={[gh.len, gh.r, gh.r]} castShadow />
      ))}
    </group>
  );
}
