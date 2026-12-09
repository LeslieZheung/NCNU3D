// 暨大建築群（Q 版微縮黏土玩具風）：真實外框（OSM）→ 圓角 → 往上長。
//  - 牆：珊瑚紅（#D97A6C）＋奶油白（#FAF3E8）的勒腳、樓層線、圓鼓鼓的簷口；轉角全部是圓角，法向量平滑
//  - 屋頂：一階一階往內縮的紅色屋頂板，每一階邊緣排一圈短圓柱＝波浪狀的紅瓦（照參考圖）
//  - 窗戶：放大 1.5 倍，厚厚的奶油白圓角窗框＋玻璃（夜晚暖黃自發光）；門：奶油白拱形門框＋藍門
//  - 高度：Q 版壓到 65%（樓層數 × 0.65）；圖書館、行政大樓橫向加寬
//  - 研究生宿舍（桃苑、嵐莊）：白色外牆＋淺灰藍樓層帶、藍瓦、每扇窗一個小陽台、夜晚亮燈的窗戶比較多
//  - 三棟照實景另外做（使用者 2026-12-07 指正，對照 Google 圖片）：
//      圖書資訊大樓＝米白石材＋一根根直向白色壁柱、平屋頂；正門（照 Google 街景重做）是平頂大門廊＋倒金字塔天花＋四根圓柱，
//        兩側低柱廊（小三角山牆、暗紅牆板）、兩座高塔、寬階梯
//      管理學院＝兩座灰石方形門塔夾平面玻璃帷幕的正門、屋頂整片太陽能板、門前粉紅地磚廣場
//      體育健康中心＝主館一片往兩端彎下的淺灰金屬弧形屋頂（白色弧形簷、太陽能板帶）；學生活動中心＝上層白、一樓紅磚、平屋頂
//      行政大樓＝兩翼粉橘磚牆＋白色樓層線＋灰藍瓦；正面（朝東）中央是突出的白色塔樓：紅柱門廊、腰簷、重簷屋頂＋頂上小亭、大階梯
// 同一種顏色的面合併成一個幾何（一個 draw call）；窗、門、瓦片、陽台用 InstancedMesh。
// 每個頂點／實例都帶建築編號（aBld），點擊 Q 彈時著色器只動那一棟。

import * as THREE from 'three';
import { campus, type Building } from '../data/types';
import { BUILDING_EXAG, FLOOR_M, M, Q_HEIGHT, Q_WIDEN } from '../lib/config';
import { centroid, offsetPoly, pointInPoly, signedArea, type P2 } from '../lib/geo';
import { hash2 } from '../lib/rng';
import { getGrid, groundY } from './grid';
import { HUM_WINGS } from './campusExtras';

export type MatKey =
  | 'wall:coral' | 'wall:cream' | 'wall:salmon' | 'wall:utility' | 'wall:wood' | 'wall:temple' | 'wall:white'
  | 'wall:stone' | 'wall:maroon' | 'trim' | 'band:coral' | 'band:grey' | 'roof:red' | 'roof:blue' | 'roof:slate' | 'roof:flat'
  | 'pillar:red' | 'steel:blue' | 'hedge' | 'pv' | 'wall:granite' | 'glass' | 'roof:metal' | 'plaza:pink' | 'shadow' | 'brick:paving' | 'flag:red' | 'flag:blue' | 'flag:white' | 'pole' | 'wall:beige' | 'paint:teal' | 'paint:gold' | 'wall:marble' | 'plaza:beige' | 'wall:rose' | 'wall:greystone' | 'wall:tan';

export const MAT_COLOR: Record<MatKey, string> = {
  'wall:coral': '#D97A6C', // 珊瑚紅（暨大的紅磚建築：各學院、科技館）
  'wall:cream': '#FAF3E8', // 奶油白（學人宿舍、小屋）
  'wall:salmon': '#E99C88', // 鮭粉（男生宿舍、行政大樓兩翼的粉橘磚）
  'wall:utility': '#D6D2C9',
  'wall:wood': '#B98055',
  'wall:temple': '#C9493A',
  'wall:white': '#FCF8F1', // 白：行政大樓中央塔樓、研究生宿舍外牆、圖資大樓的壁柱與雨庇
  'wall:stone': '#ECE8E0', // 圖資大樓的米白石材
  'wall:tan': '#D2B48F', // 研究生宿舍的米黃牆
  'wall:rose': '#B87571', // 圖資大樓後側（靠機車道）一樓的灰粉紅牆面、樓梯塔下段
  'wall:greystone': '#C9C6C1', // 圖資大樓後側的灰色牆面
  'wall:maroon': '#8F4E48', // 圖資大樓一樓柱廊後面的暗紅色牆板
  trim: '#FAF3E8', // 奶油白線條
  'band:coral': '#D97A6C',
  'band:grey': '#CBD3DE', // 白牆建築的樓層線（淺灰藍，白牆上才看得出來）
  'roof:red': '#C95A4B',
  'roof:blue': '#5B80C2', // 藍瓦（研究生宿舍）
  'roof:slate': '#5F6F8E', // 行政大樓的灰藍瓦
  'roof:flat': '#EDE5D7',
  'pillar:red': '#B9483E', // 行政大樓門廊的紅柱
  'steel:blue': '#3C7DD0', // 教育學院 921 地震後包住柱子的藍色鋼板
  hedge: '#6FAE5C', // 綠籬
  pv: '#3F5E92',
  'wall:granite': '#A8A6A1', // 管理學院正門的灰色石材門框
  glass: '#5E8EA6', // 管理學院正門的半弧形玻璃帷幕
  'roof:metal': '#C9CED4', // 體育健康中心的淺灰金屬弧形屋頂
  'plaza:pink': '#F2EFE9', // 管理學院門前的地磚廣場：跟人行道一樣的奶白石板（2026-12-08 使用者）
  'flag:red': '#D7141F', // 中華民國國旗：紅地
  'flag:blue': '#1C2E8C', // 青天
  'flag:white': '#FFFFFF', // 白日
  pole: '#D9DCE0', // 旗桿
  'wall:marble': '#DCD8CE', // 管理學院正門的米白大理石
  'plaza:beige': '#E6DAC2', // 管理學院門前的米色瓷磚廣場
  'wall:beige': '#E6DCCA', // 行政大樓中央塔樓的米色石材
  'paint:teal': '#2E8C86', // 門廊額枋的青綠彩繪
  'paint:gold': '#D4A93C', // 金色雀替
  'brick:paving': '#B66F5C', // 行政大樓門前的紅磚階梯與地坪
  shadow: '#4B505A', // 深陽台、凹進去的開口（暗暗的室內）
};

const WALL: Record<Building['style'], MatKey> = {
  brick: 'wall:coral', stone: 'wall:coral', gym: 'wall:coral', salmon: 'wall:salmon', band: 'wall:cream',
  cream: 'wall:cream', utility: 'wall:utility', wood: 'wall:wood', temple: 'wall:temple',
};
/** 用半平面 d(q) ≥ 0 切多邊形 */
function clipPoly(src: P2[], d: (q: P2) => number): P2[] {
  const out: P2[] = [];
  for (let i = 0; i < src.length; i++) {
    const P0 = src[i], P1 = src[(i + 1) % src.length];
    const d0 = d(P0), d1 = d(P1);
    if (d0 >= 0) out.push(P0);
    if ((d0 >= 0) !== (d1 >= 0)) { const t = d0 / (d0 - d1); out.push([P0[0] + (P1[0] - P0[0]) * t, P0[1] + (P1[1] - P0[1]) * t]); }
  }
  return out;
}
const NO_WINDOWS = new Set<Building['style']>(['temple', 'utility']);

export const FLOOR_H = FLOOR_M * M * BUILDING_EXAG;

/** 窗戶（場景單位）：比原本大 1.5 倍；一個開間 6.2 公尺 */
export const WIN_W = 0.33, WIN_H = 0.4, BAY = 0.62;
export const DOOR_W = 0.44, DOOR_H = 0.62;

export interface Inst { data: Float32Array; count: number }
export interface BuildingBuild {
  geoms: Map<MatKey, THREE.BufferGeometry>;
  /** 實例資料的大樓編號 → 大樓名稱 */
  names: string[];
  /** 窗：x, y, z, rotY, lit, bld（每 6 個一組） */
  windows: Inst;
  /** 門、陽台：x, y, z, rotY, bld（每 5 個一組） */
  doors: Inst;
  balconies: Inst;
  /** 瓦片：x, y, z, yaw, tilt, len, shade, bld, blue（每 9 個一組） */
  tiles: Inst;
  /** 建築名稱 → 屋頂最高點（標籤、鏡頭用） */
  topOf: Map<string, number>;
  /** 每一棟的中心底部（Q 彈用）：x, y, z, 高 */
  centers: Float32Array;
  fountains: Array<{ x: number; y: number; z: number }>;
}

// ---------- 幾何累積（平滑法向量、每個頂點帶建築編號） ----------
export class Acc {
  pos: number[] = []; nor: number[] = []; bld: number[] = []; idx: number[] = [];
  b = 0;
  v(x: number, y: number, z: number, nx: number, ny: number, nz: number) {
    this.pos.push(x, y, z); this.nor.push(nx, ny, nz); this.bld.push(this.b);
    return this.pos.length / 3 - 1;
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('aBld', new THREE.Float32BufferAttribute(this.bld, 1));
    g.setIndex(this.pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    g.computeBoundingSphere();
    return g;
  }
}

/** 正面積多邊形每個頂點的外法向（相鄰兩邊平均＝圓角處平滑） */
function vertexNormals(poly: P2[]): P2[] {
  const n = poly.length;
  return poly.map((p, i) => {
    const a = poly[(i - 1 + n) % n], b = poly[(i + 1) % n];
    const e1x = p[0] - a[0], e1z = p[1] - a[1], e2x = b[0] - p[0], e2z = b[1] - p[1];
    const l1 = Math.hypot(e1x, e1z) || 1, l2 = Math.hypot(e2x, e2z) || 1;
    let x = e1z / l1 + e2z / l2, z = -e1x / l1 - e2x / l2;
    const l = Math.hypot(x, z) || 1;
    x /= l; z /= l;
    return [x, z];
  });
}

/**
 * 沿著外框拉出一段「剖面」：rows = [往外位移, 高度, 法向量水平量, 法向量 y]。
 * 每一圈共用頂點＝轉角與上下都是平滑的（軟陶的圓潤感）。
 */
export function sweep(acc: Acc, poly: P2[], rows: Array<[number, number, number, number]>) {
  const vn = vertexNormals(poly);
  const n = poly.length;
  const ring: number[][] = rows.map(([off, y, nh, ny]) => {
    const l = Math.hypot(nh, ny) || 1;
    return poly.map((p, i) => acc.v(p[0] + vn[i][0] * off, y, p[1] + vn[i][1] * off, (vn[i][0] * nh) / l, ny / l, (vn[i][1] * nh) / l));
  });
  for (let r = 0; r < rows.length - 1; r++) {
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const a = ring[r][i], b = ring[r][j], c = ring[r + 1][j], d = ring[r + 1][i];
      // 正面積（x-z）多邊形、往上：(a, d, b) 朝外
      acc.idx.push(a, d, b, b, d, c);
    }
  }
}

export function capPoly(acc: Acc, poly: P2[], y: number, up = true) {
  const tris = THREE.ShapeUtils.triangulateShape(poly.map(([x, z]) => new THREE.Vector2(x, z)), []);
  const base = acc.pos.length / 3;
  for (const [x, z] of poly) acc.v(x, y, z, 0, up ? 1 : -1, 0);
  for (const [a, b, c] of tris) {
    // 照實際頂點算面朝上或朝下，不靠三角化的繞向
    const ux = poly[b][0] - poly[a][0], uz = poly[b][1] - poly[a][1];
    const vx = poly[c][0] - poly[a][0], vz = poly[c][1] - poly[a][1];
    const faceUp = uz * vx - ux * vz > 0;
    if (faceUp === up) acc.idx.push(base + a, base + b, base + c);
    else acc.idx.push(base + a, base + c, base + b);
  }
}

/** 去掉太短的邊、幾乎共線的點（OSM 的弧形外框點很多） */
export function simplify(poly: P2[], minLen: number): P2[] {
  let p = poly.slice();
  for (let pass = 0; pass < 3; pass++) {
    const out: P2[] = [];
    for (let i = 0; i < p.length; i++) {
      const a = out.length ? out[out.length - 1] : p[p.length - 1], b = p[i], c = p[(i + 1) % p.length];
      const abx = b[0] - a[0], abz = b[1] - a[1], bcx = c[0] - b[0], bcz = c[1] - b[1];
      const lab = Math.hypot(abx, abz), lbc = Math.hypot(bcx, bcz);
      if (lab < minLen && out.length) continue;
      const cross = (abx * bcz - abz * bcx) / ((lab || 1) * (lbc || 1));
      if (Math.abs(cross) < 0.02 && abx * bcx + abz * bcz > 0) continue;
      out.push(b);
    }
    if (out.length < 3) break;
    p = out;
  }
  return p;
}

/** 圓角：每個轉角換成一段圓弧（半徑會自動縮小，不會超過邊長） */
export function fillet(poly: P2[], r: number, seg = 4): P2[] {
  const n = poly.length;
  const out: P2[] = [];
  for (let i = 0; i < n; i++) {
    const p = poly[i], a = poly[(i - 1 + n) % n], b = poly[(i + 1) % n];
    let ax = a[0] - p[0], az = a[1] - p[1], bx = b[0] - p[0], bz = b[1] - p[1];
    const la = Math.hypot(ax, az), lb = Math.hypot(bx, bz);
    if (la < 1e-6 || lb < 1e-6) continue;
    ax /= la; az /= la; bx /= lb; bz /= lb;
    const ang = Math.acos(Math.max(-1, Math.min(1, ax * bx + az * bz)));
    if (ang > Math.PI * 0.94) { out.push(p); continue; }
    let t = r / Math.tan(ang / 2);
    t = Math.min(t, 0.42 * la, 0.42 * lb);
    const rr = t * Math.tan(ang / 2);
    const mx = ax + bx, mz = az + bz, ml = Math.hypot(mx, mz) || 1;
    const d = rr / Math.sin(ang / 2);
    const cx = p[0] + (mx / ml) * d, cz = p[1] + (mz / ml) * d;
    const t1: P2 = [p[0] + ax * t, p[1] + az * t], t2: P2 = [p[0] + bx * t, p[1] + bz * t];
    let a0 = Math.atan2(t1[1] - cz, t1[0] - cx), a1 = Math.atan2(t2[1] - cz, t2[0] - cx);
    let da = a1 - a0;
    while (da > Math.PI) da -= 2 * Math.PI;
    while (da < -Math.PI) da += 2 * Math.PI;
    for (let s = 0; s <= seg; s++) {
      const aa = a0 + (da * s) / seg;
      out.push([cx + Math.cos(aa) * rr, cz + Math.sin(aa) * rr]);
    }
    void a1;
  }
  return out;
}

function perimeter(poly: P2[]) {
  let p = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    p += Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  return p;
}
function validInset(outer: P2[], inner: P2[], minRatio: number) {
  const ao = signedArea(outer), ai = signedArea(inner);
  if (ai <= ao * minRatio) return false;
  return inner.every(([x, z]) => pointInPoly(x, z, outer));
}


// ---------- 特殊建築用的小零件 ----------
export type V3 = [number, number, number];
const _d = new THREE.Vector3(), _t1 = new THREE.Vector3(), _t2 = new THREE.Vector3(), _n = new THREE.Vector3();

/** 任意方向的圓管（柱子、樹枝狀斜撐、桁架）：兩端半徑 r、r2，側面平滑法向、兩端封口 */
export function tube(acc: Acc, a: V3, b: V3, r: number, r2 = r, seg = 10) {
  _d.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
  _t1.set(0, 1, 0);
  if (Math.abs(_d.y) > 0.9) _t1.set(1, 0, 0);
  _t1.cross(_d).normalize();
  _t2.crossVectors(_d, _t1);
  const ring = (c: V3, rr: number, cap: number) => {
    const out: number[] = [];
    for (let i = 0; i < seg; i++) {
      const th = (i / seg) * Math.PI * 2;
      _n.copy(_t1).multiplyScalar(Math.cos(th)).addScaledVector(_t2, Math.sin(th));
      const nn = cap === 0 ? _n : _d.clone().multiplyScalar(cap);
      out.push(acc.v(c[0] + _n.x * rr, c[1] + _n.y * rr, c[2] + _n.z * rr, nn.x, nn.y, nn.z));
    }
    return out;
  };
  const ia = ring(a, r, 0), ib = ring(b, r2, 0);
  for (let i = 0; i < seg; i++) {
    const j = (i + 1) % seg;
    acc.idx.push(ia[i], ia[j], ib[i], ia[j], ib[j], ib[i]);
  }
  // 封口（另一組頂點，法向沿軸）
  const ca = ring(a, r, -1), cb = ring(b, r2, 1);
  const ma = acc.v(a[0], a[1], a[2], -_d.x, -_d.y, -_d.z), mb = acc.v(b[0], b[1], b[2], _d.x, _d.y, _d.z);
  for (let i = 0; i < seg; i++) {
    const j = (i + 1) % seg;
    acc.idx.push(cb[i], cb[j], mb, ca[j], ca[i], ma);
  }
}

/** 平面四邊形（給定法向 n；照實際頂點決定繞向，保證朝 n 那一面是正面） */
export function quad(acc: Acc, p: V3[], n: V3) {
  const i = p.map((q) => acc.v(q[0], q[1], q[2], n[0], n[1], n[2]));
  const ux = p[1][0] - p[0][0], uy = p[1][1] - p[0][1], uz = p[1][2] - p[0][2];
  const vx = p[2][0] - p[0][0], vy = p[2][1] - p[0][1], vz = p[2][2] - p[0][2];
  const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
  if (cx * n[0] + cy * n[1] + cz * n[2] >= 0) acc.idx.push(i[0], i[1], i[2], i[0], i[2], i[3]);
  else acc.idx.push(i[0], i[2], i[1], i[0], i[3], i[2]);
}

/** 三角形：給 n 就朝 n；沒給就照頂點算，down＝朝下（倒金字塔的面）、否則朝上 */
function tri(acc: Acc, p: V3[], down: boolean, n?: V3) {
  const ux = p[1][0] - p[0][0], uy = p[1][1] - p[0][1], uz = p[1][2] - p[0][2];
  const vx = p[2][0] - p[0][0], vy = p[2][1] - p[0][1], vz = p[2][2] - p[0][2];
  let cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
  const l = Math.hypot(cx, cy, cz) || 1;
  cx /= l; cy /= l; cz /= l;
  let nn: V3 = n ?? [cx, cy, cz];
  if (!n && (down ? cy > 0 : cy < 0)) nn = [-cx, -cy, -cz];
  const i = p.map((q) => acc.v(q[0], q[1], q[2], nn[0], nn[1], nn[2]));
  if (cx * nn[0] + cy * nn[1] + cz * nn[2] >= 0) acc.idx.push(i[0], i[1], i[2]);
  else acc.idx.push(i[0], i[2], i[1]);
}

/** 有厚度的板（屋頂板）：上表面四角 c（依序繞一圈），往下長 th */
export function plate(acc: Acc, c: V3[], th: number) {
  const ux = c[1][0] - c[0][0], uy = c[1][1] - c[0][1], uz = c[1][2] - c[0][2];
  const vx = c[3][0] - c[0][0], vy = c[3][1] - c[0][1], vz = c[3][2] - c[0][2];
  let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  const l = Math.hypot(nx, ny, nz) || 1;
  nx /= l; ny /= l; nz /= l;
  if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
  const lo = c.map((q) => [q[0] - nx * th, q[1] - ny * th, q[2] - nz * th] as V3);
  quad(acc, c, [nx, ny, nz]);
  quad(acc, lo, [-nx, -ny, -nz]);
  const mx = (c[0][0] + c[2][0]) / 2, mz = (c[0][2] + c[2][2]) / 2;
  for (let k = 0; k < 4; k++) {
    const k2 = (k + 1) % 4;
    const ex = c[k2][0] - c[k][0], ez = c[k2][2] - c[k][2];
    let sx = ez, sz = -ex;
    const sl = Math.hypot(sx, sz) || 1;
    sx /= sl; sz /= sl;
    if ((c[k][0] - mx) * sx + (c[k][2] - mz) * sz < 0) { sx = -sx; sz = -sz; }
    quad(acc, [c[k], c[k2], lo[k2], lo[k]], [sx, 0, sz]);
  }
}

/** 以 (cx, cz) 為中心、沿 u（切線）半寬 hu、沿 n（外法向）半深 hn 的矩形；回傳正面積外框 */
export function rectAt(cx: number, cz: number, u: P2, n: P2, hu: number, hn: number): P2[] {
  const out: P2[] = [
    [cx - u[0] * hu - n[0] * hn, cz - u[1] * hu - n[1] * hn],
    [cx + u[0] * hu - n[0] * hn, cz + u[1] * hu - n[1] * hn],
    [cx + u[0] * hu + n[0] * hn, cz + u[1] * hu + n[1] * hn],
    [cx - u[0] * hu + n[0] * hn, cz - u[1] * hu + n[1] * hn],
  ];
  if (signedArea(out) < 0) out.reverse();
  return out;
}

/** 外框上離 (px, pz) 最近的那一邊：投影點、切線 u、外法向 n */
/** 圖書館門口上層平台（場景座標）：10/07 校慶慶祝的小人圍在這裡（Anniversary.tsx）；getBuildings() 跑過才有值 */
export const LIB_PLAZA = { x: 0, z: 0, y: 0, u: [1, 0] as P2, n: [0, 1] as P2, ha: 0, hb: 0 };

function frontEdge(poly: P2[], px: number, pz: number) {
  let best = { x: px, z: pz, u: [1, 0] as P2, n: [0, 1] as P2, d: Infinity };
  for (let i = 0; i < poly.length; i++) {
    const [ax, az] = poly[i], [bx, bz] = poly[(i + 1) % poly.length];
    const ex = bx - ax, ez = bz - az, L = Math.hypot(ex, ez);
    if (L < 0.3) continue;
    const t = Math.max(0, Math.min(1, ((px - ax) * ex + (pz - az) * ez) / (L * L)));
    const x = ax + ex * t, z = az + ez * t, d = Math.hypot(px - x, pz - z);
    if (d < best.d) best = { x, z, u: [ex / L, ez / L], n: [ez / L, -ex / L], d };
  }
  return best;
}

/** 一根有圓角的方柱／方塊（壁柱、階梯、平台）：外框往上拉＋頂蓋 */
export function block(acc: Acc, poly: P2[], y0: number, y1: number, round = 0.03) {
  const p = round > 0 ? fillet(poly, round, 2) : poly;
  sweep(acc, p, [[0, y0, 1, 0], [0, y1, 1, 0]]);
  capPoly(acc, p, y1);
}

/** 管理學院正門橫樑上的字牌位置（getBuildings 算好後由 MgmtSign 元件畫字） */
export let MGMT_SIGN: { pos: V3; yaw: number; w: number; h: number } | null = null;

let CACHE: BuildingBuild | null = null;
/** 建築只算一次（標籤、鏡頭導覽也要屋頂高度） */
/**
 * 夜裡會亮燈（也有路燈）的大樓。2026-12-08 使用者：「夜晚大樓只有宿舍跟學生活動中心、體育場、體育館、學生餐廳、圖書館有亮燈跟路燈」。
 * 體育場（田徑場）不是建築，路燈另外沿著跑道外圍放（StreetLamps.tsx）。
 */
/**
 * 照實際樓層蓋（不乘 Q_HEIGHT）的大樓（2026-12-08 使用者）：教育學院、管理學院、人文學院、圖書館五樓，
 * 科技一～四館、行政大樓四樓；學生宿舍（男、女）四樓，研究生宿舍五樓
 */
const REAL_FLOORS: Record<string, number> = {
  學人會館: 4, // 2026-12-09 使用者附照片：四層樓
  教育學院: 5, 管理學院: 4, 人文學院: 5, 圖書資訊大樓: 5,
  行政大樓: 4, 科技一館: 4, 科技二館: 4, 科技三館: 4, 科技四館: 4,
  男生宿舍: 4, 女生宿舍: 4, 男研究生宿舍: 6, 女研究生宿舍: 6, // 研究生宿舍：街景數起來六層（2026-12-09）
  學生活動中心: 2, // 2026-12-09 使用者「3樓中間是簍空」：中間只有兩層，平台在三樓樓板；兩翼另外往上蓋三、四樓
  學生餐廳: 2, // 2026-12-08 使用者：學生餐廳這棟是兩層樓
  教職員公寓: 5, // 學人會館後方北邊兩棟五層公寓（2026-12-09 衛星圖＋街景）；雙併小屋照校長宿舍的比例（模板高度誇張，兩層會變高塔）
};
export const NIGHT_LIT = new Set(['男生宿舍', '女生宿舍', '男研究生宿舍', '女研究生宿舍', '學生活動中心', '體育健康中心', '學生餐廳', '圖書資訊大樓']);

export function getBuildings(): BuildingBuild {
  if (!CACHE) CACHE = buildBuildings();
  return CACHE;
}

function buildBuildings(): BuildingBuild {
  const g = getGrid();
  const accs = new Map<MatKey, Acc>();
  let curB = 0;
  const A = (k: MatKey) => {
    let a = accs.get(k);
    if (!a) { a = new Acc(); accs.set(k, a); }
    a.b = curB;
    return a;
  };
  const win: number[] = [], doors: number[] = [], balc: number[] = [], tiles: number[] = [];
  const topOf = new Map<string, number>();
  const centers: number[] = [];

  /** 一階一階的瓦片屋頂：每階一塊圓角屋頂板＋邊緣一圈短圓柱（波浪紅瓦） */
  /** tone：0 紅瓦、1 藍瓦、2 灰藍瓦 */
  const tiledRoof = (poly: P2[], y: number, tiers: number, th: number, tone: number, bi: number) => {
    const inr = signedArea(poly) / Math.max(1e-6, perimeter(poly));
    const step = Math.min(0.34, (0.85 * inr) / (tiers + 0.3));
    const tileR = 0.075;
    let yy = y, top = y;
    for (let t = 0; t < tiers; t++) {
      const inner = t === 0 ? offsetPoly(poly, -0.16) : offsetPoly(poly, step * t - 0.16);
      if (t > 0 && !validInset(offsetPoly(poly, -0.16), inner, 0.08)) break;
      const slab = fillet(inner, 0.12, 3);
      const roofKey: MatKey = tone === 2 ? 'roof:slate' : tone === 1 ? 'roof:blue' : 'roof:red';
      sweep(A(roofKey), slab, [[0, yy, 0, -1], [0, yy + th * 0.5, 1, 0], [-0.02, yy + th, 0.4, 1]]);
      capPoly(A(roofKey), offsetPoly(slab, 0.02), yy + th);
      // 瓦片：沿邊每 2r 一根，朝外、往下傾
      const L = slab.length;
      let carry = 0;
      for (let i = 0; i < L; i++) {
        const [ax, az] = slab[i], [bx, bz] = slab[(i + 1) % L];
        const ex = bx - ax, ez = bz - az, el = Math.hypot(ex, ez);
        if (el < 1e-5) continue;
        const ox = ez / el, oz = -ex / el; // 外法向
        const yaw = Math.atan2(ox, oz);
        let d = carry;
        for (; d < el; d += tileR * 1.9) {
          const x = ax + (ex * d) / el, z = az + (ez * d) / el;
          const shade = 0.88 + 0.16 * hash2(Math.round(x * 50), Math.round(z * 50), 3);
          tiles.push(x + ox * 0.02, yy + th * 0.62, z + oz * 0.02, yaw, 0.42, Math.min(0.32, step + 0.08), shade * (1 - t * 0.03), bi, tone);
        }
        carry = d - el;
      }
      yy += th;
      top = yy;
    }
    return top;
  };

  // 人文學院拆成四翼、中間留中庭（campusExtras.ts）；地基高度照整棟外框算
  const BLIST: Array<Building & { full?: P2[]; floorsDelta?: number }> = campus.buildings.flatMap((b) => {
    if (b.name === '人文學院') return HUM_WINGS.map((w) => ({ ...b, poly: w, full: b.poly }));
    // 男研究生宿舍：正面（北面）東端那一段少一層樓（2026-12-09 使用者附街景）→ 拆成兩塊
    if (b.name === '男研究生宿舍') {
      const CUT = -436;
      return [
        { ...b, poly: clipPoly(b.poly, (q) => CUT - q[0]), full: b.poly },
        { ...b, poly: clipPoly(b.poly, (q) => q[0] - CUT), full: b.poly, floorsDelta: -1 },
      ];
    }
    // 女研究生宿舍比照辦理（2026-12-09 使用者）：正面（西面）南端那一段少一層樓
    if (b.name === '女研究生宿舍') {
      const CUT = 482;
      return [
        { ...b, poly: clipPoly(b.poly, (q) => CUT - q[1]), full: b.poly },
        { ...b, poly: clipPoly(b.poly, (q) => q[1] - CUT), full: b.poly, floorsDelta: -1 },
      ];
    }
    return [b];
  });
  BLIST.forEach((b, bi) => {
    curB = bi;
    // 原點．暨大行旅：一層樓的ㄈ字形長屋，CampusInn.tsx 照相片另外畫（這裡只留在清單裡給網格整地、不長樹）
    if (b.name === '暨大行旅') { centers.push(0, 0, 0, 0); return; }
    // 學生餐廳的半弧形一層樓（OSM 標成米娅私廚）由 CampusDetails 照照片另外畫
    if (b.name === '米娅私廚') { centers.push(0, 0, 0, 0); return; }
    let poly: P2[] = b.poly.map(([x, z]) => [x * M, z * M]);
    if (poly.length < 3) { centers.push(0, 0, 0, 0); return; }
    if (signedArea(poly) < 0) poly.reverse();
    const name = b.name ?? '';
    const isLib = name === '圖書資訊大樓';
    const isAdmin = name === '行政大樓';
    const isGrad = name === '男研究生宿舍' || name === '女研究生宿舍';
    const isEdu = name === '教育學院';
    const isMgmt = name === '管理學院';
    const isGym = name === '體育健康中心';
    const isSAC = name === '學生活動中心';
    // 空拍（2026-12-08 使用者附 YouTube 空拍截圖）：科技一～四館是灰色金屬屋頂鋪滿太陽能板、翼端有方形樓梯塔；
    // 教育學院、綜合教學大樓是白牆＋紅磚、平屋頂上一道道階梯狀的白色馬頭牆，屋頂也有太陽能板
    const isTech = /^科技[一二三四]館$/.test(name);
    const isEduGroup = isEdu || name === '綜合教學大樓';
    const isCafe = name === '學生餐廳';
    const isUgDorm = name === '男生宿舍' || name === '女生宿舍'; // 照片：白牆＋每層一道紅磚帶、一樓紅磚、紅磚山牆小塔（圓窗）、灰綠瓦 // 照片：頂樓也是架空鐵皮棚（細鋼柱撐著）
    const widen = Q_WIDEN[name] ?? 1;
    const [wcx, wcz] = centroid(poly);
    /** OSM 公尺座標 → 這棟（加寬後）的場景座標 */
    const tf = (x: number, z: number): [number, number] => [wcx + (x * M - wcx) * widen, wcz + (z * M - wcz) * widen];
    if (widen !== 1) poly = poly.map(([x, z]) => [wcx + (x - wcx) * widen, wcz + (z - wcz) * widen]);
    poly = simplify(poly, 0.12);
    if (poly.length < 3) { centers.push(0, 0, 0, 0); return; }
    const small = signedArea(poly) < 6;
    const rawPoly = poly; // 倒圓角之前（找凸角用：倒圓角會把角切成很多小段）
    poly = fillet(poly, small ? 0.16 : 0.32, small ? 3 : 4);
    // 教育學院北端那個圓頭其實是一棟獨立的兩層樓紅磚圓筒（空拍），主體只蓋到圓筒前面
    const DRUM = { c: tf(13.7, -128.5), r: 10.4 * M * widen };
    if (isEdu) poly = clipPoly(poly, (q) => q[1] - tf(0, -118.8)[1]);

    const ys = (b.full ?? b.poly).map(([x, z]) => groundY(g, x, z) ?? 0);
    let baseY = ys.reduce((s, y) => s + y, 0) / ys.length;
    // 圖資大樓坐在高台上（街景：大學路往上一大片寬階梯才到門廊）。地形資料太粗，門前地面反而比樓高，
    // 所以把整棟抬到「門前到馬路之間最高的地面」再高 0.3（勒腳一路補到地面，看起來就是一座基座）
    if (isLib) {
      const [lx, lz] = tf(-313.5, -96.5);
      const f0 = frontEdge(poly, lx, lz);
      let m = -Infinity;
      for (let a = -3; a <= 3; a += 0.5) for (let b2 = 0; b2 <= 3; b2 += 0.5) {
        const y = groundY(g, (f0.x + f0.u[0] * a + f0.n[0] * b2) / M, (f0.z + f0.u[1] * a + f0.n[1] * b2) / M);
        if (y !== null) m = Math.max(m, y);
      }
      if (m > -Infinity) baseY = Math.max(baseY, m + 0.3);
    }
    // 人文學院：西側（大草原那一側）地面墊高一層（grid.ts），一樓從東側才看得到 → 地基照低的那一側
    if (name === '人文學院' || name === '管理學院' || isGrad) baseY = Math.min(...ys); // 管理學院西側（靠大學路）地面也墊高一層
    const footY = Math.min(...ys) - 0.3;
    const levels = b.levels;
    // 2026-12-08 使用者：教育學院、管理學院、人文學院、圖書館都是五樓，科技一～四館、行政大樓四樓 → 這幾棟照實際樓層，不壓扁
    const floors = (REAL_FLOORS[name] ?? Math.max(1, Math.round(levels * Q_HEIGHT + 0.15))) + (b.floorsDelta ?? 0);
    const H = floors * FLOOR_H;
    const wallTop = baseY + H;
    // 行政大樓兩翼：街景（2026 年 10 月）是跟其他學院一樣的紅磚、頂樓一圈灰白；學生活動中心：上層白色、一樓紅磚
    // 學人會館（2026-12-09 使用者附照片）：淺灰牆、每層一道灰色橫帶、灰色雙坡屋頂
    const isGuest = name === '學人會館';
    const wall: MatKey = isGuest ? 'wall:greystone' : isLib ? 'wall:stone' : isGrad ? 'wall:tan' : isSAC || isEduGroup || isUgDorm ? 'wall:white' : isAdmin || name === '咖啡塾' ? 'wall:coral' : WALL[b.style]; // 咖啡塾：紅磚小屋（2025/3 照片）
    const isDorm = b.style === 'band' || isGrad || isUgDorm;
    const lineKey: MatKey = isGrad || isLib || isGuest ? 'band:grey' : isDorm ? 'band:coral' : 'trim';
    const roofTone = isAdmin || name === '咖啡塾' || name === '人文學院' || isUgDorm || isGrad || isGuest ? 2 : 0; // 研究生宿舍走平屋頂（衛星圖：平頂＋灰色機房）

    // 圖資大樓正面兩翼：OSM 兩翼長度不一樣（北翼約 25.6、南翼約 19.6 公尺），各自照長度切開間會變成左三右二
    // （2026-12-08 使用者：「圖書館窗戶不對稱 左三右二 修改成一樣數量」）→ 門廊兩側朝外的牆，開間數一律取兩翼平均
    const bayOver = new Map<number, { n: number; step: number; fromA: boolean }>();
    if (isLib) {
      const fe = frontEdge(poly, ...tf(-313.5, -96.5));
      const wings: Array<[number, number]> = [];
      for (let e = 0; e < poly.length; e++) {
        const [ax, az] = poly[e], [bx, bz] = poly[(e + 1) % poly.length];
        const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz);
        if (L < 1.2 || (dz / L) * fe.n[0] + (-dx / L) * fe.n[1] < 0.9) continue;
        const mx = (ax + bx) / 2 - fe.x, mz = (az + bz) / 2 - fe.z;
        const mb = mx * fe.n[0] + mz * fe.n[1], mu = mx * fe.u[0] + mz * fe.u[1];
        if (mb < -2.5 || mb > 3 || Math.abs(mu) < 2) continue;
        wings.push([e, L]);
      }
      if (wings.length >= 2) {
        // 開間寬照短的那一翼，從靠門廊那一端排起 → 兩翼的窗、柱、暗紅牆板左右鏡射；長的那一翼外端多一段素牆
        const minL = Math.min(...wings.map((w) => w[1]));
        const nb = Math.max(1, Math.floor(minL / BAY));
        for (const [e] of wings) {
          const [ax, az] = poly[e], [bx, bz] = poly[(e + 1) % poly.length];
          const ua = Math.abs((ax - fe.x) * fe.u[0] + (az - fe.z) * fe.u[1]), ub = Math.abs((bx - fe.x) * fe.u[0] + (bz - fe.z) * fe.u[1]);
          bayOver.set(e, { n: nb, step: minL / nb, fromA: ua < ub });
        }
      }
    }
    const baysOf = (e: number, L: number) => bayOver.get(e)?.n ?? Math.floor(L / BAY);
    /** 第 k 個開間接縫（k 可帶 .5＝開間中央）在這條邊上的位置 0..1 */
    const tOf = (e: number, k: number, bays: number, L: number) => {
      const o = bayOver.get(e);
      if (!o) return k / bays;
      const d = (k * o.step) / L;
      return o.fromA ? d : 1 - d;
    };
    const stepOf = (e: number, bays: number, L: number) => bayOver.get(e)?.step ?? L / bays;

    // 人文學院西側的觀景台：架空平台（下面只有柱子），見 humDeck
    if (name === '人文學院觀景台') {
      const t = humDeck();
      topOf.set(name, t);
      const [ccx, ccz] = centroid(poly);
      centers.push(ccx, baseY, ccz, t - baseY);
      return;
    }

    // 勒腳（奶油白、圓鼓鼓地往外凸一點）
    sweep(A('trim'), poly, [[0.07, footY, 1, 0], [0.07, baseY + 0.12, 1, 0], [0.05, baseY + 0.19, 0.6, 0.8], [0, baseY + 0.22, 0.2, 1]]);
    // 牆身
    sweep(A(wall), poly, [[0, baseY + 0.22, 1, 0], [0, wallTop - 0.16, 1, 0]]);
    // 樓層線（每層一條；研究生宿舍是珊瑚紅帶）
    if (b.style !== 'utility' && b.style !== 'temple') {
      for (let f = 1; f < floors; f++) {
        const y = baseY + f * FLOOR_H;
        const hh = isDorm ? 0.09 : 0.05;
        sweep(A(lineKey), poly, [[0, y - hh, 0.3, -1], [0.035, y - hh * 0.5, 1, -0.3], [0.035, y + hh * 0.5, 1, 0.3], [0, y + hh, 0.3, 1]]);
      }
    }
    // 簷口：奶油白、圓圓地鼓出來
    sweep(A('trim'), poly, [[0, wallTop - 0.16, 1, -0.2], [0.07, wallTop - 0.12, 0.8, -0.6], [0.11, wallTop - 0.05, 1, 0], [0.08, wallTop + 0.01, 0.6, 0.8], [0, wallTop + 0.03, 0.1, 1]]);
    capPoly(A('roof:flat'), poly, wallTop + 0.03);
    let top = wallTop + 0.03;


    /** 一面牆（從 a 到 b、外法向 n）上的窗戶：第 f0～f1-1 層，每層 bays 個 */
    const wallWindows = (ax: number, az: number, bx: number, bz: number, f0: number, f1: number) => {
      const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz);
      const bays = Math.floor(L / BAY);
      if (bays < 1) return;
      const nx = dz / L, nz = -dx / L;
      for (let f = f0; f < f1; f++) for (let k = 0; k < bays; k++) {
        const t = (k + 0.5) / bays;
        win.push(ax + dx * t + nx * 0.005, baseY + (f + 0.5) * FLOOR_H + (f === 0 ? 0.06 : 0), az + dz * t + nz * 0.005, Math.atan2(nx, nz), NIGHT_LIT.has(name) ? hash2(bi * 131 + k, f * 977, 11) : -1, bi); // 不在 NIGHT_LIT 的大樓夜裡不亮（2026-12-09 使用者：管理學院頂樓不會亮燈）
      }
    };
    const allWindows = (p: P2[], f0: number, f1: number) => {
      for (let e = 0; e < p.length; e++) {
        const [ax, az] = p[e], [bx, bz] = p[(e + 1) % p.length];
        wallWindows(ax, az, bx, bz, f0, f1);
      }
    };
    /** 一座有樓層線、簷口、平頂的方塔（行政大樓中央、圖資大樓入口兩側） */
    const towerBlock = (p: P2[], wallKey: MatKey, line: MatKey, y1: number, nFloors: number) => {
      sweep(A('trim'), p, [[0.05, footY, 1, 0], [0.05, baseY + 0.12, 1, 0], [0, baseY + 0.22, 0.2, 1]]);
      sweep(A(wallKey), p, [[0, baseY + 0.22, 1, 0], [0, y1 - 0.16, 1, 0]]);
      for (let f = 1; f < nFloors; f++) {
        const y = baseY + f * FLOOR_H;
        sweep(A(line), p, [[0, y - 0.05, 0.3, -1], [0.035, y - 0.025, 1, -0.3], [0.035, y + 0.025, 1, 0.3], [0, y + 0.05, 0.3, 1]]);
      }
      sweep(A('trim'), p, [[0, y1 - 0.16, 1, -0.2], [0.07, y1 - 0.12, 0.8, -0.6], [0.11, y1 - 0.05, 1, 0], [0.08, y1 + 0.01, 0.6, 0.8], [0, y1 + 0.03, 0.1, 1]]);
      capPoly(A('roof:flat'), p, y1 + 0.03);
    };

    /**
     * 圖資大樓正門（朝東、面向大學路與勵學坡；照 2025 年 9 月 Google 街景）：
     * 中央一座高約兩層半的方形大門廊：厚厚的平屋頂板，底下一格格倒金字塔（側面看是一排 V 字），
     * 四根白色圓柱頂著其中幾個倒金字塔；兩側較低的柱廊，每根柱子頂上一個小三角山牆、柱間一樓是暗紅色牆板；
     * 門廊兩旁各一座高一層的塔（頂樓有斜撐）；前面一大片寬階梯（上段兩階、平台、下段四階）一路下到大學路，兩端有綠籬花台。
     */
    function libraryFront(at: [number, number]) {
      const fe = frontEdge(poly, at[0], at[1]);
      const u = fe.u, n = fe.n;
      const P = (a: number, bb: number, y: number): V3 => [fe.x + u[0] * a + n[0] * bb, y, fe.z + u[1] * a + n[1] * bb];
      const xz = (a: number, bb: number): [number, number] => [fe.x + u[0] * a + n[0] * bb, fe.z + u[1] * a + n[1] * bb];
      const W = 2.8, D = 1.5;
      const white = A('wall:white'), trim = A('trim');

      // 門廊屋頂：厚板，邊緣上寬下窄（照片上屋頂邊是一條厚厚的白帶）
      const rt = baseY + 2.3 * FLOOR_H, rb = rt - 0.26;
      const rp = rectAt(...xz(0, (D - 0.3) / 2), u, n, W / 2, (D + 0.3) / 2);
      sweep(white, rp, [[-0.07, rb, 0.2, -1], [0, rb + 0.09, 1, -0.2], [0, rt - 0.04, 1, 0], [-0.03, rt, 0.3, 1]]);
      capPoly(white, offsetPoly(rp, -0.03), rt);
      capPoly(white, offsetPoly(rp, -0.07), rb, false);
      // 屋頂板底下的倒金字塔：3 × 2 格
      const NU = 3, NN = 2, hp = 0.27;
      const apex: Array<[number, number]> = [];
      for (let i = 0; i < NU; i++) for (let j = 0; j < NN; j++) {
        const a0 = -W / 2 + 0.06 + ((W - 0.12) * i) / NU, a1 = -W / 2 + 0.06 + ((W - 0.12) * (i + 1)) / NU;
        const b0 = -0.2 + ((D + 0.1) * j) / NN, b1 = -0.2 + ((D + 0.1) * (j + 1)) / NN;
        const ca = (a0 + a1) / 2, cb = (b0 + b1) / 2;
        apex.push([ca, cb]);
        const y = rb - 0.005, ap = P(ca, cb, rb - hp);
        const c4 = [P(a0, b0, y), P(a1, b0, y), P(a1, b1, y), P(a0, b1, y)];
        for (let k = 0; k < 4; k++) tri(white, [c4[k], c4[(k + 1) % 4], ap], true);
      }
      // 四根圓柱：頂著外側兩排的倒金字塔尖
      for (const [ca, cb] of apex) {
        if (Math.abs(ca) < 0.1) continue;
        tube(white, P(ca, cb, baseY + 0.2), P(ca, cb, rb - hp + 0.02), 0.085, 0.075, 12);
        tube(trim, P(ca, cb, baseY + 0.2), P(ca, cb, baseY + 0.32), 0.12, 0.11, 12);
      }
      // 門：門廊後面的玻璃大門
      const dp = xz(0, 0.012);
      doors.push(dp[0], baseY + 0.22, dp[1], Math.atan2(n[0], n[1]), bi);

      // 門廊兩旁的塔：比主體高一層，頂樓每面一個 V 形斜撐
      let t2 = rt;
      for (const s of [-1, 1]) {
        const tp = fillet(rectAt(...xz(s * (W / 2 + 0.75), -0.55), u, n, 0.7, 0.7), 0.18, 3);
        const tTop = wallTop + FLOOR_H;
        towerBlock(tp, 'wall:stone', 'band:grey', tTop, floors + 1);
        sweep(trim, offsetPoly(tp, 0.05), [[0, tTop + 0.03, 1, 0], [0, tTop + 0.15, 1, 0], [-0.03, tTop + 0.19, 0.4, 1], [-0.07, tTop + 0.15, -1, 0.3]]);
        allWindows(tp, floors, floors + 1);
        for (let e = 0; e < tp.length; e++) {
          const [ax, az] = tp[e], [bx, bz] = tp[(e + 1) % tp.length];
          const L = Math.hypot(bx - ax, bz - az);
          if (L < 0.8) continue;
          const ex = (bx - ax) / L, ez = (bz - az) / L, ox = ez * 0.06, oz = -ex * 0.06;
          for (const t of [0, 0.5, 1]) block(white, rectAt(ax + (bx - ax) * t + ez * 0.035, az + (bz - az) * t - ex * 0.035, [ex, ez], [ez, -ex], 0.045, 0.05), wallTop - 0.1, tTop - 0.1, 0.015);
          const y0 = wallTop + 0.05, y1 = tTop - 0.14;
          const m = [(ax + bx) / 2 + ox, (az + bz) / 2 + oz];
          tube(white, [ax + ox + ex * 0.12, y1, az + oz + ez * 0.12], [m[0], y0, m[1]], 0.025);
          tube(white, [bx + ox - ex * 0.12, y1, bz + oz - ez * 0.12], [m[0], y0, m[1]], 0.025);
        }
        t2 = Math.max(t2, tTop + 0.19);
      }
      // 屋頂正中央的機房小塔
      const [mcx, mcz] = centroid(poly);
      block(A('wall:stone'), rectAt(mcx, mcz, u, n, 0.55, 0.4), wallTop, wallTop + 0.42, 0.06);
      capPoly(trim, rectAt(mcx, mcz, u, n, 0.58, 0.43), wallTop + 0.44);

      // 兩側的低柱廊：外推 0.24，每個開間接縫一根方柱，頂上一條簷板＋小三角山牆，柱間一樓是暗紅色牆板
      const colTop = baseY + 1.25 * FLOOR_H;
      for (let e = 0; e < poly.length; e++) {
        const [ax, az] = poly[e], [bx, bz] = poly[(e + 1) % poly.length];
        const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz);
        if (L < 1.2) continue;
        const ex = dx / L, ez = dz / L, nx = ez, nz = -ex;
        if (nx * n[0] + nz * n[1] < 0.9) continue;
        const mb = ((ax + bx) / 2 - fe.x) * n[0] + ((az + bz) / 2 - fe.z) * n[1];
        if (mb < -2.5 || mb > 3) continue; // 正面（含往外凸出的兩翼）
        const bays = baysOf(e, L);
        if (bays < 1) continue;
        const inPorch = (x: number, z: number) => Math.abs((x - fe.x) * u[0] + (z - fe.z) * u[1]) < W / 2 + 1.5 && Math.abs((x - fe.x) * n[0] + (z - fe.z) * n[1]) < 1.2;
        for (let k = 0; k <= bays; k++) {
          const t = tOf(e, k, bays, L);
          const x = ax + dx * t, z = az + dz * t;
          if (inPorch(x, z)) continue;
          const px = x + nx * 0.24, pz = z + nz * 0.24;
          block(white, rectAt(px, pz, [ex, ez], [nx, nz], 0.06, 0.06), footY, colTop, 0.02);
          // 小山牆：屋脊朝外（從正面看是一個 ∧）
          // 空拍：每個開間一片白色 ∧ 形雨庇，一片接一片排成鋸齒
          const gy = colTop + 0.07;
          const hw = Math.max(0.13, stepOf(e, bays, L) / 2 - 0.01), h = Math.min(0.24, hw * 0.55);
          const g0: V3 = [px - ex * hw - nx * 0.22, gy, pz - ez * hw - nz * 0.22], g1: V3 = [px + ex * hw - nx * 0.22, gy, pz + ez * hw - nz * 0.22];
          const g2: V3 = [px + ex * hw + nx * 0.14, gy, pz + ez * hw + nz * 0.14], g3: V3 = [px - ex * hw + nx * 0.14, gy, pz - ez * hw + nz * 0.14];
          const r0: V3 = [px - nx * 0.22, gy + h, pz - nz * 0.22], r1: V3 = [px + nx * 0.14, gy + h, pz + nz * 0.14];
          quad(white, [g0, g3, r1, r0], [-ex * 0.7, 0.7, -ez * 0.7]);
          quad(white, [g1, r0, r1, g2], [ex * 0.7, 0.7, ez * 0.7]);
          tri(white, [g3, g2, r1], false, [nx, 0, nz]);
        }
        // 簷板（沿整面，門廊那一段不做）
        const segs: Array<[number, number]> = [];
        let s0 = -1;
        for (let k = 0; k <= 40; k++) {
          const t = k / 40, ok = !inPorch(ax + dx * t, az + dz * t);
          if (ok && s0 < 0) s0 = t;
          if ((!ok || k === 40) && s0 >= 0) { segs.push([s0, ok ? t : (k - 1) / 40]); s0 = -1; }
        }
        for (const [ta, tb] of segs) {
          if (tb - ta < 0.02) continue;
          const cx = ax + dx * (ta + tb) / 2 + nx * 0.14, cz = az + dz * (ta + tb) / 2 + nz * 0.14;
          block(white, rectAt(cx, cz, [ex, ez], [nx, nz], (L * (tb - ta)) / 2 + 0.06, 0.16), colTop, colTop + 0.07, 0.02);
          // 一樓的暗紅色牆板（每個開間一片）
          for (let k = 0; k < bays; k++) {
            const t = tOf(e, k + 0.5, bays, L);
            if (t < ta || t > tb) continue;
            const x = ax + dx * t + nx * 0.012, z = az + dz * t + nz * 0.012, hw = stepOf(e, bays, L) / 2 - 0.07;
            quad(A('wall:maroon'), [[x - ex * hw, baseY + 0.24, z - ez * hw], [x + ex * hw, baseY + 0.24, z + ez * hw], [x + ex * hw, baseY + 0.86 * FLOOR_H, z + ez * hw], [x - ex * hw, baseY + 0.86 * FLOOR_H, z - ez * hw]], [nx, 0, nz]);
          }
        }
      }

      // 門廊地坪 → 一整片白色地磚緩坡廣場（從大樓正面一路到大學路，兩翼前面也鋪滿）→ 靠大學路四階階梯
      // （2026-12-08 使用者：緩緩的斜坡、到路上大概四階；2026-12-09：前面整片白色地磚、不要破圖和奇怪線條）
      // 做法：廣場是一塊「實心」的鋪面台，每一排的高度取那一排底下地面的最高點再高一點（地面絕不會從鋪面冒出來），
      // 而且從大門往馬路只會往下、不會忽高忽低；側面往下包到地面；最後一排接四階等高的階梯到路面。
      const SW = 4.1;
      block(trim, rectAt(...xz(0, (D + 0.25) / 2 - 0.1), u, n, W / 2 + 0.25, (D + 0.25) / 2 + 0.1), footY, baseY + 0.22, 0.06);
      const gAt = (a: number, b2: number) => { const q = xz(a, b2); return groundY(g, q[0] / M, q[1] / M) ?? baseY; };
      // 2026-12-09 使用者附四張正面街景（「圖書館門口重新處理，不符合現實世界」），照照片分層：
      //   大雨庇門廊 → 一段較窄、兩側有扶牆的階梯 → 上層大平台（平的）→ 一排寬階梯，正中央是一塊斜坡板（坡頂矮牆＋樹籬）
      //   → 下層鋪面一路接到大學路邊（路是斜的，鋪面外緣沿著路緣走）
      const road: Array<[P2, P2, number]> = [];
      for (const r of campus.roads) if (r.name === '大學路' && r.kind === 'main') for (let i = 0; i + 1 < r.pts.length; i++) road.push([[r.pts[i][0] * M, r.pts[i][1] * M], [r.pts[i + 1][0] * M, r.pts[i + 1][1] * M], (r.w ?? 9) * M]);
      const roadDist = (x: number, z: number) => {
        let best = Infinity;
        for (const [p0, p1, w] of road) {
          const ex = p1[0] - p0[0], ez = p1[1] - p0[1], L2 = ex * ex + ez * ez || 1;
          const t = Math.max(0, Math.min(1, ((x - p0[0]) * ex + (z - p0[1]) * ez) / L2));
          best = Math.min(best, Math.hypot(x - p0[0] - ex * t, z - p0[1] - ez * t) - w / 2);
        }
        return best;
      };
      const edgeB = (a: number) => { let bb = 1.6; while (bb < 6 && roadDist(...xz(a, bb)) > -0.08) bb += 0.01; return bb; };
      const eL = edgeB(-SW), eR = edgeB(SW);
      const bEdge = (a: number) => eL + ((eR - eL) * (a + SW)) / (2 * SW); // 路緣（兩端之間直線）
      const ori = (pts: P2[]) => (signedArea(pts) > 0 ? pts : pts.slice().reverse());
      const band = (aA: number, aB: number, bA: number, bB: number): P2[] => ori([xz(aA, bA), xz(aB, bA), xz(aB, bB), xz(aA, bB)]);
      const maxG = (aA: number, aB: number, bA: number, bB: number) => { let m = -1e9; for (let i = 0; i <= 16; i++) for (let j = 0; j <= 6; j++) m = Math.max(m, gAt(aA + ((aB - aA) * i) / 16, bA + ((bB - bA) * j) / 6)); return m; };
      const minG = (aA: number, aB: number, bA: number, bB: number) => { let m = 1e9; for (let i = 0; i <= 16; i++) for (let j = 0; j <= 6; j++) m = Math.min(m, gAt(aA + ((aB - aA) * i) / 16, bA + ((bB - bA) * j) / 6)); return m; };
      const yP = baseY + 0.22, pF = D + 0.25, bMin = Math.min(eL, eR);
      const avail = Math.max(1.2, bMin - pF);
      const N1 = 4, N2 = 5, S1 = 0.06, S2 = 0.07;
      const b1 = pF + N1 * S1;                       // 上段階梯的下緣
      const b2 = pF + Math.max(N1 * S1 + 0.3, avail * 0.5); // 上層平台的外緣（＝下段寬階梯的上緣）
      const b3 = Math.min(b2 + N2 * S2, bMin - 0.12); // 下段階梯的下緣（＝下層鋪面的內緣）
      // 下層鋪面：分幾排，從 b3 緩緩降到路面；每一排比底下地面高一點、往馬路只降不升
      const roadY = Math.min(gAt(-SW, eL + 0.2), gAt(0, bEdge(0) + 0.2), gAt(SW, eR + 0.2));
      const NB = 5, NA = 12;
      const BA = (a: number, f: number) => b3 + (bEdge(a) - b3) * f;
      const rowY: number[] = [];
      for (let i = 0; i <= NB; i++) {
        let m = -1e9;
        for (let j = 0; j <= 30; j++) { const a = -SW + (2 * SW * j) / 30; for (const df of [-0.05, 0, 0.05]) m = Math.max(m, gAt(a, BA(a, Math.min(1, Math.max(0, i / NB + df))))); }
        rowY.push(Math.max(m + 0.03, roadY + 0.015));
      }
      for (let i = NB - 1; i >= 0; i--) rowY[i] = Math.max(rowY[i], rowY[i + 1]);
      const yU = Math.min(yP - 0.1, Math.max(maxG(-SW, SW, pF, b2) + 0.03, rowY[0] + 0.12)); // 上層平台高度
      for (let i = 0; i <= NB; i++) rowY[i] = Math.min(rowY[i], yU - 0.05);
      const yL = rowY[0];
      for (let i = 0; i < NB; i++) for (let j = 0; j < NA; j++) {
        const aA = -SW + (2 * SW * j) / NA, aB = -SW + (2 * SW * (j + 1)) / NA;
        quad(trim, [P(aA, BA(aA, i / NB), rowY[i]), P(aB, BA(aB, i / NB), rowY[i]), P(aB, BA(aB, (i + 1) / NB), rowY[i + 1]), P(aA, BA(aA, (i + 1) / NB), rowY[i + 1])], [n[0] * 0.05, 1, n[1] * 0.05]);
      }
      for (const sg of [-1, 1]) for (let i = 0; i < NB; i++) { // 鋪面兩側往下包到地面
        const aa = sg * SW, bA = BA(aa, i / NB), bB = BA(aa, (i + 1) / NB);
        const q: V3[] = [P(aa, bA, Math.min(gAt(aa, bA), rowY[i]) - 0.15), P(aa, bB, Math.min(gAt(aa, bB), rowY[i + 1]) - 0.15), P(aa, bB, rowY[i + 1]), P(aa, bA, rowY[i])];
        quad(trim, sg > 0 ? q : [q[0], q[3], q[2], q[1]], [u[0] * sg, 0, u[1] * sg]);
      }
      { // 鋪面外緣（路邊）一道小立面，蓋住鋪面跟路面之間的縫
        const q: V3[] = [P(-SW, eL, roadY - 0.15), P(SW, eR, roadY - 0.15), P(SW, eR, rowY[NB]), P(-SW, eL, rowY[NB])];
        quad(trim, q, [n[0], 0, n[1]]); quad(trim, [q[0], q[3], q[2], q[1]], [n[0], 0, n[1]]);
      }
      // 上層大平台（實心、平的）：從門廊前緣到 b2，兩翼前面也鋪滿
      block(trim, band(-SW, SW, -0.2, b2), Math.min(minG(-SW, SW, -0.2, b2), yL) - 0.2, yU, 0.01);
      // 下段寬階梯：N2 階，從上層平台降到下層鋪面（實心）
      {
        const rise = (yU - yL) / (N2 + 1), run = (b3 - b2) / N2;
        for (let k = 0; k < N2; k++) block(trim, band(-SW, SW, b2 + k * run, b2 + (k + 1) * run), Math.min(minG(-SW, SW, b2, b3), yL) - 0.2, yU - rise * (k + 1), 0.006);
      }
      // 正中央的斜坡板（取代那一段階梯）：坡頂一道矮牆、牆後一排樹籬
      {
        const RW = 0.95, bR = Math.min(b3 + 0.45, bEdge(0) - 0.25);
        const fR = Math.min(1, Math.max(0, (bR - b3) / Math.max(0.01, bEdge(0) - b3)));
        const yR = rowY[Math.min(NB, Math.round(fR * NB))] + 0.008;
        quad(trim, [P(-RW, b2, yU), P(RW, b2, yU), P(RW, bR, yR), P(-RW, bR, yR)], [n[0] * 0.3, 1, n[1] * 0.3]);
        const low = Math.min(minG(-RW, RW, b2, bR), yL) - 0.2;
        for (const sg of [-1, 1]) {
          const q: V3[] = [P(sg * RW, b2, low), P(sg * RW, bR, low), P(sg * RW, bR, yR), P(sg * RW, b2, yU)];
          quad(trim, q, [u[0] * sg, 0, u[1] * sg]); quad(trim, [q[0], q[3], q[2], q[1]], [u[0] * sg, 0, u[1] * sg]);
        }
        block(trim, band(-RW - 0.03, RW + 0.03, b2 - 0.07, b2), yU - 0.05, yU + 0.13, 0.008);
        block(A('hedge'), band(-RW, RW, b2 - 0.24, b2 - 0.08), yU - 0.02, yU + 0.1, 0.02);
      }
      // 上段階梯（較窄，正對大門）：N1 階，從門廊降到上層平台；兩側扶牆
      {
        const UW = W / 2 + 0.15, rise = (yP - yU) / (N1 + 1);
        for (let k = 0; k < N1; k++) block(trim, band(-UW, UW, pF + k * S1, pF + (k + 1) * S1), yU - 0.05, yP - rise * (k + 1), 0.006);
        for (const sg of [-1, 1]) block(trim, band(sg * (UW + 0.01), sg * (UW + 0.11), pF - 0.05, b1 + 0.08), yU - 0.05, yU + (yP - yU) * 0.55 + 0.08, 0.01);
      }
      { // 門廊地板中間那一格（兩排圓柱之間，平的）留給 10/07 慶祝
        const [cx, cz] = xz(0, (D + 0.25) * 0.58);
        Object.assign(LIB_PLAZA, { x: cx, z: cz, y: yP, u, n, ha: W / 2 - 0.82, hb: (D + 0.25) * 0.3 });
      }
      return t2;
    }

    /**
     * 行政大樓正面（朝東，OSM 外框東側那條直直的長邊；兩翼粉橘磚牆＋灰藍瓦已在上面做好）：
     * 中央突出一座白色塔樓（比兩翼高一層）：腰簷、重簷灰藍瓦屋頂＋頂上小亭；一樓紅柱門廊＋寬階梯。
     */
    /**
     * 行政大樓正門（朝東，門前就是大學路；2026-12-08 使用者附正面照片：「要霸氣、細節都在」）：
     * 中央一座比兩翼高一層半的米色石材塔樓，頂上灰藍瓦的宮殿式屋頂（四面出簷、屋脊壓頂），
     * 三樓、五樓各一圈灰藍瓦腰簷；二、三樓、四樓正面是一整片大玻璃窗帶；
     * 一樓門廊：四根紅柱（白色柱礎）、紅色額枋上一條青綠彩繪、金色點綴，上面一道灰藍瓦小屋簷；
     * 門前一大片紅磚階梯（中間扶手、兩側灰石矮牆），雨庇上立旗桿掛國旗。
     */
    function adminFront(at: [number, number]) {
      const fe = frontEdge(poly, at[0], at[1]);
      const u = fe.u, n = fe.n;
      const P = (a: number, bb: number, y: number): V3 => [fe.x + u[0] * a + n[0] * bb, y, fe.z + u[1] * a + n[1] * bb];
      const xz = (a: number, bb: number): [number, number] => [fe.x + u[0] * a + n[0] * bb, fe.z + u[1] * a + n[1] * bb];
      const FRONT = 0.55, BACK = 1.8, HU = 1.2;
      const cFloors = floors + 1, cTop = baseY + cFloors * FLOOR_H + 0.25;
      const bp = fillet(rectAt(...xz(0, (FRONT - BACK) / 2), u, n, HU, (FRONT + BACK) / 2), 0.05, 2);
      towerBlock(bp, 'wall:beige', 'band:grey', cTop, cFloors);
      // 灰藍瓦腰簷（三樓頂、塔頂下）
      for (const ey of [baseY + 3 * FLOOR_H - 0.04, cTop - 0.02]) {
        sweep(A('roof:slate'), bp, [[0, ey + 0.12, 0.2, 1], [0.3, ey - 0.02, 0.45, 1], [0.32, ey - 0.07, 1, 0], [0.26, ey - 0.09, 0, -1], [0, ey - 0.05, 0, -1]]);
      }
      // 宮殿式屋頂：四面出簷的灰藍瓦＋屋脊上一塊小壓頂
      const rTop = tiledRoof(offsetPoly(bp, -0.18), cTop + 0.06, 3, 0.14, 2, bi);
      const ridge = fillet(rectAt(...xz(0, (FRONT - BACK) / 2), u, n, HU * 0.55, 0.22), 0.05, 2);
      block(A('roof:slate'), ridge, rTop - 0.05, rTop + 0.12, 0.04);
      // 正面大玻璃窗帶（二～三樓一整片、四樓一整片），前面一點點，灰框
      const glass = A('glass');
      const band = (y0: number, y1: number) => {
        quad(glass, [P(-HU * 0.62, FRONT + 0.012, y0), P(HU * 0.62, FRONT + 0.012, y0), P(HU * 0.62, FRONT + 0.012, y1), P(-HU * 0.62, FRONT + 0.012, y1)], [n[0], 0, n[1]]);
        for (let k = 0; k <= 10; k++) { const a = -HU * 0.62 + (k / 10) * HU * 1.24; tube(A('trim'), P(a, FRONT + 0.02, y0), P(a, FRONT + 0.02, y1), 0.01, 0.01, 4); }
        tube(A('trim'), P(-HU * 0.62, FRONT + 0.02, (y0 + y1) / 2), P(HU * 0.62, FRONT + 0.02, (y0 + y1) / 2), 0.01, 0.01, 4);
      };
      band(baseY + 1.6 * FLOOR_H, baseY + 2.85 * FLOOR_H);
      band(baseY + 3.2 * FLOOR_H, baseY + 3.85 * FLOOR_H);
      // 塔樓頂部正面一排紅磚小方窗
      for (let k = -3; k <= 3; k++) block(A('pillar:red'), rectAt(...xz(k * 0.26, FRONT + 0.01), u, n, 0.09, 0.01), baseY + 4.3 * FLOOR_H, baseY + 4.6 * FLOOR_H, 0.005);
      // 一樓門廊：抬高的紅磚平台、四根紅柱（白柱礎）、紅色額枋＋彩繪、灰藍瓦小屋簷
      const fy = baseY + 0.22, porchTop = baseY + 1.45 * FLOOR_H;
      const brick = A('brick:paving'), gr = A('wall:granite');
      block(brick, rectAt(...xz(0, FRONT + 0.42), u, n, HU + 0.1, 0.44), footY, fy, 0.02);
      const cols = [-0.95, -0.36, 0.36, 0.95];
      for (const a of cols) {
        block(A('wall:white'), rectAt(...xz(a, FRONT + 0.78), u, n, 0.09, 0.09), fy, fy + 0.14, 0.02);
        tube(A('pillar:red'), P(a, FRONT + 0.78, fy + 0.14), P(a, FRONT + 0.78, porchTop - 0.16), 0.065, 0.065, 12);
      }
      // 額枋：紅色主樑＋一條青綠彩繪帶＋兩端金色雀替
      block(A('pillar:red'), rectAt(...xz(0, FRONT + 0.78), u, n, 1.08, 0.07), porchTop - 0.2, porchTop - 0.06, 0.01);
      quad(A('paint:teal'), [P(-0.98, FRONT + 0.852, porchTop - 0.17), P(0.98, FRONT + 0.852, porchTop - 0.17), P(0.98, FRONT + 0.852, porchTop - 0.1), P(-0.98, FRONT + 0.852, porchTop - 0.1)], [n[0], 0, n[1]]);
      for (const a of cols) block(A('paint:gold'), rectAt(...xz(a, FRONT + 0.8), u, n, 0.12, 0.06), porchTop - 0.27, porchTop - 0.2, 0.01);
      const pp = rectAt(...xz(0, FRONT + 0.46), u, n, 1.12, 0.48);
      capPoly(A('roof:slate'), pp, porchTop - 0.06, false);
      tiledRoof(offsetPoly(pp, 0.06), porchTop - 0.06, 1, 0.08, 2, bi);
      const canopy = porchTop;
      const dp = xz(0, FRONT + 0.012);
      doors.push(dp[0], baseY + 0.22, dp[1], Math.atan2(n[0], n[1]), bi);
      // 紅磚大階梯：從門廊往下到門前地坪，中間一道扶手，兩側灰石矮牆
      // （2026-12-08 使用者：比例不對、破圖 → 縮成跟中央量體差不多寬、深度約 4 公尺，矮牆改成一整道斜面，不再一階一塊）
      const S0 = FRONT + 0.88, NS = 10, TREAD = 0.045, HW = HU + 0.08;
      const S1 = S0 + NS * TREAD;
      const end = xz(0, S1 + 0.15);
      const gy = groundY(g, end[0] / M, end[1] / M) ?? baseY;
      const drop = Math.max(0.12, fy - gy);
      for (let k = 0; k < NS; k++) {
        const top = fy - ((k + 1) * drop) / (NS + 1);
        block(brick, rectAt(...xz(0, S0 + k * TREAD + TREAD / 2), u, n, HW, TREAD / 2 + 0.002), footY, top, 0.004);
      }
      // 兩側矮牆：上緣順著階梯斜下來的一道灰石牆
      for (const sgn of [-1, 1]) {
        const a0 = sgn * HW, a1 = sgn * (HW + 0.1);
        const t0 = fy + 0.1, t1 = gy + 0.12;
        const q = (aa: number, bb: number, y: number) => P(aa, bb, y);
        const nU: V3 = [u[0] * sgn, 0, u[1] * sgn], nN: V3 = [n[0], 0, n[1]];
        quad(gr, [q(a1, S0, footY), q(a1, S1, footY), q(a1, S1, t1), q(a1, S0, t0)], nU);
        quad(gr, [q(a0, S1, footY), q(a0, S0, footY), q(a0, S0, t0), q(a0, S1, t1)], [-nU[0], 0, -nU[2]]);
        quad(gr, [q(a0, S1, footY), q(a1, S1, footY), q(a1, S1, t1), q(a0, S1, t1)], nN);
        const sl = Math.hypot(S1 - S0, (t0 - t1) / 1) || 1;
        quad(gr, [q(a0, S0, t0), q(a1, S0, t0), q(a1, S1, t1), q(a0, S1, t1)], [n[0] * (t0 - t1) / sl, (S1 - S0) / sl, n[1] * (t0 - t1) / sl]);
      }
      tube(gr, P(0, S0, fy + 0.12), P(0, S1, gy + 0.12), 0.01, 0.01, 5);
      for (let k = 0; k <= NS; k += 5) { const yy = fy - (k * drop) / (NS + 1); tube(gr, P(0, S0 + k * TREAD, yy - 0.02), P(0, S0 + k * TREAD, yy + 0.12), 0.009, 0.009, 5); }
      // 旗桿：立在門廊雨庇上面、中央大窗前面，一路高過屋頂；頂上一面中華民國國旗（青天白日滿地紅）
      const poleB = FRONT + 0.35, poleTop = canopy + 0.06 + 0.5 * FLOOR_H; // 旗桿立在門廊屋簷上、大玻璃窗前，約半層樓高（使用者 2026-12-08）
      tube(A('pole'), P(0, poleB, canopy - 0.04), P(0, poleB, poleTop), 0.011, 0.009, 8);
      tube(A('pole'), P(0, poleB, poleTop), P(0, poleB, poleTop + 0.03), 0.022, 0.022, 8);
      const FW = 0.2, FH = 0.135, fTop = poleTop - 0.02;
      const side = (dn: number) => {
        const nn: V3 = [n[0] * Math.sign(dn), 0, n[1] * Math.sign(dn)];
        const F = (a: number, y: number, lay: number): V3 => P(a, poleB + dn * (1 + lay), y);
        const rectF = (key: MatKey, a0: number, a1: number, y0: number, y1: number, lay: number) =>
          quad(A(key), [F(a0, y0, lay), F(a1, y0, lay), F(a1, y1, lay), F(a0, y1, lay)], nn);
        rectF('flag:red', 0.015, 0.015 + FW, fTop - FH, fTop, 0);
        rectF('flag:blue', 0.015, 0.015 + FW / 2, fTop - FH / 2, fTop, 0.5);
        // 白日：十二道光芒＋一圈青色＋白色圓
        const ca = 0.015 + FW / 4, cy = fTop - FH / 4, R1 = 0.027, R0 = 0.016;
        for (let k = 0; k < 12; k++) {
          const t = (k / 12) * Math.PI * 2, d = Math.PI / 12;
          quad(A('flag:white'), [F(ca, cy, 1), F(ca + Math.cos(t - d) * R0, cy + Math.sin(t - d) * R0, 1), F(ca + Math.cos(t) * R1, cy + Math.sin(t) * R1, 1), F(ca + Math.cos(t + d) * R0, cy + Math.sin(t + d) * R0, 1)], nn);
        }
        const disc = (key: MatKey, r: number, lay: number) => {
          for (let k = 0; k < 16; k++) {
            const t0 = (k / 16) * Math.PI * 2, t1 = ((k + 1) / 16) * Math.PI * 2;
            quad(A(key), [F(ca, cy, lay), F(ca + Math.cos(t0) * r, cy + Math.sin(t0) * r, lay), F(ca + Math.cos(t1) * r, cy + Math.sin(t1) * r, lay), F(ca, cy, lay)], nn);
          }
        };
        disc('flag:blue', 0.0145, 1.5);
        disc('flag:white', 0.0118, 2);
      };
      side(0.004);
      side(-0.004);
      return poleTop + 0.05;
    }

    /**
     * 教育學院靠勵學坡那一側：牆面上的柱子被藍色鋼板包住＋一圈圈鋼箍
     * （921 地震半倒後的耐震補強，保留下來當歷史見證）。哪一面＝外法向朝勵學坡、離勵學坡 25 公尺內的牆。
     */
    function eduSteelColumns() {
      const slope: Array<[P2, P2]> = [];
      for (const r of campus.roads) {
        if (r.name !== '勵學坡') continue;
        for (let i = 0; i + 1 < r.pts.length; i++) slope.push([[r.pts[i][0] * M, r.pts[i][1] * M], [r.pts[i + 1][0] * M, r.pts[i + 1][1] * M]]);
      }
      if (!slope.length) return;
      const nearest = (x: number, z: number) => {
        let best: [number, number, number] = [x, z, Infinity];
        for (const [a, c] of slope) {
          const ex = c[0] - a[0], ez = c[1] - a[1], L2 = ex * ex + ez * ez || 1;
          const t = Math.max(0, Math.min(1, ((x - a[0]) * ex + (z - a[1]) * ez) / L2));
          const qx = a[0] + ex * t, qz = a[1] + ez * t, d = Math.hypot(x - qx, z - qz);
          if (d < best[2]) best = [qx, qz, d];
        }
        return best;
      };
      // 柱子：一、二樓高（貼著牆、每個開間的接縫一根），底部從當地地面算起（勵學坡是斜坡，不能埋進土裡）
      const colTop = baseY + 2 * FLOOR_H - 0.06;
      for (let e = 0; e < poly.length; e++) {
        const [ax, az] = poly[e], [bx, bz] = poly[(e + 1) % poly.length];
        const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz);
        if (L < 1.5) continue;
        const ex = dx / L, ez = dz / L, nx = ez, nz = -ex;
        const mx = (ax + bx) / 2, mz = (az + bz) / 2;
        const [qx, qz, d] = nearest(mx, mz);
        if (d > 2.5 || (qx - mx) * nx + (qz - mz) * nz <= 0) continue;
        const bays = Math.floor(L / BAY);
        for (let k = 1; k < bays; k++) {
          const t = k / bays;
          const x = ax + dx * t + nx * 0.07, z = az + dz * t + nz * 0.07;
          const gy = groundY(g, x / M, z / M) ?? baseY;
          const y0 = Math.min(gy, baseY) - 0.1;
          // 原本的柱子（奶油白）只露出最上面一小段，下面整段包上藍色鋼板
          block(A('trim'), rectAt(x, z, [ex, ez], [nx, nz], 0.075, 0.075), y0, colTop, 0.03);
          block(A('steel:blue'), rectAt(x, z, [ex, ez], [nx, nz], 0.1, 0.1), y0, colTop - 0.16, 0.025);
          // 鋼箍：一圈圈稍微凸出來的鋼條
          const n4 = 5;
          for (let h = 0; h < n4; h++) {
            const y = gy + 0.12 + ((colTop - 0.3 - gy - 0.12) * h) / (n4 - 1);
            block(A('steel:blue'), rectAt(x, z, [ex, ez], [nx, nz], 0.122, 0.122), y - 0.022, y + 0.022, 0.018);
          }
        }
      }
    }

    /**
     * 人文學院西側的觀景台（2026-12-08 使用者：凸出來的平台是觀景台，下面沒東西）：
     * 一片白色平台架在一排排圓柱上（底下空的、看得到草地），邊上一圈灰色欄杆；北端一段有頂的涼亭，往北一道樓梯下到大門前。
     */
    function humDeck() {
      const white = A('wall:white'), trim = A('trim'), grey = A('band:grey');
      // 平台高度：照底下最高的地面再高約一層（西側地面墊高了，見 grid.ts 7b），下面才看得到空的
      let gMax = baseY;
      for (const [x, z] of poly) gMax = Math.max(gMax, groundY(g, x / M, z / M) ?? baseY);
      const yD = Math.max(baseY + 1.35 * FLOOR_H, gMax + 0.95 * FLOOR_H), th = 0.1;
      // 平台板
      block(white, poly, yD - th, yD, 0.02);
      // 柱子：沿外緣往內 0.14 每 0.8 一根，中間每 0.9 一格
      const inner = offsetPoly(poly, -0.14);
      const cols: P2[] = [];
      for (let e = 0; e < inner.length; e++) {
        const [ax, az] = inner[e], [bx, bz] = inner[(e + 1) % inner.length];
        const L = Math.hypot(bx - ax, bz - az), k = Math.max(1, Math.round(L / 0.8));
        for (let i = 0; i < k; i++) cols.push([ax + ((bx - ax) * i) / k, az + ((bz - az) * i) / k]);
      }
      const core = offsetPoly(poly, -0.5);
      const [x0, z0, x1, z1] = (() => { let a = Infinity, b2 = Infinity, c = -Infinity, d = -Infinity; for (const [x, z] of poly) { a = Math.min(a, x); b2 = Math.min(b2, z); c = Math.max(c, x); d = Math.max(d, z); } return [a, b2, c, d]; })();
      for (let x = x0 + 0.45; x < x1; x += 0.9) for (let z = z0 + 0.45; z < z1; z += 0.9) if (pointInPoly(x, z, core)) cols.push([x, z]);
      for (const [x, z] of cols) {
        const gy = groundY(g, x / M, z / M) ?? baseY;
        tube(white, [x, Math.min(gy, footY + 0.3) - 0.1, z], [x, yD - th, z], 0.045, 0.045, 8);
      }
      // 欄杆：每 0.24 一根立柱＋上、中兩道扶手
      const rail = offsetPoly(poly, -0.03), RH = 0.2;
      for (let e = 0; e < rail.length; e++) {
        const [ax, az] = rail[e], [bx, bz] = rail[(e + 1) % rail.length];
        const L = Math.hypot(bx - ax, bz - az);
        if (L < 0.02) continue;
        tube(grey, [ax, yD + RH, az], [bx, yD + RH, bz], 0.016, 0.016, 5);
        tube(grey, [ax, yD + RH * 0.5, az], [bx, yD + RH * 0.5, bz], 0.008, 0.008, 4);
        const k = Math.max(1, Math.round(L / 0.24));
        for (let i = 0; i < k; i++) {
          const x = ax + ((bx - ax) * i) / k, z = az + ((bz - az) * i) / k;
          tube(grey, [x, yD, z], [x, yD + RH, z], 0.009, 0.009, 4);
        }
      }
      // 長軸方向：北端（OSM -24.7,-23.8 與 -32.8,-24.7 中間）往南
      const nA: P2 = [-28.75 * M, -24.25 * M], sA: P2 = [-29.7 * M, 20.7 * M];
      const La = Math.hypot(sA[0] - nA[0], sA[1] - nA[1]);
      const ua: P2 = [(sA[0] - nA[0]) / La, (sA[1] - nA[1]) / La], va: P2 = [ua[1], -ua[0]];
      // 北端涼亭：四角＋中間的柱子、薄平屋頂
      const pc: P2 = [nA[0] + ua[0] * 0.95, nA[1] + ua[1] * 0.95], RT = yD + 0.72;
      for (const a of [-0.75, 0, 0.75]) for (const b2 of [-0.3, 0.3]) {
        const x = pc[0] + ua[0] * a + va[0] * b2, z = pc[1] + ua[1] * a + va[1] * b2;
        tube(white, [x, yD, z], [x, RT, z], 0.04, 0.04, 8);
      }
      block(white, rectAt(pc[0], pc[1], ua, va, 0.9, 0.42), RT, RT + 0.07, 0.02);
      capPoly(trim, rectAt(pc[0], pc[1], ua, va, 0.86, 0.38), RT + 0.075);
      // 樓梯：北端往北下到地面（大門前）
      const NS = 8, sd = 0.09;
      for (let k = 0; k < NS; k++) {
        const y = yD - ((k + 1) * (yD - baseY)) / (NS + 1);
        const c: P2 = [nA[0] - ua[0] * (0.06 + sd * (k + 0.5)) + va[0] * 0.15, nA[1] - ua[1] * (0.06 + sd * (k + 0.5)) + va[1] * 0.15];
        block(trim, rectAt(c[0], c[1], ua, va, sd / 2, 0.16), footY, y, 0.01);
      }
      return RT + 0.08;
    }

    /**
     * 教育學院靠路那一面（2026-12-08 使用者附照片；第一版灰色細柱格架被嫌醜，改成照片上的樣子）：
     * 正面中段往外凸一整塊淺灰白清水模量體，每層一排深陽台（暗暗的開口、白色欄杆），兩側整片實牆收邊，頂上一道厚簷；
     * 兩條深藍色布條掛在陽台欄杆上，一樓前面寬台階。
     */
    function eduFrame(at: [number, number]) {
      const fe = frontEdge(poly, at[0], at[1]);
      const u = fe.u, n = fe.n;
      const xz = (a: number, bb: number): [number, number] => [fe.x + u[0] * a + n[0] * bb, fe.z + u[1] * a + n[1] * bb];
      const P = (a: number, bb: number, y: number): V3 => { const q = xz(a, bb); return [q[0], y, q[1]]; };
      const stone = A('wall:stone'), trim = A('trim'), dark = A('shadow'), white = A('wall:white');
      const HW = 1.1, D = 0.32, topY = wallTop + 0.12;
      // 量體本身（從地面到頂）＋頂上厚簷
      block(stone, rectAt(...xz(0, D / 2), u, n, HW, D / 2), footY, topY, 0.03);
      block(trim, rectAt(...xz(0, D / 2 + 0.02), u, n, HW + 0.04, D / 2 + 0.04), topY, topY + 0.08, 0.025);
      // 每層每開間一個深陽台：暗色開口（貼在面上、四周留柱與樓板）、白色欄杆
      const NB = 5, pier = 0.05, bw = (2 * HW - pier * (NB + 1)) / NB;
      for (let f = 0; f < floors; f++) {
        const y0 = baseY + f * FLOOR_H + (f === 0 ? 0.24 : 0.06), y1 = baseY + (f + 1) * FLOOR_H - 0.06;
        for (let k = 0; k < NB; k++) {
          const a0 = -HW + pier + k * (bw + pier), a1 = a0 + bw;
          quad(dark, [P(a0, D + 0.004, y0), P(a1, D + 0.004, y0), P(a1, D + 0.004, y1), P(a0, D + 0.004, y1)], [n[0], 0, n[1]]);
          if (f === 0) continue;
          // 欄杆：一道白色扶手＋幾根細立桿
          tube(white, P(a0, D + 0.02, y0 + 0.15), P(a1, D + 0.02, y0 + 0.15), 0.012, 0.012, 5);
          for (let j = 1; j < 4; j++) {
            const a = a0 + (bw * j) / 4;
            tube(white, P(a, D + 0.02, y0), P(a, D + 0.02, y0 + 0.15), 0.006, 0.006, 4);
          }
        }
      }
      // 兩條深藍色布條（掛在二、三樓的欄杆上）
      for (const [a, f] of [[-0.3, 2], [0.2, 3]] as Array<[number, number]>) {
        if (f >= floors) continue;
        const y = baseY + f * FLOOR_H + 0.03;
        quad(A('steel:blue'), [P(a - 0.5, D + 0.03, y), P(a + 0.5, D + 0.03, y), P(a + 0.5, D + 0.03, y + 0.17), P(a - 0.5, D + 0.03, y + 0.17)], [n[0], 0, n[1]]);
      }
      // 一樓入口前的台階
      block(trim, rectAt(...xz(0, D + 0.12), u, n, 0.6, 0.1), footY, baseY + 0.12, 0.02);
      return topY + 0.08;
    }

    /**
     * 屋頂太陽能板（空拍：管理學院整片屋頂鋪滿深藍色的板）：沿最長邊的方向排成一格一格、朝外微微傾斜的板子。
     */
    function solarRoof(p: P2[], y0: number) {
      let ux = 1, uz = 0, best = 0;
      for (let e = 0; e < p.length; e++) {
        const [ax, az] = p[e], [bx, bz] = p[(e + 1) % p.length];
        const l = Math.hypot(bx - ax, bz - az);
        if (l > best) { best = l; ux = (bx - ax) / l; uz = (bz - az) / l; }
      }
      const vx = -uz, vz = ux;
      const inset = offsetPoly(p, -0.2);
      let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
      for (const [x, z] of inset) {
        const a = x * ux + z * uz, b = x * vx + z * vz;
        a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b);
      }
      const PW = 0.34, PD = 0.24, GAP = 0.05, rise = 0.05;
      const pv = A('pv');
      const at = (a: number, b: number, y: number): V3 => [a * ux + b * vx, y, a * uz + b * vz];
      for (let a = a0; a + PW <= a1; a += PW + GAP) for (let b = b0; b + PD <= b1; b += PD + GAP) {
        const c = [[a, b], [a + PW, b], [a + PW, b + PD], [a, b + PD]];
        if (!c.every(([qa, qb]) => pointInPoly(qa * ux + qb * vx, qa * uz + qb * vz, inset) && pointInPoly(qa * ux + qb * vx, qa * uz + qb * vz, p))) continue;
        plate(pv, [at(a, b, y0), at(a + PW, b, y0), at(a + PW, b + PD, y0 + rise), at(a, b + PD, y0 + rise)], 0.025);
      }
    }

    /**
     * 管理學院正門（朝南、面向粉紅色地磚廣場；照 Google 街景）：灰色石材門框（兩根方柱一路到頂、二樓高一道橫樑，上面是「管理學院」字），
     * 中間是往內凹的半弧形玻璃帷幕（從一樓一路到頂樓）；前面三階台階＋粉紅色地磚廣場。
     */
    /**
     * 管理學院正門（朝南、面向勵學坡；2026-12-08 使用者附照片重劃）：
     * 兩側米白大理石方柱（二樓半以上是紅磚），中間一、二樓整面玻璃帷幕，正中一圈凸出的大理石門框；
     * 二樓頂一道大理石橫樑掛藍字「管理學院 College of Management」；三樓玻璃帷幕、正中往外凸一個斜面玻璃窗；
     * 四樓以上紅磚、一道內凹的陽台。門前幾階大理石台階，一大片米色瓷磚廣場順著坡往下接到勵學坡。
     */
    function mgmtFront(at: [number, number]) {
      const wallTop = wallTopFull; // 正門照五樓的高度
      const fe = frontEdge(poly, at[0], at[1]);
      const u = fe.u, n = fe.n;
      const xz = (a: number, bb: number): [number, number] => [fe.x + u[0] * a + n[0] * bb, fe.z + u[1] * a + n[1] * bb];
      const P = (a: number, bb: number, y: number): V3 => { const q = xz(a, bb); return [q[0], y, q[1]]; };
      const HW = 1.05, DEPTH = 0.5, TW = 0.22;
      const mar = A('wall:marble'), brk = A('wall:coral'), glass = A('glass'), gr = A('wall:granite');
      const F = (k: number) => baseY + k * FLOOR_H;
      // 兩側方柱：下段大理石、上段紅磚
      for (const sg of [-1, 1]) {
        const r = rectAt(...xz(sg * (HW - TW), DEPTH / 2), u, n, TW, DEPTH / 2 + 0.02);
        block(mar, r, footY, F(2.45), 0.02);
        block(brk, r, F(2.45), wallTop + 0.12, 0.02);
      }
      const gw = HW - 2 * TW; // 中間段半寬
      const gface = (y0: number, y1: number, bb: number, cols: number) => {
        quad(glass, [P(-gw, bb, y0), P(gw, bb, y0), P(gw, bb, y1), P(-gw, bb, y1)], [n[0], 0, n[1]]);
        for (let k = 1; k < cols; k++) { const a = -gw + (2 * gw * k) / cols; tube(gr, P(a, bb + 0.008, y0), P(a, bb + 0.008, y1), 0.008, 0.008, 4); }
        for (let y = y0 + 0.12; y < y1 - 0.05; y += 0.12) tube(gr, P(-gw, bb + 0.008, y), P(gw, bb + 0.008, y), 0.006, 0.006, 4);
      };
      // 一、二樓整面玻璃帷幕
      gface(F(0) + 0.22, F(2) - 0.02, 0.14, 10);
      // 正中凸出的大理石門框
      const dw = 0.2, dh = F(1.05), dd = 0.12;
      block(mar, rectAt(...xz(-dw - 0.035, 0.14 + dd / 2), u, n, 0.035, dd / 2), F(0) + 0.2, dh, 0.008);
      block(mar, rectAt(...xz(dw + 0.035, 0.14 + dd / 2), u, n, 0.035, dd / 2), F(0) + 0.2, dh, 0.008);
      block(mar, rectAt(...xz(0, 0.14 + dd / 2), u, n, dw + 0.07, dd / 2), dh, dh + 0.06, 0.008);
      // 二樓頂的大理石橫樑（字牌另外畫，見 MGMT_SIGN）
      block(mar, rectAt(...xz(0, DEPTH / 2 + 0.02), u, n, HW - 0.02, DEPTH / 2 + 0.02), F(2), F(2.45), 0.02);
      MGMT_SIGN = { pos: P(0, DEPTH + 0.045, F(2.22)), yaw: Math.atan2(n[0], n[1]), w: gw * 2 * 1.05, h: F(2.4) - F(2.04) };
      // 三樓玻璃帷幕＋正中往外凸的斜面玻璃窗
      gface(F(2.45), F(3.2), 0.1, 8);
      const bw = 0.32, bo = 0.14;
      for (const sg of [-1, 1]) quad(glass, [P(sg * bw, 0.11, F(2.5)), P(0, 0.11 + bo, F(2.5)), P(0, 0.11 + bo, F(3.15)), P(sg * bw, 0.11, F(3.15))], [n[0], 0, n[1]]);
      block(mar, rectAt(...xz(0, DEPTH / 2), u, n, gw, DEPTH / 2), F(3.2), F(3.3), 0.01);
      // 四樓以上：紅磚＋一道內凹陽台（深色）＋欄杆
      block(brk, rectAt(...xz(0, 0.04), u, n, gw, 0.06), F(3.3), wallTop, 0.01);
      quad(A('shadow'), [P(-gw * 0.9, 0.105, F(3.4)), P(gw * 0.9, 0.105, F(3.4)), P(gw * 0.9, 0.105, F(3.85)), P(-gw * 0.9, 0.105, F(3.85))], [n[0], 0, n[1]]);
      tube(gr, P(-gw * 0.9, 0.12, F(3.55)), P(gw * 0.9, 0.12, F(3.55)), 0.01, 0.01, 4);
      block(mar, rectAt(...xz(0, DEPTH / 2), u, n, HW + 0.04, DEPTH / 2 + 0.05), wallTop - 0.02, wallTop + 0.16, 0.03);
      // 門
      const dp = xz(0, 0.06);
      doors.push(dp[0], baseY + 0.22, dp[1], Math.atan2(n[0], n[1]), bi);
      // 台階（大理石灰）
      for (let k = 0; k < 4; k++) block(gr, rectAt(...xz(0, DEPTH + 0.06 + k * 0.12), u, n, HW + 0.25, 0.065), footY, baseY + 0.2 - k * 0.055, 0.01);
      // 米色瓷磚廣場：從台階下順著地形往下鋪到勵學坡（貼地、一格一格切）
      const b0 = DEPTH + 0.55, b1 = DEPTH + 3.2, AW = 1.7;
      const NA = 8, NB = 14;
      const tile = A('plaza:beige');
      const yAt = (a: number, bb: number) => { const q = xz(a, bb); return (groundY(g, q[0] / M, q[1] / M) ?? baseY) + 0.05; };
      for (let i = 0; i < NA; i++) for (let k = 0; k < NB; k++) {
        const a0 = -AW + (2 * AW * i) / NA, a1 = -AW + (2 * AW * (i + 1)) / NA;
        const c0 = b0 + ((b1 - b0) * k) / NB, c1 = b0 + ((b1 - b0) * (k + 1)) / NB;
        const v = [P(a0, c0, yAt(a0, c0)), P(a1, c0, yAt(a1, c0)), P(a1, c1, yAt(a1, c1)), P(a0, c1, yAt(a0, c1))];
        quad(tile, v, [0, 1, 0]);
      }
      // 廣場兩側路緣
      for (const sg of [-1, 1]) for (let k = 0; k < NB; k++) {
        const c0 = b0 + ((b1 - b0) * k) / NB, c1 = b0 + ((b1 - b0) * (k + 1)) / NB;
        tube(gr, P(sg * AW, c0, yAt(sg * AW, c0) + 0.01), P(sg * AW, c1, yAt(sg * AW, c1) + 0.01), 0.02, 0.02, 4);
      }
      return wallTop + 0.16;
    }

    /**
     * 管理學院中庭側中間那一段（2026-12-08 使用者附照片）：牆是平的，一～四樓是一整片方格玻璃帷幕（略凸出牆面、外框灰白），五樓才是一般窗戶。
     */
    function mgmtCurtain(at: [number, number]) {
      const fe = frontEdge(poly, at[0], at[1]);
      const u = fe.u, n = fe.n;
      const P = (a: number, bb: number, y: number): V3 => [fe.x + u[0] * a + n[0] * bb, y, fe.z + u[1] * a + n[1] * bb];
      const HW = 0.42, OUT = 0.07;
      const y0 = baseY + 0.08, y1 = baseY + 4 * FLOOR_H - 0.04;
      const frame = A('trim');
      // 外框（左右直框＋上下橫框），略凸出牆面
      for (const s of [-1, 1]) block(frame, rectAt(fe.x + u[0] * s * HW + n[0] * OUT / 2, fe.z + u[1] * s * HW + n[1] * OUT / 2, u, n, 0.035, OUT / 2 + 0.01), y0, y1, 0.01);
      block(frame, rectAt(fe.x + n[0] * OUT / 2, fe.z + n[1] * OUT / 2, u, n, HW + 0.035, OUT / 2 + 0.01), y1, y1 + 0.06, 0.01);
      // 玻璃面
      quad(A('glass'), [P(-HW, OUT, y0), P(HW, OUT, y0), P(HW, OUT, y1), P(-HW, OUT, y1)], [n[0], 0, n[1]]);
      // 方格分隔：直的 6 格、橫的每層 3 格
      const NC = 6;
      for (let i = 1; i < NC; i++) { const a = -HW + (2 * HW * i) / NC; tube(frame, P(a, OUT + 0.008, y0), P(a, OUT + 0.008, y1), 0.008, 0.008, 4); }
      const NR = 12;
      for (let j = 1; j < NR; j++) { const y = y0 + ((y1 - y0) * j) / NR; tube(frame, P(-HW, OUT + 0.008, y), P(HW, OUT + 0.008, y), 0.008, 0.008, 4); }
    }

    /** 多邊形每個頂點：是不是凸角、兩側邊長 */
    function corners(p: P2[]) {
      const sg = Math.sign(signedArea(p));
      return p.map((v, i) => {
        const a = p[(i + p.length - 1) % p.length], c = p[(i + 1) % p.length];
        const cr = (v[0] - a[0]) * (c[1] - v[1]) - (v[1] - a[1]) * (c[0] - v[0]);
        return { v, a, c, convex: cr * sg > 0, la: Math.hypot(v[0] - a[0], v[1] - a[1]), lc: Math.hypot(c[0] - v[0], c[1] - v[1]) };
      });
    }

    /** 科技一～四館：淺灰金屬屋頂＋整片太陽能板；每一翼的端頭兩角是凸出屋頂的方形樓梯塔（紅磚、白色壓頂） */
    function techRoof() {
      // 空拍＋近照（2026-12-08）：頂樓上面是一座架空的鐵皮屋頂（細鋼柱撐著、四面通透），屋頂上鋪太陽能板；
      // 每一翼的端頭是凸出屋頂的紅磚樓梯塔，塔頂是小小的雙坡尖頂
      const y = wallTop + 0.4;
      const post = A('band:grey');
      for (let e = 0; e < poly.length; e++) {
        const [ax, az] = poly[e], [bx, bz] = poly[(e + 1) % poly.length];
        const L = Math.hypot(bx - ax, bz - az);
        const n = Math.max(1, Math.round(L / 0.9));
        for (let k = 0; k < n; k++) {
          const t = k / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t;
          tube(post, [x, wallTop + 0.03, z], [x, y, z], 0.018, 0.018, 4);
        }
      }
      const over = offsetPoly(poly, 0.12);
      sweep(A('roof:metal'), over, [[0, y - 0.03, 1, -0.3], [0, y + 0.03, 1, 0.3]]);
      capPoly(A('roof:metal'), over, y + 0.03);
      capPoly(A('roof:metal'), over, y - 0.03, false);
      solarRoof(offsetPoly(poly, -0.05), y + 0.06); // 科技館、學生餐廳的鐵皮屋頂上都鋪太陽能板（2026-12-09 使用者）
      let t = y + 0.12;
      for (const k of isTech ? corners(rawPoly) : []) {
        if (!k.convex || Math.min(k.la, k.lc) > 2.4 || Math.min(k.la, k.lc) < 0.6) continue;
        const ux = (k.c[0] - k.v[0]) / k.lc, uz = (k.c[1] - k.v[1]) / k.lc;
        const bx = (k.a[0] - k.v[0]) / k.la, bz = (k.a[1] - k.v[1]) / k.la;
        const S = 0.26;
        const cx = k.v[0] + (ux + bx) * S, cz = k.v[1] + (uz + bz) * S;
        const uu: P2 = [ux, uz], nn: P2 = [-uz, ux];
        const r = rectAt(cx, cz, uu, nn, S + 0.02, S + 0.02);
        const tt = wallTop + 0.7;
        block(A(wall), r, wallTop - 0.1, tt, 0.02);
        // 雙坡尖頂（灰色）
        const h = 0.22, W = S + 0.06;
        const Q = (a: number, b: number, yy: number): V3 => [cx + uu[0] * a + nn[0] * b, yy, cz + uu[1] * a + nn[1] * b];
        const roof = A('roof:slate');
        quad(roof, [Q(-W, -W, tt), Q(W, -W, tt), Q(W, 0, tt + h), Q(-W, 0, tt + h)], [-nn[0] * 0.7, 0.7, -nn[1] * 0.7]);
        quad(roof, [Q(W, W, tt), Q(-W, W, tt), Q(-W, 0, tt + h), Q(W, 0, tt + h)], [nn[0] * 0.7, 0.7, nn[1] * 0.7]);
        tri(A(wall), [Q(-S - 0.02, -S - 0.02, tt), Q(-S - 0.02, 0, tt + h - 0.02), Q(-S - 0.02, S + 0.02, tt)], false, [-uu[0], 0, -uu[1]]);
        tri(A(wall), [Q(S + 0.02, S + 0.02, tt), Q(S + 0.02, 0, tt + h - 0.02), Q(S + 0.02, -S - 0.02, tt)], false, [uu[0], 0, uu[1]]);
        t = Math.max(t, tt + h);
      }
      return t;
    }

    /** 階梯狀的白色馬頭牆（灰瓦壓頂）：每一翼的端牆（邊長 0.9～2.8）從 y 往上一階一階疊 */
    function mahouWalls(y: number, steps: number[]) {
      let t = y + 0.1;
      for (let e = 0; e < poly.length; e++) {
        const [ax, az] = poly[e], [bx, bz] = poly[(e + 1) % poly.length];
        const L = Math.hypot(bx - ax, bz - az);
        if (L < 0.9 || L > 2.8) continue;
        const ux = (bx - ax) / L, uz = (bz - az) / L;
        const nx = uz, nz = -ux; // 朝外
        for (let i = 0; i < steps.length; i++) {
          const t0 = (i / steps.length) * L, t1 = ((i + 1) / steps.length) * L, h = steps[i];
          const cx = ax + ux * (t0 + t1) / 2 - nx * 0.06, cz = az + uz * (t0 + t1) / 2 - nz * 0.06;
          const r = rectAt(cx, cz, [ux, uz], [nx, nz], (t1 - t0) / 2 + 0.005, 0.06);
          block(A('wall:white'), r, y - 0.05, y + h, 0.01);
          block(A('brick:paving'), offsetPoly(r, 0.035), y + h, y + h + 0.05, 0.015); // 近照：壓頂是紅褐色磚
          t = Math.max(t, y + h + 0.05);
        }
      }
      return t;
    }

    /** 圖資大樓屋頂（空拍）：四周凸角一座座方形小塔（四面開口、平頂），屋頂中間一群白色衛星天線 */
    function libraryRoof() {
      const y = wallTop + 0.03;
      let t = y;
      const stone = A('wall:stone');
      for (const k of corners(rawPoly)) {
        if (!k.convex || Math.min(k.la, k.lc) < 0.5) continue;
        const ux = (k.c[0] - k.v[0]) / k.lc, uz = (k.c[1] - k.v[1]) / k.lc;
        const bx = (k.a[0] - k.v[0]) / k.la, bz = (k.a[1] - k.v[1]) / k.la;
        const S = 0.22, H = 0.55;
        const cx = k.v[0] + (ux + bx) * (S + 0.05), cz = k.v[1] + (uz + bz) * (S + 0.05);
        const uu: P2 = [ux, uz], nn: P2 = [-uz, ux];
        // 四根角柱＋平頂（中間空的，看起來像開口的小亭）
        for (const [sa, sb] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          block(stone, rectAt(cx + (ux * sa + nn[0] * sb) * (S - 0.05), cz + (uz * sa + nn[1] * sb) * (S - 0.05), uu, nn, 0.05, 0.05), y - 0.05, y + H, 0.01);
        }
        block(stone, rectAt(cx, cz, uu, nn, S + 0.03, S + 0.03), y + H, y + H + 0.08, 0.02);
        t = Math.max(t, y + H + 0.08);
      }
      // 後側（西，靠機車道；2026-12-08 街景）：一樓是灰粉紅牆；兩端各一座凸出來的方形樓梯塔，
      // 上段灰、下段兩層灰粉紅，每層一個小窄窗，塔頂比主體高半層
      for (let e = 0; e < poly.length; e++) {
        const [ax, az] = poly[e], [bx, bz] = poly[(e + 1) % poly.length];
        const L = Math.hypot(bx - ax, bz - az);
        if (L < 0.4) continue;
        const ex = (bx - ax) / L, ez = (bz - az) / L, nx = ez, nz = -ex;
        if (nx > -0.75) continue;
        const o = 0.003;
        quad(A('wall:rose'), [[ax + nx * o, baseY + 0.22, az + nz * o], [bx + nx * o, baseY + 0.22, bz + nz * o], [bx + nx * o, baseY + FLOOR_H, bz + nz * o], [ax + nx * o, baseY + FLOOR_H, az + nz * o]], [nx, 0, nz]);
      }
      for (const [ox, oz] of [[-367, -91], [-361.5, -140]] as const) {
        const [tx, tz] = tf(ox, oz);
        const uu: P2 = [1, 0], nn: P2 = [0, 1];
        const S = 0.42, tt = wallTop + 0.5 * FLOOR_H;
        block(A('wall:greystone'), rectAt(tx, tz, uu, nn, S, S), footY, tt, 0.02);
        block(A('wall:rose'), rectAt(tx, tz, uu, nn, S + 0.006, S + 0.006), footY, baseY + 2 * FLOOR_H, 0.02);
        block(A('trim'), rectAt(tx, tz, uu, nn, S + 0.03, S + 0.03), tt, tt + 0.05, 0.01);
        for (let f = 0; f < floors; f++) {
          const y = baseY + (f + 0.35) * FLOOR_H;
          quad(A('glass'), [[tx - S - 0.012, y, tz - 0.05], [tx - S - 0.012, y, tz + 0.05], [tx - S - 0.012, y + 0.3 * FLOOR_H, tz + 0.05], [tx - S - 0.012, y + 0.3 * FLOOR_H, tz - 0.05]], [-1, 0, 0]);
        }
        t = Math.max(t, tt + 0.05);
      }
      const [cx, cz] = centroid(poly);
      // 衛星接收器（2026-12-09 使用者：空拍看得出來）：兩排共 6 座，Q 版放大；灰色平台＋深灰支架＋白色碟面，
      // 碟面朝南上方（台灣看同步衛星），白碟放在米白屋頂上看不出來，所以墊一塊灰色平台
      const dish = A('wall:white'), stand = A('band:grey'), leg = A('pole');
      // 屋頂正中央有一間機房（半寬 0.55×0.4）、四周凸角有方形小塔：先排好六座碟子的位置，
      // 每座（半徑 0.24）都要離機房與小塔夠遠、在屋頂內，再照碟子的範圍鋪灰色平台
      const DX = 0.62, DZ = 0.66;
      const towers: P2[] = [];
      for (const k of corners(rawPoly)) {
        if (!k.convex || Math.min(k.la, k.lc) < 0.5) continue;
        const ux = (k.c[0] - k.v[0]) / k.lc, uz = (k.c[1] - k.v[1]) / k.lc, bx = (k.a[0] - k.v[0]) / k.la, bz = (k.a[1] - k.v[1]) / k.la;
        towers.push([k.v[0] + (ux + bx) * 0.27, k.v[1] + (uz + bz) * 0.27]);
      }
      const okAt = (x: number, z: number) => Math.hypot(x - cx, z - cz) > 0.75 + 0.24 + 0.15
        && towers.every(([tx, tz]) => Math.hypot(x - tx, z - tz) > 0.35 + 0.24 + 0.2)
        && pointInPoly(x, z, offsetPoly(poly, -0.35));
      let spots: P2[] = [];
      for (const [ox, oz] of [[cx, cz + 1.5], [cx - 0.3, cz + 1.5], [cx + 0.3, cz + 1.5], [cx, cz - 1.5], [cx, cz + 1.8], [cx, cz - 1.8]] as const) {
        const ss: P2[] = [];
        for (let i = 0; i < 6; i++) ss.push([ox + ((i % 3) - 1) * DX, oz + (Math.floor(i / 3) - 0.5) * DZ]);
        if (ss.every(([x, z]) => okAt(x, z))) { spots = ss; break; }
      }
      if (spots.length) {
        const xs = spots.map((p) => p[0]), zs = spots.map((p) => p[1]);
        const px = (Math.min(...xs) + Math.max(...xs)) / 2, pz = (Math.min(...zs) + Math.max(...zs)) / 2;
        block(stand, rectAt(px, pz, [1, 0], [0, 1], (Math.max(...xs) - Math.min(...xs)) / 2 + 0.36, (Math.max(...zs) - Math.min(...zs)) / 2 + 0.36), y - 0.02, y + 0.04, 0.02);
      }
      for (const [x, z] of spots) {
        tube(leg, [x, y + 0.04, z], [x, y + 0.16, z], 0.025, 0.025, 6);
        tube(dish, [x, y + 0.13, z - 0.02], [x, y + 0.3, z + 0.08], 0.05, 0.24, 14);
        tube(leg, [x, y + 0.24, z + 0.03], [x, y + 0.34, z + 0.1], 0.012, 0.012, 4);
        t = Math.max(t, y + 0.34);
      }
      return t;
    }

    /**
     * 教育學院、綜合教學大樓：下面兩層紅磚、上面白牆；平屋頂鋪太陽能板；每一翼的端牆是一道階梯狀的白色馬頭牆（灰瓦壓頂）。
     * 教育學院另外在北端加一座兩層樓的紅磚圓筒（平屋頂、白色簷口）。
     */
    function eduRoof() {
      sweep(A('wall:coral'), poly, [[0.003, baseY + 0.22, 1, 0], [0.003, baseY + 2 * FLOOR_H - 0.03, 1, 0]]);
      const y = wallTop + 0.03;
      solarRoof(offsetPoly(poly, -0.15), y + 0.03);
      const t = mahouWalls(y, [0.2, 0.36, 0.52, 0.36, 0.2]);
      if (isEdu) {
        const N = 32, ring: P2[] = [];
        for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2; ring.push([DRUM.c[0] + Math.cos(a) * DRUM.r, DRUM.c[1] + Math.sin(a) * DRUM.r]); }
        if (signedArea(ring) < 0) ring.reverse();
        const dTop = baseY + 2 * FLOOR_H + 0.2;
        sweep(A('trim'), ring, [[0.05, footY, 1, 0], [0.05, baseY + 0.15, 1, 0], [0, baseY + 0.2, 0.2, 1]]);
        sweep(A('wall:coral'), ring, [[0, baseY + 0.2, 1, 0], [0, dTop, 1, 0]]);
        sweep(A('trim'), ring, [[0, dTop, 1, -0.2], [0.06, dTop + 0.04, 1, 0], [0.04, dTop + 0.1, 0.5, 1], [-0.12, dTop + 0.1, 0, 1]]);
        capPoly(A('roof:slate'), offsetPoly(ring, -0.1), dTop + 0.04);
      }
      return t;
    }

    /**
     * 體育健康中心的大弧形金屬屋頂（空拍：主館是一片往兩端彎下來的淺灰金屬屋頂，上面一條條太陽能板，端部一道白色弧形簷）。
     * rect：主館範圍（OSM 公尺 x0..x1、z0..z1）；弧線跨長邊。
     */
    function gymVault(x0: number, x1: number, z0: number, z1: number, archAlongX: boolean) {
      const [ax, az] = tf(x0, z0), [bx, bz] = tf(x1, z1);
      const longX = archAlongX; // true：弧線沿 x 方向彎（屋脊沿 z）
      const cx = (ax + bx) / 2, cz = (az + bz) / 2;
      const span = (longX ? Math.abs(bx - ax) : Math.abs(bz - az)) / 2, len = (longX ? Math.abs(bz - az) : Math.abs(bx - ax)) / 2;
      const u: P2 = longX ? [1, 0] : [0, 1], v: P2 = longX ? [0, 1] : [1, 0];
      const y0 = wallTop + 0.03, rise = Math.min(1.1, span * 0.2);
      const Y = (t: number) => y0 + rise * (1 - t * t);
      const pt = (t: number, s: number, dy = 0): V3 => [cx + u[0] * t * span + v[0] * s * len, Y(t) + dy, cz + u[1] * t * span + v[1] * s * len];
      const metal = A('roof:metal');
      const NT = 24;
      // 屋面（上下兩面，有厚度）
      for (let i = 0; i < NT; i++) {
        const t0 = -1 + (2 * i) / NT, t1 = -1 + (2 * (i + 1)) / NT;
        const tm = (t0 + t1) / 2, slope = (-2 * rise * tm) / span;
        const nl = Math.hypot(slope, 1);
        const nUp: V3 = [(-slope * u[0]) / nl, 1 / nl, (-slope * u[1]) / nl];
        quad(metal, [pt(t0, -1.04), pt(t1, -1.04), pt(t1, 1.04), pt(t0, 1.04)], nUp);
        quad(metal, [pt(t0, -1.04, -0.06), pt(t1, -1.04, -0.06), pt(t1, 1.04, -0.06), pt(t0, 1.04, -0.06)], [-nUp[0], -nUp[1], -nUp[2]]);
      }
      // 兩端：白色弧形簷＋弧形山牆（牆色）
      for (const s of [-1, 1]) {
        for (let i = 0; i < NT; i++) {
          const t0 = -1 + (2 * i) / NT, t1 = -1 + (2 * (i + 1)) / NT;
          tube(A('trim'), pt(t0, s * 1.05, -0.03), pt(t1, s * 1.05, -0.03), 0.06, 0.06, 6);
          tri(A(wall), [pt(t0, s * 0.99, -0.05), pt(t1, s * 0.99, -0.05), [pt(t0, s * 0.99)[0], y0, pt(t0, s * 0.99)[2]]], false, [v[0] * s, 0, v[1] * s]);
          tri(A(wall), [pt(t1, s * 0.99, -0.05), [pt(t1, s * 0.99)[0], y0, pt(t1, s * 0.99)[2]], [pt(t0, s * 0.99)[0], y0, pt(t0, s * 0.99)[2]]], false, [v[0] * s, 0, v[1] * s]);
        }
      }
      // 空拍：主館屋頂是素面的淺灰金屬板（沒有太陽能板）
      // 鐵皮浪板：沿弧線方向一條條細肋
      const NR = Math.max(6, Math.round((2 * len) / 0.28));
      for (let r = 0; r <= NR; r++) {
        const sv = -1 + (2 * r) / NR;
        for (let i = 0; i < NT; i += 2) {
          const t0 = -1 + (2 * i) / NT, t1 = -1 + (2 * Math.min(NT, i + 2)) / NT;
          tube(A('band:grey'), pt(t0, sv, 0.012), pt(t1, sv, 0.012), 0.012, 0.012, 3);
        }
      }
      return y0 + rise + 0.05;
    }

    // 圖資大樓、管理學院、體育健康中心、學生活動中心是平屋頂（行政大樓兩翼是灰藍瓦屋頂，照使用者附的正面照片）（街景、空拍）；其他照 OSM
    /**
     * 學人會館屋頂（2026-12-09 使用者附空拍：「屋頂往兩側斜的，且有太陽能板」）：L 形三段，各一個雙坡屋頂，
     * 兩面斜坡鋪滿一格一格的太陽能板。西翼南北向（屋脊南北）、南翼分東西兩段（屋脊東西）。r＝地圖公尺 [x0, z0, x1, z1]。
     */
    function guestRoof(y0: number): number {
      // 大樓本身斜了約 6 度（南翼的牆 (450,138)→(486,142)）：屋頂在跟牆對齊的 (u, v) 座標裡畫，r＝[u0, v0, u1, v1]
      const TH = Math.atan2(4, 36), cT = Math.cos(TH), sT = Math.sin(TH);
      const wings: Array<{ r: [number, number, number, number]; ridgeX: boolean }> = [
        { r: [443.2, 45.6, 462.5, 95], ridgeX: false },
        { r: [452.2, 87.8, 498.7, 105], ridgeX: true },
        { r: [498.7, 82.1, 532.7, 99], ridgeX: true },
      ];
      const pv = A('pv'), slate = A('roof:slate'), wallK = A('wall:greystone');
      let hi = y0;
      for (const { r, ridgeX } of wings) {
        const O = 0.06; // 屋簷伸出
        const x0 = r[0] * M - O, z0 = r[1] * M - O, x1 = r[2] * M + O, z1 = r[3] * M + O; // (u, v)，場景單位
        // 局部：a＝沿屋脊、b＝橫跨（0～w）；P(a, b, h) 轉回場景座標
        const len = ridgeX ? x1 - x0 : z1 - z0, w = ridgeX ? z1 - z0 : x1 - x0;
        const rise = Math.min(0.42, w * 0.22);
        const P = (a: number, bb: number, h: number): V3 => {
          const u = ridgeX ? x0 + a : x0 + bb, v = ridgeX ? z0 + bb : z0 + a;
          return [u * cT - v * sT, h, u * sT + v * cT];
        };
        const yE = y0 + 0.02, yR = yE + rise;
        // 兩片斜屋面（灰）、兩端山牆（三角形，牆色）
        plate(slate, [P(0, 0, yE), P(len, 0, yE), P(len, w / 2, yR), P(0, w / 2, yR)], 0.04);
        plate(slate, [P(0, w, yE), P(0, w / 2, yR), P(len, w / 2, yR), P(len, w, yE)], 0.04);
        for (const a of [O, len - O]) plate(wallK, [P(a, O, y0 - 0.01), P(a, w - O, y0 - 0.01), P(a, w / 2, yR - 0.03), P(a, w / 2, yR - 0.03)], 0.03);
        // 太陽能板：每面斜坡排成一格一格，貼在屋面上方一點點
        const PW = 0.3, PD = 0.2, G = 0.035, lift = 0.035;
        const n = Math.floor((len - 0.2) / (PW + G)), a0 = (len - n * (PW + G) + G) / 2;
        const half = w / 2 - 0.08, m = Math.floor((half - 0.06) / (PD + G));
        for (const side of [0, 1]) for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
          const a = a0 + i * (PW + G);
          const t0 = 0.06 + j * (PD + G), t1 = t0 + PD; // 從屋簷往屋脊量
          const bb = (t: number) => (side === 0 ? t : w - t), hh = (t: number) => yE + (rise * t) / (w / 2) + lift;
          const c: V3[] = [P(a, bb(t0), hh(t0)), P(a + PW, bb(t0), hh(t0)), P(a + PW, bb(t1), hh(t1)), P(a, bb(t1), hh(t1))];
          plate(pv, side === 0 ? c : [c[1], c[0], c[3], c[2]], 0.015);
        }
        hi = Math.max(hi, yR);
      }
      return hi;
    }
    if (isGuest) top = guestRoof(top);
    else if (!isLib && !isMgmt && !isGym && !isSAC && !isTech && !isEduGroup && !isCafe && !isGrad && (b.roof === 'hip' || b.roof === 'gable')) top = tiledRoof(poly, top, b.style === 'gym' ? 5 : small ? 3 : 4, 0.15, roofTone, bi);
    else if (b.style !== 'utility') {
      // 平屋頂：奶油白女兒牆（圓頂）
      const inner = offsetPoly(poly, 0.06);
      sweep(A('trim'), inner, [[0, top, 1, 0], [0, top + 0.12, 1, 0], [-0.03, top + 0.16, 0.4, 1], [-0.07, top + 0.12, -1, 0.3]]);
      top += 0.16;
    }
    if (isTech || isCafe) top = Math.max(top, techRoof());
    if (isCafe) {
      // 學生餐廳本體（2026-12-08 使用者：裡面那棟 L 型、有騎樓、一樓內縮）：每一面一樓前面一排紅磚方柱，
      // 二樓樓板往外挑出蓋住騎樓，一樓牆面退在柱子後面（暗）；靠中庭廣場那一面入口上方「好食森林」白色鋸齒招牌＋紅磚三角山牆
      const D = 0.32, yF = baseY + FLOOR_H;
      const [qx, qz] = [-347 * M, 86 * M];
      let bestE = -1, bestD = Infinity;
      for (let e = 0; e < poly.length; e++) {
        const [ax, az] = poly[e], [bx, bz] = poly[(e + 1) % poly.length];
        const L = Math.hypot(bx - ax, bz - az);
        if (L < 1.2) continue;
        const ex = (bx - ax) / L, ez = (bz - az) / L, nx = ez, nz = -ex;
        // 一樓退縮：牆面前貼一片暗色
        quad(A('shadow'), [[ax + nx * 0.006, baseY + 0.22, az + nz * 0.006], [bx + nx * 0.006, baseY + 0.22, bz + nz * 0.006], [bx + nx * 0.006, yF - 0.06, bz + nz * 0.006], [ax + nx * 0.006, yF - 0.06, az + nz * 0.006]], [nx, 0, nz]);
        // 挑出的樓板
        block(A('trim'), rectAt((ax + bx) / 2 + nx * D / 2, (az + bz) / 2 + nz * D / 2, [ex, ez], [nx, nz], L / 2, D / 2 + 0.01), yF - 0.06, yF + 0.04, 0.01);
        quad(A('plaza:beige'), [[ax + nx * D, baseY + 0.2, az + nz * D], [bx + nx * D, baseY + 0.2, bz + nz * D], [bx, baseY + 0.2, bz], [ax, baseY + 0.2, az]], [0, 1, 0]);
        const n = Math.max(1, Math.round(L / 0.55));
        for (let k = 0; k <= n; k++) {
          const t = k / n, x = ax + (bx - ax) * t + nx * (D - 0.06), z = az + (bz - az) * t + nz * (D - 0.06);
          block(A('wall:coral'), rectAt(x, z, [ex, ez], [nx, nz], 0.05, 0.05), footY, yF - 0.06, 0.01);
        }
        const dm = Math.hypot((ax + bx) / 2 - qx, (az + bz) / 2 - qz);
        if (L > 2 && dm < bestD) { bestD = dm; bestE = e; }
      }
      if (bestE >= 0) {
        const [ax, az] = poly[bestE], [bx, bz] = poly[(bestE + 1) % poly.length];
        const L = Math.hypot(bx - ax, bz - az), ex = (bx - ax) / L, ez = (bz - az) / L, nx = ez, nz = -ex;
        const mx = (ax + bx) / 2 + nx * (D + 0.02), mz = (az + bz) / 2 + nz * (D + 0.02);
        const P3 = (a: number, y: number, o = 0): V3 => [mx + ex * a + nx * o, y, mz + ez * a + nz * o];
        const y0 = yF + 0.04, W = 0.32;
        for (let i = -2; i < 2; i++) {
          const a0 = i * W, a1 = a0 + W, am = a0 + W / 2, h = i % 2 === 0 ? 0.3 : 0.22;
          tri(A('wall:coral'), [P3(a0, y0), P3(a1, y0), P3(am, y0 + h)], false, [nx, 0, nz]);
          tube(A('wall:white'), P3(a0, y0, 0.01), P3(am, y0 + h, 0.01), 0.014, 0.014, 4);
          tube(A('wall:white'), P3(am, y0 + h, 0.01), P3(a1, y0, 0.01), 0.014, 0.014, 4);
        }
        tube(A('wall:white'), P3(-2 * W - 0.05, y0, 0.01), P3(2 * W + 0.05, y0, 0.01), 0.016, 0.016, 4);
      }
    }
    if (isGrad) {
      // 研究生宿舍（2026-12-09 使用者附街景重劃）：米黃牆、灰色壁柱與樓板帶、每層黑色欄杆陽台；
      // 一樓外圍一圈灰色花崗石矮牆；入口朝兩棟之間的廣場／機車道：花崗石門框＋玻璃門、門前灰白棋盤格鋪面；
      // 入口旁一座灰色樓梯塔（每層一片花磚鏤空牆），屋頂上一間灰色雙坡頂的機房小屋；平屋頂、灰色深出簷
      sweep(A('wall:granite'), poly, [[0.012, footY, 1, 0], [0.012, baseY + FLOOR_H * 0.75, 1, 0], [0, baseY + FLOOR_H * 0.75 + 0.03, 0.2, 1]]);
      sweep(A('band:grey'), offsetPoly(poly, 0.1), [[0, wallTop - 0.04, 1, -0.3], [0.08, wallTop + 0.02, 1, 0], [0.08, wallTop + 0.08, 0.3, 1], [0, wallTop + 0.1, 0, 1]]);
      // 灰色壁柱：每兩個開間一根
      for (let e = 0; e < poly.length; e++) {
        const [ax, az] = poly[e], [bx, bz] = poly[(e + 1) % poly.length];
        const L = Math.hypot(bx - ax, bz - az), bays = baysOf(e, L);
        if (bays < 2) continue;
        const ex = (bx - ax) / L, ez = (bz - az) / L, nx = ez, nz = -ex;
        for (let k = 0; k <= bays; k += 2) {
          const t = tOf(e, k, bays, L), x = ax + (bx - ax) * t + nx * 0.03, z = az + (bz - az) * t + nz * 0.03;
          block(A('band:grey'), rectAt(x, z, [ex, ez], [nx, nz], 0.05, 0.04), baseY + FLOOR_H * 0.75, wallTop, 0.01);
        }
      }
      // 入口所在的牆（OSM 公尺）：男研在北面（朝廣場）、女研在西面（朝機車道與廣場）；t：入口在這面牆上的位置
      const doorWall: Record<string, [P2, P2, number]> = { 男研究生宿舍: [[-472, 508.9], [-427.8, 505.2], 0.45], 女研究生宿舍: [[-415.6, 491.8], [-419, 447.4], 0.45] };
      const dwl = b.floorsDelta ? undefined : doorWall[name];
      if (dwl) {
        const [p0, p1] = [tf(...dwl[0]), tf(...dwl[1])];
        const L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
        const u: P2 = [(p1[0] - p0[0]) / L, (p1[1] - p0[1]) / L];
        const [ccx, ccz] = centroid(poly);
        let n: P2 = [u[1], -u[0]];
        const mx0 = (p0[0] + p1[0]) / 2, mz0 = (p0[1] + p1[1]) / 2;
        if ((mx0 - ccx) * n[0] + (mz0 - ccz) * n[1] < 0) n = [-n[0], -n[1]];
        const mx = p0[0] + u[0] * L * dwl[2], mz = p0[1] + u[1] * L * dwl[2];
        const at = (a: number, b2: number): [number, number] => [mx + u[0] * a + n[0] * b2, mz + u[1] * a + n[1] * b2];
        const P3 = (a: number, b2: number, y: number): V3 => { const q = at(a, b2); return [q[0], y, q[1]]; };
        const dw = 0.4, dh = FLOOR_H * 0.78, eY = baseY + FLOOR_H; // 入口在門口那側的地面＝二樓（B1 在下面，被墊高的地面擋住）
        // 花崗石門框（凸出一點）＋玻璃門＋上方雨庇
        block(A('wall:granite'), rectAt(...at(0, 0.08), u, n, dw + 0.5, 0.08), eY - 0.1, eY + FLOOR_H * 1.05, 0.01);
        quad(A('shadow'), [P3(-dw, 0.165, eY), P3(dw, 0.165, eY), P3(dw, 0.165, eY + dh), P3(-dw, 0.165, eY + dh)], [n[0], 0, n[1]]);
        quad(A('glass'), [P3(-dw + 0.04, 0.17, eY + 0.02), P3(dw - 0.04, 0.17, eY + 0.02), P3(dw - 0.04, 0.17, eY + dh - 0.06), P3(-dw + 0.04, 0.17, eY + dh - 0.06)], [n[0], 0, n[1]]);
        block(A('trim'), rectAt(...at(0, 0.35), u, n, dw + 0.1, 0.2), eY + dh + 0.01, eY + dh + 0.06, 0.01);
        // 門前棋盤格鋪面（灰、白交錯）
        const gyH = (a: number, b2: number) => { const q = at(a, b2); return (groundY(g, q[0] / M, q[1] / M) ?? baseY) + 0.03; };
        const CS = 0.45;
        for (let i = -3; i < 3; i++) for (let j = 0; j < 4; j++) {
          const a0 = i * CS, b0 = 0.2 + j * CS, y = Math.max(gyH(a0 + CS / 2, b0 + CS / 2), eY - 0.25);
          quad((i + j) % 2 ? A('band:grey') : A('roof:flat'), [P3(a0, b0, y), P3(a0 + CS, b0, y), P3(a0 + CS, b0 + CS, y), P3(a0, b0 + CS, y)], [0, 1, 0]);
        }
        // 樓梯塔（門右側、稍微凸出）：灰色，每層一片花磚鏤空牆；比主體高半層
        const ta = dw + 0.95, TS = 0.42, tT = wallTop + 0.45 * FLOOR_H;
        const tc = at(ta, 0.12);
        block(A('band:grey'), rectAt(...tc, u, n, TS, TS * 0.7), footY, tT, 0.02);
        block(A('trim'), rectAt(...tc, u, n, TS + 0.05, TS * 0.7 + 0.05), tT, tT + 0.05, 0.01);
        const off = 0.12 + TS * 0.7 + 0.006;
        for (let f = 1; f < floors; f++) {
          const y0 = baseY + f * FLOOR_H + 0.1, y1 = y0 + FLOOR_H * 0.7;
          for (let ii = 0; ii < 8; ii++) for (let jj = 0; jj < 6; jj++) {
            const a = ta - TS * 0.75 + (ii + 0.5) * (TS * 1.5 / 8), y = y0 + (jj + 0.5) * ((y1 - y0) / 6), r = 0.016;
            quad(A('shadow'), [P3(a - r, off, y - r), P3(a + r, off, y - r), P3(a + r, off, y + r), P3(a - r, off, y + r)], [n[0], 0, n[1]]);
          }
        }
        // 屋頂機房小屋：灰色，雙坡頂，正面一扇小窗
        const hc = at(ta - 0.2, -0.9), HW = 0.75, HD = 0.55, hy0 = wallTop + 0.03 + 0.15, hy1 = hy0 + FLOOR_H * 0.9, rh = 0.28;
        block(A('band:grey'), rectAt(...hc, u, n, HW, HD), hy0, hy1, 0.01);
        const H3 = (a: number, b2: number, y: number): V3 => [hc[0] + u[0] * a + n[0] * b2, y, hc[1] + u[1] * a + n[1] * b2];
        const R = A('wall:granite');
        quad(R, [H3(-HW - 0.08, -HD - 0.1, hy1), H3(HW + 0.08, -HD - 0.1, hy1), H3(HW + 0.08, 0, hy1 + rh), H3(-HW - 0.08, 0, hy1 + rh)], [-n[0] * 0.6, 0.8, -n[1] * 0.6]);
        quad(R, [H3(HW + 0.08, HD + 0.1, hy1), H3(-HW - 0.08, HD + 0.1, hy1), H3(-HW - 0.08, 0, hy1 + rh), H3(HW + 0.08, 0, hy1 + rh)], [n[0] * 0.6, 0.8, n[1] * 0.6]);
        for (const sg of [-1, 1]) tri(A('band:grey'), [H3(sg * HW, -HD, hy1), H3(sg * HW, 0, hy1 + rh - 0.02), H3(sg * HW, HD, hy1)], false, [u[0] * sg, 0, u[1] * sg]);
        quad(A('glass'), [H3(-0.08, HD + 0.005, hy0 + 0.25), H3(0.08, HD + 0.005, hy0 + 0.25), H3(0.08, HD + 0.005, hy0 + 0.45), H3(-0.08, HD + 0.005, hy0 + 0.45)], [n[0], 0, n[1]]);
        top = Math.max(top, hy1 + rh, tT + 0.05);
      }
    }
    if (isUgDorm) {
      // 太陽能板（2026-12-09 使用者：像管理學院那樣）：鋪在斜瓦屋頂最上面那一層平台上
      {
        const tiers = small ? 3 : 4, inr = signedArea(poly) / Math.max(1e-6, perimeter(poly));
        const step = Math.min(0.34, (0.85 * inr) / (tiers + 0.3));
        let inner = offsetPoly(poly, -0.16);
        for (let t = 1; t < tiers; t++) { const c = offsetPoly(poly, step * t - 0.16); if (!validInset(offsetPoly(poly, -0.16), c, 0.08)) break; inner = c; }
        solarRoof(inner, top + 0.02);
      }
      // 一樓紅磚
      sweep(A('wall:coral'), poly, [[0.003, baseY + 0.22, 1, 0], [0.003, baseY + FLOOR_H - 0.03, 1, 0]]);
      // 紅磚山牆小塔：挑幾個凸角，比屋簷高半層，雙坡灰瓦頂，山牆面一個圓窗
      const picked: P2[] = [];
      for (const k of corners(rawPoly)) {
        const m = Math.min(k.la, k.lc);
        if (!k.convex || m < 0.5 || m > 2.2 || picked.length >= 6) continue;
        if (picked.some(([x, z]) => Math.hypot(x - k.v[0], z - k.v[1]) < 3)) continue;
        picked.push(k.v);
        const ux = (k.c[0] - k.v[0]) / k.lc, uz = (k.c[1] - k.v[1]) / k.lc;
        const bx = (k.a[0] - k.v[0]) / k.la, bz = (k.a[1] - k.v[1]) / k.la;
        const S = 0.42;
        const cx = k.v[0] + (ux + bx) * (S - 0.02), cz = k.v[1] + (uz + bz) * (S - 0.02);
        const uu: P2 = [ux, uz], nn: P2 = [-uz, ux];
        const tt = wallTop + 0.95 * FLOOR_H;
        block(A('wall:coral'), rectAt(cx, cz, uu, nn, S, S), wallTop - FLOOR_H, tt, 0.02);
        const h = 0.3, W = S + 0.07;
        const Q = (a: number, b2: number, yy: number): V3 => [cx + uu[0] * a + nn[0] * b2, yy, cz + uu[1] * a + nn[1] * b2];
        const roof = A('roof:slate');
        quad(roof, [Q(-W, -W, tt), Q(W, -W, tt), Q(W, 0, tt + h), Q(-W, 0, tt + h)], [-nn[0] * 0.7, 0.7, -nn[1] * 0.7]);
        quad(roof, [Q(W, W, tt), Q(-W, W, tt), Q(-W, 0, tt + h), Q(W, 0, tt + h)], [nn[0] * 0.7, 0.7, nn[1] * 0.7]);
        for (const sg of [-1, 1]) {
          const e = sg * (S + 0.002);
          tri(A('wall:coral'), [Q(e, -S, tt), Q(e, 0, tt + h - 0.02), Q(e, S, tt)], false, [uu[0] * sg, 0, uu[1] * sg]);
          // 圓窗
          const N = 10, r = 0.08, yc = tt + 0.02;
          for (let i = 0; i < N; i++) {
            const t0 = (i / N) * Math.PI * 2, t1 = ((i + 1) / N) * Math.PI * 2;
            const e2 = sg * (S + 0.006);
            tri(A('glass'), [Q(e2, 0, yc), Q(e2, Math.cos(t0) * r, yc + Math.sin(t0) * r), Q(e2, Math.cos(t1) * r, yc + Math.sin(t1) * r)], false, [uu[0] * sg, 0, uu[1] * sg]);
          }
        }
        top = Math.max(top, tt + h);
      }
    }
    if (isEduGroup) top = Math.max(top, eduRoof());
    // 空拍：人文學院灰瓦斜屋頂的兩端也是一道道白色馬頭牆
    if (name === '人文學院') top = Math.max(top, mahouWalls(wallTop - 0.05, [0.55, 0.8, 1.05, 0.8, 0.55]));
    if (isLib) top = Math.max(top, libraryRoof());
    if (isSAC) {
      // 三樓頂是一整片紅褐色地磚的大平台（衛星圖；2026-12-09 使用者「三樓是大平台」），中間一塊方格天窗
      capPoly(A('brick:paving'), offsetPoly(poly, 0.065), wallTop + 0.05);
      const sk = rectAt(-24.1, 16.8, [1, 0], [0, 1], 0.35, 0.3);
      block(A('glass'), sk, wallTop + 0.05, wallTop + 0.1, 0.01);
      for (let i = -2; i <= 2; i++) {
        block(A('wall:white'), rectAt(-24.1 + i * 0.14, 16.8, [1, 0], [0, 1], 0.012, 0.3), wallTop + 0.1, wallTop + 0.12, 0.003);
        block(A('wall:white'), rectAt(-24.1, 16.8 + i * 0.12, [1, 0], [0, 1], 0.35, 0.012), wallTop + 0.1, wallTop + 0.12, 0.003);
      }
    }

    // 窗戶、陽台
    if (!NO_WINDOWS.has(b.style) && !isGym) { // 體育館：照片四周是整片紅磚，沒有一般窗戶和門
      for (let e = 0; e < poly.length; e++) {
        const [ax, az] = poly[e], [bx, bz] = poly[(e + 1) % poly.length];
        const dx = bx - ax, dz = bz - az;
        const L = Math.hypot(dx, dz);
        const bays = baysOf(e, L);
        if (bays < 1) continue;
        const ex = dx / L, ez = dz / L;
        const nx = ez, nz = -ex;
        const rot = Math.atan2(nx, nz);
        for (let f = 0; f < floors; f++) {
          for (let k = 0; k < bays; k++) {
            const t = tOf(e, k + 0.5, bays, L);
            const x = ax + dx * t, z = az + dz * t;
            const y = baseY + (f + 0.5) * FLOOR_H + (f === 0 ? 0.06 : 0);
            // 研究生宿舍：夜晚多數房間亮燈（研究生熬夜）
            const lit = hash2(bi * 131 + e, f * 977 + k, 7);
            // 不在 NIGHT_LIT 的大樓：lit＝-1，永遠不亮（夜裡是暗窗）
            win.push(x + nx * 0.005, y, z + nz * 0.005, rot, !NIGHT_LIT.has(b.name ?? '') ? -1 : isDorm ? 0.3 + 0.7 * lit : lit, bi);
            if (isDorm && f > 0 && L > 2.4) balc.push(x, baseY + f * FLOOR_H + 0.02, z, rot, bi);
          }
        }
        // 圖資大樓：每個開間之間一根直向白色壁柱（照片上一條條的白色直線）
        if (isLib) {
          for (let k = 0; k <= bays; k++) {
            const t = tOf(e, k, bays, L);
            const x = ax + dx * t + nx * 0.035, z = az + dz * t + nz * 0.035;
            block(A('wall:white'), rectAt(x, z, [ex, ez], [nx, nz], 0.045, 0.05), baseY + 0.2, wallTop - 0.1, 0.015);
          }
        }
      }
      // 門：最長那一邊的中央，拱形門框＋藍門
      if (b.name && !small && !isLib && !isAdmin) {
        let best = -1, bl = 0;
        for (let e = 0; e < poly.length; e++) {
          const [ax, az] = poly[e], [bx, bz] = poly[(e + 1) % poly.length];
          const l = Math.hypot(bx - ax, bz - az);
          if (l > bl) { bl = l; best = e; }
        }
        if (best >= 0 && bl > 1.4) {
          const [ax, az] = poly[best], [bx, bz] = poly[(best + 1) % poly.length];
          const ex = (bx - ax) / bl, ez = (bz - az) / bl;
          const nx = ez, nz = -ex;
          // 門放在兩扇窗中間（開間的接縫上），不會蓋到窗
          const bays = Math.max(1, Math.floor(bl / BAY));
          const t = (Math.floor(bays / 2) / bays) || 0.5;
          doors.push(ax + (bx - ax) * t + nx * 0.01, baseY + 0.22, az + (bz - az) * t + nz * 0.01, Math.atan2(nx, nz), bi);
        }
      }
    }

    if (isLib) top = Math.max(top, libraryFront(tf(-313.5, -96.5)));
    if (isAdmin) top = Math.max(top, adminFront(tf(151, -36)));
    // 教育學院、綜合教學大樓靠勵學坡那一側的柱子都包著藍色鋼板（2026-12-08 使用者）
    if (isEdu || name === '綜合教學大樓') eduSteelColumns();
    if (isEdu) top = Math.max(top, eduFrame(tf(43.75, -97.7)));
    // 管理學院：大部分五樓；西翼北端（圓弧凸出那一頭）只有四樓，四樓頂是一大片白色地板的露台（2026-12-08 使用者）
    const wallTopFull = wallTop + (isMgmt ? FLOOR_H : 0);
    if (isMgmt) {
      // 五樓：主體（z ≥ -167 公尺）＋整條西翼（x ≤ -208.5 公尺）；四樓露台只有西翼東邊那塊圓弧凸出的部分（2026-12-08 使用者補充）
      const clipBy = (src: P2[], d: (q: P2) => number): P2[] => {
        const out: P2[] = [];
        for (let i = 0; i < src.length; i++) {
          const P0 = src[i], P1 = src[(i + 1) % src.length];
          const d0 = d(P0), d1 = d(P1);
          if (d0 >= 0) out.push(P0);
          if ((d0 >= 0) !== (d1 >= 0)) { const t = d0 / (d0 - d1); out.push([P0[0] + (P1[0] - P0[0]) * t, P0[1] + (P1[1] - P0[1]) * t]); }
        }
        return out;
      };
      const cutZ = -167 * M, cutX = -208.5 * M; // 露台旁那一條沒有教室、是戶外空間（使用者 2026-12-08）→ 五樓只到主體
      const parts = [clipBy(poly, (q) => q[1] - cutZ), clipBy(clipBy(poly, (q) => cutZ - q[1]), (q) => cutX - q[0])].filter((c) => c.length >= 3);
      const t5 = wallTopFull;
      for (const clip of parts) {
        sweep(A(wall), clip, [[0, wallTop - 0.02, 1, 0], [0, t5 - 0.16, 1, 0]]);
        sweep(A('band:coral'), clip, [[0, wallTop - 0.05, 0.3, -1], [0.035, wallTop - 0.025, 1, -0.3], [0.035, wallTop + 0.025, 1, 0.3], [0, wallTop + 0.05, 0.3, 1]]);
        sweep(A('trim'), clip, [[0, t5 - 0.16, 1, -0.2], [0.07, t5 - 0.12, 0.8, -0.6], [0.11, t5 - 0.05, 1, 0], [0.08, t5 + 0.01, 0.6, 0.8], [0, t5 + 0.03, 0.1, 1]]);
        capPoly(A('roof:flat'), clip, t5 + 0.03);
        allWindows(clip, floors, floors + 1);
        solarRoof(clip, t5 + 0.09);
      }
      // 露台地板：白色
      capPoly(A('flag:white'), offsetPoly(poly, 0.07), wallTop + 0.05);
      top = Math.max(top, t5 + 0.16);
      top = Math.max(top, mgmtFront(tf(-160, -98)));
      // 中庭那一側是平的牆，沒有凸出來的圓筒；中間一～四樓是玻璃帷幕（2026-12-08 使用者）
      mgmtCurtain(tf(-176, -137));
    }
    // 空拍（2026-12-08 使用者：「鐵皮半弧形有交叉的屋頂」）：兩座弧形鐵皮屋頂互相垂直——
    // 南邊沿球場的長館，弧線橫跨短邊（屋脊沿長邊）；北邊的大廳，弧線沿東西向彎、屋脊朝南北，跟長館交叉
    if (isGym) {
      // 街景：紅磚牆上一排斜放的菱形窗（藍綠玻璃、白框），間隔一根根凸出的磚柱
      for (let e = 0; e < poly.length; e++) {
        const [ax, az] = poly[e], [bx, bz] = poly[(e + 1) % poly.length];
        const L = Math.hypot(bx - ax, bz - az);
        if (L < 2.5) continue;
        const ex = (bx - ax) / L, ez = (bz - az) / L, nx = ez, nz = -ex;
        const n = Math.floor(L / 1.1), yc = baseY + 2.6 * FLOOR_H, r = 0.2;
        // 凸出牆外的紅磚扶壁柱（每兩扇菱形窗之間一根），柱頂一組白色 V 形斜撐頂住外挑的屋簷；簷下一排高窗
        for (let k = 0; k <= n; k++) {
          const t = k / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t;
          block(A(wall), rectAt(x + nx * 0.09, z + nz * 0.09, [ex, ez], [nx, nz], 0.13, 0.09), footY, wallTop - 0.1, 0.01);
          const y0 = wallTop - 0.9 * FLOOR_H;
          for (const sd of [-1, 1]) tube(A('wall:white'), [x + nx * 0.18, y0, z + nz * 0.18], [x + nx * 0.55 + ex * sd * 0.25, wallTop + 0.05, z + nz * 0.55 + ez * sd * 0.25], 0.018, 0.018, 4);
        }
        quad(A('glass'), [[ax + nx * 0.01, wallTop - 0.42, az + nz * 0.01], [bx + nx * 0.01, wallTop - 0.42, bz + nz * 0.01], [bx + nx * 0.01, wallTop - 0.2, bz + nz * 0.01], [ax + nx * 0.01, wallTop - 0.2, az + nz * 0.01]], [nx, 0, nz]);
        for (let k = 0; k < n; k++) {
          const t = (k + 0.5) / n, x = ax + (bx - ax) * t + nx * 0.012, z = az + (bz - az) * t + nz * 0.012;
          const D = (du: number, dy: number, o = 0): V3 => [x + ex * du + nx * o, yc + dy, z + ez * du + nz * o];
          quad(A('trim'), [D(0, -r - 0.04), D(r + 0.04, 0), D(0, r + 0.04), D(-r - 0.04, 0)], [nx, 0, nz]);
          quad(A('glass'), [D(0, -r, 0.004), D(r, 0, 0.004), D(0, r, 0.004), D(-r, 0, 0.004)], [nx, 0, nz]);
        }
      }
      top = Math.max(top, gymVault(-350, -244, 264, 314, false));
      top = Math.max(top, gymVault(-349, -281, 207, 262, true));
    }
    if (isAdmin) sweep(A('wall:stone'), poly, [[0.003, wallTop - FLOOR_H + 0.06, 1, 0], [0.003, wallTop - 0.16, 1, 0]]);
    if (isSAC) {
      // 二、三樓紅磚，一樓米色、頂樓白色（2026-12-09 使用者附空拍與街景；窗戶在 0.005，比磚牆外面一點，照樣看得到）
      sweep(A('wall:coral'), poly, [[0.003, baseY + FLOOR_H + 0.04, 1, 0], [0.003, wallTop - 0.04, 1, 0]]);
      // 南北兩翼比中間平台高兩層（衛星圖、空拍；2026-12-09 使用者）：白牆、每層一排窗，屋頂是往中庭斜的灰色單斜屋簷（沒有太陽能板），
      // 兩端各一座凸出屋頂的白色樓梯塔、頂上紅磚城垛；四樓前後兩道空橋連接兩翼
      // 2026-12-09 使用者附多張照片：兩翼其實只比平台高一層（四樓白牆）＋女兒牆
      const w3 = wallTop + FLOOR_H; // 四樓樓板（兩翼三樓的頂）；wallTop＝三樓平台
      const WING_H = FLOOR_H * 1.35, wTop = w3 + WING_H;
      // 每層樓板一道灰色清水模橫帶（街景：紅磚之間一條條灰色水平帶）
      for (const yb of [baseY + FLOOR_H, wallTop]) sweep(A('wall:greystone'), poly, [[0.008, yb - 0.035, 1, 0], [0.008, yb + 0.035, 1, 0]]);
      // 靠大草原（北）那一面（2026-12-09 使用者附街景）：一樓是一排灰色方柱的騎樓（柱子後面的牆退進去、顏色較深），
      // 東端凸出一座紅磚入口塔：拱形大門、門上「學生活動中心」位置一塊深色牌、每層一個藍色欄杆小陽台
      {
        const na: P2 = [-270.5 * M, 144.4 * M], nb: P2 = [-207.4 * M, 151.2 * M];
        const nl = Math.hypot(nb[0] - na[0], nb[1] - na[1]), nu: P2 = [(nb[0] - na[0]) / nl, (nb[1] - na[1]) / nl], nn: P2 = [nu[1], -nu[0]]; // nn＝往北（牆外）
        const NP = (sAlong: number, off: number): P2 => [na[0] + nu[0] * sAlong + nn[0] * off, na[1] + nu[1] * sAlong + nn[1] * off];
        const grey = A('wall:greystone');
        // 騎樓：退縮的深色牆面＋方柱＋柱頂一道梁
        { const [x, z] = NP(nl / 2 - 0.55, 0.012); block(A('wall:greystone'), rectAt(x, z, nu, nn, nl / 2 - 0.75, 0.012), baseY, baseY + FLOOR_H - 0.06, 0.003); }
        const nCol = Math.round((nl - 1.4) / 0.55);
        for (let k = 0; k <= nCol; k++) {
          const [x, z] = NP(0.2 + ((nl - 1.4) * k) / nCol, 0.16);
          block(grey, rectAt(x, z, nu, nn, 0.05, 0.05), baseY - 0.05, baseY + FLOOR_H, 0.012);
        }
        { const [x, z] = NP(nl / 2 - 0.55, 0.11); block(grey, rectAt(x, z, nu, nn, nl / 2 - 0.65, 0.11), baseY + FLOOR_H - 0.07, baseY + FLOOR_H + 0.01, 0.006); }
        // 東端入口塔
        const ts = nl - 0.6, tw = 0.42;
        { const [x, z] = NP(ts, 0.14); block(A('wall:coral'), rectAt(x, z, nu, nn, tw, 0.14), baseY - 0.05, w3 + FLOOR_H * 0.5, 0.012);
          block(grey, rectAt(x, z, nu, nn, tw + 0.015, 0.155), w3 + FLOOR_H * 0.5, w3 + FLOOR_H * 0.5 + 0.05, 0.006); }
        { // 拱門：深色門洞（方形下段＋半圓上段）、外框灰色
          const [x, z] = NP(ts, 0.285);
          block(grey, rectAt(x, z, nu, nn, 0.2, 0.01), baseY, baseY + FLOOR_H * 0.78, 0.004);
          const [x2, z2] = NP(ts, 0.296);
          block(A('glass'), rectAt(x2, z2, nu, nn, 0.15, 0.006), baseY, baseY + FLOOR_H * 0.5, 0.003);
          const ac = NP(ts, 0.3), R = 0.15, cy = baseY + FLOOR_H * 0.5;
          for (let i = 0; i < 8; i++) {
            const a0 = (Math.PI * i) / 8, a1 = (Math.PI * (i + 1)) / 8;
            const pt = (a: number): V3 => [ac[0] + nu[0] * R * Math.cos(a), cy + R * Math.sin(a), ac[1] + nu[1] * R * Math.cos(a)];
            tri(A('glass'), [[ac[0], cy, ac[1]], pt(a0), pt(a1)], false, [nn[0], 0, nn[1]]);
          }
          const [px, pz] = NP(ts, 0.29);
          block(A('glass'), rectAt(px, pz, nu, nn, 0.16, 0.005), baseY + FLOOR_H * 0.82, baseY + FLOOR_H * 0.92, 0.002); // 名牌
        }
        for (let f = 1; f <= 3; f++) { // 每層一個藍色欄杆小陽台（塔的西側）
          const [x, z] = NP(ts - tw - 0.2, 0.12);
          const yb = baseY + FLOOR_H * f;
          block(A('wall:white'), rectAt(x, z, nu, nn, 0.2, 0.12), yb - 0.03, yb + 0.01, 0.006);
          const [rx, rz] = NP(ts - tw - 0.2, 0.235);
          block(A('steel:blue'), rectAt(rx, rz, nu, nn, 0.2, 0.008), yb + 0.01, yb + 0.12, 0.002);
        }
      }
      const wings: Array<{ q: P2[]; out: P2 }> = [
        { q: [[-270.5, 144.4], [-207.4, 151.2], [-208.6, 159.8], [-271.4, 153.2]].map(([x, z]) => [x * M, z * M] as P2), out: [-0.106, -0.994] },
        { q: [[-275.6, 176.4], [-211.4, 182.6], [-212.6, 191.2], [-276.3, 185.1]].map(([x, z]) => [x * M, z * M] as P2), out: [0.095, 0.995] },
      ];
      for (const w of wings) {
        block(A('wall:coral'), w.q, wallTop - 0.02, w3, 0.02); // 兩翼三樓：紅磚
        sweep(A('wall:greystone'), w.q, [[0.006, w3 - 0.035, 1, 0], [0.006, w3 + 0.035, 1, 0]]);
        block(A('wall:white'), w.q, w3, wTop, 0.02);
        sweep(A('wall:greystone'), w.q, [[0.006, w3 + FLOOR_H - 0.025, 1, 0], [0.006, w3 + FLOOR_H + 0.025, 1, 0]]);
        // 窗：四樓一排（外側長邊與朝中庭的長邊）；上面是女兒牆
        const edges: Array<[P2, P2, P2]> = [[w.q[0], w.q[1], w.out], [w.q[2], w.q[3], [-w.out[0], -w.out[1]]]];
        if (w.out[1] > 0) { edges[0] = [w.q[3], w.q[2], w.out]; edges[1] = [w.q[1], w.q[0], [-w.out[0], -w.out[1]]]; }
        for (const [ea, eb, nn] of edges) {
          const L = Math.hypot(eb[0] - ea[0], eb[1] - ea[1]), bays = Math.floor(L / 0.32);
          for (const yy of [wallTop + 0.5 * FLOOR_H, w3 + 0.5 * FLOOR_H]) for (let k = 0; k < bays; k++) {
            const t = (k + 0.5) / bays;
            win.push(ea[0] + (eb[0] - ea[0]) * t + nn[0] * 0.005, yy, ea[1] + (eb[1] - ea[1]) * t + nn[1] * 0.005, Math.atan2(nn[0], nn[1]), hash2(bi * 131 + k, 9 * 977, 11), bi);
          }
        }
        // 屋頂（空拍照片）：淺灰色、實心的微斜屋頂，直接蓋在女兒牆頂上，外側低、中庭側高
        const wc = centroid(w.q);
        const yLo = wTop + 0.02, yHi = wTop + 0.16;
        const sd = (p2: P2) => (p2[0] - wc[0]) * w.out[0] + (p2[1] - wc[1]) * w.out[1];
        const over = offsetPoly(w.q, 0.06);
        const dMin = Math.min(...over.map(sd)), dMax = Math.max(...over.map(sd));
        const ry = (p2: P2) => yHi + ((sd(p2) - dMin) / (dMax - dMin)) * (yLo - yHi);
        const rv = over.map((p2) => [p2[0], ry(p2), p2[1]] as V3);
        const blk = A('roof:metal');
        const nUp: V3 = [w.out[0] * 0.2, 1, w.out[1] * 0.2];
        quad(blk, rv.map(([x, y, z]) => [x, y + 0.025, z] as V3), nUp);
        quad(blk, rv.map(([x, y, z]) => [x, y - 0.025, z] as V3), [-nUp[0], -1, -nUp[2]]);
        for (let e = 0; e < 4; e++) {
          const a0 = rv[e], a1 = rv[(e + 1) % 4];
          const mx = (a0[0] + a1[0]) / 2 - wc[0], mz = (a0[2] + a1[2]) / 2 - wc[1], ml = Math.hypot(mx, mz) || 1;
          quad(blk, [[a0[0], a0[1] - 0.025, a0[2]], [a1[0], a1[1] - 0.025, a1[2]], [a1[0], a1[1] + 0.025, a1[2]], [a0[0], a0[1] + 0.025, a0[2]]], [mx / ml, 0, mz / ml]);
        }
        for (let e = 0; e < 4; e++) { // 牆頂到屋頂之間補滿
          const pa = w.q[e], pb = w.q[(e + 1) % 4];
          const ya = ry(pa) - 0.025, yb = ry(pb) - 0.025;
          const nx = (pb[1] - pa[1]), nz = -(pb[0] - pa[0]), nl = Math.hypot(nx, nz) || 1;
          quad(A('wall:white'), [[pa[0], wTop, pa[1]], [pb[0], wTop, pb[1]], [pb[0], yb, pb[1]], [pa[0], ya, pa[1]]], [nx / nl, 0, nz / nl]);
          quad(A('wall:white'), [[pb[0], wTop, pb[1]], [pa[0], wTop, pa[1]], [pa[0], ya, pa[1]], [pb[0], yb, pb[1]]], [-nx / nl, 0, -nz / nl]);
        }
        // 南翼外牆每層一道橫向遮陽板（空拍照片；北面靠大草原那側沒有）
        if (w.out[1] > 0) {
          const [ea, eb] = [w.q[3], w.q[2]];
          const ul = Math.hypot(eb[0] - ea[0], eb[1] - ea[1]), uu: P2 = [(eb[0] - ea[0]) / ul, (eb[1] - ea[1]) / ul];
          const mx = (ea[0] + eb[0]) / 2 + w.out[0] * 0.07, mz = (ea[1] + eb[1]) / 2 + w.out[1] * 0.07;
          for (let yy = baseY + FLOOR_H * 0.82; yy < wTop - 0.05; yy += FLOOR_H) {
            block(A('wall:greystone'), rectAt(mx, mz, uu, w.out, ul / 2 - 0.5, 0.07), yy, yy + 0.025, 0.005);
          }
        }
        top = Math.max(top, wTop + 0.2);
        // 兩端的樓梯塔（空拍照片）：白色塔身一階一階往上縮，每一階紅磚壓頂
        for (const [i0, i1] of [[0, 3], [1, 2]]) {
          const tx = (w.q[i0][0] * 0.7 + w.q[i1][0] * 0.3), tz = (w.q[i0][1] * 0.7 + w.q[i1][1] * 0.3);
          const ax0 = w.q[1][0] - w.q[0][0], az0 = w.q[1][1] - w.q[0][1], al = Math.hypot(ax0, az0);
          const tu: P2 = [ax0 / al, az0 / al], tn: P2 = [-tu[1], tu[0]];
          const sx = i0 === 0 ? 0.55 : -0.55;
          const cx = tx + tu[0] * sx, cz = tz + tu[1] * sx;
          const tiers: Array<[number, number]> = [[0.25, 0.34], [0.18, 0.52], [0.11, 0.68]];
          let y0 = wTop - 0.05;
          for (const [hw, dy] of tiers) {
            block(A('wall:white'), rectAt(cx, cz, tu, tn, hw, hw), y0, wTop + dy, 0.012);
            block(A('wall:coral'), rectAt(cx, cz, tu, tn, hw + 0.012, hw + 0.012), wTop + dy, wTop + dy + 0.04, 0.006);
            y0 = wTop + dy;
          }
          top = Math.max(top, wTop + 0.72);
        }
      }
      // 四樓前後兩道空橋（空拍、街景）：垂直於兩翼橫過三樓大平台，前後各離兩端同樣距離（對稱、不歪一邊）；
      // 跟兩翼同一種做法：白牆、一排窗、灰色壓頂
      {
        const nI = [wings[0].q[3], wings[0].q[2]], sI = [wings[1].q[0], wings[1].q[1]]; // 北翼、南翼朝中庭那條邊（西 → 東）
        const lerp = (p: P2[], t: number): P2 => [p[0][0] + (p[1][0] - p[0][0]) * t, p[0][1] + (p[1][1] - p[0][1]) * t];
        for (const t of [0.05, 0.73]) { // 2026-12-09 使用者在衛星圖上用紅框標的位置：西邊那道貼著兩翼西端、東邊那道在約七成處
          const pN = lerp(nI, t), pS = lerp(sI, t);
          const cx = (pN[0] + pS[0]) / 2, cz = (pN[1] + pS[1]) / 2;
          const dl = Math.hypot(pS[0] - pN[0], pS[1] - pN[1]);
          const bn: P2 = [(pS[0] - pN[0]) / dl, (pS[1] - pN[1]) / dl], bu: P2 = [-bn[1], bn[0]];
          // 2026-12-09 使用者：「前後天橋沒門窗、單純天橋、也沒遮蔽」→ 一片露天橋面＋兩側矮牆欄杆，橋下（三樓）是空的
          block(A('wall:greystone'), rectAt(cx, cz, bu, bn, 0.28, dl / 2 + 0.02), w3 - 0.07, w3, 0.008);
          capPoly(A('brick:paving'), rectAt(cx, cz, bu, bn, 0.25, dl / 2), w3 + 0.004);
          for (const sg of [-1, 1]) {
            const rx = cx + bu[0] * 0.265 * sg, rz = cz + bu[1] * 0.265 * sg;
            block(A('wall:white'), rectAt(rx, rz, bu, bn, 0.02, dl / 2 + 0.02), w3, w3 + 0.12, 0.004);
            block(A('wall:greystone'), rectAt(rx, rz, bu, bn, 0.028, dl / 2 + 0.02), w3 + 0.12, w3 + 0.14, 0.003);
          }
        }
      }
      // 靠機車道（東）那一面（2026-12-09 使用者附街景四張、空拍兩張，照照片重做）：
      //  - 左右兩端是兩翼的端頭實牆（二、三樓紅磚＋灰色橫帶、四樓白牆），中間是灰色清水模的挑空構架
      //  - 一樓整排灰色圓柱架空，後面是退縮的捲門牆
      //  - 構架裡二樓、三樓各一層紅磚露台，前緣紅磚矮牆＋藍色欄杆；三樓大平台靠這一側是一道圍牆
      //  - 頂上一道弧形大雨庇，跨在兩端實牆之間
      const fa: P2 = [-206.8 * M, 151.1 * M], fb: P2 = [-212.6 * M, 191.2 * M];
      const fl = Math.hypot(fb[0] - fa[0], fb[1] - fa[1]);
      const fu: P2 = [(fb[0] - fa[0]) / fl, (fb[1] - fa[1]) / fl], fn: P2 = [fu[1], -fu[0]]; // fn＝往東（牆外）
      const fmx = (fa[0] + fb[0]) / 2, fmz = (fa[1] + fb[1]) / 2;
      const HW = 1.0, D = 0.75, fTop = wTop, grey = A('wall:greystone');
      const at2 = (s2: number, d2: number): P2 => [fmx + fu[0] * s2 + fn[0] * d2, fmz + fu[1] * s2 + fn[1] * d2];
      const y2 = baseY + FLOOR_H, y3f = baseY + FLOOR_H * 2;
      // 一樓：整排圓柱（前排 7 根）＋退縮的捲門牆＋二樓樓板
      for (let i = 0; i < 7; i++) {
        const [x, z] = at2(-fl / 2 + 0.12 + ((fl - 0.24) * i) / 6, D - 0.07);
        const gy = Math.min(baseY, groundY(g, x / M, z / M) ?? baseY) - 0.05;
        tube(grey, [x, gy, z], [x, y2 - 0.06, z], 0.06, 0.06, 14);
      }
      { const [x, z] = at2(0, 0.05); block(A('band:grey'), rectAt(x, z, fu, fn, fl / 2 - 0.1, 0.04), baseY, y2 - 0.07, 0.005); }
      { const [x, z] = at2(0, D / 2); block(grey, rectAt(x, z, fu, fn, fl / 2, D / 2), y2 - 0.08, y2 + 0.035, 0.008); }
      // 兩端實牆（兩翼端頭往東凸出到構架那個面）
      for (const sg of [-1, 1]) {
        const sC = (sg * (HW + fl / 2)) / 2, hh = (fl / 2 - HW) / 2;
        const [x, z] = at2(sC, D / 2);
        const r = rectAt(x, z, fu, fn, hh, D / 2);
        block(A('wall:coral'), r, y2 + 0.035, w3 - 0.035, 0.008);
        block(grey, rectAt(x, z, fu, fn, hh + 0.004, D / 2 + 0.004), y3f - 0.035, y3f + 0.035, 0.006);
        block(grey, rectAt(x, z, fu, fn, hh + 0.004, D / 2 + 0.004), w3 - 0.035, w3 + 0.035, 0.006);
        block(A('wall:white'), r, w3 + 0.035, wTop, 0.008);
        block(grey, rectAt(x, z, fu, fn, hh + 0.004, D / 2 + 0.004), w3 + FLOOR_H - 0.025, w3 + FLOOR_H + 0.025, 0.006);
        capPoly(A('roof:metal'), r, wTop + 0.002);
        // 街景（2025/9）：端牆每層三個小方窗（不是一般的大窗）
        for (const yy of [y2 + FLOOR_H * 0.52, y3f + FLOOR_H * 0.52, w3 + FLOOR_H * 0.52]) for (const ds of [-0.55, 0, 0.55]) {
          const [fx, fz] = at2(sC + ds * hh, D + 0.004);
          block(A('trim'), rectAt(fx, fz, fu, fn, 0.05, 0.006), yy - 0.105, yy + 0.105, 0.003);
          const [gx, gz] = at2(sC + ds * hh, D + 0.009);
          block(A('glass'), rectAt(gx, gz, fu, fn, 0.035, 0.005), yy - 0.09, yy + 0.09, 0.002);
        }
      }
      // 中間構架：兩根方柱從二樓一路到雨庇、每層一道橫樑（前緣）＋往牆裡的梁
      for (const s2 of [-HW / 3, HW / 3]) {
        const [x, z] = at2(s2, D - 0.06);
        block(grey, rectAt(x, z, fu, fn, 0.055, 0.055), y2, fTop, 0.01);
        for (const yb of [y3f, w3, fTop]) { const [bx, bz] = at2(s2, D / 2 - 0.03); block(grey, rectAt(bx, bz, fu, fn, 0.04, D / 2 - 0.03), yb - 0.07, yb, 0.006); }
      }
      for (const yb of [y3f, w3, fTop]) { const [x, z] = at2(0, D - 0.06); block(grey, rectAt(x, z, fu, fn, HW, 0.045), yb - 0.07, yb, 0.006); }
      // 二樓露台（整個深度）：紅磚地坪、前緣紅磚矮牆＋灰色壓頂＋藍色欄杆
      {
        const [x, z] = at2(0, D / 2 - 0.05);
        capPoly(A('brick:paving'), rectAt(x, z, fu, fn, HW, D / 2 - 0.06), y2 + 0.04);
        const [rx, rz] = at2(0, D - 0.035);
        block(A('wall:coral'), rectAt(rx, rz, fu, fn, HW, 0.03), y2 + 0.035, y2 + 0.16, 0.004);
        block(grey, rectAt(rx, rz, fu, fn, HW, 0.04), y2 + 0.16, y2 + 0.18, 0.003);
        block(A('steel:blue'), rectAt(rx, rz, fu, fn, HW, 0.008), y2 + 0.18, y2 + 0.25, 0.002);
      }
      // 三樓露台（退在後半）：樓板＋紅磚地坪＋藍色欄杆
      {
        const [x, z] = at2(0, D / 4);
        block(grey, rectAt(x, z, fu, fn, HW, D / 4), y3f - 0.07, y3f, 0.006);
        capPoly(A('brick:paving'), rectAt(x, z, fu, fn, HW - 0.01, D / 4 - 0.01), y3f + 0.004);
        const [rx, rz] = at2(0, D / 2 - 0.01);
        block(A('steel:blue'), rectAt(rx, rz, fu, fn, HW, 0.008), y3f, y3f + 0.1, 0.002);
      }
      // 三樓大平台靠機車道這一側的圍牆（平台四面圍起來，成一個完整長方形）
      { const [x, z] = at2(0, -0.04); block(A('wall:coral'), rectAt(x, z, fu, fn, HW + 0.02, 0.035), wallTop, wallTop + 0.17, 0.006); block(grey, rectAt(x, z, fu, fn, HW + 0.02, 0.045), wallTop + 0.17, wallTop + 0.19, 0.004); }
      // 頂上一道弧形大雨庇（2026-12-09 使用者附東北角照片）：像剖開的半根管子倒扣著，
      // 從屋頂上方往前、往下彎，前緣垂到最上面那道橫樑的高度；底面一道道弧形肋
      {
        const shell = grey, R = 0.62, RV = 0.4, N = 8, L0 = -HW - 0.1, L1 = HW + 0.1;
        const P = (sv: number, th: number, off: number): V3 => {
          const [x, z] = at2(sv, 0.18 + (R + off) * Math.sin(th));
          return [x, fTop + 0.02 + (RV + off) * Math.cos(th), z];
        };
        for (let i = 0; i < N; i++) {
          const t0 = (Math.PI * 0.5 * i) / N, t1 = (Math.PI * 0.5 * (i + 1)) / N, tm = (t0 + t1) / 2;
          const nOut: V3 = [fn[0] * Math.sin(tm), Math.cos(tm), fn[1] * Math.sin(tm)]; // 凸面（朝上、朝外）
          quad(shell, [P(L0, t0, 0), P(L1, t0, 0), P(L1, t1, 0), P(L0, t1, 0)], nOut);
          quad(shell, [P(L0, t0, -0.035), P(L1, t0, -0.035), P(L1, t1, -0.035), P(L0, t1, -0.035)], [-nOut[0], -nOut[1], -nOut[2]]);
        }
        for (const sv of [L0, -HW / 3, HW / 3, L1]) for (let i = 0; i < N; i += 2) { // 底面的弧形肋
          const t0 = (Math.PI * 0.5 * i) / N, t1 = (Math.PI * 0.5 * (i + 2)) / N;
          tube(shell, P(sv, t0, -0.035), P(sv, t1, -0.035), 0.022, 0.022, 5);
        }
        { const [x, z] = at2(0, 0.14); block(shell, rectAt(x, z, fu, fn, HW + 0.1, 0.05), fTop - 0.02, fTop + RV + 0.02, 0.006); } // 後緣立板（接在屋頂上）
        top = Math.max(top, fTop + RV + 0.05);
      }
    }

    if (b.name) topOf.set(b.name, top);
    const [ccx, ccz] = centroid(poly);
    centers.push(ccx, baseY, ccz, top - baseY);
  });

  // 停車場不再蓋太陽能板棚架（2026-12-08 使用者：停車場不要藍色，改成白色地面畫停車格，見 AreaPads）

  const fountains = campus.pois
    .filter((p) => p.kind === 'fountain')
    .map((p) => ({ x: p.x * M, y: groundY(g, p.x, p.z) ?? 0, z: p.z * M }));

  const geoms = new Map<MatKey, THREE.BufferGeometry>();
  for (const [k, acc] of accs) geoms.set(k, acc.geometry());
  return {
    geoms,
    /** 窗、門等實例資料最後一欄的大樓編號 → 大樓名稱（大樓清單有拆翼，編號不是 campus.buildings 的索引） */
    names: BLIST.map((b) => b.name ?? ''),
    windows: { data: new Float32Array(win), count: win.length / 6 },
    doors: { data: new Float32Array(doors), count: doors.length / 5 },
    balconies: { data: new Float32Array(balc), count: balc.length / 5 },
    tiles: { data: new Float32Array(tiles), count: tiles.length / 9 },
    topOf,
    centers: new Float32Array(centers),
    fountains,
  };
}
