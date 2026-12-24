// 黏土玩具風的浮空島本體：
//  - 頂面：平滑地表（格子中心當頂點，marching squares 沿 SDF 切出圓滑外緣），島緣往下捲成大圓角
//  - 側面：抹茶綠草皮唇（下緣圓圓地往內收）→ 表土
//  - 底面：平台底（下面接島底，見 RockBase.tsx）
//  - 水面：池塘、溪流（另一個 mesh）
// 頂點只有幾萬個、一個 draw call；草地權重 aGrass（四季換色）、鋪面權重 aTile（石板紋）放在頂點屬性。

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CAP_CLAY, CAP_GREEN, CELL_M, M, RIM_M } from '../lib/config';
import { canopyAt } from '../data/treeSpots';
import { campus } from '../data/types';
import { pointInPoly } from '../lib/geo';
import { BASE_STYLE, EDGE_COLORS } from './baseStyle';
import { C, type Grid } from './grid';
import { LIB_CUT_BOX, LIB_CUTS } from './librarySunkenData';

const col = (hex: string) => new THREE.Color(hex);

/** 頂面顏色（馬卡龍粉彩） */
export const TOP_COLOR: Record<number, THREE.Color> = {
  [C.Forest]: col('#62A447'),
  [C.Green]: col('#7CB855'),
  [C.Lawn]: col('#86C25E'),
  [C.Park]: col('#80BC59'),
  [C.Residential]: col('#84BD5E'),
  [C.Main]: col('#7CB855'), // 路面另外畫成緞帶（Roads.tsx），路肩是草
  [C.Service]: col('#7CB855'),
  [C.Foot]: col('#7CB855'),
  // 鋪面、球場、停車場、建築底下：另外畫成邊緣清楚的圓角黏土板（AreaPads.tsx）、建築有勒腳；
  // 地表這裡一律是草色，不然 6 公尺一格的頂點顏色會在邊緣糊成一圈白霧
  [C.Plaza]: col('#7CB855'),
  [C.Parking]: col('#7CB855'),
  [C.Paved]: col('#7CB855'),
  [C.Court]: col('#7CB855'),
  [C.Field]: col('#7FC45B'),
  [C.Track]: col('#7CB855'),
  [C.Water]: col('#6E9450'), // 池底、岸邊：帶點土色的草（水面另外畫，見下面）
  [C.Building]: col('#7CB855'),
};
const GRASSY = new Set<number>([C.Forest, C.Green, C.Lawn, C.Park, C.Residential, C.Field, C.Main, C.Service, C.Foot, C.Plaza, C.Parking, C.Paved, C.Court, C.Track, C.Building]);
const TILED = new Set<number>();
/** 樹蔭底下的地面：落葉、低矮的蕨類，比草坪暗、偏褐（街景 r32、r60）；照正射影像的樹冠覆蓋（10 公尺一格）漸變 */
const FLOOR = col('#4A7436');
const SHADED = new Set<number>([C.Outside, C.Forest, C.Green, C.Park, C.Residential]);
const shade = new THREE.Color();
export function topColor(cv: number, x: number, z: number) {
  const base = TOP_COLOR[cv] ?? TOP_COLOR[C.Green];
  if (!SHADED.has(cv)) return base;
  let n = 0;
  for (const [dx, dz] of [[0, 0], [7, 0], [-7, 0], [0, 7], [0, -7]]) if (canopyAt(x + dx, z + dz) || !pointInPoly(x + dx, z + dz, campus.boundary as Array<[number, number]>)) n++;
  return shade.copy(base).lerp(FLOOR, (n / 5) * 0.72);
}

const WALL_GREEN = col('#7CB855');
const WALL_GREEN_LO = col('#5E9A40');
const WALL_GREEN_IN = col('#4E8836'); // 草皮唇往內收的那一圈（陰影）
// 草皮下面一圈表土，再往下是島底（RockBase）
const WALL_SOIL = col(EDGE_COLORS[BASE_STYLE][0]);
const WALL_SOIL_LO = col(EDGE_COLORS[BASE_STYLE][1]);
const UNDER = col(EDGE_COLORS[BASE_STYLE][2]);
const WATER = col('#8ED1E6');

/** 地表到平台底面的厚度（圓角＋草皮唇＋表土帶） */
export const CAP_TOTAL = RIM_M * M + CAP_GREEN + CAP_CLAY;

export interface IslandGeometry {
  land: THREE.BufferGeometry;
  water: THREE.BufferGeometry;
}

class Buf {
  pos: number[] = []; col: number[] = []; grass: number[] = []; tile: number[] = []; idx: number[] = [];
  nor: number[] | null = null;
  add(x: number, y: number, z: number, c: THREE.Color, grass = 0, tile = 0) {
    this.pos.push(x, y, z); this.col.push(c.r, c.g, c.b); this.grass.push(grass); this.tile.push(tile);
    return this.pos.length / 3 - 1;
  }
  geometry(computeNormals: boolean) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('aGrass', new THREE.Float32BufferAttribute(this.grass, 1));
    g.setAttribute('aTile', new THREE.Float32BufferAttribute(this.tile, 1));
    g.setIndex(this.idx);
    if (this.nor) g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    else if (computeNormals) g.computeVertexNormals();
    return g;
  }
}

/** 三角形照想要的法向量方向排頂點順序（正面朝外） */
function tri(b: Buf, a: number, c: number, d: number, want: [number, number, number]) {
  const p = b.pos;
  const ax = p[c * 3] - p[a * 3], ay = p[c * 3 + 1] - p[a * 3 + 1], az = p[c * 3 + 2] - p[a * 3 + 2];
  const bx = p[d * 3] - p[a * 3], by = p[d * 3 + 1] - p[a * 3 + 1], bz = p[d * 3 + 2] - p[a * 3 + 2];
  const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
  if (nx * want[0] + ny * want[1] + nz * want[2] >= 0) b.idx.push(a, c, d);
  else b.idx.push(a, d, c);
}

type P3 = [number, number, number];
/** 三角形扣掉凸多邊形，剩下的切成幾塊凸的（平面上切，高度沿著原來的面內插） */
function cutOut(piece: P3[], poly: Array<[number, number]>): P3[][] {
  let area = 0;
  for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length]; area += p[0] * q[1] - q[0] * p[1]; }
  const sg = area > 0 ? 1 : -1, out: P3[][] = [];
  let rest = piece;
  for (let i = 0; i < poly.length && rest.length > 2; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length];
    const side = (v: P3) => sg * ((q[0] - p[0]) * (v[2] - p[1]) - (q[1] - p[1]) * (v[0] - p[0]));
    const half = (keep: number) => {
      const r: P3[] = [];
      rest.forEach((v, j) => {
        const w = rest[(j + 1) % rest.length], a = side(v) * keep, b = side(w) * keep;
        if (a >= 0) r.push(v);
        if (a * b < 0) { const t = a / (a - b); r.push([v[0] + (w[0] - v[0]) * t, v[1] + (w[1] - v[1]) * t, v[2] + (w[2] - v[2]) * t]); }
      });
      return r;
    };
    const o = half(-1);
    if (o.length > 2) out.push(o);
    rest = half(1);
  }
  return out;
}

export function buildIslandGeometry(g: Grid): IslandGeometry {
  const { nx, nz, inside, cover, sdf, h, hr, hw } = g;
  const xs = (i: number) => (g.x0 + (i + 0.5) * CELL_M) * M;
  const zs = (k: number) => (g.z0 + (k + 0.5) * CELL_M) * M;
  const RIM = RIM_M * M;

  const top = new Buf(), under = new Buf(), wall = new Buf();
  const cTop = new Int32Array(nx * nz).fill(-1);
  const cUnder = new Int32Array(nx * nz).fill(-1);
  const crossTop = new Map<number, number>();
  const crossUnder = new Map<number, number>();
  // 側牆：每個交點一根「柱」（草皮唇、表土帶）＋累積法向量（平順的側面）
  const cols = new Map<number, { x: number; z: number; y: number; nx: number; nz: number; v: number[] }>();
  const segs: Array<[number, number, number, number]> = [];

  const corner = (id: number) => {
    if (cTop[id] < 0) {
      const i = id % nx, k = (id / nx) | 0;
      const cv = cover[id];
      cTop[id] = top.add(xs(i), h[id], zs(k), topColor(cv, xs(i) / M, zs(k) / M), GRASSY.has(cv) ? 1 : 0, TILED.has(cv) ? 1 : 0);
      cUnder[id] = under.add(xs(i), hr[id] - CAP_TOTAL, zs(k), UNDER);
    }
    return id;
  };
  // 邊上的交點（SDF = 0 的地方）：key = 邊的編號；a 在島內、b 在島外
  const crossing = (a: number, b: number, key: number) => {
    if (!crossTop.has(key)) {
      const t = sdf[a] / (sdf[a] - sdf[b]);
      const ia = a % nx, ka = (a / nx) | 0, ib = b % nx, kb = (b / nx) | 0;
      const x = xs(ia) + (xs(ib) - xs(ia)) * t, z = zs(ka) + (zs(kb) - zs(ka)) * t;
      const y = hr[a] - RIM;
      const cv = cover[a];
      crossTop.set(key, top.add(x, y, z, TOP_COLOR[cv] ?? TOP_COLOR[C.Green], GRASSY.has(cv) ? 1 : 0, 0));
      crossUnder.set(key, under.add(x, hr[a] - CAP_TOTAL, z, UNDER));
      cols.set(key, { x, z, y, nx: 0, nz: 0, v: [] });
    }
    return key;
  };

  // 圖書館的廣場、下沉庭院：地表挖掉（LibraryFront、LibrarySunken 自己畫），才不會兩層疊在一起破圖
  const cuts = LIB_CUTS.map((c) => c.map(([x, z]): [number, number] => [x * M, z * M]));
  const cb = LIB_CUT_BOX, cell = CELL_M * M;
  const nearCut = (i: number, k: number) => xs(i) + cell > cb.x0 * M && xs(i) < cb.x1 * M && zs(k) + cell > cb.z0 * M && zs(k) < cb.z1 * M;
  const topTri = (a: number, b: number, c: number) => {
    const P = (v: number): P3 => [top.pos[v * 3], top.pos[v * 3 + 1], top.pos[v * 3 + 2]];
    let ps: P3[][] = [[P(a), P(b), P(c)]];
    for (const q of cuts) ps = ps.flatMap((p) => cutOut(p, q));
    // 切出來的點照三角形三個角的顏色漸變（以前整塊用一個角的顏色，圖書館廣場外面一格一格深淺不同的綠色方塊；2026-12-23）
    const cc = new THREE.Color(), [A, B, D] = [P(a), P(b), P(c)], den = (B[2] - D[2]) * (A[0] - D[0]) + (D[0] - B[0]) * (A[2] - D[2]) || 1;
    const vert = (v: P3) => {
      const wa = ((B[2] - D[2]) * (v[0] - D[0]) + (D[0] - B[0]) * (v[2] - D[2])) / den, wb = ((D[2] - A[2]) * (v[0] - D[0]) + (A[0] - D[0]) * (v[2] - D[2])) / den, wc = 1 - wa - wb;
      const mix = (s: ArrayLike<number>, n: number, o: number) => s[a * n + o] * wa + s[b * n + o] * wb + s[c * n + o] * wc;
      return top.add(v[0], v[1], v[2], cc.setRGB(mix(top.col, 3, 0), mix(top.col, 3, 1), mix(top.col, 3, 2), THREE.LinearSRGBColorSpace), mix(top.grass, 1, 0), 0);
    };
    for (const p of ps) { const ids = p.map(vert); for (let n = 1; n < ids.length - 1; n++) tri(top, ids[0], ids[n], ids[n + 1], [0, 1, 0]); }
  };

  type W = { cross: boolean; id: number };
  for (let k = 0; k < nz - 1; k++) for (let i = 0; i < nx - 1; i++) {
    const c0 = k * nx + i, c1 = c0 + 1, c2 = c0 + nx + 1, c3 = c0 + nx;
    const cs = [c0, c1, c2, c3];
    const ins = [inside[c0], inside[c1], inside[c2], inside[c3]];
    if (!ins[0] && !ins[1] && !ins[2] && !ins[3]) continue;
    // 四條邊：上(c0-c1)、右(c1-c2)、下(c2-c3)、左(c3-c0)；邊的編號跟鄰格共用
    const eKey = [c0 * 2, c1 * 2 + 1, c3 * 2, c0 * 2 + 1];
    const ePair: Array<[number, number]> = [[c0, c1], [c1, c2], [c2, c3], [c3, c0]];
    const walk: W[] = [];
    for (let e = 0; e < 4; e++) {
      if (ins[e]) walk.push({ cross: false, id: corner(cs[e]) });
      const [a, b] = ePair[e];
      if (inside[a] !== inside[b]) walk.push({ cross: true, id: crossing(inside[a] ? a : b, inside[a] ? b : a, eKey[e]) });
    }
    if (walk.length < 3) continue;
    const vt = (w: W) => (w.cross ? crossTop.get(w.id)! : cTop[w.id]);
    const vu = (w: W) => (w.cross ? crossUnder.get(w.id)! : cUnder[w.id]);
    for (let n = 1; n < walk.length - 1; n++) {
      if (nearCut(i, k)) topTri(vt(walk[0]), vt(walk[n]), vt(walk[n + 1])); else tri(top, vt(walk[0]), vt(walk[n]), vt(walk[n + 1]), [0, 1, 0]);
      tri(under, vu(walk[0]), vu(walk[n]), vu(walk[n + 1]), [0, -1, 0]);
    }
    // 島緣線段：走訪順序裡相鄰的兩個交點。走訪在 x-z 平面是逆時針 → 島外在行進方向的右手邊 (dz, −dx)
    for (let n = 0; n < walk.length; n++) {
      const A = walk[n], B = walk[(n + 1) % walk.length];
      if (!A.cross || !B.cross) continue;
      const ca = cols.get(A.id)!, cb = cols.get(B.id)!;
      const dx = cb.x - ca.x, dz = cb.z - ca.z;
      const L = Math.hypot(dx, dz) || 1;
      const ox = dz / L, oz = -dx / L;
      ca.nx += ox; ca.nz += oz; cb.nx += ox; cb.nz += oz;
      segs.push([A.id, B.id, ox, oz]);
    }
  }

  // 側牆（照參考圖）：厚厚的抹茶綠草皮唇，下緣圓圓地往內收，壓在表土帶上
  //   每一根柱由上到下：草皮上緣 → 草皮 → 圓角 → 往內收（草皮唇結束）｜表土上緣 → 表土下緣
  //   [y 位移, 往外位移, 顏色, 法向量的水平量, 法向量的 y]
  const LIP = 0.32;
  const ROWS: Array<[number, number, THREE.Color, number, number]> = [
    [0, 0, WALL_GREEN, 1, 0],
    [-(CAP_GREEN - 0.3), 0, WALL_GREEN_LO, 1, 0],
    [-(CAP_GREEN - 0.06), -0.1, WALL_GREEN_LO, 0.62, -0.78],
    [-(CAP_GREEN + 0.04), -LIP, WALL_GREEN_IN, 0.15, -0.99],
    [-(CAP_GREEN + 0.04), -LIP, WALL_SOIL, 1, 0],
    [-(CAP_GREEN + CAP_CLAY), -LIP, WALL_SOIL_LO, 1, 0],
  ];
  wall.nor = [];
  const colIdx = (key: number) => {
    const c = cols.get(key)!;
    if (!c.v.length) {
      const l = Math.hypot(c.nx, c.nz) || 1;
      const ux = c.nx / l, uz = c.nz / l;
      for (const [dy, out, cc, nh, ny] of ROWS) {
        c.v.push(wall.add(c.x + ux * out, c.y + dy, c.z + uz * out, cc));
        wall.nor!.push(ux * nh, ny, uz * nh);
      }
    }
    return c.v;
  };
  for (const [a, b, ox, oz] of segs) {
    const va = colIdx(a), vb = colIdx(b);
    const want: [number, number, number] = [ox, 0, oz];
    for (let r = 0; r < ROWS.length - 1; r++) {
      if (r === 3) continue; // 草皮唇與表土之間是硬邊（同位置、不同顏色）
      const wr: [number, number, number] = r === 2 ? [ox * 0.3, -1, oz * 0.3] : want;
      tri(wall, va[r], vb[r], vb[r + 1], wr); tri(wall, va[r], vb[r + 1], va[r + 1], wr);
    }
  }

  const land = mergeGeometries([top.geometry(true), wall.geometry(false), under.geometry(true)], false)!;
  land.computeBoundingSphere();
  land.computeBoundingBox();

  // ---- 水面：水的格子用同一套 marching squares，交點取在兩格中間 ----
  const water = new Buf();
  const wIdx = new Int32Array(nx * nz).fill(-1);
  const wCross = new Map<number, number>();
  // 水面往外多鋪一格：岸比水高的地方，水面伸進地底下，露出來的就是地形跟水面自然相交的圓滑岸線（不是一格一格的折線）
  const wet = new Uint8Array(nx * nz), lvl = new Float32Array(nx * nz), around = [-1, 1, -nx, nx, -nx - 1, -nx + 1, nx - 1, nx + 1];
  for (let id = 0; id < nx * nz; id++) if (inside[id] && cover[id] === C.Water) { wet[id] = 1; lvl[id] = hw[id]; }
  for (let id = nx + 1; id < nx * nz - nx - 1; id++) {
    if (wet[id] || !inside[id]) continue;
    let n = 0, y = 0;
    for (const o of around) if (cover[id + o] === C.Water && inside[id + o]) { n++; y += hw[id + o]; }
    if (n && h[id] > y / n + 0.015) { wet[id] = 2; lvl[id] = y / n; }
  }
  const isW = (id: number) => wet[id] > 0;
  /** 水深（0＝岸邊、1＝1.6 公尺以上），岸邊的水線、深淺都看它 */
  const deep = (id: number) => Math.max(-1, Math.min(1, (lvl[id] - h[id]) / (1.6 * M)));
  const wCorner = (id: number) => {
    if (wIdx[id] < 0) wIdx[id] = water.add(xs(id % nx), lvl[id], zs((id / nx) | 0), WATER, deep(id));
    return wIdx[id];
  };
  const wCrossV = (a: number, b: number, key: number) => {
    let v = wCross.get(key);
    if (v === undefined) {
      const x = (xs(a % nx) + xs(b % nx)) / 2, z = (zs((a / nx) | 0) + zs((b / nx) | 0)) / 2;
      v = water.add(x, lvl[a], z, WATER, Math.min(0, deep(a)));
      wCross.set(key, v);
    }
    return v;
  };
  for (let k = 0; k < nz - 1; k++) for (let i = 0; i < nx - 1; i++) {
    const c0 = k * nx + i, c1 = c0 + 1, c2 = c0 + nx + 1, c3 = c0 + nx;
    const cs = [c0, c1, c2, c3];
    const ins = cs.map(isW);
    if (!ins.some(Boolean)) continue;
    const eKey = [c0 * 2, c1 * 2 + 1, c3 * 2, c0 * 2 + 1];
    const ePair: Array<[number, number]> = [[c0, c1], [c1, c2], [c2, c3], [c3, c0]];
    const poly: number[] = [];
    for (let e = 0; e < 4; e++) {
      if (ins[e]) poly.push(wCorner(cs[e]));
      const [a, b] = ePair[e];
      if (isW(a) !== isW(b)) poly.push(wCrossV(isW(a) ? a : b, isW(a) ? b : a, eKey[e]));
    }
    for (let n = 1; n < poly.length - 1; n++) tri(water, poly[0], poly[n], poly[n + 1], [0, 1, 0]);
  }
  const waterGeo = water.geometry(true);
  waterGeo.computeBoundingSphere();
  return { land, water: waterGeo };
}
