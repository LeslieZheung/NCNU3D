// 圖書館的基地：局部座標、外框、四周的高度、南北兩側的下沉庭院（2026-12-09 使用者：「圖書館也有地下室」「左右對稱」；
// 2026-12-22 使用者：「兩側也有走廊」「前面廣場怎麼看怎樣怪、還是有點破圖」→ 對 2023 正射影像、2026/10 環景整個重排）。
//  - 廣場、門前草坪、下沉庭院這幾塊，島的地表直接挖掉（LIB_CUTS），由 LibraryFront、LibrarySunken 自己畫 → 沒有兩層疊在一起，不會破圖
//  - 高度都從一樓地基（LIB_SITE.base，grid.ts 7d 算的，跟西側馬路同高）往下推，比例照街景：
//    門廊與走廊 +0.22、廣場 -0.05、兩側草地 -0.25、下沉庭院 -0.58
// 局部座標（公尺）：原點＝正面中央那面牆、a 往東、b 往南；t＝離南北外牆多遠（往外為正）。

import type { P2 } from '../lib/geo';

/** 圖書館的局部座標：原點＝正面中央退進去那面牆的中點、a 軸轉 6.6 度（1:1，照 OSM 與國土測繪正射影像） */
export const LIB_FRAME = { O: [-313.95, -96.85] as P2, deg: 6.6 };
const C = Math.cos((LIB_FRAME.deg * Math.PI) / 180), S = Math.sin((LIB_FRAME.deg * Math.PI) / 180);
export const libAt = (a: number, b: number): P2 => [LIB_FRAME.O[0] + C * a - S * b, LIB_FRAME.O[1] + S * a + C * b];
/** 圖書館外框（照正射影像重量，取代 OSM 的；順序跟 OSM 一樣） */
export const LIB_OUTLINE: P2[] = ([[4, 35.4], [-32.2, 35.4], [-32.2, 45.4], [-27.7, 45.4], [-27.7, 55.1], [-43.8, 55.1], [-43.8, 45.4], [-52.2, 45.4], [-52.2, 26], [-54.5, 26], [-54.5, 16], [-52.6, 16],
  [-52.6, -15], [-54.5, -15], [-54.5, -24.4], [-52.5, -24.4], [-52.5, -44.4], [-43.8, -44.4], [-43.8, -54.4], [-26.6, -54.4], [-26.6, -44.4], [-30.2, -44.4], [-30.2, -34.6], [4, -34.6], [4, -13.2], [0, -13.2], [0, 13.5], [4, 13.5]] as P2[]).map(([a, b]) => libAt(a, b));

/** 世界座標 → 圖書館局部座標 */
export const libLocal = (x: number, z: number): P2 => { const dx = x - LIB_FRAME.O[0], dz = z - LIB_FRAME.O[1]; return [dx * C + dz * S, dz * C - dx * S]; };

/** 一樓地基的高度（場景單位）；grid.ts 7d 填入 */
export const LIB_SITE = { base: 0 };
/** 門廊與走廊地板、廣場、兩側草地、下沉庭院：離地基多高 */
export const LIB_H = { floor: 0.22, plaza: -0.05, lawn: -0.25, court: -0.58 } as const;
/** 走廊深度（外牆到柱子外緣） */
export const LIB_ARCADE = 4;
/** 廣場：東西 PLAZA_W～PLAZA_E，南北各到 PLAZA_B */
export const PLAZA_W = 14.3, PLAZA_E = 27.2, PLAZA_B = 53;
/** 南北外牆的 |b| */
export const libWall = (m: 1 | -1) => (m > 0 ? 35.4 : 34.6);
/** 下沉庭院（t 座標）：東緣 a、西緣三段（貼著後面的矮樓）、外緣 */
export const COURT = { e: 4.5, t1: 10, t2: 16.2, t3: 24.8, w1: -33, w2: -28, w3: -21 } as const;

const ss = (t: number) => { const u = Math.max(0, Math.min(1, t)); return u * u * (3 - 2 * u); };
/** 廣場在 b 這一排的高度：中間一整片是平的，兩頭最後 14 公尺緩緩接到草地 */
export const plazaY = (b: number) => LIB_SITE.base + LIB_H.plaza + (LIB_H.lawn - LIB_H.plaza) * ss((Math.abs(b) - 36) / 14);
/** 門前大學路的高度：南邊比廣場低一段（擋土牆、階梯），往北慢慢跟廣場接平（街景） */
export const libRoadY = (b: number) => LIB_SITE.base + LIB_H.plaza - 0.33 + 0.12 * ss((15 - b) / 60);

interface Cut { poly: P2[]; y: (b: number) => number }
const rect = (a0: number, a1: number, b0: number, b1: number): P2[] => [[a0, b0], [a1, b0], [a1, b1], [a0, b1]];
const courtY = () => LIB_SITE.base + LIB_H.court;
const LOCAL_CUTS: Cut[] = [
  { poly: [[8, -PLAZA_B], [24.5, -PLAZA_B], [PLAZA_E, -38], [PLAZA_E, 38], [24.5, PLAZA_B], [8, PLAZA_B]], y: plazaY },
  ...([1, -1] as const).flatMap((m): Cut[] => {
    const w = libWall(m), r = (a0: number, a1: number, t0: number, t1: number) => (m > 0 ? rect(a0, a1, w + t0, w + t1) : rect(a0, a1, -w - t1, -w - t0));
    return [
      { poly: r(COURT.e, 8, LIB_ARCADE, PLAZA_B - w), y: plazaY },
      { poly: r(COURT.w1, COURT.e, -0.5, COURT.t1), y: courtY }, { poly: r(COURT.w2, COURT.e, COURT.t1, COURT.t2), y: courtY }, { poly: r(COURT.w3, COURT.e, COURT.t2, COURT.t3), y: courtY },
    ];
  }),
];
/** 地表要挖掉的凸多邊形（世界公尺）；islandGeometry.ts 用 */
export const LIB_CUTS: P2[][] = LOCAL_CUTS.map((c) => c.poly.map(([a, b]) => libAt(a, b)));
const xsAll = LIB_CUTS.flat().map((p) => p[0]), zsAll = LIB_CUTS.flat().map((p) => p[1]);
export const LIB_CUT_BOX = { x0: Math.min(...xsAll), x1: Math.max(...xsAll), z0: Math.min(...zsAll), z1: Math.max(...zsAll) };

const inConvex = (a: number, b: number, q: P2[]) => { for (let i = 0; i < q.length; i++) { const p = q[i], n = q[(i + 1) % q.length]; if ((n[0] - p[0]) * (b - p[1]) - (n[1] - p[1]) * (a - p[0]) < 0) return false; } return true; };
/** 挖掉的那幾塊裡面，地面實際有多高；不在裡面回傳 null（grid.ts 的 groundY 用，路燈、樹才會站對高度） */
export function libSiteY(x: number, z: number): number | null {
  if (x < LIB_CUT_BOX.x0 || x > LIB_CUT_BOX.x1 || z < LIB_CUT_BOX.z0 || z > LIB_CUT_BOX.z1 || !LIB_SITE.base) return null;
  const [a, b] = libLocal(x, z);
  for (const c of LOCAL_CUTS) if (inConvex(a, b, c.poly)) return c.y(b);
  return null;
}

/** 四周地形要整成多高（grid.ts 7g）：回傳 [目標高度, 權重]；不用動回傳 null */
export function libTerrain(x: number, z: number): [number, number] | null {
  const [a, b] = libLocal(x, z), v = Math.abs(b), base = LIB_SITE.base;
  if (a < -64 || a > 84 || v > 118) return null;
  const e = ss((a - 8 - 17 * ss((v - 38) / 10)) / 12), west = ss((-27 - a) / 30);
  let y = base + LIB_H.lawn + (libRoadY(b) - base - LIB_H.lawn) * e, w = ss(1 - Math.max(0, v - 70) / 46) * ss(1 - Math.max(0, a - 50) / 32);
  if (b > 0) y += (base - 0.04 - y) * west; // 西南角：從西側馬路（跟一樓同高）平順地下到庭院旁邊
  else w *= ss(1 - Math.max(0, -29 - a) / 14);
  return w > 0 ? [y, w] : null;
}
