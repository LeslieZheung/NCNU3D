// 會動的水面（2026-12-23 使用者：水潭、池子的水要會動）：全部在著色器裡算，沒有貼圖要下載，也不增加三角形。
//  - 兩層方向不同的細波＋一層慢慢起伏的大波，改水面的法向量，陽光、月光的亮點就會跟著晃
//  - 平看的時候映出天空的顏色（清晨、黃昏、夜晚跟著變）
//  - 岸邊一圈淺淺的水線，前後輕輕拍打；偶爾有魚浮上來的漣漪，下雨時整片都是雨滴的圈圈
//  - 溪流（有高低差的地方）波紋往低處流；中央深、岸邊淺（水深放在頂點屬性 aGrass）
import * as THREE from 'three';
import { skyNow } from './skyNow';
import { weatherNow } from './weatherNow';

const U = {
  uTime: { value: 0 },
  uSky: { value: new THREE.Color('#bfe3f5') },
  uRain: { value: 0 },
};
/** 每一格更新時間、天色、雨勢（Island.tsx 呼叫一次就好，所有水面共用） */
export function stepWater(t: number) {
  U.uTime.value = t % 3600;
  U.uSky.value.copy(skyNow.horizon).lerp(skyNow.mid, 0.45);
  U.uRain.value = weatherNow.rain;
}

const COMMON = `
varying vec3 vWat;
varying float vShore;
varying vec2 vFlow;
uniform float uTime, uRain;
uniform vec3 uSky;
float wh(vec2 p) { p = fract(p * vec2(0.1031, 0.1137)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13); }
vec3 wn(vec2 p) { // 值雜訊＋斜率
  vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f), d = 6.0 * f * (1.0 - f);
  float a = wh(i), b = wh(i + vec2(1.0, 0.0)), c = wh(i + vec2(0.0, 1.0)), e = wh(i + 1.0);
  return vec3(a + (b - a) * u.x + (c - a) * u.y + (a - b - c + e) * u.x * u.y, d * (vec2(b - a, c - a) + (a - b - c + e) * u.yx));
}
// 一圈圈擴散的漣漪：每格一個，時間錯開；keep＝多少格真的有
vec3 rings(vec2 p, float period, float keep) {
  vec3 o = vec3(0.0);
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
    vec2 c = floor(p) + vec2(float(x), float(y));
    float h = wh(c + 3.7), k = uTime / period + h * 7.0, n = floor(k), t = fract(k);
    if (wh(c + n * 1.31) > keep) continue;
    vec2 q = p - c - vec2(wh(c + n + 9.1), wh(c + n + 21.3));
    float r = length(q), R = t * 0.95, w = (r - R) * 26.0, a = exp(-w * w * 0.35) * (1.0 - t) * smoothstep(0.0, 0.08, t);
    o += vec3(cos(w) * a, q / max(r, 0.001) * sin(w) * a);
  }
  return o;
}`;

/** freq＝波紋多密（場景單位；池塘 1，水池、噴水的小水面大一點） */
export function moving(mat: THREE.MeshStandardMaterial, freq = 1) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWat;\nvarying float vShore;\nvarying vec2 vFlow;\n#ifdef WATER_SHORE\nattribute float aGrass;\n#endif')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vWat = position;
        vFlow = clamp(normal.xz * 7.0, -0.9, 0.9); // 有坡度的是溪流：波紋往低處推
        #ifdef WATER_SHORE
          vShore = aGrass;
        #else
          vShore = 1.0;
        #endif`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>' + COMMON)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec2 wp = vWat.xz * ${freq.toFixed(2)};
        float px = max(length(fwidth(vWat.xz)), 1e-5) * ${freq.toFixed(2)};
        // 流動分兩個相位輪流淡入淡出，流再久也不會把花紋扯爛
        float p0 = fract(uTime * 0.22), p1 = fract(p0 + 0.5), pw = abs(p0 * 2.0 - 1.0);
        vec3 w0 = wn(wp * 0.9 + uTime * vec2(0.10, 0.06));
        vec2 q1 = wp * 3.4 + uTime * vec2(-0.30, 0.38) + w0.x;
        vec3 w1 = mix(wn(q1 - vFlow * p0 * 5.0), wn(q1 - vFlow * p1 * 5.0 + 17.0), pw);
        vec3 w2 = wn(wp * 8.5 + uTime * vec2(0.85, -0.5) + w1.x * 0.6);
        float f1 = 1.0 - smoothstep(0.10, 0.30, px), f2 = 1.0 - smoothstep(0.04, 0.13, px); // 拉遠時細波淡掉，不閃爍
        vec3 rp = rings(wp * 1.1, 5.0, 0.13) * (1.0 - smoothstep(0.02, 0.09, px));
        if (uRain > 0.01) rp += rings(wp * 5.0, 0.9, 0.85) * uRain * (1.0 - smoothstep(0.006, 0.03, px));
        vec2 slope = w0.yz * 0.10 + w1.yz * 0.16 * f1 + w2.yz * 0.11 * f2 + rp.yz * 0.55;
        normal = normalize(normal - (viewMatrix * vec4(slope.x, 0.0, slope.y, 0.0)).xyz);`)
      .replace('#include <opaque_fragment>', `
        // 映天空：越平看越亮；波峰亮一點、波谷深一點
        float fres = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 3.0);
        float crest = (w0.x - 0.5) * 0.30 + (w1.x - 0.5) * 0.34 * f1 + (w2.x - 0.5) * 0.24 * f2 + rp.x * 0.3;
        outgoingLight *= (1.0 + crest) * mix(vec3(1.0), vec3(0.50, 0.74, 0.74), smoothstep(0.15, 1.0, vShore)); // 中央深一點
        outgoingLight = mix(outgoingLight, uSky, 0.10 + 0.55 * fres);
        // 波光：幾個最高的波尖閃一下
        outgoingLight += uSky * smoothstep(0.66, 0.86, w1.x * 0.55 + w2.x * 0.45) * 0.5 * f2;
        // 岸邊的水線，輕輕前後拍打
        float lap = vShore + (w1.x - 0.5) * 0.12 + sin(uTime * 0.9 + w0.x * 9.0) * 0.03;
        float line = smoothstep(0.20, 0.09, lap);
        outgoingLight = mix(outgoingLight, uSky * 1.05, line * 0.5);
        #include <opaque_fragment>`);
  };
  const key = `water-${freq}`;
  mat.customProgramCacheKey = () => key + (mat.defines?.WATER_SHORE !== undefined ? '-s' : '');
  return mat;
}
