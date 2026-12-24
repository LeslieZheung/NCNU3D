// 咖啡塾（科技學院轉角的紅磚小屋，23.953656, 120.926582）的位置與範圍。畫在 CoffeeHut.tsx，樹、路燈、碰撞也照這裡。
// 位置照 2023 正射影像＋2024/12、2026/12 空拍環景量（±0.5 公尺）；使用者 2026-12-23 附照片要求重畫。
import type { P2 } from '../lib/geo';

/** 局部座標（公尺）：a 往東、b 往南；中心、轉幾度 */
export const HUT = { O: [-272.2, -333.6] as P2, deg: 7, hw: 4.15, hd: 5.25, cut: 1.55 };
/** 大學路北緣（往東為 a、往南為 b，路中線 b＝0）、科技學院東邊那一段（往北為 a、路中線 b＝0，負的是靠小屋這一側） */
export const HUT_ROAD = { O: [-280, -310.65] as P2, deg: 12.18 }, HUT_ROAD_E = { O: [-241.2, -335.1] as P2, deg: -72.83 };
const at = ({ O, deg }: { O: P2; deg: number }) => { const t = (deg * Math.PI) / 180, c = Math.cos(t), s = Math.sin(t); return (a: number, b: number): P2 => [O[0] + a * c - b * s, O[1] + a * s + b * c]; };
export const hutAt = at(HUT), hutRoad = at(HUT_ROAD), hutRoadE = at(HUT_ROAD_E);

/** 外牆：長方形、四個角各切一刀 */
export const HUT_WALL: P2[] = (() => { const { hw: w, hd: d, cut: c } = HUT; return [[-w + c, -d], [w - c, -d], [w, -d + c], [w, d - c], [w - c, d], [-w + c, d], [-w, d - c], [-w, -d + c]]; })();
export const HUT_POLY: P2[] = HUT_WALL.map(([a, b]) => hutAt(a, b));
/** 車道：大學路進來，一路到小屋門口（西側） */
export const HUT_DRIVE: P2[] = [hutRoad(-7.1, -6.72), hutRoad(0.9, -6.72), [-278.4, -321.5], [-278.1, -328.5], [-277.4, -333], [-277.7, -340.2], [-281.6, -342.2], [-283.6, -334], [-284.6, -325]];
/** 路邊停車格（平行停）：a 的起訖，每格約 6 公尺；北側中間空出車道口（黃色網狀線） */
export const HUT_BAYS = { inn: 4.42, out: 6.75, north: [[-25.3, -7.3, 3], [0.9, 24.6, 4]], box: [-7.3, 0.9], south: [[-26.9, 11.2, 6]], east: [[5.4, 32.2, 5]] } as { inn: number; out: number; north: number[][]; box: number[]; south: number[][]; east: number[][] };
/** 東邊往科技學院的人行道、路口那一小段 */
export const HUT_PATHS: P2[][] = [
  [[-249.2, -345], [-247.6, -355], [-244, -366.8], [-242.2, -366.2], [-245.7, -354.8], [-247.3, -344.8]],
  [[-254.6, -321.2], [-252.7, -321], [-252.4, -312.9], [-254.5, -313.3]],
];
/** 路口那座木柵圍起來的小亭子 */
export const HUT_KIOSK: P2 = [-256.9, -314.8];
/** 不種樹：小屋、車道、路邊停車格、小屋與馬路之間的草地（從馬路上看得到小屋）、人行道 */
export const HUT_CLEAR: P2[][] = [
  [hutRoad(-25.8, -7.6), hutRoad(-7.6, -7.6), [-285.8, -325], [-285, -334], [-283, -345], [-277, -343], [-268.5, -341.5], [-265.2, -340.5], [-264.6, -326.5], [-266, -320], hutRoad(16, -7.6), hutRoad(25, -8.4), hutRoad(25, 7.2), hutRoad(-27.5, 7.2)],
  [hutRoadE(4, -11.4), hutRoadE(33, -11.4), hutRoadE(33, -4), hutRoadE(4, -4)],
  [[-259, -322], [-250.5, -322], [-250.5, -311.5], [-259, -312.5]],
];
/** 路燈讓開的地方：車道口、路口小亭子 */
export const HUT_NO_LAMP: P2[][] = [HUT_DRIVE, [[-259, -317.5], [-250.5, -317.5], [-250.5, -311.5], [-259, -312.5]]];
