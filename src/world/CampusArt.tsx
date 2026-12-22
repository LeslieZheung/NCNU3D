// 勵學坡兩側的學院地標（2026-12-08 使用者附照片）：
//  - 人文學院大門、綜合教學大樓大門：三層樓高的灰色石柱大門（每側四根圓柱、中間一道刻金字的橫樑、上面薄薄的平屋頂），
//    兩座門隔著勵學坡相望。位置在 grid.ts 的 HUM_GATE／GEN_GATE。
//  - 人院戶外劇場：觀景台西邊草地上的鋪面，舞台上紅、藍、黃三座方框裝置藝術，周圍一根根白色細柱。
//  - 人文學院通道盡頭幾根高聳的圓柱（頂上白色圓球）。
//  - 教育學院靠路那一面的石砌院名牆。
//  - 勵學坡中段的「生命之鏈」：菱形水池、半圓玻璃、兩排白色方柱。
//  - 大草原上 I ♥ NCNU 旁邊那棵超大的樹（暨大打卡照的招牌）。
// 金字用 Canvas 畫成貼圖（不載入字型檔，用系統字型）。

import { useMemo } from 'react';
import * as THREE from 'three';
import { campus } from '../data/types';
import { CLAY, M } from '../lib/config';
import { Acc, block, rectAt, tube, type V3 } from './buildingGeometry';
import { GEN_GATE, getGrid, groundY, HUM_GATE, THEATER } from './grid';
import { giantTreeSpot } from './NcnuLetters';
import { CANOPY, registerTreeGeometry } from './season';
import { broadTree } from './treeGeometry';

type P2 = [number, number];

/** 金字匾額：灰色底、金色中文大字＋右邊兩行小英文 */
function plaqueTexture(text: string, en: string) {
  const H = 144;
  const big = text.length > 4 ? 84 : 96;
  const gap = text.length > 4 ? 18 : 34;
  const font = `700 ${big}px "Noto Serif TC","PMingLiU","MingLiU","Microsoft JhengHei",serif`;
  const probe = document.createElement('canvas').getContext('2d')!;
  probe.font = font;
  // 畫布寬度＝字的總寬（匾額只放在兩排圓柱中間，字要剛好填滿）
  const W = Math.ceil(probe.measureText(text).width + gap * (text.length - 1) + 260);
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#A7ABAD';
  c.fillRect(0, 0, W, H);
  const gold = c.createLinearGradient(0, 20, 0, H - 20);
  gold.addColorStop(0, '#F6D77A');
  gold.addColorStop(0.55, '#D4A437');
  gold.addColorStop(1, '#9E7420');
  c.fillStyle = gold;
  c.textBaseline = 'middle';
  c.font = font;
  let x = 20;
  for (const ch of text) {
    c.fillText(ch, x, H / 2 + 4);
    x += c.measureText(ch).width + gap;
  }
  c.font = '700 26px "Arial",sans-serif';
  const words = en.split(' ');
  const half = Math.ceil(words.length / 2);
  c.fillText(words.slice(0, half).join(' '), x + 10, H / 2 - 16);
  c.fillText(words.slice(half).join(' '), x + 10, H / 2 + 18);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return { tex, aspect: W / H };
}

interface Plaque { geo: THREE.BufferGeometry; tex: THREE.Texture }

/** 一座石柱大門。回傳石材幾何＋兩面匾額 */
function buildGate(gate: typeof HUM_GATE, stone: Acc, roof: Acc, plaques: Plaque[]) {
  const g = getGrid();
  const cx = gate.x * M, cz = gate.z * M;
  const n: P2 = [gate.fx, gate.fz], u: P2 = [-gate.fz, gate.fx];
  const S = gate.w / 20.4; // 門面寬（公尺）→ 橫向縮放
  const xz = (a0: number, b: number, a = a0 * S): P2 => [cx + u[0] * a + n[0] * b, cz + u[1] * a + n[1] * b];
  const y0 = groundY(g, gate.x, gate.z) ?? 0;
  // 尺寸（場景單位）：三層樓高約 1.95
  const colTop = y0 + 1.86;
  // 每側四根圓柱（兩根並排 × 前後兩排）
  for (const s of [-1, 1]) for (const a of [0.5, 0.7]) for (const b of [-0.14, 0.14]) {
    const [x, z] = xz(s * a, b);
    const gy = Math.min(groundY(g, x / M, z / M) ?? y0, y0);
    tube(stone, [x, gy - 0.1, z], [x, colTop, z], 0.058, 0.062, 14);
    tube(stone, [x, gy - 0.1, z], [x, gy + 0.06, z], 0.075, 0.075, 14); // 柱腳
  }
  // 匾額橫樑（中間那一道）
  const ly0 = y0 + 1.24, ly1 = y0 + 1.44;
  block(stone, rectAt(...xz(0, 0), u, n, 0.84 * S, 0.1), ly0, ly1, 0.015);
  // 頂上的大樑（左右一道、前後各一道）＋平屋頂
  block(stone, rectAt(...xz(0, -0.14), u, n, 0.86 * S, 0.06), y0 + 1.72, y0 + 1.84, 0.012);
  block(stone, rectAt(...xz(0, 0.14), u, n, 0.86 * S, 0.06), y0 + 1.72, y0 + 1.84, 0.012);
  for (const s of [-1, 1]) block(stone, rectAt(...xz(s * 0.6, 0), u, n, 0.16 * S, 0.24), y0 + 1.72, y0 + 1.84, 0.012);
  block(stone, rectAt(...xz(0, 0), u, n, 1.02 * S, 0.38), y0 + 1.86, y0 + 1.92, 0.01);
  block(roof, rectAt(...xz(0, 0), u, n, 0.98 * S, 0.34), y0 + 1.92, y0 + 1.97, 0.02);
  // 兩面匾額（朝外那面、朝裡那面）
  const { tex, aspect } = plaqueTexture(gate.text, gate.en);
  for (const s of [1, -1]) {
    const pg = new THREE.PlaneGeometry(0.84 * S, Math.min(0.18, (0.84 * S) / aspect));
    const [px, pz] = xz(0, s * 0.102);
    pg.rotateY(Math.atan2(n[0] * s, n[1] * s));
    pg.translate(px, (ly0 + ly1) / 2, pz);
    plaques.push({ geo: pg, tex });
  }
}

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

/** 人文學院通道盡頭（南端、觀景台轉角外面）的四根高聳圓柱，兩兩一組（2024/12 空拍），頂上白色圓球 */
function buildPillars(stone: Acc, white: THREE.BufferGeometry[]) {
  const g = getGrid();
  for (const [x, z] of [[-28.6, 29.2], [-26, 29.6], [-21, 30.4], [-18.4, 30.8]] as P2[]) {
    const y = groundY(g, x, z) ?? 0;
    tube(stone, [x * M, y - 0.1, z * M], [x * M, y + 2.35, z * M], 0.075, 0.08, 14);
    const ball = new THREE.SphereGeometry(0.095, 14, 10);
    ball.translate(x * M, y + 2.43, z * M);
    white.push(ball);
  }
}

/** 教育學院靠路那一面的院名牆（石砌矮牆，中間一個圓拱） */
function buildEduSign(stone: Acc, plaques: Plaque[]) {
  const edu = campus.buildings.find((b) => b.name === '教育學院');
  if (!edu) return;
  const g = getGrid();
  // 主樓北面（OSM 25.6,-99.8 → 61.9,-95.6）西端往北約 9 公尺
  const u: P2 = [0.993, 0.115], n: P2 = [0.115, -0.993];
  const px = 30.5, pz = -108.3;
  const y = groundY(g, px, pz) ?? 0;
  const cx = px * M, cz = pz * M;
  block(stone, rectAt(cx, cz, u, n, 0.55, 0.06), y - 0.2, y + 0.24, 0.02);
  const { tex, aspect } = plaqueTexture('教育學院', 'COLLEGE OF EDUCATION');
  const pg = new THREE.PlaneGeometry(0.9, Math.min(0.15, 0.9 / aspect));
  pg.rotateY(Math.atan2(n[0], n[1]));
  pg.translate(cx + n[0] * 0.062, y + 0.15, cz + n[1] * 0.062);
  plaques.push({ geo: pg, tex });
}

/**
 * 生命之鏈（勵學坡中段、兩排高大的樹中間的菱形水池；2026-12-08 使用者附照片）：
 * 菱形花崗石池緣、一池水，正中央立著一片半圓形的玻璃（兩片四分之一圓在頂上接起來，盤面朝勵學坡的方向），
 * 玻璃前後各一排白色方柱，往東一道細細的水道、水道頭一塊石墩。照 OSM 勵學坡那個菱形的位置。
 */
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
  const stone = new Acc(), roof = new Acc(), stage = new Acc(), red = new Acc(), blue = new Acc(), yellow = new Acc(), white = new Acc(), dark = new Acc();
  for (const a of [stone, roof, stage, red, blue, yellow, white, dark]) a.b = -1;
  const plaques: Plaque[] = [];
  const balls: THREE.BufferGeometry[] = [];
  buildGate(HUM_GATE, stone, roof, plaques);
  buildGate(GEN_GATE, stone, roof, plaques);
  buildTheater(stage, red, blue, yellow, white, dark);
  buildPillars(stone, balls);
  buildEduSign(stone, plaques);
  const curb = new Acc(), steel = new Acc();
  curb.b = -1; steel.b = -1;
  const water: THREE.BufferGeometry[] = [], glass: THREE.BufferGeometry[] = [];
  buildLifeChain(curb, white, steel, water, glass);
  return {
    parts: [
      { geo: stone.geometry(), color: '#A9ADAF' },
      { geo: roof.geometry(), color: '#7C858C' },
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
    balls,
    plaques,
  };
}

/** 大草原 I ♥ NCNU 旁邊的大樹：闊葉樹放大約四倍，樹冠寬將近 30 公尺 */
function GiantTree() {
  const t = useMemo(() => {
    const spot = giantTreeSpot();
    if (!spot) return null;
    const tg = broadTree(CANOPY.broad, 3);
    registerTreeGeometry(tg.geo, tg.canopy);
    const y = groundY(getGrid(), spot.x, spot.z) ?? 0;
    return { geo: tg.geo, pos: [spot.x * M, y - 0.03, spot.z * M] as V3, mat: new THREE.MeshStandardMaterial({ vertexColors: true, ...CLAY }) };
  }, []);
  if (!t) return null;
  return <mesh geometry={t.geo} material={t.mat} position={t.pos} scale={[0.9, 0.5, 0.9]} rotation={[0, 0.7, 0]} castShadow receiveShadow />;
}

export function CampusArt() {
  const built = useMemo(build, []);
  const mats = useMemo(() => built.parts.map((p) => new THREE.MeshStandardMaterial({ color: p.color, ...CLAY })), [built]);
  const ballMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#F7F5F0', ...CLAY }), []);
  const waterMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#4E7E93', roughness: 0.15, metalness: 0.2, side: THREE.DoubleSide }), []);
  const glassMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#BFE0E6', roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide }), []);
  const plaqueMats = useMemo(() => built.plaques.map((p) => new THREE.MeshStandardMaterial({ map: p.tex, roughness: 0.6, metalness: 0.1 })), [built]);
  return (
    <group>
      {built.parts.map((p, i) => (
        <mesh key={i} geometry={p.geo} material={mats[i]} castShadow receiveShadow />
      ))}
      {built.balls.map((g, i) => (
        <mesh key={`b${i}`} geometry={g} material={ballMat} castShadow />
      ))}
      {built.plaques.map((p, i) => (
        <mesh key={`p${i}`} geometry={p.geo} material={plaqueMats[i]} />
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
