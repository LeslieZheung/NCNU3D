// 2026-12-08 使用者陸續補充的幾處（公尺座標，x 往東、z 往南）：
//  - 管理學院中庭的十字人行道（空拍照）：玻璃帷幕前一塊粉紅地磚平台，一條粉紅步道穿過草坪到十字路口，
//    左邊通到管院往外凸的圓弧那一側、右邊接階梯、往前繼續走出中庭；每個轉角一塊灰色碎石，上面鋪淺色碎石的扇形。
//  - 科技學院幾個角落的停車場（Google 地圖：科院三館機車停車場、西角停車場、科院二館機車停車場、兩個汽車停車場）。
//  - 主環道草皮上的小羊拍照區（Google 地圖 23.9537066, 120.9318010，田馥甄樹那片草坪）。

import { campus } from '../data/types';
import { centroid, type P2 } from '../lib/geo';

export type ExtraPadKind = 'pink' | 'gravel' | 'gravelLight' | 'infield' | 'stair';
export interface ExtraPad { k: ExtraPadKind; poly: P2[]; lift: number }

/** 管理學院中庭：以玻璃帷幕那面牆為基準的區域座標（a＝沿牆、b＝往中庭裡面） */
const WA: P2 = [-213.6, -136.4], WB: P2 = [-159.5, -128.4];
const L = Math.hypot(WB[0] - WA[0], WB[1] - WA[1]);
const E: P2 = [(WB[0] - WA[0]) / L, (WB[1] - WA[1]) / L];
const N: P2 = [E[1], -E[0]]; // 往北＝往中庭裡
const T0 = (-176 - WA[0]) * E[0] + (-137 - WA[1]) * E[1];
const O: P2 = [WA[0] + E[0] * T0, WA[1] + E[1] * T0];
const W = (a: number, b: number): P2 => [O[0] + E[0] * a + N[0] * b, O[1] + E[1] * a + N[1] * b];
const rect = (a0: number, a1: number, b0: number, b1: number): P2[] => [W(a0, b0), W(a1, b0), W(a1, b1), W(a0, b1)];
/** 扇形：圓心 (ca, cb)、半徑 r，從角度 t0 掃到 t1（a 軸＝0） */
const fan = (ca: number, cb: number, r: number, t0: number, t1: number): P2[] => {
  const out: P2[] = [W(ca, cb)];
  for (let i = 0; i <= 12; i++) { const t = t0 + ((t1 - t0) * i) / 12; out.push(W(ca + Math.cos(t) * r, cb + Math.sin(t) * r)); }
  return out;
};

const PATH_HW = 2; // 步道半寬
const CROSS_B0 = 47, CROSS_B1 = 54; // 十字橫向那一段
const PI = Math.PI;

function courtyard(): ExtraPad[] {
  const out: ExtraPad[] = [];
  const pink = (p: P2[]) => out.push({ k: 'pink', poly: p, lift: 0.045 });
  const corner = (a0: number, a1: number, b0: number, b1: number, ca: number, cb: number, r: number, t0: number, t1: number) => {
    out.push({ k: 'gravel', poly: rect(a0, a1, b0, b1), lift: 0.03 });
    out.push({ k: 'gravelLight', poly: fan(ca, cb, r, t0, t1), lift: 0.037 });
  };
  // 玻璃帷幕前的平台＋兩邊的碎石扇形
  pink(rect(-9, 9, 0.5, 5));
  corner(-9, -PATH_HW, 5, 12, -PATH_HW, 5, 7, PI / 2, PI);
  corner(PATH_HW, 9, 5, 12, PATH_HW, 5, 7, 0, PI / 2);
  // 直向步道
  pink(rect(-PATH_HW, PATH_HW, 5, CROSS_B0));
  // 十字路口上方兩塊大扇形（往玻璃帷幕那邊）
  corner(-11, -PATH_HW, CROSS_B0 - 9, CROSS_B0, -PATH_HW, CROSS_B0, 9, PI, PI * 1.5);
  corner(PATH_HW, 11, CROSS_B0 - 9, CROSS_B0, PATH_HW, CROSS_B0, 9, PI * 1.5, PI * 2);
  // 橫向：左到管院圓弧凸出處、右到階梯
  pink(rect(-13, 31, CROSS_B0, CROSS_B1));
  // 往外那一段＋兩邊扇形
  pink(rect(-PATH_HW, PATH_HW, CROSS_B1, CROSS_B1 + 14));
  corner(-9, -PATH_HW, CROSS_B1, CROSS_B1 + 7, -PATH_HW, CROSS_B1, 7, PI / 2, PI);
  corner(PATH_HW, 9, CROSS_B1, CROSS_B1 + 7, PATH_HW, CROSS_B1, 7, 0, PI / 2);
  // 右端的階梯：一階一階深淺交錯
  for (let i = 0; i < 8; i++) out.push({ k: i % 2 ? 'gravelLight' : 'stair', poly: rect(31 + i * 0.8, 31.8 + i * 0.8, CROSS_B0, CROSS_B1), lift: 0.045 });
  return out;
}

/** 行政大樓的局部座標：原點在西北角，a 往東、b 往南（公尺） */
const AT = (7 * PI) / 180;
export const ADMIN_FRAME = { O: [124.4, -80.5] as P2, U: [Math.cos(AT), Math.sin(AT)] as P2, V: [-Math.sin(AT), Math.cos(AT)] as P2 };
const admAt = (a: number, b: number): P2 => [ADMIN_FRAME.O[0] + ADMIN_FRAME.U[0] * a + ADMIN_FRAME.V[0] * b, ADMIN_FRAME.O[1] + ADMIN_FRAME.U[1] * a + ADMIN_FRAME.V[1] * b];
/** 行政大樓西側的廣場（空拍、衛星圖、街景）：灰白地磚大廣場，中間一塊菱形草地圍著噴水池，四角幾塊小菱形 */
function adminPlaza(): ExtraPad[] {
  const out: ExtraPad[] = [], b0 = 13, b1 = 69;
  const west: P2[] = [];
  for (let i = 0; i <= 14; i++) { const t = -PI / 2 + (PI * i) / 14; west.push(admAt(-14 - Math.cos(t) * 20, 41 + Math.sin(t) * 28)); }
  const east: P2[] = [];
  for (let i = 0; i <= 10; i++) { const b = b1 + ((b0 - b1) * i) / 10; east.push(admAt(11 - 5.4 * ((b - 41.2) / 29) ** 2 - 1.2, b)); }
  out.push({ k: 'pink', poly: [...west, ...east], lift: 0.03 });
  const [ca, cb] = [-13.8, 39.4]; // 噴水池
  const dia = (a: number, b: number, ra: number, rb: number): P2[] => [admAt(a - ra, b), admAt(a, b - rb), admAt(a + ra, b), admAt(a, b + rb)];
  out.push({ k: 'gravel', poly: dia(ca, cb, 10.4, 12.4), lift: 0.036 });
  out.push({ k: 'infield', poly: dia(ca, cb, 9.4, 11.4), lift: 0.042 });
  for (const [a, b] of [[-22, 22], [-22, 57], [-4, 20], [-4, 60]]) { out.push({ k: 'gravel', poly: dia(a, b, 3.2, 3.8), lift: 0.036 }); out.push({ k: 'infield', poly: dia(a, b, 2.4, 3), lift: 0.042 }); }
  return out;
}

let PADS: ExtraPad[] | null = null;
export function extraPads(): ExtraPad[] {
  return (PADS ??= [...courtyard(), ...adminPlaza()]);
}

/** 樹不種在這些範圍（中庭步道、科院停車場） */
export function noTreePolys(): P2[][] {
  const sheep: P2[] = [];
  for (let i = 0; i < 16; i++) { const t = (i / 16) * PI * 2; sheep.push([SHEEP_SPOT[0] + Math.cos(t) * 16, SHEEP_SPOT[1] + Math.sin(t) * 10]); }
  const bus: P2[] = [[BUS_STOP.x - 8, BUS_STOP.z - 8], [BUS_STOP.x + 8, BUS_STOP.z - 8], [BUS_STOP.x + 8, BUS_STOP.z + 8], [BUS_STOP.x - 8, BUS_STOP.z + 8]];
  const plaza: P2[] = [];
  for (let i = 0; i < 16; i++) { const t = (i / 16) * PI * 2; plaza.push([TECH_PLAZA.c[0] + Math.cos(t) * TECH_PLAZA.r, TECH_PLAZA.c[1] + Math.sin(t) * TECH_PLAZA.r]); }
  const cafe: P2[] = [];
  for (let i = 0; i < 20; i++) { const t = (i / 20) * PI * 2; cafe.push([CAFE_COURT.c[0] + Math.cos(t) * (CAFE_COURT.outer + 2), CAFE_COURT.c[1] + Math.sin(t) * (CAFE_COURT.outer + 2)]); }
  return [...extraPads().map((p) => p.poly), sheep, bus, plaza, cafe, CAFE_FRONT, HUM_SOUTH, [humAt(-15, 0), humAt(0, 0), humAt(0, 60), humAt(-15, 60)],
    ...FAN_PALMS.map(([x, z]) => [[x - 5, z - 5], [x + 5, z - 5], [x + 5, z + 5], [x - 5, z + 5]] as P2[]), ...DORM_YARDS.map((d) => d.yard),
    // 宿舍大門前後不種樹（不然會擋住門）
    ...DORM_YARDS.flatMap((d) => d.walls.map(([a, b]) => { const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2; return Array.from({ length: 12 }, (_, i) => [mx + Math.cos((i / 12) * PI * 2) * 12, mz + Math.sin((i / 12) * PI * 2) * 12] as P2); })), ...techLots().moto, ...techLots().cars];
}

/** 科技學院周圍的停車場（照 OSM 的範圍，用位置挑出來） */
let LOTS: { moto: P2[][]; cars: P2[][] } | null = null;
export function techLots() {
  if (LOTS) return LOTS;
  const near = (c: P2, x: number, z: number, r: number) => Math.hypot(c[0] - x, c[1] - z) < r;
  const moto: P2[][] = [], cars: P2[][] = [];
  for (const a of campus.areas) {
    const c = centroid(a.poly) as P2;
    if (!near(c, -300, -500, 200)) continue;
    // 科院三館機車停車場（北）、西角機車停車場、科院二館機車停車場（南，OSM 沒名字的鋪面）
    if ((a.kind === 'paved' && a.name === '機車停車場') || (a.kind === 'paved' && near(c, -311, -355, 10))) moto.push(a.poly);
    else if (a.kind === 'parking') cars.push(a.poly);
  }
  LOTS = { moto, cars };
  return LOTS;
}

export const TECH_LOT_LABELS: Array<{ text: string; at: [number, number] }> = [
  // 2026-12-09 使用者：科院那兩個停車場地標刪掉（停車場本身照舊）
  { text: '學人會館公車站', at: [524, 122] },
  { text: '日池', at: [-305, -268] },
  // 2026-12-08 使用者指出：學生餐廳、學生活動中心
  { text: '學生餐廳', at: [-372, 82] },
  { text: '污水處理廠', at: [2, 330] },
  { text: '桃米警衛室', at: [253, 272] }, // 2026-12-09 跟著警衛室搬到機車道彎道東側
  { text: '學生活動中心', at: [-250, 168] },
];

/** 小羊拍照區：兩小群白色小羊（照片：左邊三隻、右邊三隻），公尺座標＋朝向 */
export const SHEEP_SPOT: P2 = [244, -323];
export const SHEEP: Array<{ x: number; z: number; rot: number; s: number }> = [
  { x: -9, z: -1, rot: 0.6, s: 0.9 },
  { x: -5, z: -2, rot: -0.3, s: 1 },
  { x: -4, z: 1.5, rot: 0.9, s: 1 },
  { x: 4, z: -3, rot: -0.8, s: 0.95 },
  { x: 5, z: -0.5, rot: 0.2, s: 1 },
  { x: 5.5, z: 2.2, rot: -0.2, s: 1.05 },
];

/** 學人會館公車站：迴車道內側、學人會館東北角（公尺座標）；yaw＝候車亭正面朝東（迴車道、大學路） */
export const BUS_STOP = { x: 521, z: 127, yaw: Math.PI / 2 };

/** 管理學院中庭範圍（隨機種樹不種這裡，改種下面那一片櫻花） */
export const COURT_RECT: P2[] = rect(-14, 38, 0, CROSS_B1 + 14);
/** 管理學院中庭：步道兩旁的草地上都是櫻花（2026-12-08 使用者） */
export function courtyardCherries(): P2[] {
  const out: P2[] = [];
  const pads = extraPads();
  const inPad = (x: number, z: number) => pads.some((p) => { let c = false; const q = p.poly; for (let i = 0, j = q.length - 1; i < q.length; j = i++) { if ((q[i][1] > z) !== (q[j][1] > z) && x < ((q[j][0] - q[i][0]) * (z - q[i][1])) / (q[j][1] - q[i][1]) + q[i][0]) c = !c; } return c; });
  for (let b = 8; b <= 44; b += 5.5) for (let a = -10; a <= 24; a += 5.5) {
    if (Math.abs(a) < 4.5) continue;
    const [x, z] = W(a + ((b * 7) % 3) - 1, b);
    let near = false;
    for (const [dx, dz] of [[0, 0], [2.5, 0], [-2.5, 0], [0, 2.5], [0, -2.5]]) if (inPad(x + dx, z + dz)) near = true;
    if (!near) out.push([x, z]);
  }
  return out;
}

/** 日池（2026-12-08 使用者：科技學院南邊那個池塘）中心，公尺座標 */
export const SUN_POND: P2 = [-305, -268];

/** 污水處理廠聯絡道上的閘門（公尺）；yaw＝閘門橫跨的方向垂直於道路 */
export const SEWAGE_GATE = { x: 6, z: 292, dir: [-0.163, 0.987] as P2 };

/**
 * 人文學院的局部座標（公尺）：原點＝西北角、a 沿北牆往東（0～86）、b 往南（0～69）。整棟在 humanities.ts 照空拍畫。
 * 中間是空的中庭、種兩三棵樹（2026-12-08 使用者）。
 */
export const HUM_O: P2 = [-8.6, -29.4];
export const HUM_U: P2 = [0.98969, 0.14323];
export const HUM_V: P2 = [-0.14323, 0.98969];
export const humAt = (a: number, b: number): P2 => [HUM_O[0] + HUM_U[0] * a + HUM_V[0] * b, HUM_O[1] + HUM_U[1] * a + HUM_V[1] * b];
/** 中庭：讓開南、北兩座凸出來的樓 */
export const HUM_COURT: P2[] = ([[21, 21], [29, 21], [29, 17], [38, 17], [38, 27], [54, 27], [54, 21], [62, 21], [62, 48], [51, 48], [51, 43], [34, 43], [34, 52], [25, 52], [25, 48], [21, 48]] as P2[]).map(([a, b]) => humAt(a, b));
export const HUM_TREES: P2[] = [humAt(28, 30), humAt(33, 39), humAt(52, 35)];
/** 學生活動中心東側、機車道口的蒲葵（2026/9 街景）：[x, z, 高]（公尺） */
export const FAN_PALMS: Array<[number, number, number]> = [[-203, 131.5, 17], [-196, 133, 19], [-188.5, 144, 16], [-189.5, 152, 18], [-190.5, 160, 15.5], [-191.5, 168, 17.5], [-192.5, 176, 16]];
/** 西南角的平台＋南緣矮屋 [a0, a1, b0, b1]（矮屋再往南到 b＝88） */
export const HUM_TERRACE: [number, number, number, number] = [-23, 11, 59, 80];
/** 大門進來、主樓與觀景台之間那一長條白色地磚廣場（2024/12 空拍、2026/9 街景）[a0, a1, b0, b1] */
export const HUM_PASSAGE: [number, number, number, number] = [-14.5, 0, 9, 59];
/** 平台、矮屋的範圍（不種樹；太陽能棚也不蓋到這裡） */
export const HUM_SOUTH: P2[] = [humAt(-24, 58), humAt(0, 58), humAt(0, 70), humAt(15, 70), humAt(15, 90), humAt(-24, 90)];

/** 科技學院中間的圓形花台（空拍 2026-12-08）：一圈矮牆、中間十字步道、四棵椰子樹（OSM 公尺） */
export const TECH_PLAZA = { c: [-287.2, -488] as P2, r: 9 };
/** 大草原上彎彎曲曲的小水溝（空拍，長滿草的淺溝；OSM 公尺） */
export const LAWN_DITCH: P2[] = [[-246, -60], [-236, -48], [-226, -44], [-214, -50], [-202, -46], [-194, -32], [-198, -18], [-188, -8], [-172, -12], [-160, -4], [-152, 10], [-138, 14], [-126, 6]];

/**
 * 學生餐廳（2026-12-08 使用者：「學生餐廳是半弧形建築、有地下室」，附照片）：L 形主樓的內角有一道半弧形的翼，
 * 弧內是下沉一層樓的廣場（紅磚擋土牆、一道樓梯往下），弧形翼面向廣場是紅磚柱廊＋綠色鏤空欄杆，頂樓是架空鐵皮棚。
 * c：弧心（OSM 公尺）；r：下沉廣場半徑；outer：弧形翼外緣；a0..a1：弧形翼的角度範圍（x 東、z 南）
 */
// 2026-12-09 使用者：半弧形一層樓就是 OSM 上那棟弧形的「米娅私廚」（在 L 型學生餐廳東南邊），鐵皮棚外高內低；
// 下沉廣場在弧的內側（西北，夾在弧形翼和 L 型本體之間）
export const CAFE_COURT = { c: [-356, 108] as P2, r: 12.5, outer: 21, a0: -0.45, a1: 2.05 };
/** 學生餐廳正面（L 型主樓朝中庭那兩面）到下沉廣場之間：整片紅色壓花地坪、不種樹（2026-12-09 使用者：前面是紅磚地板，不是草地） */
export const CAFE_FRONT: P2[] = [[-336, 66], [-375, 66], [-375, 113], [-336, 113]];

/** 凸包（OSM 公尺） */
function hull(pts: P2[]): P2[] {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o: P2, a: P2, b: P2) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo: P2[] = [], up: P2[] = [];
  for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (const q of [...p].reverse()) { while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  return [...lo.slice(0, -1), ...up.slice(0, -1)];
}
/**
 * 宿舍中庭（2026-12-08 使用者附照片）：男、女生宿舍圍出來的中庭只有草皮、沒有樹；
 * 開口那一側用紅磚牆圍起來，中間一座紅磚門柱、綠瓦門頂的黑色鐵門（關著）。
 * yard：中庭範圍（宿舍外框的凸包）；walls：凸包上不貼著大樓的長邊（開口），要砌牆
 */
export const DORM_YARDS: Array<{ yard: P2[]; walls: Array<[P2, P2]> }> = campus.buildings
  .filter((b) => b.name === '男生宿舍' || b.name === '女生宿舍')
  .map((b) => {
    const h = hull(b.poly);
    const idx = (q: P2) => b.poly.findIndex((v) => v[0] === q[0] && v[1] === q[1]);
    const walls: Array<[P2, P2]> = [];
    for (let i = 0; i < h.length; i++) {
      const a = h[i], c = h[(i + 1) % h.length];
      const ia = idx(a), ic = idx(c), n = b.poly.length;
      const adjacent = Math.abs(ia - ic) === 1 || Math.abs(ia - ic) === n - 1;
      if (!adjacent && Math.hypot(c[0] - a[0], c[1] - a[1]) > 12) walls.push([a, c]);
    }
    // 只留最長的那一段（真正的開口）；其他是外框上的小凹口
    walls.sort((p, q) => Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]) - Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]));
    const [A0, C0] = walls[0];
    // 2026-12-09 使用者：中間那一翼跟兩側一樣凸出到外緣 → 把中間翼的端頭推到開口線上；
    // 圍牆分成兩段，圍住中間翼左右兩個缺口，各一座門
    const L = Math.hypot(C0[0] - A0[0], C0[1] - A0[1]), ux = (C0[0] - A0[0]) / L, uz = (C0[1] - A0[1]) / L, nx = -uz, nz = ux;
    let t0 = Infinity, t1 = -Infinity;
    for (const v of b.poly) {
      const t = (v[0] - A0[0]) * ux + (v[1] - A0[1]) * uz, dd = (v[0] - A0[0]) * nx + (v[1] - A0[1]) * nz;
      if (t < 0.25 * L || t > 0.75 * L || dd <= 0 || dd > 15) continue;
      if (dd > 1.5) { v[0] -= nx * (dd - 1); v[1] -= nz * (dd - 1); }
      if (dd <= 1.5 || dd > 3) { t0 = Math.min(t0, t); t1 = Math.max(t1, t); }
    }
    const at = (t: number): P2 => [A0[0] + ux * t, A0[1] + uz * t];
    if (t0 < t1) return { yard: h, walls: [[A0, at(t0)], [at(t1), C0]] as Array<[P2, P2]> };
    return { yard: h, walls: [walls[0]] };
  });
