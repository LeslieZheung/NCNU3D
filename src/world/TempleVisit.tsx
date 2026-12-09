// 學生去後山土地公廟拜拜（2026-12-09 使用者：「暨大生共同默契，四年一定會去過土地公廟」）。
// 一天三趟、每趟兩位同學：從宿舍或學生餐廳出發，沿道路走到福安宮前（vehicleRoutes.ts 的 walkRoute，最短路徑），
// 在廟前並肩站好、雙手合十拜三下，再原路走回去。位置照「現在幾點」算（拖時間滑桿也對得上）。
// 效能：6 個小積木人（每趟 2 位，同時最多 2 位看得到），不用光源。

import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { CLAY, M } from '../lib/config';
import type { P2 } from '../lib/geo';
import { live } from '../state/store';
import { getGrid, groundY } from './grid';
import { DOG_WALK_DEST, TEMPLE } from './spotsHidden';
import { walkRoute, type Route } from './vehicleRoutes';

const K = M * 1.6;

/** 三趟：出發時間（時）、出發地（地圖公尺）、兩位同學的衣服顏色 */
const TRIPS: Array<{ at: number; from: P2; shirts: [string, string] }> = [
  { at: 8.6, from: [-474, 337], shirts: ['#F2C94C', '#6FB7A8'] }, // 男生宿舍，早上上課前
  { at: 12.3, from: [-362, 71], shirts: ['#F28C6B', '#8FA8E8'] }, // 學生餐廳，午餐後
  { at: 17.7, from: [-428, 185], shirts: ['#E88FB8', '#9BD17A'] }, // 女生宿舍，傍晚（期中考前求好運）
];
const GO = 0.5, STAY = 0.22; // 去程、在廟前（小時）；回程跟去程一樣

/** 廟前拜拜的位置：廟正面（TEMPLE.f）前 8.5 公尺（前廊、台基外面的廣場上，HiddenSpots 的廟是 Q 版放大 1.6 倍） */
const PRAY: P2 = [TEMPLE.x + TEMPLE.f[0] * 8.5, TEMPLE.z + TEMPLE.f[1] * 8.5];
const ROAD_END = DOG_WALK_DEST.find((d) => d.name === '土地公廟')?.at ?? PRAY;

export function TempleVisit() {
  const g = useMemo(() => getGrid(), []);
  const gy = (x: number, z: number) => groundY(g, x, z) ?? 0;
  const routes = useMemo<Route[]>(() => TRIPS.map((t) => walkRoute([t.from], ROAD_END)), []);
  const geo = useMemo(() => ({
    leg: new THREE.CapsuleGeometry(0.11, 0.42, 4, 8).translate(0, -0.3, 0),
    torso: new THREE.CapsuleGeometry(0.24, 0.38, 4, 10),
    // 雙手合十：兩隻手臂在胸前合在一起
    arm: new THREE.CapsuleGeometry(0.065, 0.28, 4, 6),
    head: new THREE.SphereGeometry(0.27, 14, 10),
    hair: new THREE.SphereGeometry(0.29, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
  }), []);
  const mat = useMemo(() => ({
    jeans: new THREE.MeshStandardMaterial({ color: '#3D5A80', ...CLAY }),
    skin: new THREE.MeshStandardMaterial({ color: '#F2CDA8', ...CLAY }),
    hair: new THREE.MeshStandardMaterial({ color: '#2B2420', ...CLAY }),
    shirts: TRIPS.flatMap((t) => t.shirts.map((c) => new THREE.MeshStandardMaterial({ color: c, ...CLAY }))),
  }), []);
  const people = useRef<Array<THREE.Group | null>>([]);
  const upper = useRef<Array<THREE.Group | null>>([]);
  const legs = useRef<Array<[THREE.Mesh | null, THREE.Mesh | null]>>(Array.from({ length: 6 }, () => [null, null]));
  const tmp = useMemo(() => ({ p: new THREE.Vector3(), tan: new THREE.Vector3() }), []);

  useFrame(({ clock }) => {
    const h = live.hour;
    TRIPS.forEach((trip, ti) => {
      const t = h - trip.at;
      const on = t >= 0 && t < GO * 2 + STAY;
      for (let k = 0; k < 2; k++) {
        const idx = ti * 2 + k;
        const grp = people.current[idx];
        if (!grp) continue;
        grp.visible = on;
        if (!on) continue;
        const side = k ? -0.55 : 0.55; // 兩人並肩（地圖公尺）
        let x: number, z: number, yaw: number, moving = true, bow = 0;
        if (t < GO || t >= GO + STAY) {
          // 去程／回程：沿路線走，回程反過來
          const back = t >= GO + STAY;
          const u = back ? 1 - (t - GO - STAY) / GO : t / GO;
          const r = routes[ti];
          r.curve.getPointAt(THREE.MathUtils.clamp(u, 0, 1), tmp.p);
          r.curve.getTangentAt(THREE.MathUtils.clamp(u, 0, 1), tmp.tan);
          const sg = back ? -1 : 1, fx = tmp.tan.x * sg, fz = tmp.tan.z * sg, fl = Math.hypot(fx, fz) || 1;
          x = tmp.p.x / M + (-fz / fl) * side; z = tmp.p.z / M + (fx / fl) * side;
          yaw = Math.atan2(fx, fz);
        } else {
          // 廟前：從路口走到廟前站好 → 合十拜三下 → 轉身
          const s = (t - GO) / STAY;
          const w = THREE.MathUtils.smoothstep(s, 0, 0.25) * (1 - THREE.MathUtils.smoothstep(s, 0.85, 1));
          const px = PRAY[0] + TEMPLE.f[1] * side, pz = PRAY[1] - TEMPLE.f[0] * side;
          x = ROAD_END[0] + (px - ROAD_END[0]) * w; z = ROAD_END[1] + (pz - ROAD_END[1]) * w;
          yaw = Math.atan2(-TEMPLE.f[0], -TEMPLE.f[1]); // 面向廟
          moving = s < 0.25 || s > 0.85;
          if (s > 0.3 && s < 0.82) bow = Math.max(0, Math.sin(((s - 0.3) / 0.52) * Math.PI * 3)) * 0.45;
        }
        grp.position.set(x * M, gy(x, z), z * M);
        grp.rotation.y = yaw;
        const up = upper.current[idx];
        if (up) up.rotation.x = bow;
        const sw = moving ? Math.sin(clock.elapsedTime * 9 + k) * 0.55 : 0;
        const [l0, l1] = legs.current[idx];
        if (l0) l0.rotation.x = sw;
        if (l1) l1.rotation.x = -sw;
      }
    });
  });

  return (
    <group>
      {Array.from({ length: 6 }, (_, i) => (
        <group key={i} ref={(el) => { people.current[i] = el; }} visible={false} scale={K}>
          <mesh ref={(el) => { legs.current[i][0] = el; }} geometry={geo.leg} material={mat.jeans} position={[0.13, 0.62, 0]} castShadow />
          <mesh ref={(el) => { legs.current[i][1] = el; }} geometry={geo.leg} material={mat.jeans} position={[-0.13, 0.62, 0]} castShadow />
          {/* 上半身繞腰部前傾（拜拜） */}
          <group ref={(el) => { upper.current[i] = el; }} position={[0, 0.78, 0]}>
            <mesh geometry={geo.torso} material={mat.shirts[i]} position={[0, 0.3, 0]} castShadow />
            <mesh geometry={geo.arm} material={mat.shirts[i]} position={[0.1, 0.46, 0.2]} rotation={[-1.25, 0, -0.5]} />
            <mesh geometry={geo.arm} material={mat.shirts[i]} position={[-0.1, 0.46, 0.2]} rotation={[-1.25, 0, 0.5]} />
            <mesh geometry={geo.head} material={mat.skin} position={[0, 0.9, 0]} castShadow />
            <mesh geometry={geo.hair} material={mat.hair} position={[0, 0.94, -0.02]} />
          </group>
        </group>
      ))}
    </group>
  );
}
