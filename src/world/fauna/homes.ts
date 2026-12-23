// 每一種小動物的家：公開觀察紀錄（iNaturalist）有座標的就放在那附近，其餘照習性放（水邊、林緣、草地）。
// 只用地形決定位置，種樹時會把這些小空地讓出來（Trees.tsx），不然動物會被樹叢蓋住。
import type { AnimalKey } from '../../state/store';
import { CELL_M, M } from '../../lib/config';
import { C, cellOf, getGrid } from '../grid';

/** 畫面上看得到的那片地面的高度（場景單位）：跟 islandGeometry 的三角形切法一樣（格子沿左上—右下對角線切開），小動物才不會浮著或陷進去 */
export function surfaceY(x: number, z: number, field: 'h' | 'hw' = 'h'): number {
  const g = getGrid(), a = g[field];
  const fx = (x - g.x0) / CELL_M - 0.5, fz = (z - g.z0) / CELL_M - 0.5, i = Math.floor(fx), k = Math.floor(fz), u = fx - i, v = fz - k;
  const c0 = k * g.nx + i, h0 = a[c0], h1 = a[c0 + 1], h2 = a[c0 + g.nx + 1], h3 = a[c0 + g.nx];
  return u >= v ? h0 + u * (h1 - h0) + v * (h2 - h1) : h0 + v * (h3 - h0) + u * (h2 - h3);
}

export type Ground = 'soft' | 'shore' | 'pond';
export interface Home { key: AnimalKey; x: number; z: number; /** 不種樹的半徑（公尺） */ clear: number; ground: Ground }
/** [種類, 公尺座標, 地面種類, 空地半徑] */
const WANT: Array<[AnimalKey, number, number, Ground, number]> = [
  ['mongoose', 196, 640, 'soft', 6],
  ['squirrel', -92, -92, 'soft', 5],
  ['flyingSquirrel', -470, -120, 'soft', 6],
  ['scopsOwl', 150, -88, 'soft', 5], // 行政大樓旁（新聞：雛鳥出現在行政大樓）
  ['grassOwl', 40, -330, 'soft', 6],
  ['barbet', 226, -318, 'soft', 5], // iNaturalist 23.95369, 120.93177
  ['partridge', -470, 60, 'soft', 6],
  ['babbler', -350, -230, 'soft', 5],
  ['fulvetta', -330, -236, 'soft', 5],
  ['boxTurtle', -255, -349, 'soft', 5], // iNaturalist（座標有模糊處理）
  ['goldFrog', -302, -272, 'pond', 0],
  ['moltrecht', 224, 660, 'soft', 5], // iNaturalist 23.94468, 120.93160
  ['idiootocus', 420, -170, 'soft', 5], // iNaturalist 23.95240, 120.93362
  ['adenopleura', 2, 171, 'shore', 4],
  ['latouchii', -606, 92, 'soft', 5], // iNaturalist 23.95004, 120.92337
  ['keelback', -302, -272, 'shore', 4],
  ['stejnegeri', 262, 600, 'soft', 5],
  ['habu', 112, 132, 'soft', 5], // iNaturalist 23.94955, 120.93052
  ['ratSnake', -452, -330, 'soft', 6],
  ['butterfly', -120, -30, 'soft', 5],
  ['slimRed', -322, -258, 'shore', 4],
  ['variegated', -302, -272, 'pond', 0],
  ['triangulare', 2, 171, 'pond', 0],
];
/** 蝴蝶出沒的其他地方：櫻花林、大草原邊、福安宮、小羊拍照區、學人宿舍旁 */
const FLOWER_WANT: Array<[number, number]> = [[-60, -300], [-215, 60], [-585, -70], [236, -300], [480, 210], [-262, -345]];

export const BUTTERFLY_SPOTS: Array<[number, number]> = [];
let homes: Record<string, Home> | null = null;
const EXTRA: Array<[number, number]> = [[-345, 205], [395, 215]];
export function critterHomes(): Record<AnimalKey, Home> {
  if (homes) return homes as Record<AnimalKey, Home>;
  const g = getGrid(), out: Record<string, Home> = {};
  const SOFT = new Set<number>([C.Green, C.Lawn, C.Forest, C.Outside, C.Park]);
  const cov = (x: number, z: number) => { const id = cellOf(g, x, z); return id < 0 || !g.inside[id] || g.sdf[id] < 14 ? -1 : g.cover[id]; };
  const around = (x: number, z: number, r: number, ok: (c: number) => boolean) => { for (let a = 0; a < 8; a++) if (!ok(cov(x + Math.cos(a * 0.785) * r, z + Math.sin(a * 0.785) * r))) return false; return true; };
  const slope = (x: number, z: number) => Math.hypot(surfaceY(x + 3, z) - surfaceY(x - 3, z), surfaceY(x, z + 3) - surfaceY(x, z - 3)) / (6 * M);
  const taken: Array<[number, number]> = [];
  for (const [key, x0, z0, ground, clear] of [...WANT, ...EXTRA.map(([x, z]): (typeof WANT)[number] => ['squirrel', x, z, 'soft', 4]), ...FLOWER_WANT.map(([x, z]): (typeof WANT)[number] => ['butterfly', x, z, 'soft', 3])]) {
    let best: [number, number] | null = null, bs = Infinity;
    for (let r = 0; r <= 90 && !(best && bs < r); r += 2) for (let a = 0; a < Math.max(1, Math.round(r * 1.6)); a++) {
      const th = (a / Math.max(1, Math.round(r * 1.6))) * Math.PI * 2, x = x0 + Math.cos(th) * r, z = z0 + Math.sin(th) * r, c = cov(x, z);
      let s = r;
      if (ground === 'pond') { if (c !== C.Water || !around(x, z, 4, (q) => q === C.Water)) continue; if (surfaceY(x, z, 'hw') < surfaceY(x, z) + 0.04) continue; }
      else {
        if (!SOFT.has(c)) continue;
        if (ground === 'soft') { if (!around(x, z, 5, (q) => SOFT.has(q)) || !around(x, z, 9, (q) => q !== C.Building && q !== C.Water)) continue; s += Math.max(0, slope(x, z) - 0.12) * 160; }
        else {
          // 岸邊：腳下是草，十公尺內就是水（池子外面有一圈步道）
          if ((around(x, z, 5.5, (q) => q !== C.Water) && around(x, z, 10, (q) => q !== C.Water)) || !around(x, z, 1.6, (q) => SOFT.has(q))) continue;
          s += slope(x, z) * 25;
        }
      }
      if (taken.some(([a2, b2]) => Math.hypot(a2 - x, b2 - z) < (ground === 'soft' ? 14 : 5))) continue;
      if (s < bs) { bs = s; best = [x, z]; }
    }
    if (!best) { best = [x0, z0]; if (import.meta.env.DEV) console.warn('找不到適合的地點', key); }
    taken.push(best);
    if (out[key]) { (key === 'squirrel' ? SQUIRREL_SPOTS : BUTTERFLY_SPOTS).push(best); continue; }
    out[key] = { key, x: best[0], z: best[1], clear, ground };
  }
  homes = out;
  return homes as Record<AnimalKey, Home>;
}
/** 赤腹松鼠校園常見：另外兩棵樹 */
export const SQUIRREL_SPOTS: Array<[number, number]> = [];
/** 大赤鼯鼠滑翔的另一頭（公尺） */
export const GLIDE: [number, number] = [22, 6];
/** 種樹時要讓出來的小空地 [x, z, 半徑] */
export function critterClearings(): Array<[number, number, number]> {
  const h = critterHomes(), out = Object.values(h).filter((q) => q.clear).map((q): [number, number, number] => [q.x, q.z, q.clear]);
  for (const [x, z] of SQUIRREL_SPOTS) out.push([x, z, 4]);
  for (const [x, z] of BUTTERFLY_SPOTS) out.push([x, z, 3]);
  const f = h.flyingSquirrel;
  for (let i = 1; i <= 4; i++) out.push([f.x + (GLIDE[0] * i) / 4, f.z + (GLIDE[1] * i) / 4, i === 4 ? 5 : 4]);
  return out;
}
