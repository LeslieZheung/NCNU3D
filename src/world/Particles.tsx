// 兩組輕量粒子（各一個 Points、一個 draw call）。位置在 GPU 裡用時間算，CPU 每幀只改一個 uniform。
//  - 飄落櫻花：粉色花瓣，左右擺盪、旋轉、落到底再從上面出現
//  - 螢火蟲：夜晚草地上的微弱黃綠光點，忽明忽滅

import { useFrame } from '@react-three/fiber';
import { useMemo } from 'react';
import * as THREE from 'three';
import { CELL_M, M } from '../lib/config';
import { mulberry32 } from '../lib/rng';
import { live, store } from '../state/store';
import { C, getGrid } from './grid';
import { PETAL_COLORS, SEASONS, seasonNow } from './season';
import { skyNow } from './skyNow';
import { weatherNow } from './weatherNow';

export function Petals() {
  const { geo, mat } = useMemo(() => {
    const rnd = mulberry32(318);
    const n = 1400;
    const pos = new Float32Array(n * 3);
    const seed = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (rnd() - 0.5) * 150;
      pos[i * 3 + 1] = rnd() * 60;
      pos[i * 3 + 2] = (rnd() - 0.5) * 150;
      seed.set([rnd(), rnd(), rnd(), rnd()], i * 4);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 20, 0), 130);
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 }, uOpacity: { value: 0 }, uTint: { value: new THREE.Color(1, 1, 1) },
        uColA: { value: PETAL_COLORS.spring[0].clone() }, uColB: { value: PETAL_COLORS.spring[1].clone() },
        uScale: { value: 1 }, uBottom: { value: -6 }, uHeight: { value: 60 },
      },
      vertexShader: /* glsl */ `
        uniform float uTime, uScale, uBottom, uHeight;
        attribute vec4 aSeed;
        varying float vRot;
        varying float vFade;
        void main() {
          vec3 p = position;
          float t = uTime;
          p.y = uBottom + mod(p.y - t * (1.1 + aSeed.y * 1.4), uHeight);
          p.x += sin(t * 0.7 + aSeed.x * 6.2831) * (1.0 + 2.2 * aSeed.z) + t * 0.35;
          p.x = mod(p.x + 75.0, 150.0) - 75.0;
          p.z += cos(t * 0.55 + aSeed.x * 4.0) * (0.8 + 1.6 * aSeed.z);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = uScale * (0.55 + aSeed.w * 0.6) * (190.0 / -mv.z);
          vRot = t * (0.6 + aSeed.w * 2.2) + aSeed.x * 6.2831;
          float yy = p.y - uBottom;
          vFade = smoothstep(0.0, 6.0, yy) * smoothstep(0.0, 6.0, uHeight - yy);
        }`,
      fragmentShader: /* glsl */ `
        uniform float uOpacity;
        uniform vec3 uTint, uColA, uColB;
        varying float vRot;
        varying float vFade;
        void main() {
          vec2 uv = gl_PointCoord - 0.5;
          float c = cos(vRot), s = sin(vRot);
          uv = mat2(c, -s, s, c) * uv;
          uv.x *= 1.75;
          // 花瓣：橢圓，尾端有個小缺口
          float d = length(uv + vec2(0.0, 0.06 * sign(uv.y)));
          float a = 1.0 - smoothstep(0.34, 0.46, d);
          a *= smoothstep(0.0, 0.08, abs(uv.x) + max(0.0, -uv.y - 0.3));
          if (a < 0.03) discard;
          vec3 col = mix(uColA, uColB, clamp(d * 2.0, 0.0, 1.0));
          gl_FragColor = vec4(col * uTint, a * vFade * uOpacity);
          #include <colorspace_fragment>
        }`,
    });
    return { geo, mat };
  }, []);

  useFrame(({ clock, gl }, dt) => {
    const on = store.get().petals;
    const u = mat.uniforms;
    u.uTime.value = clock.elapsedTime;
    // 四季：春天粉紅花瓣 → 夏天少量綠葉 → 秋冬金橘落葉（顏色、數量都用季節權重 lerp）
    const w = seasonNow.w;
    let amount = 0;
    u.uColA.value.setRGB(0, 0, 0);
    u.uColB.value.setRGB(0, 0, 0);
    SEASONS.forEach((se, i) => {
      const [a, b, n] = PETAL_COLORS[se];
      u.uColA.value.r += a.r * w[i]; u.uColA.value.g += a.g * w[i]; u.uColA.value.b += a.b * w[i];
      u.uColB.value.r += b.r * w[i]; u.uColB.value.g += b.g * w[i]; u.uColB.value.b += b.b * w[i];
      amount += n * w[i];
    });
    // 下雨時花瓣大多被打落，只剩一點
    const want = on ? 0.95 * amount * (1 - 0.7 * weatherNow.rain) : 0;
    u.uOpacity.value = THREE.MathUtils.damp(u.uOpacity.value, want, 3, dt);
    u.uScale.value = gl.getPixelRatio();
    // 夜裡花瓣跟著變暗一點（不會在黑夜裡發光）
    u.uTint.value.setScalar(1 - 0.55 * skyNow.night);
    mat.visible = u.uOpacity.value > 0.01;
  });

  return <points geometry={geo} material={mat} renderOrder={3} />;
}

/** 螢火蟲：夜晚出現在草地、林緣（放在懸浮群組裡，跟著島一起飄） */
export function Fireflies() {
  const { geo, mat } = useMemo(() => {
    const g = getGrid();
    const rnd = mulberry32(5150);
    const cand: number[] = [];
    for (let id = 0; id < g.cover.length; id++) {
      const cv = g.cover[id];
      if (!g.inside[id]) continue;
      // 草地、公園、林緣（森林旁邊一格內）
      const edgeForest = cv === C.Forest && [id - 1, id + 1, id - g.nx, id + g.nx].some((n) => g.cover[n] !== C.Forest);
      if (cv === C.Lawn || cv === C.Park || edgeForest) cand.push(id);
    }
    const n = Math.min(260, cand.length);
    const pos = new Float32Array(n * 3);
    const seed = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      const id = cand[Math.floor(rnd() * cand.length)];
      const ii = id % g.nx, kk = (id / g.nx) | 0;
      pos[i * 3] = (g.x0 + (ii + rnd()) * CELL_M) * M;
      pos[i * 3 + 1] = g.h[id] + 0.15 + rnd() * 0.9;
      pos[i * 3 + 2] = (g.z0 + (kk + rnd()) * CELL_M) * M;
      seed[i * 2] = rnd();
      seed[i * 2 + 1] = rnd();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 2));
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 }, uScale: { value: 1 } },
      vertexShader: /* glsl */ `
        uniform float uTime, uScale;
        attribute vec2 aSeed;
        varying float vBlink;
        void main() {
          vec3 p = position;
          float t = uTime * (0.4 + aSeed.y * 0.5) + aSeed.x * 40.0;
          p += vec3(sin(t) * 0.35, sin(t * 1.7) * 0.18, cos(t * 0.8) * 0.35);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          vBlink = pow(max(0.0, sin(uTime * (1.3 + aSeed.y * 2.0) + aSeed.x * 31.0)), 3.0);
          gl_PointSize = uScale * (6.0 + 10.0 * vBlink) * (60.0 / -mv.z) + 1.5;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uOpacity;
        varying float vBlink;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          float a = smoothstep(0.5, 0.0, d);
          a = a * a;
          gl_FragColor = vec4(vec3(0.82, 1.0, 0.42) * (0.35 + 1.2 * vBlink), a * uOpacity * (0.25 + 0.75 * vBlink));
          #include <colorspace_fragment>
        }`,
    });
    return { geo, mat };
  }, []);

  useFrame(({ clock, gl }, dt) => {
    const h = live.hour;
    // 只有夜晚；下雨不飛、秋冬較少
    const want = (h >= 19 || h < 5.5 ? 1 : 0) * (1 - weatherNow.rain) * (1 - 0.6 * seasonNow.w[2]);
    const u = mat.uniforms;
    u.uTime.value = clock.elapsedTime;
    u.uOpacity.value = THREE.MathUtils.damp(u.uOpacity.value, want, 2, dt);
    u.uScale.value = gl.getPixelRatio();
    mat.visible = u.uOpacity.value > 0.01;
  });
  return <points geometry={geo} material={mat} renderOrder={4} />;
}
