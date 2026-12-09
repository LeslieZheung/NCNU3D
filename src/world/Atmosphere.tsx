// 時間驅動、天空、光源、雲、懸浮動畫。
//
// 效能重點：太陽光放在「懸浮群組」裡，跟島嶼一起上下飄 → 光與物體的相對位置不變，
// 陰影貼圖不用每幀重畫（shadowMap.autoUpdate = false），只有時間在變的時候才更新。

import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SHADOW_MAP } from '../lib/config';
import { reducedMotion } from '../lib/motion';
import { mulberry32 } from '../lib/rng';
import { live, store, useStore } from '../state/store';
import { QUALITY_SHADOW } from './Performance';
import { createFog, stepAtmosphere } from './AtmosphereSystem';
import { passed } from './campusLights';
import { dampHour, skyAt } from './sky';
import { skyNow } from './skyNow';

const PLAY_SPEED = 1 / 30; // 2026-12-09 使用者：現實 30 秒＝遊戲 1 小時（一天 12 分鐘）
const smoothstep = (a: number, b: number, x: number) => {
  const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** 每幀：平滑追時間 → 算天色 → 曝光、霧、陰影更新 */
export function TimeDriver() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const playHour = useRef(store.get().hour);
  const pushAcc = useRef(0);
  const lastShadow = useRef(-1);
  const frames = useRef(0);
  const shadowAcc = useRef(0);

  useEffect(() => {
    gl.shadowMap.autoUpdate = false;
    gl.shadowMap.needsUpdate = true;
    scene.fog = createFog(); // 指數霧 FogExp2，濃度由天氣決定（AtmosphereSystem）
    return () => { scene.fog = null; };
  }, [gl, scene]);

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.1);
    const s = store.get();
    let target = s.hour;
    if (s.playing) {
      playHour.current = (playHour.current + dt * PLAY_SPEED) % 24;
      target = playHour.current;
      pushAcc.current += dt;
      if (pushAcc.current > 0.12) { pushAcc.current = 0; store.set({ hour: target }); }
    } else {
      playHour.current = s.hour;
    }
    const prevHour = live.hour;
    live.hour = dampHour(live.hour, target, 3.2, dt);
    // 每次時間往前經過中午 12:00：重新抽今天的晚霞（A 金黃暖陽／B 暮色藍紫）
    if (passed(prevHour, live.hour, 12)) store.set({ sunsetMood: Math.random() < 0.5 ? 'golden' : 'twilight' });
    live.moodMix = THREE.MathUtils.damp(live.moodMix, store.get().sunsetMood === 'twilight' ? 1 : 0, 2.5, dt);
    skyAt(live.hour, skyNow, live.moodMix);
    stepAtmosphere(dt, scene.fog as THREE.FogExp2 | null); // 天氣、季節疊加到天色＋霧
    gl.toneMappingExposure = skyNow.exposure;
    // 陰影：時間變了才重畫；自動播放時時間每幀都在變，最多每 0.25 秒重畫一次（每幀重算幾千棵樹的陰影會掉到 45 FPS 以下）
    shadowAcc.current += dt;
    const dh = Math.abs(live.hour - lastShadow.current);
    if (frames.current < 40 || (dh > 0.0008 && (shadowAcc.current > 0.25 || dh > 0.08))) {
      gl.shadowMap.needsUpdate = true;
      lastShadow.current = live.hour;
      shadowAcc.current = 0;
    }
    frames.current++;
  });
  return null;
}

/** 漸層天空球：天頂 → 中段 → 地平線；太陽光暈、月亮 */
export function SkyDome() {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          uTop: { value: new THREE.Color() }, uMid: { value: new THREE.Color() },
          uHorizon: { value: new THREE.Color() }, uBelow: { value: new THREE.Color() },
          uSun: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3() }, uMoonDir: { value: new THREE.Vector3() },
          uSunVis: { value: 1 }, uMoonVis: { value: 0 },
        },
        vertexShader: /* glsl */ `
          varying vec3 vDir;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vDir = wp.xyz - cameraPosition;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }`,
        fragmentShader: /* glsl */ `
          uniform vec3 uTop, uMid, uHorizon, uBelow, uSun, uSunDir, uMoonDir;
          uniform float uSunVis, uMoonVis;
          varying vec3 vDir;
          void main() {
            vec3 d = normalize(vDir);
            float h = d.y;
            vec3 col;
            if (h > 0.0) {
              col = mix(uHorizon, uMid, smoothstep(0.0, 0.22, h));
              col = mix(col, uTop, smoothstep(0.16, 0.78, h));
            } else {
              col = mix(uHorizon, uBelow, smoothstep(0.0, 0.28, -h));
            }
            float sd = max(dot(d, uSunDir), 0.0);
            col += uSun * (pow(sd, 1100.0) * 7.0 + pow(sd, 14.0) * 0.32 + pow(sd, 3.0) * 0.1 * (1.0 - smoothstep(0.0, 0.5, h))) * uSunVis;
            float md = max(dot(d, uMoonDir), 0.0);
            col += vec3(0.92, 0.94, 1.0) * (smoothstep(0.99935, 0.9996, md) * 1.3 + pow(md, 60.0) * 0.07) * uMoonVis;
            gl_FragColor = vec4(col, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      }),
    [],
  );
  useFrame(() => {
    const u = mat.uniforms;
    u.uTop.value.copy(skyNow.top);
    u.uMid.value.copy(skyNow.mid);
    u.uHorizon.value.copy(skyNow.horizon);
    u.uBelow.value.copy(skyNow.below);
    u.uSun.value.copy(skyNow.sun);
    u.uSunDir.value.copy(skyNow.sunDir);
    u.uMoonDir.value.copy(skyNow.moonDir);
    u.uSunVis.value = smoothstep(-0.1, 0.04, skyNow.sunDir.y);
    u.uMoonVis.value = skyNow.night;
  });
  return (
    <mesh material={mat} renderOrder={-10} frustumCulled={false}>
      <sphereGeometry args={[2400, 32, 16]} />
    </mesh>
  );
}

/** 星星：一個 Points，夜晚淡入 */
export function Stars() {
  const { geo, mat } = useMemo(() => {
    const rnd = mulberry32(7);
    const n = 1800;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const u = rnd(), v = 0.04 + rnd() * 0.96;
      const th = u * Math.PI * 2, y = v;
      const r = Math.sqrt(1 - y * y);
      pos.set([Math.cos(th) * r * 2000, y * 2000, Math.sin(th) * r * 2000], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ size: 1.7, sizeAttenuation: false, color: '#ffffff', transparent: true, opacity: 0, depthWrite: false, fog: false });
    return { geo, mat };
  }, []);
  useFrame(() => {
    mat.opacity = skyNow.stars;
    mat.visible = skyNow.stars > 0.01;
  });
  return <points geometry={geo} material={mat} renderOrder={-9} frustumCulled={false} />;
}

/** 太陽／月亮（同一盞平行光，太陽沉到地平線下才換成月光，切換時亮度是 0，不會跳） */
export function SunLight() {
  const ref = useRef<THREE.DirectionalLight>(null);
  const target = useMemo(() => new THREE.Object3D(), []);
  // 月光：清冷銀藍 #7A9CC6（2026-12-09）；月亮也是東升西落，維持夜裡柔和的立體陰影
  const moonColor = useMemo(() => new THREE.Color('#7A9CC6'), []);
  useEffect(() => {
    if (ref.current) ref.current.target = target;
  }, [target]);
  // 畫質等級換陰影貼圖大小（獨立審查：原本定義了 QUALITY_SHADOW 卻沒用到）
  const q = useStore((s) => s.quality);
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    const l = ref.current;
    if (!l) return;
    const size = QUALITY_SHADOW[q] ?? SHADOW_MAP;
    if (l.shadow.mapSize.x === size) return;
    l.shadow.mapSize.set(size, size);
    l.shadow.map?.dispose();
    l.shadow.map = null;
    gl.shadowMap.needsUpdate = true;
  }, [q, gl]);
  useFrame(() => {
    const l = ref.current;
    if (!l) return;
    const y = skyNow.sunDir.y;
    if (y > -0.03) {
      l.position.copy(skyNow.sunDir).multiplyScalar(260);
      l.color.copy(skyNow.sun);
      l.intensity = skyNow.sunI * smoothstep(-0.02, 0.14, y);
    } else {
      l.position.copy(skyNow.moonDir).multiplyScalar(260);
      l.color.copy(moonColor);
      l.intensity = 0.34 * smoothstep(-0.04, -0.2, y) * smoothstep(0.0, 0.18, skyNow.moonDir.y);
    }
  });
  return (
    <>
      <directionalLight
        ref={ref}
        castShadow
        shadow-mapSize={[SHADOW_MAP, SHADOW_MAP]}
        shadow-camera-left={-105}
        shadow-camera-right={105}
        shadow-camera-top={105}
        shadow-camera-bottom={-105}
        shadow-camera-near={60}
        shadow-camera-far={560}
        shadow-bias={-0.0004}
        shadow-normalBias={0.05}
        shadow-radius={4}
        shadow-intensity={0.62}
      />
      <primitive object={target} />
    </>
  );
}

export function SkyLight() {
  const ref = useRef<THREE.HemisphereLight>(null);
  useFrame(() => {
    const h = ref.current;
    if (!h) return;
    h.color.copy(skyNow.hemiSky);
    h.groundColor.copy(skyNow.hemiGround);
    h.intensity = skyNow.hemiI;
  });
  return <hemisphereLight ref={ref} />;
}

/** 浮空島的懸浮動畫：緩慢上下飄＋極輕微的傾斜 */
export function FloatingIsland({ children }: { children: ReactNode }) {
  const ref = useRef<THREE.Group>(null);
  const amp = useRef(reducedMotion() ? 0 : 1);
  useFrame(({ clock }, dt) => {
    const g = ref.current;
    if (!g) return;
    const t = clock.elapsedTime;
    // 系統設定「減少動態效果」：懸浮停下來（幅度慢慢收到 0，不會一下跳開）
    // 鏡頭拉近時也停下來（2026-12-08 使用者覺得放大後畫面有點卡：島一直上下飄，近看整個畫面跟著晃）
    const far = THREE.MathUtils.clamp((live.camDist - 12) / 40, 0, 1);
    amp.current = THREE.MathUtils.damp(amp.current, reducedMotion() ? 0 : far, 3, dt);
    const k = amp.current;
    g.position.y = Math.sin(t * 0.42) * 0.9 * k;
    g.rotation.z = Math.sin(t * 0.23) * 0.006 * k;
    g.rotation.x = Math.sin(t * 0.31 + 1) * 0.005 * k;
    live.floatY = g.position.y;
  });
  return <group ref={ref}>{children}</group>;
}

/** 遠處的雲：圓滾滾的棉花糖雲（3～5 顆平滑圓球、底部壓平），一個 InstancedMesh、環繞島嶼慢慢轉，顏色跟著天色。
 *  再加幾顆扁平的可愛星星剪影（參考圖背景那種），白天淡淡的、夜晚隱形。 */
export function Clouds() {
  const ref = useRef<THREE.InstancedMesh>(null);
  const group = useRef<THREE.Group>(null);
  const geo = useMemo(() => {
    const g = mergeVertices(new THREE.IcosahedronGeometry(1, 3).deleteAttribute('normal').deleteAttribute('uv'));
    // 底部壓平（棉花糖雲的平底）
    const p = g.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) if (p.getY(i) < -0.35) p.setY(i, -0.35 + (p.getY(i) + 0.35) * 0.25);
    g.computeVertexNormals();
    return g;
  }, []);
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, metalness: 0, emissive: '#ffffff', emissiveIntensity: 0.18 }), []);
  const puffs = useMemo(() => {
    const rnd = mulberry32(99);
    const out: Array<[number, number, number, number]> = [];
    for (let c = 0; c < 16; c++) {
      const ang = (c / 16) * Math.PI * 2 + rnd() * 0.3;
      const below = c % 3 === 0;
      const r = below ? 115 + rnd() * 40 : 135 + rnd() * 80;
      const cy = below ? -52 - rnd() * 22 : -14 + rnd() * 46;
      const cx = Math.cos(ang) * r, cz = Math.sin(ang) * r;
      const n = 3 + Math.floor(rnd() * 3);
      const big = 4 + rnd() * 3;
      for (let p = 0; p < n; p++) {
        const k = p === 0 ? 1 : 0.55 + rnd() * 0.35;
        const off = p === 0 ? 0 : (p % 2 ? 1 : -1) * (big * (0.8 + rnd() * 0.5));
        out.push([cx + off, cy + (p === 0 ? 0.6 : 0) + rnd() * 0.6, cz + (rnd() - 0.5) * big * 0.6, big * k]);
      }
    }
    return out;
  }, []);
  useEffect(() => {
    const m = new THREE.Matrix4();
    puffs.forEach(([x, y, z, s], i) => ref.current?.setMatrixAt(i, m.makeScale(s, s * 0.82, s * 0.9).setPosition(x, y, z)));
    if (ref.current) { ref.current.instanceMatrix.needsUpdate = true; ref.current.computeBoundingSphere(); }
  }, [puffs]);

  // 扁平星星剪影
  const stars = useMemo(() => {
    const shape = new THREE.Shape();
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
      const r = i % 2 ? 0.52 : 1;
      pts.push(new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r));
    }
    // 圓角：每個角用二次曲線帶過
    shape.moveTo((pts[9].x + pts[0].x) / 2, (pts[9].y + pts[0].y) / 2);
    for (let i = 0; i < 10; i++) {
      const p = pts[i], q = pts[(i + 1) % 10];
      shape.quadraticCurveTo(p.x, p.y, (p.x + q.x) / 2, (p.y + q.y) / 2);
    }
    const sg = new THREE.ShapeGeometry(shape, 6);
    const smat = new THREE.MeshBasicMaterial({ color: '#E3F2FB', transparent: true, opacity: 0.55, depthWrite: false, fog: false, side: THREE.DoubleSide });
    const rnd = mulberry32(5);
    const items: Array<{ p: [number, number, number]; s: number; r: number }> = [];
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + rnd() * 0.4;
      const R = 520 + rnd() * 160;
      items.push({ p: [Math.cos(a) * R, -40 + rnd() * 150, Math.sin(a) * R], s: 16 + rnd() * 12, r: rnd() * 1.2 });
    }
    return { sg, smat, items };
  }, []);
  const starRefs = useRef<Array<THREE.Mesh | null>>([]);

  useFrame(({ camera }, dt) => {
    mat.color.copy(skyNow.cloud);
    mat.emissive.copy(skyNow.cloud);
    if (group.current) group.current.rotation.y += dt * 0.004;
    const day = 1 - skyNow.stars;
    stars.smat.opacity = 0.5 * day;
    stars.smat.visible = day > 0.05;
    for (const m of starRefs.current) {
      if (!m) continue;
      m.lookAt(camera.position);
    }
  });
  return (
    <group ref={group}>
      <instancedMesh ref={ref} args={[geo, mat, puffs.length]} />
      {stars.items.map((it, i) => (
        <mesh key={i} ref={(o) => { starRefs.current[i] = o; }} geometry={stars.sg} material={stars.smat} position={it.p} scale={it.s} rotation={[0, 0, it.r]} renderOrder={-8} />
      ))}
    </group>
  );
}
