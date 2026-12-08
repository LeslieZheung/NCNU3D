import { useMemo } from 'react';
import * as THREE from 'three';
import { CLAY } from '../lib/config';
import { getGrid } from './grid';
import { buildIslandGeometry } from './islandGeometry';
import { withGrassSeason } from './season';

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

/** 浮空島本體：平滑地表＋圓角島緣＋草皮／紅土側帶＋平台底（一個 mesh）＋水面 */
export function Island() {
  const { land, water, landMat, waterMat } = useMemo(() => {
    const geo = buildIslandGeometry(getGrid());
    return {
      ...geo,
      // 草地的四季換色、石板縫都在著色器裡，換季不重建 mesh
      landMat: withPaving(withGrassSeason(new THREE.MeshStandardMaterial({ vertexColors: true, ...CLAY }))),
      waterMat: new THREE.MeshStandardMaterial({ vertexColors: true, ...CLAY, roughness: 0.7, transparent: true, opacity: 0.92 }),
    };
  }, []);

  return (
    <group>
      <mesh geometry={land} material={landMat} castShadow receiveShadow />
      <mesh geometry={water} material={waterMat} receiveShadow />
    </group>
  );
}
