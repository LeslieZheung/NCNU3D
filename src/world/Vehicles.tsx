// 路上的車：環校接駁公車（白底暨大藍條紋，晚上開大燈；圖資大樓前停站；看到穿山甲過馬路會停下來讓牠過）
// ＋從桃米路騎上機車專用道的機車（上山、下山都有，彎道會壓車，晚上有小車燈）。
// 黏土玩具風：圓角車身、圓滾滾輪子；比真實尺寸放大約 1.5 倍，鳥瞰時才看得出來。
// 點一下公車會「叭」一下（車身彈跳）。

import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { CLAY, M } from '../lib/config';
import { live } from '../state/store';
import { BALL, CAPSULE, matOf, Q, RING } from './fauna/common';
import { glowTexture } from './materials';
import { skyNow } from './skyNow';
import { busRoute, motoRoutes, nearestOnRoute, pangolinCrossing, type Route } from './vehicleRoutes';

const FONT = '"Noto Sans TC", "Microsoft JhengHei", "PingFang TC", "Heiti TC", sans-serif';

/** 車頭燈的光束：開口圓錐，頂點在燈上、往前打開，越遠越淡（頂點 alpha 1 → 開口 0） */
function beamGeometry(radius: number, length: number) {
  const g = new THREE.ConeGeometry(radius, length, 18, 1, true);
  const pos = g.attributes.position;
  const col = new Float32Array(pos.count * 4);
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i); // 頂點在 +length/2、開口在 -length/2
    const a = THREE.MathUtils.clamp((y + length / 2) / length, 0, 1);
    col.set([1, 1, 1, a * a], i * 4);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 4));
  // 頂點朝 -z（燈的位置），開口朝 +z（車頭前方）；頂點移到原點
  g.rotateX(-Math.PI / 2);
  g.translate(0, 0, length / 2);
  return g;
}

function beamMaterial() {
  return new THREE.MeshBasicMaterial({
    color: '#FFE3A3', vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending,
    depthWrite: false, side: THREE.DoubleSide, fog: true,
  });
}

function signTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#1A1C22';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#FFB13B';
  ctx.font = `700 40px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('校園接駁', 128, 34);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** 沿路線算車子姿態：位置、朝向、上下坡的俯仰 */
const tmpP = new THREE.Vector3(), tmpT = new THREE.Vector3();
function placeOn(obj: THREE.Object3D, r: Route, s: number, lift = 0) {
  const L = r.length;
  const ss = r.closed ? ((s % L) + L) % L : THREE.MathUtils.clamp(s, 0, L);
  const u = ss / L;
  r.curve.getPointAt(u, tmpP);
  r.curve.getTangentAt(u, tmpT);
  const du = Math.min(0.4 / L, 0.01);
  const ua = r.closed ? (u - du + 1) % 1 : Math.max(0, u - du), ub = r.closed ? (u + du) % 1 : Math.min(1, u + du);
  const slope = (r.heightAt(ub) - r.heightAt(ua)) / Math.max(1e-4, (r.closed ? 2 * du : ub - ua) * L);
  obj.position.set(tmpP.x, r.heightAt(u) + lift, tmpP.z);
  obj.rotation.set(-Math.atan(slope), Math.atan2(tmpT.x, tmpT.z), obj.rotation.z, 'YXZ');
  return Math.atan2(tmpT.x, tmpT.z);
}

// ======================= 接駁公車 =======================
// 營業時間 07:00～21:00（2026-12-09 使用者：校內公車營業時間為早七到晚九）：收班後開到圖書館站停著、熄燈，07:00 再發車
const BUS_OPEN = 7, BUS_CLOSE = 21;
export const busInService = (h: number) => h >= BUS_OPEN && h < BUS_CLOSE;
const HONK_NOW = -999;
const BUS = { w: 0.34, l: 1.4, h: 0.42, cruise: 1.1, accel: 0.7, brake: 2.2 };

export function ShuttleBus() {
  const route = useMemo(busRoute, []);
  const cross = useMemo(pangolinCrossing, []);
  // 圖書館站：大學路上、圖資大樓門口
  const libStop = useMemo(() => nearestOnRoute(route, -282 * M, -92 * M).s, [route]);
  const grp = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const st = useRef({ s: libStop + 12, v: BUS.cruise, dwell: 0, served: false, honk: -10 });
  const geos = useMemo(() => {
    const { w, l, h } = BUS;
    return {
      body: new RoundedBoxGeometry(w, h, l, 4, 0.09),
      glass: new RoundedBoxGeometry(w + 0.014, 0.15, l - 0.22, 3, 0.04),
      windshield: new RoundedBoxGeometry(w - 0.05, 0.17, 0.04, 2, 0.015),
      stripe: new RoundedBoxGeometry(w + 0.018, 0.05, l - 0.05, 2, 0.02),
      roof: new RoundedBoxGeometry(w * 0.6, 0.06, l * 0.32, 2, 0.025),
      wheel: new THREE.CylinderGeometry(0.085, 0.085, 0.07, 18).rotateZ(Math.PI / 2),
      hub: new THREE.CylinderGeometry(0.04, 0.04, 0.075, 12).rotateZ(Math.PI / 2),
      lamp: new THREE.SphereGeometry(0.032, 12, 8),
      beam: beamGeometry(0.42, 1.9),
      plane: new THREE.PlaneGeometry(1, 1),
      pool: new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    };
  }, []);
  const mats = useMemo(() => {
    const m = (color: string, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, ...CLAY, ...extra });
    return {
      white: m('#F8F5EF'),
      blue: m('#2E62B0'),
      glass: m('#2D3A4A', { roughness: 0.35, emissive: new THREE.Color('#FFD999'), emissiveIntensity: 0 }),
      grey: m('#C9CDD3'),
      tyre: m('#2B2B31'),
      hub: m('#DADBDF'),
      head: new THREE.MeshStandardMaterial({ color: '#FFF6DC', emissive: new THREE.Color('#FFE2A0'), emissiveIntensity: 0.2 }),
      tail: new THREE.MeshStandardMaterial({ color: '#E0473A', emissive: new THREE.Color('#FF3B2E'), emissiveIntensity: 0.1 }),
      sign: new THREE.MeshStandardMaterial({ map: signTexture(), emissive: new THREE.Color('#ffffff'), emissiveMap: null, roughness: 0.6 }),
      beam: beamMaterial(),
      pool: new THREE.MeshBasicMaterial({ map: glowTexture(), color: '#FFE0A0', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }),
    };
  }, []);
  mats.sign.emissiveMap = mats.sign.map;

  useFrame(({ clock }, dtRaw) => {
    const g = grp.current;
    if (!g) return;
    const dt = Math.min(dtRaw, 0.1), t = clock.elapsedTime, s = st.current, L = route.length;
    if (s.honk === HONK_NOW) s.honk = t;
    if (import.meta.env.DEV) (window as unknown as { __bus?: unknown }).__bus = { g, st: s };
    const front = s.s + BUS.l / 2;
    // 穿山甲：離過馬路的地方還有多遠（給穿山甲判斷要不要過）
    const toCross = (((cross.s - front) % L) + L) % L;
    live.busAhead = toCross;
    let target = BUS.cruise;
    const open = busInService(live.hour);
    // 圖書館站：停 3 秒；收班後開到圖書館站停著，等 07:00
    const toStop = (((libStop - front) % L) + L) % L;
    if (toStop > 3) s.served = false;
    if (!open) s.served = false; // 收班：一律開到站、停著不走
    if (!s.served) {
      target = Math.min(target, Math.sqrt(Math.max(0, 2 * 0.9 * (toStop - 0.02))));
      if (toStop < 0.05 && s.v < 0.08) {
        s.dwell += dt;
        target = 0;
        if (s.dwell > 3 && open) { s.served = true; s.dwell = 0; }
      }
    }
    // 穿山甲在過馬路：停在斑馬線前 1 個單位
    if (live.pangolinCrossing && toCross < 8) target = Math.min(target, Math.max(0, Math.sqrt(Math.max(0, 2 * 1.6 * (toCross - 1.0)))));
    const a = target > s.v ? BUS.accel : BUS.brake;
    s.v += THREE.MathUtils.clamp(target - s.v, -a * dt, a * dt);
    s.s = (s.s + s.v * dt) % L;
    placeOn(g, route, s.s);
    // 車身：行駛時微微上下晃，叭一下時彈跳
    const b = bodyRef.current;
    if (b) {
      const hk = t - s.honk;
      const jig = hk < 0.8 ? Math.sin(hk * 22) * Math.exp(-hk * 5) : 0;
      b.position.y = Math.sin(t * 9) * 0.006 * Math.min(1, s.v) + Math.max(0, jig) * 0.05;
      b.scale.set(1 - jig * 0.06, 1 + jig * 0.12, 1 - jig * 0.04);
    }
    // 收班停在站上：大燈、車內燈、光束都關（站牌留一點微光）
    const parked = !open && s.v < 0.05;
    const n = skyNow.night * (parked ? 0 : 1);
    mats.head.emissiveIntensity = 0.25 + 3 * n;
    mats.tail.emissiveIntensity = 0.15 + 1.6 * n + (s.v < 0.3 ? 0.9 : 0); // 煞車燈
    mats.glass.emissiveIntensity = 0.55 * n;
    mats.sign.emissiveIntensity = 0.2 + 0.9 * n + (parked ? 0.25 * skyNow.night : 0);
    mats.beam.opacity = 0.32 * n;
    mats.pool.opacity = 0.55 * n;
  });

  // 點一下公車：記下「要叭」，下一幀用場景時鐘當起點
  const honk = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    st.current.honk = HONK_NOW;
  };
  const { w, l, h } = BUS;
  const y0 = 0.07; // 車底離地
  return (
    <group ref={grp}>
      <group
        ref={bodyRef}
        onClick={honk}
        onPointerOver={() => { document.body.style.cursor = 'pointer'; }}
        onPointerOut={() => { document.body.style.cursor = ''; }}
      >
        <mesh geometry={geos.body} material={mats.white} position={[0, y0 + h / 2, 0]} castShadow />
        <mesh geometry={geos.glass} material={mats.glass} position={[0, y0 + h * 0.66, -0.04]} />
        <mesh geometry={geos.windshield} material={mats.glass} position={[0, y0 + h * 0.62, l / 2 - 0.005]} />
        <mesh geometry={geos.stripe} material={mats.blue} position={[0, y0 + h * 0.3, 0]} />
        <mesh geometry={geos.roof} material={mats.grey} position={[0, y0 + h + 0.02, -0.1]} />
        <mesh geometry={geos.plane} material={mats.sign} position={[0, y0 + h * 0.88, l / 2 + 0.012]} scale={[0.3, 0.075, 1]} />
        {[-1, 1].map((sx) => (
          <group key={sx}>
            <mesh geometry={geos.lamp} material={mats.head} position={[sx * (w / 2 - 0.07), y0 + 0.11, l / 2 - 0.01]} />
            <mesh geometry={geos.lamp} material={mats.tail} position={[sx * (w / 2 - 0.06), y0 + 0.12, -l / 2 + 0.01]} scale={[1, 0.8, 0.6]} />
            <mesh geometry={geos.beam} material={mats.beam} position={[sx * (w / 2 - 0.07), y0 + 0.11, l / 2]} rotation={[0.16, 0, 0]} renderOrder={3} />
          </group>
        ))}
      </group>
      {[-1, 1].map((sx) =>
        [-1, 1].map((sz) => (
          <group key={`${sx}${sz}`} position={[sx * (w / 2 - 0.03), 0.085, sz * (l / 2 - 0.3)]}>
            <mesh geometry={geos.wheel} material={mats.tyre} />
            <mesh geometry={geos.hub} material={mats.hub} />
          </group>
        )),
      )}
      {/* 地上的一灘車燈光 */}
      <mesh geometry={geos.pool} material={mats.pool} position={[0, 0.03, l / 2 + 0.9]} scale={[1.1, 1, 1.7]} renderOrder={3} />
    </group>
  );
}

// ======================= 機車 =======================
const RIDERS = [
  { body: '#E8604C', shirt: '#F3EDE2', helmet: '#FFD23F', up: true, v: 1.45, s0: 0.05 },
  { body: '#4FA3D9', shirt: '#2F3A56', helmet: '#FFFFFF', up: true, v: 1.3, s0: 0.42 },
  { body: '#8BCB6A', shirt: '#E07A5F', helmet: '#3D5A80', up: false, v: 1.5, s0: 0.2 },
  { body: '#F2C14E', shirt: '#6D597A', helmet: '#E8604C', up: false, v: 1.35, s0: 0.7 },
];

function Scooter({ cfg, routes }: { cfg: (typeof RIDERS)[number]; routes: { up: Route; down: Route } }) {
  const r = cfg.up ? routes.up : routes.down;
  const grp = useRef<THREE.Group>(null);
  const lean = useRef<THREE.Group>(null);
  const st = useRef({ s: cfg.s0 * r.length, pause: 0, yaw: 0 as number | null, roll: 0 });
  const idx = RIDERS.indexOf(cfg);
  const lampMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#FFF6DC', emissive: new THREE.Color('#FFE2A0'), emissiveIntensity: 0.2 }), []);
  const beam = useMemo(() => ({ geo: beamGeometry(0.16, 0.8), mat: beamMaterial() }), []);
  useFrame((_, dtRaw) => {
    const g = grp.current;
    if (!g) return;
    const dt = Math.min(dtRaw, 0.1), s = st.current, L = r.length;
    if (s.pause > 0) {
      s.pause -= dt;
      g.visible = false;
      if (s.pause <= 0) { s.s = 0; s.yaw = null; }
      return;
    }
    s.s += cfg.v * dt;
    if (s.s >= L) { s.pause = 2 + Math.random() * 5; return; }
    g.visible = true;
    const yaw = placeOn(g, r, s.s, 0.005);
    if (import.meta.env.DEV) ((window as unknown as { __motos?: unknown[] }).__motos ??= [])[idx] = { g, st: s };
    // 彎道壓車：方向變化率 × 速度
    if (s.yaw !== null) {
      let dy = yaw - s.yaw;
      dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      s.roll = THREE.MathUtils.damp(s.roll, THREE.MathUtils.clamp((-dy / Math.max(dt, 1e-3)) * 0.35, -0.4, 0.4), 6, dt);
    }
    s.yaw = yaw;
    if (lean.current) lean.current.rotation.z = s.roll;
    // 頭尾幾個單位淡入淡出（從島外騎進來、騎到停車場消失）
    const f = THREE.MathUtils.smoothstep(Math.min(s.s, L - s.s), 0, 2.5);
    g.scale.setScalar(Math.max(1e-4, f));
    const n = skyNow.night;
    lampMat.emissiveIntensity = 0.25 + 3 * n;
    beam.mat.opacity = 0.3 * n;
  });
  return (
    <group ref={grp}>
      <group ref={lean} scale={1.5}>
        {/* 車身：前擋、後殼、坐墊 */}
        <Q p={[0, 0.13, 0.09]} s={[0.055, 0.1, 0.045]} c={cfg.body} />
        <Q p={[0, 0.11, -0.06]} s={[0.065, 0.065, 0.11]} c={cfg.body} />
        <Q p={[0, 0.06, 0.02]} s={[0.05, 0.025, 0.12]} c="#3A3A40" />
        <Q p={[0, 0.17, -0.06]} s={[0.05, 0.022, 0.085]} c="#2E2E33" />
        {/* 輪子 */}
        {[0.12, -0.12].map((z) => (
          <group key={z} position={[0, 0.05, z]} rotation={[0, Math.PI / 2, 0]}>
            <mesh geometry={RING} material={matOf('#26262B')} scale={[0.042, 0.042, 0.09]} />
            <mesh geometry={BALL} material={matOf('#C8CAD0')} scale={[0.025, 0.025, 0.02]} />
          </group>
        ))}
        {/* 龍頭、車燈 */}
        <Q geo={CAPSULE} p={[0, 0.24, 0.09]} s={[0.018, 0.07, 0.018]} r={[0, 0, Math.PI / 2]} c="#3A3A40" />
        <mesh geometry={BALL} material={lampMat} position={[0, 0.2, 0.135]} scale={0.022} />
        <mesh geometry={beam.geo} material={beam.mat} position={[0, 0.2, 0.14]} rotation={[0.2, 0, 0]} renderOrder={3} />
        {/* 騎士：身體坐在座墊上、雙手握龍頭、腳踩踏板；安全帽＋面罩 */}
        <Q geo={CAPSULE} p={[0, 0.27, -0.045]} s={[0.088, 0.075, 0.07]} r={[0.18, 0, 0]} c={cfg.shirt} />
        {[-1, 1].map((sx) => (
          <group key={sx}>
            {/* 手：肩膀 → 龍頭 */}
            <Q geo={CAPSULE} p={[sx * 0.058, 0.285, 0.045]} s={[0.036, 0.064, 0.036]} r={[2.24, 0, 0]} c={cfg.shirt} />
            <Q p={[sx * 0.06, 0.245, 0.098]} s={0.017} c="#F2C9A5" />
            {/* 大腿往前、小腿往下踩踏板 */}
            <Q geo={CAPSULE} p={[sx * 0.045, 0.215, 0.025]} s={[0.044, 0.046, 0.044]} r={[1.79, 0, 0]} c="#3C4A6B" />
            <Q geo={CAPSULE} p={[sx * 0.05, 0.14, 0.072]} s={[0.04, 0.05, 0.04]} r={[0.1, 0, 0]} c="#3C4A6B" />
            <Q p={[sx * 0.05, 0.085, 0.085]} s={[0.022, 0.016, 0.03]} c="#2A2A2E" />
          </group>
        ))}
        <Q p={[0, 0.41, -0.025]} s={0.058} c={cfg.helmet} />
        <Q p={[0, 0.405, 0.02]} s={[0.045, 0.028, 0.03]} c="#1E2430" />
      </group>
    </group>
  );
}

export function Vehicles() {
  const routes = useMemo(motoRoutes, []);
  return (
    <group>
      <ShuttleBus />
      {RIDERS.map((c, i) => (
        <Scooter key={i} cfg={c} routes={routes} />
      ))}
    </group>
  );
}
