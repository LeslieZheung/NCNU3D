// 校園網格：把校園切成 6 公尺一格，每格記「地表覆蓋」「平滑地表高度」「離島緣的距離」。
// 島嶼、建築、樹、路燈、動物都從這一份網格拿高度，所以只算一次（getGrid 單例）。
//
// 黏土玩具風（2026/12/07 改版）：
//  - 島的外形＝校園邊界（OSM）圓滑化（Chaikin）＋機車道坡道半島，用有號距離場（SDF）表示，邊緣是平順曲線
//  - 地表高度不再量化成一層一層，而是真實高程模糊兩次後的平滑曲面；島緣往下捲成大圓角（RIM_M）

import { campus, type Area, type Peninsula } from '../data/types';
import { GRAD_PLAZA, GRAD_TERRACE, SAC_TERRACE, TEACH_COURT } from './pavings';
import { ADMIN_FORECOURT, CAFE_COURT, DORM_YARDS } from './campusExtras';
/** 中庭判定：圍牆內縮 1.5 公尺以內也算（步道停在牆外） */
const offsetYard = (y: Array<[number, number]>, _q: [number, number]) => y;
import { BASE_ELEV, BUILDING_EXAG, CELL, CELL_M, FLOOR_M, M, RIM_M, TERRAIN_EXAG } from '../lib/config';
import { bbox, centroid, distToSeg, makeSegField, pointInPoly, type P2 } from '../lib/geo';
import elevGate21 from '../data/elevGate21.json';
import { CAR_ROAD_OUT, GATE21_PENINSULAS, GATE21_ROADS, HWY21 } from './spotsGate21';
import { applyParking } from './parking';
import { HUM_COURT, HUM_O, HUM_U } from './campusExtras';
import { FAC_APTS, FAC_HOUSES, FAC_LANE, GUEST_SHIFT, facHousePoly } from './facultyData';
import { HUT_POLY } from './coffeeHutData';
import { LIB_OUTLINE, LIB_SITE, libSiteY, libTerrain } from './librarySunkenData';
import { BALL_CLEARING, BALLFIELD, LIB_SIDE_PLAZAS, LIB_CAR_LOT, LIB_MOTO_LOT, LIB_NORTH_PAVES, GARAGE_DROP, GARAGE_LANE, MGMT_HILL, OUTDOOR, RESERVE_POLY, SEISMIC_POLY, STAR_PLAZA, stadium, TEMPLE_YARD, TRACK, TRI_POLY } from './spotsHidden';

/** 人院戶外劇場：南北長約 36、東西寬約 21 公尺的腰果形鋪面 */
export const THEATER = { x: -52, z: 13, rx: 10.5, rz: 18 };
export const THEATER_POLY: P2[] = Array.from({ length: 20 }, (_, i) => {
  const t = (i / 20) * Math.PI * 2;
  // 西側中段往內收一點（腰果形）
  const pinch = 1 - 0.16 * Math.max(0, -Math.cos(t)) * Math.cos(Math.sin(t) * 1.6) ** 2;
  return [THEATER.x + THEATER.rx * Math.cos(t) * pinch, THEATER.z + THEATER.rz * Math.sin(t)] as P2;
});

/** 地表覆蓋種類（數字小的先畫、會被後面的蓋掉） */
export const C = {
  Outside: 0, Forest: 1, Green: 2, Lawn: 3, Park: 4, Residential: 5,
  Main: 6, Service: 7, Plaza: 8, Foot: 9, Parking: 10, Paved: 11,
  Court: 12, Field: 13, Track: 14, Water: 15, Building: 16,
} as const;

export interface Grid {
  nx: number; nz: number;
  /** 網格左上角（公尺） */
  x0: number; z0: number;
  inside: Uint8Array;
  /** 這一格在機車道坡道半島上 */
  pen: Uint8Array;
  cover: Uint8Array;
  /** 格子中心到島緣的有號距離（公尺，島內為正） */
  sdf: Float32Array;
  /** 地表高度（場景單位，含島緣圓角下彎） */
  h: Float32Array;
  /** 地表高度（場景單位，不含圓角；平台底面、側牆照這個算） */
  hr: Float32Array;
  /** 水面高度（場景單位；只有水的格子有意義） */
  hw: Float32Array;
  /** 這一格屬於哪一塊命名區域（campus.areas 的索引，沒有 = -1） */
  area: Int16Array;
  /** 離島嶼邊緣幾格（chamfer 距離） */
  edge: Float32Array;
}

const AREA_ORDER: Record<string, number> = {
  forest: 1, lawn: 2, park: 3, residential: 4, parking: 5, paved: 6, plaza: 7,
  court: 8, track: 9, field: 10, water: 11,
};
const AREA_COVER: Record<string, number> = {
  forest: C.Forest, lawn: C.Lawn, park: C.Park, residential: C.Residential, parking: C.Parking,
  paved: C.Paved, plaza: C.Plaza, court: C.Court, track: C.Track, field: C.Field, water: C.Water,
};
const FLATTEN = new Set(['parking', 'paved', 'plaza', 'court', 'track', 'field']);

/**
 * 正門口到台21線那一帶的細高程（open-meteo，40 公尺一格、模糊過；data/raw/elevation-gate21.json → src/data/elevGate21.json）。
 * 校園的高程網格只到 x＝720 公尺，台21線在它外面（會被夾成邊上的值，公路變成在山頂上）。x 640～720 之間跟原本的網格漸變接起來。
 */
function elevGate21At(x: number, z: number): number {
  const p = elevGate21;
  const fx = Math.max(0, Math.min(p.nx - 1.001, ((x - p.x0) / (p.x1 - p.x0)) * (p.nx - 1)));
  const fz = Math.max(0, Math.min(p.nz - 1.001, ((z - p.z0) / (p.z1 - p.z0)) * (p.nz - 1)));
  const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
  const at = (a: number, b: number) => p.values[b * p.nx + a];
  return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
}
const smooth01 = (a: number, b: number, t: number) => { const s = Math.max(0, Math.min(1, (t - a) / (b - a))); return s * s * (3 - 2 * s); };

function elevationAt(x: number, z: number): number {
  const base = elevationCoarse(x, z);
  const p = elevGate21;
  const w = smooth01(640, 720, x) * (1 - smooth01(p.z1, p.z1 + 80, z)) * smooth01(p.z0 - 80, p.z0, z);
  return w > 0 ? base * (1 - w) + elevGate21At(x, z) * w : base;
}

function elevationCoarse(x: number, z: number): number {
  const e = campus.elevation;
  const fx = ((x - e.x0) / (e.x1 - e.x0)) * (e.n - 1);
  const fz = ((z - e.z0) / (e.z1 - e.z0)) * (e.n - 1);
  const i = Math.max(0, Math.min(e.n - 2, Math.floor(fx)));
  const j = Math.max(0, Math.min(e.n - 2, Math.floor(fz)));
  const u = Math.max(0, Math.min(1, fx - i)), v = Math.max(0, Math.min(1, fz - j));
  const at = (a: number, b: number) => e.values[b * e.n + a];
  return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
}

/** Chaikin 圓滑化（封閉多邊形）：每一輪把每個角切成兩個點，3 輪後就是平順曲線 */
export function chaikin(poly: P2[], iters: number): P2[] {
  let p = poly;
  for (let it = 0; it < iters; it++) {
    const out: P2[] = [];
    for (let i = 0; i < p.length; i++) {
      const a = p[i], b = p[(i + 1) % p.length];
      out.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
    }
    p = out;
  }
  return p;
}

/** 兩個 SDF 的圓滑聯集（k 公尺內的接縫做成圓角，坡道半島接上主島不會有尖角） */
function smoothUnion(a: number, b: number, k: number) {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.max(a, b) + h * h * k * 0.25;
}

export const OUTLINE = chaikin(campus.boundary, 3);

/**
 * 科技學院後方的「隱藏點」（2026-12-08 使用者：科院後方道路還可以往後，是暨大隱藏的農場跟咖啡園，走到底有一間土地公廟
 * ＝埔里大坪福安宮；另外有暨大狗舍）。校園邊界畫在這些地方的旁邊或剛好切過，島接兩塊半島出去：
 *  - 往福安宮的小路（OSM 的服務道路，從科技學院後面一路往南到廟前）
 *  - 暨大狗舍（Google 地圖 23.95565, 120.92455）
 */
/** 汽車專用道路的尺寸常數（要放在最前面：下面的模組初始化函式會用到，放後面會踩到 TDZ 整頁當掉） */
export const CAFE_ROAD = { name: '汽車專用道路', w: 7, walk: 2.8, walkName: '汽車專用道路人行道' };
(function addHiddenPeninsulas() {
  const list = (campus.peninsulas ??= []);
  if (list.some((p) => p.name === '往福安宮的小路')) return;
  list.push(
    {
      name: '往福安宮的小路', r: 26,
      pts: [[-545, -362], [-568, -356], [-582, -356], [-604, -339], [-617, -317], [-618, -250], [-600, -171], [-592, -142], [-591, -124], [-588, -99], [-602, -78]],
    },
    // 咆嘯山莊（原暨大狗舍）往北延伸到約 -605（2026-12-09）
    { name: '暨大狗舍', r: 40, pts: [[-498, -528], [-512, -560], [-484, -592]] },
    // 西側山坡（2026-12-08 使用者：往福安宮那條路貼著島緣很奇怪，土地再往外擴；咖啡園、狗舍、農場周圍都是森林）
    { name: '西側山坡', r: 32, k: 40, pts: [[-545, -575], [-585, -470], [-612, -340], [-622, -200], [-622, -40], [-612, 120]] },
    // 機車道坡道不再是孤零零一條（使用者 2026-12-08「機車道那邊超怪，單獨只有一條；附近都納入，周圍都是森林」）：
    // 坡道兩側整片山坡一起接進來，跟島圓滑相連（k 大一點，接縫不會凹一塊）
    { name: '機車道周圍的森林', r: 72, k: 45, pts: [[180, 470], [148, 570], [112, 655], [82, 706]] },
    // 正門口到台21線（汽車專用道髮夾彎、台21線、新校碑；spotsGate21.ts）
    ...GATE21_PENINSULAS,
  );
  campus.roads.push(...GATE21_ROADS);
  // 福安宮（土地公廟）後面沒有路（2026-12-08 使用者）：廟後往南、往西的步道都拿掉
  campus.roads = campus.roads.filter((r) => !(r.kind === 'foot' && r.pts.some((q) => q[0] < -580 && q[1] > -66)));
  // 路從北邊的碎石空地東緣進到廟的院子口（正射影像）；院子裡不再有步道
  campus.roads = campus.roads.filter((r) => !(r.kind === 'foot' && Math.hypot(r.pts[0][0] + 593.3, r.pts[0][1] + 84) < 1.5));
  for (const r of campus.roads) if (r.kind === 'service' && r.pts.some((q) => Math.hypot(q[0] + 587, q[1] + 99.3) < 1.5)) r.pts = [...r.pts.filter((q) => q[1] < -120), [-588.7, -108], [-587.2, -97], [-588.8, -87.5]];
  campus.areas.push({ kind: 'lawn', name: '福安宮院子', flat: true, poly: TEMPLE_YARD });
  // 綜合教學大樓與教育學院之間的通道：整條鋪白色瓷磚、不種樹（2026-12-08 使用者）
  // 只整平、不種樹；鋪面在 pavings.ts 照正射影像描（2026-12-22）
  campus.areas.push({ kind: 'lawn', name: '綜合教學大樓與教育學院之間通道', flat: true, poly: TEACH_COURT });
  // 教育學院北面：弧形坡道、大學路進來的步道都照正射影像另外鋪了（pavings.ts），地圖上原本那兩條只留接頭，不然會從鋪面旁邊露出一條細邊（2026-12-23）
  for (const r of campus.roads) if (r.kind === 'foot') {
    if (Math.hypot(r.pts[0][0] - 21, r.pts[0][1] + 116) < 1.5 && Math.hypot(r.pts[r.pts.length - 1][0] - 61, r.pts[r.pts.length - 1][1] + 96) < 1.5) r.pts = [[59, -101.7], [61, -96]];
    else if (Math.hypot(r.pts[0][0] - 43, r.pts[0][1] + 133) < 1.5 && Math.hypot(r.pts[r.pts.length - 1][0] - 40, r.pts[r.pts.length - 1][1] + 113) < 1.5) r.pts = [[43.9, -133], [43.2, -126.6]];
  }
  // 污水處理廠（2026-12-08 使用者）：旁邊那塊米色鋪面拿掉；從機車道接一條小路到房子前，路口有閘門（BusStop.tsx 的 SewageGate）
  campus.areas = campus.areas.filter((a) => a.name !== '汙水處理廠');
  {
    const b = campus.buildings.find((bb) => !bb.name && bb.poly.some((q) => Math.abs(q[0] - 10.3) < 0.5 && Math.abs(q[1] - 310.4) < 0.5));
    if (b) b.name = '污水處理廠';
  }
  // 機車道校門旁往右的小路：實際上沒有（2026-12-08 使用者）
  campus.roads = campus.roads.filter((r) => !(r.kind === 'foot' && r.pts.some((q) => Math.abs(q[0] - 322) < 1 && Math.abs(q[1] - 372) < 1)));
  campus.roads.push({ kind: 'service', name: '污水處理廠聯絡道', w: 5, pts: [[14, 245], [9, 270], [4, 304]] });
  // 咖啡園西側往北那條服務道路：再往北是校外（2026-12-08 使用者：路到一半截掉），只留到咖啡園北端
  // 宿舍中庭只有草皮（2026-12-08 使用者）：步道進到中庭裡的那一段拿掉，只留圍牆外面的部分
  {
    const out: typeof campus.roads = [];
    for (const r of campus.roads) {
      if (r.kind !== 'foot' || !DORM_YARDS.some((d) => r.pts.some(([x, z]) => pointInPoly(x, z, d.yard)) || r.pts.some((p, i) => i > 0 && DORM_YARDS.some((d) => pointInPoly((p[0] + r.pts[i - 1][0]) / 2, (p[1] + r.pts[i - 1][1]) / 2, d.yard))))) { out.push(r); continue; }
      const dense: P2[] = [];
      for (let i = 1; i < r.pts.length; i++) {
        const [ax, az] = r.pts[i - 1], [bx, bz] = r.pts[i];
        const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 1.5));
        for (let k = 0; k < n; k++) dense.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]);
      }
      dense.push(r.pts[r.pts.length - 1]);
      let cur: P2[] = [];
      const inYard = (q: P2) => DORM_YARDS.some((d) => pointInPoly(q[0], q[1], offsetYard(d.yard, q)));
      for (const q of dense) {
        if (inYard(q)) { if (cur.length > 1) out.push({ ...r, pts: cur }); cur = []; } else cur.push(q);
      }
      if (cur.length > 1) out.push({ ...r, pts: cur });
    }
    campus.roads = out;
  }
  for (const r of campus.roads) {
    const i = r.pts.findIndex((q) => Math.abs(q[0] + 574) < 1.5 && Math.abs(q[1] + 499) < 1.5);
    if (i > 0 && r.pts.some((q) => Math.abs(q[0] + 614) < 1.5 && Math.abs(q[1] + 559) < 1.5)) r.pts = r.pts.slice(0, i + 1);
  }
  // 行道樹（使用者 2026-12-08）：兩側都是樹
  //  - 籃球場那個路口（機車道與宿舍車道交會）一路往下到棒球場前面的機車道
  //  - 主環道：校門口進來的大學路，沿北邊大弧線、轉往南經管理學院西側，一路到學生活動中心（使用者追加：延伸到學生活動中心）
  // 往土地公廟（福安宮）那條路兩側都是櫻花（2026-12-08 使用者）：科技學院後方路口 → 農場北緣 → 一路往南到廟前
  campus.treeRows.push({
    species: 'cherry', name: '往福安宮的櫻花', off: 5, step: 8,
    pts: [[-393, -335], [-412, -329], [-439, -330], [-484, -342], [-510, -354], [-527, -364], [-542, -364], [-560, -360], [-582, -356], [-604, -339], [-618, -317], [-618, -250], [-600, -172], [-592, -142], [-591, -124], [-588, -99]],
  });
  campus.treeRows.push(
    {
      species: 'broadleaf', name: '籃球場路口到棒球場行道樹', off: 6.5, step: 9,
      pts: [[-397, 406], [-439, 449], [-451, 463], [-507, 529], [-510, 536], [-507, 546], [-484, 587], [-480, 598], [-478, 604], [-477, 630], [-480, 646]],
    },
    {
      species: 'broadleaf', name: '主環道（校門到學生活動中心）行道樹', off: 8.5, step: 9,
      pts: [[558, -6], [557, -46], [554, -76], [547, -114], [536, -151], [517, -195], [491, -237], [451, -281], [428, -302], [418, -309], [359, -346], [316, -362],
        [259, -376], [179, -385], [-16, -412], [-102, -422], [-143, -424], [-172, -420], [-201, -402], [-217, -386], [-232, -365], [-241, -335], [-242, -302],
        [-248, -268], [-286, 14], [-296, 58], [-276, 96], [-262, 109], [-258, 112], [-228, 117]],
    },
  );
  // 棒球場：OSM 的「壘球場」多邊形換成照衛星量的扇形（整平用）；周圍沒有樹的空地當草地（不整平，射箭場、烤肉區照原本的坡）
  const ball = campus.areas.find((a) => a.name === '壘球場');
  if (ball) ball.poly = BALLFIELD;
  campus.areas.push({ kind: 'lawn', name: '棒球場周邊草地', poly: BALL_CLEARING });
  // 星空廣場（StarPlaza.tsx 自己畫鋪面）：OSM 的廣場改成整平的草地，不再畫一塊平的鋪面；四周一整圈樹，南邊留開口
  const star = campus.areas.find((a) => a.name === '星空廣場');
  if (star) { star.kind = 'lawn'; star.flat = true; }
  {
    const ring: P2[] = [];
    for (let a = 125; a <= 415; a += 12) ring.push([STAR_PLAZA.c[0] + Math.cos((a * Math.PI) / 180) * 27, STAR_PLAZA.c[1] + Math.sin((a * Math.PI) / 180) * 27]);
    campus.treeRows.push({ species: 'broadleaf', name: '星空廣場周圍的樹', off: 4.5, step: 6.5, pts: ring });
  }
  // 學生活動中心前的三角綠地（StudentTriangle.tsx）
  campus.areas.push({ kind: 'lawn', name: '學生活動中心前三角綠地', poly: TRI_POLY });
  // 田徑場：跑道外框、內場換成同一個標準橢圓（寬度一致），拿掉疊在內場上的另一塊足球場（兩塊同高會閃爍）
  {
    const tr = campus.areas.find((a) => a.kind === 'track' && a.name === '田徑場');
    const inner = campus.areas.find((a) => a.kind === 'field' && a.name === '田徑場');
    if (tr && inner) {
      tr.poly = stadium(TRACK.r + TRACK.lanes * TRACK.lw + 0.6, 48);
      inner.poly = stadium(TRACK.r, 48);
      const dup = campus.areas.findIndex((a) => a.kind === 'field' && !a.name && a.poly.length === 4 && pointInPoly(a.poly[0][0] + 2, a.poly[0][1] + 2, tr.poly));
      if (dup >= 0) campus.areas.splice(dup, 1);
    }
  }
  // 宿舍前球場：OSM 的「網球場」實際是羽球場（2026-12-08 使用者：籃球場、羽球場、排球場）；線、網、籃框在 Courts.tsx
  for (const a of campus.areas) if (a.kind === 'court' && a.sport === 'tennis') { a.name = '羽球場'; a.sport = 'badminton'; }
  // 耐震實驗室（SeismicLab.tsx）：建築＋前面的水泥空地整平
  {
    const i = campus.buildings.findIndex((b) => b.name === '地震館');
    if (i >= 0) campus.buildings.splice(i, 1);
  }
  campus.areas.push({ kind: 'lawn', name: '耐震實驗室基地', flat: true, poly: SEISMIC_POLY });
  // 球場東側往機車道的坡：草皮＋樹（2026-12-08 使用者：擋土牆拿掉，斜坡都是草皮跟樹木），樓梯（z 約 360～364）兩邊留開
  campus.treeRows.push(
    { species: 'broadleaf', name: '球場東側坡上的樹（北段）', off: 1.8, step: 6, pts: [[-226, 336], [-225, 356]] },
    { species: 'broadleaf', name: '球場東側坡上的樹（南段）', off: 1.8, step: 6, pts: [[-224.5, 369], [-224, 393]] },
  );
  // 中區戶外探索教育中心（OutdoorCenter.tsx）：OSM 的範圍換成照正射影像量的上層（草地、低空區），整平；南邊低一層的繩索場另外整平；北邊那塊沒名字的停車場切到基地北緣
  {
    const oc = campus.areas.find((a) => a.name === '中區戶外探索教育中心');
    if (oc) { oc.poly = OUTDOOR.site; oc.kind = 'lawn'; oc.flat = true; }
    const pk = campus.areas.find((a) => a.kind === 'parking' && !a.name && a.poly.some((p) => Math.abs(p[0] + 196) < 1 && Math.abs(p[1] - 327) < 1));
    if (pk) pk.poly = [[-188, 250], [-183, 214], [-154, 217], [-158, 257], [-147, 260], [-151, 286], [-192, 286]];
    campus.areas.push({ kind: 'lawn', name: '中高空繩索場', flat: true, poly: OUTDOOR.field });
  }
  // 勵學坡東端：收在行政大樓西側圓弧廣場的邊緣（廣場鋪面在 campusExtras），不壓過噴水池
  for (const r of campus.roads) if (r.name === '勵學坡') { const e = r.pts[r.pts.length - 1]; if (Math.abs(e[0] - 130) < 2 && Math.abs(e[1] + 38) < 2) r.pts = [r.pts[0], [-55, -63.2], [-22, -60.3], [0, -58.2], [24.5, -54], [40, -52.6], [71.5, -45.8]]; }
  // 大學路北段：主環道只到綜合教學大樓停車場口，再往西是林子裡一條三公尺多的柏油小徑（正射影像）
  {
    const m = campus.roads.find((r) => r.kind === 'main' && r.pts.some((p) => Math.abs(p[0] + 155.3) < 1 && Math.abs(p[1] + 186) < 1));
    if (m) {
      m.pts = [...m.pts.filter((p) => p[0] > -40), [-52, -171.5], [-62, -178]];
      campus.roads.push({ kind: 'service', name: '管理學院地下停車場車道', w: 5, pts: GARAGE_LANE }); // 2026-12-23 使用者：「管理學院有地下室停車場」（2026/10 環景：車道一路開進院子底下）
    }
  }
  // 行政大樓正門：大學路支線、門前那條紅磚鋪面都照正射影像的實際位置（2026-12-22；大樓改回 1:1 之後階梯不會再碰到馬路）
  {
    const near = (r: { pts: P2[] }, x: number, z: number) => r.pts.some((p) => Math.abs(p[0] - x) < 1.5 && Math.abs(p[1] - z) < 1.5);
    for (const r of campus.roads) {
      if (r.name !== '大學路' || r.kind !== 'service') continue;
      if (near(r, 170, -63) && near(r, 165, -32)) { r.pts = [[180, -111], [175.6, -92], [171.8, -72], [168.9, -56], [166.8, -42]]; r.w = 8; r.wide = true; }
      else if (near(r, 165, -32) && near(r, 156, 41)) { r.pts = [[166.8, -42], [164.2, -22], [161.6, -4], [158.8, 16], [156, 41]]; r.w = 8; r.wide = true; }
    }
    campus.areas.push({ kind: 'plaza', name: '行政大樓前廣場', poly: ADMIN_FORECOURT });
    campus.roads = campus.roads.filter((r) => !(r.kind === 'foot' && near(r, 151, -37) && near(r, 156, -37)));
  }
  // 勵學坡兩側的學院大門（2026-12-08 使用者附照片；大門、裝置藝術在 CampusArt.tsx）：
  // 人文學院大門在人文學院主樓與西側觀景台之間那條南北向通道的北口，綜合教學大樓大門在綜合教學大樓與教育學院之間通道的南口，
  // 兩座門隔著勵學坡相望（衛星：同一條南北向步道穿過勵學坡）。
  {
    // 人文學院西側那棟沒名字的兩層樓＝觀景台（使用者：凸出來的平台是觀景台，下面沒東西）→ buildingGeometry 畫成架空平台
    const deck = campus.buildings.find((b) => !b.name && b.poly.some((q) => Math.abs(q[0] + 24.7) < 0.6 && Math.abs(q[1] + 23.8) < 0.6));
    if (deck) deck.name = '人文學院觀景台';
    // OSM 教育學院往西伸到綜合教學大樓的那一條（寬 6 公尺）剛好堵住通道口，衛星上是空的 → 切到通道東側
    const edu = campus.buildings.find((b) => b.name === '教育學院');
    if (edu) {
      const i = edu.poly.findIndex((q) => Math.abs(q[0] + 15.4) < 0.6 && Math.abs(q[1] + 81.6) < 0.6);
      const nx = edu.poly[i + 1];
      if (i >= 0 && nx && Math.abs(nx[0] + 14.5) < 0.6) edu.poly.splice(i, 2, [1.8, -80.1]);
    }
    cafeRoad();
    // 兩座大門到勵學坡是十幾公尺寬的白色鋪面（pavings.ts）
    // 照正射影像鋪成一整片的地方，OSM 的細步道拿掉：管院正門、體育館前；研究生宿舍廣場改成照影像的形狀
    const at0 = (r: { kind: string; pts: P2[] }, x: number, z: number) => Math.hypot(r.pts[0][0] - x, r.pts[0][1] - z) < 1.5;
    campus.roads = campus.roads.filter((r) => !(r.kind === 'plaza' && at0(r, -178.3, -83.7)) && !(r.kind === 'foot' && at0(r, -273.7, 185.4)));
    for (const r of campus.roads) if (r.kind === 'foot' && (at0(r, -426.5, 350.8) || at0(r, -421.4, 352.2) || at0(r, -437.4, 348.6))) r.pts = r.pts.map(([x, z]) => [x, z - 5.5] as P2);
    const gp = campus.areas.find((a) => a.kind === 'plaza' && a.name === '廣場' && a.poly.some((q) => Math.abs(q[0] + 423) < 1.5 && Math.abs(q[1] - 476) < 1.5));
    campus.areas = campus.areas.filter((a) => a.name !== '女生研究宿舍晒衣場'); // 改用 pavings.ts 的棋盤格
    // 學生活動中心東側（正射影像）：大樓前的平台只有約 8 公尺寬；兩條接馬路的小水泥塊改在 pavings.ts
    for (const a of campus.areas) if (a.name === '晚點廣場') a.poly = SAC_TERRACE;
    campus.roads = campus.roads.filter((r) => !(r.kind === 'foot' && (at0(r, -183.3, 165.3) || at0(r, -200, 182.3))));
    for (const r of campus.roads) if (r.name === '梵谷步道') { const e = r.pts[r.pts.length - 1]; if (Math.abs(e[0] + 72) < 1 && Math.abs(e[1] + 181.6) < 1) r.pts[r.pts.length - 1] = [-76, -185.4]; }
    if (gp) { gp.kind = 'lawn'; gp.flat = true; gp.poly = GRAD_PLAZA; }
    // 人院戶外劇場（觀景台西邊草地上的不規則鋪面，照衛星量）
    campus.areas.push({ kind: 'plaza', name: '人院戶外劇場', poly: THEATER_POLY });
  }
  // 圖書資訊大樓：外框換成照正射影像重量的（1:1；2026-12-08 拉長兩翼的那段拿掉）
  {
    const lib = campus.buildings.find((b) => b.name === '圖書資訊大樓');
    if (lib) lib.poly = LIB_OUTLINE;
    const hut = campus.buildings.find((b) => b.name === '咖啡塾');
    if (hut) hut.poly = HUT_POLY;
    // 學人會館：東端靠迴車道那一塊凸出（x 510～523、z 116～139）是一層樓的候車長廊＋白色門廳（BusStop.tsx 自己畫），
    // 從四層樓主樓切掉（2026-12-09 使用者附照片：「右側有屋簷就是等公車地方」）
    // 教職員宿舍區（2026-12-09 使用者給座標，衛星圖＋街景）：建置腳本照格點放的小屋換成衛星圖上的實際位置（馬蹄形兩圈）
    // ＋北邊兩棟五層公寓。2026-12-09 使用者：整座島是動物森友會風格，自己刻的房子太怪 → 一律用教學區大樓同一套建模（buildingGeometry）。
    // 外圈那條 U 形路 OSM 標成步道，衛星圖上是一條車道（大學路）→ 改成 service。
    if (campus.buildings.some((b) => b.generated && String(b.id).startsWith('house-'))) {
      const keep = campus.buildings.filter((b) => !b.generated);
      campus.buildings.length = 0;
      campus.buildings.push(...keep);
      FAC_HOUSES.forEach((h, i) => campus.buildings.push({ id: `fac-house-${i}`, name: '教職員宿舍', levels: 2, est: true, style: 'cream', roof: 'hip', tower: 0, poly: facHousePoly(h) }));
      FAC_APTS.forEach((a, i) => a.slabs.forEach(([x0, z0, x1, z1], k) => campus.buildings.push({ id: `fac-apt-${i}-${k}`, name: '教職員公寓', levels: 5, est: true, style: 'cream', roof: 'flat', tower: 0, poly: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]] })));
      const ring = campus.roads.find((r) => r.kind === 'foot' && r.pts.some((p) => Math.abs(p[0] - 595) < 2 && Math.abs(p[1] - 267) < 2) && r.pts.some((p) => Math.abs(p[0] - 430) < 2));
      if (ring) { ring.kind = 'service'; ring.w = 5; ring.name = '大學路'; }
      campus.roads.push({ kind: 'foot', name: '', w: 2.8, pts: FAC_LANE });
    }
    const guest = campus.buildings.find((b) => b.name === '學人會館');
    if (guest && guest.poly.some((p) => p[1] < 125 && p[0] > 512)) {
      const i0 = guest.poly.findIndex((p) => Math.abs(p[0] - 510) < 2 && Math.abs(p[1] - 139) < 2);
      const i1 = guest.poly.findIndex((p) => Math.abs(p[0] - 519) < 2 && Math.abs(p[1] - 157) < 2);
      if (i0 >= 0 && i1 > i0) guest.poly.splice(i0 + 1, i1 - i0 - 1, [519.5, 139.8]);
      guest.poly = guest.poly.map(([x, z]) => [x + GUEST_SHIFT[0], z + GUEST_SHIFT[1]] as P2);
      guest.roof = 'gable';
    }
  }
  // 圖書資訊大樓：正門前的緩坡廣場在 buildingGeometry（libraryFront）；這裡是北側小廣場、兩個停車場（樹圍著，南邊靠大樓那側不種）
  campus.areas.push(
    // 2026-12-09：北側小廣場的鋪面拿掉——它整塊壓在北邊地下室下沉入口上（坑被一片平地蓋住一半），那裡交給 LibrarySunken 的坑＋外圈地坪
    { kind: 'parking', name: '圖資大樓停車場', poly: LIB_CAR_LOT },
    { kind: 'paved', name: '圖書館機車停車場', poly: LIB_MOTO_LOT },
  );
  // 圖書館正面左右兩側（2026-12-09 使用者圈起來）：北側（機車停車場南邊到正門廣場）、南側（大樓南面到停車棚東邊、往南到大學路轉彎處）
  // 都是白色地磚廣場。兩個地下室下沉入口的坑（含擋土牆、外圈地坪）挖掉不鋪，東邊停在大學路路緣外 1.5 公尺。
  {
    LIB_SIDE_PLAZAS.length = 0;
    // 2026-12-22 對 2023 正射影像、2025/1 空拍：大樓南面到大學路轉彎處是草地跟樹林（只有一小塊水泥地）→ 南側那片拿掉；
    LIB_SIDE_PLAZAS.push(
      [[-303.6, -26.5], [-298, -26.5], [-298, -16], [-295.8, -16], [-295.8, -7.6], [-303.6, -7.6]],
    );
    LIB_SIDE_PLAZAS.push(...LIB_NORTH_PAVES); // 北側轉角空地、步道、人行道：鋪面畫在 LibMoto.tsx
    for (const [i, poly] of LIB_SIDE_PLAZAS.entries()) campus.areas.push({ kind: 'plaza', name: i ? '圖書館北側廣場' : '圖書館南側廣場', poly });
  }
  for (const [lot, nm] of [[LIB_CAR_LOT, '圖資大樓停車場周圍的樹']] as Array<[P2[], string]>) {
    const xs = lot.map((p) => p[0]), zs = lot.map((p) => p[1]);
    const x0 = Math.min(...xs) - 3.5, x1 = Math.max(...xs) + 3.5, z0 = Math.min(...zs) - 3.5, z1 = Math.max(...zs);
    campus.treeRows.push({ species: 'broadleaf', name: nm, off: 1.6, step: 6, pts: [[x0, z1], [x0, z0], [x1, z0], [x1, z1]] });
  }
  // 管理學院四周都是樹（2026-12-08 使用者）：外面繞一圈
  // 勵學坡兩側一路密密排著兩道高高的柏樹（空拍 2026-12-08）：圖書館前路口 → 大草原東端
  campus.treeRows.push({ species: 'cypress', name: '勵學坡柏樹', off: 8.5, step: 3.2, pts: [[-268, -85.5], [-215, -82.5], [-141.5, -74], [-97, -67.6], [-28, -60.9]] });
  // 空拍（2025/1）：柏樹一路排到人文學院、教育學院東端；兩座大門相望的那條通道留空
  campus.treeRows.push({ species: 'cypress', name: '勵學坡柏樹（東段）', off: 8.5, step: 3.2, pts: [[4, -57.6], [24.5, -54], [72, -45.8]] });
  campus.treeRows.push({ species: 'broadleaf', name: '管理學院周圍的樹', off: 2.5, step: 7, pts: [[-235, -210], [-99, -210], [-99, -103], [-235, -103], [-235, -210]] });
  // 暨大原住民保留地：一片整平的草地（IndigenousReserve.tsx）
  campus.areas.push({ kind: 'lawn', name: '原住民保留地', flat: true, poly: RESERVE_POLY });
  // 原點．暨大行旅（CampusInn.tsx）：建築格擴大成整個基地（ㄈ字形本體＋中庭＋西側草地），網格整平成同一個高度——
  // 現場房子跟前面的草地同高；只整平房子本身的話，西邊是下坡，草地會低一大截、房子像蓋在高台上
  const inn = campus.buildings.find((b) => b.name === '暨大行旅');
  if (inn) {
    const O: P2 = [-479.8, 22.5], U: P2 = [0.98131, 0.19241], N: P2 = [-0.19241, 0.98131];
    const W = (a: number, b: number): P2 => [O[0] + U[0] * a + N[0] * b, O[1] + U[1] * a + N[1] * b];
    inn.poly = [W(-15, -1), W(47, -1), W(47, 53.4), W(-15, 53.4)];
  }
  // 停車場照衛星圖重畫、男女宿中間的路、兩段畫偏的大學路（parking.ts）
  applyParking();
})();

/**
 * 島比校園邊界再往外長多少公尺（2026-12-08 使用者：「周圍再延伸一點，不要剛剛好，這樣邊緣超奇怪」）：
 * OSM 的校園邊界貼著建築畫，島緣的大圓角會從建築、校門旁邊直接往下彎。往外多一圈草地，邊上的東西才站在平地上。
 * 用距離場往外長（轉角自然變圓），機車道坡道的半島不跟著變胖。
 */
export const ISLAND_GROW_M = 50; // 2026-12-08 使用者：森林再擴大，原本 20 再加 30 公尺

/** 校園邊界（圓滑後）的有號距離（公尺，邊界內為正），還沒往外長 */
const OUTLINE_FIELD = makeSegField(OUTLINE, true);
const outlineSdf = OUTLINE_FIELD.signed;

/** 島嶼外形的有號距離（公尺，島內為正）；grow＝校園邊界往外長多少（預設 ISLAND_GROW_M，0＝原本的校園範圍＋半島） */
const PEN_FIELDS = new Map<Peninsula, ReturnType<typeof makeSegField>>();
export function islandSdf(x: number, z: number, grow = ISLAND_GROW_M): number {
  let v = outlineSdf(x, z) + grow;
  for (const p of campus.peninsulas ?? []) {
    let f = PEN_FIELDS.get(p);
    if (!f) PEN_FIELDS.set(p, (f = makeSegField(p.poly ?? p.pts, !!p.poly)));
    const dp = p.poly ? -f.signed(x, z) : f.dist(x, z);
    v = smoothUnion(v, p.r - dp, p.k ?? 14);
  }
  return v;
}

/**
 * 島緣上的建築（2026-12-08，使用者回報島邊有一棟懸在外面「破圖」）：
 * OSM 的校園邊界畫得比建築緊，有幾棟一半在島外。中心在島緣附近或島外的（校外的廟、民宅）拿掉；
 * 其他頂點離島緣不到 BLDG_EDGE_M 的，整棟沿著往島內的方向推進來，不會蓋在往下彎的圓角上。
 * 在這裡（getGrid 之前）做一次，網格的建築格、樹、標籤、鏡頭導覽都用調整後的位置。
 */
const BLDG_EDGE_M = 11;
(function fitBuildingsToIsland() {
  const keep: typeof campus.buildings = [];
  for (const b of campus.buildings) {
    const [cx, cz] = centroid(b.poly);
    // 校外不校外看原本的校園邊界（島往外長了 ISLAND_GROW_M，不能讓校外的廟、民宅跟著長回來）
    const cs = islandSdf(cx, cz, 0);
    // 有名字的校內建築（例如地震館）推進來保留；校外的廟、它旁邊的廁所、沒名字的民宅在島緣附近就拿掉
    // 福安宮（土地公廟）也屬於暨大（使用者 2026-12-08），在半島上，照常保留
    const named = !!b.name && b.name !== '廁所';
    if (b.name === '警衛室') continue;
    // 機車道的四果坑（桃米）警衛室：BusStop.tsx MotoGuardHouse 照街景另外做（2026-12-09 衛星圖確認位置）
    if (b.name === '四果坑警衛室') continue;
    // 研究生宿舍中間的「水塔、熱水器」：現場沒有這棟白色方塊（使用者 2026-12-08）
    if (b.name === '研究生宿舍水塔、熱水器') continue;
    // 福安宮（土地公廟）與旁邊的小屋在 HiddenSpots 照街景另外做
    if (b.name === '福安宮' || (b.name === '廁所' && Math.hypot(cx + 600, cz + 75) < 35)) continue; // 汽車道校門的警衛室在 CampusGate 照街景另外做（白牆、灰浪板屋頂、紅磚字牆）
    if (cs < 0 || (!named && cs < 8)) continue;
    let poly = b.poly;
    for (let it = 0; it < 4; it++) {
      let worst = Infinity, wi = 0;
      poly.forEach(([x, z], i) => { const d = islandSdf(x, z); if (d < worst) { worst = d; wi = i; } });
      if (worst >= BLDG_EDGE_M) break;
      const [x, z] = poly[wi], e = 1.5;
      let gx = islandSdf(x + e, z) - islandSdf(x - e, z), gz = islandSdf(x, z + e) - islandSdf(x, z - e);
      const L = Math.hypot(gx, gz) || 1;
      gx /= L; gz /= L;
      const push = BLDG_EDGE_M - worst + 0.5;
      poly = poly.map(([px, pz]) => [px + gx * push, pz + gz * push] as P2);
    }
    keep.push(poly === b.poly ? b : { ...b, poly });
  }
  campus.buildings.splice(0, campus.buildings.length, ...keep);
})();

/** 島緣的大圓角：離邊緣 d 公尺的地表往下彎多少公尺（四分之一圓，邊上剛好垂直接側牆） */
export function rimDrop(d: number): number {
  if (d >= RIM_M) return 0;
  const t = RIM_M - Math.max(0, d);
  return RIM_M - Math.sqrt(Math.max(0, RIM_M * RIM_M - t * t));
}

/**
 * 圖書館與學生餐廳之間那條汽車專用道路（2026-12-09 使用者附座標 23.95046, 120.92590 與街景）：
 * 筆直雙線柏油路、兩側紅色邊線；北側一條灰褐色磚鋪人行道，再過去是一道矮的水泥擋土牆（牆後草坡）、路燈沿人行道一排；
 * 南側是落葉地與一排大樹，學生餐廳在樹後面。路寬 7 公尺、人行道 2.8 公尺（地圖公尺）。
 */
/** 折線往左右平移 d 公尺（d＜0＝往北：這條路由西往東，法向量 (-dz, dx) 朝南），頭尾各縮 trim 公尺避開路口 */
export function offsetLine(pts: P2[], d: number, trim = 0): P2[] {
  const out: P2[] = pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [p[0] - ((b[1] - a[1]) / L) * d, p[1] + ((b[0] - a[0]) / L) * d] as P2;
  });
  if (trim > 0 && out.length >= 2) {
    const cut = (p: P2, q: P2): P2 => { const L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, t = Math.min(trim / L, 0.45); return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; };
    out[0] = cut(out[0], out[1]);
    out[out.length - 1] = cut(out[out.length - 1], out[out.length - 2]);
  }
  return out;
}
function cafeRoad() {
  const r = campus.roads.find((x) => x.name === CAFE_ROAD.name);
  if (!r || campus.roads.some((x) => x.name === CAFE_ROAD.walkName)) return;
  r.w = CAFE_ROAD.w;
  r.edge = 'red';
  campus.roads.push({ kind: 'foot', name: CAFE_ROAD.walkName, w: CAFE_ROAD.walk, pave: 'brick', pts: offsetLine(r.pts, -(CAFE_ROAD.w / 2 + CAFE_ROAD.walk / 2 + 0.1), 6) });
}

/** 圖書館、管理學院到科技學院那一整塊平地的範圍（公尺），和它的高度（＝圖書館北側大學路的路面） */
const FLAT_AREA: P2[] = [[-392, -150], [-392, -440], [-205, -440], [-196, -402], [-207, -382], [-222, -360], [-228, -296], [-219, -290], [-166, -266], [-171, -205], [-249, -205], [-249, -150]];
const FLAT_Y = 35.7;

let GRID: Grid | null = null;
export function getGrid(): Grid {
  if (!GRID) GRID = buildGrid();
  return GRID;
}

function buildGrid(): Grid {
  const pts: P2[] = [...campus.boundary];
  let maxR = 0;
  for (const p of campus.peninsulas ?? []) { pts.push(...p.pts); maxR = Math.max(maxR, p.r); }
  const bb = bbox(pts);
  const pad = 3 * CELL_M + maxR + ISLAND_GROW_M;
  const x0 = Math.floor((bb.minX - pad) / CELL_M) * CELL_M;
  const z0 = Math.floor((bb.minZ - pad) / CELL_M) * CELL_M;
  const nx = Math.ceil((bb.maxX + pad - x0) / CELL_M);
  const nz = Math.ceil((bb.maxZ + pad - z0) / CELL_M);
  const N = nx * nz;
  const inside = new Uint8Array(N);
  const pen = new Uint8Array(N);
  const cover = new Uint8Array(N);
  const sdf = new Float32Array(N);
  const hm = new Float32Array(N); // 公尺
  const area = new Int16Array(N).fill(-1);
  const cx = (i: number) => x0 + (i + 0.5) * CELL_M;
  const cz = (k: number) => z0 + (k + 0.5) * CELL_M;

  // 1. 島嶼範圍與高程（真實高程，不量化）
  for (let k = 0; k < nz; k++) {
    for (let i = 0; i < nx; i++) {
      const id = k * nx + i;
      const x = cx(i), z = cz(k);
      sdf[id] = islandSdf(x, z);
      if (sdf[id] <= 0) continue;
      inside[id] = 1;
      if (outlineSdf(x, z) + ISLAND_GROW_M <= 0) pen[id] = 1;
      // 半島（校園邊界外接出去的山坡）預設是森林；路、建築、區域之後照常蓋上去
      cover[id] = outlineSdf(x, z) + ISLAND_GROW_M <= 0 ? C.Forest : C.Green;
      hm[id] = (elevationAt(x, z) - BASE_ELEV) * TERRAIN_EXAG;
    }
  }

  const cellsIn = (poly: P2[]): number[] => {
    const b = bbox(poly);
    const i0 = Math.max(0, Math.floor((b.minX - x0) / CELL_M)), i1 = Math.min(nx - 1, Math.ceil((b.maxX - x0) / CELL_M));
    const k0 = Math.max(0, Math.floor((b.minZ - z0) / CELL_M)), k1 = Math.min(nz - 1, Math.ceil((b.maxZ - z0) / CELL_M));
    const out: number[] = [];
    for (let k = k0; k <= k1; k++) for (let i = i0; i <= i1; i++) {
      const id = k * nx + i;
      if (inside[id] && pointInPoly(cx(i), cz(k), poly)) out.push(id);
    }
    return out;
  };

  // 2. 區域（草地、球場、停車場、水池…）
  const areaCells = new Map<Area, number[]>();
  const sorted = campus.areas.map((a, ix) => ({ a, ix })).sort((p, q) => AREA_ORDER[p.a.kind] - AREA_ORDER[q.a.kind]);
  for (const { a, ix } of sorted) {
    const cells = cellsIn(a.poly);
    areaCells.set(a, cells);
    for (const id of cells) {
      // 西側（福安宮那一帶）沒有河：桃米溪的外框在這裡貼著島緣跑，會畫出一條藍色細河（2026-12-08 使用者）→ 這一段不算水
      if (a.kind === 'water' && a.name === '桃米溪' && cx(id % nx) < -540 && cz(Math.floor(id / nx)) < 480) { cover[id] = C.Green; continue; }
      cover[id] = AREA_COVER[a.kind];
      if (a.kind === 'lawn' || a.kind === 'park' || a.kind === 'forest') area[id] = ix;
    }
  }

  // 3. 道路：只記「這一格是路」（給樹、路燈、動物判斷）；路面本身另外畫成平順的緞帶（Roads.tsx）。
  //    路寬不到一格的也至少連成一條：半寬至少 0.72 格（格子中心到角的距離），斜線也不會斷。
  const ROAD_ORDER = { foot: 0, plaza: 1, service: 2, main: 3 } as const;
  const ROAD_COVER = { foot: C.Foot, plaza: C.Plaza, service: C.Service, main: C.Main } as const;
  const roads = [...campus.roads].sort((a, b) => ROAD_ORDER[a.kind] - ROAD_ORDER[b.kind]);
  for (const r of roads) {
    const half = r.kind === 'foot' ? Math.max(r.w / 2, CELL_M * 0.5) : Math.max(r.w / 2, CELL_M * 0.72);
    const kind = r.moto ? C.Main : ROAD_COVER[r.kind];
    for (let s = 1; s < r.pts.length; s++) {
      const [ax, az] = r.pts[s - 1], [bx, bz] = r.pts[s];
      const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - half - x0) / CELL_M)), i1 = Math.min(nx - 1, Math.ceil((Math.max(ax, bx) + half - x0) / CELL_M));
      const k0 = Math.max(0, Math.floor((Math.min(az, bz) - half - z0) / CELL_M)), k1 = Math.min(nz - 1, Math.ceil((Math.max(az, bz) + half - z0) / CELL_M));
      for (let k = k0; k <= k1; k++) for (let i = i0; i <= i1; i++) {
        const id = k * nx + i;
        if (!inside[id]) continue;
        if (r.kind === 'foot' && (cover[id] === C.Water || cover[id] === C.Track)) continue;
        if (distToSeg(cx(i), cz(k), ax, az, bx, bz) <= half) cover[id] = kind;
      }
    }
  }

  // 3-平. 圖書館、管理學院到科技學院這一整塊幾乎是平的（2026-12-23 使用者：「管理學院前面馬路到科技學院一路都平的，沒有高度落差」
  //       「包含管院靠馬路那側停車場高度一致」「除了月池有明顯四周變高，其他都是正常平的」；2024/12、2026/12 空中環景也看得到馬路、
  //       停車場、草地、科技學院齊平）。以前只有圖書館前面墊高，過了管院馬路突然掉 6 公尺。
  //       整塊拉到門前大學路的高度，外圍慢慢接回原來的山坡；中間的池子另外低一截，四周的岸比水面高。
  {
    const S = (t: number) => { const u = Math.max(0, Math.min(1, t)); return u * u * (3 - 2 * u); };
    const away = (x: number, z: number, P: P2[]) => { if (pointInPoly(x, z, P)) return 0; let d = Infinity; for (let e = 0; e < P.length; e++) { const a = P[e], b = P[(e + 1) % P.length]; d = Math.min(d, distToSeg(x, z, a[0], a[1], b[0], b[1])); } return d; };
    const keep = campus.buildings.filter((b) => b.name === '管理學院' || b.name === '圖書資訊大樓').map((b) => b.poly);
    const pond = campus.areas.find((a) => a.kind === 'water' && a.poly.length && Math.hypot(centroid(a.poly)[0] + 302, centroid(a.poly)[1] + 272) < 30)?.poly;
    for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) {
      const id = k * nx + i, x = cx(i), z = cz(k);
      if (!inside[id] || x < -470 || x > -60 || z < -520 || z > -120 || keep.some((q) => pointInPoly(x, z, q))) continue;
      const d = away(x, z, FLAT_AREA);
      // 往外多遠接回去：東邊草坡 34 公尺，東北那段大學路順著往下 114 公尺，西邊 60，南邊貼著管院、圖書館 12
      const east = S((x + 190) / 25), FE = 34 + 80 * S((-270 - z) / 90), side = x < -390 ? 60 : z < -440 ? 50 + (FE - 50) * S((z + 480) / 40) : FE;
      const w = S(1 - d / (z > -207 && x > -390 ? 12 + (side - 12) * east : side));
      if (!w) continue;
      const ty = FLAT_Y - (pond ? 2.6 * S(1 - away(x, z, pond) / 14) : 0);
      hm[id] += (ty - hm[id]) * w;
    }
  }

  // 4. 球場、停車場、廣場整平
  for (const [a, cells] of areaCells) {
    if ((!FLATTEN.has(a.kind) && !a.flat) || !cells.length) continue;
    const mean = cells.reduce((s, id) => s + hm[id], 0) / cells.length;
    for (const id of cells) hm[id] = mean;
  }
  // 田徑場（2026-12-09 使用者「操場橢圓形會破圖、寬度不一」）：跑道、內場、外面一圈 4 公尺整平成同一個高度，
  // 西側上坡的草地格子才不會蓋住跑道邊緣（鋸齒）、內場與跑道也不會一高一低
  {
    const ring = cellsIn(stadium(TRACK.r + TRACK.lanes * TRACK.lw + 4.6));
    const core = cellsIn(stadium(TRACK.r + TRACK.lanes * TRACK.lw + 0.6));
    if (core.length) {
      const mean = core.reduce((s2, id) => s2 + hm[id], 0) / core.length;
      for (const id of ring) hm[id] = mean;
    }
  }

  // 5. 建築：地基整平
  for (const b of campus.buildings) {
    let cells = cellsIn(b.poly);
    if (!cells.length) {
      const [x, z] = centroid(b.poly);
      const i = Math.floor((x - x0) / CELL_M), k = Math.floor((z - z0) / CELL_M);
      if (i >= 0 && i < nx && k >= 0 && k < nz && inside[k * nx + i]) cells = [k * nx + i];
    }
    if (!cells.length) continue;
    const mean = cells.reduce((s, id) => s + hm[id], 0) / cells.length;
    for (const id of cells) { hm[id] = mean; cover[id] = C.Building; }
  }
  // 人文學院中間是中庭（campusExtras.ts 的 HUM_COURT）：地面照整平後的高度，但算草地（可以種樹）
  for (const id of cellsIn(HUM_COURT)) if (cover[id] === C.Building) cover[id] = C.Lawn;

  // 6. 平滑兩次（黏土感：沒有梯田台階）
  const blur = (src: Float32Array, passes: number) => {
    let a = src;
    for (let p = 0; p < passes; p++) {
      const b = new Float32Array(N);
      for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) {
        const id = k * nx + i;
        if (!inside[id]) continue;
        let s = 0, w = 0;
        for (let dk = -1; dk <= 1; dk++) for (let di = -1; di <= 1; di++) {
          const ii = i + di, kk = k + dk;
          if (ii < 0 || kk < 0 || ii >= nx || kk >= nz) continue;
          const n = kk * nx + ii;
          if (!inside[n]) continue;
          const ww = di === 0 && dk === 0 ? 2 : di === 0 || dk === 0 ? 1 : 0.7;
          s += a[n] * ww; w += ww;
        }
        b[id] = s / w;
      }
      a = b;
    }
    return a;
  };
  const hBase = blur(hm, 2);
  // 7. 水：池塘、溪流往下挖 3.5 公尺，再模糊一次＝圓滑的岸
  const dug = new Float32Array(hBase);
  for (let id = 0; id < N; id++) if (inside[id] && cover[id] === C.Water) dug[id] -= 3.5;
  const hT = blur(dug, 1);

  const h = new Float32Array(N), hr = new Float32Array(N), hw = new Float32Array(N);
  for (let id = 0; id < N; id++) {
    if (!inside[id]) continue;
    hr[id] = hT[id] * M;
    h[id] = (hT[id] - rimDrop(sdf[id])) * M;
    hw[id] = (hBase[id] - 0.9) * M;
  }

  // 水邊的岸一定要比水面高一點：有斜坡的地方，低的那一側會低於水面，水面看起來像浮著、岸邊缺一塊
  for (let id = nx + 1; id < N - nx - 1; id++) {
    if (!inside[id] || cover[id] === C.Water) continue;
    let n = 0, y = 0;
    for (const o of [-1, 1, -nx, nx, -nx - 1, -nx + 1, nx - 1, nx + 1]) if (inside[id + o] && cover[id + o] === C.Water) { n++; y = Math.max(y, hw[id + o]); }
    if (n && sdf[id] > 10 && h[id] < y + 0.03) { hr[id] += y + 0.03 - h[id]; h[id] = y + 0.03; }
  }

  // 7-路. 車道整平（2026-12-23 使用者：體育館前面的機車道在模型裡是斜的，實際路面是平的；2025/3 街景也是）：
  //     地形是平滑過的山坡，路順著山坡會左右傾斜（體育館東側量到 35%）。真的馬路是挖填出來的：
  //     每條車道先沿路算一條順的縱坡，路面到兩側 6 公尺拉成同一個高度，再用 9 公尺接回原來的山坡。
  //     房子、廣場、球場、水面已經各自整平，不動；停車場靠路的那一邊跟路同高（車才開得進去）。
  const roadAmt = new Float32Array(N); // 0～1：這一格有多靠近車道（後面墊高地面的步驟要讓開）
  {
    const at = (x: number, z: number) => {
      const fx = (x - x0) / CELL_M - 0.5, fz = (z - z0) / CELL_M - 0.5, i = Math.floor(fx), k = Math.floor(fz), u = fx - i, v = fz - k;
      let s = 0, w = 0;
      for (const [a, b, ww] of [[i, k, (1 - u) * (1 - v)], [i + 1, k, u * (1 - v)], [i, k + 1, (1 - u) * v], [i + 1, k + 1, u * v]] as const) {
        if (a < 0 || b < 0 || a >= nx || b >= nz || !inside[b * nx + a]) continue;
        s += h[b * nx + a] * ww; w += ww;
      }
      return w > 0 ? s / w : null;
    };
    type Way = { half: number; main: boolean; x: number[]; z: number[]; y: number[] };
    const STEP = 2, ways: Way[] = [];
    for (const r of campus.roads) {
      if (r.kind !== 'main' && r.kind !== 'service') continue;
      const q: Way = { half: r.w / 2, main: r.kind === 'main', x: [], z: [], y: [] };
      const flush = () => { if (q.x.length > 1) ways.push({ ...q, x: [...q.x], z: [...q.z], y: [...q.y] }); q.x.length = q.z.length = q.y.length = 0; };
      for (let s = 1; s < r.pts.length; s++) {
        const [ax, az] = r.pts[s - 1], [bx, bz] = r.pts[s], n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / STEP));
        for (let t = s === 1 ? 0 : 1; t <= n; t++) {
          const x = ax + ((bx - ax) * t) / n, z = az + ((bz - az) * t) / n, y = at(x, z);
          if (y === null) flush(); else { q.x.push(x); q.z.push(z); q.y.push(y); }
        }
      }
      flush();
    }
    // 縱坡：前後 16 公尺平均，頭尾不動（才接得上別條路）
    for (const w of ways) {
      const raw = w.y.slice(), n = raw.length, R = Math.round(16 / STEP);
      for (let i = 0; i < n; i++) {
        const q = Math.min(R, i, n - 1 - i);
        let s = 0, sw = 0;
        for (let j = -q; j <= q; j++) { const k = 1 - Math.abs(j) / (q + 1); s += raw[i + j] * k; sw += k; }
        w.y[i] = s / sw;
      }
    }
    // 岔路的頭尾接到另一條路算出來的高度，25 公尺內慢慢接回自己的縱坡
    for (const w of ways) for (const end of [0, w.x.length - 1]) {
      let best = 5, y = NaN;
      for (const o of ways) if (o !== w) for (let i = 1; i < o.x.length - 1; i++) { const d = Math.hypot(o.x[i] - w.x[end], o.z[i] - w.z[end]); if (d < best) { best = d; y = o.y[i]; } }
      if (Number.isNaN(y)) continue;
      const dy = y - w.y[end], K = Math.round(25 / STEP);
      for (let j = 0; j < Math.min(K, w.x.length); j++) w.y[Math.abs(end - j)] += dy * (1 - j / K);
    }
    // 每一格看附近所有的路，越近越聽誰的
    const sum = new Float64Array(N), wgt = new Float64Array(N), amt = roadAmt, FLAT = 6, SIDE = 9;
    for (const w of ways) for (let i = 0; i < w.x.length; i++) {
      const R = w.half + FLAT + SIDE, i0 = Math.max(0, Math.floor((w.x[i] - R - x0) / CELL_M)), i1 = Math.min(nx - 1, Math.ceil((w.x[i] + R - x0) / CELL_M));
      const k0 = Math.max(0, Math.floor((w.z[i] - R - z0) / CELL_M)), k1 = Math.min(nz - 1, Math.ceil((w.z[i] + R - z0) / CELL_M));
      for (let k = k0; k <= k1; k++) for (let a = i0; a <= i1; a++) {
        const id = k * nx + a, d = Math.hypot(cx(a) - w.x[i], cz(k) - w.z[i]), t = Math.max(0, Math.min(1, (R - d) / SIDE));
        if (t <= 0 || !inside[id]) continue;
        const k2 = 1 / (d * d + 2) ** 4;
        sum[id] += w.y[i] * k2; wgt[id] += k2;
        amt[id] = Math.max(amt[id], t * t * (3 - 2 * t));
      }
    }
    const KEEP = new Set<number>([C.Water, C.Building, C.Paved, C.Plaza, C.Court, C.Track]);
    for (let id = 0; id < N; id++) {
      if (!amt[id] || KEEP.has(cover[id])) continue;
      const dy = (sum[id] / wgt[id] - h[id]) * amt[id];
      h[id] += dy; hr[id] += dy;
    }
  }

  // 7a. 田徑場：平滑會把西側陡坡的高度滲進跑道（跑道內高低差將近 4 公尺，跑道板比內場高、邊緣鋸齒；2026-12-09 使用者「操場破圖」）
  //     → 平滑之後跑道＋內場（外擴 1.5 公尺）壓成同一個高度，外面 8 公尺平順接回原地面
  {
    const outer = TRACK.r + TRACK.lanes * TRACK.lw;
    const core = cellsIn(stadium(outer + 1.5));
    if (core.length) {
      const flat = core.reduce((s2, id) => s2 + h[id], 0) / core.length;
      const { c: tc, u: tu, half: th } = TRACK;
      const BLEND = 8;
      const far = cellsIn(stadium(outer + 1.5 + BLEND));
      for (const id of far) {
        const x = cx(id % nx), z = cz(Math.floor(id / nx));
        const a = (x - tc[0]) * tu[0] + (z - tc[1]) * tu[1], b = -(x - tc[0]) * tu[1] + (z - tc[1]) * tu[0];
        const d = Math.hypot(Math.max(0, Math.abs(a) - th), b) - (outer + 1.5); // 到跑道外緣的距離（＜0＝在裡面）
        const t = d <= 0 ? 1 : 1 - d / BLEND;
        const w = t * t * (3 - 2 * t);
        const dy = (flat - h[id]) * w;
        h[id] += dy; hr[id] += dy;
      }
    }
  }

  // 7a-2. 戶外探索教育中心：平滑之後再定一次高度——上層低空區、下層繩索場各自全平，中間階梯看台那一塊是一面平順的斜坡（看台才不會被土埋掉一半）；
  //        外圍 7 公尺慢慢接回原地面，馬路不動
  {
    const lvl = (P: P2[]) => { const c = cellsIn(P); return c.length ? c.reduce((s2, id) => s2 + h[id], 0) / c.length : 0; };
    const yT = lvl(OUTDOOR.low), yF = lvl(OUTDOOR.field), S = OUTDOOR.seats;
    const edge = (x: number, z: number, P: P2[]) => { if (pointInPoly(x, z, P)) return 0; let d = Infinity; for (let e = 0; e < P.length; e++) { const a = P[e], b = P[(e + 1) % P.length]; d = Math.min(d, distToSeg(x, z, a[0], a[1], b[0], b[1])); } return d; };
    for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) {
      const id = k * nx + i, x = cx(i), z = cz(k);
      if (!inside[id] || x < -215 || x > -125 || z < 315 || z > 415) continue;
      const dT = Math.min(edge(x, z, OUTDOOR.low), edge(x, z, OUTDOOR.deck)), dF = edge(x, z, OUTDOOR.field), dS = edge(x, z, S), d = Math.min(dT, dF, dS);
      if (d > 7) continue;
      const v = Math.max(0, Math.min(1, (z - 347) / 12)), y = dS === d && dS < dT && dS < dF ? yT + (yF - yT) * v - (dS === 0 ? 0.05 : 0.02) : dT < dF ? yT : yF;
      const w = d === 0 ? 1 : 1 - d / 7, dy = (y - h[id]) * w * w * (3 - 2 * w) * (1 - roadAmt[id]);
      h[id] += dy; hr[id] += dy;
    }
  }

  // 7a-3. 體育館東側：東北角的地面低（地下室入口、石磚廣場），往南的草坡升高半層多，接到一樓那排大玻璃窗的窗台（2026-12-23 使用者附早年街景）
  {
    const [ox, oz] = [-297.1, 262.6], q = (6.9 * Math.PI) / 180, c = Math.cos(q), sn = Math.sin(q), RISE = 0.5 * FLOOR_M * BUILDING_EXAG * M;
    const y0 = h[Math.min(nz - 1, Math.max(0, Math.round((270 - cz(0)) / (cz(1) - cz(0))))) * nx + Math.round((-238 - cx(0)) / (cx(1) - cx(0)))];
    const S = (t: number) => { const u = Math.max(0, Math.min(1, t)); return u * u * (3 - 2 * u); };
    for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) {
      const id = k * nx + i, x = cx(i) - ox, z = cz(k) - oz, a = x * c + z * sn, b = -x * sn + z * c;
      if (!inside[id] || a < 52 || a > 86 || b < 3 || b > 54) continue;
      const w = S((b - 4) / 11) * S((54 - b) / 10) * S((86 - a) / 20), dy = (y0 + RISE - h[id]) * w * (1 - roadAmt[id]);
      if (dy > 0) { h[id] += dy; hr[id] += dy; }
    }
  }

  // 7b. 人文學院西側（大草原那一側）地面高一層樓（2026-12-08 使用者：人文學院其中一層從大草原會被蓋住，要從另外一側才看得到）：
  //     平滑之後才墊（一格 6 公尺，先墊再平滑會被削掉一半）。貼牆一層樓高、往外 8 公尺持平、再 8 公尺降回原地面；
  //     樓底下靠西牆那一排格子也墊（藏在牆裡看不到，牆腳那一段地面才會剛好一層高）。北端大門前的通道口不墊
  {
    // 2026-12-22 使用者附環景：大門、中庭、外側走廊、草地是同一個高度（走廊只有一層樓）→ 整塊取大門那裡的高度，往草原 20 公尺慢慢接回去
    let L = 0, n = 0;
    for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) {
      const id = k * nx + i;
      if (inside[id] && Math.hypot(cx(i) + 15.5, cz(k) + 31) < 7) { L += h[id]; n++; }
    }
    if (n) {
      L = L / n + 0.04;
      const ss = (t: number) => { const u = Math.max(0, Math.min(1, t)); return u * u * (3 - 2 * u); };
      for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) {
        const id = k * nx + i;
        if (!inside[id] || cover[id] === C.Water) continue;
        const dx = cx(i) - HUM_O[0], dz = cz(k) - HUM_O[1], a = dx * HUM_U[0] + dz * HUM_U[1], b = dz * HUM_U[0] - dx * HUM_U[1];
        if (a > (b > 66 ? -9 : 9) || a < -50 || b < -16 || b > 100) continue;
        const w = ss((a + 48) / 20) * ss((b + 15) / 9) * ss((98 - b) / 14), dy = (L - h[id]) * w;
        h[id] += dy; hr[id] += dy;
      }
    }
  }

  // 7c. 管理學院西側（靠大學路那一側）地面高一層樓（2026-12-08 使用者：靠馬路那側只看得到 2～5 樓，靠勵學坡才看得到 1～5 樓）：
  //     做法同人文學院：貼西牆一層樓高、往外 8 公尺持平、再 8 公尺降回原地面
  {
    const mg = campus.buildings.find((b) => b.name === '管理學院');
    const mc = mg ? cellsIn(mg.poly) : [];
    if (mg && mc.length) {
      const base = mc.reduce((s2, id) => s2 + h[id], 0) / mc.length;
      const RISE = FLOOR_M * BUILDING_EXAG * M, W = 16, FULL = 8;
      const ax = -228.4, az = -116, bx = -220.6, bz = -206; // 西牆
      for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) {
        const id = k * nx + i;
        if (!inside[id] || cover[id] === C.Water) continue;
        const x = cx(i), z = cz(k);
        if (z < -212 || z > -110) continue;
        const inMg = cover[id] === C.Building && pointInPoly(x, z, mg.poly);
        if (cover[id] === C.Building && !inMg) continue;
        const lx = ax + ((bx - ax) * (z - az)) / (bz - az);
        const d = distToSeg(x, z, ax, az, bx, bz);
        if (x >= lx ? !inMg || d > CELL_M * 1.2 : d > W) continue;
        const t = x >= lx || d <= FULL ? 1 : 1 - (d - FULL) / (W - FULL);
        const y = base + RISE * t * t * (3 - 2 * t);
        if (y > h[id]) { const dy = (y - h[id]) * (1 - roadAmt[id]); h[id] += dy; hr[id] += dy; }
      }
    }
  }

  // 7c-2. 管理學院（2026-12-23 使用者：地下室停車場；2026/10 環景＋遊客照片）：
  //       往車庫的車道是挖下去的一條凹槽，到水泥門洞前比院子低一層；院子東半邊下沉一層（櫻花種在下面）；北邊的水泥地跟停車場、馬路同高（3-平）
  {
    const at = (x: number, z: number) => h[Math.max(0, Math.min(nz - 1, Math.round((z - cz(0)) / CELL_M))) * nx + Math.max(0, Math.min(nx - 1, Math.round((x - cx(0)) / CELL_M)))];
    const q = (7 * Math.PI) / 180, co = Math.cos(q), si = Math.sin(q), S = (t: number) => { const u = Math.max(0, Math.min(1, t)); return u * u * (3 - 2 * u); };
    const base = at(-165.8, -158.3), yP = at(-168, -172) - GARAGE_DROP, y0 = at(-92, -189.6), yN = at(-196, -205), L = GARAGE_LANE;
    for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) {
      const id = k * nx + i, x = cx(i), z = cz(k);
      if (!inside[id] || x < -215 || x > -84 || z < -222 || z > -124) continue;
      const dx = x + 221.7, dz = z + 195.4, a = dx * co + dz * si, b = -dx * si + dz * co;
      // 車道
      let d = Infinity;
      for (let e = 1; e < L.length; e++) if (L[e][0] < -80) d = Math.min(d, distToSeg(x, z, L[e - 1][0], L[e - 1][1], L[e][0], L[e][1]));
      if (a > 56 && x < -86) {
        const fall = a < 66 ? 5 : 5 + 7 * S((a - 66) / 18), w = d <= 3.2 ? 1 : S(1 - (d - 3.2) / fall), ty = y0 + (yP - y0) * S((-90 - x) / 56), dy = (ty - h[id]) * w * S((-86 - x) / 8);
        if (dy < 0) { h[id] += dy; hr[id] += dy; }
      }
      if (cover[id] === C.Building) continue;
      // 中庭（使用者附照片＋正射影像）：西北角是草坡、往東南降到平地；東半邊 a 70～89 下沉一層；再往東又是平地
      if (a > 13 && a < 104.5 && b > 0 && b < 58) {
        const sunk = a > 74 && a < 87 && b > 27 && b < 52, hill = MGMT_HILL(a, b), ty = base + (sunk ? -0.42 : hill), w = b > 22 ? 1 : a < 48 ? S(b / 16) : S((b - 4) / 5);
        const dy = (ty - h[id]) * w; h[id] += dy; hr[id] += dy;
      }
      // 大鼓北邊的水泥地是平的
      const w2 = S(1 - Math.hypot(Math.max(0, -206 - x, x + 181), Math.max(0, -207 - z, z + 194)) / 9), dy2 = (yN - h[id]) * w2; h[id] += dy2; hr[id] += dy2;
    }
  }

  // 7d. 圖書館後側（西）的馬路跟圖書館一樓一樣高，旁邊的暨大行旅低一點，中間的機車道微微上坡（2026-12-08 使用者）：
  //     圖書館西牆（x≈-371）到行旅東牆（x≈-437）之間鋪成一道平順斜坡
  {
    const lib = campus.buildings.find((b) => b.name === '圖書資訊大樓');
    const inn = campus.buildings.find((b) => b.name === '暨大行旅');
    if (lib && inn) {
      let hTop = -Infinity;
      for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) {
        const id = k * nx + i, x = cx(i), z = cz(k);
        if (!inside[id]) continue;
        if ((pointInPoly(x, z, lib.poly) || (x > -315 && x < -280 && z > -150 && z < -45))) hTop = Math.max(hTop, h[id]);
      }
      const ic = cellsIn(inn.poly);
      const hInn = ic.length ? ic.reduce((s2, id) => s2 + h[id], 0) / ic.length : hTop - 0.4;
      const hLibFloor = hTop + 0.3; // 跟 buildingGeometry 的圖書館地基一樣高
      LIB_SITE.base = hLibFloor;
      const hLow = Math.min(hInn, hLibFloor - 0.35);
      const X0 = -437, X1 = -371, Z0 = -150, Z1 = 85, FADE = 18;
      for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) {
        const id = k * nx + i;
        if (!inside[id] || cover[id] === C.Water || cover[id] === C.Building) continue;
        const x = cx(i), z = cz(k);
        if (x < X0 - FADE || x > X1 + 2 || z < Z0 - FADE || z > Z1 + FADE) continue;
        // 機車道自己是平的：路面左右都用路中線那裡的高度（2026-12-23 使用者）
        const xr = -360 - (41 * (z + 328)) / 360, xs = x + (xr - x) * (Math.abs(x - xr) < 24 ? roadAmt[id] : 0);
        const tx = Math.min(1, Math.max(0, (xs - X0) / (X1 - X0)));
        const target = hLow + (hLibFloor - hLow) * (tx * tx * (3 - 2 * tx));
        const ox = Math.max(0, X0 - x), oz = Math.max(0, Z0 - z, z - Z1);
        const w = Math.max(0, 1 - Math.hypot(ox, oz) / FADE);
        // 圖書館以南（z > -45）是往學生餐廳下去的坡：55 公尺內慢慢接回原地面（以前切在 z = 85，跟旁邊差了 10 公尺，車道和停車場中間有斷崖）
        const s0 = Math.max(0, Math.min(1, (10 - z) / 55));
        const ww = w * w * (3 - 2 * w) * s0 * s0 * (3 - 2 * s0);
        const dy = (target - h[id]) * ww;
        h[id] += dy; hr[id] += dy;
      }
    }
  }

  // 7e. 學生餐廳半弧形翼裡面的下沉廣場（地下室那一層）：弧心半徑 r 內整片往下降一層樓，外圍 6 公尺緩緩接回原地面
  {
    const cf = campus.buildings.find((b) => b.name === '學生餐廳');
    const cc = cf ? cellsIn(cf.poly) : [];
    if (cc.length) {
      const base = cc.reduce((s2, id) => s2 + h[id], 0) / cc.length;
      const DROP = FLOOR_M * BUILDING_EXAG * M;
      const [qx, qz] = CAFE_COURT.c, R = CAFE_COURT.r;
      for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) {
        const id = k * nx + i;
        if (!inside[id]) continue;
        const d = Math.hypot(cx(i) - qx, cz(k) - qz);
        if (d > CAFE_COURT.outer + 10) continue;
        if (cf && pointInPoly(cx(i), cz(k), cf.poly)) continue; // L 型本體不動
        const ang = Math.atan2(cz(k) - qz, cx(i) - qx);
        if (d > R + 4.5 && ang > CAFE_COURT.a0 - 0.15 && ang < CAFE_COURT.a1 + 0.15) {
          // 弧形翼外側：地面墊到廣場那層（L 型本體的地面），外面看只有一層樓；外緣 8 公尺內緩緩接回原地面
          const RO = CAFE_COURT.outer, w = d <= RO + 1 ? 1 : Math.max(0, 1 - (d - RO - 1) / 8);
          const y = h[id] + (base - h[id]) * w * w * (3 - 2 * w);
          if (y > h[id]) { const dy = y - h[id]; h[id] += dy; hr[id] += dy; }
          continue;
        }
        const t = d <= R + 1 ? 1 : Math.max(0, 1 - (d - R - 1) / 4);
        const tt = t * t * (3 - 2 * t);
        const y = h[id] + (base - DROP - h[id]) * tt;
        if (y < h[id]) { const dy = y - h[id]; h[id] += dy; hr[id] += dy; }
      }
    }
  }

  // 7f. 研究生宿舍（2026-12-09 使用者）：門口那一面看是五層，另外兩側和後面看是六層（有 B1）→
  //     門口那面牆外地面墊高一層樓（10 公尺內持平、再 10 公尺降回原地面），整棟地基照低的那一側
  {
    const RISE = FLOOR_M * BUILDING_EXAG * M, FULL = 10, W = 20;
    const fronts: Array<[string, P2, P2]> = [['男研究生宿舍', [-472, 508.9], [-427.8, 505.2]], ['女研究生宿舍', [-415.6, 491.8], [-419, 447.4]]];
    for (const [nm, a0, a1] of fronts) {
      const bd = campus.buildings.find((b) => b.name === nm);
      const bc = bd ? cellsIn(bd.poly) : [];
      if (!bd || !bc.length) continue;
      const base = Math.min(...bc.map((id) => h[id]));
      const [bcx, bcz] = centroid(bd.poly);
      const ux = a1[0] - a0[0], uz = a1[1] - a0[1];
      let ox = uz, oz = -ux;
      if ((a0[0] - bcx) * ox + (a0[1] - bcz) * oz < 0) { ox = -ox; oz = -oz; }
      for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) {
        const id = k * nx + i;
        if (!inside[id] || cover[id] === C.Water) continue;
        const x = cx(i), z = cz(k);
        if ((x - a0[0]) * ox + (z - a0[1]) * oz < 0) continue; // 只墊牆外那一側
        if (cover[id] === C.Building && !pointInPoly(x, z, bd.poly)) continue;
        if (pointInPoly(x, z, bd.poly)) continue;
        const d = distToSeg(x, z, a0[0], a0[1], a1[0], a1[1]);
        if (d > W) continue;
        const t = d <= FULL ? 1 : 1 - (d - FULL) / (W - FULL);
        const y = base + RISE * t * t * (3 - 2 * t);
        if (y > h[id]) { const dy = (y - h[id]) * (1 - roadAmt[id]); h[id] += dy; hr[id] += dy; } // 馬路不跟著墊高
      }
    }
  }

  // 兩棟研究生宿舍中間的廣場是平的，跟門口同高，西邊一道矮牆、斜坡下到馬路（正射影像 2023、街景 2025/9）
  {
    const bc = campus.buildings.filter((b) => b.name === '女研究生宿舍').flatMap((b) => cellsIn(b.poly));
    if (bc.length) {
      const y = Math.min(...bc.map((id) => h[id])) + FLOOR_M * BUILDING_EXAG * M, PS: P2[][] = [GRAD_TERRACE, [[-423, 447], [-417, 447], [-414, 492], [-420, 492]]]; // 廣場、女研門口貼牆那一條
      for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) {
        const id = k * nx + i;
        if (!inside[id] || cover[id] === C.Water) continue;
        const q = cx(i), z = cz(k);
        let d = PS.some((P) => pointInPoly(q, z, P)) ? 0 : Infinity;
        if (d) for (const P of PS) for (let e = 0; e < P.length; e++) { const a = P[e], b = P[(e + 1) % P.length]; d = Math.min(d, distToSeg(q, z, a[0], a[1], b[0], b[1])); }
        if (d > (cover[id] === C.Building ? 5 : 11)) continue; // 牆腳內側也墊高，鋪面才貼得平
        const w = d < 4 ? 1 : 1 - (d - 4) / 7, dy = (y - h[id]) * w * w * (3 - 2 * w) * (d > 0 ? 1 - roadAmt[id] : 1);
        if (dy > 0) { h[id] += dy; hr[id] += dy; }
      }
    }
  }

  // 7f. 台21線新校碑：碑的那一塊草地整平（不然順著山坡，碑右端的「學」字會埋進土裡）
  {
    const A: P2 = [818.4, 174.7], B: P2 = [824.6, 186.3], cs: Array<[number, number]> = []; // 碑的兩端（CampusGate.tsx 的 CAR_MONUMENT）
    let sum = 0, n = 0;
    for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) {
      const id = k * nx + i, d = distToSeg(cx(i), cz(k), A[0], A[1], B[0], B[1]);
      if (!inside[id] || d > 15) continue;
      cs.push([id, d]);
      if (d < 5) { sum += h[id]; n++; }
    }
    if (n) for (const [id, d] of cs) {
      const q = cx(id % nx), z = cz(Math.floor(id / nx));
      const road = (pts: P2[], r0: number, r1: number) => { let m = Infinity; for (let e = 1; e < pts.length; e++) m = Math.min(m, distToSeg(q, z, pts[e - 1][0], pts[e - 1][1], pts[e][0], pts[e][1])); return Math.max(0, Math.min(1, (m - r0) / (r1 - r0))); };
      const w = Math.min(d < 6 ? 1 : 1 - (d - 6) / 9, road(HWY21, 9, 15), road(CAR_ROAD_OUT, 5.5, 9.5)), dy = (sum / n - h[id]) * w * w * (3 - 2 * w) * (d < 5 ? 1 : 1 - roadAmt[id]); // 兩旁的路照原來的坡度
      h[id] += dy; hr[id] += dy;
    }
  }

  // 車道附近的格子不要扭曲：四個角不在同一個平面上時，草地的三角形會跟路面差到 0.8 公尺以上、從路面刺出來
  {
    const LIM = 1.4 * M, fix = new Set<number>([C.Water, C.Building, C.Paved, C.Plaza, C.Court, C.Track]);
    for (let it = 0; it < 24; it++) {
      let bad = 0;
      for (let k = 0; k < nz - 1; k++) for (let i = 0; i < nx - 1; i++) {
        const a = k * nx + i, q = [a, a + 1, a + nx, a + nx + 1];
        if (Math.max(...q.map((id) => roadAmt[id])) < 0.95 || q.some((id) => !inside[id])) continue;
        const t = h[q[0]] + h[q[3]] - h[q[1]] - h[q[2]], over = Math.abs(t) - LIM;
        if (over <= 0) continue;
        const free = [0, 1, 2, 3].filter((j) => !fix.has(cover[q[j]]));
        if (!free.length) continue;
        bad++;
        for (const j of free) { const dy = ((j === 0 || j === 3 ? -1 : 1) * Math.sign(t) * over) / free.length; h[q[j]] += dy; hr[q[j]] += dy; }
      }
      if (!bad) break;
    }
  }

  // 7g. 圖書館東、南、北三面的地面照街景的高差整平（librarySunkenData.ts）：兩側草地比廣場低一點、門前的大學路南低北高。
  //     廣場和兩個下沉庭院本身的地表在 islandGeometry 挖掉，由 LibraryFront、LibrarySunken 畫
  if (LIB_SITE.base) for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) {
    const id = k * nx + i;
    if (!inside[id] || cover[id] === C.Water) continue;
    const t = libTerrain(cx(i), cz(k));
    if (!t) continue;
    const dy = (t[0] - h[id]) * t[1];
    h[id] += dy; hr[id] += dy;
  }

  // 8. 離島嶼邊緣的距離（chamfer，格）
  const edge = new Float32Array(N);
  const INF = 1e9;
  for (let id = 0; id < N; id++) edge[id] = inside[id] ? INF : 0;
  const D1 = 1, D2 = Math.SQRT2;
  for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) {
    const id = k * nx + i;
    if (!inside[id]) continue;
    let v = edge[id];
    if (i > 0) v = Math.min(v, edge[id - 1] + D1); else v = 1;
    if (k > 0) {
      v = Math.min(v, edge[id - nx] + D1);
      if (i > 0) v = Math.min(v, edge[id - nx - 1] + D2);
      if (i < nx - 1) v = Math.min(v, edge[id - nx + 1] + D2);
    } else v = 1;
    edge[id] = v;
  }
  for (let k = nz - 1; k >= 0; k--) for (let i = nx - 1; i >= 0; i--) {
    const id = k * nx + i;
    if (!inside[id]) continue;
    let v = edge[id];
    if (i < nx - 1) v = Math.min(v, edge[id + 1] + D1); else v = 1;
    if (k < nz - 1) {
      v = Math.min(v, edge[id + nx] + D1);
      if (i < nx - 1) v = Math.min(v, edge[id + nx + 1] + D2);
      if (i > 0) v = Math.min(v, edge[id + nx - 1] + D2);
    } else v = 1;
    edge[id] = v;
  }

  // 9. 森林：離建成區超過 5 格、或貼著島緣的綠地 → 樹林
  const built = new Set<number>([C.Main, C.Service, C.Plaza, C.Parking, C.Paved, C.Court, C.Field, C.Track, C.Building, C.Residential]);
  const dist = new Int16Array(N).fill(32767);
  const queue: number[] = [];
  for (let id = 0; id < N; id++) if (inside[id] && built.has(cover[id])) { dist[id] = 0; queue.push(id); }
  for (let q = 0; q < queue.length; q++) {
    const id = queue[q];
    const i = id % nx, k = (id / nx) | 0;
    const nb = [i > 0 ? id - 1 : -1, i < nx - 1 ? id + 1 : -1, k > 0 ? id - nx : -1, k < nz - 1 ? id + nx : -1];
    for (const n of nb) {
      if (n < 0 || !inside[n] || dist[n] <= dist[id] + 1) continue;
      dist[n] = dist[id] + 1;
      queue.push(n);
    }
  }
  for (let id = 0; id < N; id++) {
    if (cover[id] !== C.Green) continue;
    if (dist[id] > 5 || edge[id] < 3.5) cover[id] = C.Forest;
  }

  return { nx, nz, x0, z0, inside, pen, cover, sdf, h, hr, hw, area, edge };
}

// ---------- 查詢小工具（公尺 → 格子 / 場景座標） ----------
export function cellOf(g: Grid, xm: number, zm: number): number {
  const i = Math.floor((xm - g.x0) / CELL_M), k = Math.floor((zm - g.z0) / CELL_M);
  if (i < 0 || i >= g.nx || k < 0 || k >= g.nz) return -1;
  return k * g.nx + i;
}

/** 某個位置（公尺）的地表高度（場景單位，跟畫出來的平滑地表一致）；島外回 null */
export function groundY(g: Grid, xm: number, zm: number, field: 'h' | 'hr' = 'h'): number | null {
  const id = cellOf(g, xm, zm);
  if (id < 0 || !g.inside[id]) return null;
  const site = field === 'h' ? libSiteY(xm, zm) : null;
  if (site !== null) return site;
  const arr = g[field];
  const fx = (xm - g.x0) / CELL_M - 0.5, fz = (zm - g.z0) / CELL_M - 0.5;
  const i = Math.floor(fx), k = Math.floor(fz);
  const u = fx - i, v = fz - k;
  let s = 0, w = 0;
  const add = (ii: number, kk: number, ww: number) => {
    if (ii < 0 || kk < 0 || ii >= g.nx || kk >= g.nz || ww <= 0) return;
    const n = kk * g.nx + ii;
    if (!g.inside[n]) return;
    s += arr[n] * ww; w += ww;
  };
  add(i, k, (1 - u) * (1 - v));
  add(i + 1, k, u * (1 - v));
  add(i, k + 1, (1 - u) * v);
  add(i + 1, k + 1, u * v);
  return w > 0 ? s / w : arr[id];
}

export function cellCenter(g: Grid, id: number): [number, number] {
  const i = id % g.nx, k = (id / g.nx) | 0;
  return [g.x0 + (i + 0.5) * CELL_M, g.z0 + (k + 0.5) * CELL_M];
}
export const toScene = (m: number) => m * M;
export { CELL };
