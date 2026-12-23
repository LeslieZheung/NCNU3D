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
import type { KitCtx } from './campusKit';
import { buildAdmin } from './admin';
import { buildHumanities } from './humanities';
import { buildManagement } from './management';
import { buildLibrary } from './library';
import { LIB_SITE } from './librarySunkenData';
import { buildTech } from './tech';
import { buildSac } from './sac';
import { buildGym } from './gym';
import { buildDorm } from './dorm';
import { buildGrad } from './grad';
import { buildCafe } from './cafe';
import { buildApt, buildGuest, buildHouse } from './faculty';
import { GUEST_WINGS } from './facultyData';
import { buildEducation, buildGeneral } from './teaching';

export type MatKey =
  | 'wall:coral' | 'wall:cream' | 'wall:salmon' | 'wall:utility' | 'wall:wood' | 'wall:temple' | 'wall:white'
  | 'wall:stone' | 'wall:maroon' | 'trim' | 'band:coral' | 'band:grey' | 'roof:red' | 'roof:blue' | 'roof:slate' | 'roof:flat' | 'roof:tile' | 'roof:deck' | 'roof:green' | 'brick:cap' | 'canopy:green' | 'canopy:light' | 'steel:light' | 'wall:tank' | 'roof:pale' | 'roof:mint' | 'roof:brick' | 'roof:sky'
  | 'pillar:red' | 'steel:blue' | 'hedge' | 'pv' | 'wall:granite' | 'glass' | 'glass:lib' | 'glass:act' | 'roof:shingle' | 'roof:umber' | 'roof:sage' | 'roof:metal' | 'plaza:pink' | 'shadow' | 'brick:paving' | 'tile:rose' | 'flag:red' | 'flag:blue' | 'flag:white' | 'pole' | 'wall:beige' | 'paint:teal' | 'paint:gold' | 'paint:wine' | 'wall:marble' | 'plaza:beige' | 'wall:rose' | 'wall:greystone' | 'wall:tan';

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
  'roof:tile': '#C3C7CB', // 人文學院的淺灰斜瓦（空拍）
  'roof:deck': '#85868A', // 人文學院的深灰平頂、平台地磚
  'roof:green': '#9CC07C', // 行政大樓屋頂的綠色防水漆
  'brick:cap': '#B8654F', // 階梯牆的紅褐色壓頂
  'canopy:light': '#C9DDB6', // 架高太陽能棚的淺綠鋼架
  'steel:light': '#8FC9DA', // 教育學院東端的淺藍色 X 型補強鋼架
  'wall:tank': '#D98A45', // 木色水塔圍籬
  'roof:pale': '#C6CFDA', // 淺灰藍防水平頂
  'roof:mint': '#C2D0C6', // 研究生宿舍的淡灰綠金屬瓦（正射影像）
  'roof:sky': '#93C1DE', // 行政大樓、管理學院的淺藍金屬斜屋簷（2025/1 空拍）
  'roof:brick': '#96635A', // 暗紅地磚平頂
  'canopy:green': '#7DB79A', // 人文學院的綠色透光棚
  'pillar:red': '#B9483E', // 行政大樓門廊的紅柱
  'steel:blue': '#3C7DD0', // 教育學院 921 地震後包住柱子的藍色鋼板
  hedge: '#6FAE5C', // 綠籬
  pv: '#3F5E92',
  'wall:granite': '#A8A6A1', // 管理學院正門的灰色石材門框
  'glass:act': '#4A6C74', 'roof:shingle': '#6E7478', 'roof:umber': '#6B5F5C', 'roof:sage': '#C6CFB8', // 活動中心／體育館的玻璃（夜裡照自己的時間亮）；宿舍深灰瓦；體育館淡綠屋頂
  'glass:lib': '#4F6B78', // 圖書館的深色玻璃（夜裡照圖書館的開館時間亮，見 Buildings.tsx）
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
  'paint:wine': '#9A4A47', // 管理學院西翼面向中庭那一面：漆成暗紅色（使用者附照片 2026/2）
  'tile:rose': '#CDB0A6', // 體育館人行橋的灰粉色地磚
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
 * 轉角：外框轉彎超過約 35 度就是俐落的直角（兩面牆各用自己的法向量）；圓筒、弧形那種小角度的連續轉彎才平滑
 * （2026-12-22 使用者：「邊角要像人文學院，不要有圓弧收邊」）。上下（剖面方向）維持平滑。
 */
export function sweep(acc: Acc, poly: P2[], rows: Array<[number, number, number, number]>) {
  const vn = vertexNormals(poly);
  const n = poly.length;
  // 每條邊的朝外法向量
  const en = poly.map((p, i): P2 => { const q = poly[(i + 1) % n], x = q[1] - p[1], z = p[0] - q[0], l = Math.hypot(x, z) || 1; return [x / l, z / l]; });
  const hard = poly.map((_, i) => { const a = en[(i - 1 + n) % n], b = en[i]; return a[0] * b[0] + a[1] * b[1] < 0.82; });
  // 直角的轉角往外位移要拉到斜接點，邊條才會等寬
  const mit = poly.map((_, i) => (hard[i] ? Math.min(1.6, 1 / Math.max(0.3, vn[i][0] * en[i][0] + vn[i][1] * en[i][1])) : 1));
  const L: number[][] = [], R: number[][] = []; // 第 i 個頂點給「前一條邊」、「後一條邊」用的編號
  for (const [off, y, nh, ny] of rows) {
    const l = Math.hypot(nh, ny) || 1, a: number[] = [], b: number[] = [];
    poly.forEach((p, i) => {
      const x = p[0] + vn[i][0] * off * mit[i], z = p[1] + vn[i][1] * off * mit[i];
      const put = (m: P2) => acc.v(x, y, z, (m[0] * nh) / l, ny / l, (m[1] * nh) / l);
      if (hard[i]) { a.push(put(en[(i - 1 + n) % n])); b.push(put(en[i])); } else { const k = put(vn[i]); a.push(k); b.push(k); }
    });
    L.push(a); R.push(b);
  }
  for (let r = 0; r < rows.length - 1; r++) {
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const a = R[r][i], b = L[r][j], c = L[r + 1][j], d = R[r + 1][i];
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
export function tri(acc: Acc, p: V3[], down: boolean, n?: V3) {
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
  const p = round > 0.03 ? fillet(poly, round, 2) : poly; // 小圓角一律改直角（少一半以上的三角面）
  sweep(acc, p, [[0, y0, 1, 0], [0, y1, 1, 0]]);
  capPoly(acc, p, y1);
}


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

/** 照空拍整棟另外畫的大樓：名稱 → 蓋法（回傳屋頂最高點） */
const CUSTOM: Record<string, (ctx: KitCtx, b: Building) => number> = {
  咖啡塾: (c) => c.baseY + 0.8, // 整棟畫在 CoffeeHut.tsx（2026-12-23），這裡只回報高度
  人文學院: buildHumanities, 教育學院: buildEducation, 綜合教學大樓: buildGeneral, 行政大樓: buildAdmin, 管理學院: buildManagement, 圖書資訊大樓: buildLibrary, 學生活動中心: buildSac, 體育健康中心: buildGym, 學生餐廳: buildCafe, 學人會館: buildGuest, 教職員公寓: buildApt, 教職員宿舍: buildHouse, 校長宿舍: buildHouse, 副校長宿舍A: buildHouse, 副校長宿舍B: buildHouse, 男生宿舍: (c) => buildDorm('男生宿舍', c), 女生宿舍: (c) => buildDorm('女生宿舍', c), 男研究生宿舍: (c) => buildGrad('男研究生宿舍', c), 女研究生宿舍: (c) => buildGrad('女研究生宿舍', c),
  ...Object.fromEntries(['科技一館', '科技二館', '科技三館', '科技四館'].map((n) => [n, (c: KitCtx) => buildTech(n, c)])) };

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
      const roofKey: MatKey = tone === 3 ? 'roof:sky' : tone === 2 ? 'roof:slate' : tone === 1 ? 'roof:blue' : 'roof:red';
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

  const BLIST: Building[] = campus.buildings;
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
    const isSAC = name === '學生活動中心';
    // 空拍（2026-12-08 使用者附 YouTube 空拍截圖）：科技一～四館是灰色金屬屋頂鋪滿太陽能板、翼端有方形樓梯塔；
    // 教育學院、綜合教學大樓是白牆＋紅磚、平屋頂上一道道階梯狀的白色馬頭牆，屋頂也有太陽能板
    const isEduGroup = isEdu || name === '綜合教學大樓';
    const isUgDorm = name === '男生宿舍' || name === '女生宿舍'; // 照片：白牆＋每層一道紅磚帶、一樓紅磚、紅磚山牆小塔（圓窗）、灰綠瓦 // 照片：頂樓也是架空鐵皮棚（細鋼柱撐著）
    const widen = Q_WIDEN[name] ?? 1;
    const [wcx, wcz] = centroid(poly);
    /** OSM 公尺座標 → 這棟（加寬後）的場景座標 */
    const tf = (x: number, z: number): [number, number] => [wcx + (x * M - wcx) * widen, wcz + (z * M - wcz) * widen];
    if (widen !== 1) poly = poly.map(([x, z]) => [wcx + (x - wcx) * widen, wcz + (z - wcz) * widen]);
    poly = simplify(poly, 0.12);
    if (poly.length < 3) { centers.push(0, 0, 0, 0); return; }
    const small = signedArea(poly) < 6;
    // 不倒圓角：2026-12-22 使用者：「邊角要像人文學院，不要有圓弧收邊」→ 全部大樓都是直角（以前倒 0.32 的圓角）
    // 教育學院北端那個圓頭其實是一棟獨立的兩層樓紅磚圓筒（空拍），主體只蓋到圓筒前面
    if (isEdu) poly = clipPoly(poly, (q) => q[1] - tf(0, -118.8)[1]);

    const ys = b.poly.map(([x, z]) => groundY(g, x, z) ?? 0);
    let baseY = ys.reduce((s, y) => s + y, 0) / ys.length;
    // 圖資大樓坐在高台上（街景：大學路往上一大片寬階梯才到門廊）。地形資料太粗，門前地面反而比樓高，
    // 所以把整棟抬到「門前到馬路之間最高的地面」再高 0.3（勒腳一路補到地面，看起來就是一座基座）
    if (isLib) baseY = LIB_SITE.base || baseY; // 2026-12-22：跟西側馬路同高，四周的高差在 librarySunkenData.ts
    // 人文學院：西側（大草原那一側）地面墊高一層（grid.ts），一樓從東側才看得到 → 地基照低的那一側
    if (name === '人文學院') baseY = (groundY(g, -14.5, -8) ?? 0) + 0.25 - FLOOR_H; // 西側中庭在二樓高，一樓從東、南側才看得到
    if (isGrad) baseY = Math.min(...ys);
    if (name === '管理學院') baseY = groundY(g, -165.8, -158.3) ?? 0; // 一樓＝院子草地那個高度：西側（靠大學路）地面高一層、東側和車庫那邊低一層（2026-12-23；以前取最低點，西側門口被土埋掉半截）
    const footY = Math.min(...ys) - 0.3;
    const levels = b.levels;
    // 2026-12-08 使用者：教育學院、管理學院、人文學院、圖書館都是五樓，科技一～四館、行政大樓四樓 → 這幾棟照實際樓層，不壓扁
    const floors = (REAL_FLOORS[name] ?? Math.max(1, Math.round(levels * Q_HEIGHT + 0.15)));
    const H = floors * FLOOR_H;
    const wallTop = baseY + H;
    // 行政大樓兩翼：街景（2026 年 10 月）是跟其他學院一樣的紅磚、頂樓一圈灰白；學生活動中心：上層白色、一樓紅磚
    // 學人會館（2026-12-09 使用者附照片）：淺灰牆、每層一道灰色橫帶、灰色雙坡屋頂
    const isGuest = name === '學人會館';
    const wall: MatKey = isGuest ? 'wall:greystone' : isLib ? 'wall:stone' : isGrad ? 'wall:tan' : isSAC || isEduGroup || isUgDorm ? 'wall:white' : isAdmin ? 'wall:coral' : WALL[b.style]; // 咖啡塾：紅磚小屋（2025/3 照片）
    const isDorm = b.style === 'band' || isGrad || isUgDorm;
    const lineKey: MatKey = isGrad || isLib || isGuest ? 'band:grey' : isDorm ? 'band:coral' : 'trim';
    const roofTone = isAdmin || isUgDorm || isGrad || isGuest ? 2 : 0; // 研究生宿舍走平屋頂（衛星圖：平頂＋灰色機房）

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

    // 照空拍整棟另外畫的大樓（2026-12-22 使用者）
    const custom = CUSTOM[name];
    if (custom) {
      let t = custom({
        A, baseY, footY,
        window: (x, y, z, rot) => win.push(x, y, z, rot, NIGHT_LIT.has(name) ? hash2(Math.round(x * 97) + bi * 131, Math.round((y + z) * 89), 7) : -1, bi), // 不在 NIGHT_LIT：夜裡不亮
        door: (x, y, z, rot) => doors.push(x, y, z, rot, bi),
      }, b);
      if (isAdmin) t = Math.max(t, adminFront(tf(151.85, -39.85)));
      if (isMgmt) mgmtCurtain(tf(-168, -137));
      if (isLib) t = Math.max(t, libraryFront(tf(-313.5, -96.5)));
      if (isGuest) t = guestRoof(t);
      if (isGrad) t = Math.max(t, gradEntry());
      if (isSAC) t = Math.max(t, sacFront(baseY + FLOOR_H * 3, baseY + FLOOR_H * 4.35));
      topOf.set(name, t);
      const [ccx, ccz] = centroid(poly);
      centers.push(ccx, baseY, ccz, t - baseY);
      return;
    }

    // 人文學院西側的獨立走廊：一層樓、平頂可以走（畫在 HumCourt.tsx）
    if (name === '人文學院觀景台') {
      const t = baseY + 0.8;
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


    /** 研究生宿舍的入口（2026-12-09 使用者附街景）：花崗石門框＋玻璃門、門前灰白棋盤格鋪面、旁邊一座花磚鏤空的灰色樓梯塔 */
    function gradEntry(): number {
      // 入口所在的牆（OSM 公尺）：男研在北面（朝廣場）、女研在西面（朝機車道與廣場）；t：入口在這面牆上的位置
      const doorWall: Record<string, [P2, P2, number]> = { 男研究生宿舍: [[-472, 508.9], [-427.8, 505.2], 0.5], 女研究生宿舍: [[-415.6, 491.8], [-419, 447.4], 0.78] };
      const dwl = doorWall[name];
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
        // 2026-12-22 照 2025/9 街景：一樓一道往外凸的清水混凝土牆，門開在裡面、整排深色玻璃；正上方一整條花磚鏤空牆，左右兩根灰柱，跟屋簷齊
        const dw = 0.27, eY = baseY + FLOOR_H, dh = FLOOR_H * 0.66, H1 = eY + FLOOR_H * 0.96, gr = A('wall:greystone'), dk = A('shadow'); // 入口在門口那側的地面＝二樓（B1 在下面，被墊高的地面擋住）
        for (const s of [-1, 1]) block(gr, rectAt(...at(s * (dw + 0.2), 0.09), u, n, 0.2, 0.09), eY - 0.12, H1, 0.006);
        block(gr, rectAt(...at(0, 0.09), u, n, dw, 0.09), eY + dh, H1, 0);
        block(A('wall:granite'), rectAt(...at(0, 0.13), u, n, dw + 0.44, 0.15), H1, H1 + 0.035, 0.006);
        quad(dk, [P3(-dw, 0.05, eY), P3(dw, 0.05, eY), P3(dw, 0.05, eY + dh), P3(-dw, 0.05, eY + dh)], [n[0], 0, n[1]]);
        for (let i = 0; i < 6; i++) { const a0 = -dw + (i * dw) / 3 + 0.008, a1 = a0 + dw / 3 - 0.016; for (const [y0, y1] of [[0.02, 0.3], [0.315, dh - 0.02]]) quad(A('glass:act'), [P3(a0, 0.056, eY + y0), P3(a1, 0.056, eY + y0), P3(a1, 0.056, eY + y1), P3(a0, 0.056, eY + y1)], [n[0], 0, n[1]]); }
        // 花磚牆：一格一格的方孔
        const TS = 0.3, off = 0.115, tT = wallTop - 0.1;
        block(gr, rectAt(...at(0, off / 2), u, n, TS, off / 2), H1, tT, 0);
        for (const s of [-1, 1]) block(A('wall:granite'), rectAt(...at(s * (TS + 0.05), 0.07), u, n, 0.05, 0.075), H1, tT + 0.02, 0.005);
        for (let f = 2; f < floors; f++) {
          const y0 = baseY + f * FLOOR_H + 0.07, y1 = y0 + FLOOR_H * 0.8;
          for (let ii = 0; ii < 11; ii++) for (let jj = 0; jj < 10; jj++) {
            const a = -TS + (ii + 0.5) * (TS * 2 / 11), y = y0 + (jj + 0.5) * ((y1 - y0) / 10), r = 0.015;
            quad(dk, [P3(a - r, off + 0.004, y - r), P3(a + r, off + 0.004, y - r), P3(a + r, off + 0.004, y + r), P3(a - r, off + 0.004, y + r)], [n[0], 0, n[1]]);
          }
        }
        return tT + 0.05;
      }
      return -Infinity;
    }

    /** 學生活動中心靠機車道（東）那一面的挑空構架、弧形雨庇；w3＝四樓樓板、wTop＝女兒牆頂 */
    function sacFront(w3: number, wTop: number) {
      // 靠機車道（東）那一面（2026-12-09 使用者附街景四張、空拍兩張，照照片重做）：
      //  - 左右兩端是兩翼的端頭實牆（二、三樓紅磚＋灰色橫帶、四樓白牆），中間是灰色清水模的挑空構架
      //  - 一樓整排灰色圓柱架空，後面是退縮的捲門牆
      //  - 構架裡二樓、三樓各一層紅磚露台，前緣紅磚矮牆＋藍色欄杆；三樓大平台靠這一側是一道圍牆
      //  - 頂上一道弧形大雨庇，跨在兩端實牆之間
      const fa: P2 = [-207.5 * M, 151.1 * M], fb: P2 = [-211.8 * M, 191.7 * M]; // 構架的外緣（衛星圖：跟兩翼東端齊平）
      const fl = Math.hypot(fb[0] - fa[0], fb[1] - fa[1]);
      const fu: P2 = [(fb[0] - fa[0]) / fl, (fb[1] - fa[1]) / fl], fn: P2 = [fu[1], -fu[0]]; // fn＝往東（牆外）
      const fmx = (fa[0] + fb[0]) / 2, fmz = (fa[1] + fb[1]) / 2;
      const HW = 1.0, D = 0.75, fTop = wTop, grey = A('wall:greystone');
      const at2 = (s2: number, d2: number): P2 => [fmx + fu[0] * s2 + fn[0] * (d2 - D), fmz + fu[1] * s2 + fn[1] * (d2 - D)];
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
      { const [x, z] = at2(0, -0.63); block(A('wall:coral'), rectAt(x, z, fu, fn, HW + 0.02, 0.035), wallTop, wallTop + 0.17, 0.006); block(grey, rectAt(x, z, fu, fn, HW + 0.02, 0.045), wallTop + 0.17, wallTop + 0.19, 0.004); }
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
      }
      return fTop + 0.45;
    }


    /**
     * 圖資大樓正門（朝東、面向大學路與勵學坡；照 2025 年 9 月 Google 街景）：
     * 中央一座高約兩層半的方形大門廊：厚厚的平屋頂板，底下 2 × 2 倒金字塔、挖出一個個三角形的洞，四根粗方柱頂著尖端。
     * 兩旁的塔、兩翼柱廊在 library.ts；門廊地坪、階梯、白色地磚廣場在 LibraryFront.tsx。
     */
    function libraryFront(at: [number, number]) {
      const fe = frontEdge(poly, at[0], at[1]);
      const u = fe.u, n = fe.n;
      const P = (a: number, bb: number, y: number): V3 => [fe.x + u[0] * a + n[0] * bb, y, fe.z + u[1] * a + n[1] * bb];
      const xz = (a: number, bb: number): [number, number] => [fe.x + u[0] * a + n[0] * bb, fe.z + u[1] * a + n[1] * bb];
      const W = 1.7, D = 1.5; // 正射影像：17 × 15 公尺，屋頂 2 × 2 格
      const white = A('wall:white');

      // 門廊屋頂：厚板，邊緣上寬下窄（照片上屋頂邊是一條厚厚的白帶）
      const rt = baseY + 3.42 * FLOOR_H, rb = rt - 0.31; // 高度：用 Google 地圖那張正面照的透視反算（頂約三層半、柱頂約兩層三）
      const rp = rectAt(...xz(0, (D - 0.3) / 2), u, n, W / 2, (D + 0.3) / 2);
// 由上往下：薄簷、厚白帶、下緣一道薄邊、退進去一階的第二道白帶
      const tier = (o: number, y0: number, y1: number) => { const q = offsetPoly(rp, o); sweep(white, q, [[0, y0, 1, 0], [0, y1, 1, 0]]); capPoly(white, q, y1); capPoly(white, q, y0, false); };
      tier(0, rt - 0.03, rt); tier(0.02, rb + 0.12, rt - 0.03); tier(0, rb + 0.09, rb + 0.12); tier(0.07, rb, rb + 0.09);
      // 屋頂板底下的倒金字塔：2 × 2 格
      const NU = 2, NN = 2, hp = 0.44;
      const apex: Array<[number, number]> = [];
      const ca2 = (i: number, j: number) => { const q = xz(-W / 2 + 0.08 + ((W - 0.16) * (i + 0.5)) / NU, -0.2 + ((D + 0.12) * (j + 0.5)) / NN); return q; };
      for (let i = 0; i < NU; i++) for (let j = 0; j < NN; j++) {
        const a0 = -W / 2 + 0.08 + ((W - 0.16) * i) / NU, a1 = -W / 2 + 0.08 + ((W - 0.16) * (i + 1)) / NU;
        const b0 = -0.2 + ((D + 0.12) * j) / NN, b1 = -0.2 + ((D + 0.12) * (j + 1)) / NN;
        const ca = (a0 + a1) / 2, cb = (b0 + b1) / 2;
        apex.push([ca, cb]);
        const y = rb - 0.005, ap = P(ca, cb, rb - hp);
        const c4 = [P(a0, b0, y), P(a1, b0, y), P(a1, b1, y), P(a0, b1, y)];
        for (let k = 0; k < 4; k++) {
          const p = c4[k], q = c4[(k + 1) % 4], mix = (v: V3, w: V3, t: number, dy = 0): V3 => [v[0] + (w[0] - v[0]) * t, v[1] + (w[1] - v[1]) * t + dy, v[2] + (w[2] - v[2]) * t];
          tri(white, [p, q, ap], true);
          // 每一面：一個尖端朝上的大三角洞（正中一根白桿），靠柱頭再一個小三角洞（Google 地圖的正面照）
          const m = mix(p, q, 0.5), ox = (m[0] - ca2(i, j)[0]) * 0.02, oz = (m[2] - ca2(i, j)[1]) * 0.02;
          const on = (s: number, t: number, z = 1): V3 => { const v = mix(mix(p, q, s), ap, t); return [v[0] + ox * z, v[1] - 0.005 * z, v[2] + oz * z]; };
          for (const [t0, t1, w] of [[0.06, 0.56, 0.4], [0.7, 0.88, 0.36]]) tri(A('shadow'), [on(0.5, t0), on(0.5 - w, t1), on(0.5 + w, t1)], true);
          tube(white, on(0.5, 0.05, 1.6), on(0.5, 0.57, 1.6), 0.009, 0.009, 4);
        }
      }
      // 四根粗方柱：柱頂頂著倒金字塔的尖（2026/10 街景）
      for (const [ca, cb] of apex) {
        const q = xz(ca, cb);
        block(white, rectAt(q[0], q[1], u, n, 0.058, 0.058), baseY + 0.2, rb - hp + 0.06, 0.004);
        for (const d of [-0.022, 0.022]) block(A('band:grey'), rectAt(...xz(ca + d, cb), u, n, 0.004, 0.06), baseY + 0.22, rb - hp + 0.02, 0);
      }
      // 屋頂上面：2 × 2 四塊凸起的方板
      for (const [ca, cb] of apex) block(white, rectAt(...xz(ca, cb), u, n, W / 4 - 0.07, D / 4 - 0.05), rt - 0.01, rt + 0.03, 0.004);

      // 門廊後面兩層樓高的玻璃帷幕、大門、橫樑：library.ts；樑上的校徽：LibraryFront.tsx
      const t2 = rt; // 門廊兩旁的塔、兩翼柱廊：2026-12-22 起在 library.ts

      // 門廊地坪、前面四階、白色地磚廣場、兩段寬階梯、花台、坡道：LibraryFront.tsx（2026-12-22 使用者：階梯與正面白色地磚廣場再三確認）
      const yP = baseY + 0.22;
      { // 門廊地板中間那一格（兩排圓柱之間，平的）留給 10/07 慶祝
        const [cx, cz] = xz(0, 0.72);
        Object.assign(LIB_PLAZA, { x: cx, z: cz, y: yP, u, n, ha: W / 2 - 0.27, hb: 0.42 });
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
      // 2026-12-22 照正射影像＋2025/9 街景重畫：不是一座宮殿塔樓，是灰色的凸出門面——兩端各一座灰塔柱（側面一排小方窗、
      // 頂上往外翹的混凝土大簷），中間兩大片玻璃窗帶、上緣一條紅磚；後面的淺藍大屋頂在 admin.ts。
      const FRONT = 0.15, BACK = 0.3, HU = 0.95;
      const cTop = baseY + floors * FLOOR_H + 0.42;
      block(A('wall:greystone'), rectAt(...xz(0, (FRONT - BACK) / 2), u, n, HU, (FRONT + BACK) / 2), footY, cTop, 0);
      for (const sg of [-1, 1]) {
        const pa = sg * (HU - 0.14), pf = FRONT + 0.1;
        block(A('wall:greystone'), rectAt(...xz(pa, (pf - BACK) / 2), u, n, 0.17, (pf + BACK) / 2), footY, cTop + 0.1, 0);
        for (let f = 0; f < 5; f++) { // 塔柱外側的小方窗
          const y0 = baseY + (f + 0.42) * FLOOR_H * 0.92, o = pa + sg * 0.174;
          const q = (bb: number, y: number) => P(o, bb, y);
          quad(A('trim'), [q(pf - 0.24, y0 - 0.02), q(pf - 0.08, y0 - 0.02), q(pf - 0.08, y0 + 0.17), q(pf - 0.24, y0 + 0.17)], [u[0] * sg, 0, u[1] * sg]);
          const q2 = (bb: number, y: number) => P(o + sg * 0.003, bb, y);
          quad(A('glass'), [q2(pf - 0.22, y0), q2(pf - 0.1, y0), q2(pf - 0.1, y0 + 0.15), q2(pf - 0.22, y0 + 0.15)], [u[0] * sg, 0, u[1] * sg]);
        }
        // 往外翹的混凝土大簷
        plate(A('wall:stone'), [P(pa - 0.2, -BACK, cTop + 0.1), P(pa + 0.2, -BACK, cTop + 0.1), P(pa + 0.2, pf + 0.24, cTop + 0.24), P(pa - 0.2, pf + 0.24, cTop + 0.24)], 0.06);
      }
      // 正面大玻璃窗帶（二～三樓一整片、四樓一整片），前面一點點，灰框
      const glass = A('glass'), GW = HU - 0.36;
      const band = (y0: number, y1: number) => {
        quad(glass, [P(-GW, FRONT + 0.012, y0), P(GW, FRONT + 0.012, y0), P(GW, FRONT + 0.012, y1), P(-GW, FRONT + 0.012, y1)], [n[0], 0, n[1]]);
        for (let k = 0; k <= 8; k++) { const a = -GW + (k / 8) * GW * 2; tube(A('trim'), P(a, FRONT + 0.02, y0), P(a, FRONT + 0.02, y1), 0.01, 0.01, 4); }
        tube(A('trim'), P(-GW, FRONT + 0.02, (y0 + y1) / 2), P(GW, FRONT + 0.02, (y0 + y1) / 2), 0.01, 0.01, 4);
      };
      band(baseY + 1.6 * FLOOR_H, baseY + 2.85 * FLOOR_H);
      band(baseY + 3.15 * FLOOR_H, baseY + 3.95 * FLOOR_H);
      block(A('wall:coral'), rectAt(...xz(0, FRONT + 0.01), u, n, GW + 0.03, 0.02), baseY + 4.12 * FLOOR_H, cTop - 0.05, 0); // 上緣一條紅磚
      block(A('wall:stone'), rectAt(...xz(0, FRONT * 0.5 + 0.02), u, n, GW + 0.03, FRONT * 0.5 + 0.06), cTop - 0.02, cTop + 0.05, 0);
      // 一樓門廊：抬高的紅磚平台、四根紅柱（白柱礎）、紅色額枋＋彩繪、灰藍瓦小屋簷
      const fy = baseY + 0.22, porchTop = baseY + 1.45 * FLOOR_H;
      const brick = A('brick:paving'), gr = A('wall:granite');
      block(brick, rectAt(...xz(0, FRONT + 0.16), u, n, HU + 0.02, 0.18), footY, fy, 0);
      const cols = [-0.84, -0.32, 0.32, 0.84];
      for (const a of cols) {
        block(A('wall:white'), rectAt(...xz(a, FRONT + 0.24), u, n, 0.09, 0.09), fy, fy + 0.14, 0.02);
        tube(A('pillar:red'), P(a, FRONT + 0.24, fy + 0.14), P(a, FRONT + 0.24, porchTop - 0.16), 0.055, 0.055, 12);
      }
      // 額枋：紅色主樑＋一條青綠彩繪帶＋兩端金色雀替
      block(A('pillar:red'), rectAt(...xz(0, FRONT + 0.24), u, n, 0.96, 0.07), porchTop - 0.2, porchTop - 0.06, 0.01);
      quad(A('paint:teal'), [P(-0.88, FRONT + 0.312, porchTop - 0.17), P(0.88, FRONT + 0.312, porchTop - 0.17), P(0.88, FRONT + 0.312, porchTop - 0.1), P(-0.88, FRONT + 0.312, porchTop - 0.1)], [n[0], 0, n[1]]);
      for (const a of cols) block(A('paint:gold'), rectAt(...xz(a, FRONT + 0.26), u, n, 0.12, 0.06), porchTop - 0.27, porchTop - 0.2, 0.01);
      const pp = rectAt(...xz(0, FRONT + 0.15), u, n, 1, 0.17);
      capPoly(A('roof:sky'), pp, porchTop - 0.06, false);
      tiledRoof(offsetPoly(pp, 0.03), porchTop - 0.06, 1, 0.05, 3, bi);
      const canopy = porchTop;
      const dp = xz(0, FRONT + 0.012);
      doors.push(dp[0], baseY + 0.22, dp[1], Math.atan2(n[0], n[1]), bi);
      // 紅磚大階梯：從門廊往下到門前地坪，中間一道扶手，兩側灰石矮牆
      // （2026-12-08 使用者：比例不對、破圖 → 縮成跟中央量體差不多寬、深度約 4 公尺，矮牆改成一整道斜面，不再一階一塊）
      const S0 = FRONT + 0.34, NS = 6, TREAD = 0.033, HW = HU;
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
      for (let k = 0; k <= NS; k += 3) { const yy = fy - (k * drop) / (NS + 1); tube(gr, P(0, S0 + k * TREAD, yy - 0.02), P(0, S0 + k * TREAD, yy + 0.12), 0.009, 0.009, 5); }
      // 旗桿：立在門廊雨庇上面、中央大窗前面，一路高過屋頂；頂上一面中華民國國旗（青天白日滿地紅）
      const poleB = FRONT + 0.25, poleTop = canopy + 0.06 + 0.5 * FLOOR_H; // 旗桿立在門廊屋簷上、大玻璃窗前，約半層樓高（使用者 2026-12-08）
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
     * 管理學院正門（朝南、面向粉紅色地磚廣場；照 Google 街景）：灰色石材門框（兩根方柱一路到頂、二樓高一道橫樑，上面是「管理學院」字），
     * 中間是往內凹的半弧形玻璃帷幕（從一樓一路到頂樓）；前面三階台階＋粉紅色地磚廣場。
     */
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

    // 圖資大樓、管理學院、體育健康中心、學生活動中心是平屋頂（行政大樓兩翼是灰藍瓦屋頂，照使用者附的正面照片）（街景、空拍）；其他照 OSM
    /**
     * 學人會館屋頂（2026-12-09 使用者附空拍：「屋頂往兩側斜的，且有太陽能板」）：L 形三段，各一個雙坡屋頂，
     * 兩面斜坡鋪滿一格一格的太陽能板。西翼南北向（屋脊南北）、南翼分東西兩段（屋脊東西）。r＝地圖公尺 [x0, z0, x1, z1]。
     */
    function guestRoof(y0: number): number {
      // 大樓本身斜了約 6 度（南翼的牆 (450,138)→(486,142)）：屋頂在跟牆對齊的 (u, v) 座標裡畫，r＝[u0, v0, u1, v1]
      const TH = Math.atan2(4, 36), cT = Math.cos(TH), sT = Math.sin(TH);
      const wings: Array<{ r: [number, number, number, number]; ridgeX: boolean }> = [];
      GUEST_WINGS.forEach(([u0, u1, v0, v1], i) => wings.push({ r: [u0, v0, u1, v1], ridgeX: i > 0 }));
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
    if (b.roof === 'hip' || b.roof === 'gable') top = tiledRoof(poly, top, b.style === 'gym' ? 5 : small ? 3 : 4, 0.15, roofTone, bi);
    else if (b.style !== 'utility') {
      // 平屋頂：奶油白女兒牆（圓頂）
      const inner = offsetPoly(poly, 0.06);
      sweep(A('trim'), inner, [[0, top, 1, 0], [0, top + 0.12, 1, 0], [-0.03, top + 0.16, 0.4, 1], [-0.07, top + 0.12, -1, 0.3]]);
      top += 0.16;
    }
    // 窗戶、陽台
    if (!NO_WINDOWS.has(b.style)) {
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
      }
      // 門：最長那一邊的中央，拱形門框＋藍門
      if (b.name && !small) {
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

    if (b.name) topOf.set(b.name, top);
    const [ccx, ccz] = centroid(poly);
    centers.push(ccx, baseY, ccz, top - baseY);
  });

  // 停車場不再蓋太陽能板棚架（2026-12-08 使用者：停車場不要藍色，改成白色地面畫停車格，見 AreaPads）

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
  };
}
