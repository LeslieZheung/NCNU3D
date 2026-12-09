// 學人會館公車站（2026-12-08 使用者：暨大生回家大部分都到這裡搭車；Google 地圖：學人會館東北角、大學路旁的迴車道）。
// 2026-12-09 使用者附三張照片：「右側有屋簷就是等公車地方」——學人會館（四層樓）東端接一排一層樓長廊：
// 細柱撐著的平屋頂、暗紅色屋簷邊、後面一格一格深色格柵，前面一排矮綠籬與小桌；最北端一間白色百葉外牆的小門廳（玻璃門）。
// 長廊面向迴車道；迴車道中間一塊草地，上面一支高高的雙燈頭燈柱。站牌立在長廊前。座標：地圖公尺（x 東、z 南），Q 版放大約 1.6 倍。

import { useMemo } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CLAY, M } from '../lib/config';
import { BUS_STOP, SEWAGE_GATE } from './campusExtras';
import { FLOOR_H, getBuildings, MGMT_SIGN } from './buildingGeometry';
import { MOTO_GUARD } from './CampusGate';
import { getGrid, groundY } from './grid';

const K = M * 1.6;

export function BusStop() {
  const built = useMemo(() => {
    const g = getGrid();
    const parts: Record<string, THREE.BufferGeometry[]> = {};
    const put = (k: string, geo: THREE.BufferGeometry) => (parts[k] ??= []).push(geo);
    const gy = (x: number, z: number) => groundY(g, x, z) ?? 0;
    // 地圖公尺的方塊：中心 (x, z)、東西半寬 hx、南北半長 hz、從離地 y0 到 y1（Q 版公尺）；底下一律埋進地面
    const box = (k: string, x: number, z: number, hx: number, hz: number, y0: number, y1: number, yb = gy(x, z)) => {
      const b0 = y0 <= 0 ? yb - 0.3 : yb + y0 * K, b1 = yb + y1 * K;
      put(k, new THREE.BoxGeometry(hx * 2 * M, b1 - b0, hz * 2 * M).translate(x * M, (b0 + b1) / 2, z * M));
    };
    const post = (k: string, x: number, z: number, r: number, h: number, yb = gy(x, z)) => put(k, new THREE.CylinderGeometry(r * K, r * K, h * K, 8).translate(x * M, yb + (h * K) / 2, z * M));

    // 候車長廊：x 511～518、z 125～139（面向東邊的迴車道），一層樓高 3.2
    const yb = gy(515, 132);
    const L0 = 125, L1 = 139.5, WX = 511.5, FX = 518.6;
    box('floor', (WX + FX) / 2 + 0.6, (L0 + L1) / 2, (FX - WX) / 2 + 0.8, (L1 - L0) / 2, 0, 0.12, yb);
    box('lattice', WX + 0.3, (L0 + L1) / 2, 0.25, (L1 - L0) / 2, 0, 3.1, yb); // 後牆：深色格柵
    for (let z = L0 + 0.8; z < L1 - 0.5; z += 2.4) box('latticeLine', WX + 0.6, z, 0.06, 0.05, 0.2, 3.0, yb);
    for (let z = L0 + 0.4; z <= L1 - 0.3; z += 3.4) post('pillar', FX, z, 0.13, 3.2, yb); // 前排細柱
    box('roof', (WX + FX) / 2 + 0.4, (L0 + L1) / 2, (FX - WX) / 2 + 1.1, (L1 - L0) / 2 + 0.4, 3.2, 3.42, yb);
    box('fascia', FX + 1.45, (L0 + L1) / 2, 0.08, (L1 - L0) / 2 + 0.4, 3.12, 3.46, yb); // 暗紅屋簷邊
    for (let z = L0 + 1; z < L1 - 1; z += 1.6) box('hedge', FX + 2.6, z, 0.7, 0.75, 0, 0.75); // 矮綠籬
    box('bench', WX + 1.6, L0 + 5, 0.35, 2.2, 0.35, 0.55, yb);
    box('bench', WX + 1.6, L1 - 4, 0.35, 2.0, 0.35, 0.55, yb);
    // 北端白色百葉門廳：x 512～522、z 116～124.5，平屋頂薄薄伸出
    const hb = gy(517, 120);
    box('white', 517, 120.3, 4.6, 4.2, 0, 3.4, hb);
    box('whiteRoof', 517, 120.3, 5.0, 4.6, 3.4, 3.62, hb);
    for (let z = 117; z < 124; z += 0.55) box('louver', 521.7, z, 0.06, 0.1, 0.3, 3.3, hb); // 東面直條百葉
    box('door', 521.68, 120.6, 0.05, 1.5, 0.05, 2.5, hb); // 玻璃門
    box('doorFrame', 521.66, 120.6, 0.04, 1.75, 2.5, 2.75, hb);
    // 站牌：長廊前、靠迴車道
    post('pillar', BUS_STOP.x + 3.4, BUS_STOP.z, 0.05, 3.0);
    put('sign', new THREE.CylinderGeometry(0.42 * K, 0.42 * K, 0.06 * K, 20).rotateZ(Math.PI / 2).translate((BUS_STOP.x + 3.4) * M, gy(BUS_STOP.x + 3.4, BUS_STOP.z) + 3.1 * K, BUS_STOP.z * M));
    // 迴車道中間的草地島＋高燈柱（灰色鋼架、兩個圓燈頭）
    const ix = 536, iz = 128, iy = gy(ix, iz);
    put('grass', new THREE.CylinderGeometry(5.2 * M, 5.6 * M, 0.08, 24).translate(ix * M, iy + 0.03, iz * M));
    put('curb', new THREE.CylinderGeometry(5.7 * M, 5.8 * M, 0.06, 24).translate(ix * M, iy + 0.01, iz * M));
    for (const dx of [-0.18, 0.18]) post('steel', ix + 2 + dx, iz, 0.06, 7.2, iy);
    for (let y = 0.8; y < 7; y += 1.2) put('steel', new THREE.BoxGeometry(0.5 * M, 0.06 * K, 0.06 * K).translate((ix + 2) * M, iy + y * K, iz * M));
    for (const dz of [-0.7, 0.7]) {
      put('steel', new THREE.BoxGeometry(0.06 * K, 0.06 * K, 0.9 * M).translate((ix + 2) * M, iy + 6.6 * K, (iz + dz / 2) * M));
      put('lamp', new THREE.SphereGeometry(0.28 * K, 12, 8).translate((ix + 2) * M, iy + 6.6 * K, (iz + dz) * M));
    }
    const colors: Record<string, string> = {
      floor: '#CFCBC3', lattice: '#3B3F45', latticeLine: '#5A5F66', pillar: '#E6E6E2', roof: '#D9D9D4', fascia: '#8E3B34',
      hedge: '#4E8F3E', bench: '#6E5A48', white: '#F1F1EE', whiteRoof: '#E2E2DD', louver: '#D3D5D6', door: '#3A4654', doorFrame: '#9AA0A6',
      sign: '#2E62B0', grass: '#6FB45A', curb: '#D9D6CF', steel: '#B8BEC4', lamp: '#F4F1E6',
    };
    return Object.entries(parts).map(([k, gs]) => ({ geo: mergeGeometries(gs)!, mat: new THREE.MeshStandardMaterial({ color: colors[k], ...CLAY }) }));
  }, []);
  return (
    <group>
      {built.map((p, i) => <mesh key={i} geometry={p.geo} material={p.mat} castShadow receiveShadow />)}
    </group>
  );
}

/** 污水處理廠前的閘門：兩根方柱＋一道橫跨道路的灰色鐵柵門（直條） */
export function SewageGate() {
  const built = useMemo(() => {
    const g = getGrid();
    const y = groundY(g, SEWAGE_GATE.x, SEWAGE_GATE.z) ?? 0;
    const [dx, dz] = SEWAGE_GATE.dir;
    const yaw = Math.atan2(dx, dz); // 局部 +z＝沿路，局部 x＝橫跨道路
    const parts: THREE.BufferGeometry[] = [];
    const box = (w: number, h: number, d: number, x: number, yy: number, z: number) => parts.push(new THREE.BoxGeometry(w * K, h * K, d * K).translate(x * K, yy * K, z * K));
    for (const sx of [-3.4, 3.4]) box(0.45, 2.2, 0.45, sx, 1.1, 0);
    box(6.4, 0.1, 0.1, 0, 1.75, 0);
    box(6.4, 0.1, 0.1, 0, 0.25, 0);
    for (let i = 0; i <= 20; i++) box(0.05, 1.5, 0.05, -3.1 + i * 0.31, 1.0, 0);
    return { pos: [SEWAGE_GATE.x * M, y, SEWAGE_GATE.z * M] as [number, number, number], yaw, geo: mergeGeometries(parts)!, mat: new THREE.MeshStandardMaterial({ color: '#8E959C', ...CLAY, metalness: 0.3, roughness: 0.5 }) };
  }, []);
  return <mesh geometry={built.geo} material={built.mat} position={built.pos} rotation={[0, built.yaw, 0]} castShadow />;
}

function textTex(lines: Array<{ t: string; font: string; color: string; y: number }>, w: number, h: number, bg?: string) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d')!;
  if (bg) { ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h); }
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const l of lines) { ctx.font = l.font; ctx.fillStyle = l.color; ctx.fillText(l.t, w / 2, l.y, w * 0.94); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/**
 * 學生活動中心靠學生餐廳、大學路那一側的入口（2026-12-08 使用者附照片）：
 * 一樓米色石材牆上一道拱形穿堂、上面紅磚牆掛「學生活動中心 Student Activity Center」；
 * 門前右手邊一座灰色石碑刻金字「學生活動中心」。
 */
const SAC_AT: [number, number] = [-262, 144.6]; // 北面（朝大學路）牆上，靠西（學生餐廳那側）
const SAC_N: [number, number] = [0.069, -0.998]; // 朝外（北）
export function SacEntrance() {
  const built = useMemo(() => {
    const g = getGrid();
    const y = groundY(g, SAC_AT[0], SAC_AT[1]) ?? 0;
    const K2 = M * 1.3;
    const yaw = Math.atan2(SAC_N[0], SAC_N[1]);
    const beige = new THREE.MeshStandardMaterial({ color: '#E8DCC2', ...CLAY });
    const dark = new THREE.MeshStandardMaterial({ color: '#3B3A3A', ...CLAY });
    const grey = new THREE.MeshStandardMaterial({ color: '#9A9894', ...CLAY });
    const H1 = FLOOR_H * 1.05;
    // 局部：x＝沿牆，z＝朝外，y 往上
    const surround = new THREE.BoxGeometry(9 * K2, H1, 0.9 * K2).translate(0, H1 / 2, 0.45 * K2);
    const archShape = new THREE.Shape();
    const aw = 2.4 * K2, ah = H1 * 0.62;
    archShape.moveTo(-aw, 0); archShape.lineTo(aw, 0); archShape.lineTo(aw, ah); archShape.absarc(0, ah, aw, 0, Math.PI, false); archShape.lineTo(-aw, 0);
    const arch = new THREE.ShapeGeometry(archShape, 16).translate(0, 0.01, 0.9 * K2 + 0.004);
    const archRim = new THREE.ShapeGeometry((() => { const sh = new THREE.Shape(); const r = aw + 0.35 * K2; sh.moveTo(-r, 0); sh.lineTo(r, 0); sh.lineTo(r, ah); sh.absarc(0, ah, r, 0, Math.PI, false); sh.lineTo(-r, 0); return sh; })(), 16).translate(0, 0.01, 0.9 * K2 + 0.002);
    const signTex = textTex([
      { t: '學生活動中心', font: '700 120px "Noto Serif TC", "PMingLiU", serif', color: '#7A5A2A', y: 95 },
      { t: 'Student Activity Center', font: '600 64px Georgia, serif', color: '#2E2A26', y: 200 },
    ], 1024, 256);
    const sign = new THREE.PlaneGeometry(6.4 * K2, 1.6 * K2).translate(0, H1 + 0.9 * K2, 0.9 * K2 + 0.01);
    // 門前右手邊的石碑（低台座＋灰色長方碑＋金字）
    const sx = 7.5 * K2, sz = 7 * K2;
    const base = new THREE.BoxGeometry(6 * K2, 0.35 * K2, 2 * K2).translate(sx, 0.17 * K2, sz);
    const stone = new THREE.BoxGeometry(5.2 * K2, 1.7 * K2, 1.2 * K2).translate(sx, 0.35 * K2 + 0.85 * K2, sz);
    const stoneTex = textTex([{ t: '學生活動中心', font: '700 130px "Noto Serif TC", "PMingLiU", serif', color: '#D9B24C', y: 128 }], 1024, 256);
    const stoneText = new THREE.PlaneGeometry(4.6 * K2, 1.15 * K2).translate(sx, 0.35 * K2 + 0.9 * K2, sz + 0.6 * K2 + 0.005);
    const mk = (map: THREE.Texture) => new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 });
    return {
      pos: [(SAC_AT[0] + SAC_N[0] * 0.3) * M, y, (SAC_AT[1] + SAC_N[1] * 0.3) * M] as [number, number, number], yaw,
      meshes: [
        { geo: surround, mat: beige }, { geo: archRim, mat: new THREE.MeshStandardMaterial({ color: '#CFC2A6', ...CLAY }) }, { geo: arch, mat: dark },
        { geo: sign, mat: mk(signTex) }, { geo: base, mat: grey }, { geo: stone, mat: grey }, { geo: stoneText, mat: mk(stoneTex) },
      ],
    };
  }, []);
  return (
    <group position={built.pos} rotation={[0, built.yaw, 0]}>
      {built.meshes.map((m, i) => <mesh key={i} geometry={m.geo} material={m.mat} castShadow receiveShadow />)}
    </group>
  );
}

/** 管理學院正門橫樑上的藍字「管理學院 College of Management」（照片） */
export function MgmtSign() {
  const built = useMemo(() => {
    getBuildings();
    const sgn = MGMT_SIGN;
    if (!sgn) return null;
    const tex = textTex([
      { t: '管 理 學 院', font: '700 150px "Noto Serif TC", "PMingLiU", serif', color: '#1F3F8F', y: 120 },
      { t: 'College of Management', font: '600 58px Georgia, serif', color: '#1F3F8F', y: 228 },
    ], 1024, 280);
    return {
      geo: new THREE.PlaneGeometry(sgn.h * 1024 / 280 * 0.95, sgn.h * 0.95),
      mat: new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 }),
      pos: sgn.pos, yaw: sgn.yaw,
    };
  }, []);
  if (!built) return null;
  return <mesh geometry={built.geo} material={built.mat} position={built.pos} rotation={[0, built.yaw, 0]} />;
}

/**
 * 桃米警衛室（2026-12-08 使用者附 Google 街景 2024/7）：一層樓白牆小屋、深灰瓦雙坡屋頂、牆腳一圈暗紅磁磚，
 * 正面一道綠色木格棚架，門口幾階台階，路邊兩塊黃色塑膠路障。
 */
export function MotoGuardHouse() {
  const built = useMemo(() => {
    const g = getGrid();
    const y = groundY(g, MOTO_GUARD.x, MOTO_GUARD.z) ?? 0;
    const K3 = M * 1.5;
    const groups: Record<string, THREE.BufferGeometry[]> = { white: [], maroon: [], roof: [], green: [], dark: [], yellow: [], grey: [] };
    const box = (k: string, w: number, h: number, d: number, x: number, yy: number, z: number) => groups[k].push(new THREE.BoxGeometry(w * K3, h * K3, d * K3).translate(x * K3, yy * K3, z * K3));
    // 局部：x＝沿屋脊（平行道路）、z＝朝路（正面）
    box('white', 6, 2.8, 4, 0, 1.4 + 0.3, 0);
    box('maroon', 6.06, 0.75, 4.06, 0, 0.37 + 0.3, 0);
    box('grey', 7.2, 0.3, 6.4, 0, 0.15, 0.2); // 地坪（不伸到路面上）
    // 雙坡屋頂（屋脊沿 x）＋山牆三角
    const W = 3.3, Hr = 1.3, L = 3.6, y0 = 3.1;
    const roofGeo = new THREE.BufferGeometry();
    const v = (a: number, b: number, c: number) => [a * K3, b * K3, c * K3];
    const pos = [
      ...v(-L, y0, W), ...v(L, y0, W), ...v(L, y0 + Hr, 0), ...v(-L, y0 + Hr, 0),
      ...v(L, y0, -W), ...v(-L, y0, -W), ...v(-L, y0 + Hr, 0), ...v(L, y0 + Hr, 0),
    ];
    roofGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    roofGeo.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7, 0, 2, 1, 0, 3, 2, 4, 6, 5, 4, 7, 6]);
    roofGeo.computeVertexNormals();
    groups.roof.push(roofGeo.toNonIndexed());
    for (const sx of [-3, 3]) {
      const tri = new THREE.BufferGeometry();
      tri.setAttribute('position', new THREE.Float32BufferAttribute([...v(sx, y0, 2), ...v(sx, y0, -2), ...v(sx, y0 + Hr * 0.62, 0)], 3));
      tri.setIndex([0, 1, 2, 0, 2, 1]);
      tri.computeVertexNormals();
      groups.white.push(tri.toNonIndexed());
    }
    // 門、窗
    box('dark', 0.9, 2.0, 0.05, -0.6, 1.3, 2.03);
    box('dark', 1.6, 0.9, 0.05, 1.4, 2.0, 2.03);
    box('dark', 0.9, 0.6, 0.05, 0, 2.2, -2.03);
    // 綠色木格棚架（正面往外 2 公尺）
    for (const sx of [-2.6, 0, 2.6]) box('white', 0.18, 2.6, 0.18, sx, 1.6, 3.2);
    box('green', 6.2, 0.12, 0.2, 0, 2.95, 3.2);
    for (let i = 0; i < 9; i++) box('green', 0.12, 0.1, 1.4, -2.8 + i * 0.7, 3.05, 2.6);
    // 台階
    for (let k = 0; k < 3; k++) box('grey', 1.6, 0.18, 0.4, -0.6, 0.3 + k * 0.18 - 0.36, 2.5 + (2 - k) * 0.35);
    // 路上的黃色水馬另外在 MotoBarrier（沿著道路西側路緣）
    const colors: Record<string, string> = { white: '#F2EFE8', maroon: '#7E3A45', roof: '#4A4D52', green: '#5E9A78', dark: '#3E4650', yellow: '#F2C230', grey: '#B9B7B2' };
    const meshes = Object.entries(groups).filter(([, l]) => l.length).map(([k, l]) => ({
      geo: mergeGeometries(l.map((q) => (q.index ? q.toNonIndexed() : q)).map((q) => { q.deleteAttribute('uv'); return q; }))!,
      mat: new THREE.MeshStandardMaterial({ color: colors[k], ...CLAY, side: k === 'roof' ? THREE.DoubleSide : THREE.FrontSide }),
    }));
    return { pos: [MOTO_GUARD.x * M, y, MOTO_GUARD.z * M] as [number, number, number], meshes };
  }, []);
  return (
    <group position={built.pos} rotation={[0, MOTO_GUARD.yaw, 0]}>
      {built.meshes.map((m, i) => <mesh key={i} geometry={m.geo} material={m.mat} castShadow receiveShadow />)}
    </group>
  );
}

/**
 * 桃米警衛室前的黃色水馬（2026-12-09 使用者：「桃米坑機車道的閘門」；Google 街景 2025/3）：
 * 警衛室往上坡一點，西側（左）路緣一長排黃色塑膠水馬（橫擋路面那排不做：使用者「就做馬路」，騎士照常通過）。
 * 告示牌上的字不做（使用者：這種細節不需要）。
 * 位置照模型的機車道那一段（213,439）→（239.7,370.6）：s＝沿路往上坡公尺、v＝往東公尺。
 */
export function MotoBarrier() {
  const built = useMemo(() => {
    const g = getGrid();
    // 沿著模型的機車道（往校園方向）：警衛室在（245,280）那個彎；水馬排在西側路緣（往校園方向的左手邊）
    const P: Array<[number, number]> = [[252, 311], [252, 293], [245, 280], [226, 270], [214, 260]];
    const cum = [0];
    for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    /** 沿路 s 公尺處、往左 v 公尺（v＜0＝左）的點與路的方向 */
    const at = (s: number, v: number): { p: [number, number]; d: [number, number] } => {
      let i = 1;
      while (i < P.length - 1 && cum[i] < s) i++;
      const L = cum[i] - cum[i - 1], t = Math.max(0, Math.min(1, (s - cum[i - 1]) / L));
      const d: [number, number] = [(P[i][0] - P[i - 1][0]) / L, (P[i][1] - P[i - 1][1]) / L];
      const lft: [number, number] = [d[1], -d[0]];
      return { p: [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * t - lft[0] * v, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * t - lft[1] * v], d };
    };
    const yellow: THREE.BufferGeometry[] = [], band: THREE.BufferGeometry[] = [];
    const unit = (s: number, v: number) => {
      const { p: [x, z], d } = at(s, v);
      const y = groundY(g, x, z) ?? 0;
      const ry = Math.atan2(d[0], d[1]);
      const L = 1.5, W = 0.5, H = 0.85;
      yellow.push(new THREE.BoxGeometry(W * K, H * K, L * K).rotateY(ry).translate(x * M, y + (H / 2) * K, z * M));
      band.push(new THREE.BoxGeometry((W + 0.04) * K, 0.12 * K, (L - 0.2) * K).rotateY(ry).translate(x * M, y + 0.55 * K, z * M));
    };
    const S0 = cum[2]; // 警衛室那個彎
    for (let s = S0 - 16; s < S0 + 18; s += 1.55) unit(s, -4.4);
    for (let s = S0 - 12; s < S0 - 2; s += 1.55) unit(s, -3.8); // 下坡那段雙排
    const mat = (c: string) => new THREE.MeshStandardMaterial({ color: c, ...CLAY });
    return {
      meshes: [
        { geo: mergeGeometries(yellow)!, mat: mat('#F2BE1D') },
        { geo: mergeGeometries(band)!, mat: mat('#D99A10') },
      ],
    };
  }, []);
  return (
    <group>
      {built.meshes.map((p, i) => <mesh key={i} geometry={p.geo} material={p.mat} castShadow receiveShadow />)}
    </group>
  );
}

/**
 * 桃米路上、全家金牛店往機車道口那段的指路牌（2026-12-09 使用者：暨大學生的迷因之一；Google 街景 2026/10）：
 * 路北側一支灰色 L 形桿，橫臂伸到路上，掛兩塊牌：綠底「↑ 成功 Chenggong」、藍底「暨南大學 National Chi Nan University →」，
 * 牌面朝往西開的來車。模型的桃米路（140,702.7）→（105.1,700.1），機車道口在西端；牌子立在路口前。
 */
export const TAOMI_SIGN = { x: 125, z: 696.4 };
export function TaomiSign() {
  const built = useMemo(() => {
    const g = getGrid();
    const y = groundY(g, TAOMI_SIGN.x, TAOMI_SIGN.z) ?? 0;
    const n: [number, number] = [0.997, 0.074]; // 牌面朝東（來車方向）
    const yaw = Math.atan2(n[0], n[1]); // 局部 +z＝牌面朝向、局部 -x＝往南（伸到路上）
    const H = 5.2, ARM = 3.4, PW = 2.8, PH = 1.0;
    const pole: THREE.BufferGeometry[] = [
      new THREE.CylinderGeometry(0.11 * K, 0.13 * K, H * K, 10).translate(0, (H / 2) * K, 0),
      new THREE.CylinderGeometry(0.07 * K, 0.07 * K, ARM * K, 8).rotateZ(Math.PI / 2).translate((-ARM / 2) * K, (H - 0.25) * K, -0.12 * K),
      new THREE.CylinderGeometry(0.07 * K, 0.07 * K, ARM * K, 8).rotateZ(Math.PI / 2).translate((-ARM / 2) * K, (H - 1.4) * K, -0.12 * K),
    ];
    const cx = -ARM + PW / 2 + 0.15;
    const back = [
      new THREE.BoxGeometry(PW * K, PH * K, 0.06 * K).translate(cx * K, (H - 0.6) * K, -0.03 * K),
      new THREE.BoxGeometry(PW * K, PH * K, 0.06 * K).translate(cx * K, (H - 1.65) * K, -0.03 * K),
    ];
    const face = (bg: string, big: string, small: string) => {
      const c = document.createElement('canvas');
      c.width = 560; c.height = 200;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = bg; ctx.fillRect(0, 0, 560, 200);
      ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 8; ctx.strokeRect(10, 10, 540, 180);
      ctx.fillStyle = '#FFFFFF'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = 'bold 84px sans-serif'; ctx.fillText(big, 280, 82, 520);
      ctx.font = 'bold 34px sans-serif'; ctx.fillText(small, 280, 156, 520);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
      return t;
    };
    return {
      pos: [TAOMI_SIGN.x * M, y, TAOMI_SIGN.z * M] as [number, number, number], yaw,
      pole: mergeGeometries(pole)!, back: mergeGeometries(back)!,
      faces: [
        { tex: face('#1F7A4D', '↑  成　功', 'Chenggong'), y: (H - 0.6) * K },
        { tex: face('#1F4E9C', '暨南大學  →', 'National Chi Nan University'), y: (H - 1.65) * K },
      ],
      cx: cx * K, pw: PW * K, ph: PH * K,
    };
  }, []);
  return (
    <group position={built.pos} rotation={[0, built.yaw, 0]}>
      <mesh geometry={built.pole} castShadow><meshStandardMaterial color="#A4AAB0" {...CLAY} metalness={0.3} roughness={0.5} /></mesh>
      <mesh geometry={built.back} castShadow><meshStandardMaterial color="#9AA0A6" {...CLAY} /></mesh>
      {built.faces.map((f, i) => (
        <mesh key={i} position={[built.cx, f.y, 0.005]}>
          <planeGeometry args={[built.pw, built.ph]} />
          <meshStandardMaterial map={f.tex} {...CLAY} />
        </mesh>
      ))}
    </group>
  );
}
