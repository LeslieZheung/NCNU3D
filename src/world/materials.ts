import * as THREE from 'three';
import { CELL, LAYER } from '../lib/config';

/**
 * 積木材質：標準 PBR 材質＋兩個小改造（onBeforeCompile）
 *  1. 每一塊積木亮度微微不同（用物件座標算格子編號 → 雜湊）
 *  2. 積木接縫細線（螢幕空間寬度，鏡頭拉遠時自動淡出，不會出現摩爾紋）
 * 幾何可以大塊合併（省頂點），看起來仍是一格一格的積木。
 */
export function makeBlockMaterial(opts: THREE.MeshStandardMaterialParameters, cell = CELL, layer = LAYER, seam = 0.16) {
  const mat = new THREE.MeshStandardMaterial(opts);
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uCell = { value: new THREE.Vector3(cell, layer, cell) };
    shader.uniforms.uSeam = { value: seam };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vBlockPos;\nvarying vec3 vBlockN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBlockPos = position;\nvBlockN = normal;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vBlockPos;
        varying vec3 vBlockN;
        uniform vec3 uCell;
        uniform float uSeam;
        float blockHash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {
          vec3 g = vBlockPos / uCell;
          vec3 an = abs(vBlockN);
          // 往積木裡面推一點再取格子編號，面剛好落在格線上時才不會閃
          vec3 inner = floor(g - vBlockN * 0.01);
          diffuseColor.rgb *= 0.93 + 0.12 * blockHash(inner);
          // 這一面的兩個切線軸
          vec2 uv = an.y > 0.5 ? g.xz : (an.x > 0.5 ? g.zy : g.xy);
          vec2 gd = abs(fract(uv - 0.5) - 0.5);
          vec2 fw = max(fwidth(uv), vec2(1e-4));
          vec2 l = 1.0 - smoothstep(vec2(0.0), fw * 1.25, gd);
          float line = max(l.x, l.y);
          float fade = 1.0 - smoothstep(0.12, 0.4, max(fw.x, fw.y));
          diffuseColor.rgb *= 1.0 - uSeam * line * fade;
        }`,
      );
  };
  // 不同參數的積木材質要各自編譯
  mat.customProgramCacheKey = () => `block-${cell}-${layer}-${seam}`;
  return mat;
}

/** 放射狀光暈貼圖（路燈、螢火蟲共用） */
let GLOW: THREE.Texture | null = null;
export function glowTexture(): THREE.Texture {
  if (GLOW) return GLOW;
  const s = 64;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,255,255,0.55)');
  g.addColorStop(0.6, 'rgba(255,255,255,0.12)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  GLOW = new THREE.CanvasTexture(c);
  GLOW.colorSpace = THREE.SRGBColorSpace;
  return GLOW;
}
