// 地上的三種 Q 版黏土動物（二頭身、豆豆眼）：穿山甲、山羌、台灣野兔

import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { campus } from '../../data/types';
import { CELL_M, M } from '../../lib/config';
import { centroid, type P2 } from '../../lib/geo';
import { live, store } from '../../state/store';
import { C, getGrid, groundY } from '../grid';
import { busRoute, pangolinCrossing } from '../vehicleRoutes';
import { BALL, Blob, CAPSULE, CONE, Eyes, headingOf, matOf, Q, RING, usePresence } from './common';

/** 微縮模型裡把地上的動物放大（玩具比例，不然在樹和建築旁邊小到看不見） */
const ANIMAL_SCALE = 1.7;
/** 穿山甲另外縮小（2026-12-08 使用者：「穿山甲也太大隻」；原本跟其他動物一樣 1.7，身長快跟接駁車一樣長） */
const PANGOLIN_SCALE = 0.8;

const g = () => getGrid();
const groundAt = (x: number, z: number) => groundY(g(), x / M, z / M);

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
  const crossLen = useMemo(() => cross.west.distanceTo(cross.east), [cross]);
  const busLen = useMemo(() => busRoute().length, []);
  const pres = usePresence('pangolin', inner, outer);
  const st = useRef({ mode: 'out' as PangoMode, d: 0, c: 0, wait: 0, roll: 0, rollUntil: -1, seenRoll: store.get().pangolinRoll });
  const p = useMemo(() => new THREE.Vector3(), []);
  const tng = useMemo(() => new THREE.Vector3(), []);
  const SPEED = 0.2;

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
      lift = 0.09 * THREE.MathUtils.smoothstep(Math.min(s.c, 1 - s.c), 0.12, 0.2);
    } else {
      const u = THREE.MathUtils.clamp(s.d / len, 0, 1);
      route.getPointAt(u, p);
      route.getTangentAt(u, tng);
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
  });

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

// ======================= 山羌 =======================
// 櫻花步道大草皮的林緣：草地格子旁邊就是樹林
function muntjacSpot(): { pos: THREE.Vector3; dir: THREE.Vector3 } {
  const gr = g();
  const ai = campus.areas.findIndex((a) => a.name === '櫻花步道大草皮');
  const cands: Array<[number, number, number]> = [];
  for (let id = 0; id < gr.cover.length; id++) {
    if (gr.area[id] !== ai || ai < 0) continue;
    const nb = [[-1, 0], [1, 0], [0, -1], [0, 1]].find(([dx, dz]) => gr.cover[id + dx + dz * gr.nx] === C.Forest);
    if (nb) cands.push([id, nb[0], nb[1]]);
  }
  const area = ai >= 0 ? campus.areas[ai] : null;
  const ctr = area ? centroid(area.poly) : ([-26, -316] as P2);
  cands.sort((a, b) => {
    const ca = [gr.x0 + ((a[0] % gr.nx) + 0.5) * CELL_M, gr.z0 + (Math.floor(a[0] / gr.nx) + 0.5) * CELL_M];
    const cb = [gr.x0 + ((b[0] % gr.nx) + 0.5) * CELL_M, gr.z0 + (Math.floor(b[0] / gr.nx) + 0.5) * CELL_M];
    return Math.hypot(ca[0] - ctr[0] + 60, ca[1] - ctr[1]) - Math.hypot(cb[0] - ctr[0] + 60, cb[1] - ctr[1]);
  });
  const pick = cands[0];
  if (!pick) return { pos: new THREE.Vector3(ctr[0] * M, (groundY(gr, ctr[0], ctr[1]) ?? 0), ctr[1] * M), dir: new THREE.Vector3(1, 0, 0) };
  const [id, fx, fz] = pick;
  const x = gr.x0 + ((id % gr.nx) + 0.5) * CELL_M, z = gr.z0 + (Math.floor(id / gr.nx) + 0.5) * CELL_M;
  // 沿著林緣（垂直於樹林方向）走
  return { pos: new THREE.Vector3(x * M, gr.h[id], z * M), dir: new THREE.Vector3(-fz, 0, fx).normalize() };
}

export function Muntjac() {
  const outer = useRef<THREE.Group>(null);
  const inner = useRef<THREE.Group>(null);
  const neck = useRef<THREE.Group>(null);
  const legs = useRef<Array<THREE.Object3D | null>>([]);
  const spot = useMemo(muntjacSpot, []);
  const pres = usePresence('muntjac', inner, outer);

  useFrame(({ clock }) => {
    if (pres.current <= 0.005 || !outer.current) return;
    const t = clock.elapsedTime;
    // 12 秒一輪：走 3 秒 → 吃草 3 秒 → 走回來 3 秒 → 吃草 3 秒
    const c = t % 12;
    const walking = c < 3 || (c >= 6 && c < 9);
    const along = c < 3 ? c / 3 : c < 6 ? 1 : c < 9 ? 1 - (c - 6) / 3 : 0;
    const x = spot.pos.x + spot.dir.x * (along - 0.5) * 1.6;
    const z = spot.pos.z + spot.dir.z * (along - 0.5) * 1.6;
    outer.current.position.set(x, groundAt(x, z) ?? spot.pos.y, z);
    const back = c >= 6 && c < 12;
    outer.current.rotation.y = headingOf(spot.dir.x * (back ? -1 : 1), spot.dir.z * (back ? -1 : 1)) + (walking ? 0 : 0.5);
    // 吃草：低頭、頭上下點動；走路：抬頭、腳前後擺
    if (neck.current) neck.current.rotation.x = walking ? -0.15 : 1.05 + Math.sin(t * 6.5) * 0.16;
    legs.current.forEach((l, i) => { if (l) l.rotation.x = walking ? Math.sin(t * 9 + (i % 2) * Math.PI) * 0.45 : 0; });
  });

  return (
    <group ref={outer}>
      <group ref={inner}>
        <group scale={ANIMAL_SCALE}>
        <Blob size={0.7} />
        <Q p={[0, 0.38, -0.02]} s={[0.16, 0.15, 0.24]} c="#B0683C" />
        <Q p={[0, 0.33, 0]} s={[0.12, 0.1, 0.19]} c="#D8A070" />
        <Q p={[0, 0.43, -0.25]} s={[0.05, 0.06, 0.04]} c="#FFF6EA" />
        {[[-0.08, 0.13], [0.08, 0.13], [-0.08, -0.13], [0.08, -0.13]].map(([x, z], i) => (
          <group key={i} position={[x, 0.3, z]} ref={(o) => { legs.current[i] = o; }}>
            <Q geo={CAPSULE} p={[0, -0.13, 0]} s={[0.07, 0.12, 0.07]} c="#7A4526" />
          </group>
        ))}
        {/* 脖子＋大頭（以肩膀為轉軸，低頭吃草） */}
        <group ref={neck} position={[0, 0.44, 0.16]}>
          <Q geo={CAPSULE} p={[0, 0.07, 0.03]} s={[0.1, 0.08, 0.1]} c="#B0683C" />
          <Q p={[0, 0.2, 0.1]} s={[0.14, 0.13, 0.15]} c="#B8703F" />
          <Q p={[0, 0.16, 0.23]} s={[0.07, 0.06, 0.07]} c="#E3B88E" />
          <Q p={[0, 0.175, 0.3]} s={0.022} c="#2B1E18" />
          <Eyes x={0.07} y={0.23} z={0.21} size={0.03} tilt={0.45} />
          <Q p={[-0.12, 0.3, 0.05]} s={[0.07, 0.04, 0.035]} r={[0, 0, 0.5]} c="#9A5A32" />
          <Q p={[0.12, 0.3, 0.05]} s={[0.07, 0.04, 0.035]} r={[0, 0, -0.5]} c="#9A5A32" />
          {/* 兩根迷你短角 */}
          <Q geo={CAPSULE} p={[-0.04, 0.35, 0.08]} s={[0.025, 0.05, 0.025]} r={[-0.2, 0, 0.25]} c="#4A3426" />
          <Q geo={CAPSULE} p={[0.04, 0.35, 0.08]} s={[0.025, 0.05, 0.025]} r={[-0.2, 0, -0.25]} c="#4A3426" />
        </group>
        </group>
      </group>
    </group>
  );
}

// ======================= 台灣野兔 =======================
// 大草原上繞橢圓一跳一跳：|sin(5t)| 就是一個接一個的拋物線小弧；跳 6 下休息一下
const HOP_TIME = (6 * Math.PI) / 5; // 6 個 |sin(5t)| 半週期
const REST = 1.4;

function hopPoint(center: THREE.Vector3, rx: number, rz: number, phase: number, t: number, out: THREE.Vector3) {
  const cyc = HOP_TIME + REST;
  const n = Math.floor(t / cyc), c = t - n * cyc;
  const inHop = c < HOP_TIME;
  const prog = n + (inHop ? c / HOP_TIME : 1);
  const a = phase + prog * 0.42;
  out.set(center.x + Math.cos(a) * rx, 0, center.z + Math.sin(a) * rz);
  const hop = inHop ? Math.abs(Math.sin(c * 5)) : 0; // 用週期內的時間：起跳、落地都是 0，不會瞬移（獨立審查）
  return { a, hop, inHop };
}

/** follow＝這一隻是鏡頭跟隨的那隻（第二隻不寫座標） */
export function Hare({ phase = 0, rx = 4.2, rz = 3, follow = true }: { phase?: number; rx?: number; rz?: number; follow?: boolean }) {
  const outer = useRef<THREE.Group>(null);
  const inner = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const ears = useRef<THREE.Group>(null);
  const center = useMemo(() => {
    const a = campus.areas.find((x) => x.name === '大草原');
    const c = a ? centroid(a.poly) : ([-155, 19] as P2);
    return new THREE.Vector3(c[0] * M, 0, c[1] * M);
  }, []);
  const noFocus = useRef<THREE.Object3D>(null);
  const pres = usePresence('hare', inner, follow ? outer : noFocus);
  const p = useMemo(() => new THREE.Vector3(), []);

  useFrame(({ clock }) => {
    if (pres.current <= 0.005 || !outer.current) return;
    const t = clock.elapsedTime + phase * 3;
    const { a, hop, inHop } = hopPoint(center, rx, rz, phase, t, p);
    const y = groundAt(p.x, p.z) ?? 0;
    outer.current.position.set(p.x, y + hop * 0.34 * ANIMAL_SCALE, p.z);
    outer.current.rotation.y = headingOf(-Math.sin(a) * rx, Math.cos(a) * rz);
    if (bodyRef.current) {
      // 著地瞬間壓扁一點、空中拉長一點
      const squash = inHop ? 1 + (hop - 0.5) * 0.18 : 1;
      bodyRef.current.scale.set(1 / Math.sqrt(squash), squash, 1);
      bodyRef.current.rotation.x = inHop ? -Math.cos(t * 5) * Math.sign(Math.sin(t * 5)) * 0.25 : 0;
    }
    if (ears.current) ears.current.rotation.x = inHop ? -0.35 - hop * 0.35 : -0.08 + Math.sin(t * 2) * 0.05;
  });

  return (
    <group ref={outer}>
      <group ref={inner}>
        <group scale={ANIMAL_SCALE}>
        <Blob size={0.42} />
        <group ref={bodyRef}>
          <Q p={[0, 0.13, -0.03]} s={[0.12, 0.11, 0.15]} c="#A08A70" />
          <Q p={[0, 0.1, 0]} s={[0.09, 0.07, 0.11]} c="#E8DCC8" />
          <Q p={[0, 0.25, 0.11]} s={[0.12, 0.11, 0.11]} c="#A8927A" />
          <Q p={[0, 0.21, 0.2]} s={[0.055, 0.04, 0.04]} c="#F2E6D6" />
          <Q p={[0, 0.23, 0.225]} s={0.015} c="#E89AA0" />
          <Eyes x={0.06} y={0.27} z={0.19} size={0.024} tilt={0.4} />
          {/* 兩片長耳朵（粉紅內耳） */}
          <group ref={ears} position={[0, 0.33, 0.08]}>
            {[-1, 1].map((sd) => (
              <group key={sd} rotation={[0, 0, -sd * 0.12]}>
                <Q p={[sd * 0.045, 0.12, 0]} s={[0.035, 0.13, 0.022]} c="#98826A" />
                <Q p={[sd * 0.045, 0.12, 0.012]} s={[0.02, 0.1, 0.012]} c="#EBB2B0" />
              </group>
            ))}
          </group>
          <Q p={[0, 0.16, -0.18]} s={0.045} c="#FBF8F2" />
          {[[-0.06, 0.07], [0.06, 0.07], [-0.07, -0.08], [0.07, -0.08]].map(([x, z], i) => (
            <Q key={i} p={[x, 0.03, z]} s={[0.035, 0.025, i > 1 ? 0.07 : 0.05]} c="#8C7660" />
          ))}
        </group>
        </group>
      </group>
    </group>
  );
}
