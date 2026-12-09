// 學人會館後方的教師宿舍（2026-12-09 使用者附四張街景：「每棟都一樣」）。
// 建置腳本在學人宿舍那一片照格點放了一排排 10×8 公尺的小屋（campus.json 的 generated），這裡把每一棟畫成同一款：
// 兩層樓雙併：左右兩個白色方盒（一樓整片落地玻璃門、二樓玻璃門＋往前凸的陽台矮牆與黑色欄杆、樓板一道灰色混凝土帶），
// 中間往內退的一段，上半是水漬斑駁的灰色清水牆、一個小方窗；一樓兩扇白色格柵門，上面一片紅色鐵皮雨遮。
// 平屋頂、屋頂板邊緣深灰色、往外伸出一點。門前一塊灰色地坪＋紅磚花台，兩階台階往路面下去，旁邊一道不鏽鋼扶手坡道。
// 位置照 Google 衛星圖排成內外兩圈馬蹄形（facultyData.ts），北邊兩棟新蓋的五層公寓（街景 2026/10）也在這裡畫。
// 座標：地圖公尺（x 東、z 南）；一層約 3.3 公尺。

import { useMemo } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CLAY, M } from '../lib/config';
import { getGrid, groundY } from './grid';
import { FAC_APTS, FAC_HOUSES, facHouseYaw } from './facultyData';

const COLORS: Record<string, string> = {
  white: '#F3F2ED', plinth: '#B7B6B0', band: '#A9AAA5', stain: '#B4B5B1', streak: '#7F827F', roofEdge: '#55595D', roofTop: '#D2D1CB',
  glass: '#26303A', frame: '#E4E4DF', door: '#F1ECE0', grille: '#BDB8AC', awning: '#C23A35', awningEdge: '#8F2A27',
  rail: '#24272B', steel: '#C3C8CD', pave: '#A9A7A1', brick: '#A55A43', green: '#4C8A3A', step: '#CFCDC7',
  aptWall: '#DCD8CF', aptTile: '#C9C4B8', aptSlab: '#EDEBE5', aptPier: '#B9B6AE', hood: '#2F7FB8', pink: '#D8487E', redRoof: '#C2543A',
};

/**
 * 北邊兩棟五層公寓（街景 2026/10）：米灰磁磚牆、直條壁柱，每層一圈凸出的白色樓板／陽台板，
 * 窗戶一排排、窗頂一道藍色遮簷；樓梯間高出屋頂一層、紅色四角錐屋頂；東棟南面一道桃紅色直條。世界座標（場景單位）。
 */
function aptParts(g: ReturnType<typeof getGrid>): Record<string, THREE.BufferGeometry[]> {
  const parts: Record<string, THREE.BufferGeometry[]> = {};
  const put = (k: string, geo: THREE.BufferGeometry) => (parts[k] ??= []).push(geo);
  const H = 3.2 * M * 1.15, FL = 5, m = M;
  const box = (k: string, x0: number, x1: number, z0: number, z1: number, y0: number, y1: number) =>
    put(k, new THREE.BoxGeometry((x1 - x0) * m, y1 - y0, (z1 - z0) * m).translate(((x0 + x1) / 2) * m, (y0 + y1) / 2, ((z0 + z1) / 2) * m));
  for (const apt of FAC_APTS) {
    let yb = Infinity;
    for (const [x0, z0, x1, z1] of apt.slabs) for (const [x, z] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]) yb = Math.min(yb, groundY(g, x, z) ?? 0);
    const top = yb + FL * H;
    for (const [x0, z0, x1, z1] of apt.slabs) {
      box('aptWall', x0, x1, z0, z1, yb - 0.3, top);
      box('aptTile', x0 - 0.03, x1 + 0.03, z0 - 0.03, z1 + 0.03, yb - 0.3, yb + H * 0.35); // 牆腳磁磚
      // 每層：凸出的白色樓板＋窗（四面）
      for (let f = 0; f < FL; f++) {
        const y = yb + f * H;
        if (f > 0) box('aptSlab', x0 - 0.5, x1 + 0.5, z0 - 0.5, z1 + 0.5, y - 0.03, y + 0.05);
        const wy0 = y + H * 0.3, wy1 = y + H * 0.78;
        for (const [ax, bx, z, out] of [[x0, x1, z1, 1], [x0, x1, z0, -1]] as const) {
          for (let x = ax + 2.2; x < bx - 1.5; x += 3.6) {
            box('glass', x - 0.8, x + 0.8, z + out * 0.02 - 0.03, z + out * 0.02 + 0.03, wy0, wy1);
            box('frame', x - 0.88, x + 0.88, z + out * 0.04 - 0.03, z + out * 0.04 + 0.03, wy0 - 0.02, wy0);
            box('hood', x - 0.95, x + 0.95, out > 0 ? z : z - 0.45, out > 0 ? z + 0.45 : z, wy1 + 0.02, wy1 + 0.045); // 藍色遮簷
          }
          for (let x = ax + 0.2; x <= bx; x += 7.2) box('aptPier', x - 0.3, x + 0.3, out > 0 ? z : z - 0.35, out > 0 ? z + 0.35 : z, yb, top); // 直條壁柱
        }
        for (const [az, bz, x, out] of [[z0, z1, x1, 1], [z0, z1, x0, -1]] as const) {
          for (let z = az + 2; z < bz - 1.2; z += 4) box('glass', x + out * 0.02 - 0.03, x + out * 0.02 + 0.03, z - 0.6, z + 0.6, wy0, wy1);
        }
      }
      box('aptSlab', x0 - 0.35, x1 + 0.35, z0 - 0.35, z1 + 0.35, top, top + 0.06); // 屋頂女兒牆
    }
    if (apt.pink) { const [x0, , , z1] = apt.slabs[1]; box('pink', x0 + 1, x0 + 1.6, z1, z1 + 0.08, yb, top); }
    // 樓梯間：高出屋頂一層、紅色四角錐屋頂
    for (const [sx, sz] of apt.stairs) {
      box('aptWall', sx - 2, sx + 2, sz - 2, sz + 2, top - 0.1, top + H * 0.9);
      put('redRoof', new THREE.ConeGeometry(2.9 * m * Math.SQRT2, H * 0.75, 4, 1).rotateY(Math.PI / 4).translate(sx * m, top + H * 0.9 + H * 0.375, sz * m));
    }
  }
  return parts;
}

/**
 * 一棟的局部幾何（場景單位；x＝面寬、z＝正面往外為 +z、y＝離地），照材質分。
 * 照街景：左右兩個白色兩層方盒（x ±2.2～±5.4），中間退縮一段（上半水漬灰牆、比兩側高一點）。
 * 四面都有開口：正面一樓落地玻璃門、二樓陽台；側面一樓窗、二樓窄長窗；背面每層兩扇窗。
 */
function houseParts(): Record<string, THREE.BufferGeometry[]> {
  const parts: Record<string, THREE.BufferGeometry[]> = {};
  const H = 3.3 * M * 1.15, m = M; // 一層 3.3 公尺、只略為加高（大樓的 FLOOR_H 誇張 1.8 倍，套上去會變成高塔）
  const put = (k: string, g: THREE.BufferGeometry) => (parts[k] ??= []).push(g);
  // 方塊：x0..x1、z0..z1 用公尺，y0..y1 用場景單位
  const box = (k: string, x0: number, x1: number, z0: number, z1: number, y0: number, y1: number) =>
    put(k, new THREE.BoxGeometry((x1 - x0) * m, y1 - y0, (z1 - z0) * m).translate(((x0 + x1) / 2) * m, (y0 + y1) / 2, ((z0 + z1) / 2) * m));
  const top = 2 * H, sink = -0.25, D = 0.06;
  // 窗：玻璃＋四邊白框，貼在某一面上。face：'+z' 正面、'-z' 背面、'+x'／'-x' 側面；c＝沿牆的中心、w＝寬（公尺）、y0..y1 場景單位
  const win = (face: '+z' | '-z' | '+x' | '-x', at: number, c: number, w: number, y0: number, y1: number, k = 'glass') => {
    const f = 0.12; // 框寬（公尺）
    const fy = f * m;
    if (face === '+z' || face === '-z') {
      const z = face === '+z' ? at : at - D, z1 = z + D;
      box(k, c - w / 2, c + w / 2, z, z1, y0, y1);
      box('frame', c - w / 2 - f, c + w / 2 + f, z - 0.01, z1 + 0.01, y1, y1 + fy);
      box('frame', c - w / 2 - f, c + w / 2 + f, z - 0.01, z1 + 0.01, y0 - fy, y0);
      for (const x of [c - w / 2 - f, c + w / 2]) box('frame', x, x + f, z - 0.01, z1 + 0.01, y0, y1);
      if (w > 1.2) box('frame', c - f / 2, c + f / 2, z - 0.01, z1 + 0.01, y0, y1); // 中間分隔
    } else {
      const x = face === '+x' ? at : at - D, x1 = x + D;
      box(k, x, x1, c - w / 2, c + w / 2, y0, y1);
      box('frame', x - 0.01, x1 + 0.01, c - w / 2 - f, c + w / 2 + f, y1, y1 + fy);
      box('frame', x - 0.01, x1 + 0.01, c - w / 2 - f, c + w / 2 + f, y0 - fy, y0);
      for (const z of [c - w / 2 - f, c + w / 2]) box('frame', x - 0.01, x1 + 0.01, z, z + f, y0, y1);
    }
  };
  const ZB = -4, ZF = 3.6; // 兩側方盒的背面、正面
  for (const s of [-1, 1]) {
    const x0 = s < 0 ? -5.4 : 2.2, x1 = s < 0 ? -2.2 : 5.4, xc = (x0 + x1) / 2, xo = s < 0 ? x0 : x1;
    box('white', x0, x1, ZB, ZF, sink, top);
    box('plinth', x0 - 0.04, x1 + 0.04, ZB - 0.04, ZF + 0.04, sink, 0.06); // 牆腳灰色
    box('band', x0 - 0.06, x1 + 0.06, ZB - 0.06, ZF + 0.25, H - 0.035, H + 0.04); // 樓板的灰色混凝土帶（正面多伸出一點當陽台底）
    // 正面：一樓整片落地玻璃門（往內退一點）、二樓陽台後面的玻璃門
    box('plinth', x0 + 0.2, x1 - 0.2, ZF - 0.3, ZF + 0.02, sink, 0.03);
    win('+z', ZF, xc, x1 - x0 - 0.9, 0.04, H * 0.8);
    win('+z', ZF, xc, x1 - x0 - 1.3, H + 0.06, H + H * 0.82);
    // 二樓陽台：往前凸的白色矮牆＋上面一道黑色欄杆
    box('white', x0 + 0.05, x1 - 0.05, ZF, ZF + 1.1, H + 0.04, H + H * 0.36);
    box('band', x0 + 0.02, x1 - 0.02, ZF, ZF + 1.15, H + H * 0.36, H + H * 0.39);
    box('rail', x0 + 0.1, x1 - 0.1, ZF + 1.02, ZF + 1.1, H + H * 0.62, H + H * 0.65);
    for (let x = x0 + 0.15; x <= x1 - 0.1; x += 0.32) box('rail', x - 0.025, x + 0.025, ZF + 1.03, ZF + 1.08, H + H * 0.39, H + H * 0.63);
    // 側面（外側）：一樓一扇窗、二樓一扇窄長窗；背面每層兩扇窗
    win(s < 0 ? '-x' : '+x', xo, -1.4, 1.4, H * 0.3, H * 0.75);
    win(s < 0 ? '-x' : '+x', xo, 0.8, 0.5, H + H * 0.15, H + H * 0.8);
    for (const dx of [-0.8, 0.8]) {
      win('-z', ZB, xc + dx, 0.9, H * 0.35, H * 0.75);
      win('-z', ZB, xc + dx, 0.9, H + H * 0.35, H + H * 0.75);
    }
    // 平屋頂：薄薄一片深灰屋頂板往外伸出
    box('roofEdge', x0 - 0.7, x1 + 0.7, ZB - 0.7, ZF + 0.8, top, top + 0.05); // 街景：薄薄的平屋頂板往外伸很多
    box('roofTop', x0 - 0.15, x1 + 0.15, ZB - 0.15, ZF + 0.25, top + 0.045, top + 0.05);
  }
  // 中間一段：下半白牆往內退（門在 z＝1.6），上半水漬灰牆一路到比兩側高一點，正面兩扇深框小方窗
  const ZC = 1.6, cTop = top + 0.16;
  box('white', -2.2, 2.2, ZB, ZC, sink, H);
  box('stain', -2.2, 2.2, ZB, ZC + 0.25, H, cTop);
  for (const [x, w] of [[-1.7, 0.25], [-0.6, 0.4], [0.5, 0.2], [1.5, 0.35]] as const) box('streak', x - w / 2, x + w / 2, ZC + 0.25, ZC + 0.29, H + H * 0.1, cTop - 0.02); // 水漬
  for (const x of [-1.0, 1.0]) win('+z', ZC + 0.25, x, 0.9, H + H * 0.3, H + H * 0.72, 'glass');
  for (const x of [-1.0, 1.0]) win('-z', ZB, x, 0.9, H + H * 0.3, H + H * 0.72);
  box('roofEdge', -2.6, 2.6, ZB - 0.7, ZC + 0.6, cTop, cTop + 0.05);
  box('roofTop', -2.25, 2.25, ZB - 0.1, ZC + 0.35, cTop + 0.045, cTop + 0.05);
  // 一樓兩扇白色格柵門、門邊信箱
  for (const x of [-1.1, 1.1]) {
    box('door', x - 0.5, x + 0.5, ZC, ZC + 0.07, 0.02, H * 0.74);
    for (let k = -2; k <= 2; k++) box('grille', x + k * 0.17 - 0.025, x + k * 0.17 + 0.025, ZC + 0.07, ZC + 0.1, 0.1, H * 0.7);
    for (const y of [H * 0.25, H * 0.5]) box('grille', x - 0.45, x + 0.45, ZC + 0.07, ZC + 0.1, y, y + 0.015);
  }
  // 紅色鐵皮雨遮：橫跨兩側方盒之間，往前斜（前緣一道深紅）
  const awD = ZF + 0.4 - ZC, slope = 0.28;
  const aw = new THREE.BoxGeometry(4.4 * m, 0.035, awD * m).rotateX(slope).translate(0, H * 0.84, (ZC + awD / 2) * m);
  put('awning', aw);
  for (let x = -2.0; x <= 2.0; x += 0.4) put('awningEdge', new THREE.BoxGeometry(0.04 * m, 0.04, awD * m).rotateX(slope).translate(x * m, H * 0.84 + 0.02, (ZC + awD / 2) * m));
  // 門前：灰色地坪、中間紅磚花台；台階往路面下去，旁邊一道不鏽鋼扶手坡道
  box('pave', -5.4, 5.4, ZC, ZF + 3.2, sink, 0.03);
  box('brick', -1.5, 1.5, ZF + 0.6, ZF + 1.8, 0.03, 0.08);
  box('green', -1.35, 1.35, ZF + 0.7, ZF + 1.7, 0.08, 0.13);
  box('step', -4.9, -2.6, ZF + 3.2, ZF + 3.9, sink, 0.0);
  box('step', -4.9, -2.6, ZF + 3.9, ZF + 4.6, sink, -0.03);
  box('pave', 2.4, 3.8, ZF + 3.2, ZF + 6.4, sink, -0.01);
  for (const x of [2.3, 3.9]) {
    box('steel', x - 0.03, x + 0.03, ZF + 3.2, ZF + 6.4, 0.11, 0.135);
    box('steel', x - 0.03, x + 0.03, ZF + 3.2, ZF + 6.4, 0.06, 0.075);
    for (let z = ZF + 3.3; z <= ZF + 6.4; z += 1.0) box('steel', x - 0.03, x + 0.03, z - 0.03, z + 0.03, -0.02, 0.135);
  }
  return parts;
}

export function FacultyHouses() {
  const meshes = useMemo(() => {
    const g = getGrid();
    const local = houseParts();
    const out: Record<string, THREE.BufferGeometry[]> = {};
    const mat = new THREE.Matrix4();
    for (const h of FAC_HOUSES) {
      const yaw = facHouseYaw(h), c = Math.cos(yaw), sn = Math.sin(yaw);
      let y = Infinity;
      for (const [ox, oz] of [[-5, -4], [5, -4], [5, 3.6], [-5, 3.6], [0, 0]]) y = Math.min(y, groundY(g, h.p[0] + ox * c + oz * sn, h.p[1] - ox * sn + oz * c) ?? 0);
      mat.makeRotationY(yaw).setPosition(h.p[0] * M, y, h.p[1] * M);
      for (const [k, gs] of Object.entries(local)) for (const geo of gs) (out[k] ??= []).push(geo.clone().applyMatrix4(mat));
    }
    for (const [k, gs] of Object.entries(aptParts(g))) (out[k] ??= []).push(...gs);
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
