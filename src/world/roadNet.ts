// 道路網（2026-12-22 使用者：「道路交接處重新處理，不要互相交疊」）。
// 原本每條路各畫一條緞帶，路口就好幾層疊在一起（虛線穿過路口、路緣暗邊橫過路面、圓頭凸出來）。
// 現在：同一類的路先用「離路緣的距離」合成一整片，再描出外框畫成一塊面——
//  - 車道一層（大學路、機車道、服務道路），步道一層；步道碰到車道就停在路緣，碰到停車場、廣場鋪面也停在邊上
//  - 路口的轉角自動長出圓弧（像真的路緣石），虛線、石板縫在路口停掉

import { campus, type Road } from '../data/types';
import { bbox, pointInPoly, type P2 } from '../lib/geo';

export const isCar = (r: Road) => r.kind === 'main' || r.kind === 'service';
/** 路面實際畫多寬（公尺） */
export function roadWidth(r: Road): number {
  if (r.edge === 'red' || r.pave === 'brick' || r.wide) return r.w;
  if (r.kind === 'main') return Math.max(r.w, 8);
  if (r.kind === 'service') return Math.max(r.w, 5.5);
  return r.kind === 'plaza' ? 4.2 : 3.2;
}

interface Seg { r: number; ax: number; az: number; dx: number; dz: number; L: number; u0: number }
/** 某一點對某一條路：離路緣多遠（路面內為負）、從中線指過來的方向、沿路距離 u、離中線多遠 s（有左右） */
export interface Hit { r: number; d: number; gx: number; gz: number; u: number; s: number; tx: number; tz: number }

/**
 * 步道的彎道改成圓弧（2026-12-23 使用者：「步道有鋸齒狀」）：地圖上的彎是幾段直線折出來的，畫寬了就看得到一個個角。
 * 每個 8–78 度的轉折換成一小段曲線；更急的（廣場的方角、丁字路口）本來就是直角，不動。偏離原線最多約 1.5 公尺
 */
export function roundBends(pts: P2[], cut = 6): P2[] {
  const out: P2[] = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const a = pts[i - 1], b = pts[i], c = pts[i + 1];
    const u: P2 = [b[0] - a[0], b[1] - a[1]], v: P2 = [c[0] - b[0], c[1] - b[1]], lu = Math.hypot(...u), lv = Math.hypot(...v);
    if (lu < 0.05) continue;
    const t = lv < 0.05 ? 0 : (Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1]) / lu / lv))) * 180) / Math.PI;
    if (t < 8 || t > 78) { out.push(b); continue; }
    const q = Math.min(cut, lu * 0.48, lv * 0.48), n = Math.max(2, Math.ceil(t / 9));
    const p0: P2 = [b[0] - (u[0] / lu) * q, b[1] - (u[1] / lu) * q], p1: P2 = [b[0] + (v[0] / lv) * q, b[1] + (v[1] / lv) * q];
    for (let k = 0; k <= n; k++) {
      const w = k / n, w0 = (1 - w) * (1 - w), w1 = 2 * w * (1 - w), w2 = w * w;
      out.push([p0[0] * w0 + b[0] * w1 + p1[0] * w2, p0[1] * w0 + b[1] * w1 + p1[1] * w2]);
    }
  }
  if (pts.length > 1) out.push(pts[pts.length - 1]);
  return out;
}

const CELL = 10;
export interface Net { roads: Road[]; at: (x: number, z: number) => Hit[] }

/** 把一類道路做成可以查距離的索引；reach＝路緣外多遠還查得到 */
export function makeNet(roads: Road[], reach = 9): Net {
  const grid = new Map<number, Seg[]>();
  const key = (i: number, k: number) => i * 4096 + k;
  // 接在一起、方向相同的路：虛線接著算（不會在接點斷掉或重複）
  const phase = chainPhase(roads);
  roads.forEach((road, r) => {
    const pad = roadWidth(road) / 2 + reach;
    let u = 0;
    for (let i = 1; i < road.pts.length; i++) {
      const [ax, az] = road.pts[i - 1], [bx, bz] = road.pts[i];
      const L = Math.hypot(bx - ax, bz - az);
      if (L < 1e-4) continue;
      const seg: Seg = { r, ax, az, dx: (bx - ax) / L, dz: (bz - az) / L, L, u0: u };
      for (let gi = Math.floor((Math.min(ax, bx) - pad) / CELL); gi <= Math.floor((Math.max(ax, bx) + pad) / CELL); gi++)
        for (let gk = Math.floor((Math.min(az, bz) - pad) / CELL); gk <= Math.floor((Math.max(az, bz) + pad) / CELL); gk++) {
          const k = key(gi + 2048, gk + 2048), list = grid.get(k);
          if (list) list.push(seg); else grid.set(k, [seg]);
        }
      u += L;
    }
  });
  const half = roads.map((r) => roadWidth(r) / 2);
  const at = (x: number, z: number): Hit[] => {
    const list = grid.get(key(Math.floor(x / CELL) + 2048, Math.floor(z / CELL) + 2048));
    if (!list) return [];
    const out: Hit[] = [];
    for (const q of list) {
      const px = x - q.ax, pz = z - q.az;
      const t = Math.max(0, Math.min(q.L, px * q.dx + pz * q.dz));
      const ex = px - q.dx * t, ez = pz - q.dz * t, dist = Math.hypot(ex, ez), d = dist - half[q.r];
      let h = out.find((o) => o.r === q.r);
      if (h && h.d <= d) continue;
      if (!h) { h = { r: q.r, d: 0, gx: 0, gz: 0, u: 0, s: 0, tx: 0, tz: 0 }; out.push(h); }
      const { off, sgn } = phase[q.r];
      h.d = d; h.gx = dist > 1e-6 ? ex / dist : 0; h.gz = dist > 1e-6 ? ez / dist : 0;
      h.u = off + sgn * (q.u0 + t);
      h.s = sgn * (px * -q.dz + pz * q.dx);
      h.tx = q.dx; h.tz = q.dz;
    }
    return out.sort((a, b) => a.d - b.d);
  };
  return { roads, at };
}

function chainPhase(roads: Road[]) {
  const len = roads.map((r) => r.pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - r.pts[i][0], p[1] - r.pts[i][1]), 0));
  /** 端點與「往外走」的方向 */
  const end = (r: Road, e: 0 | 1): [P2, P2] => {
    const n = r.pts.length, p = r.pts[e ? n - 1 : 0], q = r.pts[e ? n - 2 : 1], L = Math.hypot(p[0] - q[0], p[1] - q[1]) || 1;
    return [p, [(p[0] - q[0]) / L, (p[1] - q[1]) / L]];
  };
  const out: Array<{ off: number; sgn: number }> = roads.map(() => ({ off: 0, sgn: 0 }));
  for (let s = 0; s < roads.length; s++) {
    if (out[s].sgn) continue;
    out[s] = { off: 0, sgn: 1 };
    const todo = [s];
    while (todo.length) {
      const a = todo.pop()!;
      for (const ea of [0, 1] as const) {
        const [pa, da] = end(roads[a], ea);
        for (let b = 0; b < roads.length; b++) {
          if (out[b].sgn) continue;
          for (const eb of [0, 1] as const) {
            const [pb, db] = end(roads[b], eb);
            if (Math.hypot(pa[0] - pb[0], pa[1] - pb[1]) > 0.6 || da[0] * db[0] + da[1] * db[1] > -0.85) continue;
            const sgn = out[a].sgn * (ea === eb ? -1 : 1);
            out[b] = { sgn, off: out[a].off + out[a].sgn * (ea ? len[a] : 0) - sgn * (eb ? len[b] : 0) };
            todo.push(b);
            break;
          }
        }
      }
    }
  }
  return out;
}

/** 合成一片之後離邊緣多遠（裡面為負）：路口內側的轉角長出圓弧（k 越大弧越大）；同方向接起來的路不會鼓起來 */
export function unionDist(hits: Hit[], k: number): number {
  if (!hits.length) return 99;
  const a = hits[0];
  let bulge = 0;
  for (let i = 1; i < hits.length; i++) {
    const b = hits[i], h = Math.max(k - (b.d - a.d), 0) / k;
    if (h <= 0) break;
    bulge = Math.max(bulge, Math.min(1, Math.max(0, 1 - (a.gx * b.gx + a.gz * b.gz))) * h * h * k * 0.25);
  }
  return a.d - bulge;
}

/** 到多邊形邊緣的距離（公尺，裡面為負）；離外框超過 far 就直接回傳 far */
export function polyDist(polys: P2[][], far = 6) {
  const list = polys.map((p) => ({ p, b: bbox(p) }));
  return (x: number, z: number) => {
    let m = far;
    for (const { p, b } of list) {
      if (x < b.minX - far || x > b.maxX + far || z < b.minZ - far || z > b.maxZ + far) continue;
      let d = Infinity;
      for (let i = 0; i < p.length; i++) {
        const [ax, az] = p[i], [bx, bz] = p[(i + 1) % p.length], ex = bx - ax, ez = bz - az;
        const t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1)));
        d = Math.min(d, Math.hypot(x - ax - ex * t, z - az - ez * t));
      }
      m = Math.min(m, pointInPoly(x, z, p) ? -d : d);
    }
    return m;
  };
}

let CAR: Net | null = null;
export const carNet = () => (CAR ??= makeNet(campus.roads.filter(isCar)));
/** 離最近的車道路緣多遠（公尺，路面上為負；附近沒有路＝99） */
export const carEdge = (x: number, z: number) => carNet().at(x, z)[0]?.d ?? 99;
