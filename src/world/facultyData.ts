// 學人會館後方的教職員宿舍區（2026-12-09 使用者給座標，Google 衛星圖＋街景對照）。
// 中間一圈環狀大學路圍著大草坪（兒童遊戲場），外面一條 U 形大學路；兩條路之間二十來棟雙併小屋排成內外兩圈馬蹄形。
// 北邊並排兩棟新蓋的五層公寓（街景 2026/10）。座標：地圖公尺（x 東、z 南），從衛星圖量（約 ±2 公尺）。
import type { P2 } from '../lib/geo';

/** 環狀大學路圍著的草坪中心 */
export const FAC_CENTER: P2 = [523, 262];

/** 雙併小屋：位置＋朝外（正面背對草坪中心，面向外圈 U 形路）或朝內（面向中間的環狀路） */
export const FAC_HOUSES: Array<{ p: P2; out: boolean }> = [
  // 外圈（西 → 南 → 東）
  ...([[446.8, 264.2], [448.1, 285.8], [458.3, 306.1], [469.7, 325.1], [484.9, 339.1], [506.5, 349.3], [529.3, 350.5], [549.6, 345.4], [571.2, 337.8]] as P2[]).map((p) => ({ p, out: true })),
  // 內圈
  ...([[474.8, 265.5], [476, 290.9], [490, 308.6], [509, 320.1], [531.9, 323.9], [554.7, 315]] as P2[]).map((p) => ({ p, out: false })),
  // 東北角兩棟（面向東邊的大學路）
  ...([[568.7, 297.2], [576.3, 279.5]] as P2[]).map((p) => ({ p, out: true })),
];

/** 小屋朝向：yaw（局部 +z＝正面） */
export function facHouseYaw(h: { p: P2; out: boolean }): number {
  const dx = h.p[0] - FAC_CENTER[0], dz = h.p[1] - FAC_CENTER[1], s = h.out ? 1 : -1;
  return Math.atan2(dx * s, dz * s);
}

/** 小屋佔地（yard＝含門前地坪）：取代建置腳本放的格點小屋 */
export function facHousePoly(h: { p: P2; out: boolean }, yard = true): P2[] {
  const yaw = facHouseYaw(h), c = Math.cos(yaw), s = Math.sin(yaw);
  return ([[-6.5, -4.8], [6.5, -4.8], [6.5, yard ? 10.5 : 4.8], [-6.5, yard ? 10.5 : 4.8]] as P2[]).map(([x, z]) => [h.p[0] + x * c + z * s, h.p[1] - x * s + z * c] as P2);
}

/**
 * 北邊兩棟五層公寓：每棟是前後錯開的兩塊（北塊、南塊），中間接縫各一座樓梯間（紅色四角錐屋頂）。
 * r＝[x0, z0, x1, z1]；stair＝樓梯間中心；pink＝這一棟南面有一道桃紅色直條（街景）。
 */
export const FAC_APTS: Array<{ slabs: Array<[number, number, number, number]>; stairs: P2[]; pink: boolean }> = [
  { slabs: [[410, 211, 452, 224], [418, 224, 454, 238]], stairs: [[432, 224], [450, 225.5]], pink: false },
  { slabs: [[457, 216.5, 489, 226.7], [456, 226.7, 493, 241.5]], stairs: [[468.5, 228], [487.5, 230]], pink: true },
];
