// AtmosphereSystem：天氣（晴空／山嵐雲海／午後陣雨）＋季節＋夜空（銀河、流星）。
//
// 用 .tsx（不是 .jsx）：整個專案是 TypeScript，元件檔一律 .tsx，型別檢查才會涵蓋到。
//
// 運作方式（全部在 useFrame 裡，不觸發 React 重繪）：
//  1. TimeDriver 每幀先算天色（skyAt），接著叫 stepAtmosphere：
//     天氣權重、季節權重往目標慢慢推（damp，約 2～3 秒，禁止瞬間切換）→ 改天色（陰天色調、光線 −40%）→ 指數霧 FogExp2。
//  2. 下面四個元件只負責畫：MilkyWay（銀河）、Meteors（流星）、SeaOfClouds（雲海）、Rain（雨絲）。
//     權重是 0 的時候 visible = false，不佔效能。
//
// 色溫節點（★ 06:00／12:00／17:30／00:00）在 sky.ts；這裡只疊加天氣。

import { useFrame, useThree } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { M } from '../lib/config';
import { centroid, signedArea } from '../lib/geo';
import { mulberry32 } from '../lib/rng';
import { live, store } from '../state/store';
import { getGrid, groundY, ISLAND_GROW_M, OUTLINE } from './grid';
import { stepSeason } from './season';
import { skyNow } from './skyNow';
import { stepWeather, weatherNow } from './weatherNow';

const smoothstep = (a: number, b: number, x: number) => {
  const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

// ───────────────────────── 天氣疊加到天色 ─────────────────────────

/** 指數霧的濃度（FogExp2：1 − e^-(密度×距離)²）。晴空幾乎看不到、雲海朦朧、陣雨最濃 */
const FOG_DENSITY = { clear: 0.00085, sea: 0.00125, rain: 0.0024 };
/** 午後陣雨：天空與霧換成石板灰藍（霧色 #64748B） */
const RAIN = { top: new THREE.Color('#3E4A5C'), mid: new THREE.Color('#566376'), horizon: new THREE.Color('#7C8899'), fog: new THREE.Color('#64748B'), cloud: new THREE.Color('#9AA4B2') };
/** 山嵐雲海：霧變得乳白（清晨的山嵐） */
const SEA_FOG = new THREE.Color('#E3ECF3');
const tint = new THREE.Color();

export function createFog() {
  return new THREE.FogExp2('#A8D8EA', FOG_DENSITY.clear);
}

/** 銀河出現的時段：21:00 淡入 → 04:00 淡出（前後各半小時漸變） */
function milkyWindow(h: number) {
  return h >= 12 ? smoothstep(20.5, 21.5, h) : 1 - smoothstep(3.5, 4.5, h);
}

/** 全黑星空模式的程度（0＝路燈夜景、1＝全黑；切換時慢慢變） */
let darkMode = -1; // -1＝還沒初始化：第一格直接套用目前的模式，不從路燈夜景慢慢變暗

/** TimeDriver 在 skyAt 之後每幀呼叫：推天氣、季節，疊加到 skyNow，更新霧 */
export function stepAtmosphere(dt: number, fog: THREE.FogExp2 | null) {
  const s = store.get();
  stepWeather(s.weather, dt);
  stepSeason(s.season, dt);
  const w = weatherNow;
  const sky = skyNow;
  // 陰天色調要跟著日夜明暗（夜裡下雨是深灰，不是亮灰）
  const day = 1 - 0.85 * sky.night;
  if (w.rain > 0.001) {
    const k = w.rain;
    sky.top.lerp(tint.copy(RAIN.top).multiplyScalar(day), k * 0.85);
    sky.mid.lerp(tint.copy(RAIN.mid).multiplyScalar(day), k * 0.85);
    sky.horizon.lerp(tint.copy(RAIN.horizon).multiplyScalar(day), k * 0.85);
    sky.fog.lerp(tint.copy(RAIN.fog).multiplyScalar(day), k);
    sky.cloud.lerp(tint.copy(RAIN.cloud).multiplyScalar(day), k);
    sky.sun.lerp(tint.setRGB(0.75, 0.78, 0.84), k * 0.6);
    // 光線強度 −40%
    sky.sunI *= 1 - 0.4 * k;
    sky.hemiI *= 1 - 0.4 * k;
    sky.stars *= 1 - k;
  }
  if (w.sea > 0.001) {
    const k = w.sea;
    sky.fog.lerp(tint.copy(SEA_FOG).multiplyScalar(day), k * 0.65);
    sky.horizon.lerp(tint.copy(SEA_FOG).multiplyScalar(day), k * 0.35);
    sky.sunI *= 1 - 0.12 * k;
    sky.stars *= 1 - 0.5 * k;
  }
  // 2026-12-08 使用者：夜晚有兩種模式——路燈夜景、全黑（有星星、銀河）。
  // 全黑：窗戶、路燈全關，環境光再暗一些，星星更亮，銀河整晚都看得到（只在夜裡生效，白天不受影響）
  const darkTarget = s.nightMode === 'dark' ? 1 : 0;
  darkMode = darkMode < 0 ? darkTarget : THREE.MathUtils.damp(darkMode, darkTarget, 3, dt);
  const dk = darkMode * sky.night;
  sky.lightsOn = 1 - dk;
  if (dk > 0.001) {
    sky.window *= 1 - dk;
    sky.lamp *= 1 - dk;
    sky.hemiI *= 1 - 0.45 * dk;
    sky.sunI *= 1 - 0.5 * dk;
    sky.stars = Math.min(1, sky.stars * (1 + 0.5 * dk));
  }
  w.milky = Math.max(milkyWindow(live.hour), dk) * w.clear;
  if (fog) {
    fog.color.copy(sky.fog);
    fog.density = FOG_DENSITY.clear * w.clear + FOG_DENSITY.sea * w.sea + FOG_DENSITY.rain * w.rain;
  }
}

// ───────────────────────── 銀河 ─────────────────────────

/** 銀河：約 1500 顆小星（集中在一條傾斜的帶子上，中心較密）＋ 320 團淡淡的光暈連成一條光帶 */
export function MilkyWay() {
  const ref = useRef<THREE.Points>(null);
  const { geo, mat } = useMemo(() => {
    const rnd = mulberry32(2024);
    const gauss = () => { let u = 0; for (let i = 0; i < 4; i++) u += rnd(); return (u - 2) / 0.58; };
    const STARS = 1500, GLOW = 320, N = STARS + GLOW;
    const pos = new Float32Array(N * 3), col = new Float32Array(N * 3), size = new Float32Array(N), alpha = new Float32Array(N);
    // 銀河帶所在的大圓：中心（人馬座方向）放在預設鳥瞰鏡頭看出去的天空（西北方、仰角約 15°），
    // 帶子從左下往右上斜斜跨過畫面
    const u = new THREE.Vector3(-0.67, 0.16, -0.74).normalize();
    const right = new THREE.Vector3(0.74, 0, -0.67).normalize();
    const v = right.multiplyScalar(0.62).add(new THREE.Vector3(0, 0.78, 0));
    v.addScaledVector(u, -v.dot(u)).normalize();
    const n = new THREE.Vector3().crossVectors(u, v).normalize();
    const d = new THREE.Vector3();
    const white = new THREE.Color('#ffffff'), blue = new THREE.Color('#C9D8FF'), warm = new THREE.Color('#FFE2C4'), glow = new THREE.Color('#A6B6F2');
    const CORE = 0; // th = 0 就是 u（銀河中心）
    for (let i = 0; i < N; i++) {
      const isGlow = i >= STARS;
      for (let tries = 0; tries < 12; tries++) {
        const th = rnd() < 0.55 ? CORE + gauss() * 0.9 : rnd() * Math.PI * 2;
        const coreK = Math.exp(-((th - CORE) ** 2) / 1.2);
        const lat = gauss() * (isGlow ? 0.04 + 0.035 * coreK : 0.06 + 0.06 * coreK);
        d.copy(u).multiplyScalar(Math.cos(th) * Math.cos(lat)).addScaledVector(v, Math.sin(th) * Math.cos(lat)).addScaledVector(n, Math.sin(lat));
        if (d.y > 0.03) break; // 只放地平線以上
      }
      if (d.y <= 0.03) d.y = 0.03 + rnd() * 0.2;
      d.normalize().multiplyScalar(1900);
      pos.set([d.x, d.y, d.z], i * 3);
      const c = isGlow ? glow : rnd() < 0.5 ? white : rnd() < 0.6 ? blue : warm;
      col.set([c.r, c.g, c.b], i * 3);
      size[i] = isGlow ? 26 + rnd() * 34 : 1.2 + rnd() * rnd() * 2.4;
      alpha[i] = isGlow ? 0.05 + 0.05 * rnd() : 0.5 + rnd() * 0.5;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    g.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1));
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, vertexColors: true,
      uniforms: { uOpacity: { value: 0 }, uPx: { value: 1 }, uTime: { value: 0 } },
      vertexShader: /* glsl */ `
        attribute float aSize; attribute float aAlpha;
        uniform float uPx; uniform float uTime;
        varying vec3 vCol; varying float vA; varying float vGlow;
        void main() {
          vCol = color;
          vGlow = step(10.0, aSize);
          // 小星星輕輕閃爍
          float tw = 0.75 + 0.25 * sin(uTime * (1.3 + fract(position.x * 0.013) * 2.0) + position.z * 0.07);
          vA = aAlpha * mix(tw, 1.0, vGlow);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize * uPx;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uOpacity;
        varying vec3 vCol; varying float vA; varying float vGlow;
        void main() {
          float r = length(gl_PointCoord - 0.5) * 2.0;
          float a = mix(smoothstep(1.0, 0.2, r), exp(-r * r * 3.0) * (1.0 - r), vGlow);
          if (a <= 0.003) discard;
          gl_FragColor = vec4(vCol, a * vA * uOpacity);
        }`,
    });
    return { geo: g, mat: m };
  }, []);
  const gl = useThree((s) => s.gl);
  useFrame(({ clock }) => {
    const k = weatherNow.milky;
    mat.visible = k > 0.01;
    if (!mat.visible) return;
    mat.uniforms.uOpacity.value = k;
    mat.uniforms.uPx.value = gl.getPixelRatio();
    mat.uniforms.uTime.value = clock.elapsedTime;
    if (ref.current) ref.current.rotation.y = clock.elapsedTime * 0.0025; // 星空極緩慢轉動
  });
  return <points ref={ref} geometry={geo} material={mat} renderOrder={-9} frustumCulled={false} />;
}

// ───────────────────────── 流星 ─────────────────────────

const METEOR_POOL = 2;
const METEOR_R = 1700;

/** 流星：每 6～12 秒一顆（只在看得到銀河時）；一條面向鏡頭的細長光帶，頭亮尾淡 */
export function Meteors() {
  const { geo, mat, state } = useMemo(() => {
    const g = new THREE.BufferGeometry();
    // 每顆流星 4 個頂點（頭兩個、尾兩個），uv.x：0 尾 → 1 頭
    const pos = new Float32Array(METEOR_POOL * 4 * 3);
    const uv = new Float32Array(METEOR_POOL * 4 * 2);
    const fade = new Float32Array(METEOR_POOL * 4);
    const idx: number[] = [];
    for (let i = 0; i < METEOR_POOL; i++) {
      uv.set([0, 0, 0, 1, 1, 0, 1, 1], i * 8);
      const b = i * 4;
      idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('aFade', new THREE.BufferAttribute(fade, 1).setUsage(THREE.DynamicDrawUsage));
    g.setIndex(idx);
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        attribute float aFade; varying vec2 vUv; varying float vF;
        void main() { vUv = uv; vF = aFade; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        varying vec2 vUv; varying float vF;
        void main() {
          float across = 1.0 - abs(vUv.y - 0.5) * 2.0;
          float a = pow(vUv.x, 2.2) * smoothstep(0.0, 0.6, across) * vF;
          gl_FragColor = vec4(mix(vec3(0.75, 0.85, 1.0), vec3(1.0), vUv.x), a);
        }`,
    });
    const st = Array.from({ length: METEOR_POOL }, () => ({
      on: false, t0: 0, dur: 1, start: new THREE.Vector3(), dir: new THREE.Vector3(), speed: 0, len: 0,
    }));
    return { geo: g, mat: m, state: { list: st, next: 4 } };
  }, []);
  const tmp = useMemo(() => ({ head: new THREE.Vector3(), tail: new THREE.Vector3(), side: new THREE.Vector3(), view: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0), down: new THREE.Vector3(), tan: new THREE.Vector3() }), []);
  const rnd = useMemo(() => mulberry32(77), []);

  useFrame(({ clock, camera }) => {
    const now = clock.elapsedTime;
    const k = weatherNow.milky;
    // 生成：每 6～12 秒一顆
    if (now >= state.next) {
      state.next = now + 6 + rnd() * 6;
      const m = state.list.find((x) => !x.on);
      if (m && k > 0.25) {
        const az = rnd() * Math.PI * 2, el = THREE.MathUtils.degToRad(38 + rnd() * 36);
        m.start.set(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el));
        // 往地平線方向劃過：切線＝往下的方向和水平方向混合
        tmp.down.copy(tmp.up).addScaledVector(m.start, -m.start.dot(tmp.up)).normalize().negate();
        tmp.tan.crossVectors(m.start, tmp.up).normalize();
        const a = 0.35 + rnd() * 0.55;
        m.dir.copy(tmp.tan).multiplyScalar(Math.cos(a) * (rnd() < 0.5 ? 1 : -1)).addScaledVector(tmp.down, Math.sin(a)).normalize();
        m.start.multiplyScalar(METEOR_R);
        m.on = true; m.t0 = now; m.dur = 0.7 + rnd() * 0.45; m.speed = 420 + rnd() * 160; m.len = 120 + rnd() * 80;
      }
    }
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    const fade = geo.getAttribute('aFade') as THREE.BufferAttribute;
    let any = false;
    state.list.forEach((m, i) => {
      const t = now - m.t0;
      if (m.on && t > m.dur) m.on = false;
      if (!m.on) { for (let j = 0; j < 4; j++) fade.setX(i * 4 + j, 0); return; }
      any = true;
      const env = Math.sin(Math.PI * Math.min(1, t / m.dur)) * Math.max(k, 0.3);
      tmp.head.copy(m.start).addScaledVector(m.dir, m.speed * t);
      tmp.tail.copy(tmp.head).addScaledVector(m.dir, -m.len * (0.4 + 0.6 * Math.min(1, t / (m.dur * 0.5))));
      tmp.view.copy(tmp.head).sub(camera.position);
      tmp.side.crossVectors(m.dir, tmp.view).normalize().multiplyScalar(2.2);
      const b = i * 4;
      pos.setXYZ(b, tmp.tail.x - tmp.side.x * 0.3, tmp.tail.y - tmp.side.y * 0.3, tmp.tail.z - tmp.side.z * 0.3);
      pos.setXYZ(b + 1, tmp.tail.x + tmp.side.x * 0.3, tmp.tail.y + tmp.side.y * 0.3, tmp.tail.z + tmp.side.z * 0.3);
      pos.setXYZ(b + 2, tmp.head.x - tmp.side.x, tmp.head.y - tmp.side.y, tmp.head.z - tmp.side.z);
      pos.setXYZ(b + 3, tmp.head.x + tmp.side.x, tmp.head.y + tmp.side.y, tmp.head.z + tmp.side.z);
      for (let j = 0; j < 4; j++) fade.setX(b + j, env);
    });
    mat.visible = any;
    if (any) { pos.needsUpdate = true; fade.needsUpdate = true; }
  });
  return <mesh geometry={geo} material={mat} renderOrder={-8} frustumCulled={false} />;
}

// ───────────────────────── 雲海 ─────────────────────────

/** 島嶼的大小與平均高度（雲海、雨的範圍用） */
function islandStats() {
  const g = getGrid();
  const [cx, cz] = centroid(OUTLINE);
  let yAvg = 0, n = 0;
  for (const [x, z] of OUTLINE) {
    const y = groundY(g, x, z, 'hr');
    if (y !== null) { yAvg += y; n++; }
  }
  return { cx: cx * M, cz: cz * M, r: (Math.sqrt(Math.abs(signedArea(OUTLINE)) / Math.PI) + ISLAND_GROW_M) * M, y: n ? yAvg / n : 0 };
}

const SEA_COUNT = 32;

/** 山嵐雲海：32 團扁扁的圓雲（一個 InstancedMesh）圍著島嶼，高度在島緣下方，像島浮在雲海上。
 *  出現／消失：雲從下方升起並長大（不透明，避免半透明大物件互相排序閃爍），約 2～3 秒。 */
export function SeaOfClouds() {
  const ref = useRef<THREE.InstancedMesh>(null);
  const geo = useMemo(() => {
    // 合併重複頂點再算法線＝圓滑的黏土雲（不是一面一面的多邊形）
    const g = mergeVertices(new THREE.IcosahedronGeometry(1, 3).deleteAttribute('normal').deleteAttribute('uv'));
    const p = g.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) if (p.getY(i) < -0.2) p.setY(i, -0.2 + (p.getY(i) + 0.2) * 0.3);
    g.computeVertexNormals();
    return g;
  }, []);
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, metalness: 0, emissive: '#ffffff', emissiveIntensity: 0.28 }), []);
  const puffs = useMemo(() => {
    const st = islandStats();
    const rnd = mulberry32(31);
    return Array.from({ length: SEA_COUNT }, (_, i) => {
      const ang = (i / SEA_COUNT) * Math.PI * 2 + rnd() * 0.25;
      const inner = i % 3 !== 0;
      const r = st.r * (inner ? 0.95 + rnd() * 0.55 : 1.6 + rnd() * 0.9);
      const s = st.r * (inner ? 0.28 + rnd() * 0.14 : 0.36 + rnd() * 0.2);
      return { ang, r, x0: st.cx, z0: st.cz, y: st.y - 15 - rnd() * 7 - (inner ? 0 : 4), s, sy: 0.32 + rnd() * 0.12, spin: (rnd() - 0.5) * 0.01, bob: rnd() * 6 };
    });
  }, []);
  const m4 = useMemo(() => new THREE.Matrix4(), []);
  const q = useMemo(() => new THREE.Quaternion(), []);
  const sc = useMemo(() => new THREE.Vector3(), []);
  const p = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ clock }) => {
    const mesh = ref.current;
    if (!mesh) return;
    const k = weatherNow.sea;
    mesh.visible = k > 0.01;
    if (!mesh.visible) return;
    const t = clock.elapsedTime;
    const grow = smoothstep(0, 1, k);
    puffs.forEach((c, i) => {
      const a = c.ang + t * c.spin;
      p.set(c.x0 + Math.cos(a) * c.r, c.y - 8 * (1 - grow) + Math.sin(t * 0.3 + c.bob) * 0.6, c.z0 + Math.sin(a) * c.r);
      const s = c.s * (0.35 + 0.65 * grow);
      sc.set(s, s * c.sy, s * 0.85);
      mesh.setMatrixAt(i, m4.compose(p, q, sc));
    });
    mesh.instanceMatrix.needsUpdate = true;
    // 雲色：白天乳白，黃昏染粉、夜裡變深藍灰（跟天色的雲一起）
    mat.color.copy(skyNow.cloud).lerp(tint.setRGB(1, 1, 1), 0.35 * (1 - skyNow.night));
    mat.emissive.copy(mat.color);
  });
  return <instancedMesh ref={ref} args={[geo, mat, SEA_COUNT]} frustumCulled={false} />;
}

// ───────────────────────── 雨 ─────────────────────────

const RAIN_COUNT = 800;

/** 午後陣雨：800 條雨絲（一個 Points，著色器裡畫成細長斜線、依時間往下掉，CPU 不用每幀改頂點）。
 *  下雨的範圍跟著鏡頭看的地方走，大小隨鏡頭距離縮放（近看是細雨、遠看是一大片雨幕）。 */
export function Rain() {
  const { geo, mat } = useMemo(() => {
    const rnd = mulberry32(13);
    const seed = new Float32Array(RAIN_COUNT * 3), speed = new Float32Array(RAIN_COUNT);
    for (let i = 0; i < RAIN_COUNT; i++) { seed.set([rnd(), rnd(), rnd()], i * 3); speed[i] = 0.8 + rnd() * 0.4; }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(seed, 3));
    g.setAttribute('aSpeed', new THREE.BufferAttribute(speed, 1));
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: false,
      uniforms: {
        uTime: { value: 0 }, uCenter: { value: new THREE.Vector3() }, uBox: { value: 100 }, uOpacity: { value: 0 },
        uScale: { value: 800 }, uColor: { value: new THREE.Color('#D3E1F2') },
      },
      vertexShader: /* glsl */ `
        attribute float aSpeed;
        uniform float uTime, uBox, uScale; uniform vec3 uCenter;
        void main() {
          float H = uBox * 0.8;
          vec3 p = vec3((position.x - 0.5) * uBox, 0.0, (position.z - 0.5) * uBox);
          p.y = mod(position.y * H - uTime * aSpeed * uBox * 0.9, H) - H * 0.35;
          p.x += p.y * 0.12; // 微微斜風
          vec4 mv = modelViewMatrix * vec4(uCenter + p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp(uBox * 0.04 * uScale / max(-mv.z, 1.0), 2.0, 64.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float uOpacity; uniform vec3 uColor;
        void main() {
          vec2 c = gl_PointCoord - 0.5;
          float x = abs(c.x + c.y * 0.12);
          float a = (1.0 - smoothstep(0.02, 0.06, x)) * smoothstep(0.5, -0.1, -c.y) * 0.55;
          if (a <= 0.004) discard;
          gl_FragColor = vec4(uColor, a * uOpacity);
        }`,
    });
    return { geo: g, mat: m };
  }, []);
  const size = useThree((s) => s.size);
  useFrame(({ clock, camera }) => {
    const k = weatherNow.rain;
    mat.visible = k > 0.01;
    if (!mat.visible) return;
    const u = mat.uniforms;
    u.uTime.value = clock.elapsedTime;
    u.uOpacity.value = k;
    const box = THREE.MathUtils.clamp(live.camDist * 0.95, 26, 260);
    u.uBox.value = box;
    u.uCenter.value.copy(live.camTarget);
    u.uCenter.value.y += box * 0.12;
    const fov = (camera as THREE.PerspectiveCamera).fov ?? 38;
    u.uScale.value = (size.height * Math.min(window.devicePixelRatio, 2)) / (2 * Math.tan(THREE.MathUtils.degToRad(fov) / 2));
    u.uColor.value.setRGB(0.83, 0.88, 0.95).multiplyScalar(1 - 0.6 * skyNow.night);
  });
  return <points geometry={geo} material={mat} frustumCulled={false} renderOrder={5} />;
}

/** 一次放進場景：銀河、流星在天球上；雲海在島嶼外面（島穿梭在雲裡上下飄）；雨跟著鏡頭 */
export function AtmosphereSystem() {
  return (
    <>
      <MilkyWay />
      <Meteors />
      <SeaOfClouds />
      <Rain />
    </>
  );
}
