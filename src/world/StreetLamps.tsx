// 路燈（照參考圖）：深梅紫色的維多利亞式燈柱——階梯底座、細燈柱、中段飾環、托盤、上寬下窄的方形玻璃燈籠、
// 尖頂＋小圓球。燈籠白天是奶白色玻璃，夜晚自發光暖黃＋柔和光暈。
//  - 不用 PointLight（每盞一個光源會拖垮效能）：燈身、玻璃各一個 InstancedMesh，光暈一個 Points ＝ 3 個 draw call
//  - 只有鏡頭拉近時才出現（鳥瞰時只看得到建築與樹）：看鏡頭到注視點的距離，有緩衝區不會一直閃
//  - 位置（2026-12-08 使用者：路燈只有大樓周遭、機車道、圖書館前）：
//    夜裡亮燈的大樓（NIGHT_LIT）周圍的車道每 24 公尺一盞（左右交錯）、步道與廣場每 18 公尺一盞；
//    機車道整條都有；圖書館前的緩坡廣場兩側各一排；田徑場（體育場）外圍一圈。
//    同一天：除了進校門那段放在路中間（分隔島），其他都在道路兩側、左右交錯；燈不要太亮
//  - 分區與 22:00 深夜節能（2026-12-09 使用者，StreetlightSystem；規則在 campusLights.ts 的 lampOn）：
//    每盞標 zone（dorm 宿舍區／scooter_lane 機車道／cafeteria 學生餐廳／library_main_road 主環道／library_door 圖書館正門／general 其他）。
//    17:30～22:00 全亮 #FFCC66；22:00～05:30 宿舍、機車道、餐廳、圖書館正門全亮，主環道每 3 盞留 1 盞，其他全關。
//    燈泡（玻璃燈籠）全校一個 InstancedMesh：亮不亮只改那一盞的 instanceColor（亮＝琥珀、關＝暗灰 #334155），光暈 Points 同樣只改頂點色
//  - 2000K 高壓鈉燈＋生態減壓低照度（2026-12-09 使用者）：燈芯琥珀橘 #FF8E1C（自發光 0.75）、燈罩內深琥珀 #E66C00；
//    光暈半徑縮小 40%、透明度 0.18（光收在路面、不往天空和樹冠散）；每盞亮著的燈正下方地面一圈琥珀色小光圈
//    （#FF9A2E、中心透明度 0.22、邊緣淡出；全部一個 InstancedMesh、不用光源也不算陰影）。22:00 節能後主環道就是一格一格的小光圈

import { libAt } from './librarySunkenData';
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { campus } from '../data/types';
import { BUILDING_EXAG, M } from '../lib/config';
import { bbox, pointInPoly, type P2 } from '../lib/geo';
import { live } from '../state/store';
import { C, CAFE_ROAD, cellOf, getGrid, groundY } from './grid';
import { GATE_CLEAR } from './CampusGate';
import { MOTO_RAMP_POLY, SEISMIC_POLY, stadium, STAR_PLAZA_POLY, TRACK, TRI_POLY } from './spotsHidden';
import { NIGHT_LIT } from './buildingGeometry';
import { GYM_CLEAR } from './gym';
import { HUT_NO_LAMP } from './coffeeHutData';
import { SLOPE_ART_CLEAR } from './SlopeArt';
import { CARPORTS, DORM_LANE_CLEAR, LOTS, parkingRows, rowQuad } from './parking';
import { carEdge, polyDist, roadWidth } from './roadNet';
import { LIB_CARPORT } from './SolarCarport';
import { domeSpot } from './LibraryDome';
import { glowTexture } from './materials';
import { skyNow } from './skyNow';
import { campusLightsAt, lampOn, type CampusLights, type LampZone } from './campusLights';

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

export interface Lamp { p: THREE.Vector3; zone: LampZone; /** 同一區裡的編號（主環道每 3 盞留 1 盞用） */ index: number }

/** 路燈位置（舊的呼叫端只要位置） */
export function placeLamps(): THREE.Vector3[] {
  return placeLampsZoned().map((l) => l.p);
}

export function placeLampsZoned(): Lamp[] {
  const g = getGrid();
  const boxes = campus.buildings.filter((b) => b.name && !b.generated && NIGHT_LIT.has(b.name)).map((b) => bbox(b.poly));
  const nearBuilding = (x: number, z: number, pad: number) =>
    boxes.some((b) => x > b.minX - pad && x < b.maxX + pad && z > b.minZ - pad && z < b.maxZ + pad);
  const out: THREE.Vector3[] = [];
  const zones: LampZone[] = [];
  // 分區用的範圍：宿舍四棟、學生餐廳（大樓外框往外 45／40 公尺）
  const boxOf = (names: string[], pad: number) => campus.buildings.filter((b) => names.includes(b.name ?? '')).map((b) => { const bb = bbox(b.poly); return [bb.minX - pad, bb.maxX + pad, bb.minZ - pad, bb.maxZ + pad]; });
  const dormBox = boxOf(['男生宿舍', '女生宿舍', '男研究生宿舍', '女研究生宿舍'], 45);
  const cafeBox = boxOf(['學生餐廳'], 40);
  const inBox = (bs: number[][], x: number, z: number) => bs.some(([a, b, c, d]) => x > a && x < b && z > c && z < d);
  const zoneOf = (x: number, z: number, kind?: string, name?: string): LampZone => {
    if ((name ?? '').includes('機車道')) return 'scooter_lane';
    if (inBox(dormBox, x, z)) return 'dorm';
    if (inBox(cafeBox, x, z)) return 'cafeteria';
    if (kind === 'main') return 'library_main_road';
    return 'general';
  };
  let curZone: LampZone = 'general';
  // 2026-12-22 使用者：「部分路燈在建築物內」→ 建築外牆 2 公尺、停車棚與球場頂棚 2 公尺、停車格裡、車道路面上都不放
  const [lx0, lz0, lx1, lz1] = LIB_CARPORT;
  const solid = polyDist([...campus.buildings.map((b) => b.poly as P2[]), ...GYM_CLEAR, SEISMIC_POLY, SLOPE_ART_CLEAR, ...HUT_NO_LAMP, DORM_LANE_CLEAR, ...CARPORTS.map((c) => c.q as P2[]), [[lx0, lz0], [lx1, lz0], [lx1, lz1], [lx0, lz1]], ...campus.areas.filter((a) => a.kind === 'court').map((a) => a.poly as P2[])], 4);
  const stalls = polyDist([...LOTS.map((l) => l.poly), ...parkingRows().filter((r) => r.pad).map(rowQuad)], 2);
  const free = (x: number, z: number, mid = false) => solid(x, z) > 2 && stalls(x, z) > 0.3 && (mid || carEdge(x, z) > 0.8);
  const dome = domeSpot();
  const order = { main: 0, service: 1, plaza: 2, foot: 3 } as const;
  // 進校門那段：校門（標籤位置）160 公尺內的主要道路，路燈放在路中間
  const gate = campus.labels.find((l) => l.text === '校門')?.at;
  const GATE_MID_R = 160;
  const roads = [...campus.roads].sort((a, b) => order[a.kind] - order[b.kind]);
  const cont = new Map<string, { carry: number; side: number }>();
  // 放一盞（檢查地面、建築、水、重疊）
  const tryPut = (x0: number, z0: number) => {
    // 位置卡到東西時往旁邊挪一點（最多 5 公尺），還是不行就不放
    const spot = [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3], [5, 0], [-5, 0], [0, 5], [0, -5]].map(([a, b]) => [x0 + a, z0 + b]).find(([a, b]) => free(a, b));
    if (!spot) return;
    const [x, z] = spot;
    const id = cellOf(g, x, z);
    if (id < 0 || !g.inside[id] || g.sdf[id] < 6) return;
    const cv = g.cover[id];
    if (cv === C.Building || cv === C.Water || cv === C.Court || cv === C.Track) return;
    if (out.some((p) => Math.abs(p.x - x * M) + Math.abs(p.z - z * M) < 1.3)) return;
    if (out.length < MAX_LAMPS) { out.push(new THREE.Vector3(x * M, groundY(g, x, z) ?? g.h[id], z * M)); zones.push(curZone === 'general' ? zoneOf(x, z) : curZone); }
  };
  // 圖書館前的緩坡廣場：從大門往東下到馬路的通道南北兩側各一排（夾著中間的大階梯；靠馬路那側交給馬路自己的路燈）
  // 靠大門那一對（x −303）＝圖書館正門口，深夜照樣亮
  for (const a of [13.9, 25.6]) { curZone = a < 20 ? 'library_door' : 'general'; for (const b of [-41, 41]) { const q = libAt(a, b); tryPut(q[0], q[1]); } } // 廣場兩側、草坪緣石旁（2026/10 街景）
  curZone = 'general';
  // 田徑場（體育場）外圍一圈
  { const ring = stadium(TRACK.r + TRACK.lanes * TRACK.lw + 5, 4); for (let i = 0; i < ring.length; i += 1) tryPut(ring[i][0], ring[i][1]); }
  // 學生餐廳北邊那條路（街景）：路燈只在北側人行道上一排，每 20 公尺一盞；路本身不再兩側交錯放
  const walk = campus.roads.find((r) => r.name === CAFE_ROAD.walkName);
  if (walk) {
    curZone = 'cafeteria';
    for (let s = 1; s < walk.pts.length; s++) {
      const [ax, az] = walk.pts[s - 1], [bx, bz] = walk.pts[s];
      const L = Math.hypot(bx - ax, bz - az);
      for (let d = 4; d < L; d += 20) tryPut(ax + ((bx - ax) * d) / L, az + ((bz - az) * d) / L);
    }
    curZone = 'general';
  }
  for (const r of roads) {
    if (r.name === CAFE_ROAD.name || r.name === CAFE_ROAD.walkName) continue;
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
        const half = roadWidth(r) / 2;
        const cx = ax + (bx - ax) * t, cz = az + (bz - az) * t;
        const mid = r.kind === 'main' && !!gate && Math.hypot(cx - gate[0], cz - gate[1]) < GATE_MID_R;
        // 兩側交錯；進校門那段在中間。這一側卡到建築、停車棚、別條路時：沿路前後挪 5 公尺，再不行換到對面
        let x = cx, z = cz;
        if (!mid) {
          const ex = (bx - ax) / L, ez = (bz - az) / L, off = half + 1.6;
          const at = [[side, 0], [side, 5], [side, -5], [-side, 0], [-side, 5], [-side, -5]].map(([sd, u]) => [cx + ex * u + nx * off * sd, cz + ez * u + nz * off * sd]).find(([px, pz]) => free(px, pz));
          side = -side;
          if (!at) continue;
          [x, z] = at;
        }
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
        zones.push(zoneOf(x, z, r.kind, r.name));
        if (out.length >= MAX_LAMPS) return withZones(out, zones);
      }
      carry = d - L;
    }
    cont.set(key, { carry, side });
  }
  return withZones(out, zones);
}

function withZones(ps: THREE.Vector3[], zs: LampZone[]): Lamp[] {
  const n: Partial<Record<LampZone, number>> = {};
  return ps.map((p, i) => { const zone = zs[i]; const index = n[zone] ?? 0; n[zone] = index + 1; return { p, zone, index }; });
}

export function StreetLamps() {
  const zoned = useMemo(placeLampsZoned, []);
  const lamps = useMemo(() => zoned.map((l) => l.p), [zoned]);
  const group = useRef<THREE.Group>(null);
  const frameRef = useRef<THREE.InstancedMesh>(null);
  const glassRef = useRef<THREE.InstancedMesh>(null);
  const frameGeo = useMemo(lampFrameGeometry, []);
  const glassGeo = useMemo(lampGlassGeometry, []);
  const frameMat = useMemo(() => new THREE.MeshStandardMaterial({ color: FRAME, roughness: 0.62, metalness: 0.18 }), []);
  // 燈籠玻璃：顏色＝instanceColor（亮＝暖黃、關＝暗灰）；自發光只給亮著的那幾盞（instanceColor 紅色成分夠高才發光）
  const glassMat = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#FF8E1C', emissiveIntensity: 0, roughness: 0.35 });
    m.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n#ifdef USE_INSTANCING_COLOR\ntotalEmissiveRadiance *= step(0.5, vColor.r);\n#endif');
    };
    m.customProgramCacheKey = () => 'ncnu-lamp-glass';
    return m;
  }, []);
  // 白天：奶白玻璃；夜裡亮著：燈罩深琥珀 #E66C00；熄燈：暗灰 #334155
  const LIT = useMemo(() => ({ day: new THREE.Color(GLASS), on: new THREE.Color('#E66C00'), off: new THREE.Color('#334155'), halo: new THREE.Color('#FF8E1C'), pool: new THREE.Color('#FF9A2E'), dark: new THREE.Color(0, 0, 0) }), []);
  // 地面琥珀光圈：每盞一片貼地的圓（一個 InstancedMesh）；熄燈的那盞顏色設黑＝加法混色下看不到
  const poolRef = useRef<THREE.InstancedMesh>(null);
  const poolGeo = useMemo(() => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), []);
  const poolMat = useMemo(() => new THREE.MeshBasicMaterial({ map: glowTexture(), color: '#ffffff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, fog: false }), []);

  // 光暈：每盞一個點精靈
  const halo = useMemo(() => {
    const pos = new Float32Array(lamps.length * 3);
    lamps.forEach((p, i) => { pos[i * 3] = p.x; pos[i * 3 + 1] = p.y + LANTERN_Y * U; pos[i * 3 + 2] = p.z; });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(lamps.length * 3).fill(1), 3));
    const mat = new THREE.PointsMaterial({
      size: 0.6, map: glowTexture(), color: '#ffffff', vertexColors: true, transparent: true, opacity: 0,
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
    const R = 3.6 * U * 2; // 光圈直徑（約半徑 3.6 公尺）
    lamps.forEach((p, i) => poolRef.current?.setMatrixAt(i, m.makeScale(R, 1, R).setPosition(p.x, p.y + 0.03, p.z)));
    for (const r of [frameRef.current, glassRef.current, poolRef.current]) {
      if (!r) continue;
      r.instanceMatrix.needsUpdate = true;
      r.computeBoundingSphere();
    }
  }, [lamps]);

  // 分區開關：只有「節能時段」變了才改顏色（22:00、05:30 各一次），平常不碰 GPU 資料
  const cl = useMemo(() => ({}) as CampusLights, []);
  const lastEco = useRef<string | null>(null);
  const applyZones = (eco: boolean, lit: boolean) => {
    const col = halo.geo.getAttribute('color') as THREE.BufferAttribute;
    zoned.forEach((l, i) => {
      const on = lampOn(l.zone, l.index, eco);
      glassRef.current?.setColorAt(i, !lit ? LIT.day : on ? LIT.on : LIT.off);
      poolRef.current?.setColorAt(i, on ? LIT.pool : LIT.dark);
      const c = on ? LIT.halo : LIT.dark;
      col.setXYZ(i, c.r, c.g, c.b);
    });
    col.needsUpdate = true;
    for (const r of [glassRef.current, poolRef.current]) if (r?.instanceColor) r.instanceColor.needsUpdate = true;
  };
  const shown = useRef(false);
  useFrame(() => {
    const eco = campusLightsAt(live.hour, cl).eco;
    const lit = skyNow.lamp * skyNow.lightsOn > 0.05;
    const key = `${eco}|${lit}`;
    if (key !== lastEco.current && glassRef.current) { lastEco.current = key; applyZones(eco, lit); }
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
    const on = k * skyNow.lightsOn;
    // 減壓低照度：燈芯 0.75、光暈 0.18、地面光圈中心 0.22
    glassMat.emissiveIntensity = 0.75 * on;
    halo.mat.opacity = 0.18 * on;
    poolMat.opacity = 0.22 * on;
    poolMat.visible = on > 0.02;
    halo.mat.visible = on > 0.02;
  });

  return (
    <group ref={group} visible={false}>
      <instancedMesh ref={frameRef} args={[frameGeo, frameMat, lamps.length]} />
      <instancedMesh ref={glassRef} args={[glassGeo, glassMat, lamps.length]} />
      <points geometry={halo.geo} material={halo.mat} renderOrder={2} />
      <instancedMesh ref={poolRef} args={[poolGeo, poolMat, lamps.length]} renderOrder={1} />
    </group>
  );
}
