// 學人會館公車站（2026-12-08 使用者：暨大生回家大部分都到這裡搭車；Google 地圖：學人會館東北角、大學路旁的迴車道）。
// 迴車道內側一座候車亭（深綠屋頂、四根柱、長椅）＋一支站牌。Q 版放大約 1.6 倍。

import { useMemo } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CLAY, M } from '../lib/config';
import { BUS_STOP, SEWAGE_GATE } from './campusExtras';
import { FLOOR_H, getBuildings, MGMT_SIGN } from './buildingGeometry';
import { getGrid, groundY } from './grid';

const K = M * 1.6;

export function BusStop() {
  const built = useMemo(() => {
    const g = getGrid();
    const y = groundY(g, BUS_STOP.x, BUS_STOP.z) ?? 0;
    const box = (w: number, h: number, d: number, x: number, yy: number, z: number) => new THREE.BoxGeometry(w * K, h * K, d * K).translate(x * K, yy * K, z * K);
    const cyl = (r: number, h: number, x: number, yy: number, z: number) => new THREE.CylinderGeometry(r * K, r * K, h * K, 8).translate(x * K, yy * K, z * K);
    // 局部座標：x＝沿路、z＝往路那一側（正面）
    const roof = box(5.2, 0.18, 2.2, 0, 2.7, 0);
    const back = box(5.0, 1.6, 0.08, 0, 1.6, -1.0);
    const posts = mergeGeometries([cyl(0.07, 2.6, -2.4, 1.3, -0.95), cyl(0.07, 2.6, 2.4, 1.3, -0.95), cyl(0.07, 2.6, -2.4, 1.3, 0.95), cyl(0.07, 2.6, 2.4, 1.3, 0.95), cyl(0.05, 3.0, 3.4, 1.5, 0.9)])!;
    const bench = box(3.6, 0.12, 0.5, 0, 0.5, -0.6);
    const sign = new THREE.CylinderGeometry(0.42 * K, 0.42 * K, 0.06 * K, 20).rotateX(Math.PI / 2).translate(3.4 * K, 3.1 * K, 0.9 * K);
    const pad = box(6.4, 0.12, 3.2, 0, 0.06, 0);
    return {
      pos: [BUS_STOP.x * M, y, BUS_STOP.z * M] as [number, number, number],
      parts: [
        { geo: pad, color: '#D9D6CF' },
        { geo: roof, color: '#2F6B4F' },
        { geo: back, color: '#BFD8E0' },
        { geo: posts, color: '#E9ECEF' },
        { geo: bench, color: '#9A6B48' },
        { geo: sign, color: '#2E62B0' },
      ].map((p) => ({ geo: p.geo, mat: new THREE.MeshStandardMaterial({ color: p.color, ...CLAY }) })),
    };
  }, []);
  return (
    <group position={built.pos} rotation={[0, BUS_STOP.yaw, 0]}>
      {built.parts.map((p, i) => <mesh key={i} geometry={p.geo} material={p.mat} castShadow receiveShadow />)}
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
