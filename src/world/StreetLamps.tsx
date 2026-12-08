// 路燈（照參考圖）：深梅紫色的維多利亞式燈柱——階梯底座、細燈柱、中段飾環、托盤、上寬下窄的方形玻璃燈籠、
// 尖頂＋小圓球。燈籠白天是奶白色玻璃，夜晚自發光暖黃＋柔和光暈。
//  - 不用 PointLight（每盞一個光源會拖垮效能）：燈身、玻璃各一個 InstancedMesh，光暈一個 Points ＝ 3 個 draw call
//  - 只有鏡頭拉近時才出現（鳥瞰時只看得到建築與樹）：看鏡頭到注視點的距離，有緩衝區不會一直閃
//  - 位置（2026-12-08 使用者：路燈只有大樓周遭、機車道、圖書館前）：
//    夜裡亮燈的大樓（NIGHT_LIT）周圍的車道每 24 公尺一盞（左右交錯）、步道與廣場每 18 公尺一盞；
//    機車道整條都有；圖書館前的緩坡廣場兩側各一排；田徑場（體育場）外圍一圈。
//    同一天：除了進校門那段放在路中間（分隔島），其他都在道路兩側、左右交錯；燈不要太亮

import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { campus } from '../data/types';
import { BUILDING_EXAG, M } from '../lib/config';
import { bbox, pointInPoly } from '../lib/geo';
import { live } from '../state/store';
import { C, cellOf, getGrid, groundY } from './grid';
import { GATE_CLEAR } from './CampusGate';
import { MOTO_RAMP_POLY, stadium, STAR_PLAZA_POLY, TRACK, TRI_POLY } from './spotsHidden';
import { NIGHT_LIT } from './buildingGeometry';
import { domeSpot } from './LibraryDome';
import { glowTexture } from './materials';
import { skyNow } from './skyNow';

/** 1 公尺在路燈上＝幾個場景單位（跟建築一樣放大） */
const U = M * BUILDING_EXAG * 1.25;
const MAX_LAMPS = 280;
/** 鏡頭距離小於 SHOW 才出現、大於 HIDE 才消失 */
const SHOW = 42, HIDE = 50;
const LANTERN_Y = 4.3; // 燈籠中心（公尺）

const FRAME = '#3A2F45';
const GLASS = '#FFF4DC';

function lampFrameGeometry() {
  const parts: THREE.BufferGeometry[] = [];
  const cyl = (rt: number, rb: number, h: number, y: number, seg = 10, square = false) => {
    const g = new THREE.CylinderGeometry(rt, rb, h, square ? 4 : seg, 1);
    if (square) g.rotateY(Math.PI / 4);
    g.translate(0, y, 0);
    g.deleteAttribute('uv');
    parts.push(g);
  };
  cyl(0.34, 0.42, 0.3, 0.15); // 底座
  cyl(0.24, 0.3, 0.32, 0.46);
  cyl(0.09, 0.12, 3.0, 2.1); // 燈柱
  cyl(0.15, 0.15, 0.12, 1.35); // 中段飾環
  cyl(0.13, 0.15, 0.08, 1.48);
  cyl(0.11, 0.08, 0.22, 3.66); // 上段收口
  cyl(0.28, 0.1, 0.26, 3.86); // 托盤（上寬下窄）
  cyl(0.3, 0.3, 0.07, 4.0, 4, true); // 燈籠底板
  cyl(0.36, 0.36, 0.07, 4.63, 4, true); // 燈籠頂板
  const roof = new THREE.ConeGeometry(0.38, 0.42, 4, 1);
  roof.rotateY(Math.PI / 4);
  roof.translate(0, 4.87, 0);
  roof.deleteAttribute('uv');
  parts.push(roof);
  cyl(0.02, 0.03, 0.16, 5.12, 6); // 尖頂
  const ball = new THREE.SphereGeometry(0.075, 10, 8);
  ball.translate(0, 5.24, 0);
  ball.deleteAttribute('uv');
  parts.push(ball);
  // 燈籠四根角柱（上寬下窄，跟玻璃一樣斜）
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const post = new THREE.CylinderGeometry(0.025, 0.025, 0.6, 5, 1);
    post.deleteAttribute('uv');
    const top = new THREE.Vector3(sx * 0.215, 4.6, sz * 0.215), bot = new THREE.Vector3(sx * 0.18, 4.03, sz * 0.18);
    const mid = top.clone().add(bot).multiplyScalar(0.5);
    const dir = top.clone().sub(bot).normalize();
    post.applyMatrix4(new THREE.Matrix4().compose(mid, new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir), new THREE.Vector3(1, 1, 1)));
    parts.push(post);
  }
  const geo = mergeGeometries(parts, false)!;
  geo.scale(U, U, U);
  return geo;
}

function lampGlassGeometry() {
  const g = new THREE.CylinderGeometry(0.27, 0.2, 0.58, 4, 1);
  g.rotateY(Math.PI / 4);
  g.translate(0, LANTERN_Y, 0);
  g.deleteAttribute('uv');
  g.scale(U, U, U);
  return g;
}

export function placeLamps(): THREE.Vector3[] {
  const g = getGrid();
  const boxes = campus.buildings.filter((b) => b.name && !b.generated && NIGHT_LIT.has(b.name)).map((b) => bbox(b.poly));
  const nearBuilding = (x: number, z: number, pad: number) =>
    boxes.some((b) => x > b.minX - pad && x < b.maxX + pad && z > b.minZ - pad && z < b.maxZ + pad);
  const out: THREE.Vector3[] = [];
  const dome = domeSpot();
  const order = { main: 0, service: 1, plaza: 2, foot: 3 } as const;
  // 進校門那段：校門（標籤位置）160 公尺內的主要道路，路燈放在路中間
  const gate = campus.labels.find((l) => l.text === '校門')?.at;
  const GATE_MID_R = 160;
  const roads = [...campus.roads].sort((a, b) => order[a.kind] - order[b.kind]);
  const cont = new Map<string, { carry: number; side: number }>();
  // 放一盞（檢查地面、建築、水、重疊）
  const tryPut = (x: number, z: number) => {
    const id = cellOf(g, x, z);
    if (id < 0 || !g.inside[id] || g.sdf[id] < 6) return;
    const cv = g.cover[id];
    if (cv === C.Building || cv === C.Water || cv === C.Court || cv === C.Track) return;
    if (out.some((p) => Math.abs(p.x - x * M) + Math.abs(p.z - z * M) < 1.3)) return;
    if (out.length < MAX_LAMPS) out.push(new THREE.Vector3(x * M, groundY(g, x, z) ?? g.h[id], z * M));
  };
  // 圖書館前的緩坡廣場：從大門往東下到馬路的通道南北兩側各一排（夾著中間的大階梯；靠馬路那側交給馬路自己的路燈）
  for (const x of [-303, -290]) { tryPut(x, -139); tryPut(x, -53); }
  // 田徑場（體育場）外圍一圈
  { const ring = stadium(TRACK.r + TRACK.lanes * TRACK.lw + 5, 4); for (let i = 0; i < ring.length; i += 1) tryPut(ring[i][0], ring[i][1]); }
  for (const r of roads) {
    const car = r.kind === 'main' || r.kind === 'service';
    const step = car ? 24 : 18;
    const pad = car ? 30 : 24;
    const moto = (r.name ?? '').includes('機車道'); // 機車道：整條都有路燈
    // 同一條路在地圖資料裡常被切成很多小段：接續上一段同名道路的「左右」與間距，才會一路交錯，不會全排在同一側
    const key = r.name + '|' + r.kind;
    const prev = cont.get(key);
    let carry = prev?.carry ?? step / 2, side = prev?.side ?? 1;
    for (let s = 1; s < r.pts.length; s++) {
      const [ax, az] = r.pts[s - 1], [bx, bz] = r.pts[s];
      const L = Math.hypot(bx - ax, bz - az);
      if (L < 1e-3) continue;
      const nx = -(bz - az) / L, nz = (bx - ax) / L;
      let d = carry;
      for (; d < L; d += step) {
        const t = d / L;
        const half = car ? Math.max(r.w, 8) / 2 : r.kind === 'plaza' ? 2.1 : 1.6;
        const cx = ax + (bx - ax) * t, cz = az + (bz - az) * t;
        const mid = r.kind === 'main' && !!gate && Math.hypot(cx - gate[0], cz - gate[1]) < GATE_MID_R;
        const off = mid ? 0 : (half + 1.6) * side; // 兩側交錯；進校門那段在中間
        if (!mid) side = -side;
        const x = cx + nx * off, z = cz + nz * off;
        if (!moto && !mid && !nearBuilding(x, z, pad)) continue; // 機車道、進校門那段不限大樓周圍
        if (Math.hypot(x - dome.x, z - dome.z) < 13) continue; // 玻璃圓頂的石台上不放路燈
        if (x > -306 && x < -273 && z > -138 && z < -54) continue; // 圖資大樓門前的大階梯上不放路燈
        if (GATE_CLEAR.some(([cx, cz, r]) => Math.hypot(x - cx, z - cz) < r)) continue; // 校碑、環道大樹旁不放
        if (pointInPoly(x, z, TRI_POLY) || pointInPoly(x, z, STAR_PLAZA_POLY) || pointInPoly(x, z, MOTO_RAMP_POLY)) continue; // 三角綠地（雕像）、星空廣場裡不放
        const id = cellOf(g, x, z);
        if (id < 0 || !g.inside[id] || g.sdf[id] < 6) continue;
        const cv = g.cover[id];
        if (cv === C.Building || cv === C.Water || cv === C.Court || cv === C.Track) continue;
        if (out.some((p) => Math.abs(p.x - x * M) + Math.abs(p.z - z * M) < 1.3)) continue;
        out.push(new THREE.Vector3(x * M, groundY(g, x, z) ?? g.h[id], z * M));
        if (out.length >= MAX_LAMPS) return out;
      }
      carry = d - L;
    }
    cont.set(key, { carry, side });
  }
  return out;
}

export function StreetLamps() {
  const lamps = useMemo(placeLamps, []);
  const group = useRef<THREE.Group>(null);
  const frameRef = useRef<THREE.InstancedMesh>(null);
  const glassRef = useRef<THREE.InstancedMesh>(null);
  const frameGeo = useMemo(lampFrameGeometry, []);
  const glassGeo = useMemo(lampGlassGeometry, []);
  const frameMat = useMemo(() => new THREE.MeshStandardMaterial({ color: FRAME, roughness: 0.62, metalness: 0.18 }), []);
  const glassMat = useMemo(() => new THREE.MeshStandardMaterial({ color: GLASS, emissive: '#FFC46B', emissiveIntensity: 0, roughness: 0.35 }), []);

  // 光暈：每盞一個點精靈
  const halo = useMemo(() => {
    const pos = new Float32Array(lamps.length * 3);
    lamps.forEach((p, i) => { pos[i * 3] = p.x; pos[i * 3 + 1] = p.y + LANTERN_Y * U; pos[i * 3 + 2] = p.z; });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      size: 1.0, map: glowTexture(), color: '#ffc874', transparent: true, opacity: 0,
      depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true,
    });
    return { geo, mat };
  }, [lamps]);

  useEffect(() => {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0);
    lamps.forEach((p, i) => {
      q.setFromAxisAngle(up, (i * 0.7) % (Math.PI / 2)); // 燈籠方向稍微不同，比較自然
      m.compose(p, q, s);
      frameRef.current?.setMatrixAt(i, m);
      glassRef.current?.setMatrixAt(i, m);
    });
    for (const r of [frameRef.current, glassRef.current]) {
      if (!r) continue;
      r.instanceMatrix.needsUpdate = true;
      r.computeBoundingSphere();
    }
  }, [lamps]);

  const shown = useRef(false);
  useFrame(() => {
    const gr = group.current;
    if (!gr) return;
    if (!shown.current && live.camDist < SHOW) shown.current = true;
    else if (shown.current && live.camDist > HIDE) shown.current = false;
    // 燈柱、燈籠只在拉近時畫；夜晚的光暈（Points，一個 draw call）遠看也留著，全島鳥瞰時看得到點點燈光
    const k = skyNow.lamp;
    gr.visible = shown.current || k > 0.02;
    if (frameRef.current) frameRef.current.visible = shown.current;
    if (glassRef.current) glassRef.current.visible = shown.current;
    // 不要太亮（2026-12-08 使用者）：燈籠自發光、光暈都比原本弱
    glassMat.emissiveIntensity = 0.05 + 1.4 * k;
    halo.mat.opacity = 0.38 * k;
    halo.mat.visible = k > 0.02;
  });

  return (
    <group ref={group} visible={false}>
      <instancedMesh ref={frameRef} args={[frameGeo, frameMat, lamps.length]} />
      <instancedMesh ref={glassRef} args={[glassGeo, glassMat, lamps.length]} />
      <points geometry={halo.geo} material={halo.mat} renderOrder={2} />
    </group>
  );
}
