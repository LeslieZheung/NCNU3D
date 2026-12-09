// 暨大校慶紀念日 10/07（1996 年訂定）彩蛋（2026-12-09 使用者）：
//  - 09:30～11:00：圖書館門口上層平台，10 位 Q 版積木小人圍成一圈，中間一顆插著蠟燭的圓潤小蛋糕，小人輕輕跳、輪流拍手
//  - 19:00～20:30：圖書館頂樓、行政大樓後方兩處輪流放煙火，升空後炸開成柔和粉彩光點、慢慢落下消散
// 效能：小人＝4 個 InstancedMesh（腿、身體、頭、頭髮）；煙火＝一個 Points 粒子池（固定 1400 顆，重複使用），
// 不新增 Mesh、不用 PointLight。不是 10/07 或不在時段內：整組隱藏、useFrame 直接結束。

import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CLAY, M } from '../lib/config';
import { centroid } from '../lib/geo';
import { mulberry32 } from '../lib/rng';
import { campus } from '../data/types';
import { live, store } from '../state/store';
import { getBuildings, LIB_PLAZA } from './buildingGeometry';
import { isAnniv, windowAmount } from './calendar';

const K = M * 1.6; // Q 版公尺
const N_PEOPLE = 10;
export const PARTY = { from: 9.5, to: 11 };
export const FIREWORKS = { from: 19, to: 20.5 };
const SHIRTS = ['#F28C6B', '#6FB7A8', '#F2C94C', '#8FA8E8', '#E88FB8', '#9BD17A', '#F5A65B', '#B99BE8', '#6CC3E0', '#F07F7F'];

function Party() {
  getBuildings(); // 確保 LIB_PLAZA 已算好
  const P = LIB_PLAZA;
  if (import.meta.env.DEV) (window as unknown as { __plaza: typeof P }).__plaza = P;
  const geo = useMemo(() => {
    const leg = new THREE.CapsuleGeometry(0.11, 0.42, 4, 8);
    const legs = mergeGeometries([leg.clone().translate(0.13, 0.32, 0), leg.clone().translate(-0.13, 0.32, 0)], false)!;
    leg.dispose();
    // 手臂往前（拍手）：兩隻手臂在身體前面合在一起
    const arm = new THREE.CapsuleGeometry(0.07, 0.3, 4, 6);
    const torso = mergeGeometries([
      new THREE.CapsuleGeometry(0.24, 0.38, 4, 10).translate(0, 1.08, 0),
      arm.clone().rotateX(-1.1).rotateY(0.35).translate(0.16, 1.18, 0.24),
      arm.clone().rotateX(-1.1).rotateY(-0.35).translate(-0.16, 1.18, 0.24),
    ], false)!;
    arm.dispose();
    return {
      legs, torso,
      head: new THREE.SphereGeometry(0.27, 14, 10).translate(0, 1.68, 0),
      hair: new THREE.SphereGeometry(0.29, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55).translate(0, 1.72, -0.02),
    };
  }, []);
  const mat = useMemo(() => ({
    jeans: new THREE.MeshStandardMaterial({ color: '#3D5A80', ...CLAY }),
    shirt: new THREE.MeshStandardMaterial({ color: '#ffffff', ...CLAY }),
    skin: new THREE.MeshStandardMaterial({ color: '#F2CDA8', ...CLAY }),
    hair: new THREE.MeshStandardMaterial({ color: '#2B2420', ...CLAY }),
    cake: new THREE.MeshStandardMaterial({ color: '#FFF4E6', ...CLAY }),
    cream: new THREE.MeshStandardMaterial({ color: '#F7B6C8', ...CLAY }),
    candle: new THREE.MeshStandardMaterial({ color: '#8FC3F0', ...CLAY }),
    flame: new THREE.MeshBasicMaterial({ color: '#FFC85A' }),
    berry: new THREE.MeshStandardMaterial({ color: '#E0485A', ...CLAY }),
  }), []);
  const refs = { legs: useRef<THREE.InstancedMesh>(null), torso: useRef<THREE.InstancedMesh>(null), head: useRef<THREE.InstancedMesh>(null), hair: useRef<THREE.InstancedMesh>(null) };
  const group = useRef<THREE.Group>(null);
  const flame = useRef<THREE.Mesh>(null);
  const painted = useRef(false);
  const tmp = useMemo(() => ({ m: new THREE.Matrix4(), q: new THREE.Quaternion(), e: new THREE.Euler(), p: new THREE.Vector3(), s: new THREE.Vector3() }), []);
  // 圈的大小：沿平台長邊、短邊各自限制在平台範圍內
  const ra = Math.min(0.62, P.ha), rb = Math.min(0.55, P.hb);
  const yawFace = Math.atan2(P.n[0], P.n[1]);

  useFrame(({ clock }) => {
    const g = group.current;
    if (!g) return;
    const s = store.get();
    const k = isAnniv(s.month, s.day) ? windowAmount(live.hour, PARTY.from, PARTY.to) : 0;
    g.visible = k > 0.01;
    if (!g.visible) return;
    if (!painted.current && refs.torso.current) {
      const c = new THREE.Color();
      for (let i = 0; i < N_PEOPLE; i++) refs.torso.current.setColorAt(i, c.set(SHIRTS[i]));
      if (refs.torso.current.instanceColor) refs.torso.current.instanceColor.needsUpdate = true;
      mat.shirt.needsUpdate = true; // 第一次畫的時候還沒有 instanceColor，要重新編譯才吃得到顏色
      painted.current = true;
    }
    const t = clock.elapsedTime;
    const sc = K * k; // 淡入淡出用縮放（從地面長出來）
    for (let i = 0; i < N_PEOPLE; i++) {
      const a = (i / N_PEOPLE) * Math.PI * 2;
      const lu = Math.cos(a) * ra, ln = Math.sin(a) * rb;
      const x = P.x + P.u[0] * lu + P.n[0] * ln, z = P.z + P.u[1] * lu + P.n[1] * ln;
      const hop = Math.max(0, Math.sin(t * 5.2 + i * 1.7)) * 0.05 * k;
      // 面向蛋糕
      tmp.q.setFromEuler(tmp.e.set(0, Math.atan2(P.x - x, P.z - z), 0));
      tmp.m.compose(tmp.p.set(x, P.y + hop, z), tmp.q, tmp.s.set(sc, sc, sc));
      for (const r of [refs.legs, refs.torso, refs.head, refs.hair]) r.current?.setMatrixAt(i, tmp.m);
    }
    for (const r of [refs.legs, refs.torso, refs.head, refs.hair]) if (r.current) r.current.instanceMatrix.needsUpdate = true;
    if (flame.current) flame.current.scale.setScalar(1 + Math.sin(t * 13) * 0.15);
  });

  return (
    <group ref={group} visible={false}>
      <instancedMesh ref={refs.legs} args={[geo.legs, mat.jeans, N_PEOPLE]} castShadow frustumCulled={false} />
      <instancedMesh ref={refs.torso} args={[geo.torso, mat.shirt, N_PEOPLE]} castShadow frustumCulled={false} />
      <instancedMesh ref={refs.head} args={[geo.head, mat.skin, N_PEOPLE]} castShadow frustumCulled={false} />
      <instancedMesh ref={refs.hair} args={[geo.hair, mat.hair, N_PEOPLE]} frustumCulled={false} />
      {/* 圓潤小蛋糕：兩層、粉紅奶油邊、草莓、一根藍色蠟燭 */}
      <group position={[P.x, P.y, P.z]} rotation={[0, yawFace, 0]} scale={K}>
        <mesh material={mat.cake} position={[0, 0.28, 0]} castShadow><cylinderGeometry args={[0.95, 1, 0.56, 28]} /></mesh>
        <mesh material={mat.cream} position={[0, 0.58, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.9, 0.09, 8, 28]} /></mesh>
        <mesh material={mat.cake} position={[0, 0.8, 0]} castShadow><cylinderGeometry args={[0.62, 0.66, 0.46, 24]} /></mesh>
        <mesh material={mat.cream} position={[0, 1.03, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.58, 0.08, 8, 24]} /></mesh>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <mesh key={i} material={mat.berry} position={[Math.cos(i * 1.047) * 0.4, 1.1, Math.sin(i * 1.047) * 0.4]}><sphereGeometry args={[0.09, 10, 8]} /></mesh>
        ))}
        <mesh material={mat.candle} position={[0, 1.3, 0]}><cylinderGeometry args={[0.06, 0.06, 0.45, 10]} /></mesh>
        <mesh ref={flame} material={mat.flame} position={[0, 1.6, 0]}><sphereGeometry args={[0.08, 10, 8]} /></mesh>
      </group>
    </group>
  );
}

/** 煙火：一個固定大小的粒子池；每發＝1 顆升空的火花 + 炸開的 90 顆光點 */
const POOL = 1400;
const PASTEL = ['#FFB3C7', '#FFD8A8', '#FFF3A6', '#B5EAD7', '#A7D8FF', '#C9B8FF', '#FFC6E8'].map((c) => new THREE.Color(c));
function Fireworks() {
  const sites = useMemo(() => {
    const tops = getBuildings().topOf;
    const cen = (n: string) => { const b = campus.buildings.find((x) => x.name === n); return b ? centroid(b.poly) : ([0, 0] as [number, number]); };
    const lib = cen('圖書資訊大樓'), adm = cen('行政大樓');
    // 行政大樓正面朝東 → 後方＝西邊
    return [
      new THREE.Vector3(lib[0] * M, (tops.get('圖書資訊大樓') ?? 3) + 0.1, lib[1] * M),
      new THREE.Vector3((adm[0] - 26) * M, (tops.get('行政大樓') ?? 3) * 0.5, adm[1] * M),
    ];
  }, []);
  const pool = useMemo(() => {
    const pos = new Float32Array(POOL * 3).fill(0);
    const col = new Float32Array(POOL * 3).fill(0);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    // 柔和的圓形光點（中心亮、邊緣漸暗），不是方塊
    const cv = document.createElement('canvas');
    cv.width = cv.height = 32;
    const cx = cv.getContext('2d')!;
    const gr = cx.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    cx.fillStyle = gr; cx.fillRect(0, 0, 32, 32);
    const dot = new THREE.CanvasTexture(cv);
    const mat = new THREE.PointsMaterial({ map: dot, size: 1.1, sizeAttenuation: true, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    return {
      geo, mat, pos, col,
      vel: new Float32Array(POOL * 3), life: new Float32Array(POOL), max: new Float32Array(POOL), base: new Float32Array(POOL * 3),
      rocket: new Int8Array(POOL), // 1＝升空中的火花（到頂端就炸開）
      cursor: 0, next: 0, site: 0, rnd: mulberry32(1007),
    };
  }, []);
  const ref = useRef<THREE.Points>(null);

  const spawn = (x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, c: THREE.Color, rocket: boolean) => {
    const i = pool.cursor;
    pool.cursor = (pool.cursor + 1) % POOL;
    pool.pos.set([x, y, z], i * 3);
    pool.vel.set([vx, vy, vz], i * 3);
    pool.base.set([c.r, c.g, c.b], i * 3);
    pool.life[i] = life; pool.max[i] = life; pool.rocket[i] = rocket ? 1 : 0;
  };

  useFrame((_, dtRaw) => {
    const pts = ref.current;
    if (!pts) return;
    const s = store.get();
    const on = isAnniv(s.month, s.day) && live.hour >= FIREWORKS.from && live.hour < FIREWORKS.to;
    let alive = false;
    const dt = Math.min(dtRaw, 0.05);
    if (on) {
      pool.next -= dt;
      if (pool.next <= 0) {
        // 兩個地點輪流發射，間隔 0.9～1.8 秒
        const o = sites[pool.site];
        pool.site = (pool.site + 1) % sites.length;
        pool.next = 0.9 + pool.rnd() * 0.9;
        spawn(o.x + (pool.rnd() - 0.5) * 0.6, o.y, o.z + (pool.rnd() - 0.5) * 0.6, (pool.rnd() - 0.5) * 0.6, 8.5 + pool.rnd() * 2, (pool.rnd() - 0.5) * 0.6, 1.1, PASTEL[Math.floor(pool.rnd() * PASTEL.length)], true);
      }
    }
    for (let i = 0; i < POOL; i++) {
      if (pool.life[i] <= 0) continue;
      alive = true;
      pool.life[i] -= dt;
      const j = i * 3;
      if (pool.life[i] <= 0) {
        pool.col[j] = pool.col[j + 1] = pool.col[j + 2] = 0;
        if (pool.rocket[i]) {
          // 到頂端：炸開成一圈粉彩光點
          const c = PASTEL[Math.floor(pool.rnd() * PASTEL.length)], c2 = PASTEL[Math.floor(pool.rnd() * PASTEL.length)];
          const sp = 3.6 + pool.rnd() * 1.6;
          for (let n = 0; n < 110; n++) {
            const u = pool.rnd() * 2 - 1, th = pool.rnd() * Math.PI * 2, r = Math.sqrt(1 - u * u);
            const v = sp * (0.85 + pool.rnd() * 0.15);
            spawn(pool.pos[j], pool.pos[j + 1], pool.pos[j + 2], Math.cos(th) * r * v, u * v, Math.sin(th) * r * v, 1.6 + pool.rnd() * 0.6, n % 3 ? c : c2, false);
          }
        }
        continue;
      }
      // 運動：重力、空氣阻力
      const drag = pool.rocket[i] ? 1 : Math.exp(-dt * 1.6);
      pool.vel[j] *= drag; pool.vel[j + 2] *= drag;
      pool.vel[j + 1] = pool.vel[j + 1] * drag - (pool.rocket[i] ? 3.2 : 0.9) * dt;
      pool.pos[j] += pool.vel[j] * dt; pool.pos[j + 1] += pool.vel[j + 1] * dt; pool.pos[j + 2] += pool.vel[j + 2] * dt;
      // 亮度：升空火花固定、光點先亮後慢慢暗掉（加法混色，顏色變黑＝消失）
      const a = pool.rocket[i] ? 0.9 : Math.pow(pool.life[i] / pool.max[i], 1.4);
      pool.col[j] = pool.base[j] * a; pool.col[j + 1] = pool.base[j + 1] * a; pool.col[j + 2] = pool.base[j + 2] * a;
    }
    pts.visible = alive;
    if (alive) {
      (pool.geo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
      (pool.geo.getAttribute('color') as THREE.BufferAttribute).needsUpdate = true;
    }
  });
  return <points ref={ref} geometry={pool.geo} material={pool.mat} frustumCulled={false} visible={false} />;
}

export function Anniversary() {
  return (
    <>
      <Party />
      <Fireworks />
    </>
  );
}
