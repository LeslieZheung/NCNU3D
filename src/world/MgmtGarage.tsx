// 管理學院地下室停車場的出入口（2026-12-23 使用者：「管理學院有地下室停車場，你上面截圖有一張就是車庫出入口的」）。
// 同一個檔案也畫中庭的欄杆、矮牆、坡道（2026-12-23 使用者附「管理學院櫻花林」照片＋遊客照片＋正射影像）。
// 車庫照 2026/10 環景：柏油車道一路下坡，開進院子草地底下；清水混凝土門洞、上面一道厚樑、頂上不鏽鋼欄杆，裡面暗暗的、一根限高桿、一根黃柱子；
// 面對門洞左邊（南）灰水泥牆有一條橫的開口，再接一道灰色擋土牆回到大樓；右邊（北）是大塊亂石砌的擋土牆。車道和土坡的高低在 grid.ts 7c-2。
import { useMemo } from 'react';
import * as THREE from 'three';
import { CELL_M, CLAY } from '../lib/config';
import { hash2 } from '../lib/rng';
import { getBuildings } from './buildingGeometry';
import { MGMT } from './management';
import { getGrid } from './grid';
import { withGrassPatches } from './Island';
import { topColor } from './islandGeometry';
import { makeProps, PropMeshes } from './propsKit';
import { withGrassSeason } from './season';
import { MGMT_HILL } from './spotsHidden';

const COLORS = { conc: '#B4B0A6', beam: '#C3BFB4', dark: '#23262A', deep: '#33373C', road: '#5B5F66', steel: '#D2D7DA', yellow: '#E3B93A', stone: '#8F8C84', stone2: '#7D7A73', stone3: '#A09C92', cap: '#A8A498', drain: '#4FA08C', brick: '#B9604F', curb: '#C9C5BA', slate: '#4C5157' };

/** 門洞那一面在局部座標 a＝GP；車庫頂的草地範圍 */
const GP = 61.6, LID = [GP - 12.5, GP - 0.9, -8.5, 12.4] as const, LID_Y = 0.02;

function build() {
  getBuildings();
  const S = makeProps(COLORS), k = S.at(MGMT.O, MGMT.deg, MGMT.base, 0.9);
  const g = k.gr, P = GP, B0 = -1.5, B1 = 4.7, yP = g(P + 2.5, 1.6), open = yP + 0.46, top = 0.1; // top：門洞上方草地的高度（院子的地面＝0）
  /** 欄杆：兩端點、四道橫桿 */
  const rail = (p: [number, number, number], q: [number, number, number], h = 0.2) => {
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.round(L / 2));
    for (const u of [0.3, 0.55, 0.78, 1]) k.rod('steel', [p[0], p[1], p[2] + h * u], [q[0], q[1], q[2] + h * u], u === 1 ? 0.009 : 0.005, 5);
    for (let i = 0; i <= n; i++) { const t = i / n, a = p[0] + (q[0] - p[0]) * t, b = p[1] + (q[1] - p[1]) * t, y = p[2] + (q[2] - p[2]) * t; k.rod('steel', [a, b, y - 0.03], [a, b, y + h], 0.008, 5); }
  };

  // 門洞：兩側牆、厚樑、往裡面一整個暗暗的車庫
  k.bx('conc', [P - 1, P, B1, 9.9], yP - 0.4, top); k.bx('conc', [P - 1, P, B0 - 1.1, B0], yP - 0.4, top);
  k.bx('beam', [P - 1.2, P + 0.5, B0 - 1.4, B1 + 1.6], open, open + 0.16); k.bx('conc', [P - 1, P, B0, B1], open + 0.16, top);
  k.bx('cap', [P - 1.1, P + 0.12, B0 - 1.4, 10], top, top + 0.03);
  k.bx('dark', [P - 5.4, P - 5, B0, B1], yP - 0.3, open); for (const [u, v] of [[B0 - 0.3, B0], [B1, B1 + 0.3]]) k.bx('dark', [P - 5.4, P - 1, u, v], yP - 0.3, open);
  k.bx('dark', [P - 5.4, P - 1, B0, B1], open - 0.012, open + 0.02);
  k.bx('road', [P - 5.4, P + 0.4, B0, B1], yP - 0.3, yP + 0.014);
  k.bx('deep', [P - 4.2, P - 3.7, 1.35, 1.85], yP, open);
  k.rod('steel', [P - 1.4, B0, open - 0.12], [P - 1.4, B1, open - 0.12], 0.008, 6); // 限高桿
  k.bx('yellow', [P - 0.55, P - 0.1, B1 - 0.5, B1 - 0.05], yP, yP + 0.24); k.bx('slate', [P - 0.56, P - 0.09, B1 - 0.51, B1 - 0.04], yP + 0.08, yP + 0.13);
  // 左邊那道橫的開口（裡面是黑的）
  k.fc('dark', [P - 1, P, B1, 9.9], 'E', 5.7 - B1, 8.6 - B1, 0.03, yP + 0.24, yP + 0.38); k.bx('beam', [P - 0.1, P + 0.2, 5.5, 8.8], yP + 0.38, yP + 0.42);
  rail([P - 0.4, B0 - 1.2, top + 0.03], [P - 0.4, 9.8, top + 0.03]);

  // 左邊：灰色擋土牆，從門洞一路接到大樓東北角那一塊
  const wall = (p: [number, number], q: [number, number], c: 'conc' | 'stone', y1: (t: number) => number, th = 0.5) => {
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.ceil(L / 1.4)), dx = (q[0] - p[0]) / L, dz = (q[1] - p[1]) / L;
    for (let i = 0; i < n; i++) {
      const a0 = p[0] + dx * (L * i) / n, b0 = p[1] + dz * (L * i) / n, a1 = p[0] + dx * (L * (i + 1)) / n, b1 = p[1] + dz * (L * (i + 1)) / n, y = y1((i + 0.5) / n);
      k.bx(c, [Math.min(a0, a1) - 0.02, Math.max(a0, a1) + 0.02, Math.min(b0, b1) - th / 2, Math.max(b0, b1) + th / 2], yP - 0.6, y); k.bx('cap', [Math.min(a0, a1) - 0.03, Math.max(a0, a1) + 0.03, Math.min(b0, b1) - th / 2 - 0.1, Math.max(b0, b1) + th / 2 + 0.1], y, y + 0.022);
    }
  };
  wall([P, 9.7], [81.4, 11.3], 'conc', () => top); rail([P, 9.7, top + 0.02], [81.2, 11.3, top + 0.02]);

  // 右邊：大塊亂石砌的擋土牆，沿著車道往東慢慢變矮
  const Q0: [number, number] = [P, B0 - 1.2], Q1: [number, number] = [P + 11.5, B0 - 2.9], SL = Math.hypot(Q1[0] - Q0[0], Q1[1] - Q0[1]), rows = 6;
  const hTop = (t: number) => yP + (top - yP) * (1 - 0.32 * t * t);
  for (let r = 0; r < rows; r++) {
    let s = (r % 2) * -0.5;
    for (let i = 0; s < SL; i++) {
      const w = 0.95 + hash2(i, r, 31) * 0.9, u0 = Math.max(0, s), u1 = Math.min(SL, s + w), t = (u0 + u1) / 2 / SL; s += w;
      if (u1 - u0 < 0.2) continue;
      const a0 = Q0[0] + (Q1[0] - Q0[0]) * (u0 / SL), a1 = Q0[0] + (Q1[0] - Q0[0]) * (u1 / SL), b = Q0[1] + (Q1[1] - Q0[1]) * t, H = hTop(t) - yP + 0.18, y0 = yP - 0.2 + (H * r) / rows, y1 = yP - 0.2 + (H * (r + 1)) / rows, o = hash2(i, r, 7) * 0.28;
      k.bx((['stone', 'stone2', 'stone3'] as const)[Math.floor(hash2(i, r, 13) * 3)], [a0 + 0.04, a1 - 0.04, b - 0.7, b + 0.02 + o], y0 + 0.006, y1);
    }
  }
  for (let i = 0; i < 6; i++) { const t = (i + 0.5) / 6, a0 = Q0[0] + ((Q1[0] - Q0[0]) * i) / 6, a1 = Q0[0] + ((Q1[0] - Q0[0]) * (i + 1)) / 6, b = Q0[1] + (Q1[1] - Q0[1]) * t; k.bx('stone2', [a0, a1, b - 0.75, b - 0.1], yP - 0.4, hTop(t) - 0.02); k.bx('stone3', [a0 + 0.03, a1 - 0.03, b - 0.85, b + 0.22], hTop(t) - 0.02, hTop(t) + 0.035); }

  // ── 中庭東半邊：低一層、種滿山櫻花的院子（a 70～89）──
  // 草地邊一道水泥收邊、一條綠色的排水溝蓋；南半段才有欄杆（遊客照片）
  k.bx('beam', [68.9, 70.2, 23.6, 53.6], -0.62, 0.02); k.bx('drain', [68.6, 68.88, 23.6, 56], -0.1, 0.022);
  rail([69.9, 43.5, 0.02], [69.9, 53.3, 0.02], 0.2);
  k.bx('conc', [69.9, 80.1, 23.2, 23.7], -0.62, 0.02); // 北邊
  k.bx('conc', [88.8, 89.3, 32.7, 53.6], -0.62, 0.03); rail([89, 33, 0.03], [89, 53.3, 0.03]); // 東邊那道灰牆，牆上是東翼前面的平地
  k.bx('beam', [65, 103, 53.4, 57.5], -0.62, 0.02); rail([70.2, 53.6, 0.02], [88.8, 53.6, 0.02]); // 沿著南棟的走道

  // ── 中庭西半邊：草坡 ──
  // 草坡南邊的矮牆：牆外是沿著南棟、低一點的水泥步道
  for (let i = 0; i < 18; i++) { const a = 18.4 + i * 1.4, y = MGMT_HILL(a + 0.7, 47) + 0.03; if (y > 0.05) { k.bx('conc', [a, a + 1.4, 47.3, 47.7], -0.3, y); k.bx('cap', [a, a + 1.4, 47.2, 47.8], y, y + 0.015); } }
  // 沿著西翼往上的坡道：從步道那頭一路上到二樓高的門口
  {
    const a0 = 16.5, a1 = 18.3, b0 = 47, b1 = 28, n = 16, y0 = 0.02, y1 = MGMT_HILL(17, 28) + 0.05, y = (b: number) => y0 + (y1 - y0) * ((b0 - b) / (b0 - b1));
    for (let i = 0; i < n; i++) { const p = b0 - ((b0 - b1) * i) / n, q = b0 - ((b0 - b1) * (i + 1)) / n; k.bx('beam', [a0, a1, q, p], -0.3, Math.max(y((p + q) / 2), g(a1, (p + q) / 2) + 0.012)); }
    k.bx('beam', [15.9, 20.5, 23.6, b1], -0.3, y1);
    rail([a1 - 0.1, b0, Math.max(y(b0), g(a1, b0))], [a1 - 0.1, (b0 + b1) / 2, Math.max(y((b0 + b1) / 2), g(a1, (b0 + b1) / 2))], 0.19); rail([a1 - 0.1, (b0 + b1) / 2, Math.max(y((b0 + b1) / 2), g(a1, (b0 + b1) / 2))], [a1 - 0.1, b1, y1], 0.19);
  }
  // 繞著圓筒的水泥步道，外緣一圈欄杆
  { const N = 14, q = (i: number): [number, number, number] => { const t = Math.PI * (0.6 - (0.62 * i) / N), a = 30.8 + Math.cos(t) * 17.2, b = 10.25 + Math.sin(t) * 17.2; return [a, b, g(a, b)]; }; for (let i = 0; i < N; i++) rail(q(i), q(i + 1), 0.19); }
  return S.parts();
}

/** 車庫頂上的草地：底下挖空了，用跟地面同一套草地材質補一塊，邊緣貼著周圍的地形；換季會一起變色 */
function lidGeometry() {
  getBuildings();
  const k = makeProps(COLORS).at(MGMT.O, MGMT.deg, MGMT.base), [a0, a1, b0, b1] = LID, na = 12, nb = 18, pos: number[] = [], col: number[] = [], one: number[] = [], idx: number[] = [], G = getGrid();
  /** 跟地面一樣的顏色：四個格子中心的顏色內插 */
  const tint = (x: number, z: number) => {
    const u = (x - G.x0) / CELL_M - 0.5, v = (z - G.z0) / CELL_M - 0.5, i = Math.floor(u), j = Math.floor(v), p = u - i, q = v - j, c = new THREE.Color(0, 0, 0);
    for (const [di, dj, w] of [[0, 0, (1 - p) * (1 - q)], [1, 0, p * (1 - q)], [0, 1, (1 - p) * q], [1, 1, p * q]]) { const X = G.x0 + (i + di + 0.5) * CELL_M, Z = G.z0 + (j + dj + 0.5) * CELL_M, t = topColor(G.cover[(j + dj) * G.nx + i + di], X, Z); c.r += t.r * w; c.g += t.g * w; c.b += t.b * w; }
    return c;
  };
  for (let i = 0; i <= na; i++) for (let j = 0; j <= nb; j++) {
    const a = a0 + ((a1 - a0) * i) / na, b = b0 + ((b1 - b0) * j) / nb, edge = Math.min(1, Math.min(a - a0, b - b0, b1 - b, b < -2.4 ? a1 - a : 9) / 3), t = edge * edge * (3 - 2 * edge), q = k.at(a, b, 0), c = tint(...k.kAt(a, b));
    pos.push(q[0], MGMT.base + Math.max(k.gr(a, b) + 0.006, LID_Y * t + Math.min(LID_Y, Math.max(-0.1, k.gr(a, b)) + 0.004) * (1 - t)), q[2]); col.push(c.r, c.g, c.b); one.push(1);
    if (i < na && j < nb) { const p = i * (nb + 1) + j; idx.push(p, p + 1, p + nb + 1, p + 1, p + nb + 2, p + nb + 1); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setAttribute('aGrass', new THREE.Float32BufferAttribute(one, 1));
  geo.setIndex(idx); geo.computeVertexNormals();
  return geo;
}

export function MgmtGarage() {
  const lid = useMemo(() => ({ geo: lidGeometry(), mat: withGrassPatches(withGrassSeason(new THREE.MeshStandardMaterial({ vertexColors: true, ...CLAY, side: THREE.DoubleSide }))) }), []);
  return <><PropMeshes build={build} /><mesh geometry={lid.geo} material={lid.mat} receiveShadow /></>;
}
