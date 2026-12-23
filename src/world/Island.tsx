import { useFrame } from '@react-three/fiber';
import { useMemo } from 'react';
import * as THREE from 'three';
import { CLAY, M } from '../lib/config';
import { CAFE_COURT } from './campusExtras';
import { getGrid } from './grid';
import { buildIslandGeometry } from './islandGeometry';
import { withGrassSeason } from './season';
import { moving, stepWater } from './water';

/**
 * 廣場、鋪面的「奶白石板一塊塊鋪」：著色器在物件座標上畫圓角石板縫（aTile = 1 的頂點才畫）。
 * 鏡頭拉遠、一塊石板小於幾個像素時自動淡掉，不會閃。
 */
export function withPaving(mat: THREE.MeshStandardMaterial, tileUnits = 0.14) {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, renderer) => {
    prev.call(mat, shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aTile;\nvarying float vTile;\nvarying vec2 vTileP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTile = aTile;\nvTileP = position.xz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vTile;\nvarying vec2 vTileP;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        if (vTile > 0.01) {
          vec2 q = vTileP / ${tileUnits.toFixed(3)};
          q.x += step(1.0, mod(floor(q.y), 2.0)) * 0.5;
          vec2 f = abs(fract(q) - 0.5);
          vec2 fw = max(fwidth(q), vec2(1e-4));
          float d = length(max(f - 0.34, 0.0)) - 0.07;
          float gap = smoothstep(0.0, max(fw.x, fw.y) * 1.5, d);
          float fade = 1.0 - smoothstep(0.18, 0.45, max(fw.x, fw.y));
          diffuseColor.rgb *= 1.0 - 0.14 * gap * fade * vTile;
        }`,
      );
  };
  const key = mat.customProgramCacheKey.bind(mat);
  mat.customProgramCacheKey = () => key() + '-pave';
  return mat;
}

/**
 * 灰白相間的瓷磚地（綜合教學大樓與教育學院之間，2026/10 環景、使用者 2026-12-22）：一塊塊灰色方磚，四個角各切一刀，
 * 四塊磚的角碰在一起剛好是一顆白色小菱格，磚縫也是白的。拉遠到一格不到幾個像素時，漸漸變成平均的灰，不會閃。
 * deg＝磚的方向（跟大樓的牆平行）；s＝一塊磚的大小（場景單位）。
 */
export function withDiamondTiles(mat: THREE.MeshStandardMaterial, deg: number, s = 0.125) {
  const c = Math.cos((deg * Math.PI) / 180), n = Math.sin((deg * Math.PI) / 180);
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vDiaP;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvDiaP = vec2(position.x * ${c.toFixed(5)} + position.z * ${n.toFixed(5)}, position.z * ${c.toFixed(5)} - position.x * ${n.toFixed(5)}) / ${s.toFixed(4)};`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vDiaP;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          vec2 e = 0.5 - abs(fract(vDiaP) - 0.5);
          vec2 fw = max(fwidth(vDiaP), vec2(1e-4));
          float w = max(fw.x, fw.y);
          float joint = 1.0 - smoothstep(0.022, 0.022 + w, min(e.x, e.y));
          float dia = 1.0 - smoothstep(0.21, 0.21 + w * 1.4, e.x + e.y);
          float white = max(joint * 0.75, dia);
          white = mix(white, 0.2, smoothstep(0.35, 0.8, w));
          float shade = 0.95 + 0.1 * fract(sin(dot(floor(vDiaP), vec2(12.99, 78.23))) * 437.5);
          diffuseColor.rgb *= mix(vec3(0.235, 0.25, 0.27) * shade, vec3(0.9, 0.9, 0.87), white);
        }`);
  };
  mat.customProgramCacheKey = () => `dia-${deg}-${s}`;
  return mat;
}

/**
 * 草地的斑駁（2026-12-22 照 Google 地圖上使用者拍的大草原相片、衛星圖）：
 * 真的草地不是一片純綠，有大塊偏黃的乾草、小塊深淺不一。用兩層雜訊在著色器裡算，不用貼圖、不增加下載量；
 * 細的那一層拉遠時淡掉，不會閃。
 */
export function withGrassPatches(mat: THREE.MeshStandardMaterial) {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, renderer) => {
    prev.call(mat, shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vGrassP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGrassP = position.xz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec2 vGrassP;
float gHash(vec2 p) { p = fract(p * vec2(0.1031, 0.1137)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13); }
float gNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(gHash(i), gHash(i + vec2(1.0, 0.0)), f.x), mix(gHash(i + vec2(0.0, 1.0)), gHash(i + 1.0), f.x), f.y);
}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  float big = gNoise(vGrassP * 0.13 + 7.0) * 0.65 + gNoise(vGrassP * 0.41) * 0.35;
  float px = max(fwidth(vGrassP.x), fwidth(vGrassP.y));
  float fine = (gNoise(vGrassP * 3.1) - 0.5) * (1.0 - smoothstep(0.08, 0.25, px));
  float dry = smoothstep(0.46, 0.8, big + fine * 0.22) * vGrass;
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.42, 1.06, 0.9), dry * 0.6);
  diffuseColor.rgb *= 1.0 + (fine * 0.16 + (big - 0.5) * 0.14) * vGrass;
}`);
  };
  const key = mat.customProgramCacheKey.bind(mat);
  mat.customProgramCacheKey = () => key() + '-patch';
  return mat;
}

/**
 * 學生餐廳的下沉廣場：地形格子 6 公尺一格，坡面會從圓形擋土牆裡面穿出來，把白色地磚切成一格一格的鋸齒
 * → 擋土牆圍起來的圓裡面不畫草地（地磚、牆、樓梯自己是完整的；2026-12-23）
 */
function withCourtHole(mat: THREE.MeshStandardMaterial) {
  const prev = mat.onBeforeCompile, [x, z] = CAFE_COURT.c, r = CAFE_COURT.r + 0.12;
  mat.onBeforeCompile = (shader, renderer) => {
    prev.call(mat, shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vHoleP;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvHoleP = position.xz - vec2(${(x * M).toFixed(3)}, ${(z * M).toFixed(3)});`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vHoleP;')
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\nif (dot(vHoleP, vHoleP) < ${((r * M) ** 2).toFixed(4)}) discard;`);
  };
  const key = mat.customProgramCacheKey.bind(mat);
  mat.customProgramCacheKey = () => key() + '-hole';
  return mat;
}

/** 池塘、溪流：會動的水（water.ts） */
function pondMaterial() {
  const m = moving(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.22, metalness: 0.05, transparent: true, opacity: 0.94 }));
  m.defines = { ...m.defines, WATER_SHORE: '' };
  return m;
}

/** 浮空島本體：平滑地表＋圓角島緣＋草皮／紅土側帶＋平台底（一個 mesh）＋水面 */
export function Island() {
  const { land, water, landMat, waterMat } = useMemo(() => {
    const geo = buildIslandGeometry(getGrid());
    return {
      ...geo,
      // 草地的四季換色、石板縫都在著色器裡，換季不重建 mesh
      landMat: withCourtHole(withPaving(withGrassPatches(withGrassSeason(new THREE.MeshStandardMaterial({ vertexColors: true, ...CLAY }))))),
      waterMat: pondMaterial(),
    };
  }, []);

  useFrame(({ clock }) => stepWater(clock.elapsedTime));

  return (
    <group>
      <mesh geometry={land} material={landMat} castShadow receiveShadow />
      <mesh geometry={water} material={waterMat} receiveShadow />
    </group>
  );
}
