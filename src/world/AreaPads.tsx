// 鋪面類的區域（廣場、鋪面、停車場、球場、田徑跑道）：照 OSM 外框畫成「圓角黏土板」貼在草地上，
// 邊緣清楚、轉角圓圓的（不再用 6 公尺一格的地表頂點顏色，邊緣才不會糊成一圈白霧）。
// 廣場、鋪面是奶白色石板（#F2EFE9，著色器一塊塊畫石板縫）。每種顏色一個 mesh。
// 停車場是白色地面＋灰色停車格線（2026-12-08 使用者要求；原本上面蓋一片藍色太陽能板，拿掉了）。
// 停車場不做成一塊平板（斜坡上低的那一側會像隆起一塊，使用者 2026-12-08「停車場不要有隆起」）：
// 貼著地形鋪一層薄薄的白色地面（三角形細分到 2 公尺以內、每個頂點照地表高度），格線也一段段貼著地形。

import { TRACK } from './spotsHidden';
import { useMemo } from 'react';
import * as THREE from 'three';
import { campus, type Area } from '../data/types';
import { CLAY, M } from '../lib/config';
import { bbox, offsetPoly, pointInPoly, signedArea, type P2 } from '../lib/geo';
import { Acc, capPoly, fillet, quad, simplify, sweep } from './buildingGeometry';
import { getGrid, groundY } from './grid';
import { withPaving } from './Island';
import { extraPads } from './campusExtras';

type PadKind = 'plaza' | 'paved' | 'parking' | 'court' | 'track' | 'infield' | 'lines' | 'brick' | 'pink' | 'gravel' | 'gravelLight' | 'stair';
const PAD: Record<PadKind, { color: string; tiles: boolean }> = {
  plaza: { color: '#F2EFE9', tiles: true },
  paved: { color: '#EEE7DC', tiles: true },
  parking: { color: '#F1F0EC', tiles: false },
  court: { color: '#B0584A', tiles: false },
  track: { color: '#E8866F', tiles: false },
  infield: { color: '#86C25E', tiles: false }, // 跑道中間的草地（疊在跑道上）
  lines: { color: '#8E929A', tiles: false }, // 停車格線
  brick: { color: '#B9B2C0', tiles: false }, // 行政大樓門前：跟馬路一樣的灰色（2026-12-08 使用者：馬路就是原本灰色）
  pink: { color: '#DAD7D1', tiles: true }, // 管理學院中庭步道：一般人行道那種偏灰的石板（2026-12-08 使用者，原本粉紅）
  gravel: { color: '#9C978D', tiles: false }, // 碎石（深）
  gravelLight: { color: '#CDC8BE', tiles: false }, // 碎石扇形（淺）
  stair: { color: '#A8A6A1', tiles: false }, // 中庭右端的階梯
};

/** 停車格：沿停車場最長邊排一排排 2.5 × 5 公尺的格子（中間 6 公尺車道），格線兩端都在停車場裡才畫 */
const STALL_W = 2.5, STALL_D = 5, AISLE = 6, LINE_W = 0.28;
function parkingLines(acc: Acc, a: Area) {
  const g = getGrid();
  const poly = a.poly;
  let L = 0, e: P2 = [1, 0];
  for (let i = 0; i < poly.length; i++) {
    const [ax, az] = poly[i], [bx, bz] = poly[(i + 1) % poly.length];
    const l = Math.hypot(bx - ax, bz - az);
    if (l > L) { L = l; e = [(bx - ax) / l, (bz - az) / l]; }
  }
  const n: P2 = [-e[1], e[0]];
  const us = poly.map(([x, z]) => x * e[0] + z * e[1]), ns = poly.map(([x, z]) => x * n[0] + z * n[1]);
  const u0 = Math.min(...us), u1 = Math.max(...us), n0 = Math.min(...ns), n1 = Math.max(...ns);
  const inner = offsetPoly(poly.map(([x, z]) => [x, z] as P2), signedArea(poly) > 0 ? 1.2 : -1.2);
  const ok = (u: number, v: number) => {
    const x = e[0] * u + n[0] * v, z = e[1] * u + n[1] * v;
    return pointInPoly(x, z, inner);
  };
  const P = (u: number, v: number): [number, number, number] => {
    const x = e[0] * u + n[0] * v, z = e[1] * u + n[1] * v;
    return [x * M, (groundY(g, x, z) ?? 0) + PARK_LIFT + 0.012, z * M];
  };
  // 一條格線切成 1 公尺一段，每段的頂點都貼地
  const strip = (ua: number, va: number, ub: number, vb: number) => {
    const dx = ub - ua, dv = vb - va, l = Math.hypot(dx, dv) || 1;
    const ou = (-dv / l) * LINE_W * 0.5, ov = (dx / l) * LINE_W * 0.5;
    const segs = Math.max(1, Math.ceil(l));
    for (let s = 0; s < segs; s++) {
      const t0 = s / segs, t1 = (s + 1) / segs;
      const a0 = ua + dx * t0, b0 = va + dv * t0, a1 = ua + dx * t1, b1 = va + dv * t1;
      quad(acc, [P(a0 - ou, b0 - ov), P(a1 - ou, b1 - ov), P(a1 + ou, b1 + ov), P(a0 + ou, b0 + ov)], [0, 1, 0]);
    }
  };
  for (let r0 = n0 + 1.5; r0 + STALL_D <= n1 - 1; r0 += STALL_D + AISLE) {
    let run = -1;
    for (let u = u0 + 1.5; u <= u1 - 1.5; u += STALL_W) {
      const good = ok(u, r0) && ok(u, r0 + STALL_D);
      if (good) {
        strip(u, r0, u, r0 + STALL_D);
        if (run < 0) run = u;
      }
      if ((!good || u + STALL_W > u1 - 1.5) && run >= 0) {
        const end = good ? u : u - STALL_W;
        if (end > run) strip(run, r0, end, r0); // 格子後面那條底線
        run = -1;
      }
    }
  }
}

const PARK_LIFT = 0.035;
const DRAPE_EDGE = 0.2; // 場景單位（2 公尺）

/** 貼著地形的薄地面：三角形的邊超過 DRAPE_EDGE 就對半切（只看邊長，相鄰三角形切法一致，不會有裂縫） */
export function drapePad(acc: Acc, poly: P2[], lift: number, fallback: number) {
  const g = getGrid();
  const tris = THREE.ShapeUtils.triangulateShape(poly.map(([x, z]) => new THREE.Vector2(x, z)), []);
  const ids = new Map<string, number>();
  const yAt = (x: number, z: number) => (groundY(g, x / M, z / M) ?? fallback) + lift;
  const vid = (p: P2) => {
    const k = `${p[0].toFixed(4)},${p[1].toFixed(4)}`;
    let i = ids.get(k);
    if (i === undefined) { i = acc.v(p[0], yAt(p[0], p[1]), p[1], 0, 1, 0); ids.set(k, i); }
    return i;
  };
  const emit = (a: P2, b: P2, c: P2) => {
    const up = (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]) > 0;
    if (up) acc.idx.push(vid(a), vid(b), vid(c));
    else acc.idx.push(vid(a), vid(c), vid(b));
  };
  const mid = (p: P2, q: P2): P2 => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  const long = (p: P2, q: P2) => Math.hypot(p[0] - q[0], p[1] - q[1]) > DRAPE_EDGE;
  const sub = (v: P2[], depth: number): void => {
    const s = [long(v[0], v[1]), long(v[1], v[2]), long(v[2], v[0])];
    const cnt = s.filter(Boolean).length;
    if (!cnt || depth > 14) { emit(v[0], v[1], v[2]); return; }
    if (cnt === 3) {
      const [a, b, c] = v, ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
      sub([a, ab, ca], depth + 1); sub([ab, b, bc], depth + 1); sub([ca, bc, c], depth + 1); sub([ab, bc, ca], depth + 1);
    } else if (cnt === 1) {
      const i = s.indexOf(true);
      const a = v[i], b = v[(i + 1) % 3], c = v[(i + 2) % 3], m = mid(a, b);
      sub([a, m, c], depth + 1); sub([m, b, c], depth + 1);
    } else {
      const f = s.indexOf(false);
      const a = v[(f + 1) % 3], b = v[(f + 2) % 3], c = v[f], ab = mid(a, b), bc = mid(b, c);
      sub([ab, b, bc], depth + 1); sub([a, ab, bc], depth + 1); sub([a, bc, c], depth + 1);
    }
  };
  for (const [a, b, c] of tris) sub([poly[a], poly[b], poly[c]], 0);
  // 邊緣往下一小圈（跟上面同樣的切點），從側面看不會露縫
  const edge = (p: P2, q: P2, out: P2[]) => {
    if (long(p, q)) { const m = mid(p, q); edge(p, m, out); edge(m, q, out); } else out.push(p);
  };
  const ring: P2[] = [];
  for (let i = 0; i < poly.length; i++) edge(poly[i], poly[(i + 1) % poly.length], ring);
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i], q = ring[(i + 1) % ring.length];
    const dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz) || 1;
    const nrm: [number, number, number] = [dz / l, 0, -dx / l];
    const yp = yAt(p[0], p[1]), yq = yAt(q[0], q[1]);
    quad(acc, [[p[0], yp - lift - 0.08, p[1]], [q[0], yq - lift - 0.08, q[1]], [q[0], yq, q[1]], [p[0], yp, p[1]]], nrm);
  }
}

function buildPads() {
  const g = getGrid();
  const accs = new Map<PadKind, Acc>();
  const tracks = campus.areas.filter((a) => a.kind === 'track');
  for (const a of campus.areas) {
    const kind = a.kind as Area['kind'];
    let k: PadKind;
    if (kind === 'field') {
      // 只有跑道中間那塊草地要畫（其他運動場本來就是草地）
      const c = a.poly[Math.floor(a.poly.length / 2)];
      if (!tracks.some((t) => pointInPoly(c[0], c[1], t.poly))) continue;
      k = 'infield';
    } else if (a.name === '行政大樓前廣場') k = 'brick';
    else if (kind in PAD) k = kind as PadKind;
    else continue;
    let poly: P2[] = a.poly.map(([x, z]) => [x * M, z * M]);
    if (signedArea(poly) < 0) poly.reverse();
    // 田徑場的跑道與內場本來就是平順的標準橢圓（grid.ts 用 stadium() 換過），不再簡化、修圓角（會修歪、寬度不一）
    const oval = k === 'track' || k === 'infield';
    if (!oval) poly = simplify(poly, 0.15);
    if (poly.length < 3 || signedArea(poly) < 0.3) continue;
    if (!oval) poly = fillet(poly, 0.45, 4);
    // 這塊地的高度：外框＋內部每 3 公尺取樣
    const hs: number[] = [];
    for (const [x, z] of poly) { const y = groundY(g, x / M, z / M); if (y !== null) hs.push(y); }
    const b = bbox(a.poly);
    for (let x = b.minX; x <= b.maxX; x += 3) for (let z = b.minZ; z <= b.maxZ; z += 3) {
      if (!pointInPoly(x, z, a.poly)) continue;
      const y = groundY(g, x, z);
      if (y !== null) hs.push(y);
    }
    if (!hs.length) continue;
    const lo = Math.min(...hs), hi = Math.max(...hs);
    // 田徑場（grid.ts 7a 整平過）：跑道、內場用同一個基準（場中心），內場一定比跑道高一點，不會被跑道蓋住
    const ovalBase = oval ? groundY(g, TRACK.c[0], TRACK.c[1]) : null;
    const top = (ovalBase ?? (hi - lo < 0.5 ? hi : (lo + hi) / 2)) + (k === 'infield' ? 0.08 : 0.05);
    let acc = accs.get(k);
    if (!acc) { acc = new Acc(); accs.set(k, acc); }
    acc.b = -1;
    // 圖書館兩側廣場（2026-12-09）：地形有坡，平板會半截埋進土裡、半截浮著 → 貼著地形鋪
    if (a.name === '圖書館北側廣場' || a.name === '圖書館南側廣場') { drapePad(acc, poly, PARK_LIFT, lo); continue; }
    if (k === 'parking') {
      drapePad(acc, poly, PARK_LIFT, lo);
      if (Math.abs(signedArea(a.poly)) > 250) {
        let la = accs.get('lines');
        if (!la) { la = new Acc(); accs.set('lines', la); }
        la.b = -1;
        parkingLines(la, a);
      }
      continue;
    }
    sweep(acc, poly, [[0, lo - 0.3, 1, 0], [0, top - 0.035, 1, 0.2], [-0.03, top, 0.25, 1]]);
    capPoly(acc, offsetPoly(poly, 0.03), top);
  }
  // 管理學院中庭的十字步道、碎石扇形（campusExtras.ts）：貼著地形鋪，越上層抬越高
  for (const ex of extraPads()) {
    let acc = accs.get(ex.k);
    if (!acc) { acc = new Acc(); accs.set(ex.k, acc); }
    acc.b = -1;
    drapePad(acc, ex.poly.map(([x, z]) => [x * M, z * M] as P2), ex.lift, 0);
  }
  return [...accs].map(([k, acc]) => {
    const geo = acc.geometry();
    if (PAD[k].tiles) geo.setAttribute('aTile', new THREE.Float32BufferAttribute(new Float32Array(geo.getAttribute('position').count).fill(1), 1));
    const base = new THREE.MeshStandardMaterial({ color: PAD[k].color, ...CLAY, ...(k === 'lines' ? { polygonOffset: true, polygonOffsetFactor: -2 } : {}) });
    const mat = PAD[k].tiles ? withPaving(base, 0.16) : base;
    return { k, geo, mat };
  });
}

export function AreaPads() {
  const pads = useMemo(buildPads, []);
  return (
    <group>
      {pads.map((p) => (
        <mesh key={p.k} geometry={p.geo} material={p.mat} receiveShadow />
      ))}
    </group>
  );
}
