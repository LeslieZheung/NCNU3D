// 圖書館地下室的兩個下沉入口（2026-12-09 使用者：「圖書館也有地下室」「冷知識 圖書館地下室左右對稱」）。
// 衛星圖：南端、北端各一個，都在大樓東半部、緊貼大樓外牆；街景 2026/10（南端）：鋪面的下沉廣場、
// 東側一大段寬階梯往西下到廣場、廣場盡頭（貼大樓那一面）是地下室的灰粉紅牆和玻璃門，四周擋土牆上是花台。
// 單位：地圖公尺。x0～x1＝整個坑（西段廣場＋東段階梯），stairX＝階梯西端；
// wall＝大樓外牆那條線的兩端（坑緊貼著它），out＝坑的外緣（離大樓那一側）的 z，s＝往外的方向（南＝+1、北＝-1）。

import type { P2 } from '../lib/geo';

/** 圖書館的局部座標：原點＝正面中央退進去那面牆的中點、a 軸轉 6.6 度（1:1，照 OSM 與國土測繪正射影像） */
export const LIB_FRAME = { O: [-313.95, -96.85] as P2, deg: 6.6 };
const C = Math.cos((LIB_FRAME.deg * Math.PI) / 180), S = Math.sin((LIB_FRAME.deg * Math.PI) / 180);
export const libAt = (a: number, b: number): P2 => [LIB_FRAME.O[0] + C * a - S * b, LIB_FRAME.O[1] + S * a + C * b];
/** 圖書館外框（照正射影像重量，取代 OSM 的；順序跟 OSM 一樣） */
export const LIB_OUTLINE: P2[] = ([[5.1, 35.4], [-32.2, 35.4], [-32.2, 45.4], [-27.7, 45.4], [-27.7, 55.1], [-43.8, 55.1], [-43.8, 45.4], [-52.2, 45.4], [-52.2, 26], [-54.5, 26], [-54.5, 16], [-52.6, 16],
  [-52.6, -15], [-54.5, -15], [-54.5, -24.4], [-52.5, -24.4], [-52.5, -44.4], [-43.8, -44.4], [-43.8, -54.4], [-26.6, -54.4], [-26.6, -44.4], [-30.2, -44.4], [-30.2, -34.6], [5.1, -34.6], [5.1, -13.2], [0, -13.2], [0, 13.5], [5.1, 13.5]] as P2[]).map(([a, b]) => libAt(a, b));

export interface SunkenCourt {
  name: string;
  x0: number; x1: number; stairX: number;
  wall: [P2, P2];
  out: number;
  s: 1 | -1;
}

export const LIB_SUNKEN: SunkenCourt[] = [
  // wall：大樓外牆那條線的兩端；坑深約 16 公尺（正射影像）
  { name: '南', x0: -346, x1: -313, stairX: -324, wall: [libAt(5, 35.4), libAt(-32, 35.4)], out: -44, s: 1 },
  { name: '北', x0: -333, x1: -302, stairX: -315, wall: [libAt(-30, -34.6), libAt(5, -34.6)], out: -152, s: -1 },
];

/** 外牆線上 x 那一點的 z */
export function wallZ(c: SunkenCourt, x: number) {
  const [[ax, az], [bx, bz]] = c.wall;
  return az + ((x - ax) * (bz - az)) / (bx - ax);
}

/** 擋土牆外面那一圈地坪的寬度（公尺）：蓋住地形從坑底接回原地面的斜坡（地形一格 6 公尺） */
export const SUNKEN_COLLAR = 12;

/** grid.ts 算好的高度（場景單位）：base＝原地面、floor＝坑底（地下室那層） */
export const LIB_SUNKEN_Y: Record<string, { base: number; floor: number }> = {};
