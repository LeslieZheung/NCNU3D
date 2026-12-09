// 車子走的路線：把 OSM 的道路（主要道路、服務道路）接成一張圖，照幾個「必經點」用最短路徑串起來。
//  - 接駁公車：環校道路一圈（北側大學路 → 西側大學路經過圖資大樓門口 → 南側大學路 → 行政大樓那一圈
//    → 往北的服務道路接回北側大學路），封閉路線
//  - 機車：桃米路 → 暨大入口機車道一路爬上校園（機車專用道），單程
// 路線都靠右行駛（台灣），車道中心＝道路中心往右偏一點。

import * as THREE from 'three';
import { campus } from '../data/types';
import { M } from '../lib/config';
import type { P2 } from '../lib/geo';
import { getGrid, groundY } from './grid';

interface Graph { pts: P2[]; adj: Array<Array<[number, number]>> }

let GRAPH: Graph | null = null;
/**
 * 道路圖。OSM 的路在路口不一定共用同一個節點（座標差一點點、或丁字路口接在別條路的中段），
 * 之前只靠座標完全相同來接，圖會斷成好幾塊，校車找不到路就直接直線穿過草地（2026-12-08 使用者回報）。
 * 現在：1.5 公尺內的點併成同一個節點；路的端點離別條路 5 公尺內，就把那一段切開接上去。
 */
function graph(): Graph {
  if (GRAPH) return GRAPH;
  const pts: P2[] = [];
  const bucket = new Map<string, number[]>();
  const CELL = 3, MERGE = 1.5;
  const node = (p: P2) => {
    const cx = Math.floor(p[0] / CELL), cz = Math.floor(p[1] / CELL);
    for (let i = -1; i <= 1; i++) for (let k = -1; k <= 1; k++) {
      for (const id of bucket.get(`${cx + i},${cz + k}`) ?? []) if (Math.hypot(pts[id][0] - p[0], pts[id][1] - p[1]) < MERGE) return id;
    }
    const id = pts.length;
    pts.push([p[0], p[1]]);
    const kk = `${cx},${cz}`;
    if (!bucket.has(kk)) bucket.set(kk, []);
    bucket.get(kk)!.push(id);
    return id;
  };
  let edges: Array<[number, number]> = [];
  for (const r of campus.roads) {
    if (r.kind !== 'main' && r.kind !== 'service') continue;
    for (let i = 1; i < r.pts.length; i++) {
      const a = node(r.pts[i - 1]), b = node(r.pts[i]);
      if (a !== b) edges.push([a, b]);
    }
  }
  // 丁字路口：度數 1 的端點，接到最近的一段路上（切開那一段）
  const deg = new Map<number, number>();
  for (const [a, b] of edges) { deg.set(a, (deg.get(a) ?? 0) + 1); deg.set(b, (deg.get(b) ?? 0) + 1); }
  for (const [end, d] of deg) {
    if (d !== 1) continue;
    const p = pts[end];
    let best = -1, bd = 5, bt = 0;
    edges.forEach(([a, b], ei) => {
      if (a === end || b === end) return;
      const ax = pts[a][0], az = pts[a][1], ex = pts[b][0] - ax, ez = pts[b][1] - az, L2 = ex * ex + ez * ez || 1;
      const t = Math.max(0, Math.min(1, ((p[0] - ax) * ex + (p[1] - az) * ez) / L2));
      const dd = Math.hypot(p[0] - ax - ex * t, p[1] - az - ez * t);
      if (dd < bd) { bd = dd; best = ei; bt = t; }
    });
    if (best < 0) continue;
    const [a, b] = edges[best];
    const L = Math.hypot(pts[b][0] - pts[a][0], pts[b][1] - pts[a][1]);
    if (bt * L < MERGE) { if (a !== end) edges.push([end, a]); continue; }
    if ((1 - bt) * L < MERGE) { if (b !== end) edges.push([end, b]); continue; }
    const m = pts.length;
    pts.push([pts[a][0] + (pts[b][0] - pts[a][0]) * bt, pts[a][1] + (pts[b][1] - pts[a][1]) * bt]);
    edges[best] = [a, m];
    edges.push([m, b], [end, m]);
  }
  edges = edges.filter(([a, b]) => a !== b);
  const adj: Array<Array<[number, number]>> = pts.map(() => []);
  for (const [a, b] of edges) {
    const d = Math.hypot(pts[a][0] - pts[b][0], pts[a][1] - pts[b][1]);
    adj[a].push([b, d]);
    adj[b].push([a, d]);
  }
  GRAPH = { pts, adj };
  return GRAPH;
}

function nearest(p: P2): number {
  const g = graph();
  let best = 0, bd = Infinity;
  for (let i = 0; i < g.pts.length; i++) {
    const d = Math.hypot(g.pts[i][0] - p[0], g.pts[i][1] - p[1]);
    if (d < bd) { bd = d; best = i; }
  }
  return best;
}

/** 兩點間最短路徑（Dijkstra；節點數只有幾百，用陣列找最小值就夠快） */
function shortest(a: number, b: number, avoid: Set<number>): number[] {
  const g = graph();
  const n = g.pts.length;
  const dist = new Float64Array(n).fill(Infinity), prev = new Int32Array(n).fill(-1), done = new Uint8Array(n);
  dist[a] = 0;
  for (;;) {
    let u = -1, du = Infinity;
    for (let i = 0; i < n; i++) if (!done[i] && dist[i] < du) { du = dist[i]; u = i; }
    if (u < 0 || u === b) break;
    done[u] = 1;
    for (const [v, w] of g.adj[u]) {
      if (avoid.has(v) && v !== b) continue;
      if (du + w < dist[v]) { dist[v] = du + w; prev[v] = u; }
    }
  }
  if (!Number.isFinite(dist[b])) return [a, b];
  const out: number[] = [];
  for (let v = b; v >= 0; v = prev[v]) out.push(v);
  return out.reverse();
}

/** 依序經過幾個必經點（公尺）；closed＝最後接回第一點。走過的節點不再走（免得原路折返） */
function chain(way: P2[], closed: boolean): P2[] {
  const g = graph();
  const ids = way.map(nearest);
  if (closed) ids.push(ids[0]);
  const used = new Set<number>();
  const path: number[] = [];
  for (let i = 1; i < ids.length; i++) {
    let seg = shortest(ids[i - 1], ids[i], used);
    // 避開走過的路之後找不到 → 允許重複走（總比穿過草地好）
    if (seg.length === 2 && !graph().adj[ids[i - 1]].some(([v]) => v === ids[i])) seg = shortest(ids[i - 1], ids[i], new Set());
    for (let k = path.length ? 1 : 0; k < seg.length; k++) path.push(seg[k]);
    for (const v of seg) if (v !== ids[0]) used.add(v);
  }
  if (closed) path.pop();
  return path.map((i) => g.pts[i]);
}

/** 每隔 step 公尺重新取樣（Catmull-Rom 前先把太密、太疏的點整理一下） */
function resample(pts: P2[], step: number, closed: boolean): P2[] {
  const src = closed ? [...pts, pts[0]] : pts;
  const out: P2[] = [src[0]];
  let carry = 0;
  for (let i = 1; i < src.length; i++) {
    const [ax, az] = src[i - 1], [bx, bz] = src[i];
    const L = Math.hypot(bx - ax, bz - az);
    let d = step - carry;
    while (d <= L) {
      out.push([ax + ((bx - ax) * d) / L, az + ((bz - az) * d) / L]);
      d += step;
    }
    carry = L - (d - step);
  }
  if (!closed) out.push(src[src.length - 1]);
  else if (Math.hypot(out[out.length - 1][0] - out[0][0], out[out.length - 1][1] - out[0][1]) < step * 0.5) out.pop();
  return out;
}

/** 往行進方向的右邊偏 side 公尺（靠右行駛） */
function keepRight(pts: P2[], side: number, closed: boolean): P2[] {
  const n = pts.length;
  return pts.map((p, i) => {
    const a = pts[closed ? (i - 1 + n) % n : Math.max(0, i - 1)], b = pts[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
    const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1;
    // 行進方向 (dx,dz)；x 往東、z 往南，右手邊＝(-dz, dx)
    return [p[0] - (dz / L) * side, p[1] + (dx / L) * side] as P2;
  });
}

export interface Route {
  curve: THREE.CatmullRomCurve3;
  length: number;
  /** 沿路線每一小段的地面高度（場景單位，含路面抬高），用 u 查 */
  heightAt(u: number): number;
  closed: boolean;
}

function makeRoute(pts: P2[], closed: boolean, lift: number): Route {
  const g = getGrid();
  const v = pts.map(([x, z]) => new THREE.Vector3(x * M, 0, z * M));
  const curve = new THREE.CatmullRomCurve3(v, closed, 'centripetal');
  const length = curve.getLength();
  // 高度表：每 0.25 場景單位一格，跟路面一樣用地面高度（路面本身也是貼地畫的）
  const N = Math.max(8, Math.ceil(length / 0.25));
  const hs = new Float32Array(N + 1);
  const tmp = new THREE.Vector3();
  let last = 0;
  for (let i = 0; i <= N; i++) {
    curve.getPointAt(Math.min(1, i / N), tmp);
    const y = groundY(g, tmp.x / M, tmp.z / M);
    hs[i] = y === null ? last : y + lift;
    last = hs[i];
  }
  return {
    curve, length, closed,
    heightAt(u: number) {
      const f = THREE.MathUtils.clamp(u, 0, 1) * N, i = Math.min(N - 1, Math.floor(f));
      return hs[i] + (hs[i + 1] - hs[i]) * (f - i);
    },
  };
}

/**
 * 校車路線（2026-12-09 使用者；照主環道實際的接法順著繞一圈，使用者選的）：
 * 台21線（桃米那頭）開上來 → 汽車專用道上坡進校門 → 東側大學路往北 → 北側大學路往西（經過人文學院靠馬路那側）
 * → 西側往南到圖書館站 → 南側往東到行政大樓 → 行政大樓後面接回北側大學路 → 東側大學路往南 → 學人會館公車站
 * → 出校門、下汽車專用道 → 台21線往埔里（北）開走。單程：開到台21線北端後，從南端重新開上來（Vehicles.tsx）。
 * 東側大學路、汽車專用道一來一回走兩次，所以分三段各自算最短路徑（同一段裡才避開走過的路）。
 */
let BUS: Route | null = null;
export const BUS_WAYS: P2[][] = [
  [
    [564, 666], // 台21線（桃米方向）
    [864.3, 141.8], // 汽車專用道與台21線路口
    [612.6, 385.1], // 汽車專用道上到校區
    [622, 168], // 東側大學路
    [558, -6],
    [491, -237],
    [259, -376], // 北側大學路
    [-102, -421], // 人文學院靠馬路那側
    [-241, -335], // 西側大學路往南，經過圖資大樓門口（圖書館站）
    [-262, 109],
    [-57, 133], // 南側大學路
    [156, 41],
    [240, -33], // 行政大樓
    [180, -111],
    [90, -124],
    [112, -231],
    [179, -386], // 接回北側大學路
  ],
  [[179, -386], [419, -309], [547, -114], [558, -6], [521, 127]], // 東側大學路往南到學人會館
  [[521, 127], [612.6, 385.1], [864.3, 141.8], [928, 48]], // 出校門、台21線往埔里
];
export function busRoute(): Route {
  if (BUS) return BUS;
  const raw: P2[] = [];
  for (const w of BUS_WAYS) { const seg = chain(w, false); raw.push(...(raw.length ? seg.slice(1) : seg)); }
  BUS = makeRoute(keepRight(resample(raw, 6, false), BUS_RIGHT_M, false), false, 0.09);
  return BUS;
}
const BUS_RIGHT_M = 1.9;

/** 機車：桃米路西端 → 機車道坡道 → 爬上校園到機車道終點。上山、下山各一條（各自靠右） */
export function motoRoutes(): { up: Route; down: Route } {
  const way: P2[] = [
    [53, 738],
    [105, 700],
    [213, 439],
    [252, 293],
    [209, 246],
    [313, 152],
    [377, 32],
    [348, -49],
    [305, 57],
    [163, 98],
    [45, 245],
    [-51, 222],
  ];
  const raw = resample(chain(way, false), 5, false);
  return {
    up: makeRoute(keepRight(raw, 1.6, false), false, 0.09),
    down: makeRoute(keepRight([...raw].reverse(), 1.6, false), false, 0.09),
  };
}

/**
 * 穿山甲過馬路的地方：圖資大樓北邊、大學路上（場景座標）。
 * s＝公車路線上這一點的位置（沿路線距離）；west／east＝馬路兩側路緣（離道路中心 7.5 公尺）
 */
let CROSS: { s: number; x: number; z: number; west: THREE.Vector3; east: THREE.Vector3 } | null = null;
export function pangolinCrossing() {
  if (CROSS) return CROSS;
  const r = busRoute();
  const hit = nearestOnRoute(r, -262 * M, -172 * M);
  const p = r.curve.getPointAt(hit.u), t = r.curve.getTangentAt(hit.u);
  // 公車路線靠右偏了 BUS_RIGHT_M，退回道路中心
  const rx = -t.z, rz = t.x;
  const cx = p.x - rx * BUS_RIGHT_M * M, cz = p.z - rz * BUS_RIGHT_M * M;
  const a = new THREE.Vector3(cx + rx * 0.75, 0, cz + rz * 0.75), b = new THREE.Vector3(cx - rx * 0.75, 0, cz - rz * 0.75);
  const [west, east] = a.x < b.x ? [a, b] : [b, a];
  CROSS = { s: hit.s, x: cx, z: cz, west, east };
  return CROSS;
}

/** 路線上離某一點最近的位置（回傳 u 與距離，場景單位） */
export function nearestOnRoute(r: Route, x: number, z: number): { u: number; d: number; s: number } {
  const N = Math.ceil(r.length / 0.2);
  const tmp = new THREE.Vector3();
  let bu = 0, bd = Infinity;
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    r.curve.getPointAt(u, tmp);
    const d = Math.hypot(tmp.x - x, tmp.z - z);
    if (d < bd) { bd = d; bu = u; }
  }
  return { u: bu, d: bd, s: bu * r.length };
}


/**
 * 咆嘯山莊遛狗路線（2026-12-09）：先走山莊裡的固定一段（柵欄門 → 步道 → 鐵網門 → 石階 → 服務道路終點），
 * 再沿道路圖的最短路徑走到目的地。人走路靠路邊（右側 2.6 公尺）。
 */
export function walkRoute(inside: P2[], dest: P2): Route {
  const road = chain([inside[inside.length - 1], dest], false);
  const pts = [...inside, ...keepRight(resample(road, 3, false), 2.6, false)];
  return makeRoute(resample(pts, 1.5, false), false, 0.03);
}
