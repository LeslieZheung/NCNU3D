// 建築物的「屋頂高度圖」（2026-12-22 使用者：鏡頭不能放大到穿過建築，至少離 1 公尺；被前面建築擋住的地名圖卡不要顯示）。
// 把建築模型從正上方投影成 1 公尺一格的高度圖：每一格記那裡最高的一點。查一次只是讀一個陣列，鏡頭、標籤每一格畫面都能用。
//  - tops：原本的高度（標籤遮擋用）；safe：往外擴 1 公尺、往上加 1 公尺（鏡頭不能低於它）
import type * as THREE from 'three';
import { M } from '../lib/config';
import { CAFE_COURT } from './campusExtras';
import { getBuildings } from './buildingGeometry';
import { getGrid, groundY } from './grid';

const S = 1; // 一格幾公尺
/** 鏡頭離建築至少幾公尺 */
export const CLEAR_M = 1.1;

export interface Solids {
  /** (x, z)（場景座標）那裡建築最高的一點；沒有建築＝-Infinity */
  top: (x: number, z: number) => number;
  /** 鏡頭在 (x, z) 不能低於的高度；附近 1 公尺沒有建築＝-Infinity */
  safe: (x: number, z: number) => number;
}
let CACHE: Solids | null = null;
const NONE: Solids = { top: () => -Infinity, safe: () => -Infinity };
/** 還沒算好之前一律當成沒有建築（剛進來鏡頭在全景，離建築很遠） */
export const getSolids = () => CACHE ?? NONE;

/** 分批算（每批約 8 毫秒），不會讓開場畫面卡住 */
export function prepareSolids(): void {
  if (CACHE) return;
  const job = build();
  const run = () => {
    const t = performance.now();
    while (performance.now() - t < 8) if (job.next().done) return;
    setTimeout(run, 0);
  };
  setTimeout(run, 0);
}
/** 一次算完（測試用） */
export function buildSolidsNow(): Solids { for (const _ of build()) void _; return CACHE!; }

function* build(): Generator<void> {
  const g = getGrid(), nx = Math.ceil((g.nx * 6) / S), nz = Math.ceil((g.nz * 6) / S);
  const tops = new Float32Array(nx * nz).fill(-Infinity);
  const put = (i: number, k: number, y: number) => { if (i >= 0 && k >= 0 && i < nx && k < nz && y > tops[k * nx + i]) tops[k * nx + i] = y; };
  const U = (x: number) => (x / M - g.x0) / S, W = (z: number) => (z / M - g.z0) / S;
  const addGeo = function* (geo: THREE.BufferGeometry): Generator<void> {
    const p = geo.getAttribute('position').array as ArrayLike<number>, idx = geo.index?.array, n = idx ? idx.length : p.length / 3;
    for (let t = 0; t + 2 < n; t += 3) {
      if (t % 12000 === 0) yield;
      const a = (idx ? idx[t] : t) * 3, b = (idx ? idx[t + 1] : t + 1) * 3, c = (idx ? idx[t + 2] : t + 2) * 3;
      const ax = U(p[a]), az = W(p[a + 2]), bx = U(p[b]), bz = W(p[b + 2]), cx = U(p[c]), cz = W(p[c + 2]);
      const y = Math.max(p[a + 1], p[b + 1], p[c + 1]);
      const i0 = Math.floor(Math.min(ax, bx, cx)), i1 = Math.floor(Math.max(ax, bx, cx)), k0 = Math.floor(Math.min(az, bz, cz)), k1 = Math.floor(Math.max(az, bz, cz));
      if (i1 - i0 < 1 && k1 - k0 < 1) { put(i0, k0, y); continue; }
      // 直立的牆從上面看是一條線：沿最長邊取樣；其他三角形看格子中心在不在裡面（放寬半格）
      const area = (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
      for (const [x0, z0, x1, z1] of [[ax, az, bx, bz], [bx, bz, cx, cz], [cx, cz, ax, az]]) {
        const m = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(z1 - z0)) * 2) || 1;
        for (let q = 0; q <= m; q++) put(Math.floor(x0 + ((x1 - x0) * q) / m), Math.floor(z0 + ((z1 - z0) * q) / m), y);
      }
      if (Math.abs(area) < 0.5) continue;
      for (let k = k0; k <= k1; k++) for (let i = i0; i <= i1; i++) {
        const x = i + 0.5, z = k + 0.5;
        const u = ((bx - x) * (cz - z) - (bz - z) * (cx - x)) / area, v = ((cx - x) * (az - z) - (cz - z) * (ax - x)) / area;
        if (u >= 0 && v >= 0 && u + v <= 1) put(i, k, u * p[a + 1] + v * p[b + 1] + (1 - u - v) * p[c + 1]);
      }
    }
  };
  for (const geo of getBuildings().geoms.values()) yield* addGeo(geo);
  // 學生餐廳弧形翼（CampusDetails 畫的）：一段圓環，屋頂約高出廣場地面兩層樓
  {
    const { c: [qx, qz], r, outer, a0, a1 } = CAFE_COURT, y = (groundY(g, qx - 24, qz) ?? 0) + 2.1;
    for (let z = qz - outer - 1; z <= qz + outer + 1; z += S) for (let x = qx - outer - 1; x <= qx + outer + 1; x += S) {
      const d = Math.hypot(x - qx, z - qz), a = Math.atan2(z - qz, x - qx);
      if (d >= r && d <= outer + 1 && a >= a0 && a <= a1) put(Math.floor((x - g.x0) / S), Math.floor((z - g.z0) / S), y);
    }
  }
  // 貼在地上的鋪面、台階不算建築（離地不到 0.8 公尺）
  for (let q = 0; q < tops.length; q++) {
    if (q % 40000 === 0) yield;
    if (tops[q] === -Infinity) continue;
    const gy = groundY(g, g.x0 + ((q % nx) + 0.5) * S, g.z0 + (Math.floor(q / nx) + 0.5) * S);
    if (gy !== null && tops[q] < gy + 0.8 * M) tops[q] = -Infinity;
  }
  // 往外擴：CLEAR_M 公尺加半格的誤差
  const R = CLEAR_M / S + 0.75, ri = Math.ceil(R), off: Array<[number, number]> = [];
  for (let k = -ri; k <= ri; k++) for (let i = -ri; i <= ri; i++) if (Math.hypot(Math.max(0, Math.abs(i) - 0.5), Math.max(0, Math.abs(k) - 0.5)) <= R) off.push([i, k]);
  const safe = new Float32Array(nx * nz).fill(-Infinity);
  for (let k = 0; k < nz; k++) { if (k % 20 === 0) yield; for (let i = 0; i < nx; i++) {
    const y = tops[k * nx + i];
    if (y === -Infinity) continue;
    for (const [di, dk] of off) { const a = i + di, b = k + dk; if (a >= 0 && b >= 0 && a < nx && b < nz && y + CLEAR_M * M > safe[b * nx + a]) safe[b * nx + a] = y + CLEAR_M * M; }
  } }
  const read = (f: Float32Array) => (x: number, z: number) => {
    const i = Math.floor(U(x)), k = Math.floor(W(z));
    return i < 0 || k < 0 || i >= nx || k >= nz ? -Infinity : f[k * nx + i];
  };
  CACHE = { top: read(tops), safe: read(safe) };
}
