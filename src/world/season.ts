// 四季色彩：換季時「不重建任何 mesh、不重新渲染元件」，只在 useFrame 裡用 lerp 改顏色。
//  - 草地：島嶼材質的一個 uniform（uGrassMul），著色器裡只乘在草地頂點上（aGrass = 1）
//  - 樹冠：每一種樹共用一份幾何，直接改那份幾何的頂點顏色（幾百個頂點）→ 幾千棵樹一起變
//
// 指定色：
//   春櫻   櫻花樹 #FFB7C5、草地 #7CB342
//   夏綠   樹冠 #388E3C、草地 #558B2F
//   秋冬落羽松 樹冠 #E65100、#FFB300（金橘雙色）、草地 #9E9D24
// 松樹是常綠樹，四季都維持深綠（只有櫻花與闊葉樹換色）。

import * as THREE from 'three';
import type { Season } from '../state/store';

export const SEASONS: Season[] = ['spring', 'summer', 'autumn'];
export const SEASON_LABEL: Record<Season, string> = { spring: '春櫻', summer: '夏綠', autumn: '秋冬落羽松' };

const c = (hex: string) => new THREE.Color(hex);

/** 平滑後的季節權重（加總 = 1），AtmosphereSystem 每幀更新 */
export const seasonNow = { w: [1, 0, 0] as [number, number, number], settled: false };

// ---- 草地 ----
/** 島嶼草地頂面的基準色（islandGeometry 的 Lawn），四季色 ÷ 基準色 = 乘數 */
const GRASS_BASE = c('#7CB855');
const GRASS: Record<Season, THREE.Color> = { spring: c('#7CB855'), summer: c('#558B2F'), autumn: c('#9E9D24') };
const GRASS_MUL = SEASONS.map((s) => new THREE.Vector3(GRASS[s].r / GRASS_BASE.r, GRASS[s].g / GRASS_BASE.g, GRASS[s].b / GRASS_BASE.b));
export const grassUniform = { value: GRASS_MUL[0].clone() };

/** 讓積木材質多一個「草地換季」：只乘在 aGrass 的頂點上 */
export function withGrassSeason(mat: THREE.MeshStandardMaterial) {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, renderer) => {
    prev.call(mat, shader, renderer);
    shader.uniforms.uGrassMul = grassUniform;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aGrass;\nvarying float vGrass;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGrass = aGrass;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uGrassMul;\nvarying float vGrass;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= mix(vec3(1.0), uGrassMul, vGrass);');
  };
  const key = mat.customProgramCacheKey.bind(mat);
  mat.customProgramCacheKey = () => key() + '-grass';
  return mat;
}

// ---- 樹冠 ----
export type SeasonColors = [THREE.Color, THREE.Color, THREE.Color];
/** 樹的每一塊樹冠：[春, 夏, 秋] 三色；null = 不換色（樹幹、松樹） */
export const CANOPY: Record<'cherry' | 'broad', SeasonColors[]> = {
  cherry: [
    [c('#FFB5C5'), c('#388E3C'), c('#E65100')],
    [c('#ffcad5'), c('#43a047'), c('#FFB300')],
    [c('#f6a0b4'), c('#2f7d33'), c('#d84a00')],
  ],
  // 參考圖的樹：飽和的黃綠（亮面）配深綠（暗面由每個頂點的明暗處理）
  broad: [
    [c('#6CAF3F'), c('#3F9142'), c('#E65100')],
    [c('#79BA47'), c('#4C9C45'), c('#FFB300')],
    [c('#62A63B'), c('#378A3D'), c('#F08A00')],
  ],
};

/** 一段樹冠頂點：start／count、四季三色、每個頂點的明暗（上亮下暗，乘在顏色上） */
export interface Part { start: number; count: number; pal: SeasonColors; shade?: Float32Array }
const TREE_GEOS: Array<{ geo: THREE.BufferGeometry; parts: Part[] }> = [];
/** Trees 建好幾何後登記：哪幾段頂點是樹冠、各季什麼顏色 */
export function registerTreeGeometry(geo: THREE.BufferGeometry, parts: Part[]) {
  TREE_GEOS.push({ geo, parts });
  applyTree(geo, parts);
}

const tmp = new THREE.Color();
function applyTree(geo: THREE.BufferGeometry, parts: Part[]) {
  const attr = geo.getAttribute('color') as THREE.BufferAttribute;
  const arr = attr.array as Float32Array;
  const [a, b, d] = seasonNow.w;
  for (const p of parts) {
    tmp.setRGB(
      p.pal[0].r * a + p.pal[1].r * b + p.pal[2].r * d,
      p.pal[0].g * a + p.pal[1].g * b + p.pal[2].g * d,
      p.pal[0].b * a + p.pal[1].b * b + p.pal[2].b * d,
    );
    for (let i = p.start; i < p.start + p.count; i++) {
      const k = p.shade ? p.shade[i - p.start] : 1;
      arr[i * 3] = tmp.r * k;
      arr[i * 3 + 1] = tmp.g * k;
      arr[i * 3 + 2] = tmp.b * k;
    }
  }
  attr.needsUpdate = true;
}

const target = new THREE.Vector3();
/** 把季節權重往目標季節推近（lerp），並套到草地、樹冠；季節穩定後就不再改頂點 */
export function stepSeason(season: Season, dt: number) {
  const want = SEASONS.indexOf(season);
  const w = seasonNow.w;
  let moved = 0;
  for (let i = 0; i < 3; i++) {
    const nv = THREE.MathUtils.damp(w[i], i === want ? 1 : 0, 1.6, dt);
    const v = Math.abs(nv - (i === want ? 1 : 0)) < 0.002 ? (i === want ? 1 : 0) : nv;
    moved += Math.abs(v - w[i]);
    w[i] = v;
  }
  const sum = w[0] + w[1] + w[2] || 1;
  for (let i = 0; i < 3; i++) w[i] /= sum;
  if (moved < 1e-6 && seasonNow.settled) return;
  seasonNow.settled = moved < 1e-6;
  target.set(0, 0, 0);
  for (let i = 0; i < 3; i++) target.addScaledVector(GRASS_MUL[i], w[i]);
  grassUniform.value.copy(target);
  for (const t of TREE_GEOS) applyTree(t.geo, t.parts);
}

/** 花瓣／落葉顏色：春天粉紅花瓣、夏天少量綠葉、秋冬金橘落葉 */
export const PETAL_COLORS: Record<Season, [THREE.Color, THREE.Color, number]> = {
  spring: [c('#ffdbe8'), c('#f59abc'), 1],
  summer: [c('#a8d67a'), c('#4f9a3a'), 0.4],
  autumn: [c('#FFB300'), c('#E65100'), 0.9],
};
