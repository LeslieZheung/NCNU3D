// 穿山甲（真實大小）：夜裡沿著步道爬，等校車停下來才過大學路；其他動物在 Critters.tsx

import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { campus } from '../../data/types';
import { M } from '../../lib/config';
import { centroid, type P2 } from '../../lib/geo';
import { live, store } from '../../state/store';
import { busRoute, pangolinCrossing } from '../vehicleRoutes';
import { surfaceY } from './homes';
import { BALL, Blob, CONE, Eyes, headingOf, matOf, Q, RING, usePresence } from './common';

/** 真實大小：頭到尾巴約 80 公分（模型本身長 0.97；2026-12-23 使用者：動物要照真實比例，超小沒關係） */
const PANGOLIN_SCALE = (0.8 * M) / 0.97;

const groundAt = (x: number, z: number) => surfaceY(x / M, z / M);
/** 路面、步道比旁邊的地高一點（Roads.tsx）：走在上面要墊高，不然小小一隻會被路面蓋住 */
const ROAD_UP = 0.079, WALK_UP = 0.059;
/** 沿著路線每一小段要墊多高 */
function pathLift(route: THREE.CatmullRomCurve3, len: number) {
  const n = Math.max(2, Math.ceil(len / 0.05)), a = new Float32Array(n + 1), p = new THREE.Vector3();
  for (let i = 0; i <= n; i++) {
    route.getPointAt(i / n, p);
    const x = p.x / M, z = p.z / M;
    for (const r of campus.roads) for (let k = 1; k < r.pts.length; k++) {
      const [ax, az] = r.pts[k - 1], [bx, bz] = r.pts[k], dx = bx - ax, dz = bz - az, u = THREE.MathUtils.clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
      if (Math.hypot(x - ax - dx * u, z - az - dz * u) < r.w / 2 + 0.5) a[i] = Math.max(a[i], r.kind === 'foot' || r.kind === 'plaza' ? WALK_UP : ROAD_UP);
    }
  }
  return a;
}

/** 折線（公尺）→ 場景座標的平滑曲線 */
function curveFrom(pts: P2[], closed: boolean) {
  return new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x * M, 0, z * M)), closed, 'centripetal');
}

// ======================= 穿山甲 =======================
// 圖書館旁的步道（OSM 的步道，離圖書資訊大樓 95 公尺內最長的一條）夜裡慢慢爬，
// 爬到底再繞過圖資大樓北邊，走到大學路邊等校車：校車快到了才過馬路（校車看到就停下來讓牠過），
// 在對面休息一下，等校車開走再走回來，原路爬回步道。
function pangolinPath(): THREE.CatmullRomCurve3 {
  const lib = campus.buildings.find((b) => b.name === '圖書資訊大樓');
  const c = lib ? centroid(lib.poly) : ([-340, -98] as P2);
  let best: P2[] = [], bestLen = 0;
  for (const r of campus.roads) {
    if (r.kind !== 'foot' && r.kind !== 'plaza') continue;
    const pts = r.pts.filter((p) => Math.hypot(p[0] - c[0], p[1] - c[1]) < 95);
    if (pts.length < 2) continue;
    let L = 0;
    for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (L > bestLen) { best = pts; bestLen = L; }
  }
  if (bestLen < 20) {
    // 找不到步道：繞圖書館後方（西側）一小圈
    best = Array.from({ length: 9 }, (_, i) => {
      const a = Math.PI * 0.6 + (i / 8) * Math.PI * 0.8;
      return [c[0] + Math.cos(a) * 55, c[1] + Math.sin(a) * 45] as P2;
    });
  }
  // 步道靠北那一端接上「繞過圖資大樓北側 → 大學路西側路緣」
  const cr = pangolinCrossing();
  const w: P2 = [cr.west.x / M, cr.west.z / M];
  const first = best[0], last = best[best.length - 1];
  if (first[1] < last[1]) best = [...best].reverse();
  const lb = lib ? lib.poly : [];
  const north = lb.length ? Math.min(...lb.map((p) => p[1])) - 16 : c[1] - 75;
  const tail: P2[] = [
    [best[best.length - 1][0] + 8, north + 4],
    [(best[best.length - 1][0] + w[0]) / 2, north],
    [w[0] - 18, (north + w[1]) / 2],
    w,
  ];
  return curveFrom([...best, ...tail], false);
}

type PangoMode = 'out' | 'wait' | 'cross' | 'rest' | 'back' | 'home';

export function Pangolin() {
  const outer = useRef<THREE.Group>(null);
  const inner = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const ball = useRef<THREE.Group>(null);
  const route = useMemo(pangolinPath, []);
  const len = useMemo(() => route.getLength(), [route]);
  const cross = useMemo(pangolinCrossing, []);
  const ups = useMemo(() => pathLift(route, len), [route, len]);
  const crossLen = useMemo(() => cross.west.distanceTo(cross.east), [cross]);
  const busLen = useMemo(() => busRoute().length, []);
  const pres = usePresence('pangolin', inner, outer);
  const st = useRef({ mode: 'out' as PangoMode, d: 0, c: 0, wait: 0, roll: 0, rollUntil: -1, seenRoll: store.get().pangolinRoll });
  const p = useMemo(() => new THREE.Vector3(), []);
  const tng = useMemo(() => new THREE.Vector3(), []);
  const SPEED = 0.08;

  useFrame(({ clock }, dtRaw) => {
    if (pres.current <= 0.005 || !outer.current) {
      live.pangolinCrossing = false;
      return;
    }
    const dt = Math.min(dtRaw, 0.1), t = clock.elapsedTime, s = st.current;
    const req = store.get().pangolinRoll;
    if (req !== s.seenRoll) { s.seenRoll = req; s.rollUntil = t + 3.6; }
    s.roll = THREE.MathUtils.damp(s.roll, t < s.rollUntil ? 1 : 0, 7, dt);
    const step = dt * SPEED * (1 - s.roll); // 捲成球時停下來
    const ahead = live.busAhead; // 校車離過馬路的地方還有多遠（場景單位）
    if (import.meta.env.DEV) (window as unknown as { __pango?: unknown }).__pango = { s, len };
    let walking = true, lift = 0;
    switch (s.mode) {
      case 'out':
        s.d += step;
        if (s.d >= len) { s.d = len; s.mode = 'wait'; s.wait = 0; }
        break;
      case 'wait':
        // 在路邊等：校車快到了（3.5～8，約 3～7 秒後到）才過，校車就得停下來讓牠；等太久（校車還很遠）就自己過
        walking = false;
        s.wait += dt;
        if ((ahead > 3.5 && ahead < 8) || s.wait > 70) { s.mode = 'cross'; s.c = 0; }
        break;
      case 'cross':
        s.c += step / crossLen;
        if (s.c >= 1) { s.c = 1; s.mode = 'rest'; s.wait = 0; }
        break;
      case 'rest':
        // 對面歇一下，等校車開走（不在 12 單位內）才走回來
        walking = false;
        s.wait += dt;
        if (s.wait > 4 && ahead > 12 && ahead < busLen - 1.6) { s.mode = 'back'; }
        break;
      case 'back':
        s.c -= step / crossLen;
        if (s.c <= 0) { s.c = 0; s.mode = 'home'; }
        break;
      case 'home':
        s.d -= step;
        if (s.d <= 0) { s.d = 0; s.mode = 'out'; }
        break;
    }
    live.pangolinCrossing = s.mode === 'cross' || s.mode === 'back';
    if (s.mode === 'cross' || s.mode === 'back' || s.mode === 'rest') {
      p.lerpVectors(cross.west, cross.east, s.c);
      tng.subVectors(cross.east, cross.west);
      if (s.mode === 'back' || (s.mode === 'rest' && s.wait > 1.5)) tng.negate();
      // 馬路中間那一段在路面上（路面比地面高一點）
      lift = ROAD_UP * THREE.MathUtils.smoothstep(Math.min(s.c, 1 - s.c), 0.12, 0.2);
    } else {
      const u = THREE.MathUtils.clamp(s.d / len, 0, 1);
      route.getPointAt(u, p);
      route.getTangentAt(u, tng);
      lift = ups[Math.round(u * (ups.length - 1))];
      if (s.mode === 'home') tng.negate();
      if (s.mode === 'wait') tng.subVectors(cross.east, cross.west); // 在路邊望著對面
    }
    const y = (groundAt(p.x, p.z) ?? 0) + lift;
    outer.current.position.set(p.x, y, p.z);
    outer.current.rotation.y = headingOf(tng.x, tng.z);
    const sway = walking ? 1 - s.roll : 0;
    if (body.current) {
      body.current.scale.setScalar(1 - s.roll + 1e-4);
      body.current.rotation.z = Math.sin(t * 5) * 0.12 * sway; // 走路時身體左右搖擺
      body.current.rotation.y = Math.sin(t * 5) * 0.08 * sway;
    }
    if (ball.current) {
      ball.current.scale.setScalar(s.roll * 0.62 + 1e-4);
      ball.current.rotation.x += dt * 1.5 * s.roll;
    }
  }, -1);

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    store.set((s0) => ({ pangolinRoll: s0.pangolinRoll + 1 }));
  };
  const hover = (on: boolean) => () => { document.body.style.cursor = on ? 'pointer' : ''; };

  return (
    <group ref={outer}>
      <group ref={inner} onClick={onClick} onPointerOver={hover(true)} onPointerOut={hover(false)}>
        <group scale={PANGOLIN_SCALE}>
        <Blob size={0.9} />
        <group ref={body}>
          {/* 棕色圓滾滾的身體＋一圈圈鱗甲稜線 */}
          <Q p={[0, 0.2, 0]} s={[0.2, 0.18, 0.26]} c="#8A5A3C" />
          <Q geo={RING} p={[0, 0.2, 0.15]} s={[0.165, 0.15, 0.22]} c="#6E4429" />
          <Q geo={RING} p={[0, 0.2, 0.05]} s={[0.198, 0.178, 0.22]} c="#6E4429" />
          <Q geo={RING} p={[0, 0.2, -0.05]} s={[0.198, 0.178, 0.22]} c="#6E4429" />
          <Q geo={RING} p={[0, 0.2, -0.15]} s={[0.165, 0.15, 0.22]} c="#6E4429" />
          {/* 小頭、尖鼻子、豆豆眼 */}
          <Q p={[0, 0.16, 0.27]} s={[0.1, 0.09, 0.11]} c="#B0896A" />
          <Q p={[0, 0.13, 0.37]} s={[0.04, 0.035, 0.06]} c="#9C7556" />
          <Eyes x={0.045} y={0.19} z={0.335} size={0.022} tilt={0.4} />
          {/* 小尾巴 */}
          <Q geo={CONE} p={[0, 0.12, -0.33]} s={[0.12, 0.22, 0.08]} r={[-Math.PI / 2 - 0.3, 0, 0]} c="#6E4429" />
          {[[-0.11, 0.14], [0.11, 0.14], [-0.11, -0.13], [0.11, -0.13]].map(([x, z], i) => (
            <Q key={i} p={[x, 0.04, z]} s={[0.045, 0.04, 0.055]} c="#4A2F1E" />
          ))}
        </group>
        {/* 捲成一顆球（球上一圈圈稜線） */}
        <group ref={ball} position={[0, 0.3, 0]} scale={0.0001}>
          <mesh geometry={BALL} material={matOf('#7A4C30')} scale={0.5} />
          {[-0.28, 0, 0.28].map((r, i) => (
            <mesh key={i} geometry={RING} material={matOf('#5E3A24')} rotation={[0, r, 0]} scale={[0.5, 0.5, 0.5]} />
          ))}
        </group>
        </group>
      </group>
    </group>
  );
}
