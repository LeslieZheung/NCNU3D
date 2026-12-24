// 勵學坡兩側的學院地標（2026-12-08 使用者附照片）：
//  （人文學院、綜合教學大樓兩座大門在 TeachCourt.tsx）
//  - 人院戶外劇場：觀景台西邊草地上的鋪面，舞台上紅、藍、黃三座方框裝置藝術，周圍一根根白色細柱。
//  （人文學院的圓柱在 HumCourt.tsx、教育學院院名牆在 EduNorth.tsx）
//  - 教育學院靠路那一面的石砌院名牆。
//  - 勵學坡中段的「生命之鏈」：菱形水池、半圓玻璃、兩排白色方柱。
//  - 大草原上 I ♥ NCNU 旁邊那棵超大的樹（暨大打卡照的招牌）。
// 金字用 Canvas 畫成貼圖（不載入字型檔，用系統字型）。

import { useMemo } from 'react';
import * as THREE from 'three';
import { CLAY, LITE, M } from '../lib/config';
import { Acc, block, rectAt, tube, type V3 } from './buildingGeometry';
import { getGrid, groundY, THEATER } from './grid';
import { giantTreeSpot } from './NcnuLetters';
import { registerTreeGeometry } from './season';
import { moving } from './water';
import { buildTree, leafy } from './trees/build';
import { SPECIES } from './trees/species';

type P2 = [number, number];

/** 戶外劇場的舞台與三座彩色方框、白色細柱 */
function buildTheater(stage: Acc, red: Acc, blue: Acc, yellow: Acc, white: Acc, dark: Acc) {
  const g = getGrid();
  const sx = (THEATER.x + 5) * M, sz = THEATER.z * M;
  const sy = groundY(g, THEATER.x + 5, THEATER.z) ?? 0;
  // 舞台：靠觀景台那一側一塊微微架高的圓角台子
  const ring: P2[] = Array.from({ length: 24 }, (_, i) => {
    const t = (i / 24) * Math.PI * 2;
    return [sx + Math.cos(t) * 0.42, sz + Math.sin(t) * 0.62] as P2;
  });
  block(stage, ring, sy - 0.2, sy + 0.05, 0.02);
  const top = sy + 0.05;
  // 方框：兩根柱子＋頂上一根橫桿，框面朝西（朝草原）
  const frame = (acc: Acc, z: number, x: number, w: number, h: number) => {
    const t = 0.035;
    for (const s of [-1, 1]) block(acc, rectAt(x, z + s * w / 2, [0, 1], [1, 0], t, t), top - 0.02, top + h, 0.008);
    block(acc, rectAt(x, z, [0, 1], [1, 0], w / 2 + t, t), top + h - 0.06, top + h, 0.008);
  };
  frame(blue, sz - 0.05, sx + 0.08, 0.36, 0.78);
  frame(red, sz + 0.12, sx - 0.12, 0.58, 0.34);
  frame(yellow, sz + 0.24, sx + 0.18, 0.26, 0.52);
  // 白色細柱（頂上一小截深灰）：劇場東緣一排、西緣幾根
  const poles: P2[] = [];
  for (let k = 0; k < 6; k++) poles.push([THEATER.x + THEATER.rx + 1.6, THEATER.z - 15 + k * 6]);
  for (const z of [-4, 6, 16]) poles.push([THEATER.x - THEATER.rx - 1.4, THEATER.z + z]);
  for (const [px, pz] of poles) {
    const y = groundY(g, px, pz) ?? sy;
    tube(white, [px * M, y - 0.05, pz * M], [px * M, y + 0.3, pz * M], 0.016, 0.016, 8);
    tube(dark, [px * M, y + 0.3, pz * M], [px * M, y + 0.34, pz * M], 0.02, 0.018, 8);
  }
}

/**
 * 生命之鏈（勵學坡中段、兩排高大的樹中間的菱形水池；2026-12-08 使用者附照片）：
 * 菱形花崗石池緣、一池水，正中央立著一片半圓形的玻璃（兩片四分之一圓在頂上接起來，盤面朝勵學坡的方向），
 * 玻璃前後各一排白色方柱，往東一道細細的水道、水道頭一塊石墩。照 OSM 勵學坡那個菱形的位置。
 */
/** 生命之鏈的菱形水池（公尺，往內收一點）：步道停在池緣底下 */
export const LIFE_POOL: P2[] = ([[5.2, 0], [0, 5.2], [-5.2, 0], [0, -5.2]] as P2[]).map(([a, b]) => [-91.7 + 0.989 * a - 0.149 * b, -66.8 + 0.149 * a + 0.989 * b]);

function buildLifeChain(curb: Acc, white: Acc, steel: Acc, water: THREE.BufferGeometry[], glass: THREE.BufferGeometry[]) {
  const g = getGrid();
  const ox = -91.7, oz = -66.8; // 菱形中心（OSM）
  const u: P2 = [0.989, 0.149], n: P2 = [-u[1], u[0]]; // u＝勵學坡往東
  const cx = ox * M, cz = oz * M;
  const xz = (a: number, b: number): P2 => [cx + u[0] * a + n[0] * b, cz + u[1] * a + n[1] * b];
  const S = 1.5; // Q 版放大
  // 勵學坡是斜坡：池緣頂照四個角最高的地面（不然低的那一邊會被步道鋪面蓋掉）
  let y = groundY(g, ox, oz) ?? 0;
  for (const [a, b2] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
    const q = xz(a * 0.6, b2 * 0.6);
    y = Math.max(y, groundY(g, q[0] / M, q[1] / M) ?? y);
  }
  // 池子：菱形（對角線沿 u、n），外圈花崗石池緣、裡面一池水
  const dia = (r: number): P2[] => [xz(r, 0), xz(0, r), xz(-r, 0), xz(0, -r)];
  // 池底（低）＋沿四邊一圈凸起的池緣
  block(curb, dia(0.36 * S), y - 0.3, y + 0.0, 0.01);
  const outer = dia(0.36 * S), inner = dia(0.31 * S);
  for (let e = 0; e < 4; e++) {
    const o0 = outer[e], o1 = outer[(e + 1) % 4], i0 = inner[e], i1 = inner[(e + 1) % 4];
    const mx = (o0[0] + o1[0] + i0[0] + i1[0]) / 4, mz = (o0[1] + o1[1] + i0[1] + i1[1]) / 4;
    const L = Math.hypot(o1[0] - o0[0], o1[1] - o0[1]), d: P2 = [(o1[0] - o0[0]) / L, (o1[1] - o0[1]) / L];
    block(curb, rectAt(mx, mz, d, [-d[1], d[0]], L / 2, 0.035), y - 0.02, y + 0.06, 0.008);
  }
  const wpoly = inner;
  const wg = new THREE.BufferGeometry();
  const wv: number[] = [];
  for (const k of [0, 1, 2, 0, 2, 3]) wv.push(wpoly[k][0], y + 0.035, wpoly[k][1]);
  wg.setAttribute('position', new THREE.Float32BufferAttribute(wv, 3));
  wg.computeVertexNormals();
  water.push(wg);
  // 半圓玻璃（盤面朝 u），半徑約 4 公尺 × 1.5
  const R = 0.27 * S, base = y + 0.04;
  const gl = new THREE.CircleGeometry(R, 40, 0, Math.PI);
  gl.rotateY(Math.atan2(u[0], u[1])); // 平面的法向 +z 轉到 u
  gl.translate(cx, base, cz);
  glass.push(gl);
  // 玻璃的弧形邊框與中間那道接縫
  const arc = (t: number): V3 => { const q = xz(0, Math.cos(t) * R); return [q[0], base + Math.sin(t) * R, q[1]]; };
  for (let i = 0; i < 24; i++) tube(steel, arc((i / 24) * Math.PI), arc(((i + 1) / 24) * Math.PI), 0.008, 0.008, 5);
  const top = xz(0, 0);
  tube(steel, [top[0], base, top[1]], [top[0], base + R, top[1]], 0.006, 0.006, 4);
  // 白色方柱：玻璃前後各一排五根（高低略不同）
  const hs = [0.2, 0.26, 0.3, 0.26, 0.2];
  for (const side of [-1, 1]) hs.forEach((h, k) => {
    const [px, pz] = xz(side * 0.09 * S, (k - 2) * 0.075 * S);
    block(curb, rectAt(px, pz, u, n, 0.022, 0.022), y, base + 0.015, 0.004); // 柱腳
    block(white, rectAt(px, pz, u, n, 0.016, 0.016), base, base + h * S * 0.8, 0.004);
  });
  // 往東的細水道＋水道頭的石墩
  for (const s2 of [-1, 1]) block(curb, rectAt(...xz(0.36 * S + 0.22, s2 * 0.04), u, n, 0.22, 0.015), y - 0.05, y + 0.05, 0.006);
  const ch = rectAt(...xz(0.36 * S + 0.22, 0), u, n, 0.22, 0.025);
  const cg = new THREE.BufferGeometry();
  const cv: number[] = [];
  for (const k of [0, 2, 1, 0, 3, 2]) cv.push(ch[k][0], y + 0.03, ch[k][1]);
  cg.setAttribute('position', new THREE.Float32BufferAttribute(cv, 3));
  cg.computeVertexNormals();
  water.push(cg);
  block(curb, rectAt(...xz(0.36 * S + 0.5, 0), u, n, 0.07, 0.07), y - 0.05, y + 0.1, 0.01);
}

function build() {
  const stage = new Acc(), red = new Acc(), blue = new Acc(), yellow = new Acc(), white = new Acc(), dark = new Acc();
  for (const a of [stage, red, blue, yellow, white, dark]) a.b = -1;
  buildTheater(stage, red, blue, yellow, white, dark);
  const curb = new Acc(), steel = new Acc();
  curb.b = -1; steel.b = -1;
  const water: THREE.BufferGeometry[] = [], glass: THREE.BufferGeometry[] = [];
  buildLifeChain(curb, white, steel, water, glass);
  return {
    parts: [
      { geo: stage.geometry(), color: '#D8D2C6' },
      { geo: red.geometry(), color: '#D93A2F' },
      { geo: blue.geometry(), color: '#2552C9' },
      { geo: yellow.geometry(), color: '#F1B11E' },
      { geo: white.geometry(), color: '#F6F4EF' },
      { geo: dark.geometry(), color: '#3A3D42' },
      { geo: curb.geometry(), color: '#B9B5AD' },
      { geo: steel.geometry(), color: '#8C949C' },
    ],
    water,
    glass,
  };
}

/** 大草原 I ♥ NCNU 旁邊的大榕樹：樹冠寬約 30 公尺、高約 20 公尺 */
const GIANT: V3 = [(30 * M) / SPECIES.banyan.w, (20 * 0.16) / SPECIES.banyan.h, (30 * M) / SPECIES.banyan.w];
function GiantTree() {
  const t = useMemo(() => {
    const spot = giantTreeSpot();
    if (!spot) return null;
    const tg = buildTree('banyan', 3);
    registerTreeGeometry(tg);
    const y = groundY(getGrid(), spot.x, spot.z) ?? 0;
    return { geo: tg.geo, pos: [spot.x * M, y - 0.03, spot.z * M] as V3, mat: LITE ? new THREE.MeshStandardMaterial({ vertexColors: true, ...CLAY }) : leafy(new THREE.MeshStandardMaterial({ vertexColors: true, ...CLAY })) };
  }, []);
  if (!t) return null;
  return <mesh geometry={t.geo} material={t.mat} position={t.pos} scale={GIANT} rotation={[0, 0.7, 0]} castShadow receiveShadow />;
}

export function CampusArt() {
  const built = useMemo(build, []);
  const mats = useMemo(() => built.parts.map((p) => new THREE.MeshStandardMaterial({ color: p.color, ...CLAY })), [built]);
  const waterMat = useMemo(() => moving(new THREE.MeshStandardMaterial({ color: '#4E7E93', roughness: 0.15, metalness: 0.2, side: THREE.DoubleSide }), 3), []);
  const glassMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#BFE0E6', roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide }), []);
  return (
    <group>
      {built.parts.map((p, i) => (
        <mesh key={i} geometry={p.geo} material={mats[i]} castShadow receiveShadow />
      ))}
      {built.water.map((g, i) => (
        <mesh key={`w${i}`} geometry={g} material={waterMat} receiveShadow />
      ))}
      {built.glass.map((g, i) => (
        <mesh key={`g${i}`} geometry={g} material={glassMat} renderOrder={2} />
      ))}
      <GiantTree />
    </group>
  );
}
