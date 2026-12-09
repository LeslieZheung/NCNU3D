// 圖書館地下室的兩個下沉入口（2026-12-09 使用者：「圖書館也有地下室」「冷知識 圖書館地下室左右對稱」）。
// 衛星圖：南端、北端各一個，都在大樓東半部、緊貼大樓外牆；街景 2026/10（南端）：鋪面的下沉廣場、
// 東側一大段寬階梯往西下到廣場、廣場盡頭（貼大樓那一面）是地下室的灰粉紅牆和玻璃門，四周擋土牆上是花台。
// 單位：地圖公尺。x0～x1＝整個坑（西段廣場＋東段階梯），stairX＝階梯西端；
// wall＝大樓外牆那條線的兩端（坑緊貼著它），out＝坑的外緣（離大樓那一側）的 z，s＝往外的方向（南＝+1、北＝-1）。

import { campus } from '../data/types';
import { Q_WIDEN } from '../lib/config';
import { centroid, type P2 } from '../lib/geo';

/** 圖書館在模型裡放大 1.14 倍（Q_WIDEN，以中心點放大）：外牆線要照放大後的位置 */
function widened(p: P2): P2 {
  const b = campus.buildings.find((bb) => bb.name === '圖書資訊大樓');
  const w = Q_WIDEN['圖書資訊大樓'] ?? 1;
  if (!b) return p;
  const [cx, cz] = centroid(b.poly);
  return [cx + (p[0] - cx) * w, cz + (p[1] - cz) * w];
}

export interface SunkenCourt {
  name: string;
  x0: number; x1: number; stairX: number;
  wall: [P2, P2];
  out: number;
  s: 1 | -1;
}

export const LIB_SUNKEN: SunkenCourt[] = [
  // wall：OSM 的外牆兩端（底下再照放大換算）；坑深約 14 公尺
  { name: '南', x0: -346, x1: -311, stairX: -323, wall: [[-313.1, -57.5], [-350.4, -61.8]], out: -38, s: 1 },
  { name: '北', x0: -332, x1: -302, stairX: -314, wall: [[-339.6, -138], [-304.6, -133.9]], out: -155, s: -1 },
];

for (const c of LIB_SUNKEN) c.wall = [widened(c.wall[0]), widened(c.wall[1])];

/** 外牆線上 x 那一點的 z（放大後的外牆） */
export function wallZ(c: SunkenCourt, x: number) {
  const [[ax, az], [bx, bz]] = c.wall;
  return az + ((x - ax) * (bz - az)) / (bx - ax);
}

/** 擋土牆外面那一圈地坪的寬度（公尺）：蓋住地形從坑底接回原地面的斜坡（地形一格 6 公尺） */
export const SUNKEN_COLLAR = 12;

/** grid.ts 算好的高度（場景單位）：base＝原地面、floor＝坑底（地下室那層） */
export const LIB_SUNKEN_Y: Record<string, { base: number; floor: number }> = {};
