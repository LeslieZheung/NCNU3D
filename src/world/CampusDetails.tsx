// 空拍（2026-12-08 使用者附 YouTube 空拍截圖）補的小細節：
//  - 科技學院中間的圓形花台：一圈矮牆、十字步道、四棵椰子樹
//  - 大草原上那條彎彎曲曲、長滿草的淺水溝

import { useMemo } from 'react';
import * as THREE from 'three';
import { CLAY, M } from '../lib/config';
import { pointInPoly, type P2 } from '../lib/geo';
import { polyDist } from './roadNet';
import { Acc, block, FLOOR_H, quad, rectAt, tube, type V3 } from './buildingGeometry';
import { campus } from '../data/types';
import { FAN_PALMS, HUM_SOUTH, CAFE_COURT, CAFE_FRONT, DORM_YARDS, LAWN_DITCH, TECH_PLAZA } from './campusExtras';
import { getGrid, groundY } from './grid';

function build() {
  const g = getGrid();
  const gy = (x: number, z: number) => groundY(g, x, z) ?? 0;
  const A = { curb: new Acc(), soil: new Acc(), path: new Acc(), trunk: new Acc(), leaf: new Acc(), soilDry: new Acc(), ditch: new Acc(), brick: new Acc(), dark: new Acc(), lattice: new Acc(), band: new Acc(), metal: new Acc(), post: new Acc(), court: new Acc(), red: new Acc(), step: new Acc(), stone: new Acc(), pv: new Acc(), greenTile: new Acc(), iron: new Acc(), whiteTile: new Acc(), tile: new Acc(), cap: new Acc(), sign: new Acc(), shrub: new Acc(), canopy: new Acc(), table: new Acc(), chair: new Acc(), umbrella: new Acc(), glaz: new Acc() };
  for (const a of Object.values(A)) a.b = -1;

  // 圓形花台
  const [cx, cz] = TECH_PLAZA.c, R = TECH_PLAZA.r;
  const y0 = gy(cx, cz);
  const N = 40;
  for (let i = 0; i < N; i++) {
    const a0 = (i / N) * Math.PI * 2, a1 = ((i + 1) / N) * Math.PI * 2;
    const p = (a: number, r: number, y: number): V3 => [(cx + Math.cos(a) * r) * M, y, (cz + Math.sin(a) * r) * M];
    const yT = y0 + 0.06, yB = y0 - 0.05;
    for (const [r, s] of [[R, 1], [R - 0.6, -1]] as const) quad(A.curb, [p(a0, r, yB), p(a1, r, yB), p(a1, r, yT), p(a0, r, yT)], [Math.cos((a0 + a1) / 2) * s, 0, Math.sin((a0 + a1) / 2) * s]);
    quad(A.curb, [p(a0, R - 0.6, yT), p(a0, R, yT), p(a1, R, yT), p(a1, R - 0.6, yT)], [0, 1, 0]);
    quad(A.soil, [[cx * M, y0 + 0.04, cz * M], p(a0, R - 0.6, y0 + 0.04), p(a1, R - 0.6, y0 + 0.04), [cx * M, y0 + 0.04, cz * M]], [0, 1, 0]);
  }
  // 十字步道
  const W = 0.9, L = R - 0.6;
  for (const [ux, uz] of [[1, 0], [0, 1]]) {
    const vx = -uz, vz = ux, y = y0 + (ux ? 0.056 : 0.0562); // 比草地高 1.6 公分，才不會閃
    const q = (a: number, b: number): V3 => [(cx + ux * a + vx * b) * M, y, (cz + uz * a + vz * b) * M];
    quad(A.path, [q(-L, -W), q(L, -W), q(L, W), q(-L, W)], [0, 1, 0]);
  }

  // 低多邊形球（樹冠、灌木）
  const ball = (acc: Acc, x: number, y: number, z: number, r: number, sy = 1) => {
    const NU = 8, NV = 5;
    const pt = (u: number, v: number): V3 => {
      const th = (u / NU) * Math.PI * 2, ph = (v / NV) * Math.PI;
      return [x + Math.sin(ph) * Math.cos(th) * r, y + Math.cos(ph) * r * sy, z + Math.sin(ph) * Math.sin(th) * r];
    };
    for (let u = 0; u < NU; u++) for (let v = 0; v < NV; v++) {
      const a = pt(u, v), b = pt(u + 1, v), c = pt(u + 1, v + 1), d = pt(u, v + 1);
      const m: V3 = [(a[0] + c[0]) / 2 - x, (a[1] + c[1]) / 2 - y, (a[2] + c[2]) / 2 - z];
      const l = Math.hypot(...m) || 1;
      quad(acc, [a, d, c, b], [m[0] / l, m[1] / l, m[2] / l]);
    }
  };

  // ── 學生餐廳：半弧形翼＋下沉廣場（地下室那層；2026-12-08 使用者附十幾張照片要求做仔細）──
  //  - 地下室那層：弧形翼面向廣場是往外斜的紅磚基座牆，牆上一排暗色出入口
  //  - 廣場那層（地面層）：紅磚方柱柱廊，柱間下段是灰石壓頂＋綠色菱格鏤空欄板
  //  - 再上去一道灰色面磚的樓板帶，頂上是細鋼柱撐著的單斜鐵皮棚，兩端是紅磚山牆、斜的清水混凝土樑
  //  - 下沉廣場：灰色地磚、沿擋土牆一長條大葉植栽；開口那側是高高的紅磚擋土牆，兩道樓梯（沿北牆斜下的直梯、東南的大台階）
  //  - 地面層廣場：紅色壓花地坪夾灰色條帶、紅磚矮牆花台、大樹、黑色桌椅、幾棵椰子樹
  {
    const [qx, qz] = CAFE_COURT.c, RI = CAFE_COURT.r, RO = CAFE_COURT.outer;
    const A0 = CAFE_COURT.a0, A1 = CAFE_COURT.a1;
    const yC = gy(qx, qz); // 下沉廣場地面（grid 已降一層）
    const yG = yC + FLOOR_H; // 地面層（廣場那層）
    const yT = yG + FLOOR_H; // 柱廊頂、樓板帶
    const P = (a: number, r: number, y: number): V3 => [(qx + Math.cos(a) * r) * M, y, (qz + Math.sin(a) * r) * M];
    const NA = 28, da = (A1 - A0) / NA;
    // 舊版（弧形翼在 π..1.5π）寫死的角度 → 換算到現在弧形翼外側的範圍
    const OUTW = Math.PI * 2 - (A1 - A0);
    const oa = (a: number) => A1 + ((((a - 1.5 * Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) / (1.5 * Math.PI) * OUTW;
    const RW = RI + 2.4; // 柱廊後面的內牆（店面）
    const RB = RI + 0.8; // 柱廊外緣（柱子）
    for (let i = 0; i < NA; i++) {
      const a0 = A0 + i * da, a1 = a0 + da, am = a0 + da / 2;
      const no: V3 = [Math.cos(am), 0, Math.sin(am)], ni: V3 = [-no[0], 0, -no[2]];
      // 外牆（背面，朝大學路）
      // 街景 2026/10：下面整排深色玻璃、白色細框，上面往外凸一道灰色小磁磚帶，再退進去一條紅磚
      const yB = yG + FLOOR_H * 0.58, RT = RO + 0.7;
      quad(A.brick, [P(a0, RO, yC - 0.3), P(a1, RO, yC - 0.3), P(a1, RO, yG + 0.06), P(a0, RO, yG + 0.06)], no);
      quad(A.glaz, [P(a0, RO, yG + 0.06), P(a1, RO, yG + 0.06), P(a1, RO, yB), P(a0, RO, yB)], no);
      quad(A.tile, [P(a0, RT, yB), P(a1, RT, yB), P(a1, RT, yT + 0.02), P(a0, RT, yT + 0.02)], no);
      quad(A.tile, [P(a0, RO, yT + 0.02), P(a1, RO, yT + 0.02), P(a1, RT, yT + 0.02), P(a0, RT, yT + 0.02)], [0, 1, 0]);
      quad(A.tile, [P(a0, RO, yB), P(a0, RT, yB), P(a1, RT, yB), P(a1, RO, yB)], [0, -1, 0]);
      quad(A.brick, [P(a0, RO, yT + 0.02), P(a1, RO, yT + 0.02), P(a1, RO, yT + 0.15), P(a0, RO, yT + 0.15)], no);
      tube(A.band, P(a0, RO + 0.04, yG), P(a0, RO + 0.04, yB), i % 7 === 0 ? 0.03 : 0.012, i % 7 === 0 ? 0.03 : 0.012, 4);
      tube(A.band, P(a0, RO + 0.04, yG + FLOOR_H * 0.2), P(a1, RO + 0.04, yG + FLOOR_H * 0.2), 0.01, 0.01, 4);
      // 地下室：往外斜的紅磚基座牆（底部在 RI-0.6、頂在柱廊外緣），一排暗色門洞
      quad(A.brick, [P(a1, RB, yC - 0.05), P(a0, RB, yC - 0.05), P(a0, RB, yG), P(a1, RB, yG)], ni);
      // 地面層：柱廊地板、後面的店面（暗）
      quad(A.band, [P(a0, RB, yG), P(a0, RW, yG), P(a1, RW, yG), P(a1, RB, yG)], [0, 1, 0]);
      quad(A.dark, [P(a1, RW, yG), P(a0, RW, yG), P(a0, RW, yT), P(a1, RW, yT)], ni);
      // 柱間欄板：灰石壓頂＋綠色菱格
      const yl = yG + FLOOR_H * 0.32;
      quad(A.lattice, [P(a1, RB + 0.05, yG), P(a0, RB + 0.05, yG), P(a0, RB + 0.05, yl), P(a1, RB + 0.05, yl)], ni);
      quad(A.stone, [P(a0, RB - 0.1, yl), P(a0, RB + 0.35, yl), P(a1, RB + 0.35, yl), P(a1, RB - 0.1, yl)], [0, 1, 0]);
      quad(A.stone, [P(a1, RB - 0.1, yl - 0.08), P(a0, RB - 0.1, yl - 0.08), P(a0, RB - 0.1, yl), P(a1, RB - 0.1, yl)], ni);
      // 灰色面磚樓板帶（柱廊頂）
      quad(A.tile, [P(a1, RB - 0.25, yT - 0.32), P(a0, RB - 0.25, yT - 0.32), P(a0, RB - 0.25, yT + 0.15), P(a1, RB - 0.25, yT + 0.15)], ni);
      quad(A.tile, [P(a0, RB - 0.25, yT + 0.15), P(a0, RO, yT + 0.15), P(a1, RO, yT + 0.15), P(a1, RB - 0.25, yT + 0.15)], [0, 1, 0]);
      quad(A.band, [P(a0, RB - 0.25, yT - 0.32), P(a1, RB - 0.25, yT - 0.32), P(a1, RW, yT - 0.32), P(a0, RW, yT - 0.32)], [0, -1, 0]);
    }
    // 紅磚方柱
    const NC = 12;
    for (let c = 0; c <= NC; c++) {
      const a = A0 + ((A1 - A0) * c) / NC;
      const [x, , z] = P(a, RB + 0.12, 0);
      block(A.brick, rectAt(x, z, [-Math.sin(a), Math.cos(a)], [Math.cos(a), Math.sin(a)], 0.075, 0.075), yG - 0.02, yT - 0.3, 0.01);
    }
    // 兩端：紅磚山牆（頂部斜，沿單斜屋頂）＋斜的混凝土樑；北端掛一條淡紫色招牌（路易莎）
    const yR0 = yT + 0.5, yR1 = yT + 0.95; // 鐵皮棚：靠廣場低、靠外牆高
    const rAt = (r: number) => yR0 + ((yR1 - yR0) * (r - (RB - 0.6))) / (RO + 0.6 - (RB - 0.6));
    for (const a of [A0, A1]) {
      const s = a === A0 ? -1 : 1;
      const n: V3 = [-Math.sin(a) * s, 0, Math.cos(a) * s];
      quad(A.brick, [P(a, RI - 0.6, yC - 0.3), P(a, RO, yC - 0.3), P(a, RO, yT + 0.15), P(a, RI - 0.6, yT + 0.15)], n);
      // 山牆上段（梯形，到鐵皮棚下）
      quad(A.brick, [P(a, RW, yT + 0.15), P(a, RO, yT + 0.15), P(a, RO, rAt(RO) - 0.02), P(a, RW, rAt(RW) - 0.02)], n);
      const off = 0.02 * s;
      tube(A.stone, P(a + off, RB - 0.4, yT + 0.2), P(a + off, RO + 0.3, rAt(RO) + 0.05), 0.08, 0.08, 4);
    }
    {
      const a = A1 - 0.05;
      quad(A.sign, [P(a, RB - 0.3, yG + FLOOR_H * 0.62), P(a - 0.25, RB - 0.3, yG + FLOOR_H * 0.62), P(a - 0.25, RB - 0.3, yG + FLOOR_H * 0.8), P(a, RB - 0.3, yG + FLOOR_H * 0.8)], [-Math.cos(a), 0, -Math.sin(a)]);
    }
    // 頂樓：細鋼柱＋單斜鐵皮棚（屋面上一條條肋）
    for (let c = 0; c <= NC; c++) {
      const a = A0 + ((A1 - A0) * c) / NC;
      for (const r of [RB - 0.2, (RB + RO) / 2, RO - 0.3]) tube(A.post, P(a, r, yT + 0.15), P(a, r, rAt(r)), 0.02, 0.02, 4);
    }
    for (let i = 0; i < NA; i++) {
      const a0 = A0 + i * da, a1 = a0 + da;
      const r0 = RB - 0.6, r1 = RO + 0.6;
      quad(A.metal, [P(a0, r0, rAt(r0)), P(a0, r1, rAt(r1)), P(a1, r1, rAt(r1)), P(a1, r0, rAt(r0))], [0, 1, 0]);
      quad(A.metal, [P(a1, r0, rAt(r0) - 0.04), P(a1, r1, rAt(r1) - 0.04), P(a0, r1, rAt(r1) - 0.04), P(a0, r0, rAt(r0) - 0.04)], [0, -1, 0]);
      if (i % 2 === 0) tube(A.post, P(a0, r0, rAt(r0) + 0.01), P(a0, r1, rAt(r1) + 0.01), 0.01, 0.01, 3);
      // 太陽能板（2026-12-09 使用者）：每一格鋪兩排深藍色板
      for (let k = 0; k < 3; k++) {
        const ra = r0 + 0.6 + k * ((r1 - r0 - 1.2) / 3), rb = ra + (r1 - r0 - 1.2) / 3 - 0.25;
        const a2 = a0 + da * 0.06, a3 = a1 - da * 0.06;
        quad(A.pv, [P(a2, ra, rAt(ra) + 0.025), P(a2, rb, rAt(rb) + 0.025), P(a3, rb, rAt(rb) + 0.025), P(a3, ra, rAt(ra) + 0.025)], [0, 1, 0]);
      }
    }

    // 下沉廣場地面（灰色地磚）＋沿擋土牆的大葉植栽
    const NG = 48;
    for (let i = 0; i < NG; i++) {
      const a0 = (i / NG) * Math.PI * 2, a1 = ((i + 1) / NG) * Math.PI * 2;
      quad(A.whiteTile, [[qx * M, yC + 0.02, qz * M], P(a0, RI + 0.2, yC + 0.02), P(a1, RI + 0.2, yC + 0.02), [qx * M, yC + 0.02, qz * M]], [0, 1, 0]);
    }
    // 地磚上一顆顆紅色菱形
    for (let gx = -RI; gx <= RI; gx += 2.2) for (let gz = -RI; gz <= RI; gz += 2.2) {
      if (Math.hypot(gx, gz) > RI - 1) continue;
      const x = (qx + gx + ((Math.round(gz / 2.2) % 2) ? 1.1 : 0)) * M, z = (qz + gz) * M, d = 0.035, y = yC + 0.025;
      quad(A.red, [[x, y, z - d], [x + d, y, z], [x, y, z + d], [x - d, y, z]], [0, 1, 0]);
    }
    // 樓梯開口：東南大台階、北牆直梯頂端
    const SA = oa(Math.PI * 0.25), SW = 2.8 / RI;
    const gapAt = (am: number) => {
      const d1 = Math.atan2(Math.sin(am - SA), Math.cos(am - SA));
      return Math.abs(d1) < SW;
    };
    const NW = 44, span = Math.PI * 2 - (A1 - A0);
    for (let i = 0; i < NW; i++) {
      const a0 = A1 + (span * i) / NW, a1 = A1 + (span * (i + 1)) / NW, am = (a0 + a1) / 2;
      const n: V3 = [Math.cos(am), 0, Math.sin(am)];
      const yW = Math.max(gy(qx + n[0] * (RI + 1.5), qz + n[2] * (RI + 1.5)), yG) + 0.12;
      // 植栽帶
      ball(A.shrub, (qx + Math.cos(am) * (RI - 0.6)) * M, yC + 0.08, (qz + Math.sin(am) * (RI - 0.6)) * M, 0.09 + 0.03 * ((i * 7) % 3), 0.6);
      if (gapAt(am)) continue;
      quad(A.brick, [P(a1, RI + 0.2, yC - 0.1), P(a0, RI + 0.2, yC - 0.1), P(a0, RI + 0.2, yW), P(a1, RI + 0.2, yW)], [-n[0], 0, -n[2]]);
      quad(A.cap, [P(a0, RI + 0.15, yW), P(a0, RI + 0.9, yW), P(a1, RI + 0.9, yW), P(a1, RI + 0.15, yW)], [0, 1, 0]);
      quad(A.brick, [P(a0, RI + 0.9, yW - 0.6), P(a1, RI + 0.9, yW - 0.6), P(a1, RI + 0.9, yW), P(a0, RI + 0.9, yW)], n);
    }
    // 弧形翼前面的兩道樓梯（照片）：左右各一段順著弧牆往中間斜下，中間底下一座三階的半圓平台；
    // 靠廣場那側是斜的紅磚欄牆；右邊樓梯底下有一道暗色門（地下室入口）
    {
      const MID = (A0 + A1) / 2, G0 = 0.06, G1 = 0.5, NS = 14, RIn = RB - 1.5;
      for (const sg of [-1, 1]) {
        for (let k = 0; k < NS; k++) {
          const t0 = G1 - ((G1 - G0) * k) / NS, t1 = G1 - ((G1 - G0) * (k + 1)) / NS;
          const a0 = MID + sg * t0, a1 = MID + sg * t1;
          const yk = yG - ((yG - yC) * (k + 1)) / NS, h0 = (yG - yC) / NS;
          quad(A.step, [P(a0, RIn, yk), P(a0, RB, yk), P(a1, RB, yk), P(a1, RIn, yk)], [0, 1, 0]);
          quad(A.step, [P(a0, RIn, yk), P(a0, RB, yk), P(a0, RB, yk + h0), P(a0, RIn, yk + h0)], [-Math.sin(a0) * sg, 0, Math.cos(a0) * sg]);
          quad(A.brick, [P(a0, RIn, yC), P(a1, RIn, yC), P(a1, RIn, yk), P(a0, RIn, yk + h0)], [-Math.cos(a0), 0, -Math.sin(a0)]);
          // 欄牆（斜）
          quad(A.brick, [P(a1, RIn - 0.05, yk), P(a0, RIn - 0.05, yk + h0), P(a0, RIn - 0.05, yk + h0 + 0.12), P(a1, RIn - 0.05, yk + 0.12)], [-Math.cos(a0), 0, -Math.sin(a0)]);
          quad(A.cap, [P(a0, RIn - 0.1, yk + h0 + 0.12), P(a0, RIn, yk + h0 + 0.12), P(a1, RIn, yk + 0.12), P(a1, RIn - 0.1, yk + 0.12)], [0, 1, 0]);
        }
      }
      // 頂端平台（地面層）
      for (const sg of [-1, 1]) {
        const a0 = MID + sg * G1, a1 = MID + sg * (G1 + 0.12);
        quad(A.step, [P(a0, RIn, yG), P(a0, RB, yG), P(a1, RB, yG), P(a1, RIn, yG)], [0, 1, 0]);
      }
      // 底下的半圓三階平台
      const [mx, , mz] = P(MID, RB - 0.2, 0);
      for (let s2 = 0; s2 < 3; s2++) {
        const rr = (2.4 - s2 * 0.6) * M, yy = yC + 0.03 * (s2 + 1), N = 16;
        for (let i2 = 0; i2 < N; i2++) {
          const b0 = MID + Math.PI / 2 + (i2 / N) * Math.PI, b1 = MID + Math.PI / 2 + ((i2 + 1) / N) * Math.PI;
          const v0: V3 = [mx + Math.cos(b0) * rr, yy, mz + Math.sin(b0) * rr], v1: V3 = [mx + Math.cos(b1) * rr, yy, mz + Math.sin(b1) * rr];
          quad(A.step, [[mx, yy, mz], v0, v1, [mx, yy, mz]], [0, 1, 0]);
          const bm = (b0 + b1) / 2;
          quad(A.step, [v1, v0, [v0[0], yy - 0.03, v0[2]], [v1[0], yy - 0.03, v1[2]]], [Math.cos(bm), 0, Math.sin(bm)]);
        }
      }
      // 右側樓梯下的地下室入口
      const ad = MID + 0.62;
      quad(A.dark, [P(ad + 0.08, RB - 0.01, yC + 0.01), P(ad - 0.08, RB - 0.01, yC + 0.01), P(ad - 0.08, RB - 0.01, yC + FLOOR_H * 0.6), P(ad + 0.08, RB - 0.01, yC + FLOOR_H * 0.6)], [-Math.cos(ad), 0, -Math.sin(ad)]);
    }
    // 東南大台階：從廣場往上，兩側紅磚斜牆
    {
      const NS = 12, ux = Math.cos(SA), uz = Math.sin(SA), vx = -uz, vz = ux, HWs = 2.4;
      const yTopS = Math.max(gy(qx + ux * (RI + 9), qz + uz * (RI + 9)), yG);
      const q = (r: number, w: number, y: number): V3 => [(qx + ux * r + vx * w) * M, y, (qz + uz * r + vz * w) * M];
      for (let k = 0; k < NS; k++) {
        const r0 = RI - 1 + (k * 10) / NS, r1 = r0 + 10 / NS + 0.05;
        const yk = yC + ((yTopS - yC) * (k + 1)) / NS;
        quad(A.step, [q(r0, -HWs, yk), q(r0, HWs, yk), q(r1, HWs, yk), q(r1, -HWs, yk)], [0, 1, 0]);
        quad(A.step, [q(r0, HWs, yk - (yTopS - yC) / NS), q(r0, -HWs, yk - (yTopS - yC) / NS), q(r0, -HWs, yk), q(r0, HWs, yk)], [-ux, 0, -uz]);
      }
      for (const sw of [-1, 1]) {
        const w = sw * (HWs + 0.2);
        quad(A.brick, [q(RI - 1, w, yC - 0.1), q(RI + 9, w, yC - 0.1), q(RI + 9, w, yTopS + 0.15), q(RI - 1, w, yC + 0.3)], [vx * sw, 0, vz * sw]);
        quad(A.cap, [q(RI - 1, w - 0.15 * sw, yC + 0.3), q(RI + 9, w - 0.15 * sw, yTopS + 0.15), q(RI + 9, w + 0.15 * sw, yTopS + 0.15), q(RI - 1, w + 0.15 * sw, yC + 0.3)], [0, 1, 0]);
      }
    }

    // 地面層廣場：紅色壓花地坪＋灰色條帶（一圈圈繞著下沉廣場）
    const hAt = (x: number, z: number) => Math.max(gy(x, z), yG - 0.02) + 0.045;
    const NP = 96, R0 = A1 + 0.04 * OUTW, RS = 0.92 * OUTW;
    for (let i = 0; i < NP; i++) {
      const a0 = R0 + (i / NP) * RS, a1 = a0 + RS / NP;
      for (let r = RI + 1; r < RI + 12; r += 2) {
        const v = (a: number, rr: number): V3 => { const x = qx + Math.cos(a) * rr, z = qz + Math.sin(a) * rr; return [x * M, hAt(x, z), z * M]; };
        quad(Math.floor((i * 30) / NP) % 6 === 0 || r === RI + 5 ? A.court : A.red, [v(a0, r), v(a0, r + 2), v(a1, r + 2), v(a1, r)], [0, 1, 0]);
      }
    }
    // 正面（L 型主樓朝中庭）到下沉廣場之間原本是草地 → 整片紅色壓花地坪（2026-12-09 使用者）；每 8 公尺一道灰色條帶。
    // 1 公尺一格，但邊緣照「離邊界的距離」切齊（以前整格整格取捨，邊上一格一格鋸齒、露出三角形的草地；2026-12-23 使用者）
    {
      const bld = polyDist(campus.buildings.filter((b) => b.name === '學生餐廳' || b.name === '米娅私廚').map((b) => b.poly as P2[]), 30), front = polyDist([CAFE_FRONT], 60);
      const TAU = Math.PI * 2, wrap = (a: number) => ((a % TAU) + TAU) % TAU;
      /** 上面那一圈的範圍：外面為正 */
      const ringOut = (d: number, a: number) => { const t = wrap(a - R0), da = t <= RS ? -Math.min(t, RS - t) : Math.min(t - RS, TAU - t); return Math.max(RI + 1 - d, d - (RI + 13), Math.abs(da) < 1.2 ? Math.sin(da) * d : da * d); };
      /** 紅地坪的範圍：裡面為負 */
      const f = (x: number, z: number) => { const d = Math.hypot(x - qx, z - qz); return Math.max(front(x, z), RI + 1 - d, -ringOut(d, Math.atan2(z - qz, x - qx)), -bld(x, z) - 0.8); };
      const xs = CAFE_FRONT.map((p) => p[0]), zs = CAFE_FRONT.map((p) => p[1]), C4 = [[0, 0], [0, 1], [1, 1], [1, 0]] as const;
      const v3 = (x: number, z: number): V3 => [x * M, hAt(x, z), z * M];
      for (let x = Math.min(...xs) - 1; x <= Math.max(...xs); x++) for (let z = Math.min(...zs) - 1; z <= Math.max(...zs); z++) {
        const cs = C4.map(([i, k]) => [x + i, z + k] as P2), ds = cs.map(([i, k]) => f(i, k));
        if (ds.every((d) => d > 0.001)) continue;
        const poly: P2[] = [];
        for (let q = 0; q < 4; q++) {
          const p = (q + 1) % 4, da = ds[q], db = ds[p];
          if (da <= 0.001) poly.push(cs[q]);
          if (da <= 0.001 !== db <= 0.001) { // 邊界切在哪裡：對半找
            let lo = 0, hi = 1;
            for (let it = 0; it < 8; it++) { const m = (lo + hi) / 2, v = f(cs[q][0] + (cs[p][0] - cs[q][0]) * m, cs[q][1] + (cs[p][1] - cs[q][1]) * m); if (v <= 0.001 === da <= 0.001) lo = m; else hi = m; }
            poly.push([cs[q][0] + (cs[p][0] - cs[q][0]) * lo, cs[q][1] + (cs[p][1] - cs[q][1]) * lo]);
          }
        }
        const acc = ((Math.round(z) % 8) + 8) % 8 < 2 ? A.court : A.red;
        for (let q = 2; q < poly.length; q++) quad(acc, [v3(...poly[0]), v3(...poly[q - 1]), v3(...poly[q]), v3(...poly[0])], [0, 1, 0]);
      }
    }
    // 紅磚矮牆花台＋大樹（2026-12-09：原本有兩棵算在 L 型主樓裡面、卡在建築上 → 改成固定放在正面地坪上）
    for (const [cx2, cz2, rr] of [[-367, 98, 1.6], [-358, 84, 1.8], [-346, 88, 1.6], [-350, 75, 1.4]] as const) {
      const y0 = hAt(cx2, cz2);
      const ring: V3[] = [];
      for (let k = 0; k <= 12; k++) { const t = (k / 12) * Math.PI * 2; ring.push([(cx2 + Math.cos(t) * rr) * M, y0, (cz2 + Math.sin(t) * rr) * M]); }
      for (let k = 0; k < 12; k++) {
        const t = ((k + 0.5) / 12) * Math.PI * 2, n: V3 = [Math.cos(t), 0, Math.sin(t)];
        const p0 = ring[k], p1 = ring[k + 1];
        quad(A.brick, [p0, p1, [p1[0], p1[1] + 0.07, p1[2]], [p0[0], p0[1] + 0.07, p0[2]]], n);
        quad(A.soil, [[cx2 * M, y0 + 0.06, cz2 * M], [p0[0], y0 + 0.06, p0[2]], [p1[0], y0 + 0.06, p1[2]], [cx2 * M, y0 + 0.06, cz2 * M]], [0, 1, 0]);
      }
      // 花台裡的大樹拿掉（2026-12-09 使用者），留幾叢矮灌木（2026/10 街景）
      for (let k = 0; k < 3; k++) ball(A.shrub, (cx2 + Math.cos(k * 2.1) * rr * 0.45) * M, y0 + 0.1, (cz2 + Math.sin(k * 2.1) * rr * 0.45) * M, 0.06, 0.8);
    }
    // 黑色桌椅（圓桌＋四張椅子）
    for (const [a00, r] of [[0.1, RI + 5.5], [0.45, RI + 6], [0.75, RI + 5.2], [-0.05, RI + 9.5]] as const) {
      const a = oa(a00);
      const x = qx + Math.cos(a) * r, z = qz + Math.sin(a) * r, y0 = hAt(x, z);
      tube(A.chair, [x * M, y0, z * M], [x * M, y0 + 0.07, z * M], 0.006, 0.006, 4);
      ball(A.table, x * M, y0 + 0.075, z * M, 0.05, 0.12);
      // 紫色陽傘（2026/10 街景）
      tube(A.post, [x * M, y0, z * M], [x * M, y0 + 0.3, z * M], 0.007, 0.007, 4);
      for (let k = 0; k < 8; k++) {
        const t0 = (k / 8) * Math.PI * 2, t1 = ((k + 1) / 8) * Math.PI * 2, tm = (t0 + t1) / 2, R3 = 0.2;
        const e = (t: number): V3 => [x * M + Math.cos(t) * R3, y0 + 0.23, z * M + Math.sin(t) * R3], ap: V3 = [x * M, y0 + 0.31, z * M];
        quad(A.umbrella, [ap, e(t0), e(t1), ap], [Math.cos(tm) * 0.4, 1, Math.sin(tm) * 0.4]);
        quad(A.umbrella, [ap, e(t1), e(t0), ap], [0, -1, 0]);
      }
      for (let k = 0; k < 4; k++) {
        const t = (k / 4) * Math.PI * 2 + a, cx3 = x * M + Math.cos(t) * 0.085, cz3 = z * M + Math.sin(t) * 0.085;
        block(A.chair, rectAt(cx3, cz3, [Math.cos(t), Math.sin(t)], [-Math.sin(t), Math.cos(t)], 0.018, 0.018), y0, y0 + 0.045, 0.004);
        block(A.chair, rectAt(cx3 + Math.cos(t) * 0.016, cz3 + Math.sin(t) * 0.016, [Math.cos(t), Math.sin(t)], [-Math.sin(t), Math.cos(t)], 0.004, 0.018), y0 + 0.045, y0 + 0.09, 0.002);
      }
    }
    // 路易莎門口那一排椰子樹拿掉（2026-12-09 使用者）
  }

  // ── 宿舍中庭開口：紅磚圍牆（一道連續的牆、順著地形）＋紅磚門柱、綠瓦門頂、黑色鐵門 ──
  for (const d of DORM_YARDS) for (const [[ax, az], [bx, bz]] of d.walls) {
    const L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L, nx = -uz, nz = ux;
    const at = (t: number, off = 0): [number, number] => [ax + ux * t + nx * off, az + uz * t + nz * off];
    const H = FLOOR_H * 0.55, T = 0.35, G = 2.2; // 牆高（場景）、半厚、門半寬（公尺）
    const run = (t0: number, t1: number) => {
      const n = Math.max(1, Math.ceil((t1 - t0) / 1));
      const pts = Array.from({ length: n + 1 }, (_, k) => { const t = t0 + ((t1 - t0) * k) / n; const [x, z] = at(t); return { t, x, z, y: gy(x, z) }; });
      for (let k = 0; k < n; k++) {
        const a = pts[k], b = pts[k + 1];
        for (const sd of [-1, 1]) {
          const o = sd * T;
          const v = (q: typeof a, y: number): V3 => [(q.x + nx * o) * M, y, (q.z + nz * o) * M];
          const nn: V3 = [nx * sd, 0, nz * sd];
          quad(A.brick, sd > 0 ? [v(a, a.y - 0.12), v(b, b.y - 0.12), v(b, b.y + H), v(a, a.y + H)] : [v(b, b.y - 0.12), v(a, a.y - 0.12), v(a, a.y + H), v(b, b.y + H)], nn);
          // 照片：牆面上一塊塊灰色水泥板
          if (Math.floor(a.t / 3) % 3 === 1) {
            const o2 = sd * (T + 0.03);
            const w = (q: typeof a, y: number): V3 => [(q.x + nx * o2) * M, y, (q.z + nz * o2) * M];
            quad(A.cap, sd > 0 ? [w(a, a.y + 0.04), w(b, b.y + 0.04), w(b, b.y + H - 0.05), w(a, a.y + H - 0.05)] : [w(b, b.y + 0.04), w(a, a.y + 0.04), w(a, a.y + H - 0.05), w(b, b.y + H - 0.05)], nn);
          }
        }
        // 壓頂
        const c = (q: typeof a, o: number): V3 => [(q.x + nx * o) * M, q.y + H + 0.02, (q.z + nz * o) * M];
        quad(A.cap, [c(a, -T - 0.1), c(b, -T - 0.1), c(b, T + 0.1), c(a, T + 0.1)], [0, 1, 0]);
      }
      // 兩端封口
      for (const q of [pts[0], pts[n]]) {
        const sg = q === pts[0] ? -1 : 1;
        const v = (o: number, y: number): V3 => [(q.x + nx * o) * M, y, (q.z + nz * o) * M];
        quad(A.brick, [v(-T, q.y - 0.12), v(T, q.y - 0.12), v(T, q.y + H), v(-T, q.y + H)], [ux * sg, 0, uz * sg]);
      }
    };
    run(0, L / 2 - G - 0.8);
    run(L / 2 + G + 0.8, L);
    const [gx, gz] = at(L / 2), yg = gy(gx, gz);
    const PH = FLOOR_H * 1.15, GH = FLOOR_H * 0.75;
    for (const sd of [-1, 1]) {
      const [px, pz] = at(L / 2 + sd * (G + 0.4));
      block(A.brick, rectAt(px * M, pz * M, [ux, uz], [nx, nz], 0.07, 0.07), yg - 0.12, yg + PH, 0.01);
      block(A.cap, rectAt(px * M, pz * M, [ux, uz], [nx, nz], 0.085, 0.085), yg + PH, yg + PH + 0.04, 0.01);
    }
    // 綠瓦雙坡門頂（門楣在門柱頂下方）
    const Q = (t: number, o: number, y: number): V3 => { const [x, z] = at(L / 2 + t, o); return [x * M, y, z * M]; };
    const W = G + 1.2, yr = yg + PH - 0.08;
    quad(A.greenTile, [Q(-W, -1.3, yr), Q(W, -1.3, yr), Q(W, 0, yr + 0.1), Q(-W, 0, yr + 0.1)], [-nx * 0.6, 0.8, -nz * 0.6]);
    quad(A.greenTile, [Q(W, 1.3, yr), Q(-W, 1.3, yr), Q(-W, 0, yr + 0.1), Q(W, 0, yr + 0.1)], [nx * 0.6, 0.8, nz * 0.6]);
    block(A.cap, rectAt(...(at(L / 2).map((v) => v * M) as [number, number]), [ux, uz], [nx, nz], G * M + 0.05, 0.04), yr - 0.1, yr, 0.005);
    // 門楣正中一塊灰色石匾
    for (const o of [0.45, -0.45]) quad(A.stone, [Q(-1.0, o, yr - 0.13), Q(1.0, o, yr - 0.13), Q(1.0, o, yr + 0.01), Q(-1.0, o, yr + 0.01)], [nx * Math.sign(o), 0, nz * Math.sign(o)]);
    // 黑色鐵門（關著）：上下框＋直條＋中間一道橫條
    for (const y of [yg + 0.02, yg + GH * 0.5, yg + GH]) tube(A.iron, Q(-G, 0, y), Q(G, 0, y), 0.008, 0.008, 4);
    for (let k = 0; k <= 22; k++) { const t = -G + (2 * G * k) / 22; tube(A.iron, Q(t, 0, yg), Q(t, 0, yg + GH), 0.005, 0.005, 3); }
  }

  // ── 太陽能停車棚（2026-12-09 使用者）：月池旁兩個停車場（圖書館機車停車場對面那座改在 parking.ts 的 CARPORTS）；
  //    整片深藍太陽能板、往南微傾，底下只有一根根細鋼柱 ──
  {
    const LOTS: P2[][] = [
      [[50, 46.9], [48.4, 67.3], [29, 64.6], [27.7, 83.3], [14.4, 94.4], [-12.7, 107.5], [-40.8, 112.8], [-35.6, 57.6], [-4.6, 60.8], [-2.5, 41.3]],
      [[-94.2, 146.8], [-60.9, 150.5], [-67.4, 209.5], [-100.7, 205.9]],
    ];
    const C = 4.5, H = FLOOR_H * 0.75, TILT = 0.012;
    for (const lot of LOTS) {
      const xs = lot.map((p) => p[0]), zs = lot.map((p) => p[1]);
      const yBase = Math.max(...lot.map(([x, z]) => gy(x, z)));
      for (let x = Math.min(...xs); x < Math.max(...xs); x += C) for (let z = Math.min(...zs); z < Math.max(...zs); z += C) {
        const cxm = x + C / 2, czm = z + C / 2;
        if (!pointInPoly(cxm, czm, lot)) continue;
        // 人文學院南邊那個停車場：棚架只蓋西南那一大塊，北端是平台、東北是車道和大樹（衛星圖、空拍）
        if (lot === LOTS[0] && (cxm > 16 || czm < 63 || pointInPoly(cxm, czm, HUM_SOUTH))) continue;
        const y0 = yBase + H, yl = (zz: number) => y0 + (czm - zz) * TILT; // 北高南低
        const g = 0.12;
        quad(A.pv, [[(x + g) * M, yl(z + g), (z + g) * M], [(x + C - g) * M, yl(z + g), (z + g) * M], [(x + C - g) * M, yl(z + C - g), (z + C - g) * M], [(x + g) * M, yl(z + C - g), (z + C - g) * M]], [0, 1, 0]);
        quad(A.post, [[x * M, yl(z) - 0.012, z * M], [x * M, yl(z + C) - 0.012, (z + C) * M], [(x + C) * M, yl(z + C) - 0.012, (z + C) * M], [(x + C) * M, yl(z) - 0.012, z * M]], [0, -1, 0]);
        // 每兩格一根細柱
        if (Math.round((x - Math.min(...xs)) / C) % 2 === 0 && Math.round((z - Math.min(...zs)) / C) % 2 === 0) {
          tube(A.post, [cxm * M, gy(cxm, czm) - 0.02, czm * M], [cxm * M, yl(czm) - 0.012, czm * M], 0.012, 0.012, 5);
        }
      }
    }
  }

  // 四棵椰子樹（在十字步道之間的四塊草地上）
  for (let k = 0; k < 4; k++) {
    const ang = Math.PI / 4 + (k * Math.PI) / 2;
    const bx = cx + Math.cos(ang) * 4.2, bz = cz + Math.sin(ang) * 4.2, h = 9 + (k % 2) * 1.5;
    const lean = ang + 0.6, lx = Math.cos(lean) * 0.7, lz = Math.sin(lean) * 0.7;
    let prev: V3 = [bx * M, y0, bz * M];
    for (let i = 1; i <= 5; i++) {
      const t = i / 5;
      const cur: V3 = [(bx + lx * t * t) * M, y0 + h * t * M, (bz + lz * t * t) * M];
      tube(A.trunk, prev, cur, (0.3 - 0.08 * t) * M, (0.3 - 0.08 * t) * M, 7);
      prev = cur;
    }
    const crown = prev;
    for (let f = 0; f < 9; f++) {
      const fa = (f / 9) * Math.PI * 2 + k;
      const dx = Math.cos(fa), dz = Math.sin(fa), Lf = 3.6;
      const pts: V3[] = [];
      for (let s = 0; s <= 4; s++) {
        const t = s / 4, r = Lf * t * M, drop = (Math.sin(t * Math.PI * 0.5) * 0.6 - t * t * 2.0) * M;
        pts.push([crown[0] + dx * r, crown[1] + drop, crown[2] + dz * r]);
      }
      const sx = -dz, sz = dx;
      for (let s = 0; s < 4; s++) {
        const w0 = (Math.sin((s / 4) * Math.PI) * 0.6 + 0.05) * M, w1 = (Math.sin(((s + 1) / 4) * Math.PI) * 0.6 + 0.02) * M;
        const a0 = pts[s], a1 = pts[s + 1];
        const q: V3[] = [[a0[0] - sx * w0, a0[1], a0[2] - sz * w0], [a1[0] - sx * w1, a1[1], a1[2] - sz * w1], [a1[0] + sx * w1, a1[1], a1[2] + sz * w1], [a0[0] + sx * w0, a0[1], a0[2] + sz * w0]];
        quad(A.leaf, q, [0, 1, 0]);
        quad(A.leaf, q, [0, -1, 0]);
      }
    }
  }

  // 蒲葵（2026/9 街景）：筆直高高的灰褐樹幹，樹冠底下垂著一圈枯葉，上面一團扇形葉
  for (const [px, pz, h] of FAN_PALMS) {
    const yb = gy(px, pz), X = px * M, Z = pz * M, yt = yb + h * M;
    tube(A.trunk, [X, yb - 0.05, Z], [X, yt, Z], 0.034, 0.022, 8);
    tube(A.soilDry, [X, yt - 0.3, Z], [X, yt - 0.02, Z], 0.05, 0.11, 9);
    for (const [n, tilt, L] of [[9, -0.35, 0.34], [9, 0.15, 0.4], [7, 0.75, 0.36]]) for (let f = 0; f < n; f++) {
      const fa = (f / n) * Math.PI * 2 + tilt * 3 + px, dx = Math.cos(fa), dz = Math.sin(fa), c = Math.cos(tilt), s = Math.sin(tilt);
      const mid: V3 = [X + dx * c * L * 0.55, yt + s * L * 0.55, Z + dz * c * L * 0.55], tip: V3 = [X + dx * c * L, yt + s * L - 0.06, Z + dz * c * L];
      const w = 0.13, l: V3 = [mid[0] - dz * w, mid[1] - 0.02, mid[2] + dx * w], r: V3 = [mid[0] + dz * w, mid[1] - 0.02, mid[2] - dx * w];
      const q: V3[] = [[X, yt, Z], l, tip, r];
      quad(A.leaf, q, [-dx * s, c, -dz * s]);
    }
  }

  // 大草原的水溝：沿折線每 1.5 公尺切一段，寬約 1.6 公尺的深綠色淺溝（貼地）
  const curve = new THREE.CatmullRomCurve3(LAWN_DITCH.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
  const sm = curve.getSpacedPoints(160).map((p) => [p.x, p.z] as [number, number]);
  const HW = 1.2;
  for (let i = 1; i < sm.length; i++) {
    const [ax, az] = sm[i - 1], [bx, bz] = sm[i];
    const l = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / l, nz = (bx - ax) / l;
    const v = (x: number, z: number): V3 => [x * M, gy(x, z) + 0.02, z * M];
    quad(A.ditch, [v(ax - nx * HW, az - nz * HW), v(bx - nx * HW, bz - nz * HW), v(bx + nx * HW, bz + nz * HW), v(ax + nx * HW, az + nz * HW)], [0, 1, 0]);
  }

  const colors: Record<keyof typeof A, string> = { curb: '#D8D3C9', soil: '#6FA35A', path: '#B9B3A8', trunk: '#8E7B66', soilDry: '#B08F62', leaf: '#4E8F3E', ditch: '#4F8040', brick: '#C9654F', dark: '#5A4A44', lattice: '#5E9C86', band: '#A9A49C', metal: '#9AA3AB', post: '#7D858C', court: '#B8B2A7', red: '#B5584A', step: '#D3CFC7', stone: '#B9B6B0', pv: '#24406E', greenTile: '#5F7D72', iron: '#1F2226', whiteTile: '#E6E2DA', tile: '#C9C7C2', cap: '#A8A39B', sign: '#C9B6DA', shrub: '#4F8A3C', canopy: '#5E9C45', table: '#2F4A40', chair: '#2A2D31', umbrella: '#4F4796', glaz: '#3D545E' };
  return (Object.keys(A) as Array<keyof typeof A>).map((k) => ({ k, geo: A[k].geometry(), color: colors[k] }));
}

export function CampusDetails() {
  const parts = useMemo(build, []);
  const mats = useMemo(() => parts.map((p) => new THREE.MeshStandardMaterial({ color: p.color, ...CLAY, side: p.k === 'leaf' || p.k === 'greenTile' || p.k === 'iron' || p.k === 'metal' || p.k === 'lattice' || p.k === 'brick' || p.k === 'step' ? THREE.DoubleSide : THREE.FrontSide, polygonOffset: true, polygonOffsetFactor: -2 })), [parts]);
  return (
    <group>
      {parts.map((p, i) => <mesh key={p.k} geometry={p.geo} material={mats[i]} castShadow={p.k === 'trunk' || p.k === 'leaf'} receiveShadow frustumCulled={false} />)}
    </group>
  );
}
