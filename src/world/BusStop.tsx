// 學人會館公車站（2026-12-08 使用者：暨大生回家大部分都到這裡搭車；Google 地圖：學人會館東北角、大學路旁的迴車道）。
// 迴車道內側一座候車亭（深綠屋頂、四根柱、長椅）＋一支站牌。Q 版放大約 1.6 倍。

import { useMemo } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CLAY, M } from '../lib/config';
import { BUS_STOP, SEWAGE_GATE } from './campusExtras';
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
