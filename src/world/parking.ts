// 停車場（2026-12-22 使用者：「停車場部分重繪，像是科技學院、宿舍區停車場，含機車」）。
// 位置照 2026 年衛星圖量，配置照 2026/12 空拍環景：太陽能棚下停一排、中間車道、靠大樓那一側再一排。
// 這裡只放資料：停車場外框、一排排停車格、太陽能棚；鋪面與格線在 AreaPads.tsx，車在 LibraryLots.tsx，棚在 SolarCarport.tsx。

import { campus, type Road } from '../data/types';
import { FAC_HOUSES, facAt } from './facultyData';
import { libMotoAt } from './spotsHidden';
import { offsetPoly, pointInPoly, signedArea, type P2 } from '../lib/geo';

export type Quad = [P2, P2, P2, P2];
/** 一排停車格：前緣 a→b，往左手邊（a→b 轉 90 度）depth 公尺深（負的就是另一邊）；occ＝停了幾成；pad＝底下要另外鋪白色地面；bare＝不畫格線；lift＝車子站的地面比地形再高多少（場景單位） */
export interface Row { a: P2; b: P2; depth: number; kind: 'car' | 'moto' | 'side'; occ: number; pad?: boolean; bare?: boolean; lift?: number }

/** 圖書館機車停車場（花台牆後面）比轉角空地高多少（場景單位） */
export const LIB_MOTO_UP = 0.065;

/** 兩條格線的間距（公尺）：汽車一格、機車兩三台一格、路邊一台 */
export const STALL = { car: 2.5, moto: 2.9, side: 6 } as const;

/** 科技學院那一帶跟著大學路斜 45 度：n＝離大學路（越小越靠路）、t＝沿路往西南（公尺） */
const nt = (n: number, t: number): P2 => [(n - t) * Math.SQRT1_2, (n + t) * Math.SQRT1_2];

export interface Carport { q: Quad; strips: number; fill?: 'car' | 'moto'; green?: boolean }
/**
 * 太陽能停車棚：四個角順時針（一般從西北角開始）；strips＝沿第一條邊分成幾條，中間留縫。
 * 圖書館南邊那座是平頂的，另外畫（SolarCarport.tsx 的 LIB_CARPORT）。
 */
export const CARPORTS: Carport[] = [
  // 管理學院北邊、教育學院北邊（2025 年底以後才蓋的）
  // 圖書館機車停車場對面、車道北側那一大座：兩長條東西向、淺綠色鋼邊，底下停機車（衛星圖、2026/12 空中環景）
  { q: [[-267, -214.4], [-268.6, -194.2], [-327.8, -200.2], [-326.2, -220.4]], strips: 2, fill: 'moto', green: true },
  { q: [[-231, -262.5], [-174.5, -258.5], [-179.5, -215], [-236.5, -221]], strips: 1 },
  { q: [[-43, -233], [-10.5, -214.5], [-32, -168.5], [-66, -186.5]], strips: 2 },
  { q: [[62, -176], [81, -168], [77, -134], [52.5, -137]], strips: 2 },
  { q: [[108, -131], [109.5, -165.2], [173, -162], [171.5, -127.8]], strips: 5 }, // 行政大樓側邊：一條條東西向（衛星圖）
  // 宿舍前那一長排機車棚；男、女宿中間的馬路那裡斷開（使用者：「那邊中間是馬路」）
  { q: [[-392.6, 209.6], [-385.2, 211.4], [-394.6, 243], [-402, 241]], strips: 1, fill: 'moto' },
  { q: [[-402.6, 243], [-395.2, 245], [-401.7, 268.4], [-409.1, 266.4]], strips: 1, fill: 'moto' },
  { q: [[-411.9, 277.4], [-404.7, 279.4], [-421.2, 340], [-428.2, 338.2]], strips: 1, fill: 'moto' },
  { q: [[-431.4, 356], [-424.4, 357.6], [-433.6, 387], [-440.6, 385.2]], strips: 1, fill: 'moto' },
  { q: [[-441, 386.6], [-434, 388.4], [-441.2, 412], [-448, 410.4]], strips: 1, fill: 'moto' },
  // 科院三館機車停車場、三館北側汽車停車場兩座
  { q: [nt(-650, -247.5), nt(-650, -274), nt(-638, -274), nt(-638, -247.5)], strips: 2, fill: 'moto' },
  { q: [nt(-646, -229.5), nt(-646, -239.5), nt(-637.6, -239.5), nt(-637.6, -229.5)], strips: 1, fill: 'car' },
  { q: [nt(-647, -184), nt(-647, -218.5), nt(-637.8, -218.5), nt(-637.8, -184)], strips: 1, fill: 'car' },
  // 科院四館北側汽車停車場、四館機車停車場
  { q: [nt(-646, -82), nt(-646, -103.5), nt(-637, -103.5), nt(-637, -82)], strips: 1, fill: 'car' },
  { q: [nt(-649.5, -23), nt(-649.5, -47), nt(-636, -47), nt(-636, -23)], strips: 2, fill: 'moto' },
  // 科院一館機車停車場：北邊四小座、南邊一座、靠大學路一大座
  { q: [[-195.6, -460.9], [-183.7, -464.6], [-182, -458.2], [-193.9, -454.7]], strips: 1, fill: 'moto' },
  { q: [[-181.2, -466.6], [-169.7, -469.1], [-168, -462], [-179.6, -459.2]], strips: 1, fill: 'moto' },
  { q: [[-168.3, -469.1], [-156.3, -470.7], [-154.9, -464.2], [-167, -462.3]], strips: 1, fill: 'moto' },
  { q: [[-155.3, -470.7], [-143.7, -471.8], [-143, -464.6], [-154.4, -463.9]], strips: 1, fill: 'moto' },
  { q: [[-170.1, -454.2], [-148.7, -456.8], [-148, -449.6], [-169.2, -446.8]], strips: 1, fill: 'moto' },
  { q: [[-134.4, -476.1], [-113.1, -475.4], [-113.1, -462.6], [-134.4, -463.4]], strips: 2, fill: 'moto' },
];

export interface Lot { name: string; poly: P2[] }
/** 重畫的停車場外框（取代 OSM 的長方塊） */
export const LOTS: Lot[] = [
  { name: '科院三館汽車停車場', poly: [nt(-631, -241), nt(-631, -179), nt(-653.5, -179), nt(-653.5, -183.5), nt(-647.5, -183.5), nt(-647.5, -219), nt(-653.5, -219), nt(-653.5, -225), nt(-646.5, -228.8), nt(-646.5, -241)] },
  { name: '科院三館機車停車場', poly: [nt(-637.5, -247), nt(-653.5, -247), nt(-653.5, -252), nt(-650.5, -252), nt(-650.5, -274.5), nt(-637.5, -274.5)] },
  { name: '科院四館汽車停車場', poly: [nt(-632, -112), nt(-632, -59.5), nt(-652.5, -59.5), nt(-652.5, -65), nt(-638, -65), nt(-638, -81.5), nt(-646.5, -81.5), nt(-646.5, -104), nt(-651.5, -104), nt(-651.5, -110), nt(-640, -112)] },
  { name: '科院四館機車停車場', poly: [nt(-635.5, -47.5), nt(-635.5, -22), nt(-655.5, -22), nt(-655.5, -26), nt(-650, -26), nt(-650, -47.5)] },
  { name: '科院一館機車停車場', poly: [[-196, -461.2], [-181.4, -467.2], [-168.3, -469.7], [-143.2, -472.4], [-135.2, -471.5], [-134.9, -476.7], [-112.6, -476], [-112.6, -462.6], [-105, -462.6], [-105, -457.3], [-136, -458.2], [-147.6, -459], [-147.4, -449.1], [-169.8, -446.2], [-170.8, -455.6], [-194, -454]] },
  { name: '宿舍機車停車場（一）', poly: [[-393.2, 209], [-384.6, 211], [-401.2, 269], [-409.8, 267]] },
  { name: '宿舍機車停車場（二）', poly: [[-412.5, 276.8], [-404.1, 278.8], [-420.6, 340.6], [-428.8, 338.8]] },
  { name: '宿舍機車停車場（三）', poly: [[-432, 355.4], [-423.8, 357], [-440.7, 412.6], [-448.6, 411]] },
  { name: '圖書館對面機車停車場', poly: [[-267.6, -213.6], [-269.4, -194.8], [-327, -200.8], [-325.4, -219.6]] },
  { name: '學人會館停車場', poly: [[479.2, 113.5], [508, 114.5], [508.8, 137.5], [480.5, 136.5]] },
  { name: '研究所宿舍機車停車場', poly: [[-479.1, 433.5], [-463, 446.5], [-503.6, 497.5], [-520, 484.3]] },
];
/** 被上面取代的 OSM 區塊：用「外框第一點」認 */
const REPLACED: P2[] = [[-298.8, -606.1], [-286.2, -627.3], [-364.4, -520], [-445.3, -469], [-113.8, -470.8], [-425.2, 354.8], [-423.3, 322.8], [-418.3, 324.2], [-386.3, 210.1], [-479.1, 433.5], [-323.8, -202.3]];

/** 沿路邊的停車格、停車場裡的特別幾排 */
const LOT_ROWS: Row[] = [
  // 科院三館、四館：靠大樓那一側的一排（空拍：一台台白色轎車，後面是矮樹籬）
  { a: nt(-631, -186), b: nt(-631, -228.5), depth: 5.4, kind: 'car', occ: 0.55, pad: true },
  { a: nt(-632, -64), b: nt(-632, -109), depth: 5.4, kind: 'car', occ: 0.5, pad: true },
  // 學人會館停車場中間背對背兩排、北邊草地旁一排、候車亭前後大學路旁的路邊格（正射影像）
  { a: [486.2, 121.4], b: [503.7, 122.5], depth: 5.4, kind: 'car', occ: 0.9 }, { a: [485.9, 126.8], b: [503.4, 127.9], depth: 5.4, kind: 'car', occ: 0.9 },
  { a: [463, 82.4], b: [485.5, 82.9], depth: -5, kind: 'car', occ: 0.35, pad: true },
  { a: [541.9, 84], b: [540.9, 97.5], depth: 2.3, kind: 'side', occ: 0.6, pad: true }, { a: [536.4, 147.5], b: [534.2, 161], depth: 2.3, kind: 'side', occ: 0.9, pad: true }, { a: [545.3, 133], b: [546.6, 121], depth: 2.3, kind: 'side', occ: 0.4, pad: true },
  // 學生活動中心東側紅磚人行道上的機車格（2022/5、2025/3 環景）
  { a: [-191.9, 145.5], b: [-193.6, 160.6], depth: 2.6, kind: 'moto', occ: 0.6 }, { a: [-197.4, 188.6], b: [-198.8, 198], depth: 2.6, kind: 'moto', occ: 0.35 }, { a: [-199.6, 204.5], b: [-200.6, 215], depth: 2.6, kind: 'moto', occ: 0.3 },
  // 圖書館機車停車場：花台牆後面兩排（LibMoto.tsx 畫地面、格線）
  { a: libMotoAt(-4.3, 2), b: libMotoAt(-4.3, 14), depth: -2.2, kind: 'moto', occ: 0.72, bare: true, lift: LIB_MOTO_UP }, { a: libMotoAt(-5.8, 2.4), b: libMotoAt(-5.8, 16), depth: 2.2, kind: 'moto', occ: 0.6, bare: true, lift: LIB_MOTO_UP },
  // 教師宿舍門前的停車位
  ...FAC_HOUSES.map((h): Row => ({ a: facAt(h, -2.6, 9.4), b: facAt(h, 2.6, 9.4), depth: 5.2, kind: 'car', occ: 0.6, bare: true })),
];

const near = (p: P2, q: P2, r = 1) => Math.hypot(p[0] - q[0], p[1] - q[1]) < r;
/** 在地圖資料上套用（grid.ts 建地形之前）：換掉停車場外框、把畫偏的兩段大學路移回衛星圖上的位置 */
export function applyParking() {
  campus.areas = campus.areas.filter((a) => !((a.kind === 'parking' || a.kind === 'paved') && REPLACED.some((p) => near(a.poly[0] as P2, p))));
  for (const l of LOTS) campus.areas.push({ kind: 'parking', name: l.name, poly: l.poly });
  const move = (r: Road, from: P2, to: P2) => { const i = r.pts.findIndex((p) => near(p, from)); if (i >= 0) r.pts[i] = to; };
  // 健康中心橋梁：gym.ts 畫成真的橋，地上不再鋪一條同樣的步道
  campus.roads = campus.roads.filter((r) => r.name !== '健康中心橋梁');
  for (const r of campus.roads) {
    if (r.name === '大學路' && r.kind === 'main') {
      const i = r.pts.findIndex((p) => near(p, [-443.3, -472]));
      if (i >= 0 && r.pts[i + 1] && near(r.pts[i + 1], [-275.1, -647.6])) r.pts.splice(i, 2, nt(-659, -21), nt(-654.5, -100), nt(-657, -263));
    } else if (r.name === '宿舍車道') {
      const i = r.pts.findIndex((p) => near(p, [-411.8, 379])), k = r.pts.findIndex((p) => near(p, [-357.3, 178.5]));
      if (i >= 0 && k > i) r.pts.splice(i - 1, k - i + 2, ...DORM_ROAD);
    } else if (r.kind === 'foot') {
      move(r, [-398.2, 307.2], [-402, 306.8]); // 男宿往健康中心的人行道
      move(r, [-407.3, 355.5], [-410.5, 354.8]);
      move(r, [-375, 211.9], [-377.5, 210.8]);
    }
  }
  // 男、女宿中間那條路（使用者 2025/9 街景）：窄窄一條柏油、兩側紅線，接到宿舍車道
  for (const r of campus.roads) if (r.name === '機車道' && r.pts.length === 2 && near(r.pts[1], [-392.4, 278.4])) {
    r.pts = [r.pts[0], [-452, 264.8]];
    campus.roads.push({ kind: 'service', name: DORM_LANE.name, w: DORM_LANE.w, edge: 'red', pts: DORM_LANE.pts });
    break;
  }
  // 科技學院中間：圓環外圈整片鋪面約 8 公尺寬，兩條平行的大道各約 7 公尺寬、中間一格格菱形花圃（衛星圖）
  const boulevard = (r: Road, w: number, pts?: P2[]) => { r.w = w; r.wide = true; if (pts) r.pts = pts; };
  for (const r of campus.roads) {
    if (r.kind !== 'foot') continue;
    const [a] = r.pts;
    if (near(a, [-275.1, -477.7]) && near(r.pts[r.pts.length - 1], a)) boulevard(r, 8.4, Array.from({ length: 25 }, (_, i) => { const t = (i / 24) * Math.PI * 2; return [-287.6 + Math.cos(t) * 13.3, -488.6 + Math.sin(t) * 13.3] as P2; }));
    else if (near(a, [-272.2, -483.8])) boulevard(r, 7, [[-276, -488.6], [-198.5, -411.2]]);
    else if (near(a, [-279, -474.5])) boulevard(r, 7, [[-286.6, -478.6], [-208.2, -400.4]]);
    else if (near(a, [-290.4, -503.1])) boulevard(r, 7);
  }
  campus.roads.push({ kind: 'foot', name: '', w: 2.6, pts: [[-325.5, -515.5], [-312.5, -528.5]] });
  // 耐震實驗室東側的車道
  campus.roads.push({ kind: 'service', name: '', w: 5.5, pts: [[-186.5, -673], [-187.2, -690], [-189, -702], [-191, -711], [-194.5, -719], [-202.5, -724.5], [-221, -725]] });
  // 學人會館候車亭：大學路照正射影像往西移約 2 公尺，迴車道改成半圓形；南北向的車道（OSM 標成步道）、繞到西北翼門口的支線
  for (const r of campus.roads) if (r.name === '大學路') { move(r, [545.4, 111.8], [543.2, 111.8]); move(r, [541.8, 142], [540, 142]); if (near(r.pts[0], [543.2, 111.8])) r.w = 6.4; }
  for (const r of campus.roads) {
    if (r.name === '香楠步道' && near(r.pts[0], [491.1, 65.1])) { r.kind = 'service'; r.w = 5.5; r.pts = [[491.1, 65.1], [488.6, 82], [484.8, 100], [482.6, 116]]; }
  }
  // 教職員宿舍中間的環狀路：照正射影像微調（門前停車位才不會壓到路）
  const RING: Array<[P2, P2]> = [[[490.5, 266.9], [492.8, 266.9]], [[492.2, 284.6], [494.8, 285.5]], [[496.9, 297.7], [499.8, 297.4]], [[504.6, 303.9], [507.2, 302]], [[512.9, 307.2], [516, 304.8]], [[527.9, 307.2], [528, 305.4]], [[545.1, 301.2], [544.4, 299.8]], [[550.9, 289.6], [552, 290]]];
  for (const r of campus.roads) if (r.name === '大學路' && r.pts.some((q) => near(q, [496.9, 297.7]))) for (const [f, t] of RING) move(r, f, t);
  // 體育館南邊的人行道：中間那一段已經是 pavings.ts 的紅磚步道
  for (const r of [...campus.roads]) if (r.name === '人行道' && near(r.pts[0], [-372.6, 309.9]) && near(r.pts[r.pts.length - 1], [-204.5, 331.3])) { r.pts = [[-372.6, 309.9], [-359, 311.6]]; campus.roads.push({ ...r, pts: [[-220, 329.3], [-204.5, 331.3]] }); }
  campus.roads = campus.roads.filter((r) => !(r.name === '汽車專用道路' && near(r.pts[0], [545.4, 111.8]))); // 迴車道整塊用 pavings.ts 的淺色水泥
  campus.roads.push({ kind: 'service', name: '', w: 4, pts: [[487.6, 86.8], [472, 85.4], [463.5, 85.8], [459, 89], [457.4, 95], [456.8, 104]] });
  // 往宿舍機車棚的小路：停在棚的東邊，不鑽到棚底下
  for (const r of campus.roads) if (r.kind === 'service') { move(r, [-436.6, 393.8], [-432.5, 394.4]); move(r, [-446.1, 418.1], [-445.2, 414.6]); }
}
const DORM_ROAD: P2[] = [[-414.6, 386], [-414.3, 379], [-405.5, 322], [-396.6, 278.4], [-378.5, 214.1], [-363, 179]];
export const DORM_LANE = { name: '男女宿中間的路', w: 4.6, pts: [[-452, 264.8], [-428, 269.6], [-408, 273], [-395.6, 274.6]] as P2[] };

/** 男女宿中間的路兩旁（公布欄、組合屋）：不長樹 */
export const DORM_LANE_CLEAR: P2[] = [[-436, 260], [-396, 266], [-396, 283], [-436, 283]];

/** 沿宿舍車道的一排（z 從多少到多少），off＝離路中線多遠（正的在東邊） */
function roadside(z0: number, z1: number, off: number, depth: number, kind: Row['kind'], occ: number): Row[] {
  const pts = [...DORM_ROAD].reverse(), out: Row[] = [];
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], [bx, bz] = pts[i], za = Math.max(z0, az), zb = Math.min(z1, bz);
    if (zb - za < 2) continue;
    const P = (z: number): P2 => [ax + ((bx - ax) * (z - az)) / (bz - az), z];
    const L = Math.hypot(bx - ax, bz - az), e: P2 = [(bz - az) / L, -(bx - ax) / L]; // 往東
    const a = P(za), b = P(zb), o = (p: P2): P2 => [p[0] + e[0] * off, p[1] + e[1] * off];
    out.push(off > 0 ? { a: o(b), b: o(a), depth, kind, occ, pad: true } : { a: o(a), b: o(b), depth, kind, occ, pad: true });
  }
  return out;
}

/** 多邊形裡一排排 2.5×5 公尺的汽車格（沿最長邊；中間 6 公尺車道） */
const STALL_D = 5, AISLE = 6;
function autoRows(poly: P2[], occ: number): Row[] {
  let L = 0, e: P2 = [1, 0];
  poly.forEach(([ax, az], i) => {
    const [bx, bz] = poly[(i + 1) % poly.length], l = Math.hypot(bx - ax, bz - az);
    if (l > L) { L = l; e = [(bx - ax) / l, (bz - az) / l]; }
  });
  const n: P2 = [-e[1], e[0]];
  const us = poly.map(([x, z]) => x * e[0] + z * e[1]), ns = poly.map(([x, z]) => x * n[0] + z * n[1]);
  const u0 = Math.min(...us), u1 = Math.max(...us), n0 = Math.min(...ns), n1 = Math.max(...ns);
  const inner = offsetPoly(poly.map((p) => [...p] as P2), signedArea(poly) > 0 ? 1.2 : -1.2);
  const P = (u: number, v: number): P2 => [e[0] * u + n[0] * v, e[1] * u + n[1] * v];
  const ok = (u: number, v: number) => pointInPoly(...P(u, v), inner) && pointInPoly(...P(u, v + STALL_D), inner);
  const out: Row[] = [];
  for (let r = n0 + 1.5; r + STALL_D <= n1 - 1; r += STALL_D + AISLE) {
    let run = NaN;
    for (let u = u0 + 1.5; ; u += 2.5) {
      const good = u <= u1 - 1.5 && ok(u, r);
      if (good && Number.isNaN(run)) run = u;
      if (!good && !Number.isNaN(run)) { if (u - 2.5 > run) out.push({ a: P(run, r), b: P(u - 2.5, r), depth: STALL_D, kind: 'car', occ }); run = NaN; }
      if (u > u1) break;
    }
  }
  return out;
}

/** 四邊形裡一排排機車（兩側靠邊各一排；夠寬時中間再背對背兩排），或棚下一排汽車 */
function quadRows(q: Quad, kind: 'car' | 'moto', occ: number): Row[] {
  const len = (a: P2, b: P2) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const [A, B, C, D] = len(q[0], q[1]) > len(q[1], q[2]) ? q : ([q[1], q[2], q[3], q[0]] as Quad); // A→B、D→C 是長邊
  const mix = (p: P2, r: P2, t: number): P2 => [p[0] + (r[0] - p[0]) * t, p[1] + (r[1] - p[1]) * t];
  const W = (len(A, D) + len(B, C)) / 2;
  const line = (d: number): [P2, P2] => { const a = mix(A, D, d / W), b = mix(B, C, d / W), L = len(a, b); return [mix(a, b, 0.6 / L), mix(a, b, 1 - 0.6 / L)]; };
  if (kind === 'car') { const [a, b] = line(W - 0.2); return [{ a, b, depth: -5.4, kind, occ }]; } // 開口朝車道（東南）那一側
  const D0 = 2.1, out: Row[] = [];
  const add = (d: number, depth: number) => { const [a, b] = line(d); out.push({ a, b, depth, kind, occ }); };
  add(0.3 + D0, -D0); add(W - 0.3 - D0, D0);
  if (W > 11) { add(W / 2 - D0, D0); add(W / 2 + D0, -D0); }
  return out;
}

let ROWS: Row[] | null = null;
/** 全校的停車格（格線、停的車都照這份） */
export function parkingRows(): Row[] {
  if (ROWS) return ROWS;
  const own = new Set(LOTS.map((l) => l.name)), out: Row[] = [...LOT_ROWS];
  for (const c of CARPORTS) if (c.fill) out.push(...quadRows(c.q, c.fill, c.fill === 'car' ? 0.6 : 0.62));
  // 一般汽車停車場：照外框自動排
  for (const a of campus.areas) if (a.kind === 'parking' && !own.has(a.name) && Math.abs(signedArea(a.poly)) > 250) out.push(...autoRows(a.poly, 0.4));
  // 研究所宿舍機車停車場：兩大塊
  const gl = LOTS.find((l) => l.name === '研究所宿舍機車停車場')!.poly as Quad;
  out.push(...quadRows(gl, 'moto', 0.5));
  // 宿舍車道東側一整排機車格（衛星圖：白色水泥地，每 3 公尺一條線；過路、球場入口留空），西側幾格路邊停車
  out.push(...roadside(216, 246, 2.9, 3.2, 'moto', 0.35), ...roadside(257, 295, 2.9, 3.2, 'moto', 0.6), ...roadside(311, 376, 2.9, 3.2, 'moto', 0.55));
  out.push(...roadside(213, 226, -2.9, 2.3, 'side', 0.5), ...roadside(343, 351, -2.9, 2.3, 'side', 1), ...roadside(362, 374, -2.9, 2.3, 'side', 0.5));
  // 女宿東側路邊兩塊機車格（OSM 的鋪面）
  out.push({ a: [-378.4, 183.8], b: [-355.3, 148.1], depth: 4, kind: 'moto', occ: 0.5 }, { a: [-388.9, 200.1], b: [-378.4, 183.8], depth: 4, kind: 'moto', occ: 0.5 });
  return (ROWS = out);
}
/** 一排停車格佔的四邊形 */
export function rowQuad(r: Row): Quad {
  const L = Math.hypot(r.b[0] - r.a[0], r.b[1] - r.a[1]) || 1, n: P2 = [(-(r.b[1] - r.a[1]) / L) * r.depth, ((r.b[0] - r.a[0]) / L) * r.depth];
  return [r.a, r.b, [r.b[0] + n[0], r.b[1] + n[1]], [r.a[0] + n[0], r.a[1] + n[1]]];
}
