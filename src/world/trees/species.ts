// 暨大校園的樹種：高度、樹冠寬、樹皮色、四季的葉（花）色、樹形。
// 樹種依據：總務處〈暨大校園的生態巡禮與醒思〉（2002）、iNaturalist 在校園內的觀察紀錄、Google 街景（2024～2026）。
// 顏色順序 [春、夏、秋冬]：春天看花、夏天看綠、秋冬看變色與落葉；常綠樹四季都是綠的。

import * as THREE from 'three';
import { mulberry32 } from '../../lib/rng';
import type { SeasonColors } from '../season';
import { growSkeleton, type Skeleton, type SkeletonParams } from './skeleton';

/** 一團葉子（橢球）：a 朝外、b 朝上、c 橫向的半徑；yaw＝朝外的方位、pitch＝往上翹 */
export interface Lump { x: number; y: number; z: number; a: number; b: number; c: number; yaw: number; pitch: number; pal: number; tone: number; /** 中間塞滿用的大叢：每棵樹都留著 */ core?: boolean }
/** 細長的葉子（棕櫚扇葉、竹葉）：從 p 往 dir 伸出 len，寬 wid，末端下垂 sag */
export interface Blade { p: THREE.Vector3; dir: THREE.Vector3; len: number; wid: number; sag: number; pal: number; tone: number }
export interface Layout { sk: Skeleton; lumps: Lump[]; blades: Blade[] }

export interface SpeciesDef {
  name: string;
  /** 樹冠直徑、樹高（公尺，成樹的一般尺寸） */
  w: number; h: number;
  bark: [string, string];
  pal: Array<[string, string, string]>;
  layout: (rnd: () => number) => Layout;
}

const lump = (x: number, y: number, z: number, a: number, b = a, c = a, o: Partial<Lump> = {}): Lump => ({ x, y, z, a, b, c, yaw: Math.atan2(z, x), pitch: 0, pal: 0, tone: 0, ...o });

interface CrownOpt {
  /** 葉叢半徑、扁平度（高 ÷ 寬） */
  r: number; flat?: number;
  /** 每個枝端再多長幾叢 */
  extra?: number;
  /** 中間塞幾顆大的，看不穿 */
  core?: number;
  /** 各色號的比重 */
  mix?: number[];
  up?: number;
  /** 照樹冠外形補葉叢，補到沒有洞（茂密的樹用） */
  fill?: number;
}
const pickPal = (rnd: () => number, mix: number[]) => { let u = rnd() * mix.reduce((s, v) => s + v, 0); for (let i = 0; i < mix.length; i++) { u -= mix[i]; if (u <= 0) return i; } return 0; };

/** 闊葉樹：骨架長好以後，在每個枝端長葉叢 */
function broad(rnd: () => number, sk: Partial<SkeletonParams>, o: CrownOpt): Layout {
  const s = growSkeleton({ seed: Math.floor(rnd() * 1e6), ...sk });
  const lumps: Lump[] = [], mix = o.mix ?? [3, 2, 1], flat = o.flat ?? 0.78;
  for (const t of s.tips) {
    for (let k = 0; k <= (o.extra ?? 0); k++) {
      const r = o.r * (0.78 + rnd() * 0.42) * (k ? 0.8 : 1), j = k ? o.r * 0.95 : 0;
      const an = rnd() * 6.283;
      lumps.push(lump(t.p.x + Math.cos(an) * j, t.p.y + (o.up ?? 0.15) * r + (k ? (rnd() - 0.5) * r * 0.9 : 0), t.p.z + Math.sin(an) * j, r, r * flat, r, { pal: pickPal(rnd, mix), tone: (rnd() - 0.5) * 0.14 }));
    }
  }
  if (o.fill) {
    // 樹冠的外形＝把所有枝端包起來的橢球；太突出的拉回來，空著的方向補一叢
    let cx = 0, cz = 0, lo = Infinity, hi = -Infinity, R = 0;
    for (const l of lumps) { cx += l.x / lumps.length; cz += l.z / lumps.length; lo = Math.min(lo, l.y); hi = Math.max(hi, l.y); }
    for (const l of lumps) R += Math.hypot(l.x - cx, l.z - cz) / lumps.length;
    R *= 1.22;
    const H = (hi - lo) / 2, cy = lo + H * 1.05;
    for (const l of lumps) {
      const q = Math.hypot((l.x - cx) / R, (l.y - cy) / H, (l.z - cz) / R);
      if (q > 1.05) { l.x = cx + (l.x - cx) / q; l.y = cy + (l.y - cy) / q; l.z = cz + (l.z - cz) / q; }
    }
    // 枝條也收進樹冠裡，不會光禿禿地戳出來
    for (const t of s.tubes) if (t.level) for (const g of t.rings) {
      const v = (g.pos.y - cy) / H, max = R * 0.8 * Math.max(0.6, Math.sqrt(Math.max(0, 1 - v * v))), d = Math.hypot(g.pos.x - cx, g.pos.z - cz);
      if (d > max) { g.pos.x = cx + (g.pos.x - cx) * max / d; g.pos.z = cz + (g.pos.z - cz) * max / d; }
    }
    for (let k = 0; k < o.fill; k++) {
      const v = 1 - ((k + 0.5) / o.fill) * 1.62, an = k * 2.39996, w = Math.sqrt(Math.max(0, 1 - v * v));
      const x = cx + Math.cos(an) * w * R, y = cy + v * H, z = cz + Math.sin(an) * w * R;
      if (lumps.some((l) => Math.hypot(l.x - x, (l.y - y) * 1.15, l.z - z) < o.r * 0.95)) continue;
      const r = o.r * (0.72 + rnd() * 0.34);
      lumps.push(lump(x, y, z, r, r * flat, r, { pal: pickPal(rnd, mix), tone: (rnd() - 0.5) * 0.14 }));
    }
  }
  if (o.core) {
    let cx = 0, cy = 0, cz = 0, R = 0;
    for (const l of lumps) { cx += l.x; cy += l.y; cz += l.z; }
    cx /= lumps.length; cy /= lumps.length; cz /= lumps.length;
    for (const l of lumps) R += Math.hypot(l.x - cx, l.z - cz) / lumps.length;
    for (let k = 0; k < o.core; k++) {
      const an = (k / o.core) * 6.283, d = o.core > 1 ? R * 0.45 : 0;
      lumps.push(lump(cx + Math.cos(an) * d, cy, cz + Math.sin(an) * d, R * 0.8, R * 0.62, R * 0.8, { pal: mix.length - 1, tone: -0.16, core: true }));
    }
  }
  return { sk: s, lumps, blades: [] };
}

/** 針葉樹：直直的主幹，一圈一圈往外伸的枝葉，越上面越短。rAt(t)＝高度比例 t 的樹冠半徑 */
function conifer(rnd: () => number, o: { h: number; clear: number; rings: number; per: (t: number) => number; rAt: (t: number) => number; thick: number; droop: number; r0: number; narrow?: number }): Layout {
  const sk = growSkeleton({ seed: 5, levels: 1, trunkLength: o.h * 0.96, trunkRadius: o.r0, taper: 0.85, gnarl: [0.012] });
  const lumps: Lump[] = [];
  for (let i = 0; i < o.rings; i++) {
    const t = i / (o.rings - 1), y = o.h * (o.clear + (1 - o.clear) * t * 0.97), R = o.rAt(t), n = o.per(t);
    if (n <= 1) { lumps.push(lump(0, y, 0, R, o.thick * 1.5, R, { pal: 0, tone: 0.05 })); continue; }
    for (let k = 0; k < n; k++) {
      const an = (k / n) * 6.283 + i * 2.4 + (rnd() - 0.5) * 0.35, q = R * (0.86 + rnd() * 0.28);
      lumps.push(lump(Math.cos(an) * q * 0.52, y - Math.sin(o.droop) * q * 0.4 + (rnd() - 0.5) * o.thick * 0.5, Math.sin(an) * q * 0.52, q * 0.58, o.thick * (0.85 + rnd() * 0.3), q * (o.narrow ?? 0.42), { yaw: an, pitch: -o.droop, pal: pickPal(rnd, [3, 2]), tone: (rnd() - 0.5) * 0.12 }));
    }
  }
  return { sk, lumps, blades: [] };
}

/** 一層一層水平展開（小葉欖仁、台灣五葉松的雲片） */
function tiers(rnd: () => number, list: Array<{ y: number; R: number; n: number; r: number; pal?: number }>, h: number, r0: number, thick: number, gnarl = 0.02): Layout {
  const sk = growSkeleton({ seed: Math.floor(rnd() * 1e6), levels: 1, trunkLength: h, trunkRadius: r0, taper: 0.8, gnarl: [gnarl] });
  const trunk = sk.tubes[0].rings, lumps: Lump[] = [];
  for (const [i, t] of list.entries()) {
    const f = Math.min(0.999, t.y / h) * (trunk.length - 1), a = trunk[Math.floor(f)], b = trunk[Math.min(trunk.length - 1, Math.floor(f) + 1)], base = a.pos.clone().lerp(b.pos, f % 1);
    for (let k = 0; k < t.n; k++) {
      const an = (k / t.n) * 6.283 + i * 1.9 + (rnd() - 0.5) * 0.3, q = t.n === 1 ? 0 : t.R * (0.9 + rnd() * 0.2);
      const end = new THREE.Vector3(base.x + Math.cos(an) * q, t.y + thick * 0.2, base.z + Math.sin(an) * q);
      if (q) {
        // 水平的枝條
        const dir = end.clone().sub(base).normalize(), nor = new THREE.Vector3(0, 1, 0);
        sk.tubes.push({ level: 1, rings: [0, 0.5, 1].map((s) => ({ pos: base.clone().lerp(end, s).add(new THREE.Vector3(0, -0.12 * q * Math.sin(s * Math.PI) * 0.4, 0)), tan: dir, nor, r: r0 * (0.42 - 0.25 * s) })) });
      }
      const r = t.r * (0.88 + rnd() * 0.24);
      lumps.push(lump(end.x, end.y, end.z, r, thick * (0.85 + rnd() * 0.3), r * 0.92, { yaw: an, pal: t.pal ?? pickPal(rnd, [3, 2]), tone: (rnd() - 0.5) * 0.12 }));
    }
  }
  return { sk, lumps, blades: [] };
}

const G = '#A9714B', GD = '#83523A'; // 一般樹皮（紅棕，跟原本的軟陶樹一致）
const evergreen: SpeciesDef['pal'] = [['#70AC41', '#4A903F', '#569541'], ['#85BB4C', '#589F49', '#63A249'], ['#5B9C3A', '#3C7C38', '#46853B']];

export const SPECIES = {
  // ---- 常綠闊葉 ----
  camphor: { name: '樟樹', w: 11, h: 13, bark: [G, GD], pal: evergreen,
    layout: (r) => broad(r, { children: [7, 3], angle: [54, 40], trunkLength: 7.4, trunkRadius: 0.42, trunkClear: 0.34, lengthRatio: [0.62, 0.5], upPull: 0.28 }, { r: 1.25, core: 3, fill: 30 }) },
  evergreen: { name: '香楠、烏心石、杜英', w: 8, h: 14, bark: ['#9A7355', '#765540'], pal: [['#62A03E', '#41863D', '#48893E'], ['#76B047', '#4E9444', '#569743'], ['#4F8E38', '#357235', '#3B7836']],
    layout: (r) => broad(r, { children: [8, 3], angle: [44, 36], trunkLength: 9.5, trunkRadius: 0.36, trunkClear: 0.3, lengthRatio: [0.42, 0.5], falloff: 0.45, upPull: 0.34 }, { r: 1.1, flat: 0.92, core: 2, fill: 28 }) },
  bischofia: { name: '茄苳', w: 10, h: 11, bark: ['#A8714F', '#80503A'], pal: [['#66A63D', '#3C863B', '#47873B'], ['#7AB548', '#4A9542', '#5A9741'], ['#4F9037', '#307034', '#B5722F']],
    layout: (r) => broad(r, { children: [7, 4], angle: [58, 44], trunkLength: 5.6, trunkRadius: 0.5, trunkClear: 0.36, lengthRatio: [0.66, 0.5], upPull: 0.26 }, { r: 1.12, flat: 0.88, core: 3, mix: [5, 3, 1], fill: 36 }) },
  banyan: { name: '榕樹', w: 14, h: 11, bark: ['#B08C6C', '#8A6A50'], pal: [['#5C9B3C', '#3B7C38', '#418139'], ['#70AC46', '#488C40', '#4F9042'], ['#4A8636', '#2E6832', '#336C33']],
    layout: (r) => {
      const l = broad(r, { children: [8, 4], angle: [66, 46], trunkLength: 4.6, trunkRadius: 0.75, trunkClear: 0.3, lengthRatio: [1.05, 0.52], upPull: 0.2, gnarl: [0.06, 0.14, 0.18] }, { r: 1.35, flat: 0.72, core: 3, mix: [4, 2, 2], fill: 34 });
      // 垂下來的氣根
      for (let k = 0; k < 7; k++) {
        const a = k * 0.9 + 0.3, d = 1.2 + (k % 3) * 0.75, x = Math.cos(a) * d, z = Math.sin(a) * d, nor = new THREE.Vector3(1, 0, 0), tan = new THREE.Vector3(0, 1, 0);
        l.sk.tubes.push({ level: 1, rings: [0, 2.4, 4.4].map((y) => ({ pos: new THREE.Vector3(x, y, z), tan, nor, r: 0.09 })) });
      }
      return l;
    } },
  barringtonia: { name: '穗花棋盤腳', w: 7, h: 8, bark: [G, GD], pal: [['#79B043', '#4F9141', '#7E9B3E'], ['#93BE51', '#5E9E49', '#C07A34'], ['#72A342', '#3F7E39', '#5E8A3B']],
    layout: (r) => broad(r, { children: [6, 3], angle: [50, 42], trunkLength: 4.6, trunkRadius: 0.32, trunkClear: 0.28, lengthRatio: [0.62, 0.5] }, { r: 1.05, core: 2, fill: 26 }) },
  // ---- 會變色、會開花的闊葉 ----
  goldenrain: { name: '台灣欒樹', w: 8.5, h: 12, bark: ['#A27B5C', '#7C5B45'],
    // 秋天：樹頂黃花 → 紅褐色蒴果，跟綠葉同時掛在樹上
    pal: [['#7FB94A', '#5A9E44', '#6E9A42'], ['#93C657', '#69AA4D', '#E3B02E'], ['#7DB24A', '#4A8C3E', '#C9584A']],
    layout: (r) => {
      const l = broad(r, { children: [6, 4], angle: [40, 40], trunkLength: 6.4, trunkRadius: 0.36, trunkClear: 0.42, lengthRatio: [0.68, 0.48], upPull: 0.42 }, { r: 1.02, flat: 0.85, core: 2, mix: [1, 0, 0], fill: 26 });
      const ys = l.lumps.map((q) => q.y), lo = Math.min(...ys), hi = Math.max(...ys);
      for (const q of l.lumps) { const t = (q.y - lo) / (hi - lo); q.pal = q.tone < -0.15 ? 0 : t > 0.62 ? (r() < 0.55 ? 2 : 1) : t > 0.35 && r() < 0.45 ? 1 : 0; }
      return l;
    } },
  melia: { name: '苦楝', w: 10, h: 12, bark: ['#9C7A60', '#765A48'],
    pal: [['#C9B4DC', '#7DB252', '#C9B04A'], ['#A7CC6C', '#8CBE5C', '#D9C06A'], ['#86B858', '#6FA548', '#A9A84C']],
    layout: (r) => broad(r, { children: [6, 4], angle: [48, 46], trunkLength: 6.4, trunkRadius: 0.36, trunkClear: 0.5, lengthRatio: [0.78, 0.46], upPull: 0.3, falloff: 0.1 }, { r: 1.0, flat: 0.55, mix: [2, 3, 2], extra: 1 }) },
  sweetgum: { name: '楓香', w: 7.5, h: 14, bark: ['#9A7658', '#745642'],
    pal: [['#8AC052', '#5CA048', '#D9702E'], ['#A0CD60', '#6BAC50', '#E8A23A'], ['#84B94E', '#4C8D40', '#B9402C']],
    layout: (r) => conifer(r, { h: 14, clear: 0.24, rings: 9, per: (t) => (t > 0.94 ? 1 : t > 0.6 ? 4 : 6), rAt: (t) => 3.4 * Math.pow(1 - t, 0.66) * (0.72 + 0.28 * Math.min(1, t * 4)) + 0.4, thick: 0.95, droop: -0.25, r0: 0.34, narrow: 0.5 }) },
  cherry: { name: '山櫻花、八重櫻', w: 6, h: 6, bark: ['#9B5F4A', '#754536'],
    pal: [['#FFB5C5', '#4E9A45', '#C9763A'], ['#FFCAD5', '#62AA50', '#D99A3E'], ['#F48FAE', '#3F8A3D', '#A9572F']],
    layout: (r) => broad(r, { children: [6, 3], angle: [50, 40], trunkLength: 3.3, trunkRadius: 0.24, trunkClear: 0.3, lengthRatio: [0.72, 0.5], upPull: 0.34 }, { r: 0.8, flat: 0.78, core: 1, fill: 24 }) },
  // 管理學院中庭那片：台灣原生的山櫻花，花是深桃紅色（使用者附照片 2026/2、遊客照片）
  taiwancherry: { name: '山櫻花', w: 6.4, h: 6.4, bark: ['#7E5446', '#5E3E34'],
    pal: [['#D8648F', '#4E9A45', '#C9763A'], ['#E688A9', '#62AA50', '#D99A3E'], ['#BC4A78', '#3F8A3D', '#A9572F']],
    layout: (r) => broad(r, { children: [6, 3], angle: [50, 40], trunkLength: 3.3, trunkRadius: 0.24, trunkClear: 0.3, lengthRatio: [0.72, 0.5], upPull: 0.34 }, { r: 0.8, flat: 0.78, core: 1, fill: 24 }) },
  cassia: { name: '花旗木', w: 7, h: 8, bark: ['#9A7A62', '#735847'],
    pal: [['#F7A8C0', '#76B04E', '#8FA548'], ['#FFD0DC', '#8ABF5C', '#B0B457'], ['#8FBF5A', '#5E9C44', '#77953F']],
    layout: (r) => broad(r, { children: [7, 3], angle: [58, 42], trunkLength: 4, trunkRadius: 0.26, trunkClear: 0.36, lengthRatio: [0.82, 0.5], upPull: 0.24 }, { r: 0.92, flat: 0.62, mix: [4, 3, 1], extra: 1 }) },
  bauhinia: { name: '羊蹄甲、豔紫荊', w: 7, h: 8, bark: [G, GD],
    pal: [['#D98BC4', '#5FA24A', '#B8479A'], ['#7FB551', '#6FB054', '#62994A'], ['#EDB3DC', '#4E9242', '#CF6FB4']],
    layout: (r) => broad(r, { children: [6, 3], angle: [52, 42], trunkLength: 4, trunkRadius: 0.26, trunkClear: 0.32, lengthRatio: [0.72, 0.5] }, { r: 0.95, core: 1, mix: [2, 3, 1], fill: 24 }) },
  lagerstroemia: { name: '九芎', w: 6, h: 9, bark: ['#E2CDB2', '#C2A486'],
    pal: [['#92C156', '#6AA84C', '#C98A3C'], ['#A7CF66', '#7CB659', '#D9A94C'], ['#8FBB52', '#589642', '#A96A35']],
    // 樹皮光滑發白、樹幹從基部叢生往上散開
    layout: (r) => broad(r, { children: [6, 3], angle: [24, 30], trunkLength: 5, trunkRadius: 0.2, trunkClear: 0.04, lengthRatio: [1.05, 0.42], falloff: 0.2, upPull: 0.35 }, { r: 0.85, flat: 0.8, extra: 1 }) },
  tung: { name: '油桐', w: 9, h: 11, bark: ['#A58D76', '#7F6A58'],
    // 春末（四、五月）開花：綠葉中間一簇一簇的白花，不是整棵白的（2026-12-23 使用者問白色的樹）
    pal: [['#F3F1DF', '#6FB04E', '#C9A93F'], ['#8CC25A', '#7FBC5A', '#D9BE58'], ['#72AB45', '#5C9E44', '#A8983E']],
    layout: (r) => broad(r, { children: [6, 4], angle: [60, 42], trunkLength: 6, trunkRadius: 0.32, trunkClear: 0.42, lengthRatio: [0.7, 0.5], upPull: 0.24 }, { r: 1.02, flat: 0.66, mix: [1, 3, 3], fill: 22 }) },
  kapok: { name: '木棉、美人樹', w: 8, h: 14, bark: ['#A9A08C', '#86806F'],
    pal: [['#EF7A33', '#6DAA4C', '#E58FB4'], ['#F29A4A', '#7DB658', '#F0AFC8'], ['#D9622A', '#5A9843', '#8FAE55']],
    layout: (r) => broad(r, { children: [7, 3], angle: [70, 38], trunkLength: 10.5, trunkRadius: 0.4, trunkClear: 0.4, lengthRatio: [0.42, 0.46], falloff: 0.5, upPull: 0.12 }, { r: 0.85, flat: 0.66, extra: 1 }) },
  flame: { name: '鳳凰木', w: 11, h: 9, bark: ['#A5876C', '#7F6551'],
    pal: [['#93C65A', '#E2492B', '#8AB04C'], ['#A6D268', '#F06A35', '#A3BC58'], ['#80B84E', '#63A548', '#76A044']],
    layout: (r) => broad(r, { children: [7, 4], angle: [64, 46], trunkLength: 4.6, trunkRadius: 0.36, trunkClear: 0.5, lengthRatio: [1.05, 0.46], upPull: 0.26, falloff: 0.1 }, { r: 1.4, flat: 0.4, mix: [3, 2, 2] }) },
  jacaranda: { name: '藍花楹', w: 8, h: 10, bark: ['#9C7F68', '#765F4E'],
    pal: [['#A99BE0', '#7DB656', '#B9BE5C'], ['#C3B8EE', '#92C468', '#C9C86E'], ['#8E80D0', '#6BA54B', '#9CAA50']],
    layout: (r) => broad(r, { children: [6, 4], angle: [50, 44], trunkLength: 5.6, trunkRadius: 0.3, trunkClear: 0.46, lengthRatio: [0.72, 0.48], upPull: 0.3 }, { r: 0.98, flat: 0.62, extra: 1 }) },
  trumpet: { name: '風鈴木', w: 5.5, h: 7, bark: ['#A48A70', '#7F6A56'],
    pal: [['#FFD23F', '#6DAA4A', '#9FAA4A'], ['#FFE06B', '#7FB857', '#B5B85A'], ['#F5B92E', '#5C9A42', '#88983F']],
    layout: (r) => broad(r, { children: [6, 3], angle: [44, 40], trunkLength: 3.8, trunkRadius: 0.2, trunkClear: 0.4, lengthRatio: [0.6, 0.5], upPull: 0.36 }, { r: 0.82, flat: 0.76, fill: 20 }) },
  eucalyptus: { name: '檸檬桉', w: 8, h: 21, bark: ['#EFE6D8', '#CFC0AC'],
    pal: [['#94B874', '#7DA662', '#84A864'], ['#A8C686', '#8DB470', '#93B570'], ['#7FA563', '#699154', '#709355']],
    // 樹幹又高又直、又白又光滑，葉子只長在上半部
    layout: (r) => broad(r, { children: [7, 3], angle: [36, 36], trunkLength: 15, trunkRadius: 0.32, taper: 0.75, trunkClear: 0.56, lengthRatio: [0.32, 0.52], upPull: 0.4, gnarl: [0.025, 0.1, 0.16] }, { r: 0.95, flat: 0.9, extra: 1 }) },
  // ---- 一層一層的 ----
  terminalia: { name: '小葉欖仁', w: 10, h: 14, bark: ['#A08468', '#7A624E'],
    pal: [['#93C653', '#6FB24B', '#C2A24A'], ['#A8D465', '#80BE58', '#D3B863']],
    layout: (r) => tiers(r, [{ y: 5, R: 3, n: 7, r: 1.75 }, { y: 7.1, R: 2.7, n: 6, r: 1.65 }, { y: 9.1, R: 2.15, n: 6, r: 1.4 }, { y: 10.9, R: 1.5, n: 5, r: 1.15 }, { y: 12.4, R: 0.8, n: 4, r: 0.85 }, { y: 13.5, R: 0, n: 1, r: 0.7 }], 13.4, 0.3, 0.42) },
  pine5: { name: '台灣五葉松', w: 9, h: 14, bark: ['#94684F', '#6E4A39'],
    pal: [['#5E9A5C', '#4C8A55', '#4C8652'], ['#72AA66', '#5C985E', '#5B945B']],
    layout: (r) => tiers(r, [{ y: 5.2, R: 3, n: 4, r: 1.75 }, { y: 7, R: 2.6, n: 5, r: 1.6 }, { y: 8.8, R: 2.2, n: 4, r: 1.6 }, { y: 10.4, R: 1.5, n: 4, r: 1.35 }, { y: 11.9, R: 0.75, n: 3, r: 1.2 }, { y: 13, R: 0, n: 1, r: 1.25 }], 12.9, 0.36, 0.72, 0.09) },
  // ---- 針葉 ----
  calocedrus: { name: '台灣肖楠', w: 5.5, h: 12, bark: ['#8E5C46', '#6A4334'],
    pal: [['#5C9350', '#3F7A45', '#427A44'], ['#6CA25A', '#4C884E', '#4F874C']],
    layout: (r) => conifer(r, { h: 12, clear: 0.12, rings: 9, per: (t) => (t > 0.94 ? 1 : t > 0.65 ? 4 : 7), rAt: (t) => 2.75 * Math.pow(1 - t, 0.62) * (0.8 + 0.2 * Math.min(1, t * 5)) + 0.35, thick: 1.2, droop: -0.62, r0: 0.3, narrow: 0.42 }) },
  taiwania: { name: '台灣杉、雪松', w: 7, h: 17, bark: ['#8A5F49', '#664536'],
    pal: [['#5B9468', '#477F5A', '#467C56'], ['#6FA878', '#568E67', '#558A62']],
    layout: (r) => conifer(r, { h: 17, clear: 0.13, rings: 12, per: (t) => (t > 0.94 ? 1 : t > 0.55 ? 4 : 6), rAt: (t) => 3.5 * Math.pow(1 - t, 0.8) + 0.42, thick: 0.82, droop: 0.3, r0: 0.38 }) },
  baldcypress: { name: '落羽松、池杉', w: 4.6, h: 15, bark: ['#A9785C', '#835942'],
    pal: [['#8AC053', '#5FA550', '#D8702C'], ['#9FCE64', '#70B45E', '#E8983C']],
    layout: (r) => conifer(r, { h: 15, clear: 0.14, rings: 11, per: (t) => (t > 0.94 ? 1 : t > 0.6 ? 3 : 5), rAt: (t) => 2.2 * Math.pow(1 - t, 0.66) + 0.36, thick: 0.98, droop: -0.12, r0: 0.36, narrow: 0.5 }) },
  // ---- 棕櫚、竹 ----
  palm: { name: '蒲葵、台灣圓棕', w: 5, h: 9, bark: ['#A68B6C', '#7F6850'],
    pal: [['#7DB650', '#5B9F48', '#639F48'], ['#91C45E', '#6DAE54', '#74AD54']],
    layout: (r) => {
      const sk = growSkeleton({ seed: 3, levels: 1, trunkLength: 6.6, trunkRadius: 0.24, taper: 0.25, gnarl: [0.02] }), top = sk.tips[0].p, blades: Blade[] = [];
      for (let k = 0; k < 22; k++) {
        const a = k * 2.4, el = 1.15 - (k / 22) * 1.75;
        blades.push({ p: top.clone(), dir: new THREE.Vector3(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el)), len: 2.5 + r() * 0.35, wid: 1.05, sag: 0.5, pal: k % 2, tone: (r() - 0.5) * 0.12 - (k / 22) * 0.12 });
      }
      return { sk, lumps: [lump(0, top.y + 0.2, 0, 0.7, 0.6, 0.7, { tone: -0.1 })], blades };
    } },
  bamboo: { name: '竹', w: 6.5, h: 12, bark: ['#A8BE5E', '#7F9A48'],
    pal: [['#94BE50', '#79AE49', '#A3B552'], ['#A6CB60', '#8ABB55', '#B7C264']],
    layout: (r) => {
      // 一叢十四支竹稈往外彎，竹葉沿著稈子的上半截一小撮一小撮往下垂，稈尖也包在葉子裡
      const sk: Skeleton = { tubes: [], tips: [] }, lumps: Lump[] = [];
      for (let k = 0; k < 14; k++) {
        const a = k * 2.4, lean = 0.08 + (k / 14) * 0.4, H = 11.6 - (k % 4) * 0.9, bx = Math.cos(a) * 0.075 * k, bz = Math.sin(a) * 0.075 * k;
        const at = (t: number) => new THREE.Vector3(bx + Math.cos(a) * lean * H * t * t * 0.85, H * (t - 0.22 * lean * t * t * t * t), bz + Math.sin(a) * lean * H * t * t * 0.85);
        const nor = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
        sk.tubes.push({ level: 1, rings: [0, 0.35, 0.7, 0.97].map((t) => ({ pos: at(t), tan: at(Math.min(1, t + 0.05)).sub(at(Math.max(0, t - 0.05))).normalize(), nor, r: 0.1 * (1 - 0.75 * t) })) });
        for (const t of [0.34, 0.5, 0.64, 0.77, 0.89, 1]) {
          const q = at(t), s = (t > 0.95 ? 0.5 : 0.92 - Math.abs(t - 0.66) * 0.7) * (0.85 + r() * 0.3), an = a + (r() - 0.5) * 2.4, j = t > 0.95 ? 0 : 0.35;
          lumps.push(lump(q.x + Math.cos(an) * j, q.y, q.z + Math.sin(an) * j, s * 1.15, s * 0.78, s * 0.62, { yaw: an, pitch: -0.55, pal: Math.floor(r() * 2), tone: (r() - 0.5) * 0.14 }));
        }
      }
      return { sk, lumps, blades: [] };
    } },
  // ---- 林緣的下層灌叢（月桃、姑婆芋、野牡丹…）：街景上樹林邊緣是一整面綠，看不到一根根樹幹 ----
  shrub: { name: '林緣灌叢', w: 5.5, h: 2.6, bark: ['#7F6850', '#66523F'],
    pal: [['#6FA944', '#4C8C3E', '#5C9440'], ['#8ABF52', '#64A24A', '#7BA64A'], ['#558F38', '#3C7836', '#477F38']],
    layout: (r) => {
      const lumps: Lump[] = [];
      for (let k = 0; k < 9; k++) {
        const a = k * 2.4, d = k === 0 ? 0 : 0.7 + (k / 9) * 1.35, s = (1.15 - d * 0.22) * (0.85 + r() * 0.35);
        lumps.push(lump(Math.cos(a) * d, s * 0.62 + r() * 0.25, Math.sin(a) * d, s, s * 0.92, s, { pal: pickPal(r, [3, 2, 2]), tone: (r() - 0.5) * 0.16 }));
      }
      return { sk: { tubes: [], tips: [] }, lumps, blades: [] };
    } },
} satisfies Record<string, SpeciesDef>;

export type SpeciesId = keyof typeof SPECIES;
export const SPECIES_IDS = Object.keys(SPECIES) as SpeciesId[];

/** 樹幹、枝條的粗細：照實際胸徑（約 40 公分）再粗一點，才有軟陶的樣子 */
const WOOD = 0.6;
const LAYOUTS = new Map<string, Layout>();
/**
 * 算好樹形（只算一次，四級精細度共用），並縮放成這種樹的標準寬、高。
 * v＝第幾個版本：亂數種子不同，骨架、枝條、葉叢全部重新長過，不是同一棵轉方向
 */
export function layoutOf(id: SpeciesId, v = 0): Layout {
  const key = `${id}/${v}`;
  let l = LAYOUTS.get(key);
  if (l) return l;
  const d: SpeciesDef = SPECIES[id];
  l = d.layout(mulberry32(1000 + SPECIES_IDS.indexOf(id) * 77 + v * 7919));
  let R = 0.01, top = 0.01;
  for (const q of l.lumps) { R = Math.max(R, Math.hypot(q.x, q.z) + Math.max(q.a, q.c) * 0.85); top = Math.max(top, q.y + q.b); }
  for (const b of l.blades) { R = Math.max(R, Math.hypot(b.p.x + b.dir.x * b.len, b.p.z + b.dir.z * b.len)); top = Math.max(top, b.p.y + b.dir.y * b.len); }
  const sx = d.w / 2 / R, sy = d.h / top;
  for (const q of l.lumps) { q.x *= sx; q.z *= sx; q.y *= sy; q.a *= sx; q.c *= sx; q.b *= sy; }
  for (const b of l.blades) { b.p.x *= sx; b.p.z *= sx; b.p.y *= sy; b.len *= (sx + sy) / 2; b.wid *= sx; }
  for (const t of l.sk.tubes) for (const r of t.rings) { r.pos.x *= sx; r.pos.z *= sx; r.pos.y *= sy; r.r *= WOOD; }
  LAYOUTS.set(key, l);
  return l;
}

/** 這種樹的樹形可以歪扭多少（公尺）：闊葉樹最隨意，針葉樹、棕櫚的主幹是直的 */
const WARP: Partial<Record<SpeciesId, number>> = { calocedrus: 0.22, taiwania: 0.26, baldcypress: 0.24, sweetgum: 0.4, eucalyptus: 0.45, terminalia: 0.4, pine5: 0.6, palm: 0.3, bamboo: 0.5, shrub: 0.6 };
export const warpOf = (id: SpeciesId) => WARP[id] ?? 0.95;

const PALS = new Map<SpeciesId, SeasonColors[]>();
export function paletteOf(id: SpeciesId): SeasonColors[] {
  let p = PALS.get(id);
  if (!p) PALS.set(id, (p = (SPECIES[id] as SpeciesDef).pal.map((t) => t.map((h) => new THREE.Color(h)) as SeasonColors)));
  return p;
}
