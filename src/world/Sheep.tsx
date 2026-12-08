// 小羊拍照區（2026-12-08 使用者：主環道旁草皮上的白色小羊雕塑，Google 地圖 23.9537066, 120.9318010）。
// 照片：草坪上兩小群白色小羊，圓滾滾的身體、大耳朵往兩側翹、短短的角，腳下一小塊黃土。微縮模型裡放大約 2.5 倍才看得到。

import { useMemo } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CLAY, M } from '../lib/config';
import { SHEEP, SHEEP_SPOT } from './campusExtras';
import { getGrid, groundY } from './grid';

const K = M * 2.5; // 1 公尺 → 場景單位（含放大）

function sheepGeometry() {
  const parts: THREE.BufferGeometry[] = [];
  const add = (g: THREE.BufferGeometry, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0) => {
    g.scale(sx, sy, sz);
    g.rotateX(rx);
    g.rotateZ(rz);
    g.translate(x * K, y * K, z * K);
    parts.push(g.toNonIndexed());
  };
  const ball = (r: number) => new THREE.SphereGeometry(r * K, 18, 12);
  add(ball(0.5), 0, 0.62, -0.08, 0.95, 0.85, 1.2); // 身體
  add(ball(0.3), 0, 0.98, 0.42, 1, 1, 1.05); // 頭
  for (const s of [-1, 1]) {
    add(ball(0.14), s * 0.33, 1.08, 0.38, 1.5, 0.55, 0.8, 0, s * -0.35); // 往兩側翹的大耳朵
    add(new THREE.ConeGeometry(0.05 * K, 0.16 * K, 8), s * 0.13, 1.27, 0.36, 1, 1, 1, -0.3, s * -0.4); // 短角
  }
  for (const [lx, lz] of [[-0.24, 0.28], [0.24, 0.28], [-0.24, -0.38], [0.24, -0.38]]) {
    const leg = new THREE.CylinderGeometry(0.09 * K, 0.1 * K, 0.4 * K, 10);
    add(leg, lx, 0.2, lz);
  }
  add(ball(0.08), 0, 0.72, -0.62); // 小尾巴
  return mergeGeometries(parts.map((p) => { p.deleteAttribute('uv'); return p; }))!;
}

export function Sheep() {
  const built = useMemo(() => {
    const g = getGrid();
    const geo = sheepGeometry();
    const dirt = new THREE.CircleGeometry(0.75 * K, 20).rotateX(-Math.PI / 2);
    const list = SHEEP.map((s) => {
      const x = SHEEP_SPOT[0] + s.x, z = SHEEP_SPOT[1] + s.z;
      const y = groundY(g, x, z) ?? 0;
      return { pos: [x * M, y, z * M] as [number, number, number], rot: s.rot, s: s.s };
    });
    return {
      geo, dirt, list,
      mat: new THREE.MeshStandardMaterial({ color: '#F5F3EE', ...CLAY }),
      dirtMat: new THREE.MeshStandardMaterial({ color: '#C9A877', ...CLAY, polygonOffset: true, polygonOffsetFactor: -2 }),
    };
  }, []);
  return (
    <group>
      {built.list.map((s, i) => (
        <group key={i} position={s.pos} rotation={[0, s.rot, 0]} scale={s.s}>
          <mesh geometry={built.dirt} material={built.dirtMat} position={[0, 0.012, 0]} receiveShadow />
          <mesh geometry={built.geo} material={built.mat} castShadow receiveShadow />
        </group>
      ))}
    </group>
  );
}
