// 暨大的兩個入口（2026-12-07 照 Google 街景〔2026/9〕與 PeoPo 公民新聞 2026/10/22「暨大台21線新校碑巍然揭牌」的照片重做）：
//  - 台21 汽車道入口：橢圓形草地安全島上一座「橫的」校碑——淺灰水泥長座（前面一道可以坐的矮台）、
//    上面一排深紅褐色石板刻金色「國立暨南國際大學」、再上面一排藍色立體英文「NATIONAL CHI NAN UNIVERSITY」；
//    左後方一塊藍色斜板（白色校徽），後面一座很大的銀色 Λ 形鋼架；旁邊兩根旗桿。
//    位置：汽車專用道與台21線之間的橢圓形草地安全島（2026-12-08 島延伸到台21線後搬回真正的位置；以前島沒涵蓋那裡，暫放在汽車道進島處）。
//    碑的長邊順著安全島，正面朝東（台21線的來車），背後是往校園的山坡（照揭牌照片）。
//  - 汽車道進校的環道中間：一棵修剪成圓球的大樹，外圍一圈綠籬、黃色路緣（街景 2026/10 環景照）。
//  - 機車專用道入口（桃米路端）：六米高的直立花崗岩校碑（直書金字「國立暨南國際大學」、右下一塊刻「NCNU」、
//    右後方高低兩塊階梯狀石板，碑頂一盞燈），前面紅磚鋪面。
//  - 汽車道校門（警衛室那一排，2026-12-08 照 Google 街景 2025/9 環景）：路兩側各一根白色方柱（頂上深灰四角小屋頂、
//    上段一片灰色百葉、朝路的那面一盞白色壁燈）；北側警衛室白牆、灰色浪板屋頂、紅磚柱，東端紅磚牆上「國立暨南國際大學
//    NATIONAL CHI NAN UNIVERSITY」；南側紅磚牆上藍色校徽、旁邊一座機車棚；往裡面一點路中間一座崗亭、兩支柵欄、一排白色
//    小柱；進校後兩條車道中間的草地上一排白色雙燈路燈。
// 文字用 Canvas 畫成貼圖（系統的中文字型，楷書優先）。Q 版放大約 1.6 倍，鳥瞰時才看得出來。晚上字會微微發亮、碑頂的燈會亮、旗子會飄。

import { useFrame } from '@react-three/fiber';
import { useMemo } from 'react';
import * as THREE from 'three';
import { CLAY, M } from '../lib/config';
import { Acc, block, capPoly, quad, rectAt, tube, type V3 } from './buildingGeometry';
import { getGrid, groundY } from './grid';
import { glowTexture } from './materials';
import { skyNow } from './skyNow';

const S = 1.6; // Q 版放大
const K = M * S; // 真實公尺 → 場景單位
const SERIF = '"DFKai-SB", "BiauKai", "標楷體", "Noto Serif TC", "PMingLiU", serif';
const SERIF_EN = '"Times New Roman", "Noto Serif", Georgia, serif';

function canvasTex(c: HTMLCanvasElement) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** 直書金字（透明背景，字帶一點陰影，像刻進石頭再貼金） */
function verticalText(text: string, w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d')!;
  const chars = [...text];
  const step = h / chars.length;
  ctx.font = `700 ${Math.floor(Math.min(w * 0.86, step * 0.9))}px ${SERIF}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  chars.forEach((ch, i) => {
    ctx.fillStyle = 'rgba(60,45,20,0.55)';
    ctx.fillText(ch, w / 2 + w * 0.03, step * (i + 0.5) + w * 0.03);
    ctx.fillStyle = '#D8B45A';
    ctx.fillText(ch, w / 2, step * (i + 0.5));
  });
  return canvasTex(c);
}

/** 橫碑的紅褐色石板：8 片、每片一個金字 */
function bandText() {
  const c = document.createElement('canvas');
  c.width = 2048; c.height = 256;
  const ctx = c.getContext('2d')!;
  const chars = [...'國立暨南國際大學'];
  const pw = c.width / chars.length;
  chars.forEach((ch, i) => {
    const x0 = i * pw;
    const g = ctx.createLinearGradient(x0, 0, x0 + pw, c.height);
    g.addColorStop(0, '#74403A');
    g.addColorStop(1, '#5E322D');
    ctx.fillStyle = g;
    ctx.fillRect(x0, 0, pw, c.height);
    ctx.fillStyle = 'rgba(30,12,10,0.55)'; // 石板之間的縫
    ctx.fillRect(x0, 0, 5, c.height);
    ctx.font = `700 196px ${SERIF}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(25,10,8,0.6)';
    ctx.fillText(ch, x0 + pw / 2 + 5, 136);
    ctx.fillStyle = '#E3C07A';
    ctx.fillText(ch, x0 + pw / 2, 131);
  });
  return canvasTex(c);
}

/** 藍色立體英文（白邊） */
function englishText() {
  const c = document.createElement('canvas');
  c.width = 2048; c.height = 192;
  const ctx = c.getContext('2d')!;
  ctx.font = `700 150px ${SERIF_EN}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 14;
  ctx.strokeStyle = '#F4F7FB';
  ctx.strokeText('NATIONAL CHI NAN UNIVERSITY', 1024, 100, 2000);
  ctx.fillStyle = '#2F6CB5';
  ctx.fillText('NATIONAL CHI NAN UNIVERSITY', 1024, 100, 2000);
  return canvasTex(c);
}

/** 校徽（白色線條：外圈＋地球經緯線，示意） */
function emblemText() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 12;
  ctx.beginPath(); ctx.arc(128, 128, 110, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 7;
  ctx.beginPath(); ctx.arc(128, 128, 72, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(128, 128, 32, 72, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(56, 128); ctx.lineTo(200, 128); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(66, 92); ctx.lineTo(190, 92); ctx.moveTo(66, 164); ctx.lineTo(190, 164); ctx.stroke();
  return canvasTex(c);
}

/** 紅磚牆上的校名（深色字、透明背景） */
function wallText() {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 320;
  const ctx = c.getContext('2d')!;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 132px ${SERIF}`;
  ctx.fillStyle = 'rgba(255,240,220,0.35)';
  ctx.fillText('國立暨南國際大學', 514, 118, 1000);
  ctx.fillStyle = '#2A211C';
  ctx.fillText('國立暨南國際大學', 512, 114, 1000);
  ctx.font = `700 60px ${SERIF_EN}`;
  ctx.fillText('NATIONAL CHI NAN UNIVERSITY', 512, 252, 900);
  return canvasTex(c);
}

/** 藍底白線的圓形校徽（南側紅磚牆） */
function emblemBlue() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#2E62B0';
  ctx.beginPath(); ctx.arc(128, 128, 122, 0, Math.PI * 2); ctx.fill();
  ctx.drawImage(emblemText().image as HTMLCanvasElement, 24, 24, 208, 208);
  return canvasTex(c);
}

/** 國旗與校旗 */
function flagText(kind: 'roc' | 'school') {
  const c = document.createElement('canvas');
  c.width = 192; c.height = 128;
  const ctx = c.getContext('2d')!;
  if (kind === 'roc') {
    ctx.fillStyle = '#D52B2E'; ctx.fillRect(0, 0, 192, 128);
    ctx.fillStyle = '#123E8C'; ctx.fillRect(0, 0, 96, 64);
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2, r = i % 2 ? 13 : 24;
      ctx.lineTo(48 + Math.cos(a) * r, 32 + Math.sin(a) * r);
    }
    ctx.fill();
    ctx.fillStyle = '#123E8C'; ctx.beginPath(); ctx.arc(48, 32, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(48, 32, 9, 0, Math.PI * 2); ctx.fill();
  } else {
    // 校旗（街景：白底、中間藍色校徽）
    ctx.fillStyle = '#F7F8FA'; ctx.fillRect(0, 0, 192, 128);
    ctx.fillStyle = '#2E62B0'; ctx.beginPath(); ctx.arc(96, 64, 44, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(96, 64, 34, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(96, 64, 15, 34, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(62, 64); ctx.lineTo(130, 64); ctx.stroke();
  }
  return canvasTex(c);
}

/** 放置點（OSM 公尺）。yaw＝正面朝向（0＝朝 +z 南方） */
export const CAR_MONUMENT = { x: 825.5, z: 182, yaw: 1.12 };
export const LOOP_TREE = { x: 671, z: 27 };
/** 機車道校門（2026-12-08 使用者：改到機車道往上一段、桃米警衛室旁；碑在路西側、面向上山的來車） */
export const MOTO_STELE = { x: 234, z: 410, yaw: -0.38 }; // 在警衛室前（下坡那一側）、跟警衛室同在路東側
/** 桃米警衛室（路東側，正面朝路） */
// 2026-12-09 使用者附座標＋衛星圖：警衛室在機車道（245,280）那個彎的東側，正面朝路（以前放在往南 120 公尺的 240,399）
export const MOTO_GUARD = { x: 253.0, z: 272.0, yaw: -0.781 };
/** 汽車道校門（兩根白柱的中間，OSM 公尺）；街景拍攝點 23.950615, 120.935877＝(659, 20) */
export const CAR_GATE = { x: 645, z: 23.2 };
/** 校門那一段路的方向（往外＝往東） */
const GATE_DIR: [number, number] = [0.994, 0.11];
/** 進校後兩條車道（往行政區、往大學路）中間草地上的路燈 */
export const GATE_MEDIAN_LAMPS: Array<[number, number]> = [[624, 20], [611, 18.5], [598, 17.5], [585, 16.5], [572, 15.5]];
/** 路燈、樹要讓開的範圍（公尺） */
export const GATE_CLEAR: Array<[number, number, number]> = [
  [CAR_MONUMENT.x, CAR_MONUMENT.z, 24],
  [LOOP_TREE.x, LOOP_TREE.z, 14],
  [MOTO_STELE.x, MOTO_STELE.z, 15],
  [MOTO_GUARD.x, MOTO_GUARD.z, 10],
  [247, 296, 9], [241, 281, 9], [229, 273, 9], [125, 697, 7], // 桃米路指路牌（BusStop.tsx TaomiSign） // 警衛室前的黃色水馬（BusStop.tsx MotoBarrier）
  [641, 21, 17],
  ...GATE_MEDIAN_LAMPS.map(([x, z]) => [x, z, 4] as [number, number, number]),
];

const ellipse = (cx: number, cz: number, u: [number, number], n: [number, number], a: number, b: number, N = 40): Array<[number, number]> =>
  Array.from({ length: N }, (_, i) => {
    const t = (i / N) * Math.PI * 2;
    return [cx + u[0] * Math.cos(t) * a + n[0] * Math.sin(t) * b, cz + u[1] * Math.cos(t) * a + n[1] * Math.sin(t) * b];
  });

interface TextPlane { pos: THREE.Vector3; yaw: number; w: number; h: number; kind: 'band' | 'en' | 'emblem' | 'stele' | 'ncnu' | 'wall' | 'emblemBlue' }
/** 四角錐小屋頂（白柱、崗亭頂上）：pos＝底面中心，r＝底面半對角線，yaw＝跟著路的方向轉 */
interface Cap { pos: THREE.Vector3; r: number; h: number; yaw: number }
interface FlagSpot { pos: THREE.Vector3; yaw: number; kind: 'roc' | 'school' }

function buildGate() {
  const g = getGrid();
  const A = {
    concrete: new Acc(), maroon: new Acc(), steel: new Acc(), blue: new Acc(), granite: new Acc(), granite2: new Acc(),
    lawn: new Acc(), curbGrey: new Acc(), curbYellow: new Acc(), hedge: new Acc(), trunk: new Acc(),
    pole: new Acc(), brick: new Acc(), lamp: new Acc(),
    white: new Acc(), brick2: new Acc(), roofGrey: new Acc(), glass: new Acc(), red: new Acc(),
    ufo: new Acc(), palmTrunk: new Acc(), palmLeaf: new Acc(),
  };
  for (const a of Object.values(A)) a.b = -1;
  const texts: TextPlane[] = [];
  const flags: FlagSpot[] = [];
  const lamps: THREE.Vector3[] = [];
  const whiteLamps: THREE.Vector3[] = [];
  const caps: Cap[] = [];
  /** 新校碑周圍的草叢：圓圓的矮灌木（位置、半徑；場景單位） */
  const bushes: Array<[number, number, number, number]> = [];

  // ---------- 台21 汽車道入口：橫式校碑（2026-12-08 使用者附 Google 街景 2026/10 重做） ----------
  // 正面朝東邊的台21線（街景從台21線拍）；周圍沒有橢圓路緣，整片種草叢；碑後面幾棵椰子樹；右前方一支超高的「飛碟燈」。
  {
    const m = CAR_MONUMENT;
    const yaw = m.yaw; // 正面朝台21線（使用者 2026-12-08：朝台21那一側，椰子樹在碑的後方＝靠山那側）
    const y0 = groundY(g, m.x, m.z) ?? 0;
    const n: [number, number] = [Math.sin(yaw), Math.cos(yaw)], u: [number, number] = [n[1], -n[0]];
    const cx = m.x * M, cz = m.z * M;
    // a＝沿碑長方向（真實公尺，正面看過去往右為正）、b＝前後（往前為正）
    const xz = (a: number, b: number): [number, number] => [cx + (u[0] * a + n[0] * b) * K, cz + (u[1] * a + n[1] * b) * K];
    const gyAt = (a: number, b: number) => { const q = xz(a, b); return groundY(g, q[0] / M, q[1] / M) ?? y0; };
    const P = (a: number, b: number, y: number): V3 => { const p = xz(a, b); return [p[0], y0 + y * K, p[1]]; };
    const box = (acc: Acc, a: number, b: number, ha: number, hb: number, ya: number, yb: number, r = 0.012) =>
      block(acc, rectAt(...xz(a, b), u, n, ha * K, hb * K), ya <= 0 ? y0 - 0.8 : y0 + ya * K, y0 + yb * K, r);
    const rnd = (() => { let t = 2112; return () => { t = (t * 16807) % 2147483647; return t / 2147483647; }; })();

    // Λ 形鋼架（碑後面偏左）：頂點約 6 公尺高、頂上一小段平的
    const top = 5.9, back = -1.2;
    tube(A.steel, P(-3.3, back, 0), P(-1.95, back, top), 0.16 * K, 0.16 * K, 4);
    tube(A.steel, P(2.4, back, 0), P(-1.35, back, top), 0.16 * K, 0.16 * K, 4);
    tube(A.steel, P(-2.05, back, top), P(-1.25, back, top), 0.18 * K, 0.18 * K, 4);

    // 藍色山形板（碑後面左半邊）：左邊一道直邊、上緣像山稜往右下降，左上角一個白色校徽
    {
      const bb = -0.7, th = 0.1;
      const outline: Array<[number, number]> = [[-4.1, 1.9], [0.9, 1.9], [0.9, 2.55], [-0.6, 3.2], [-2.0, 3.35], [-3.0, 4.3], [-4.1, 4.3]];
      const tris = THREE.ShapeUtils.triangulateShape(outline.map(([x, y]) => new THREE.Vector2(x, y)), []);
      for (const sd of [1, -1]) {
        const nn: V3 = [n[0] * sd, 0, n[1] * sd];
        for (const [i, j, k] of tris) {
          const q = [outline[i], outline[j], outline[k]].map(([a2, y2]) => P(a2, bb + sd * th, y2));
          quad(A.blue, [q[0], q[1], q[2], q[2]], nn);
        }
      }
      for (let i = 0; i < outline.length; i++) {
        const [a0, ya] = outline[i], [a1, yb] = outline[(i + 1) % outline.length];
        const dx = a1 - a0, dy = yb - ya, l = Math.hypot(dx, dy) || 1;
        const on = [dy / l, -dx / l];
        quad(A.blue, [P(a0, bb + th, ya), P(a1, bb + th, yb), P(a1, bb - th, yb), P(a0, bb - th, ya)], [u[0] * on[0], on[1], u[1] * on[0]]);
      }
      const ep = xz(-3.25, bb + th + 0.02);
      texts.push({ pos: new THREE.Vector3(ep[0], y0 + 3.72 * K, ep[1]), yaw, w: 1.05 * K, h: 1.05 * K, kind: 'emblem' });
    }

    // 白色水泥長座（低、寬）＋前面一階
    box(A.concrete, 0, 0, 6.0, 0.8, 0, 1.0, 0.03);
    box(A.concrete, 0, 1.05, 5.2, 0.3, 0, 0.4, 0.02);
    // 淺灰石框＋紅褐色石板（金字）
    box(A.granite, 0, -0.05, 5.75, 0.36, 0.95, 2.5, 0.015);
    box(A.maroon, 0, -0.05, 5.55, 0.38, 1.12, 2.33, 0.008);
    texts.push((() => { const p = xz(0, -0.05 + 0.384); return { pos: new THREE.Vector3(p[0], y0 + 1.725 * K, p[1]), yaw, w: 11.0 * K, h: 1.18 * K, kind: 'band' as const }; })());
    // 碑頂：藍色立體英文校名（正面看得到；2026-12-08 使用者：上面還要有 National Chi Nan University）
    box(A.granite, 0, 0.12, 5.4, 0.12, 2.5, 2.56, 0.01);
    { const p = xz(0.1, 0.25); texts.push({ pos: new THREE.Vector3(p[0], y0 + 3.02 * K, p[1]), yaw, w: 10.8 * K, h: 1.0 * K, kind: 'en' }); }
    // 背面：藍色英文校名
    { const p = xz(0, -0.05 - 0.384); texts.push({ pos: new THREE.Vector3(p[0], y0 + 1.725 * K, p[1]), yaw: yaw + Math.PI, w: 10.6 * K, h: 1.0 * K, kind: 'en' }); }

    // 旗桿兩根（碑後面偏右）：國旗、校旗
    for (const [a, kind] of [[1.4, 'roc'], [2.6, 'school']] as const) {
      const tip = P(a, -3.0, 10.3);
      tube(A.pole, P(a, -3.0, 0), tip, 0.07 * K, 0.05 * K, 8);
      tube(A.pole, tip, [tip[0], tip[1] + 0.15 * K, tip[2]], 0.1 * K, 0.1 * K, 8);
      flags.push({ pos: new THREE.Vector3(tip[0], tip[1] - 0.85 * K, tip[2]), yaw, kind });
    }

    // 飛碟燈：右前方一支超高的燈桿，頂上一個扁扁的圓盤（底面一圈投光燈）
    {
      const fa = 12, fb = 1.5, H = 30;
      const yb = (gyAt(fa, fb) - y0) / K;
      tube(A.pole, P(fa, fb, yb - 0.5), P(fa, fb, yb + H * 0.55), 0.42 * K, 0.34 * K, 12);
      tube(A.pole, P(fa, fb, yb + H * 0.55), P(fa, fb, yb + H - 0.6), 0.34 * K, 0.26 * K, 12);
      const ufo = A.ufo;
      tube(ufo, P(fa, fb, yb + H - 1.0), P(fa, fb, yb + H - 0.25), 0.45 * K, 3.1 * K, 28);
      tube(ufo, P(fa, fb, yb + H - 0.25), P(fa, fb, yb + H + 0.05), 3.25 * K, 3.25 * K, 28);
      tube(ufo, P(fa, fb, yb + H + 0.05), P(fa, fb, yb + H + 0.55), 3.0 * K, 0.6 * K, 28);
      tube(A.pole, P(fa, fb, yb + H + 0.55), P(fa, fb, yb + H + 1.6), 0.05 * K, 0.03 * K, 6);
      for (let i = 0; i < 8; i++) {
        const t = (i / 8) * Math.PI * 2;
        const q = P(fa + Math.cos(t) * 2.0, fb + Math.sin(t) * 2.0, yb + H - 0.55);
        lamps.push(new THREE.Vector3(q[0], q[1], q[2]));
      }
    }

    // 碑後面的椰子樹：彎彎的灰褐樹幹＋一圈往下垂的羽狀葉
    for (const [pa, pb, h] of [[-7.5, -4.6, 8.5], [-4, -5.6, 10], [0.2, -4.8, 9], [4.8, -5.7, 10.5], [8.5, -4.5, 8]] as const) {
      const lean = rnd() * Math.PI * 2, lx = Math.cos(lean) * 0.9, lz = Math.sin(lean) * 0.9;
      const yb = (gyAt(pa, pb) - y0) / K;
      let prev = P(pa, pb, yb - 0.3);
      for (let i = 1; i <= 5; i++) {
        const t = i / 5;
        const cur = P(pa + lx * t * t, pb + lz * t * t, yb + h * t);
        tube(A.palmTrunk, prev, cur, (0.26 - 0.06 * t) * K, (0.26 - 0.06 * t) * K, 7);
        prev = cur;
      }
      const crown = prev;
      const NF = 9;
      for (let f = 0; f < NF; f++) {
        const ang = (f / NF) * Math.PI * 2 + rnd() * 0.4;
        const dx = Math.cos(ang), dz = Math.sin(ang);
        const L = 3.6 + rnd() * 0.8;
        const pts: V3[] = [];
        for (let k = 0; k <= 4; k++) {
          const t = k / 4, r = L * t * K, drop = (Math.sin(t * Math.PI * 0.5) * 0.6 - t * t * 2.0) * K;
          pts.push([crown[0] + (u[0] * dx + n[0] * dz) * r, crown[1] + drop, crown[2] + (u[1] * dx + n[1] * dz) * r]);
        }
        const sx = -(u[1] * dx + n[1] * dz), sz = u[0] * dx + n[0] * dz; // 葉子的寬度方向（水平、垂直於葉軸）
        for (let k = 0; k < 4; k++) {
          const w0 = Math.sin(((k) / 4) * Math.PI) * 0.55 * K + 0.05 * K, w1 = Math.sin(((k + 1) / 4) * Math.PI) * 0.55 * K + 0.02 * K;
          const a0 = pts[k], a1 = pts[k + 1];
          const q: V3[] = [[a0[0] - sx * w0, a0[1], a0[2] - sz * w0], [a1[0] - sx * w1, a1[1], a1[2] - sz * w1], [a1[0] + sx * w1, a1[1], a1[2] + sz * w1], [a0[0] + sx * w0, a0[1], a0[2] + sz * w0]];
          quad(A.palmLeaf, q, [0, 1, 0]);
          quad(A.palmLeaf, q, [0, -1, 0]);
        }
      }
    }

    // 整片草叢：碑的前面、兩側一叢叢低矮灌木（讓開碑座、旗桿、燈桿）
    for (let i = 0; i < 70; i++) {
      const a = (rnd() * 2 - 1) * 12.5, b = -6 + rnd() * 11.5;
      if (Math.abs(a) < 7 && b > -4 && b < 2.2) continue;
      if (Math.hypot(a - 12, b - 1.5) < 2) continue;
      const r = 0.5 + rnd() * 0.5;
      const yb = (gyAt(a, b) - y0) / K;
      const q = P(a, b, yb);
      bushes.push([q[0], q[1], q[2], r * K]);
    }
  }

  // ---------- 環道中間：圓球大樹＋綠籬＋黃色路緣 ----------
  const treeAt = new THREE.Vector3();
  {
    const t = LOOP_TREE;
    const y0 = groundY(g, t.x, t.z) ?? 0;
    const cx = t.x * M, cz = t.z * M;
    treeAt.set(cx, y0, cz);
    const u: [number, number] = [1, 0], n: [number, number] = [0, 1];
    // 黃色只有路緣最上面一圈；底下是草地色的土台（島緣地勢往下時不會露出一大片黃色）
    block(A.lawn, ellipse(cx, cz, u, n, 1.07, 1.07, 36), y0 - 0.5, y0 - 0.01, 0);
    block(A.curbYellow, ellipse(cx, cz, u, n, 1.05, 1.05, 36), y0 - 0.02, y0 + 0.06, 0);
    const inner = ellipse(cx, cz, u, n, 0.99, 0.99, 36);
    block(A.lawn, inner, y0 - 0.3, y0 + 0.07, 0);
    capPoly(A.lawn, inner, y0 + 0.07);
    const NH = 22;
    for (let i = 0; i < NH; i++) {
      const a = (i / NH) * Math.PI * 2;
      const x = cx + Math.cos(a) * 0.86, z = cz + Math.sin(a) * 0.86;
      tube(A.hedge, [x, y0 + 0.08, z], [x, y0 + 0.21, z], 0.13, 0.11, 8);
    }
    tube(A.trunk, [cx, y0, cz], [cx, y0 + 0.45, cz], 0.07, 0.055, 8);
  }

  // ---------- 機車專用道入口：直立校碑 ----------
  {
    const st = MOTO_STELE;
    const y0 = groundY(g, st.x, st.z) ?? 0;
    const cx = st.x * M, cz = st.z * M;
    const n: [number, number] = [Math.sin(st.yaw), Math.cos(st.yaw)], u: [number, number] = [n[1], -n[0]];
    const xz = (a: number, b: number): [number, number] => [cx + (u[0] * a + n[0] * b) * K, cz + (u[1] * a + n[1] * b) * K];
    // 前面的紅磚鋪面、矮石座
    // 坡道很窄：鋪面、石座都小小的，也不往下延伸太深（不然島緣地勢往下時會露出一大塊）
    block(A.brick, rectAt(...xz(0.3, 1.5), u, n, 2.1 * K, 0.8 * K), y0 - 0.1, y0 + 0.03, 0.02);
    block(A.granite2, rectAt(...xz(0.4, -0.05), u, n, 2.1 * K, 0.85 * K), y0 - 0.15, y0 + 0.35 * K, 0.02);
    const yb = y0 + 0.35 * K;
    // 右後方高低兩塊階梯狀石板
    block(A.granite2, rectAt(...xz(1.25, -0.35), u, n, 0.45 * K, 0.4 * K), yb, yb + 4.6 * K, 0.01);
    block(A.granite2, rectAt(...xz(1.85, -0.2), u, n, 0.55 * K, 0.45 * K), yb, yb + 3.6 * K, 0.01);
    // 主碑：直書金字
    const H = 6;
    block(A.granite, rectAt(...xz(0, 0), u, n, 0.9 * K, 0.42 * K), yb, yb + H * K, 0.012);
    block(A.granite, rectAt(...xz(-0.95, -0.1), u, n, 0.12 * K, 0.3 * K), yb, yb + (H - 0.4) * K, 0.008);
    // 右下一塊刻 NCNU
    block(A.granite, rectAt(...xz(1.4, 0.15), u, n, 0.55 * K, 0.4 * K), yb, yb + 2.2 * K, 0.01);
    // 碑頂的燈
    const top = xz(0, 0);
    tube(A.lamp, [top[0], yb + H * K, top[1]], [top[0], yb + (H + 0.5) * K, top[1]], 0.06 * K, 0.06 * K, 6);
    lamps.push(new THREE.Vector3(top[0], yb + (H + 0.75) * K, top[1]));
    for (const side of [1, -1]) {
      const yaw = st.yaw + (side < 0 ? Math.PI : 0);
      const p1 = xz(0, side * (0.42 + 0.01));
      texts.push({ pos: new THREE.Vector3(p1[0], yb + H * 0.52 * K, p1[1]), yaw, w: 1.3 * K, h: H * 0.86 * K, kind: 'stele' });
      const p2 = xz(1.4, 0.15 + side * (0.4 + 0.01));
      texts.push({ pos: new THREE.Vector3(p2[0], yb + 1.1 * K, p2[1]), yaw, w: 0.75 * K, h: 1.9 * K, kind: 'ncnu' });
    }
  }

  // ---------- 汽車道校門（警衛室、閘門）----------
  {
    type V2 = [number, number];
    const d = GATE_DIR, sd: V2 = [-GATE_DIR[1], GATE_DIR[0]]; // sd＝橫過路、往南
    const capYaw = -Math.atan2(d[1], d[0]);
    /** 路上的點：a＝沿路往外（公尺）、b＝往南（公尺） */
    const om = (a: number, b: number): V2 => [CAR_GATE.x + d[0] * a + sd[0] * b, CAR_GATE.z + d[1] * a + sd[1] * b];
    /** 局部座標：原點 o（OSM 公尺）、u＝長邊、n＝正面。box 的長寬用地圖公尺（M），boxK 用 Q 版公尺（K）；高度都用 K */
    const frame = (o: V2, u: V2, n: V2) => {
      const y0 = groundY(g, o[0], o[1]) ?? 0;
      const xz = (a: number, b: number): V2 => [(o[0] + u[0] * a + n[0] * b) * M, (o[1] + u[1] * a + n[1] * b) * M];
      const at = (a: number, b: number, y: number): V3 => { const p = xz(a, b); return [p[0], y0 + y * K, p[1]]; };
      const box = (acc: Acc, a: number, b: number, ha: number, hb: number, ya: number, yb: number, r = 0.01) =>
        block(acc, rectAt(...xz(a, b), u, n, ha * M, hb * M), ya <= 0 ? y0 - 0.3 : y0 + ya * K, y0 + yb * K, r);
      const boxK = (acc: Acc, a: number, b: number, ha: number, hb: number, ya: number, yb: number, r = 0.008) => {
        const p = xz(0, 0), du = (a * K) / M, dn = (b * K) / M;
        block(acc, rectAt(p[0] + (u[0] * du + n[0] * dn) * M, p[1] + (u[1] * du + n[1] * dn) * M, u, n, ha * K, hb * K), ya <= 0 ? y0 - 0.3 : y0 + ya * K, y0 + yb * K, r);
      };
      const atK = (a: number, b: number, y: number): V3 => {
        const p = xz(0, 0);
        return [p[0] + (u[0] * a + n[0] * b) * K, y0 + y * K, p[1] + (u[1] * a + n[1] * b) * K];
      };
      return { y0, xz, at, atK, box, boxK };
    };
    const yawOf = (n: V2) => Math.atan2(n[0], n[1]);

    // 路兩側的白色方柱：頂上四角小屋頂、上段灰色百葉、朝路那面一盞白色壁燈
    for (const side of [-1, 1]) {
      const n: V2 = [-sd[0] * side, -sd[1] * side]; // 朝路中間
      const f = frame(om(0, side * 5.6), d, n);
      f.boxK(A.concrete, 0, 0, 0.74, 0.74, 0, 0.3, 0.02);
      f.boxK(A.white, 0, 0, 0.65, 0.65, 0.3, 5.0, 0.02);
      for (const yy of [1.5, 2.6]) f.boxK(A.concrete, 0, 0, 0.66, 0.66, yy, yy + 0.06, 0.005); // 石材分縫
      f.boxK(A.roofGrey, 0, 0.64, 0.42, 0.05, 3.4, 4.5, 0.005);
      f.boxK(A.roofGrey, -0.64, 0, 0.05, 0.42, 3.4, 4.5, 0.005);
      f.boxK(A.white, 0, 0, 0.92, 0.92, 5.0, 5.18, 0.012);
      const c = f.atK(0, 0, 5.18);
      caps.push({ pos: new THREE.Vector3(...c), r: 1.0 * K * Math.SQRT2, h: 0.8 * K, yaw: capYaw });
      // 壁燈：深色小頂蓋＋發白光的燈罩
      f.boxK(A.lamp, 0, 0.78, 0.16, 0.14, 3.0, 3.08, 0.004);
      f.boxK(A.lamp, 0, 0.68, 0.05, 0.06, 2.55, 3.0, 0.004);
      whiteLamps.push(new THREE.Vector3(...f.atK(0, 0.8, 2.78)));
    }

    // 北側警衛室（OSM 外框的方向）：白牆、灰色浪板屋頂、白色封簷、紅磚柱；東端紅磚牆上校名、旁邊幾片紅磚格柵
    {
      const u: V2 = [0.768, -0.64], n: V2 = [0.64, 0.768];
      const f = frame([647, 5.5], u, n);
      f.box(A.concrete, -2.5, -0.2, 5.7, 3.4, 0, 0.12, 0.01);
      f.box(A.white, -2.5, -0.8, 5.3, 2.4, 0.12, 3.0, 0.015);
      for (const sa of [-6.6, -4.6, -1.0]) f.box(A.glass, sa, 1.62, 0.7, 0.05, 1.0, 2.2, 0.004);
      for (const sa of [-7.6, -3.0, 1.2]) f.box(A.brick2, sa, 2.9, 0.35, 0.35, 0.12, 2.85, 0.01);
      f.box(A.white, -2.4, -0.15, 6.2, 3.65, 2.85, 3.05, 0.01);
      f.box(A.roofGrey, -2.4, -0.15, 6.3, 3.75, 3.05, 3.2, 0.015);
      f.box(A.roofGrey, -2.4, -0.15, 6.0, 1.7, 3.2, 3.45, 0.02);
      // 校名紅磚牆
      f.box(A.brick2, 4.0, 2.1, 2.4, 0.4, 0, 3.0, 0.012);
      f.box(A.concrete, 4.0, 2.1, 2.5, 0.48, 3.0, 3.12, 0.01);
      const tp = f.xz(4.0, 2.5 + 0.03);
      texts.push({ pos: new THREE.Vector3(tp[0], f.y0 + 1.7 * K, tp[1]), yaw: yawOf(n), w: 4.5 * M, h: 4.5 * M * (320 / 1024), kind: 'wall' });
      for (const sf of [6.95, 7.55, 8.15]) f.box(A.brick2, sf, 1.95, 0.16, 0.55, 0, 2.8, 0.008);
    }

    // 南側：紅磚牆上藍色校徽、紅磚格柵、機車棚（紅磚後牆、紅磚柱、灰色浪板屋頂）
    {
      const u: V2 = [0.94, 0.34], n: V2 = [0.34, -0.94];
      const f = frame([647, 34], u, n);
      f.box(A.concrete, -0.2, 0, 6.3, 2.9, 0, 0.12, 0.01);
      f.box(A.brick2, 3.8, 1.3, 2.2, 0.4, 0, 2.7, 0.012);
      f.box(A.concrete, 3.8, 1.3, 2.3, 0.48, 2.7, 2.82, 0.01);
      const ep = f.xz(3.8, 1.7 + 0.03);
      texts.push({ pos: new THREE.Vector3(ep[0], f.y0 + 1.5 * K, ep[1]), yaw: yawOf(n), w: 1.5 * K, h: 1.5 * K, kind: 'emblemBlue' });
      for (const sf of [-0.2, 0.4, 1.0]) f.box(A.brick2, sf, 1.15, 0.15, 0.55, 0, 2.65, 0.008);
      f.box(A.brick2, -3.5, -2.3, 2.5, 0.3, 0, 2.6, 0.01);
      for (const sa of [-5.8, -1.3]) f.box(A.brick2, sa, 1.9, 0.33, 0.33, 0.12, 2.8, 0.01);
      f.box(A.white, -3.4, -0.3, 3.0, 2.7, 2.8, 3.0, 0.01);
      f.box(A.roofGrey, -3.4, -0.3, 3.1, 2.8, 3.0, 3.15, 0.015);
      f.box(A.roofGrey, -3.4, -0.3, 2.9, 1.2, 3.15, 3.38, 0.02);
    }

    // 路中間的崗亭（白色小屋、藍色招牌帶、深灰四角屋頂）＋兩支柵欄（進校那支舉起來、出校那支放下）
    {
      const f = frame(om(-9, 0), d, sd);
      f.box(A.curbGrey, 0, 0, 3.6, 1.2, 0, 0.18, 0.02);
      f.boxK(A.white, 0.3, 0, 0.75, 0.65, 0.18, 2.6, 0.012);
      f.boxK(A.glass, 0.3, 0, 0.77, 0.48, 1.1, 2.2, 0.004);
      f.boxK(A.glass, 0.3, 0, 0.55, 0.67, 1.1, 2.2, 0.004);
      f.boxK(A.blue, 0.3, 0, 0.8, 0.7, 2.6, 2.88, 0.006);
      f.boxK(A.red, 0.3, 0, 0.81, 0.71, 2.64, 2.7, 0.003);
      caps.push({ pos: new THREE.Vector3(...f.atK(0.3, 0, 2.88)), r: 1.02 * K * Math.SQRT2, h: 0.65 * K, yaw: capYaw });
      for (const side of [-1, 1]) {
        const bf = frame(om(side < 0 ? -11.2 : -6.8, side * 0.85), d, sd);
        bf.boxK(A.white, 0, 0, 0.2, 0.2, 0.18, 1.15, 0.01);
        bf.boxK(A.red, 0, 0, 0.21, 0.21, 0.85, 0.95, 0.004);
        const raised = side > 0;
        const p0 = bf.atK(0, 0, 1.05);
        const len = 3.0; // 地圖公尺（擋住一個車道）
        const dir: V3 = raised ? [sd[0] * side * 0.34, 0.94 * (K / M), sd[1] * side * 0.34] : [sd[0] * side, 0, sd[1] * side];
        const N = 6;
        for (let i = 0; i < N; i++) {
          const t0 = i / N, t1 = (i + 1) / N;
          const q0: V3 = [p0[0] + dir[0] * len * M * t0, p0[1] + dir[1] * len * M * t0, p0[2] + dir[2] * len * M * t0];
          const q1: V3 = [p0[0] + dir[0] * len * M * t1, p0[1] + dir[1] * len * M * t1, p0[2] + dir[2] * len * M * t1];
          tube(i % 2 ? A.red : A.white, q0, q1, 0.05 * K, 0.05 * K, 6);
        }
      }
      // 崗亭往外一排白色小柱（隔開進出車道）
      for (let a = -4.6; a <= 3.6; a += 1.35) {
        const pf = frame(om(a, 0), d, sd);
        tube(A.white, pf.atK(0, 0, 0), pf.atK(0, 0, 0.85), 0.075 * K, 0.07 * K, 8);
        tube(A.red, pf.atK(0, 0, 0.58), pf.atK(0, 0, 0.68), 0.08 * K, 0.08 * K, 8);
      }
    }

    // 進校後兩條車道中間草地上的白色雙燈路燈（燈臂橫過路）
    for (const [x, z] of GATE_MEDIAN_LAMPS) {
      const f = frame([x, z], d, sd);
      const H = 7.5;
      tube(A.white, f.atK(0, 0, 0), f.atK(0, 0, H), 0.11 * K, 0.07 * K, 8);
      for (const side of [-1, 1]) {
        const end = f.atK(0, side * 1.1, H + 0.25);
        tube(A.white, f.atK(0, 0, H - 0.05), end, 0.05 * K, 0.04 * K, 6);
        tube(A.white, end, [end[0], end[1] - 0.18 * K, end[2]], 0.13 * K, 0.1 * K, 8);
        whiteLamps.push(new THREE.Vector3(end[0], end[1] - 0.24 * K, end[2]));
      }
    }
  }

  return {
    parts: [
      { geo: A.concrete.geometry(), color: '#DCDAD5', metal: false },
      { geo: A.maroon.geometry(), color: '#6A3832', metal: false },
      { geo: A.steel.geometry(), color: '#C9CDD3', metal: true },
      { geo: A.blue.geometry(), color: '#2B5FAE', metal: false },
      { geo: A.granite.geometry(), color: '#C9C7C1', metal: false },
      { geo: A.granite2.geometry(), color: '#B5B3AE', metal: false },
      { geo: A.lawn.geometry(), color: '#7CC46A', metal: false },
      { geo: A.curbGrey.geometry(), color: '#C2C0BB', metal: false },
      { geo: A.curbYellow.geometry(), color: '#E9C23A', metal: false },
      { geo: A.hedge.geometry(), color: '#4F9A45', metal: false },
      { geo: A.trunk.geometry(), color: '#7A5236', metal: false },
      { geo: A.pole.geometry(), color: '#F2F2F2', metal: false },
      { geo: A.brick.geometry(), color: '#B9735A', metal: false },
      { geo: A.lamp.geometry(), color: '#2C2E34', metal: false },
      { geo: A.white.geometry(), color: '#F1EFEA', metal: false },
      { geo: A.brick2.geometry(), color: '#B98A70', metal: false },
      { geo: A.roofGrey.geometry(), color: '#8F9397', metal: false },
      { geo: A.glass.geometry(), color: '#55687C', metal: false },
      { geo: A.red.geometry(), color: '#D2483C', metal: false },
      { geo: A.ufo.geometry(), color: '#4E5B57', metal: true },
      { geo: A.palmTrunk.geometry(), color: '#8E7B66', metal: false },
      { geo: A.palmLeaf.geometry(), color: '#4E9A3E', metal: false },
    ],
    texts,
    flags,
    lamps,
    whiteLamps,
    caps,
    treeAt,
    bushes,
  };
}

/** 新校碑周圍的草叢：一叢叢壓扁的圓球（一個 InstancedMesh） */
function Bushes({ list }: { list: Array<[number, number, number, number]> }) {
  const mesh = useMemo(() => {
    const geo = new THREE.IcosahedronGeometry(1, 2);
    const mat = new THREE.MeshStandardMaterial({ color: '#4F9A45', ...CLAY, flatShading: false });
    const m = new THREE.InstancedMesh(geo, mat, list.length);
    const o = new THREE.Object3D(), c = new THREE.Color();
    list.forEach(([x, y, z, r], i) => {
      o.position.set(x, y + r * 0.15, z);
      o.scale.set(r, r * 0.62, r);
      o.rotation.set(0, i * 1.7, 0);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      m.setColorAt(i, c.set(i % 3 === 0 ? '#5AA84C' : i % 3 === 1 ? '#4A9140' : '#63B356'));
    });
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }, [list]);
  return <primitive object={mesh} />;
}

/** 旗子：一片有 10 段的平面，用頂點位置做波浪（每幀只動 22 個頂點） */
function Flag({ spot, tex }: { spot: FlagSpot; tex: THREE.Texture }) {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(1.5 * K, 1.0 * K, 10, 1);
    g.translate(0.75 * K, 0, 0);
    return g;
  }, []);
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: 0.8 }), [tex]);
  const base = useMemo(() => Float32Array.from(geo.attributes.position.array as Float32Array), [geo]);
  const phase = useMemo(() => Math.random() * 6, []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime + phase;
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = base[i * 3];
      pos.setZ(i, Math.sin(t * 3.2 - x * 30) * 0.12 * x);
    }
    pos.needsUpdate = true;
  });
  return <mesh geometry={geo} material={mat} position={spot.pos} rotation={[0, spot.yaw - Math.PI / 2 + 0.6, 0]} />;
}

export function CampusGate() {
  const built = useMemo(buildGate, []);
  const mats = useMemo(
    () => built.parts.map((p) => new THREE.MeshStandardMaterial({ color: p.color, ...CLAY, ...(p.metal ? { roughness: 0.38, metalness: 0.55 } : {}) })),
    [built],
  );
  const texMats = useMemo(() => {
    const mk = (map: THREE.Texture, transparent = true) =>
      new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: new THREE.Color('#ffffff'), emissiveIntensity: 0, transparent, roughness: 0.6, metalness: 0.1, polygonOffset: true, polygonOffsetFactor: -2 });
    return {
      band: mk(bandText(), false),
      en: mk(englishText()),
      emblem: mk(emblemText()),
      stele: mk(verticalText('國立暨南國際大學', 128, 1024)),
      ncnu: mk(verticalText('NCNU', 128, 512)),
      wall: mk(wallText()),
      emblemBlue: mk(emblemBlue()),
    };
  }, []);
  const flagTex = useMemo(() => ({ roc: flagText('roc'), school: flagText('school') }), []);
  const plane = useMemo(() => new THREE.PlaneGeometry(1, 1), []);
  const lampMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#FFF3D6', emissive: new THREE.Color('#FFD58A'), emissiveIntensity: 0 }), []);
  const lampGeo = useMemo(() => new THREE.SphereGeometry(0.035, 12, 8), []);
  // 白燈（校門白柱上的壁燈、分隔島路燈）：白天乳白，晚上發白光＋柔和光暈（一個 Points，沒有真的光源）
  const whiteMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#F7F9FC', emissive: new THREE.Color('#EAF2FF'), emissiveIntensity: 0 }), []);
  const whiteGeo = useMemo(() => new THREE.SphereGeometry(0.028, 12, 8), []);
  const glow = useMemo(() => {
    const geo = new THREE.BufferGeometry().setFromPoints(built.whiteLamps);
    const mat = new THREE.PointsMaterial({ size: 0.55, map: glowTexture(), color: '#E8F0FF', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true });
    return { geo, mat };
  }, [built]);
  const capGeo = useMemo(() => { const c = new THREE.ConeGeometry(1, 1, 4, 1); c.rotateY(Math.PI / 4); c.translate(0, 0.5, 0); return c; }, []);
  const capMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#4A4E55', ...CLAY }), []);
  // 圓球大樹：三顆壓扁的球疊成一團（黏土風）
  const canopyMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#5DAF4E', ...CLAY }), []);
  const ballGeo = useMemo(() => new THREE.SphereGeometry(1, 28, 18), []);
  useFrame(() => {
    const n = skyNow.night;
    lampMat.emissiveIntensity = 0.2 + 2.2 * n;
    whiteMat.emissiveIntensity = 0.15 + 2.4 * n;
    glow.mat.opacity = 0.85 * n;
    texMats.wall.emissiveIntensity = 0.25 * n;
    texMats.emblemBlue.emissiveIntensity = 0.4 * n;
    texMats.band.emissiveIntensity = 0.35 * n;
    texMats.en.emissiveIntensity = 0.45 * n;
    texMats.emblem.emissiveIntensity = 0.5 * n;
    texMats.stele.emissiveIntensity = 0.75 * n;
    texMats.ncnu.emissiveIntensity = 0.6 * n;
  });
  return (
    <group>
      <Bushes list={built.bushes} />
      {built.parts.map((p, i) => (
        <mesh key={i} geometry={p.geo} material={mats[i]} castShadow receiveShadow />
      ))}
      {built.texts.map((t, i) => (
        <mesh key={`t${i}`} geometry={plane} material={texMats[t.kind]} position={t.pos} rotation={[0, t.yaw, 0]} scale={[t.w, t.h, 1]} />
      ))}
      {built.lamps.map((p, i) => (
        <mesh key={`l${i}`} geometry={lampGeo} material={lampMat} position={p} />
      ))}
      {built.whiteLamps.map((p, i) => (
        <mesh key={`w${i}`} geometry={whiteGeo} material={whiteMat} position={p} />
      ))}
      <points geometry={glow.geo} material={glow.mat} />
      {built.caps.map((c, i) => (
        <mesh key={`c${i}`} geometry={capGeo} material={capMat} position={c.pos} rotation={[0, c.yaw, 0]} scale={[c.r, c.h, c.r]} castShadow />
      ))}
      {built.flags.map((f, i) => (
        <Flag key={`f${i}`} spot={f} tex={flagTex[f.kind]} />
      ))}
      <group position={built.treeAt}>
        <mesh geometry={ballGeo} material={canopyMat} position={[0, 0.78, 0]} scale={[0.82, 0.5, 0.82]} castShadow />
        <mesh geometry={ballGeo} material={canopyMat} position={[0.18, 1.05, -0.1]} scale={[0.5, 0.36, 0.5]} castShadow />
        <mesh geometry={ballGeo} material={canopyMat} position={[-0.22, 1.0, 0.15]} scale={[0.45, 0.32, 0.45]} castShadow />
      </group>
    </group>
  );
}
