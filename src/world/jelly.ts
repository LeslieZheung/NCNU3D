// 點擊建築的「Q 彈果凍跳動」：建築全部合併成幾個大 mesh，沒辦法單獨縮放某一棟，
// 所以在頂點著色器裡做：每個頂點（或實例）帶建築編號 aBld，編號等於 uJId 的那一棟
// 以底部中心為基準，Y 軸壓扁、XZ 撐開（再彈回來由 JS 每幀算 uJAmp）。

import * as THREE from 'three';

export const jellyUniforms = {
  uJId: { value: -1 },
  uJAmp: { value: 0 },
  /** 底部中心 xyz（島嶼群組座標） */
  uJBase: { value: new THREE.Vector3() },
};

/** 讓材質支援 Q 彈；instanced＝實例的 aBld 是 InstancedBufferAttribute（寫法一樣） */
export function withJelly<T extends THREE.Material>(mat: T, key: string): T {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, renderer) => {
    prev.call(mat, shader, renderer);
    Object.assign(shader.uniforms, jellyUniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aBld;\nuniform float uJId;\nuniform float uJAmp;\nuniform vec3 uJBase;')
      .replace(
        '#include <project_vertex>',
        `vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
  mvPosition = instanceMatrix * mvPosition;
#endif
if ( abs( aBld - uJId ) < 0.5 ) {
  mvPosition.y = uJBase.y + ( mvPosition.y - uJBase.y ) * ( 1.0 - uJAmp );
  mvPosition.xz = uJBase.xz + ( mvPosition.xz - uJBase.xz ) * ( 1.0 + uJAmp * 0.55 );
}
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`,
      );
  };
  const k = mat.customProgramCacheKey.bind(mat);
  mat.customProgramCacheKey = () => k() + '-jelly-' + key;
  return mat;
}

/** 開始跳一下（第 id 棟，底部中心 base） */
export const jellyState = { id: -1, t0: 0, base: new THREE.Vector3() };
export function startJelly(id: number, base: THREE.Vector3, now: number) {
  jellyState.id = id;
  jellyState.t0 = now;
  jellyState.base.copy(base);
}
/** 每幀：先壓扁再彈起，0.9 秒內衰減完 */
export function stepJelly(now: number) {
  const t = now - jellyState.t0;
  if (jellyState.id < 0 || t > 0.9) {
    jellyUniforms.uJId.value = -1;
    jellyUniforms.uJAmp.value = 0;
    return;
  }
  jellyUniforms.uJId.value = jellyState.id;
  jellyUniforms.uJBase.value.copy(jellyState.base);
  jellyUniforms.uJAmp.value = 0.22 * Math.exp(-t * 5.5) * Math.cos(t * 19 - 0.3);
}
