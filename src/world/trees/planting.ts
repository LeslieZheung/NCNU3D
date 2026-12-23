// 暨大校園哪裡種哪一種樹（公尺，東為 +x、南為 +z）。要改某條路、某一區的樹種，改這個檔案就好。
//
// 依據（由可靠到推定）：
//   A. iNaturalist 觀察紀錄的座標、Google 地圖上的地名（花旗木區、羊蹄甲區、香楠步道、樟樹區）→ POINTS、部分 ZONES
//   B. 總務處〈暨大校園的生態巡禮與醒思〉（劉洸甫，2002）逐區列出的樹種
//   C. Google 街景（2024～2026）認得出來的行道樹
//   D. 沒有資料的森林：用同一份文章提到的次生林樹種，一片一片混著種
// 樹的「位置、樹冠大小、深淺」是從國土測繪中心 2023 正射影像量的（src/data/treeSpots.ts），這裡只決定樹種。

import { campus } from '../../data/types';
import { pointInPoly } from '../../lib/geo';
import { valueNoise } from '../../lib/rng';
import { CAR_ROAD_OUT } from '../spotsGate21';
import type { SpeciesId } from './species';

type Mix = Array<[SpeciesId, number]>;

/** A：有座標的樹（離最近的那一棵換成這個樹種）；第四個數字＝樹冠寬（街景上特別大的） */
export const POINTS: Array<[SpeciesId, number, number, number?]> = [
  ['banyan', 545, 219, 17], ['banyan', 521, 224, 16], // 會館前路口兩棵圓圓的大樹（街景 r54）
  ['cassia', -210, -674], ['cassia', -231, -663], ['cassia', -228, -688], ['cassia', -211, -672], ['cassia', -151, -668], ['cassia', -179, -649],
  ['melia', -343, -568], ['melia', -289, -14], ['melia', -296, -298], ['melia', -293, -291], ['melia', -290, -362],
  ['baldcypress', -209, -202], ['baldcypress', -202, -200], ['baldcypress', -216, -204],
  ['banyan', 188, -280], ['banyan', -329, 15], ['banyan', -311, -78], ['banyan', 285, -324],
  ['tung', 141, -242], ['tung', 362, 54], ['tung', -428, -398],
  ['trumpet', 72, -369], ['trumpet', 140, -366], ['trumpet', 207, -336],
  ['kapok', 152, -181], ['kapok', 21, 258], ['kapok', -337, -408],
  ['bischofia', -135, 78], ['bischofia', 199, -263],
  ['evergreen', -299, -57], ['evergreen', 137, -231], ['evergreen', 410, -198], ['evergreen', 245, -222], ['evergreen', -342, 103], ['evergreen', -342, -219], ['evergreen', -327, -215],
  ['pine5', 44, -221], ['pine5', -194, -399],
  ['calocedrus', -266, -290], ['calocedrus', -250, -296], ['calocedrus', 22, -221],
  ['bauhinia', -305, -358], ['bauhinia', -396, -456], ['jacaranda', -452, 403],
  ['camphor', -165, 31], ['terminalia', -99, -245], ['eucalyptus', -147, -281],
  ['flame', -42, -20], // 2023 正射影像上，人文學院西側那一棵橘紅色樹冠（推定是盛開的鳳凰木）
];

const rect = (x0: number, z0: number, x1: number, z1: number) => (x: number, z: number) => x >= x0 && x <= x1 && z >= z0 && z <= z1;

interface Rule { name: string; at: (x: number, z: number) => boolean; mix: Mix }

/** 行道樹：first＝路邊第一排（離路中心 12 公尺內）、second＝後面第二排（12～22 公尺） */
interface RoadRule extends Rule { second?: Mix }
const ROADSIDE: RoadRule[] = [
  // 主環道：台灣欒樹 → 茄苳 → 穗花棋盤腳，後面第二層是台灣五葉松（B；街景 r32、r37、r44）
  { name: '主環道 校門→北段→圖書館前', at: (x, z) => (x > -205 && z < -280) || (x > 430 && z < 0 && x < 575) || (x > -300 && x < -200 && z > -400 && z < 50), mix: [['goldenrain', 1]], second: [['pine5', 0.6], ['evergreen', 0.4]] },
  { name: '主環道 學生活動中心→大草原南側', at: rect(-300, 50, -40, 150), mix: [['bischofia', 0.85], ['goldenrain', 0.15]], second: [['bischofia', 0.5], ['evergreen', 0.5]] },
  { name: '主環道 人文學院南側→行政大樓', at: rect(-60, 20, 175, 145), mix: [['barringtonia', 0.6], ['bischofia', 0.4]], second: [['evergreen', 0.7], ['pine5', 0.3]] },
  // 行政大樓前車道：雪松（取代早年的小葉欖仁）；草坪東側環道是一排圓圓的樟樹（正射影像）
  { name: '行政大樓前車道', at: rect(150, -112, 192, 42), mix: [['taiwania', 0.85], ['terminalia', 0.15]] },
  { name: '行政大樓草坪東側環道', at: rect(192, -112, 262, 45), mix: [['camphor', 0.8], ['sweetgum', 0.2]] },
  // 行政大樓往會館的林蔭道：烏心石、貝殼杉、喜樹
  { name: '林蔭道（行政大樓北）', at: rect(80, -385, 190, -118), mix: [['evergreen', 0.7], ['taiwania', 0.3]] },
  { name: '綜合教學大樓、教育學院北側', at: rect(-75, -195, 185, -105), mix: [['banyan', 0.45], ['evergreen', 0.35], ['pine5', 0.2]] },
  // 科技學院一圈：台灣杉、青楓（楓香的樹形）、五葉松、大王松、大葉山欖、水黃皮
  { name: '科技學院南側', at: rect(-480, -385, -240, -290), mix: [['taiwania', 0.7], ['pine5', 0.3]], second: [['taiwania', 0.5], ['evergreen', 0.5]] },
  { name: '科技學院西側、北側', at: rect(-660, -720, -90, -385), mix: [['pine5', 0.35], ['sweetgum', 0.2], ['evergreen', 0.25], ['taiwania', 0.2]], second: [['evergreen', 0.8], ['camphor', 0.2]] },
  // 宿舍後方機車道：靠宿舍茄苳、外側苦楝和欒樹（街景 r16：三月還光著枝條的是苦楝）
  { name: '宿舍後方機車道', at: (x, z) => x < -405 && x > -535 && z > 60 && z < 420, mix: [['melia', 0.45], ['bischofia', 0.35], ['goldenrain', 0.2]] },
  { name: '圖書館後方機車道', at: rect(-420, -330, -340, 60), mix: [['goldenrain', 0.4], ['evergreen', 0.4], ['melia', 0.2]] },
  { name: '宿舍前車道', at: rect(-420, 50, -255, 425), mix: [['goldenrain', 0.35], ['bischofia', 0.35], ['terminalia', 0.3]] },
  { name: '研究生宿舍旁機車道', at: rect(-540, 420, -430, 700), mix: [['bischofia', 0.6], ['evergreen', 0.4]] },
  { name: '運動場周邊', at: rect(-260, 145, -30, 425), mix: [['terminalia', 0.3], ['palm', 0.2], ['bischofia', 0.3], ['banyan', 0.2]] },
  // 四果坑（桃米）聯外道路：落羽松、油桐、九芎、美人樹、台灣櫸、杜英…（B）
  { name: '桃米聯外道路', at: rect(-60, 45, 420, 740), mix: [['baldcypress', 0.12], ['tung', 0.1], ['lagerstroemia', 0.12], ['kapok', 0.05], ['evergreen', 0.4], ['bischofia', 0.15]] },
  // 校門往台21線：肖楠、台灣杉、檸檬桉、青楓、五葉松（B）
  { name: '校門→台21線', at: (x) => x > 575, mix: [['calocedrus', 0.32], ['taiwania', 0.22], ['pine5', 0.18], ['sweetgum', 0.16], ['eucalyptus', 0.12]], second: [['eucalyptus', 0.3], ['evergreen', 0.7]] },
  { name: '學人宿舍、會館周邊', at: rect(380, 0, 625, 385), mix: [['bischofia', 0.4], ['camphor', 0.35], ['goldenrain', 0.15], ['jacaranda', 0.1]] },
];

/** 建築周圍、草地、樹林 */
/** 街景上整條步道都被九芎夾住（管理學院往教育學院，r49）：影像上的縫也補滿 */
export const PATH_GROVE: [number, number, number, number] = [-95, -200, -38, -120];

const ZONES: Rule[] = [
  { name: '樟樹區', at: (x, z) => inArea('樟樹區', x, z), mix: [['camphor', 1]] },
  { name: '羊蹄甲區（Google 地圖）', at: rect(80, -345, 135, -300), mix: [['bauhinia', 1]] },
  { name: '花旗木區（Google 地圖）', at: rect(-250, -700, -140, -640), mix: [['cassia', 0.6], ['evergreen', 0.4]] },
  { name: '往管理學院的小徑（街景：白樹幹、叢生）', at: rect(...PATH_GROVE), mix: [['lagerstroemia', 0.8], ['evergreen', 0.2]] },
  { name: '停車場遮蔭的垂榕', at: rect(-22, -232, 100, -138), mix: [['banyan', 0.75], ['evergreen', 0.25]] },
  { name: '殼斗科植栽區', at: rect(100, -240, 215, -112), mix: [['evergreen', 0.8], ['camphor', 0.2]] },
  { name: '行政大樓南側樹叢（正射影像上樹冠泛白，推定白雞油）', at: rect(98, -4, 160, 42), mix: [['lagerstroemia', 0.7], ['melia', 0.3]] },
  { name: '行政大樓前草坪', at: rect(158, -112, 240, 36), mix: [['taiwania', 0.6], ['camphor', 0.4]] },
  { name: '人文學院旁', at: rect(-60, -50, 100, 100), mix: [['sweetgum', 0.45], ['camphor', 0.35], ['evergreen', 0.2]] },
  { name: '圖書館前後', at: rect(-300, -200, -180, 30), mix: [['camphor', 0.4], ['evergreen', 0.4], ['melia', 0.2]] },
  { name: '日池', at: rect(-370, -300, -250, -200), mix: [['evergreen', 0.35], ['melia', 0.15], ['camphor', 0.3], ['baldcypress', 0.2]] },
  { name: '學生餐廳、學生活動中心', at: rect(-420, 30, -170, 205), mix: [['camphor', 0.25], ['bischofia', 0.3], ['banyan', 0.15], ['goldenrain', 0.2], ['palm', 0.1]] },
  { name: '體育館西側（正射影像：放射狀的淺綠樹冠）', at: rect(-392, 180, -342, 262), mix: [['terminalia', 1]] },
  { name: '宿舍中庭', at: rect(-500, 120, -385, 420), mix: [['goldenrain', 0.3], ['bischofia', 0.3], ['evergreen', 0.2], ['palm', 0.1], ['cassia', 0.1]] },
  { name: '運動場', at: rect(-345, 195, -40, 430), mix: [['banyan', 0.25], ['terminalia', 0.2], ['evergreen', 0.3], ['palm', 0.1], ['bischofia', 0.15]] },
  { name: '大草原上的大樹', at: rect(-250, -45, -70, 105), mix: [['banyan', 0.6], ['camphor', 0.4]] },
  { name: '科技學院', at: rect(-460, -660, -110, -385), mix: [['evergreen', 0.3], ['sweetgum', 0.2], ['taiwania', 0.12], ['palm', 0.08], ['kapok', 0.06], ['bauhinia', 0.12], ['camphor', 0.12]] },
  { name: '學人宿舍', at: rect(400, 180, 600, 385), mix: [['camphor', 0.4], ['bischofia', 0.25], ['bauhinia', 0.15], ['jacaranda', 0.1], ['palm', 0.1]] },
];

/** D：森林——低頻雜訊分片，同一片以同一種為主 */
const WOODS: Array<{ upTo: number; mix: Mix }> = [
  { upTo: 0.2, mix: [['bamboo', 0.65], ['evergreen', 0.35]] },
  { upTo: 0.34, mix: [['evergreen', 0.76], ['camphor', 0.24]] },
  { upTo: 0.62, mix: [['evergreen', 0.62], ['camphor', 0.26], ['bischofia', 0.12]] },
  { upTo: 0.74, mix: [['camphor', 0.52], ['evergreen', 0.4], ['melia', 0.08]] },
  { upTo: 0.84, mix: [['taiwania', 0.6], ['evergreen', 0.4]] },
  { upTo: 1.01, mix: [['evergreen', 0.5], ['banyan', 0.25], ['bischofia', 0.25]] },
];

const AREA = new Map<string, Array<[number, number]>>();
function inArea(name: string, x: number, z: number) {
  let p = AREA.get(name);
  if (!p) AREA.set(name, (p = (campus.areas.find((a) => a.name === name)?.poly ?? []) as Array<[number, number]>));
  return p.length > 2 && pointInPoly(x, z, p);
}
const draw = (mix: Mix, u: number): SpeciesId => {
  let q = u * mix.reduce((s, m) => s + m[1], 0);
  for (const [sp, w] of mix) if ((q -= w) <= 0) return sp;
  return mix[0][0];
};

/** 每條汽車道、服務道路的線段：[ax, az, bx, bz, 路寬的一半]（含校門到台21線那一段） */
let SEGS: number[][] | null = null;
function segs() {
  if (SEGS) return SEGS;
  SEGS = [];
  const add = (pts: number[][], half: number) => { for (let i = 1; i < pts.length; i++) SEGS!.push([pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], half]); };
  for (const r of campus.roads) if (r.kind === 'main' || r.kind === 'service') add(r.pts, r.w / 2);
  add(CAR_ROAD_OUT as number[][], 4);
  return SEGS;
}
/** 離最近的車道中線多遠；edge＝改算到路邊（路面上是負的） */
export function roadDist(x: number, z: number, max = 30, edge = false) {
  let d = max;
  for (const [ax, az, bx, bz, half] of segs()) {
    const q = edge ? d + half : d;
    if ((x < ax - q && x < bx - q) || (x > ax + q && x > bx + q) || (z < az - q && z < bz - q) || (z > az + q && z > bz + q)) continue;
    const ex = bx - ax, ez = bz - az, L = ex * ex + ez * ez || 1, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / L));
    d = Math.min(d, Math.hypot(x - ax - ex * t, z - az - ez * t) - (edge ? half : 0));
  }
  return d;
}

/** 這個位置種什麼樹（u：0～1 的亂數） */
export function speciesAt(x: number, z: number, u: number, forest: boolean): SpeciesId {
  for (const zn of ZONES.slice(0, 5)) if (zn.at(x, z)) return draw(zn.mix, u); // 有名字的樹區優先
  const d = roadDist(x, z);
  if (d < 22) {
    const r = ROADSIDE.find((q) => q.at(x, z));
    if (r && d < 12) return draw(r.mix, u);
    if (r?.second) return draw(r.second, u);
  }
  if (!forest) for (const zn of ZONES) if (zn.at(x, z)) return draw(zn.mix, u);
  const n = valueNoise(x / 60, z / 60, 21) * 0.7 + valueNoise(x / 24, z / 24, 5) * 0.3;
  const k = Math.min(1, Math.max(0, (n - 0.2) / 0.6));
  const sp = draw(WOODS.find((w) => k <= w.upTo)!.mix, u);
  return sp === 'bamboo' && !forest ? 'evergreen' : sp; // 竹子只在樹林裡，不長在建築旁
}
