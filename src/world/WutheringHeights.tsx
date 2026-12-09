// 咆嘯山莊（原暨大狗舍）的 10 隻狗狗與下午遛狗（WutheringHeightsSystem，2026-12-09 使用者）。
// 房子、步道、柵欄在 HiddenSpots.tsx；位置常數在 spotsHidden.ts 的 WH、DOG_WALK、DOG_WALK_DEST。
//
//  - 平時：8 隻在 30×30 開放式活動空間、2 隻在前棟與步道周邊，自己走來走去、互相追逐、搖尾巴、趴下休息。
//  - 下午遛狗（DOG_WALK，15:00～17:30）：3 位同學各帶 2 隻狗，從柵欄門出發，走步道、鐵網門、石階，
//    沿道路走到土地公廟、學生餐廳、圖書館機車道（vehicleRoutes.ts 的 walkRoute，沿道路圖最短路徑），
//    到了停一下再原路走回來。遛狗的位置照「現在幾點」算（拖時間滑桿也對得上），其他狗照真實時間自己動。
//  - 效能：10 隻狗＝4 個 InstancedMesh（身體、花斑、眼鼻、尾巴）；3 位同學是小積木人；牽繩是一組 LineSegments。不用任何光源。

import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CLAY, M } from '../lib/config';
import type { P2 } from '../lib/geo';
import { mulberry32 } from '../lib/rng';
import { live } from '../state/store';
import { getGrid, groundY } from './grid';
import { DOG_WALK, DOG_WALK_DEST, WH } from './spotsHidden';
import { walkRoute, type Route } from './vehicleRoutes';

const K = M * 1.6; // Q 版公尺（跟 HiddenSpots 一樣）
const N_DOGS = 10;

/** 毛色：[底色, 花斑色]（米黃、棕褐、黑白花…） */
const COATS: Array<[string, string]> = [
  ['#E8D2A6', '#C9A97A'], ['#9A6A43', '#6E4A2E'], ['#F4F1EA', '#2E2A28'], ['#3A3330', '#F2EEE6'], ['#D9B27C', '#B4874F'],
  ['#8C5A3A', '#F2EEE6'], ['#F4F1EA', '#8A5A3C'], ['#C98F55', '#8E5F35'], ['#E8D2A6', '#2E2A28'], ['#5A4638', '#3A2C24'],
];

/** 圓球拼成的零件：每一顆 [x, y, z, sx, sy, sz]（Q 版公尺，狗頭朝 +z） */
function balls(list: number[][]) {
  const base = new THREE.SphereGeometry(1, 12, 9);
  const parts = list.map(([x, y, z, sx, sy, sz]) => base.clone().scale(sx, sy, sz).translate(x, y, z));
  const g = mergeGeometries(parts, false)!;
  parts.forEach((p) => p.dispose());
  base.dispose();
  return g;
}

type Mode = 'idle' | 'walk' | 'lie' | 'chase';
interface DogState {
  x: number; z: number; yaw: number; tx: number; tz: number;
  mode: Mode; t: number; zone: 0 | 1; chase: number;
  step: number; size: number; lie: number; wag: number;
}

/** 平時活動範圍（地圖公尺）：0＝柵欄裡（後棟前面）、1＝前棟與步道周邊 */
const ZONES = [
  { x0: WH.yard.x0 + 2, x1: WH.back.x - WH.back.hx - 2.5, z0: WH.yard.z0 + 2, z1: WH.yard.z1 - 2 },
  { x0: WH.ax - 3, x1: WH.front.x - WH.front.hx - 1.2, z0: WH.pathN + 3, z1: WH.gateZ - 3 },
];

export function WutheringHeights() {
  const g = useMemo(() => getGrid(), []);
  const gy = (x: number, z: number) => groundY(g, x, z) ?? 0;

  const geos = useMemo(() => ({
    // Q 版：大頭、短腿
    body: balls([
      [0, 0.48, 0, 0.34, 0.3, 0.5], [0, 0.84, 0.46, 0.31, 0.29, 0.3], [0, 0.75, 0.74, 0.14, 0.11, 0.13],
      [0.19, 1.06, 0.42, 0.08, 0.15, 0.06], [-0.19, 1.06, 0.42, 0.08, 0.15, 0.06],
      [0.17, 0.16, 0.28, 0.1, 0.16, 0.1], [-0.17, 0.16, 0.28, 0.1, 0.16, 0.1], [0.17, 0.16, -0.28, 0.1, 0.16, 0.1], [-0.17, 0.16, -0.28, 0.1, 0.16, 0.1],
    ]),
    // 花斑：背上一塊、一邊眼睛一圈、耳朵尖
    patch: balls([[0.07, 0.72, -0.06, 0.24, 0.12, 0.3], [0.13, 0.9, 0.66, 0.12, 0.12, 0.07], [0.19, 1.13, 0.42, 0.07, 0.08, 0.055], [-0.19, 1.13, 0.42, 0.07, 0.08, 0.055]]),
    face: balls([[0.1, 0.9, 0.74, 0.04, 0.045, 0.03], [-0.1, 0.9, 0.74, 0.04, 0.045, 0.03], [0, 0.79, 0.87, 0.055, 0.045, 0.04]]),
    // 尾巴：根部在原點、往後上方伸
    tail: balls([[0, 0.12, -0.12, 0.06, 0.06, 0.17]]),
  }), []);
  const mats = useMemo(() => ({
    body: new THREE.MeshStandardMaterial({ color: '#ffffff', ...CLAY }),
    face: new THREE.MeshStandardMaterial({ color: '#241E1B', roughness: 0.5 }),
  }), []);
  const bodyRef = useRef<THREE.InstancedMesh>(null);
  const patchRef = useRef<THREE.InstancedMesh>(null);
  const faceRef = useRef<THREE.InstancedMesh>(null);
  const tailRef = useRef<THREE.InstancedMesh>(null);

  // 三條遛狗路線：柵欄裡 → 柵欄門 → 步道 → 鐵網門 → 石階 → 服務道路終點 → 沿道路到目的地
  const routes = useMemo<Route[]>(() => {
    const inside: P2[] = [[WH.ax, WH.yard.z1 - 4], [WH.ax, WH.yard.z1], [WH.ax, WH.gateZ], [WH.ax, WH.stepS], [WH.road[0], WH.road[1] - 1]];
    return DOG_WALK_DEST.map((d) => walkRoute(inside, d.at));
  }, []);

  const dogs = useMemo<DogState[]>(() => {
    const rnd = mulberry32(5209);
    return Array.from({ length: N_DOGS }, (_, i) => {
      const zone = (i >= 8 ? 1 : 0) as 0 | 1, Z = ZONES[zone];
      const x = Z.x0 + rnd() * (Z.x1 - Z.x0), z = Z.z0 + rnd() * (Z.z1 - Z.z0);
      return { x, z, yaw: rnd() * 6.28, tx: x, tz: z, mode: 'idle', t: rnd() * 3, zone, chase: -1, step: 0, size: 0.9 + rnd() * 0.25, lie: 0, wag: rnd() * 6 };
    });
  }, []);
  const rnd = useMemo(() => mulberry32(77), []);

  // 毛色只設一次
  const colored = useRef(false);
  const paint = () => {
    const c = new THREE.Color();
    COATS.forEach(([a, b], i) => {
      bodyRef.current?.setColorAt(i, c.set(a));
      patchRef.current?.setColorAt(i, c.set(b));
    });
    for (const r of [bodyRef.current, patchRef.current]) if (r?.instanceColor) r.instanceColor.needsUpdate = true;
    colored.current = true;
  };

  // 同學：3 位小積木人（腿、身體、頭、頭髮），衣服顏色不同
  const studentRefs = useRef<Array<THREE.Group | null>>([]);
  const legRefs = useRef<Array<[THREE.Mesh | null, THREE.Mesh | null]>>([[null, null], [null, null], [null, null]]);
  const stu = useMemo(() => ({
    leg: new THREE.CapsuleGeometry(0.11, 0.42, 4, 8).translate(0, -0.3, 0),
    torso: new THREE.CapsuleGeometry(0.24, 0.38, 4, 10),
    head: new THREE.SphereGeometry(0.27, 14, 10),
    hair: new THREE.SphereGeometry(0.29, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
    jeans: new THREE.MeshStandardMaterial({ color: '#3D5A80', ...CLAY }),
    skin: new THREE.MeshStandardMaterial({ color: '#F2CDA8', ...CLAY }),
    hairM: new THREE.MeshStandardMaterial({ color: '#2B2420', ...CLAY }),
    shirts: ['#F28C6B', '#6FB7A8', '#F2C94C'].map((col) => new THREE.MeshStandardMaterial({ color: col, ...CLAY })),
  }), []);
  const stuState = useMemo(() => [0, 1, 2].map(() => ({ x: WH.ax, z: WH.yard.z1 - 4, yaw: 0, step: 0 })), []);

  // 牽繩：每隻遛的狗一條（同學的手 → 狗的脖子）
  const leash = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6 * 2 * 3), 3));
    return { geo, mat: new THREE.LineBasicMaterial({ color: '#C0392B' }) };
  }, []);
  const leashRef = useRef<THREE.LineSegments>(null);

  const tmp = useMemo(() => ({
    m: new THREE.Matrix4(), t: new THREE.Matrix4(), q: new THREE.Quaternion(), q2: new THREE.Quaternion(), e: new THREE.Euler(),
    p: new THREE.Vector3(), s: new THREE.Vector3(), v: new THREE.Vector3(), tan: new THREE.Vector3(),
  }), []);

  /** 遛狗時這一刻在路線上的位置（0＝柵欄裡、1＝目的地）與方向（+1 往外、-1 回程、0 停著） */
  const walkPhase = (h: number): { u: number; dir: number } | null => {
    const { from, to } = DOG_WALK;
    if (h < from || h >= to) return null;
    const out = from + (to - from) * 0.44, stay = from + (to - from) * 0.56;
    if (h < out) return { u: (h - from) / (out - from), dir: 1 };
    if (h < stay) return { u: 1, dir: 0 };
    return { u: 1 - (h - stay) / (to - stay), dir: -1 };
  };

  /** 路線上某一點（u 加上前後偏移幾公尺、往右偏 side 公尺）→ 地圖公尺座標與行進方向 */
  const onRoute = (r: Route, u: number, aheadM: number, sideM: number, dir: number) => {
    const L = r.length / M;
    const uu = THREE.MathUtils.clamp(u + (aheadM * (dir === -1 ? -1 : 1)) / L, 0, 1);
    r.curve.getPointAt(uu, tmp.p);
    r.curve.getTangentAt(uu, tmp.tan);
    const sgn = dir === -1 ? -1 : 1;
    const fx = tmp.tan.x * sgn, fz = tmp.tan.z * sgn;
    const fl = Math.hypot(fx, fz) || 1;
    // 右手邊＝(-fz, fx)
    return { x: tmp.p.x / M + (-fz / fl) * sideM, z: tmp.p.z / M + (fx / fl) * sideM, yaw: Math.atan2(fx, fz) };
  };

  const pickTarget = (d: DogState) => {
    const Z = ZONES[d.zone];
    d.tx = Z.x0 + rnd() * (Z.x1 - Z.x0);
    d.tz = Z.z0 + rnd() * (Z.z1 - Z.z0);
  };

  useFrame((_, dtRaw) => {
    if (!bodyRef.current || !patchRef.current || !faceRef.current || !tailRef.current) return;
    if (!colored.current) paint();
    const dt = Math.min(0.1, dtRaw);
    const h = live.hour;
    const wp = walkPhase(h);
    const ease = 1 - Math.exp(-dt * 7);
    const leashPos = leash.geo.getAttribute('position') as THREE.BufferAttribute;

    dogs.forEach((d, i) => {
      const walker = wp && i < 6;
      let moving = 0;
      if (walker) {
        // 遛狗：第 i 隻跟著第 floor(i/2) 位同學，一隻在前面右邊、一隻在旁邊左邊
        const r = routes[Math.floor(i / 2)];
        const left = i % 2;
        const pos = onRoute(r, wp.u, left ? 0.9 : 1.8, left ? -0.8 : 0.6, wp.dir);
        // 停在目的地時：在旁邊聞來聞去
        const sniff = wp.dir === 0 ? Math.sin(h * 900 + i) * 0.8 : 0;
        const nx = d.x + (pos.x + sniff - d.x) * ease, nz = d.z + (pos.z - d.z) * ease;
        moving = Math.hypot(nx - d.x, nz - d.z);
        if (moving > 0.002) d.yaw = Math.atan2(nx - d.x, nz - d.z);
        d.x = nx; d.z = nz;
        d.mode = 'walk'; d.t = 1; d.lie = Math.max(0, d.lie - dt * 3);
        // 回到柵欄裡時接回平常的行為
        d.zone = 0;
      } else {
        d.t -= dt;
        if (d.mode === 'chase' && d.chase >= 0) { d.tx = dogs[d.chase].x; d.tz = dogs[d.chase].z; }
        const dx = d.tx - d.x, dz = d.tz - d.z, dist = Math.hypot(dx, dz);
        if ((d.mode === 'walk' || d.mode === 'chase') && dist > 0.6 && d.t > 0) {
          const sp = (d.mode === 'chase' ? 3.4 : 1.6) * dt;
          d.x += (dx / dist) * Math.min(sp, dist); d.z += (dz / dist) * Math.min(sp, dist);
          moving = Math.min(sp, dist);
          const want = Math.atan2(dx, dz);
          d.yaw += Math.atan2(Math.sin(want - d.yaw), Math.cos(want - d.yaw)) * Math.min(1, dt * 8);
        } else if (d.t <= 0 || d.mode === 'walk' || d.mode === 'chase') {
          // 換下一個動作：走去別的地方、追另一隻、趴下休息、站著搖尾巴
          const k = rnd();
          if (k < 0.5) { d.mode = 'walk'; pickTarget(d); d.t = 6; }
          else if (k < 0.7) {
            const mates = dogs.map((_, j) => j).filter((j) => j !== i && dogs[j].zone === d.zone && !(wp && j < 6));
            if (mates.length) { d.mode = 'chase'; d.chase = mates[Math.floor(rnd() * mates.length)]; d.t = 2 + rnd() * 2; }
            else { d.mode = 'idle'; d.t = 2; }
          } else if (k < 0.85) { d.mode = 'lie'; d.t = 5 + rnd() * 6; }
          else { d.mode = 'idle'; d.t = 1.5 + rnd() * 2.5; }
        }
        // 不跑出範圍（遛完回來的先走進柵欄）
        const Z = ZONES[d.zone];
        d.x = THREE.MathUtils.clamp(d.x, Z.x0 - 6, Z.x1 + 6);
        d.lie = THREE.MathUtils.damp(d.lie, d.mode === 'lie' ? 1 : 0, 4, dt);
      }
      // 走路時身體上下彈、尾巴搖快一點；趴下時身體壓扁、貼地
      d.step += moving * 7;
      d.wag += dt * (moving > 0.001 ? 14 : d.mode === 'lie' ? 3 : 9);
      const bob = moving > 0.0005 ? Math.abs(Math.sin(d.step)) * 0.06 : 0;
      const y = gy(d.x, d.z);
      const sc = K * d.size;
      tmp.p.set(d.x * M, y + (bob - d.lie * 0.12) * sc, d.z * M);
      tmp.q.setFromEuler(tmp.e.set(0, d.yaw, 0));
      tmp.s.set(sc, sc * (1 - d.lie * 0.35), sc);
      tmp.m.compose(tmp.p, tmp.q, tmp.s);
      bodyRef.current!.setMatrixAt(i, tmp.m);
      patchRef.current!.setMatrixAt(i, tmp.m);
      faceRef.current!.setMatrixAt(i, tmp.m);
      // 尾巴：接在屁股上，左右搖
      tmp.t.compose(tmp.v.set(0, 0.62, -0.48), tmp.q2.setFromEuler(tmp.e.set(-0.5, Math.sin(d.wag) * 0.7, 0)), tmp.s.set(1, 1, 1));
      tailRef.current!.setMatrixAt(i, tmp.m.multiply(tmp.t));
    });
    for (const r of [bodyRef.current, patchRef.current, faceRef.current, tailRef.current]) r.instanceMatrix.needsUpdate = true;

    // 同學
    for (let j = 0; j < 3; j++) {
      const grp = studentRefs.current[j];
      if (!grp) continue;
      grp.visible = !!wp;
      if (!wp) continue;
      const s = stuState[j];
      const pos = onRoute(routes[j], wp.u, 0, 0, wp.dir);
      const nx = s.x + (pos.x - s.x) * ease, nz = s.z + (pos.z - s.z) * ease;
      const mv = Math.hypot(nx - s.x, nz - s.z);
      if (mv > 0.002) s.yaw = Math.atan2(nx - s.x, nz - s.z);
      s.x = nx; s.z = nz; s.step += mv * 3.2;
      grp.position.set(s.x * M, gy(s.x, s.z), s.z * M);
      grp.rotation.y = s.yaw;
      const sw = mv > 0.0005 ? Math.sin(s.step) * 0.6 : 0;
      const [l0, l1] = legRefs.current[j];
      if (l0) l0.rotation.x = sw;
      if (l1) l1.rotation.x = -sw;
      // 牽繩：同學右手 → 兩隻狗的脖子
      for (let k = 0; k < 2; k++) {
        const d = dogs[j * 2 + k], o = (j * 2 + k) * 6;
        const hx = s.x + Math.cos(s.yaw) * 0.35 * 1.6, hz = s.z - Math.sin(s.yaw) * 0.35 * 1.6;
        leashPos.setXYZ(o / 3, hx * M, gy(s.x, s.z) + 0.95 * K, hz * M);
        leashPos.setXYZ(o / 3 + 1, (d.x + Math.sin(d.yaw) * 0.45 * K / M) * M, gy(d.x, d.z) + 0.72 * K * d.size, (d.z + Math.cos(d.yaw) * 0.45 * K / M) * M);
      }
    }
    if (leashRef.current) {
      leashRef.current.visible = !!wp;
      leashPos.needsUpdate = true;
      leash.geo.computeBoundingSphere();
    }
  });

  return (
    <group>
      <instancedMesh ref={bodyRef} args={[geos.body, mats.body, N_DOGS]} castShadow frustumCulled={false} />
      <instancedMesh ref={patchRef} args={[geos.patch, mats.body, N_DOGS]} frustumCulled={false} />
      <instancedMesh ref={faceRef} args={[geos.face, mats.face, N_DOGS]} frustumCulled={false} />
      <instancedMesh ref={tailRef} args={[geos.tail, mats.body, N_DOGS]} frustumCulled={false} />
      {[0, 1, 2].map((j) => (
        <group key={j} ref={(el) => { studentRefs.current[j] = el; }} visible={false} scale={K}>
          <mesh ref={(el) => { legRefs.current[j][0] = el; }} geometry={stu.leg} material={stu.jeans} position={[0.13, 0.62, 0]} castShadow />
          <mesh ref={(el) => { legRefs.current[j][1] = el; }} geometry={stu.leg} material={stu.jeans} position={[-0.13, 0.62, 0]} castShadow />
          <mesh geometry={stu.torso} material={stu.shirts[j]} position={[0, 1.08, 0]} castShadow />
          <mesh geometry={stu.head} material={stu.skin} position={[0, 1.68, 0]} castShadow />
          <mesh geometry={stu.hair} material={stu.hairM} position={[0, 1.72, -0.02]} />
        </group>
      ))}
      <lineSegments ref={leashRef} geometry={leash.geo} material={leash.mat} frustumCulled={false} visible={false} />
    </group>
  );
}
