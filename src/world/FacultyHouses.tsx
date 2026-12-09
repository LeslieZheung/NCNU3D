// 學人會館後方的教師宿舍（2026-12-09 使用者附四張街景：「每棟都一樣」）。
// 建置腳本在學人宿舍那一片照格點放了一排排 10×8 公尺的小屋（campus.json 的 generated），這裡把每一棟畫成同一款：
// 兩層樓雙併：左右兩個白色方盒（一樓整片落地玻璃門、二樓玻璃門＋往前凸的陽台矮牆與黑色欄杆、樓板一道灰色混凝土帶），
// 中間往內退的一段，上半是水漬斑駁的灰色清水牆、一個小方窗；一樓兩扇白色格柵門，上面一片紅色鐵皮雨遮。
// 平屋頂、屋頂板邊緣深灰色、往外伸出一點。門前一塊灰色地坪＋紅磚花台，兩階台階往路面下去，旁邊一道不鏽鋼扶手坡道。
// 正面朝最近的車道。座標：地圖公尺（x 東、z 南）；一層約 3.4 公尺。

import { useMemo } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { campus } from '../data/types';
import type { P2 } from '../lib/geo';
import { CLAY, M } from '../lib/config';
import { getGrid, groundY } from './grid';

/** 自動產生的教師宿舍（給 buildingGeometry 跳過、這裡自己畫） */
export const isFacultyHouse = (b: { generated?: boolean }) => !!b.generated;

const COLORS: Record<string, string> = {
  white: '#ECEBE6', stain: '#9C9E9B', band: '#B9B8B1', roofEdge: '#5E6266', roofTop: '#C9C8C2',
  glass: '#2F3842', frame: '#D9D9D4', door: '#EFEADF', awning: '#C0393B', rail: '#2C2F33', steel: '#C3C8CD',
  pave: '#B5B3AE', brick: '#A9583F', green: '#4F8B3C', step: '#CFCDC7',
};

/** 一棟的局部幾何（場景單位；x＝面寬、z＝正面往外為 +z、y＝離地），照材質分 */
function houseParts(): Record<string, THREE.BufferGeometry[]> {
  const parts: Record<string, THREE.BufferGeometry[]> = {};
  const H = 3.4 * M * 1.15, m = M; // 一層 3.4 公尺、只略為加高：透天的比例（大樓的 FLOOR_H 誇張 1.8 倍，套上去會變成高塔）
  // 方塊：x0..x1、z0..z1 用公尺，y0..y1 用場景單位
  const box = (k: string, x0: number, x1: number, z0: number, z1: number, y0: number, y1: number) =>
    (parts[k] ??= []).push(new THREE.BoxGeometry((x1 - x0) * m, y1 - y0, (z1 - z0) * m).translate(((x0 + x1) / 2) * m, (y0 + y1) / 2, ((z0 + z1) / 2) * m));
  const top = 2 * H, sink = -0.25;
  // 左右兩個白色方盒、中間退縮的一段
  for (const s of [-1, 1]) {
    const x0 = s < 0 ? -5 : 2, x1 = s < 0 ? -2 : 5;
    box('white', x0, x1, -4, 4, sink, top);
    box('band', x0 - 0.05, x1 + 0.05, -4.05, 4.08, H - 0.05, H + 0.05); // 樓板的灰色混凝土帶
    // 一樓落地玻璃門、二樓玻璃門
    box('glass', x0 + 0.5, x1 - 0.5, 4, 4.06, 0.02, H * 0.78);
    box('frame', x0 + 0.42, x1 - 0.42, 3.98, 4.04, H * 0.78, H * 0.82);
    box('glass', x0 + 0.7, x1 - 0.7, 4, 4.06, H + 0.08, H + H * 0.78);
    // 二樓陽台：往前凸的白色矮牆＋黑色欄杆
    box('white', x0 + 0.1, x1 - 0.1, 4, 5.1, H + 0.05, H + H * 0.38);
    box('rail', x0 + 0.1, x1 - 0.1, 4.95, 5.12, H + H * 0.38, H + H * 0.42);
    for (let x = x0 + 0.3; x < x1 - 0.1; x += 0.45) box('rail', x - 0.03, x + 0.03, 5.0, 5.06, H + H * 0.38, H + H * 0.6);
    box('rail', x0 + 0.1, x1 - 0.1, 5.0, 5.08, H + H * 0.58, H + H * 0.62);
    // 平屋頂：深灰的屋頂板邊緣往外伸出
    box('roofEdge', x0 - 0.3, x1 + 0.3, -4.3, 4.4, top, top + 0.07);
    box('roofTop', x0 - 0.15, x1 + 0.15, -4.15, 4.25, top + 0.07, top + 0.08);
  }
  // 中間：上半水漬灰牆（略高）、下半白牆往內退
  box('white', -2, 2, -4, 2.2, sink, H);
  box('stain', -2, 2, -4, 2.2, H, top + 0.12);
  box('roofEdge', -2.1, 2.1, -4.2, 2.4, top + 0.12, top + 0.17);
  box('roofTop', -2, 2, -4.1, 2.3, top + 0.17, top + 0.18);
  box('glass', -0.9, 0.9, 2.2, 2.26, H + H * 0.3, H + H * 0.7); // 二樓小方窗
  box('frame', -0.04, 0.04, 2.24, 2.3, H + H * 0.3, H + H * 0.7);
  // 一樓兩扇白色格柵門＋紅色鐵皮雨遮（往前斜）
  for (const x of [-1.1, 1.1]) {
    box('door', x - 0.45, x + 0.45, 2.2, 2.27, 0.02, H * 0.72);
    for (let k = -2; k <= 2; k++) box('frame', x + k * 0.16 - 0.02, x + k * 0.16 + 0.02, 2.27, 2.3, 0.08, H * 0.68);
  }
  const aw = new THREE.BoxGeometry(4.3 * m, 0.03, 2.1 * m);
  aw.rotateX(0.32).translate(0, H * 0.86, 3.2 * m);
  (parts.awning ??= []).push(aw);
  // 門前：灰色地坪、紅磚花台、兩階台階、不鏽鋼扶手坡道
  box('pave', -5, 5, 4, 7.4, sink, 0.03);
  box('brick', -1.6, 1.6, 5.2, 6.4, 0.03, 0.18);
  box('green', -1.45, 1.45, 5.3, 6.3, 0.18, 0.26);
  box('step', -4.8, -2.2, 7.4, 8.1, sink, 0.0);
  box('step', -4.8, -2.2, 8.1, 8.8, sink, -0.03);
  box('pave', 2.2, 3.6, 7.4, 10, sink, -0.01);
  for (const x of [2.1, 3.7]) {
    box('steel', x - 0.03, x + 0.03, 7.4, 10, 0.1, 0.13);
    for (const z of [7.6, 8.8, 9.9]) box('steel', x - 0.03, x + 0.03, z - 0.03, z + 0.03, -0.02, 0.13);
  }
  return parts;
}

export function FacultyHouses() {
  const meshes = useMemo(() => {
    const g = getGrid();
    const roads = campus.roads.filter((r) => r.kind !== 'foot');
    const local = houseParts();
    const out: Record<string, THREE.BufferGeometry[]> = {};
    const mat = new THREE.Matrix4();
    for (const b of campus.buildings) {
      if (!isFacultyHouse(b)) continue;
      const cx = b.poly.reduce((s, p) => s + p[0], 0) / b.poly.length, cz = b.poly.reduce((s, p) => s + p[1], 0) / b.poly.length;
      // 正面朝最近的車道（四個方向擇一，跟格點對齊）
      let best: P2 = [cx, cz + 1], bd = Infinity;
      for (const r of roads) for (let i = 1; i < r.pts.length; i++) {
        const [ax, az] = r.pts[i - 1], [bx, bz] = r.pts[i];
        const ex = bx - ax, ez = bz - az, L2 = ex * ex + ez * ez || 1;
        const t = Math.max(0, Math.min(1, ((cx - ax) * ex + (cz - az) * ez) / L2));
        const px = ax + ex * t, pz = az + ez * t, d = Math.hypot(px - cx, pz - cz);
        if (d < bd) { bd = d; best = [px, pz]; }
      }
      const dx = best[0] - cx, dz = best[1] - cz;
      const yaw = Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? Math.PI / 2 : -Math.PI / 2) : dz > 0 ? 0 : Math.PI;
      let y = Infinity;
      for (const [ox, oz] of [[-5, -4], [5, -4], [5, 4], [-5, 4], [0, 0]]) y = Math.min(y, groundY(g, cx + ox, cz + oz) ?? 0);
      mat.makeRotationY(yaw).setPosition(cx * M, y, cz * M);
      for (const [k, gs] of Object.entries(local)) for (const geo of gs) (out[k] ??= []).push(geo.clone().applyMatrix4(mat));
    }
    return Object.entries(out).map(([k, gs]) => ({
      geo: mergeGeometries(gs)!,
      mat: new THREE.MeshStandardMaterial({ color: COLORS[k], ...CLAY, ...(k === 'glass' ? { roughness: 0.3 } : {}), ...(k === 'steel' || k === 'rail' ? { metalness: 0.3, roughness: 0.5 } : {}) }),
    }));
  }, []);
  return (
    <group>
      {meshes.map((p, i) => <mesh key={i} geometry={p.geo} material={p.mat} castShadow receiveShadow />)}
    </group>
  );
}
