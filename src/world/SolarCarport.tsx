// 圖書館南邊停車場的太陽能板棚架（2026-12-09 使用者：圖書館周遭照衛星圖＋街景；「有太陽能板是近 1 年新增」）。
// 街景 2026/10：灰色鋼柱撐著一大片平頂棚架，上面整片深藍色太陽能板。範圍照模型裡的汽車停車場＋機車停車場（地圖公尺）。
// 動森風：圓角柱、板子一格一格、邊框白色。

import { useMemo } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CLAY, M } from '../lib/config';
import { getGrid, groundY } from './grid';

/** 棚架範圍 [x0, z0, x1, z1]（地圖公尺） */
export const LIB_CARPORT: [number, number, number, number] = [-386, -39, -345, 17];

export function SolarCarport() {
  const meshes = useMemo(() => {
    const g = getGrid();
    const [x0, z0, x1, z1] = LIB_CARPORT;
    const K = M * 1.6;
    // 地形是斜的：棚頂照平均地面高度（照最高點算，低的那一側會浮太高）
    let top = 0, hi = -Infinity;
    const pts = [[x0, z0], [x1, z0], [x1, z1], [x0, z1], [(x0 + x1) / 2, (z0 + z1) / 2]];
    for (const [x, z] of pts) { const y = groundY(g, x, z) ?? 0; top += y / pts.length; hi = Math.max(hi, y); }
    top = Math.max(top + 2.8 * K, hi + 1.6 * K);
    const parts: Record<string, THREE.BufferGeometry[]> = { post: [], frame: [], pv: [] };
    // 柱子：每 8 公尺一排、每 10 公尺一根
    for (let x = x0 + 2; x <= x1 - 1; x += 8) for (let z = z0 + 2; z <= z1 - 1; z += 10) {
      const y = groundY(g, x, z) ?? 0;
      parts.post.push(new THREE.CylinderGeometry(0.13 * K, 0.16 * K, top - y, 10).translate(x * M, (top + y) / 2, z * M));
    }
    // 棚架：白色邊框＋橫樑，上面一格一格的太陽能板（微微傾斜往南）
    parts.frame.push(new THREE.BoxGeometry((x1 - x0 + 1) * M, 0.05, (z1 - z0 + 1) * M).translate(((x0 + x1) / 2) * M, top, ((z0 + z1) / 2) * M));
    const PW = 3.6, PD = 2.4, G = 0.35;
    for (let x = x0 + 0.3; x + PW <= x1 - 0.2; x += PW + G) for (let z = z0 + 0.3; z + PD <= z1 - 0.2; z += PD + G) {
      const geo = new THREE.BoxGeometry(PW * M, 0.025, PD * M).rotateX(0.08);
      parts.pv.push(geo.translate((x + PW / 2) * M, top + 0.05, (z + PD / 2) * M));
    }
    const color: Record<string, string> = { post: '#9EA4AB', frame: '#E8E8E4', pv: '#2E4A78' };
    return Object.entries(parts).map(([k, gs]) => ({
      geo: mergeGeometries(gs)!,
      mat: new THREE.MeshStandardMaterial({ color: color[k], ...CLAY, ...(k === 'pv' ? { roughness: 0.3, metalness: 0.35 } : {}) }),
    }));
  }, []);
  return (
    <group>
      {meshes.map((p, i) => <mesh key={i} geometry={p.geo} material={p.mat} castShadow receiveShadow />)}
    </group>
  );
}
