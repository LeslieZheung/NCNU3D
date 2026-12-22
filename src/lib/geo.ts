export type P2 = [number, number];

export function pointInPoly(x: number, z: number, poly: P2[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], zi = poly[i][1];
    const xj = poly[j][0], zj = poly[j][1];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

export function distToSeg(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax, dz = bz - az;
  const L = dx * dx + dz * dz;
  let t = L ? ((px - ax) * dx + (pz - az) * dz) / L : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}

/** 正負面積（x·z' − x'·z 加總的一半）；資料整理時已統一成正的 */
export function signedArea(poly: P2[]): number {
  let a = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x1, z1] = poly[i];
    const [x2, z2] = poly[(i + 1) % poly.length];
    a += x1 * z2 - x2 * z1;
  }
  return a / 2;
}

export function centroid(poly: P2[]): P2 {
  let a = 0, cx = 0, cz = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x1, z1] = poly[i];
    const [x2, z2] = poly[(i + 1) % poly.length];
    const f = x1 * z2 - x2 * z1;
    a += f; cx += (x1 + x2) * f; cz += (z1 + z2) * f;
  }
  a /= 2;
  return a ? [cx / (6 * a), cz / (6 * a)] : poly[0];
}

export function bbox(poly: P2[]) {
  let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
  for (const [x, z] of poly) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  return { minX, minZ, maxX, maxZ };
}

/**
 * 多邊形往內（d > 0）或往外（d < 0）平移 d。尖角的斜接長度限制在 2.5d，避免小凹角噴出去。
 * 多邊形方向：正面積（outward normal = (dz, −dx)）。
 */
export function offsetPoly(poly: P2[], d: number): P2[] {
  const n = poly.length;
  const out: P2[] = [];
  for (let i = 0; i < n; i++) {
    const p0 = poly[(i - 1 + n) % n], p1 = poly[i], p2 = poly[(i + 1) % n];
    const e1x = p1[0] - p0[0], e1z = p1[1] - p0[1];
    const e2x = p2[0] - p1[0], e2z = p2[1] - p1[1];
    const l1 = Math.hypot(e1x, e1z) || 1, l2 = Math.hypot(e2x, e2z) || 1;
    // 往內的法向量 = −outward = (−dz, dx)
    const n1x = -e1z / l1, n1z = e1x / l1;
    const n2x = -e2z / l2, n2z = e2x / l2;
    let mx = n1x + n2x, mz = n1z + n2z;
    const ml = Math.hypot(mx, mz);
    if (ml < 1e-6) { mx = n1x; mz = n1z; } else { mx /= ml; mz /= ml; }
    const cos = mx * n1x + mz * n1z;
    let len = cos > 1e-3 ? d / cos : d;
    const lim = Math.abs(d) * 2.5;
    if (Math.abs(len) > lim) len = Math.sign(len) * lim;
    out.push([p1[0] + mx * len, p1[1] + mz * len]);
  }
  return out;
}

/**
 * 到折線／多邊形的距離，結果跟「每一段都算一次取最小」完全一樣，但快很多（2026-12-22 載入加速）。
 * 島的形狀要查好幾萬次距離，每次都掃過一百多段是載入時最花時間的一塊。
 * 做法：平面切成 TILE 公尺的方格，第一次查到某一格時先挑出「這一格裡的點有可能最近」的線段，之後只算那幾段。
 *  - 挑選：線段到格子中心的距離 ≤ 最近那一段的距離 + 格子對角線長（三角不等式，不會漏）
 *  - 內外：邊界沒有穿過這一格時整格同一側，記下來就不用再算 pointInPoly
 */
const TILE = 40;
export function makeSegField(pts: P2[], closed: boolean) {
  const seg: number[] = [];
  for (let i = closed ? 0 : 1; i < pts.length; i++) {
    const a = pts[(i - 1 + pts.length) % pts.length], b = pts[i];
    seg.push(a[0], a[1], b[0], b[1]);
  }
  const HALF = (TILE * Math.SQRT2) / 2;
  type Tile = { s: Float64Array; side: 0 | 1 | -1 };
  const tiles = new Map<number, Tile>();
  const tileAt = (x: number, z: number): Tile => {
    const i = Math.floor(x / TILE), k = Math.floor(z / TILE);
    const key = (i + 4096) * 8192 + (k + 4096);
    let t = tiles.get(key);
    if (t) return t;
    const cx = (i + 0.5) * TILE, cz = (k + 0.5) * TILE;
    const n = seg.length / 4, d = new Float64Array(n);
    let min = Infinity;
    for (let s = 0; s < n; s++) {
      d[s] = distToSeg(cx, cz, seg[s * 4], seg[s * 4 + 1], seg[s * 4 + 2], seg[s * 4 + 3]);
      if (d[s] < min) min = d[s];
    }
    const pick: number[] = [];
    for (let s = 0; s < n; s++) if (d[s] <= min + 2 * HALF + 1e-6) pick.push(seg[s * 4], seg[s * 4 + 1], seg[s * 4 + 2], seg[s * 4 + 3]);
    t = { s: Float64Array.from(pick), side: closed && min > HALF + 1e-6 ? (pointInPoly(cx, cz, pts) ? 1 : -1) : 0 };
    tiles.set(key, t);
    return t;
  };
  /** 到最近線段的距離（不分內外） */
  const dist = (x: number, z: number) => {
    const { s } = tileAt(x, z);
    let d = Infinity;
    for (let i = 0; i < s.length; i += 4) {
      const v = distToSeg(x, z, s[i], s[i + 1], s[i + 2], s[i + 3]);
      if (v < d) d = v;
    }
    return d;
  };
  /** 有號距離（多邊形內為正） */
  const signed = (x: number, z: number) => {
    const { side } = tileAt(x, z);
    return (side || (pointInPoly(x, z, pts) ? 1 : -1)) * dist(x, z);
  };
  return { dist, signed };
}
