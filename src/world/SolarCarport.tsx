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
/** 科院一館機車停車場的太陽能棚（2026-12-09 衛星圖：科技一館東邊一排小棚，量的） */
export const TECH_CARPORTS: Array<[number, number, number, number]> = [
  [-183, -469.4, -170, -461.7], [-170, -471, -157.2, -464.6], [-157.2, -471.7, -144.3, -464.6],
  [-138.6, -476, -117.2, -463.1], [-172.9, -458.9, -152.9, -450.3],
];

type Pt = [number, number];
/**
 * 2025 年底以後才蓋的四座停車棚（2026-12-22：使用者的衛星圖＋2026/10 街景；2025/1 空拍還是空地）：
 * 管理學院北邊、教育學院北邊（西、中、東三塊）。四個角順時針 [西北, 東北, 東南, 西南]；strips＝沿 西北→東北 分成幾條，中間留縫。
 */
export const QUAD_CARPORTS: Array<{ q: [Pt, Pt, Pt, Pt]; strips: number }> = [
  { q: [[-231, -262.5], [-174.5, -258.5], [-179.5, -215], [-236.5, -221]], strips: 1 },
  { q: [[-43, -233], [-10.5, -214.5], [-32, -168.5], [-66, -186.5]], strips: 2 },
  { q: [[62, -176], [81, -168], [77, -134], [52.5, -137]], strips: 2 },
  { q: [[109.5, -165.2], [173, -162], [171.5, -127.8], [108, -131]], strips: 1 },
  // 大學路旁、宿舍前那一長排機車停車棚（2026-12-22 衛星圖；停在原本的白色停車格上面）
  { q: [[-392.6, 209.6], [-385.2, 211.4], [-394.6, 243], [-402, 241]], strips: 1 },
  { q: [[-402.6, 243], [-395.2, 245], [-403.4, 273.4], [-410.8, 271.4]], strips: 1 },
  { q: [[-411.8, 278.6], [-405, 280.6], [-417.4, 324], [-424.2, 322]], strips: 1 },
  { q: [[-431.4, 354], [-424.4, 355.6], [-433.6, 386], [-440.6, 384.2]], strips: 1 },
  { q: [[-441, 385.6], [-434, 387.4], [-442.8, 418], [-449.6, 416.4]], strips: 1 },
];

export function SolarCarport() {
  const meshes = useMemo(() => {
    const g = getGrid();
    const K = M * 1.6;
    const parts: Record<string, THREE.BufferGeometry[]> = { post: [], frame: [], pv: [], slab: [], panel: [] };
    for (const [x0, z0, x1, z1] of [LIB_CARPORT, ...TECH_CARPORTS]) {
    // 地形是斜的：棚頂照平均地面高度（照最高點算，低的那一側會浮太高）
    let top = 0, hi = -Infinity;
    const pts = [[x0, z0], [x1, z0], [x1, z1], [x0, z1], [(x0 + x1) / 2, (z0 + z1) / 2]];
    for (const [x, z] of pts) { const y = groundY(g, x, z) ?? 0; top += y / pts.length; hi = Math.max(hi, y); }
    top = Math.max(top + 2.8 * K, hi + 1.6 * K);
    // 柱子：每 8 公尺一排、每 10 公尺一根
    for (let x = x0 + 1.5; x <= x1 - 1; x += 8) for (let z = z0 + 1.5; z <= z1 - 1; z += Math.min(10, Math.max(4, z1 - z0 - 3))) {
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
    }
    for (const { q, strips } of QUAD_CARPORTS) {
      const P = (s: number, t: number): Pt => [0, 1].map((k) => (q[0][k] * (1 - s) + q[1][k] * s) * (1 - t) + (q[3][k] * (1 - s) + q[2][k] * s) * t) as Pt;
      const W = Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]), D = Math.hypot(q[3][0] - q[0][0], q[3][1] - q[0][1]);
      let top = -Infinity;
      for (const s of [0, 0.5, 1]) for (const t of [0, 0.5, 1]) top = Math.max(top, groundY(g, ...P(s, t)) ?? 0);
      top += 2.5 * K;
      const face = (list: THREE.BufferGeometry[], c: Pt[], y: number[], dn = false) => {
        const o = dn ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(o.flatMap((i) => [c[i][0] * M, y[i], c[i][1] * M]), 3));
        geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(12).fill(0), 2));
        geo.computeVertexNormals();
        list.push(geo);
      };
      for (let k = 0; k < strips; k++) {
        const g0 = strips > 1 ? 0.8 / W : 0, s0 = k / strips + (k ? g0 : 0), s1 = (k + 1) / strips - (k < strips - 1 ? g0 : 0), sm = (s0 + s1) / 2;
        const Y = (s: number) => top + 0.09 * (1 - Math.abs(s - sm) / (sm - s0)); // 中間高、兩邊低（街景）
        for (const [a, b] of [[s0, sm], [sm, s1]]) {
          for (const [dn, off] of [[false, 0], [true, -0.035]] as const) face(parts.slab, [P(a, 0), P(b, 0), P(b, 1), P(a, 1)], [Y(a) + off, Y(b) + off, Y(b) + off, Y(a) + off], dn);
          const na = Math.max(1, Math.round(((b - a) * W) / 4)), nb = Math.round(D / 2.6);
          for (let i = 0; i < na; i++) for (let j = 0; j < nb; j++) {
            const e = 0.05, u0 = a + ((b - a) * (i + e)) / na, u1 = a + ((b - a) * (i + 1 - e)) / na, v0 = (j + 0.07) / nb, v1 = (j + 0.93) / nb;
            face(parts.panel, [P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)], [Y(u0) + 0.012, Y(u1) + 0.012, Y(u1) + 0.012, Y(u0) + 0.012]);
          }
        }
        // 灰色鋼柱：每條兩排、每 9 公尺一根
        const nc = Math.max(2, Math.round(D / 9));
        for (const f of (s1 - s0) * W > 30 ? [0.08, 0.36, 0.64, 0.92] : [0.15, 0.85]) for (let j = 0; j <= nc; j++) {
          const s = s0 + (s1 - s0) * f, [x, z] = P(s, 0.03 + (0.94 * j) / nc), y = groundY(g, x, z) ?? 0;
          parts.post.push(new THREE.CylinderGeometry(0.16 * K, 0.18 * K, Y(s) - y, 8).translate(x * M, (Y(s) + y) / 2, z * M));
        }
      }
    }
    const color: Record<string, string> = { post: '#9EA4AB', frame: '#E8E8E4', pv: '#2E4A78', slab: '#B9BEC3', panel: '#2E4A78' };
    return Object.entries(parts).map(([k, gs]) => ({
      geo: mergeGeometries(gs)!,
      mat: new THREE.MeshStandardMaterial({ color: color[k], ...CLAY, ...(k === 'pv' || k === 'panel' ? { roughness: 0.3, metalness: 0.35 } : {}) }),
    }));
  }, []);
  return (
    <group>
      {meshes.map((p, i) => <mesh key={i} geometry={p.geo} material={p.mat} castShadow receiveShadow />)}
    </group>
  );
}
