// 空中的兩種（Q 版二頭身黏土）：台灣藍鵲（3 隻成群沿空中橢圓 CatmullRomCurve3 滑翔；原始需求）、大冠鷲（高空盤旋）

import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { campus } from '../../data/types';
import { M } from '../../lib/config';
import { centroid, type P2 } from '../../lib/geo';
import { getGrid, groundY } from '../grid';
import { CAPSULE, CONE, Eyes, headingOf, Q, usePresence } from './common';

const MAGPIES = 3;
const BLUE = '#2F6BDB';

/** 橢圓航線：長軸從櫻花步道到大草原（原始需求：3 隻成群沿著空中橢圓路徑滑翔） */
function magpieRoute() {
  const area = (n: string, fb: P2) => {
    const a = campus.areas.find((x) => x.name === n);
    return a ? centroid(a.poly) : fb;
  };
  const A = area('櫻花步道大草皮', [-26, -316]);
  const B = area('大草原', [-155, 19]);
  const mid: P2 = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
  const ax: P2 = [(B[0] - A[0]) / 2, (B[1] - A[1]) / 2];
  const len = Math.hypot(ax[0], ax[1]);
  const perp: P2 = [-ax[1] / len, ax[0] / len];
  const g = getGrid();
  const base = Math.max(groundY(g, A[0], A[1]) ?? 0, groundY(g, B[0], B[1]) ?? 0, groundY(g, mid[0], mid[1]) ?? 0);
  const pts: THREE.Vector3[] = [];
  const N = 24;
  for (let i = 0; i < N; i++) {
    const th = (i / N) * Math.PI * 2;
    const x = mid[0] + ax[0] * 1.15 * Math.sin(th) + perp[0] * 70 * Math.cos(th);
    const z = mid[1] + ax[1] * 1.15 * Math.sin(th) + perp[1] * 70 * Math.cos(th);
    pts.push(new THREE.Vector3(x * M, base + 6.5 + Math.sin(th * 2) * 1.2, z * M));
  }
  return new THREE.CatmullRomCurve3(pts, true, 'centripetal');
}

/** 台灣藍鵲：圓滾滾的藍身體、大黑頭、紅嘴、兩根長長的藍尾羽（白尖） */
function Magpie({ wingL, wingR }: { wingL: (o: THREE.Group | null) => void; wingR: (o: THREE.Group | null) => void }) {
  return (
    <group>
      <Q p={[0, 0, -0.02]} s={[0.17, 0.155, 0.2]} c={BLUE} />
      <Q p={[0, -0.055, 0.01]} s={[0.12, 0.09, 0.14]} c="#9DBDF5" />
      <Q p={[0, 0.1, 0.17]} s={0.15} c="#262A33" />
      <Eyes x={0.065} y={0.13} z={0.285} size={0.03} tilt={0.35} />
      <Q geo={CONE} p={[0, 0.075, 0.335]} s={[0.07, 0.11, 0.07]} r={[Math.PI / 2, 0, 0]} c="#E8352B" />
      <group ref={wingL} position={[-0.13, 0.03, 0]}>
        <Q p={[-0.1, 0, -0.02]} s={[0.13, 0.035, 0.11]} c={BLUE} />
        <Q p={[-0.2, -0.004, -0.05]} s={[0.05, 0.03, 0.07]} c="#F2F5FF" />
      </group>
      <group ref={wingR} position={[0.13, 0.03, 0]}>
        <Q p={[0.1, 0, -0.02]} s={[0.13, 0.035, 0.11]} c={BLUE} />
        <Q p={[0.2, -0.004, -0.05]} s={[0.05, 0.03, 0.07]} c="#F2F5FF" />
      </group>
      {[-1, 1].map((sd) => (
        <group key={sd} rotation={[0.1, sd * 0.08, 0]}>
          <Q geo={CAPSULE} p={[sd * 0.035, -0.01, -0.44]} s={[0.07, 0.26, 0.035]} r={[Math.PI / 2, 0, 0]} c={BLUE} />
          <Q p={[sd * 0.035, -0.01, -0.67]} s={[0.04, 0.022, 0.06]} c="#F4F6FF" />
        </group>
      ))}
    </group>
  );
}

export function Magpies() {
  const flock = useRef<THREE.Group>(null);
  const lead = useRef<THREE.Group>(null);
  const birds = useRef<Array<THREE.Group | null>>([]);
  const wings = useRef<Array<[THREE.Group | null, THREE.Group | null]>>(Array.from({ length: MAGPIES }, () => [null, null]));
  const route = useMemo(magpieRoute, []);
  // 進出場的縮放各縮各的（整群縮放會讓鳥往島中心 (0,0,0) 滑過去，獨立審查）
  const dummy = useRef<THREE.Group>(null);
  const pres = usePresence('magpie', dummy, lead);
  const p = useMemo(() => new THREE.Vector3(), []);
  const tA = useMemo(() => new THREE.Vector3(), []);
  const tB = useMemo(() => new THREE.Vector3(), []);
  const u0 = useRef(0);

  useFrame(({ clock }, dtRaw) => {
    if (flock.current) flock.current.visible = pres.current > 0.005;
    if (pres.current <= 0.005) return;
    const t = clock.elapsedTime, dt = Math.min(dtRaw, 0.1);
    u0.current = (u0.current + dt * 0.011) % 1;
    for (let i = 0; i < MAGPIES; i++) {
      const b = birds.current[i];
      if (!b) continue;
      const u = (((u0.current - i * 0.011) % 1) + 1) % 1;
      route.getPointAt(u, p);
      route.getTangentAt(u, tA);
      route.getTangentAt((u + 0.01) % 1, tB);
      b.position.copy(p);
      b.scale.setScalar(Math.max(0.0001, pres.current));
      b.position.y += Math.sin(t * 1.3 + i) * 0.15;
      // 轉彎時往內側傾斜
      const turn = tA.x * tB.z - tA.z * tB.x;
      b.rotation.set(-tA.y * 0.6, headingOf(tA.x, tA.z), THREE.MathUtils.clamp(-turn * 40, -0.6, 0.6), 'YXZ');
      // 拍幾下、滑翔一下
      const flapping = Math.sin(t * 0.9 + i * 1.7) > 0.1;
      const w = flapping ? Math.sin(t * 15 + i) * 0.65 : 0.08 + Math.sin(t * 2 + i) * 0.04;
      const [l, r] = wings.current[i];
      if (l) l.rotation.z = w;
      if (r) r.rotation.z = -w;
    }
    if (lead.current && birds.current[0]) lead.current.position.copy(birds.current[0].position);
  });

  return (
    <group ref={flock}>
      <group ref={dummy} />
      <group ref={lead} />
      {Array.from({ length: MAGPIES }, (_, i) => (
        <group key={i} ref={(o) => { birds.current[i] = o; }}>
          <Magpie wingL={(o) => { wings.current[i][0] = o; }} wingR={(o) => { wings.current[i][1] = o; }} />
        </group>
      ))}
    </group>
  );
}

export function Eagle() {
  const outer = useRef<THREE.Group>(null);
  const inner = useRef<THREE.Group>(null);
  const tipL = useRef<THREE.Group>(null);
  const tipR = useRef<THREE.Group>(null);
  const pres = usePresence('eagle', inner, outer);
  const center = useMemo(() => {
    const g = getGrid();
    return new THREE.Vector3(-8, (groundY(g, -80, 0) ?? 0) + 24, -2);
  }, []);

  useFrame(({ clock }) => {
    if (pres.current <= 0.005 || !outer.current) return;
    const t = clock.elapsedTime;
    const a = t * 0.07;
    const R = 24 + Math.sin(t * 0.05) * 4;
    outer.current.position.set(center.x + Math.cos(a) * R, center.y + Math.sin(t * 0.2) * 1.5, center.z + Math.sin(a) * R);
    // 逆時針繞圈 → 前進方向 (−sin, cos)，向內傾斜
    outer.current.rotation.set(0, headingOf(-Math.sin(a), Math.cos(a)), -0.32, 'YXZ');
    const flex = Math.sin(t * 1.4) * 0.08;
    if (tipL.current) tipL.current.rotation.z = 0.12 + flex;
    if (tipR.current) tipR.current.rotation.z = -0.12 - flex;
  });

  return (
    <group ref={outer}>
      <group ref={inner} scale={1.6}>
        {/* 大冠鷲：棕色圓身體、淺色斑點肚子、大頭＋黑白冠羽、黃色臉 */}
        <Q p={[0, 0, 0]} s={[0.2, 0.17, 0.26]} c="#6B4E36" />
        <Q p={[0, -0.045, 0.03]} s={[0.15, 0.11, 0.19]} c="#C9A27A" />
        <Q p={[0, 0.08, 0.24]} s={0.155} c="#5A4230" />
        <Q p={[0, 0.2, 0.17]} s={[0.1, 0.06, 0.08]} c="#2E2620" />
        <Q p={[0, 0.215, 0.12]} s={[0.07, 0.035, 0.04]} c="#F1ECE2" />
        <Q p={[0, 0.07, 0.36]} s={[0.075, 0.055, 0.045]} c="#F2C230" />
        <Eyes x={0.065} y={0.11} z={0.355} size={0.03} tilt={0.3} />
        <Q geo={CONE} p={[0, 0.045, 0.41]} s={[0.05, 0.08, 0.05]} r={[Math.PI / 2 + 0.35, 0, 0]} c="#3a3a3a" />
        <group ref={tipL} position={[-0.14, 0.02, 0]}>
          <Q p={[-0.38, 0, 0]} s={[0.4, 0.035, 0.17]} c="#6B4E36" />
          <Q p={[-0.4, -0.022, -0.07]} s={[0.32, 0.02, 0.04]} c="#F1ECE2" />
        </group>
        <group ref={tipR} position={[0.14, 0.02, 0]}>
          <Q p={[0.38, 0, 0]} s={[0.4, 0.035, 0.17]} c="#6B4E36" />
          <Q p={[0.4, -0.022, -0.07]} s={[0.32, 0.02, 0.04]} c="#F1ECE2" />
        </group>
        <Q p={[0, 0, -0.32]} s={[0.13, 0.03, 0.12]} c="#4A3A29" />
        <Q p={[0, -0.02, -0.36]} s={[0.12, 0.02, 0.035]} c="#F1ECE2" />
      </group>
    </group>
  );
}
