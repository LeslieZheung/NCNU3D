// 暨大的「隱藏點」與研究生宿舍後方的棒球場（2026-12-08 使用者指定，位置照 Google 地圖／空拍）：
//  - 棒球場：研究生宿舍後方（OSM 的「壘球場」那一塊）
//  - 暨大咖啡園：科技學院後方大學路旁（Google 地圖 23.95419, 120.92426）
//  - 暨大農場：大學路南邊、手作步道西邊那一大片空地（使用者在空拍上圈的範圍）
//  - 暨大狗舍：科技學院後方（Google 地圖 23.95565, 120.92455），兩棟一層樓白色長方形房子＋約 300 坪柵欄
//  - 埔里大坪福安宮（土地公廟）：OSM 已有建築，島接一條半島過去（grid.ts）
// 這裡只放資料（OSM 公尺），樹要讓開、HiddenSpots 照這些畫。

import { centroid, type P2 } from '../lib/geo';
import { LIB_CUTS, libAt } from './librarySunkenData';

/**
 * 棒球場（2026-12-08 照 Google 衛星重量）：本壘在東南角（研究生宿舍那條機車道旁），外野往西北展開。
 *  - H＝本壘、bis＝本壘→二壘方向；f1＝往北那條界外線（全壘打牆約 99 公尺）、f2＝往西南那條（約 86 公尺）
 *  - 舊版照 OSM 多邊形的北角當本壘、方向朝南，整個轉錯了
 */
export const BALL = { H: [-514, 594] as P2, bis: [-0.939, -0.344] as P2, r1: 99, r2: 86 };
const rot2 = (v: P2, a: number): P2 => [v[0] * Math.cos(a) - v[1] * Math.sin(a), v[0] * Math.sin(a) + v[1] * Math.cos(a)];
/** 全壘打牆（從 f2 那側掃到 f1 那側），半徑在兩條界外線之間漸變 */
export const BALL_ARC: P2[] = (() => {
  const out: P2[] = [];
  for (let a = -45; a <= 45; a += 3) {
    const d = rot2(BALL.bis, (a * Math.PI) / 180);
    const r = BALL.r2 + ((a + 45) / 90) * (BALL.r1 - BALL.r2);
    out.push([BALL.H[0] + d[0] * r, BALL.H[1] + d[1] * r]);
  }
  return out;
})();
/** 球場範圍（整平用）：扇形外再多 4 公尺、本壘後面多 10 公尺（擋球網） */
export const BALLFIELD: P2[] = (() => {
  const { H, bis } = BALL, out: P2[] = [];
  for (const [x, z] of BALL_ARC) { const dx = x - H[0], dz = z - H[1], l = Math.hypot(dx, dz); out.push([x + (dx / l) * 4, z + (dz / l) * 4]); }
  for (const a of [60, 120, 180, 240, 300]) { const d = rot2(bis, (a * Math.PI) / 180); out.push([H[0] + d[0] * 10, H[1] + d[1] * 10]); }
  return out;
})();

/** 棒球場一帶的空地（衛星上沒有樹的範圍：球場、北邊烤肉區草地、西側草坡、南邊射箭場） */
export const BALL_CLEARING: P2[] = [
  [-553, 500], [-533, 504], [-516, 524], [-506, 534], [-488, 562], [-484, 590], [-486, 628], [-496, 644], [-512, 653], [-533, 659],
  [-549, 668], [-564, 679], [-580, 678], [-589, 660], [-603, 642], [-628, 634], [-652, 624], [-670, 605], [-664, 586], [-640, 566],
  [-612, 548], [-588, 528], [-573, 515],
];

/**
 * 球場旁的建築（衛星量，c＝中心、u＝長邊方向、hu／hn＝半長寬，公尺）：
 *  - 白色屋頂：本壘東北邊沿球場一長棟、高爾夫球練習場的 L 形打擊棚（直的一段＋橫的一段）、球場南邊一棟、射箭場邊兩棟小的
 *  - 紅色屋頂：南邊兩棟資源回收場（OSM 只有鋪面）
 *  - 咖啡色：射箭場靶區旁的小倉庫
 */
export const BALL_SHEDS: Array<{ c: P2; u: P2; hu: number; hn: number; h: number; roof: 'white' | 'red' | 'brown' }> = [
  { c: [-526, 542], u: [0.43, 0.9], hu: 12.5, hn: 3.4, h: 3.2, roof: 'white' },
  { c: [-502, 584], u: [0.366, 0.93], hu: 22.5, hn: 6.2, h: 3.6, roof: 'white' },
  { c: [-509, 611], u: [0.903, -0.429], hu: 19, hn: 4.8, h: 3.6, roof: 'white' },
  { c: [-544, 615.7], u: [0.88, -0.47], hu: 11.3, hn: 3.6, h: 3.0, roof: 'white' },
  { c: [-581.4, 642.7], u: [0.88, -0.47], hu: 2.6, hn: 2.1, h: 2.4, roof: 'white' },
  { c: [-578.7, 665.4], u: [0.64, 0.77], hu: 10.5, hn: 2.1, h: 2.6, roof: 'white' },
  { c: [-518.4, 645.1], u: [0.89, -0.45], hu: 6, hn: 2.3, h: 2.6, roof: 'brown' },
  { c: [-495.7, 679], u: [0.83, -0.55], hu: 9.5, hn: 8.5, h: 3.4, roof: 'red' },
  { c: [-525, 693], u: [0.94, -0.33], hu: 10, hn: 4.6, h: 3.2, roof: 'red' },
];

/** 球場旁那幾棟（含高爾夫網）的範圍：行道樹也不能種進去 */
export const SHED_POLYS: P2[][] = [
  ...BALL_SHEDS.map((s) => {
    const n: P2 = [-s.u[1], s.u[0]], a = s.hu + 1.5, b = s.hn + 1.5;
    return [
      [s.c[0] - s.u[0] * a - n[0] * b, s.c[1] - s.u[1] * a - n[1] * b], [s.c[0] + s.u[0] * a - n[0] * b, s.c[1] + s.u[1] * a - n[1] * b],
      [s.c[0] + s.u[0] * a + n[0] * b, s.c[1] + s.u[1] * a + n[1] * b], [s.c[0] - s.u[0] * a + n[0] * b, s.c[1] - s.u[1] * a + n[1] * b],
    ] as P2[];
  }),
];

/**
 * 學生活動中心與學生餐廳之間、往宿舍方向的三角形綠地（2026-12-08 使用者，Google 衛星＋街景）：
 * 三邊是大學路（東北）與往宿舍車道，往內縮掉路面；順序：北角 → 大學路中段 → 東角 → 西南角。
 * 雕像在中間偏南（Google 地圖標記點）。
 */
export const TRI_POLY: P2[] = [[-296, 71], [-280.8, 99.7], [-270.9, 109], [-318.3, 134.9]];
export const STATUE: P2 = [-302, 113];

/** 星空廣場（StarPlaza.tsx）：中心、鋪面半徑、南邊切平的位置（中心往南幾公尺），照 Google 衛星 */
export const STAR_PLAZA = { c: [-236.2, 225.9] as P2, r: 17, cut: 11 };
export const STAR_PLAZA_POLY: P2[] = Array.from({ length: 24 }, (_, i) => {
  const a = (i / 24) * Math.PI * 2;
  return [STAR_PLAZA.c[0] + Math.cos(a) * (STAR_PLAZA.r + 2), STAR_PLAZA.c[1] + Math.sin(a) * (STAR_PLAZA.r + 2)] as P2;
});

/** 圖書資訊大樓前（東側正門到大學路）不種樹（2026-12-08 使用者：除了圖書館前，其他道路兩側都是樹） */
// 2026-12-08 使用者附空拍：正門前是白色廣場、北邊有兩個停車場（樹圍著）→ 範圍縮成廣場本身＋大學路西側，路東照樣種樹
export const LIB_FRONT: P2[] = [[-314, -146], [-285, -146], [-282, -122], [-271, -119], [-271, -66], [-288, -62], [-296, -43], [-314, -43]];
/** 圖書館前後左右的樹（2025/1 空拍、2023 正射影像）：南側草坪上四棵、廣場東緣南北兩段、南邊草地外圍一圈 */
export const LIB_TREES: P2[] = [[-305.6, -76.5], [-306.8, -68], [-307.8, -60], [-308.6, -52.5], [-279.5, -133], [-278, -124.5], [-281, -150], [-283.5, -141], [-316, -174], [-280, -168],
  [-289, -56], [-283.5, -50], [-292, -46], [-289, -36], [-296, -24], [-290, -22], [-342, -25], [-343, -12], [-341, 2], [-335, 13], [-307, -2], [-306, 9], [-300, 19], [-314, 15], [-291, 1], [-292, 12], [-325, 21], [-333, 2]];

/**
 * 圖書資訊大樓周邊（2026-12-08 使用者附 Google 空拍：「圖書館前方左右兩側都是廣場 白色地板」「看出去左側靠主環道那有機車停車場」
 * 「紅色圈起來是停車場，都是被樹木包圍」）。位置以西邊的機車道、東邊的大學路為準量（空拍約 0.26 公尺／像素）：
 *  - LIB_PLAZA_E：正門（東側）到大學路的白色長廣場
 *  - LIB_PLAZA_N：北側兩翼之間的小廣場
 *  - LIB_CAR_LOT：大樓西北角「圖資大樓停車場」
 *  - LIB_MOTO_LOT：大樓東北角「圖書館機車停車場」（從正門往外看的左手邊、靠大學路）
 */
// 正門寬階梯（buildingGeometry libraryFront）本身就一路鋪到大學路（z 約 -129～-63），廣場只鋪在階梯左右兩側、高度接著階梯，不疊在階梯上（疊上去會破圖）
export const LIB_PLAZA_E: P2[] = [[-308, -146], [-279, -146], [-279, -133], [-306, -133]];
export const LIB_PLAZA_S: P2[] = [[-313, -59], [-277, -59], [-277, -44], [-313, -44]];
export const LIB_PLAZA_N: P2[] = [[-334, -158], [-306, -158], [-306, -131], [-334, -134]];
export const LIB_CAR_LOT: P2[] = [[-374, -186], [-337, -186], [-337, -161], [-374, -161]];
/** 圖書館正面左右兩側的白色地磚廣場（grid.ts 依大學路位置填入；不種樹） */
export const LIB_SIDE_PLAZAS: P2[][] = [];
export const LIB_MOTO_LOT: P2[] = [[-307, -181], [-288, -181], [-288, -159], [-307, -159]];

/**
 * 中區戶外探索教育中心（2026-12-08 使用者附空拍；OutdoorCenter.tsx）：大學路東側、田徑場西邊。照 Google 衛星 19 級量：
 * site＝黃土地（西南角留給原本那叢樹）、ropes＝高空繩索場木柱格線、buildings＝太陽能板屋頂兩棟＋白色 L 形小屋＋北邊白色小屋、
 * low＝東南角低空挑戰區、zip＝索道（北邊木塔往東南）。
 */
export const OUTDOOR = {
  site: [[-201, 288], [-147, 288], [-147, 360], [-181, 360], [-181, 341], [-201, 341]] as P2[],
  low: [[-160, 362], [-139, 362], [-139, 387], [-160, 387]] as P2[],
  lowBox: [-160, 362, -139, 387] as [number, number, number, number],
  ropes: { xs: [-191, -185, -179, -173], zs: [297, 304, 311], h: 6 },
  zipFrom: [-166, 293] as P2, zipTo: [-150, 314] as P2, zipH: 7,
  buildings: [
    { r: [-185, 325, -154, 343] as [number, number, number, number], h: 5.5, solar: true },
    { r: [-182, 343, -155, 358] as [number, number, number, number], h: 4.5, solar: true },
    { r: [-199, 326, -193.5, 338] as [number, number, number, number], h: 3.5, solar: false },
    { r: [-193.5, 326, -188.5, 330] as [number, number, number, number], h: 3.5, solar: false },
    { r: [-172, 316.5, -156.5, 322] as [number, number, number, number], h: 3, solar: false },
  ],
};

/**
 * 田徑場（2026-12-08 使用者：「操場看起來橢圓會破圖」「橢圓操場一樣粗」）：OSM 的跑道外框、內場是各畫各的，跑道寬窄不一，
 * 內場又有兩塊（足球場那塊和整個內場）疊在一起閃爍。改用標準 400 公尺跑道：直道 84.39 公尺、內圈半徑 36.5 公尺、8 道各 1.22 公尺；
 * 中心、方向照 OSM 外框擬合（u＝長軸往北）。
 */
export const TRACK = { c: [-80.3, 322] as P2, u: [0.1485, -0.9889] as P2, half: 42.2, r: 36.5, lanes: 8, lw: 1.22 };
/** 跑道上某條「半徑 r」的橢圓（直道＋兩個半圓），seg＝每個半圓幾段 */
export function stadium(r: number, seg = 24): P2[] {
  const { c, u, half } = TRACK, n: P2 = [-u[1], u[0]], out: P2[] = [];
  const at = (a: number, b: number): P2 => [c[0] + u[0] * a + n[0] * b, c[1] + u[1] * a + n[1] * b];
  for (let i = 0; i <= seg; i++) { const t = -Math.PI / 2 + (Math.PI * i) / seg; out.push(at(half + Math.cos(t) * r, Math.sin(t) * r)); }
  for (let i = 0; i <= seg; i++) { const t = Math.PI / 2 + (Math.PI * i) / seg; out.push(at(-half + Math.cos(t) * r, Math.sin(t) * r)); }
  return out;
}

/**
 * 耐震實驗室（2026-12-08 使用者附 Google 衛星：科技學院北邊、大學路外側的林間空地；灰色清水模建築）。
 * 位置以大學路的直線段（z 約 -674）與東側轉彎為準量（約 0.43 公尺／像素）：約 29 × 18 公尺、長邊東西向，
 * 2026-12-08 使用者：前面的空地、堆放的材料拿掉，只留房子。
 */
// OSM 的「地震館」（x -246～-201、z -726～-693，原本被畫成紅瓦一般建築）就是它：grid.ts 拿掉那棟，這裡照它的位置重畫
// 2026-12-09 衛星圖量：中心往東 14 公尺、約 28×25 公尺（原本 36×24、偏西）
export const SEISMIC_POLY: P2[] = [[-240, -726], [-191, -726], [-189, -700], [-187, -679], [-235, -686]];

/**
 * 球場東北角的機車斜坡（2026-12-08 使用者：「直接斜坡上去就好，不要有停車場，就是水泥地斜坡上去」）：
 * 從東邊機車道路口順著地形往西一路上坡（a → b），到體育館東南角、籃球場北邊。
 */
export const MOTO_RAMP = { a: [-204, 333] as P2, b: [-246, 324] as P2, hw: 2.6 };
export const MOTO_RAMP_POLY: P2[] = (() => {
  const { a, b, hw } = MOTO_RAMP, L = Math.hypot(b[0] - a[0], b[1] - a[1]), n: P2 = [-(b[1] - a[1]) / L * hw, (b[0] - a[0]) / L * hw];
  return [[a[0] - n[0], a[1] - n[1]], [b[0] - n[0], b[1] - n[1]], [b[0] + n[0], b[1] + n[1]], [a[0] + n[0], a[1] + n[1]]];
})();

/**
 * 田徑場西側的看台棚（2026-12-08 使用者附空拍紅框：操場旁休息的運動棚子，屋頂整片太陽能板）。
 * 田徑場比戶外探索教育中心、體育館停車場低約 10 公尺，看台嵌在中間的坡上（背面朝高處）。
 * 座標用跑道的長軸 u／橫軸 n（TRACK）：al＝沿跑道、ac＝往東為正（跑道外緣約 -48）。
 */
/**
 * 2026-12-08 使用者：「不要那麼長，四周都是柱子，上方才是太陽能板」→ 縮成約 36 公尺長、8 公尺深的棚子；
 * 同一天再說「再拉長點，現行兩倍長度，以現有中心位置左右擴展」→ 中心 al＝5 不動，長 72 公尺。
 */
export const STAND = { al0: -31, al1: 41, ac0: -57, ac1: -49 };
export function trackAt(al: number, ac: number): P2 {
  const { c, u } = TRACK;
  return [c[0] + u[0] * al - u[1] * ac, c[1] + u[1] * al + u[0] * ac];
}
export const STAND_POLY: P2[] = [trackAt(STAND.al0 - 2, STAND.ac0 - 2), trackAt(STAND.al1 + 2, STAND.ac0 - 2), trackAt(STAND.al1 + 2, STAND.ac1 + 1), trackAt(STAND.al0 - 2, STAND.ac1 + 1)];
/** 唯一的土路（空拍藍線）：從體育館停車場往北到桃米溪旁的路邊，再往東南順著坡下到田徑場西北角 */
export const DIRT_PATH: P2[] = [[-168, 266], [-165, 248], [-163.5, 232], [-150, 236], [-138, 241], [-126, 246]];
const DIRT_PATH_POLYS: P2[][] = DIRT_PATH.slice(1).map((b, i) => {
  const a = DIRT_PATH[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), w = 2.5, nx = (-(b[1] - a[1]) / L) * w, nz = ((b[0] - a[0]) / L) * w;
  return [[a[0] - nx, a[1] - nz], [b[0] - nx, b[1] - nz], [b[0] + nx, b[1] + nz], [a[0] + nx, a[1] + nz]] as P2[];
});

/** 射箭場：西南邊是射擊線（白色長棚前面），往東北約 55 公尺是一排箭靶 */
export const ARCHERY = { shoot: [-574, 660] as P2, target: [-530, 632] as P2 };

/** 高爾夫球練習場：L 形打擊棚南邊那一塊（OSM 範圍）用高網圍起來 */
export const GOLF_NET: P2[] = [[-518.6, 642.1], [-530.7, 624.7], [-503, 605.7], [-491, 623]];
SHED_POLYS.push(GOLF_NET, TRI_POLY, STAR_PLAZA_POLY, SEISMIC_POLY, MOTO_RAMP_POLY, STAND_POLY, ...DIRT_PATH_POLYS, OUTDOOR.site, OUTDOOR.low, LIB_PLAZA_E, LIB_PLAZA_S, LIB_PLAZA_N, LIB_CAR_LOT, LIB_MOTO_LOT);

/**
 * 咖啡園（2026-12-08 使用者圈出範圍：比原本大很多，從大學路旁一路往北到狗舍前）：
 * 林下散種——咖啡樹一叢叢散落在森林裡，中間穿插大樹。hu＝東西半寬、hn＝南北半長（公尺）。
 */
export const COFFEE = { x: -520, z: -427, hu: 27, hn: 50 };

/** 農場範圍（空拍上的空地） */
export const FARM: P2[] = [
  [-548, -348], [-466, -350], [-470, -302], [-500, -270], [-512, -215], [-530, -180], [-566, -178], [-574, -240], [-566, -306],
];

/**
 * 埔里大坪福安宮（土地公廟，Temple.tsx）：位置、朝向照國土測繪正射影像 2023（正面朝東南），f＝正面方向。
 * TEMPLE_YARD＝水泥院子、TEMPLE_LOT＝廟北邊的碎石空地（路從這裡進來）。
 */
export const TEMPLE = { x: -606.2, z: -79.6, f: [0.643, 0.766] as P2 };
export const TEMPLE_YARD: P2[] = [[-611, -86.5], [-603, -86.8], [-594, -84], [-590, -87], [-587.6, -84], [-588.4, -78], [-592, -74.5], [-600, -73], [-600.5, -71], [-608, -69.3], [-609, -66], [-615, -67], [-619.9, -72.5], [-620, -80], [-612.5, -84]];
/** 院子、空地加外圍小屋：不種樹（南洋杉自己畫） */
export const TEMPLE_CLEAR: P2[] = [[-621, -93], [-609, -100], [-603, -116], [-589, -116], [-582, -107], [-584, -84], [-580, -60], [-592, -54], [-622, -63]];
export const TEMPLE_LOT: P2[] = [[-602, -115], [-591.5, -115], [-591, -107], [-589.8, -97], [-591.2, -89], [-603, -90.5], [-605, -94], [-608.5, -99], [-603, -104]];

/**
 * 咆嘯山莊（原暨大狗舍；2026-12-09 使用者改名重做，WutheringHeights.tsx 是狗狗與遛狗動畫）。
 * 動線由南往北（往上坡）：大學路岔出的服務道路走到底（-480, -529）→ 米黃色圓角石磚階梯 → 灰藍色鐵網門（遮雨鐵皮棚、黃色警示牌）
 * → 門後大片鐵皮屋簷、進門右手邊（東側）前棟：灰白水泥一層樓長房子、門朝步道 → 直行 30 公尺 → 開放式 30×30 公尺狗狗活動空間，
 * 後棟在活動空間右側（東）、跟前棟一樣長邊往內、門朝西。整座山莊外圍一圈大鐵網圍欄（南邊就是鐵網門那一道）。
 * （2026-12-09 使用者附照片與標示圖：後棟改到右上、跟前棟一樣；整體一個超大圍欄；30×30 改開放式、位置差不多）座標都是地圖公尺（x 東、z 南）。
 */
export const WH = {
  ax: -482, // 步道中線
  road: [-480, -529] as P2, // 服務道路終點
  stepS: -527, stepN: -541, // 石磚階梯（南端、北端）
  gateZ: -542, // 鐵網門
  front: { x: -472, z: -553, hx: 4, hz: 8 }, // 前棟（步道東側）
  pathN: -572, // 步道北端＝柵欄門
  yard: { x0: -497, x1: -467, z0: -602, z1: -572 }, // 30×30 柵欄
  back: { x: -472, z: -590, hx: 4, hz: 8 }, // 後棟（活動空間東側，跟前棟一樣）
  outer: { x0: -501, x1: -464, z0: -606 }, // 外圍大圍欄（南邊＝鐵網門那一道）
};
/** 下午遛狗時段（2026-12-09 使用者選 15:00～17:30） */
export const DOG_WALK = { from: 15, to: 17.5 };
/** 遛狗三條路線的終點（地圖公尺）：福安宮（土地公廟）、學生餐廳、圖書館機車停車場 */
export const DOG_WALK_DEST: Array<{ name: string; at: P2 }> = [
  { name: '土地公廟', at: [-588.8, -88] },
  { name: '學生餐廳', at: [-362, 71] },
  { name: '圖書館機車道', at: [-290, -243] },
];


/** 咖啡園外框：上寬下窄的蛋形（照使用者圈的形狀） */
export const COFFEE_POLY: P2[] = Array.from({ length: 28 }, (_, i) => {
  const t = (i / 28) * Math.PI * 2, s = Math.sin(t);
  return [COFFEE.x + Math.cos(t) * COFFEE.hu * (s > 0 ? 1 : 1 + 0.45 * s), COFFEE.z + s * COFFEE.hn] as P2;
});
export const DOG_POLY: P2[] = [[WH.outer.x0 - 2, WH.outer.z0 - 2], [WH.outer.x1 + 2, WH.outer.z0 - 2], [WH.outer.x1 + 2, WH.stepS + 1], [WH.outer.x0 - 2, WH.stepS + 1]];
/** 咖啡園、狗舍一帶都是森林（樹種密一點）；農場、狗舍不算 */
export const HIDDEN_FOREST: P2[] = [[-610, -365], [-455, -365], [-450, -590], [-615, -590]];

/** 樹不要種在這些範圍（棒球場、農場、咖啡園、狗舍；咖啡園的遮蔭樹 HiddenSpots 自己畫） */
/**
 * 暨大原住民保留地（2026-12-08 使用者：圖書館正後方、一塊平地；在 Google 衛星圖上圈出來＝大學停車場西邊、手作步道與車道中間）。
 * 街景拍不到，照中央社 2022/12/06、自由時報 2019/05/07 的照片：草地上一棟排灣族石板屋（深灰石板牆、雕刻木楣樑、橘色木門窗、
 * 屋旁太陽能板）、立石（石板疊的座）、石板鋪面、「原住民保留地」木牌，另有賽德克族高腳穀倉、泰雅竹屋（模型在 IndigenousReserve.tsx）。
 * x＝東、z＝南；這塊整平成一片草地（grid.ts 加一個 flat 的草地區域）。
 */
export const RESERVE = { x: -429, z: -9.5, hx: 21, hz: 23.5 };
export const RESERVE_POLY: P2[] = (() => {
  const { x, z, hx, hz } = RESERVE, r = 6, out: P2[] = [];
  const corners: Array<[number, number, number]> = [[x + hx - r, z - hz + r, -Math.PI / 2], [x + hx - r, z + hz - r, 0], [x - hx + r, z + hz - r, Math.PI / 2], [x - hx + r, z - hz + r, Math.PI]];
  for (const [cx, cz, a0] of corners) for (let i = 0; i <= 4; i++) { const a = a0 + (i / 4) * (Math.PI / 2); out.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); }
  return out;
})();

/** 研究生宿舍兩個門口前的空地（2026-12-09 街景：門前是廣場與車道，模型的樹擋住門口） */
const GRAD_DOOR_CLEAR: P2[][] = [
  [[-464, 488], [-440, 488], [-440, 507], [-464, 507]],
  [[-440, 445], [-417, 445], [-417, 484], [-430, 484]],
];
/** 圖書館的廣場、南北兩個下沉庭院（往外多留 2 公尺）：不種樹 */
const LIB_SUNKEN_CLEAR: P2[][] = [...LIB_CUTS, [libAt(-34, 34), libAt(18, 34), libAt(18, 70), libAt(-34, 70)], [libAt(-34, -68), libAt(18, -68), libAt(18, -34), libAt(-34, -34)]];
/** 學生活動中心東端的挑空構架與前面的台階（buildingGeometry.ts）：不種樹 */
const SAC_FRAME_CLEAR: P2[] = [[-216, 146], [-187, 146], [-190, 196], [-216, 196]];
/** 學生活動中心四周的草皮：衛星圖上都是樹林（2026-12-09 使用者「學生活動中心前草皮都是樹木」）；Trees.tsx 照這塊加密 */
export const SAC_WOODS: P2[] = [[-305, 100], [-140, 100], [-140, 255], [-245, 255], [-245, 200], [-305, 200]]; // 西南角讓開體育館
export const NO_TREE_POLYS: P2[][] = [TEMPLE_CLEAR, SAC_FRAME_CLEAR, STAR_PLAZA_POLY, ...GRAD_DOOR_CLEAR, ...LIB_SUNKEN_CLEAR, SEISMIC_POLY, MOTO_RAMP_POLY, STAND_POLY, ...DIRT_PATH_POLYS, BALL_CLEARING, BALLFIELD, TRI_POLY, STAR_PLAZA_POLY, FARM, DOG_POLY, RESERVE_POLY, OUTDOOR.site, OUTDOOR.low, LIB_PLAZA_E, LIB_PLAZA_S, LIB_PLAZA_N, LIB_CAR_LOT, LIB_MOTO_LOT];

/** 標籤 */
export const HIDDEN_LABELS: Array<{ text: string; at: [number, number] }> = [
  { text: '棒球場', at: centroid(BALLFIELD) as [number, number] },
  { text: '射箭場', at: [-558, 657] },
  { text: '高爾夫球練習場', at: [-505, 628] },
  { text: '暨大咖啡園', at: [COFFEE.x, COFFEE.z] },
  { text: '暨大農場', at: centroid(FARM) as [number, number] },
  { text: '咆嘯山莊', at: [WH.ax, (WH.gateZ + WH.yard.z0) / 2] },
  { text: '暨大原住民保留地', at: [RESERVE.x, RESERVE.z] },
  { text: '福安宮（土地公廟）', at: [TEMPLE.x, TEMPLE.z] },
  // 原點．暨大行旅（校園實習旅館，CampusInn.tsx）
  { text: '原點．暨大行旅', at: [-475.5, 49.8] },
  { text: '中區戶外探索教育中心', at: [-176, 318] },
  { text: '耐震實驗室', at: [-223.5, -710] },
  { text: '圖資大樓停車場', at: [-355.5, -173.5] },
  { text: '圖書館機車停車場', at: [-297.5, -170] },
];

/** 圖書館後方（西、北側）一路到農場周圍：森林（2026-12-08 使用者：樹木超多、加密）；農場本身在 NO_TREE_POLYS 裡不會種 */
export const LIB_BACK_FOREST: P2[] = [[-590, -380], [-372, -372], [-372, -160], [-380, -95], [-470, -60], [-600, -60]];
/** 研究生宿舍、田徑場南邊一路到桃米路機車入口、桃米溪邊：森林（2026-12-08 使用者圈的範圍） */
export const SOUTH_FOREST: P2[] = [[-520, 470], [-330, 470], [-150, 420], [40, 470], [95, 600], [70, 700], [-100, 770], [-480, 770], [-530, 640]];
