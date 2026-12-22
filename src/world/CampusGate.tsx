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
import { hash2 } from '../lib/rng';
import { getGrid, groundY } from './grid';
import { CAR_ROAD_OUT, HWY21, SLIP_LANE } from './spotsGate21';
import { pointInPoly } from '../lib/geo';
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

/** 真的校徽（public/brand/ncnu-emblem.png，藍底白紋的圓）：圖載入後畫進貼圖，載入前先空著 */
const EMBLEM = `${import.meta.env.BASE_URL}brand/ncnu-emblem.png`;
let emblemImg: HTMLImageElement | null = null;
function withEmblem(draw: (img: HTMLImageElement) => void) {
  if (!emblemImg) { emblemImg = new Image(); emblemImg.src = EMBLEM; }
  const im = emblemImg;
  if (im.complete && im.naturalWidth) draw(im);
  else im.addEventListener('load', () => draw(im));
}

/** 白色校徽（藍板上、圖書館門廊橫樑上）：把校徽的白紋取出來；ring＝外面加一圈白 */
export function emblemText(ring = true) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d')!, tex = canvasTex(c);
  withEmblem((im) => {
    ctx.drawImage(im, 12, 12, 232, 232);
    const d = ctx.getImageData(0, 0, 256, 256), p = d.data;
    for (let i = 0; i < p.length; i += 4) { p[i + 3] = Math.round((p[i + 3] * Math.max(0, p[i] - 60)) / 195); p[i] = p[i + 1] = p[i + 2] = 255; }
    ctx.putImageData(d, 0, 0);
    if (ring) { ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 9; ctx.beginPath(); ctx.arc(128, 128, 118, 0, Math.PI * 2); ctx.stroke(); }
    tex.needsUpdate = true;
  });
  return tex;
}

/** 校門石牆：左邊藍色校徽、右邊黑色校名，下面一行英文（透明底） */
function wallText() {
  const c = document.createElement('canvas');
  c.width = 2048; c.height = 512;
  const ctx = c.getContext('2d')!, tex = canvasTex(c);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  const x0 = 520, w = 1500, step = w / 8;
  ctx.font = `700 178px ${SERIF}`;
  [...'國立暨南國際大學'].forEach((ch, i) => {
    const x = x0 + step * (i + 0.5), y = 200;
    ctx.fillStyle = ctx.strokeStyle = 'rgba(255,244,230,0.55)'; ctx.lineWidth = 10; ctx.strokeText(ch, x + 6, y + 7);
    ctx.fillStyle = ctx.strokeStyle = '#17130F'; ctx.lineWidth = 7; ctx.strokeText(ch, x, y); ctx.fillText(ch, x, y);
  });
  ctx.font = `700 86px ${SERIF_EN}`; ctx.lineWidth = 3;
  ctx.strokeText('NATIONAL CHI NAN UNIVERSITY', x0 + w / 2, 388, w - 40);
  ctx.fillText('NATIONAL CHI NAN UNIVERSITY', x0 + w / 2, 388, w - 40);
  withEmblem((im) => {
    ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(256, 256, 226, 0, Math.PI * 2); ctx.fill();
    ctx.drawImage(im, 256 - 212, 256 - 212, 424, 424);
    tex.needsUpdate = true;
  });
  return tex;
}

/** 圓形校徽（南側石牆） */
function emblemBlue() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const ctx = c.getContext('2d')!, tex = canvasTex(c);
  withEmblem((im) => {
    ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(256, 256, 254, 0, Math.PI * 2); ctx.fill();
    ctx.drawImage(im, 16, 16, 480, 480);
    tex.needsUpdate = true;
  });
  return tex;
}

/** 警衛室屋頂上的大看板（2026/10 照片：上半白底粉紅字「暨大自然教育園區」，下半一片開花的山坡） */
function boardText() {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 340;
  const ctx = c.getContext('2d')!;
  const sky = ctx.createLinearGradient(0, 0, 0, 340);
  sky.addColorStop(0, '#F7FAF6'); sky.addColorStop(0.42, '#EAF5F6'); sky.addColorStop(0.5, '#A9DCE3');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, 1024, 340);
  for (const [y, col, k] of [[178, '#8CBF86', 0.011], [205, '#A6CB6C', 0.017], [240, '#C9D873', 0.009]] as const) {
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, 340);
    for (let x = 0; x <= 1024; x += 16) ctx.lineTo(x, y + Math.sin(x * k + y) * 14);
    ctx.lineTo(1024, 340); ctx.fill();
  }
  for (let i = 0; i < 260; i++) {
    ctx.fillStyle = ['#F3B7CF', '#F7E08A', '#EE8FB0', '#FFFFFF', '#7FB85E'][i % 5];
    ctx.beginPath(); ctx.arc(hash2(i, 1, 4) * 1024, 215 + hash2(i, 2, 4) * 125, 5 + hash2(i, 3, 4) * 9, 0, Math.PI * 2); ctx.fill();
  }
  for (let i = 0; i < 6; i++) { ctx.fillStyle = '#E98BB0'; ctx.beginPath(); ctx.arc(60 + i * 34, 66 + (i % 2) * 5, 17, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#8A5A3C'; ctx.fillRect(57 + i * 34, 80, 6, 24); }
  ctx.fillStyle = '#2F6FB8'; ctx.beginPath(); ctx.ellipse(890, 62, 26, 16, -0.4, 0, Math.PI * 2); ctx.fill(); // 台灣藍鵲
  ctx.fillRect(908, 60, 60, 7);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '900 84px "Noto Sans TC", "Microsoft JhengHei", "PingFang TC", sans-serif';
  ctx.lineJoin = 'round'; ctx.lineWidth = 12; ctx.strokeStyle = '#FFFFFF';
  ctx.strokeText('暨大自然教育園區', 540, 92, 640);
  ctx.fillStyle = '#D9418C'; ctx.fillText('暨大自然教育園區', 540, 92, 640);
  return canvasTex(c);
}

/** 崗亭屋簷下的黑底跑馬燈 */
function ledText() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 102;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#14161A'; ctx.fillRect(0, 0, 512, 102);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '700 54px "Noto Sans TC", "Microsoft JhengHei", sans-serif';
  ctx.fillStyle = '#5CE08A'; ctx.fillText('歡迎蒞臨暨南大學', 256, 54, 470);
  return canvasTex(c);
}

/** 國旗（青天白日滿地紅，照國徽國旗法的比例）與校旗（白底、中間藍色校徽，下面校名） */
function flagText(kind: 'roc' | 'school') {
  const c = document.createElement('canvas');
  c.width = 576; c.height = 384;
  const ctx = c.getContext('2d')!, tex = canvasTex(c);
  if (kind === 'roc') {
    ctx.fillStyle = '#E3001B'; ctx.fillRect(0, 0, 576, 384);
    ctx.fillStyle = '#000F9F'; ctx.fillRect(0, 0, 288, 192);
    // 白日：半徑＝青天長的 1/8，十二道光芒的尖端在兩倍半徑，中間一圈青色
    const x = 144, y = 96, R = 36;
    ctx.fillStyle = '#FFFFFF'; ctx.beginPath();
    for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2 - Math.PI / 2, r = i % 2 ? R * 2 * 0.5176 : R * 2; ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
    ctx.fill();
    ctx.fillStyle = '#000F9F'; ctx.beginPath(); ctx.arc(x, y, R * 1.134, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, 576, 384);
    ctx.fillStyle = '#2E3192'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `700 54px ${SERIF}`; ctx.fillText('國立暨南國際大學', 288, 336, 500);
    withEmblem((im) => { ctx.drawImage(im, 288 - 138, 18, 276, 276); tex.needsUpdate = true; });
  }
  return tex;
}

/** 放置點（OSM 公尺）。yaw＝正面朝向（0＝朝 +z 南方） */
// 2026-12-22 照 NLSC 正射影像校正：碑的長邊是西北往東南，正面朝東北東，迎著台21線從埔里開過來的車（以前朝東南，差了快 60 度）
export const CAR_MONUMENT = { x: 821.5, z: 180.5, yaw: 2.06 };
export const LOOP_TREE = { x: 671, z: 27 };
/** 機車道新校碑（2026-12-22：照 2026/12 空拍環景，碑在警衛室下坡那一側、路的東邊，正面朝南迎著上山的來車；以前放在往南 100 公尺的 234,410） */
export const MOTO_STELE = { x: 260, z: 305, yaw: -0.2 };
/** 機車道上坡那頭的弧形雨棚＋柵欄（2026/12 空拍環景） */
const MOTO_CANOPY = { x: 206.9, z: 226, yaw: -0.04 };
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
  // 校碑前後、台21線對面路邊：正射影像上是草地、矮灌木，沒有大樹
  [816, 198, 13], [812, 214, 11], [842, 160, 9], [858, 182, 17], [866, 162, 16], [856, 204, 13], [876, 178, 15], [880, 150, 13],
  // 校門石牆前、圓環四周（正射影像：東北邊一大片空草地）
  [641, 21, 17], [656, 40, 15], [662, 5, 17], [662, 16, 9], [673, 27, 25], [699, 26, 11], [692, -6, 15], [704, -14, 15], [680, 52, 10], [662, 54, 9],
  [MOTO_CANOPY.x, MOTO_CANOPY.z, 9], [264, 312, 9], [262, 326, 11], [250, 334, 9], [243, 322, 9], [215, 240, 8],
  ...GATE_MEDIAN_LAMPS.map(([x, z]) => [x, z, 4] as [number, number, number]),
];

const ellipse = (cx: number, cz: number, u: [number, number], n: [number, number], a: number, b: number, N = 40): Array<[number, number]> =>
  Array.from({ length: N }, (_, i) => {
    const t = (i / N) * Math.PI * 2;
    return [cx + u[0] * Math.cos(t) * a + n[0] * Math.sin(t) * b, cz + u[1] * Math.cos(t) * a + n[1] * Math.sin(t) * b];
  });

interface TextPlane { pos: THREE.Vector3; yaw: number; w: number; h: number; kind: 'band' | 'en' | 'emblem' | 'stele' | 'ncnu' | 'wall' | 'emblemBlue' | 'board' | 'led' }
/** 四角錐小屋頂（白柱、崗亭頂上）：pos＝底面中心，r＝底面半對角線，yaw＝跟著路的方向轉 */
interface Cap { pos: THREE.Vector3; r: number; h: number; yaw: number }
/** 旗面（Q 版公尺）：放大一點，遠遠就認得出來 */
const FLAG_W = 3.6, FLAG_H = 2.4;
interface FlagSpot { pos: THREE.Vector3; yaw: number; kind: 'roc' | 'school' }

function buildGate() {
  const g = getGrid();
  const A = {
    concrete: new Acc(), maroon: new Acc(), steel: new Acc(), blue: new Acc(), granite: new Acc(), granite2: new Acc(),
    lawn: new Acc(), curbGrey: new Acc(), curbYellow: new Acc(), hedge: new Acc(), trunk: new Acc(),
    pole: new Acc(), brick: new Acc(), lamp: new Acc(),
    white: new Acc(), brick2: new Acc(), roofGrey: new Acc(), glass: new Acc(), red: new Acc(),
    ufo: new Acc(), palmTrunk: new Acc(), palmLeaf: new Acc(),
    arch: new Acc(), terrazzo: new Acc(), terrazzo2: new Acc(), paving: new Acc(), stoneLine: new Acc(), gateYellow: new Acc(), tile: new Acc(),
  };
  for (const a of Object.values(A)) a.b = -1;
  const texts: TextPlane[] = [];
  const flags: FlagSpot[] = [];
  const lamps: THREE.Vector3[] = [];
  const whiteLamps: THREE.Vector3[] = [];
  const caps: Cap[] = [];
  /** 新校碑周圍的草叢：圓圓的矮灌木（位置、半徑；場景單位） */
  const bushes: Array<[number, number, number, number, number?]> = []; // 最後一個 1＝粉紅九重葛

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
    const pt = (q: [number, number], b: number): [number, number, number] => [q[0], b, q[1]];
    const rnd = (() => { let t = 2112; return () => { t = (t * 16807) % 2147483647; return t / 2147483647; }; })();

    // 白色鋼拱（碑後面偏左，2026/10 揭牌照片）：左腳直直斜上去，頂上一小段平的，右腳是一道往內凹的弧線
    const top = 5.7, back = -1.2;
    const arch: Array<[number, number]> = [[-3.35, 0], [-1.95, top], [-0.95, top]];
    for (let i = 1; i <= 12; i++) { const t = i / 12; arch.push([-0.95 + 3.5 * t, top * (1 - t) ** 1.55]); }
    for (let i = 1; i < arch.length; i++) {
      const [a0, h0] = arch[i - 1], [a1, h1] = arch[i], l = Math.hypot(a1 - a0, h1 - h0), w = 0.17;
      const da = (-(h1 - h0) / l) * w, dh = ((a1 - a0) / l) * w; // 垂直於桿件的方向
      const c: Array<[number, number]> = [[a0 + da, h0 + dh], [a1 + da, h1 + dh], [a1 - da, h1 - dh], [a0 - da, h0 - dh]];
      for (const sd of [1, -1]) quad(A.arch, c.map(([a, h]) => P(a, back + sd * 0.17, h)) as [V3, V3, V3, V3], [n[0] * sd, 0, n[1] * sd]);
      const no: V3 = [(u[0] * da) / w, dh / w, (u[1] * da) / w];
      quad(A.arch, [P(...pt(c[0], back + 0.17)), P(...pt(c[1], back + 0.17)), P(...pt(c[1], back - 0.17)), P(...pt(c[0], back - 0.17))], no);
      quad(A.arch, [P(...pt(c[3], back + 0.17)), P(...pt(c[2], back + 0.17)), P(...pt(c[2], back - 0.17)), P(...pt(c[3], back - 0.17))], [-no[0], -no[1], -no[2]]);
    }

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

    // 藍板是一條條直的浪板
    for (let a = -3.95; a < 0.8; a += 0.24) { const yt = a < -3 ? 4.24 : a < -2 ? 4.24 - (a + 3) * 0.93 : a < -0.6 ? 3.3 - (a + 2) * 0.1 : 3.15 - (a + 0.6) * 0.42; tube(A.blue, P(a, -0.6, 2), P(a, -0.6, yt), 0.03 * K, 0.03 * K, 4); }
    // 梯形的白色水泥長座（上窄下寬），前面一道黑色矮階
    {
      const tr = (acc: Acc, y0k: number, y1k: number, a0: number, a1: number, b0: number, b1: number) => {
        const lo = y0k <= 0 ? -0.8 / K : y0k;
        const bot = [[-a0, -b0], [a0, -b0], [a0, b0], [-a0, b0]], tp = [[-a1, -b1], [a1, -b1], [a1, b1], [-a1, b1]];
        const nn: V3[] = [[-n[0], 0.1, -n[1]], [u[0], 0.1, u[1]], [n[0], 0.1, n[1]], [-u[0], 0.1, -u[1]]];
        for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; quad(acc, [P(bot[i][0], bot[i][1], lo), P(bot[j][0], bot[j][1], lo), P(tp[j][0], tp[j][1], y1k), P(tp[i][0], tp[i][1], y1k)], nn[i]); }
        quad(acc, tp.map(([a, b]) => P(a, b, y1k)) as [V3, V3, V3, V3], [0, 1, 0]);
      };
      tr(A.concrete, 0, 1.0, 6.6, 6.25, 0.95, 0.8);
      tr(A.granite, 1.0, 2.5, 5.95, 5.6, 0.44, 0.34);
    }
    box(A.lamp, 0.4, 1.35, 6.6, 0.45, 0, 0.3, 0.02);
    // 紅褐色石板（金字）
    box(A.maroon, 0, -0.05, 5.5, 0.41, 1.14, 2.34, 0.008);
    texts.push((() => { const p = xz(0, -0.05 + 0.43); return { pos: new THREE.Vector3(p[0], y0 + 1.725 * K, p[1]), yaw, w: 11.0 * K, h: 1.18 * K, kind: 'band' as const }; })());
    // 碑頂：藍色立體英文校名（正面看得到；2026-12-08 使用者：上面還要有 National Chi Nan University）
    box(A.granite, 0, 0.12, 5.4, 0.12, 2.5, 2.56, 0.01);
    { const p = xz(0.1, 0.25); texts.push({ pos: new THREE.Vector3(p[0], y0 + 3.02 * K, p[1]), yaw, w: 10.8 * K, h: 1.0 * K, kind: 'en' }); }
    // 背面：藍色英文校名
    { const p = xz(0, -0.05 - 0.47); texts.push({ pos: new THREE.Vector3(p[0], y0 + 1.725 * K, p[1]), yaw: yaw + Math.PI, w: 10.6 * K, h: 1.0 * K, kind: 'en' }); }

    // 旗桿兩根（碑後面偏右）：國旗、校旗
    for (const [a, kind] of [[0.6, 'roc'], [4.9, 'school']] as const) {
      const tip = P(a, -3.0, 10.3);
      tube(A.pole, P(a, -3.0, 0), tip, 0.07 * K, 0.05 * K, 8);
      tube(A.pole, tip, [tip[0], tip[1] + 0.15 * K, tip[2]], 0.1 * K, 0.1 * K, 8);
      flags.push({ pos: new THREE.Vector3(tip[0], tip[1] - (FLAG_H / 2 + 0.2) * K, tip[2]), yaw, kind });
    }

    // 飛碟燈：右前方一支超高的燈桿，頂上一個扁扁的圓盤（底面一圈投光燈）
    {
      const fa = 8.6, fb = 3, H = 30;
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
    for (const [px, pz, h] of [[814.6, 185.5, 9], [812.2, 192, 10.5], [817.6, 193.5, 8.5], [810.8, 200, 9.5], [815.8, 202, 10]] as const) {
      const dx0 = (px - m.x) * M / K, dz0 = (pz - m.z) * M / K, pa = u[0] * dx0 + u[1] * dz0, pb = n[0] * dx0 + n[1] * dz0;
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
    const roads = [[CAR_ROAD_OUT, 6], [HWY21, 9]] as const, lane = (x: number, z: number) => pointInPoly(x, z, SLIP_LANE) || roads.some(([pts, w]) => pts.some((q, i) => {
      if (!i) return false;
      const p = pts[i - 1], ex = q[0] - p[0], ez = q[1] - p[1], t = Math.max(0, Math.min(1, ((x - p[0]) * ex + (z - p[1]) * ez) / (ex * ex + ez * ez)));
      return Math.hypot(x - p[0] - ex * t, z - p[1] - ez * t) < w;
    }));
    for (let i = 0; i < 90; i++) {
      const a = (rnd() * 2 - 1) * 14, b = -6.5 + rnd() * 11.5;
      if (Math.abs(a) < 7.4 && b > -3.6) continue; // 碑前是修剪過的草地（2026/10 揭牌照片）
      if (Math.hypot(a - 8.6, b - 3) < 2) continue;
      { const w = xz(a, b); if (lane(w[0] / M, w[1] / M)) continue; }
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
    // 照揭牌照片（2026/10）：洗石子的白灰色碑，好幾片高低不一、頂端斜切的板子疊在一起；主碑頂往中間微微凹下去、直書金字；
    // 右下角前面一塊刻「NCNU」；頂上一支黑色投光燈；左邊（靠路）是米黃色人字磚步道，右邊（靠山谷）是黑色鐵欄杆
    const gyAt = (a: number, b: number) => { const q = xz(a, b); return groundY(g, q[0] / M, q[1] / M) ?? y0; };
    const at3 = (a: number, b: number, y: number): V3 => { const q = xz(a, b); return [q[0], y0 + y * K, q[1]]; };
    /** 立著的板子：outline＝正面外形 [a, 高]（逆時針），往後厚 b0..b1 */
    const slab = (acc: Acc, o: Array<[number, number]>, b0: number, b1: number) => {
      const tris = THREE.ShapeUtils.triangulateShape(o.map(([x, y]) => new THREE.Vector2(x, y)), []);
      for (const [b, sd] of [[b1, 1], [b0, -1]]) for (const [i, j, k] of tris) { const q = [o[i], o[j], o[k]].map(([a, y]) => at3(a, b, y)); quad(acc, [q[0], q[1], q[2], q[2]], [n[0] * sd, 0, n[1] * sd]); }
      for (let i = 0; i < o.length; i++) {
        const [a0, ya] = o[i], [a1, yb] = o[(i + 1) % o.length], l = Math.hypot(a1 - a0, yb - ya) || 1, na = (yb - ya) / l, ny = -(a1 - a0) / l;
        quad(acc, [at3(a0, b1, ya), at3(a1, b1, yb), at3(a1, b0, yb), at3(a0, b0, ya)], [u[0] * na, ny, u[1] * na]);
      }
    };
    const LO = -0.9;
    slab(A.terrazzo2, [[-1.12, LO], [-0.7, LO], [-0.7, 5.05], [-1.12, 5.2]], -0.55, 0.12); // 左後方窄板
    slab(A.terrazzo, [[-0.95, LO], [0.8, LO], [0.8, 5.95], [0.05, 5.82], [-0.95, 6.15]], -0.28, 0.34); // 主碑
    slab(A.terrazzo2, [[0.8, LO], [1.25, LO], [1.25, 4.3], [0.8, 4.05]], -0.6, 0.05); // 右後方兩片
    slab(A.terrazzo, [[1.05, LO], [2.0, LO], [2.0, 3.95], [1.05, 3.5]], -0.45, 0.2);
    slab(A.terrazzo, [[0.62, LO], [1.92, LO], [1.92, 2.85], [0.62, 2.62]], -0.1, 0.62); // 前面 NCNU
    slab(A.terrazzo2, [[1.92, LO], [2.02, LO], [2.02, 2.7], [1.92, 2.85]], -0.1, 0.45);
    // 主碑正面的字、NCNU（背面也看得到主碑的字）
    for (const side of [1, -1]) {
      const p1 = xz(-0.12, side > 0 ? 0.36 : -0.3);
      texts.push({ pos: new THREE.Vector3(p1[0], y0 + 3.5 * K, p1[1]), yaw: st.yaw + (side < 0 ? Math.PI : 0), w: 0.95 * K, h: 4.5 * K, kind: 'stele' });
    }
    { const p2 = xz(1.27, 0.64); texts.push({ pos: new THREE.Vector3(p2[0], y0 + 1.33 * K, p2[1]), yaw: st.yaw, w: 0.6 * K, h: 2.4 * K, kind: 'ncnu' }); }
    // 碑頂的黑色投光燈
    tube(A.lamp, at3(0, 0, 5.8), at3(0, 0, 6.35), 0.04 * K, 0.04 * K, 6);
    tube(A.lamp, at3(0, -0.1, 6.35), at3(0, 0.14, 6.95), 0.13 * K, 0.15 * K, 10);
    { const q = at3(0, 0.17, 7.0); lamps.push(new THREE.Vector3(q[0], q[1], q[2])); }
    // 米黃色人字磚步道（貼著地形，一格一格）
    for (let i = 0; i < 12; i++) for (let j = 0; j < 4; j++) {
      const a0 = -2.9 + j * 0.42, b0 = -4 + i * 0.75, g1 = 0.03, c: Array<[number, number]> = [[a0 + g1, b0 + g1], [a0 + 0.42 - g1, b0 + g1], [a0 + 0.42 - g1, b0 + 0.75 - g1], [a0 + g1, b0 + 0.75 - g1]];
      quad(A.paving, c.map(([a, b]) => { const q = xz(a, b); return [q[0], gyAt(a, b) + 0.022, q[1]]; }) as [V3, V3, V3, V3], [0, 1, 0]);
    }
    // 靠山谷那一側的黑色鐵欄杆
    for (let b = -3.6; b < 4.6; b += 0.28) {
      const y = gyAt(2.7, b), q = xz(2.7, b), q1 = xz(2.7, b + 0.28), y1 = gyAt(2.7, b + 0.28), big = Math.round((b + 3.6) / 0.28) % 7 === 0;
      tube(A.lamp, [q[0], y - 0.03, q[1]], [q[0], y + 1.25 * K, q[1]], (big ? 0.05 : 0.02) * K, (big ? 0.05 : 0.02) * K, 5);
      for (const h of [0.15, 1.15]) tube(A.lamp, [q[0], y + h * K, q[1]], [q1[0], y1 + h * K, q1[1]], 0.03 * K, 0.03 * K, 5);
    }
  }

  // ---------- 機車道上坡那頭：弧形雨棚＋柵欄（2026/12 空拍環景）----------
  {
    const c = MOTO_CANOPY, y0 = groundY(g, c.x, c.z) ?? 0;
    const n: [number, number] = [Math.sin(c.yaw), Math.cos(c.yaw)], u: [number, number] = [n[1], -n[0]]; // n＝沿路往下坡、u＝橫過路
    const at3 = (a: number, b: number, y: number): V3 => [(c.x + u[0] * a + n[0] * b) * M, y0 + y * K, (c.z + u[1] * a + n[1] * b) * M];
    const W = 4.9, D = 1.9, H = 3.2, rise = 0.75, NS = 12;
    for (const a of [-W + 0.3, W - 0.3]) for (const b of [-D + 0.4, D - 0.4]) tube(A.white, at3(a, b, -0.5), at3(a, b, H), 0.09 * K, 0.09 * K, 8);
    for (let i = 0; i < NS; i++) {
      const f = (t: number) => H + rise * (1 - t * t), t0 = -1 + (2 * i) / NS, t1 = -1 + (2 * (i + 1)) / NS;
      const q = (d: number): [V3, V3, V3, V3] => [at3(t0 * W, -D, f(t0) + d), at3(t1 * W, -D, f(t1) + d), at3(t1 * W, D, f(t1) + d), at3(t0 * W, D, f(t0) + d)];
      quad(A.steel, q(0.05), [0, 1, 0]);
      quad(A.steel, q(-0.03), [0, -1, 0]);
      for (const b of [-D, D]) tube(A.white, at3(t0 * W, b, f(t0)), at3(t1 * W, b, f(t1)), 0.06 * K, 0.06 * K, 5);
    }
    // 兩台黃色柵欄機＋紅白橫桿（上山那支放下、下山那支舉起）
    for (const [a, up] of [[0.4, false], [-0.4, true]] as const) {
      const sg = a > 0 ? 1 : -1, b = up ? 2.6 : -2.6;
      block(A.gateYellow, rectAt((c.x + u[0] * a + n[0] * b) * M, (c.z + u[1] * a + n[1] * b) * M, u, n, 0.24 * K, 0.2 * K), y0 - 0.05, y0 + 1.15 * K, 0.008);
      for (let i = 0; i < 6; i++) {
        const p = (t: number): V3 => (up ? at3(a + sg * 1.1 * t, b, 1 + 3.2 * t) : at3(a + sg * 3.9 * t, b, 1));
        tube(i % 2 ? A.red : A.white, p(i / 6), p((i + 1) / 6), 0.055 * K, 0.055 * K, 6);
      }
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
    type F = ReturnType<typeof frame>;
    /** 粗面粉紅石砌牆：石塊一層一層、直縫錯開 */
    const stoneWall = (f: F, a: number, b: number, ha: number, hb: number, y0: number, y1: number) => {
      f.box(A.brick2, a, b, ha, hb, y0, y1, 0.012);
      const H = 0.36;
      let k = 0;
      for (let y = Math.max(y0, 0.02) + H; y < y1 - 0.1; y += H, k++) f.box(A.stoneLine, a, b, ha + 0.015, hb + 0.015, y - 0.018, y + 0.018, 0);
      const rows = Math.floor((y1 - Math.max(y0, 0.02)) / H);
      for (let i = 0; i < rows; i++) for (let s = -ha + (i % 2 ? 0.45 : 0.9); s < ha - 0.15; s += 0.9) f.box(A.stoneLine, a + s, b, 0.016, hb + 0.015, Math.max(y0, 0.02) + i * H + 0.02, Math.max(y0, 0.02) + (i + 1) * H, 0);
    };

    // 路兩側的白色方柱：頂上四角小屋頂、上段灰色百葉、朝路那面一盞白色壁燈
    for (const side of [-1, 1]) {
      const n: V2 = [-sd[0] * side, -sd[1] * side]; // 朝路中間
      const f = frame(om(0, side * 5.6), d, n);
      f.boxK(A.concrete, 0, 0, 0.74, 0.74, 0, 0.3, 0.02);
      f.boxK(A.white, 0, 0, 0.65, 0.65, 0.3, 5.0, 0.02);
      for (let yy = 0.95; yy < 5; yy += 0.65) f.boxK(A.curbGrey, 0, 0, 0.658, 0.658, yy, yy + 0.035, 0); // 石材分縫（街景：一塊塊灰白石板）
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
      const f = frame([654.5, 7.7], u, n); // 正射影像：石牆在圓環外緣 (651,16)→(666,3)
      f.box(A.concrete, -2.5, -0.2, 5.7, 3.4, 0, 0.12, 0.01);
      f.box(A.white, -2.5, -0.8, 5.3, 2.4, 0.12, 3.0, 0.015);
      // 櫃台那一整排窗、下面灰綠色矮牆
      f.box(A.glass, -4.9, 1.62, 1.75, 0.05, 1.15, 2.35, 0.004);
      for (const sa of [-6.6, -5.5, -4.3, -3.2]) f.box(A.white, sa, 1.64, 0.05, 0.06, 1.12, 2.38, 0.003);
      f.box(A.roofGrey, -4.9, 1.66, 1.9, 0.08, 0.15, 1.1, 0.006);
      for (const sa of [-7.6, -2.6]) stoneWall(f, sa, 2.9, 0.42, 0.42, 0.12, 2.85);
      f.box(A.white, -2.4, -0.15, 6.2, 3.65, 2.85, 3.05, 0.01);
      // 灰瓦單斜屋頂（往正面斜），一道道瓦壟；後面平頂上一排盛開的粉紅九重葛
      const yE = 3.05, yR = 4.0, bF = 3.9, bB = 0.6, aL = -8.8, aR = 3.9;
      quad(A.tile, [f.at(aL, bF, yE), f.at(aR, bF, yE), f.at(aR, bB, yR), f.at(aL, bB, yR)], [n[0] * 0.3, 1, n[1] * 0.3]);
      for (let a = aL; a <= aR + 0.01; a += 0.42) tube(A.tile, f.at(a, bF, yE + 0.02), f.at(a, bB, yR + 0.02), 0.07 * K, 0.07 * K, 5);
      tube(A.tile, f.at(aL, bB, yR + 0.04), f.at(aR, bB, yR + 0.04), 0.11 * K, 0.11 * K, 6);
      f.box(A.white, -2.4, -1.5, 6.2, 2.2, 3.05, 4.0, 0.01);
      for (let i = 0; i < 46; i++) {
        const a = -5.2 + (i / 45) * 9.4, h = hash2(i, 3, 9), q = f.at(a, 0.2 + (hash2(i, 5, 2) - 0.5) * 0.9, 4.02 + h * 0.3);
        bushes.push([q[0], q[1], q[2], (0.3 + h * 0.22) * K, 1]);
      }
      // 屋頂上的大看板「暨大自然教育園區」
      for (const a of [-5, -2.2, 0.6, 3.4]) tube(A.pole, f.at(a, -0.9, 4), f.at(a, -0.9, 7.4), 0.06 * K, 0.06 * K, 6);
      f.box(A.white, -0.8, -0.75, 4.6, 0.07, 4.55, 7.35, 0.004);
      { const q = f.xz(-0.8, -0.66); texts.push({ pos: new THREE.Vector3(q[0], f.y0 + 5.95 * K, q[1]), yaw: yawOf(n), w: 9.1 * M, h: 2.72 * K, kind: 'board' }); }
      // 校名石牆（粗面粉紅石塊、黑字）＋右邊一片片石柵、最右一座石墩
      // 2026-12-22 使用者：校門上要有校徽與「國立暨南國際大學」→ 石牆照正射影像加長，左邊校徽、右邊校名
      stoneWall(f, 3.9, 2.7, 6.0, 0.42, 0, 3.7);
      { const tp = f.xz(3.9, 3.15 + 0.03), w = 11.5 * M; texts.push({ pos: new THREE.Vector3(tp[0], f.y0 + 2.05 * K, tp[1]), yaw: yawOf(n), w, h: w / 3.2, kind: 'wall' }); }
      for (const sf of [10.35, 11.2, 12.05, 12.9]) stoneWall(f, sf, 2.6, 0.24, 0.6, 0, 3.7);
      f.box(A.roofGrey, 11.7, 2.2, 2.1, 0.18, 3.25, 3.65, 0.006);
      stoneWall(f, 14.2, 2.7, 0.85, 0.55, 0, 3.75);
      // 牆前的草皮步道、兩盞地燈
      for (const a of [-1, 9]) { f.box(A.concrete, a, 4.6, 0.3, 0.25, 0, 0.18, 0.006); f.box(A.lamp, a, 4.55, 0.14, 0.12, 0.18, 0.5, 0.006); }
    }

    // 南側：紅磚牆上藍色校徽、紅磚格柵、機車棚（紅磚後牆、紅磚柱、灰色浪板屋頂）
    {
      const u: V2 = [0.707, 0.707], n: V2 = [0.707, -0.707];
      const f = frame([654.2, 41.8], u, n); // 正射影像：弧形石牆 (651,35)→(661,46)
      f.box(A.concrete, -0.2, 0, 6.3, 2.9, 0, 0.12, 0.01);
      stoneWall(f, 3.8, 1.3, 2.4, 0.4, 0, 2.9);
      const ep = f.xz(3.8, 1.7 + 0.03);
      texts.push({ pos: new THREE.Vector3(ep[0], f.y0 + 1.5 * K, ep[1]), yaw: yawOf(n), w: 2.3 * K, h: 2.3 * K, kind: 'emblemBlue' });
      for (const sf of [-0.75, 0.0, 0.75]) stoneWall(f, sf, 1.15, 0.22, 0.55, 0, 2.9);
      stoneWall(f, 6.8, 1.3, 0.2, 0.4, 0, 2.9);
      stoneWall(f, 7.7, 1.3, 0.3, 0.4, 0, 2.9);
      f.box(A.roofGrey, 6.8, 1.25, 1.1, 0.16, 2.45, 2.8, 0.005);
      stoneWall(f, -3.5, -2.3, 2.5, 0.3, 0, 2.6);
      for (const sa of [-5.8, -1.9]) stoneWall(f, sa, 1.9, 0.33, 0.33, 0.12, 2.8);
      f.box(A.white, -3.4, -0.3, 3.0, 2.7, 2.8, 3.0, 0.01);
      quad(A.tile, [f.at(-6.7, 2.7, 3.0), f.at(-0.1, 2.7, 3.0), f.at(-0.1, -2.9, 3.75), f.at(-6.7, -2.9, 3.75)], [n[0] * 0.2, 1, n[1] * 0.2]);
      for (let a = -6.7; a <= -0.08; a += 0.42) tube(A.tile, f.at(a, 2.7, 3.02), f.at(a, -2.9, 3.77), 0.07 * K, 0.07 * K, 5);
      f.box(A.white, -3.4, -2.6, 3.1, 0.2, 2.8, 3.72, 0.006);
    }

    // 路中間的崗亭（白色小屋、藍色招牌帶、深灰四角屋頂）＋兩支柵欄（進校那支舉起來、出校那支放下）
    {
      const f = frame(om(-9, 0), d, sd);
      // 長條形崗亭（街景 2026/10）：灰白牆、前後一整排大窗、灰瓦四坡屋頂挑出來；朝外那面屋簷下一條黑底跑馬燈
      f.box(A.curbGrey, 0, 0, 4.2, 1.3, 0, 0.18, 0.02);
      f.boxK(A.white, 0, 0, 1.5, 0.72, 0.18, 2.75, 0.012);
      f.boxK(A.glass, 0, 0, 1.52, 0.55, 1.15, 2.35, 0.004);
      f.boxK(A.glass, 0, 0, 1.32, 0.74, 1.15, 2.35, 0.004);
      for (const a of [-0.8, 0, 0.8]) f.boxK(A.white, a, 0, 0.04, 0.755, 1.12, 2.38, 0.002);
      f.boxK(A.roofGrey, 0, 0, 1.53, 0.75, 0.18, 0.95, 0.006);
      f.boxK(A.lamp, 1.72, 0, 0.06, 1.15, 2.62, 3.12, 0.006);
      { const q = f.atK(1.79, 0, 2.87); texts.push({ pos: new THREE.Vector3(...q), yaw: yawOf(d), w: 2.2 * K, h: 0.44 * K, kind: 'led' }); }
      {
        const e = [[-1.95, -1.15], [1.95, -1.15], [1.95, 1.15], [-1.95, 1.15]], yb = 2.75, yt = 3.55, r0 = f.atK(-0.8, 0, yt), r1 = f.atK(0.8, 0, yt);
        const q = e.map(([a, b]) => f.atK(a, b, yb));
        quad(A.tile, [q[0], q[1], r1, r0], [-sd[0] * 0.7, 0.8, -sd[1] * 0.7]);
        quad(A.tile, [q[2], q[3], r0, r1], [sd[0] * 0.7, 0.8, sd[1] * 0.7]);
        quad(A.tile, [q[1], q[2], r1, r1], [d[0] * 0.7, 0.8, d[1] * 0.7]);
        quad(A.tile, [q[3], q[0], r0, r0], [-d[0] * 0.7, 0.8, -d[1] * 0.7]);
        quad(A.white, [q[0], q[1], q[2], q[3]], [0, -1, 0]);
        for (let i = 0; i < 4; i++) tube(A.tile, q[i], q[(i + 1) % 4], 0.06 * K, 0.06 * K, 5);
        tube(A.tile, r0, r1, 0.08 * K, 0.08 * K, 6);
      }
      // 進、出各一台黃色柵欄機＋紅白橫桿：進校那支舉起來、出校那支放下來
      for (const side of [-1, 1]) {
        const bf = frame(om(-5.2, side * 1.5), d, sd);
        bf.boxK(A.gateYellow, 0, 0, 0.24, 0.24, 0.02, 1.25, 0.012);
        bf.boxK(A.lamp, 0, side * 0.25, 0.12, 0.02, 0.85, 1.05, 0.003);
        const raised = side > 0, p0 = bf.atK(0, 0, 1.12), len = raised ? 3.4 : 3.7;
        const dir: V3 = raised ? [sd[0] * side * 0.3, 0.95 * (K / M), sd[1] * side * 0.3] : [sd[0] * side, 0, sd[1] * side];
        const N = 8, at4 = (t: number): V3 => [p0[0] + dir[0] * len * M * t, p0[1] + dir[1] * len * M * t, p0[2] + dir[2] * len * M * t];
        for (let i = 0; i < N; i++) tube(i % 2 ? A.red : A.white, at4(i / N), at4((i + 1) / N), 0.07 * K, 0.07 * K, 6);
        // 橫桿末端的托架
        if (!raised) { const q = at4(1); tube(A.white, [q[0], q[1], q[2]], [q[0], bf.y0, q[2]], 0.05 * K, 0.05 * K, 6); }
      }
      // 崗亭往外一排黃色反光柱（白色反光帶）（隔開進出車道）
      for (let a = -3.4; a <= 5.5; a += 1.35) {
        const pf = frame(om(a, 0), d, sd);
        tube(A.gateYellow, pf.atK(0, 0, 0), pf.atK(0, 0, 0.85), 0.075 * K, 0.07 * K, 8);
        tube(A.white, pf.atK(0, 0, 0.58), pf.atK(0, 0, 0.68), 0.08 * K, 0.08 * K, 8);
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
      { geo: A.brick2.geometry(), color: '#D3AC9C', metal: false },
      { geo: A.roofGrey.geometry(), color: '#8F9397', metal: false },
      { geo: A.glass.geometry(), color: '#55687C', metal: false },
      { geo: A.red.geometry(), color: '#D2483C', metal: false },
      { geo: A.ufo.geometry(), color: '#4E5B57', metal: true },
      { geo: A.palmTrunk.geometry(), color: '#8E7B66', metal: false },
      { geo: A.palmLeaf.geometry(), color: '#4E9A3E', metal: false },
      { geo: A.arch.geometry(), color: '#F1F3F5', metal: false },
      { geo: A.terrazzo.geometry(), color: '#E6E5E1', metal: false },
      { geo: A.terrazzo2.geometry(), color: '#D2D1CD', metal: false },
      { geo: A.paving.geometry(), color: '#D9BE92', metal: false },
      { geo: A.stoneLine.geometry(), color: '#A98374', metal: false },
      { geo: A.gateYellow.geometry(), color: '#F0B429', metal: false },
      { geo: A.tile.geometry(), color: '#7C8187', metal: false },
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
function Bushes({ list }: { list: Array<[number, number, number, number, number?]> }) {
  const mesh = useMemo(() => {
    const geo = new THREE.IcosahedronGeometry(1, 2);
    const mat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', ...CLAY, flatShading: false });
    const m = new THREE.InstancedMesh(geo, mat, list.length);
    const o = new THREE.Object3D(), c = new THREE.Color();
    list.forEach(([x, y, z, r, pink], i) => {
      o.position.set(x, y + r * 0.15, z);
      o.scale.set(r, r * 0.62, r);
      o.rotation.set(0, i * 1.7, 0);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      m.setColorAt(i, c.set(pink ? (i % 4 === 0 ? '#5E9E4B' : i % 2 ? '#D86FB4' : '#E592C8') : i % 3 === 0 ? '#5AA84C' : i % 3 === 1 ? '#4A9140' : '#63B356'));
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
    const g = new THREE.PlaneGeometry(FLAG_W * K, FLAG_H * K, 10, 1);
    g.translate((FLAG_W / 2) * K, 0, 0);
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
      pos.setZ(i, Math.sin(t * 3.2 - x * 16) * 0.1 * x);
    }
    pos.needsUpdate = true;
  });
  return <mesh geometry={geo} material={mat} position={spot.pos} rotation={[0, spot.yaw + 0.25, 0]} />;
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
      board: mk(boardText(), false),
      led: mk(ledText(), false),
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
    texMats.wall.emissiveIntensity = 0.12 + 0.35 * n;
    texMats.board.emissiveIntensity = 0.3 * n;
    texMats.led.emissiveIntensity = 0.7 + 0.8 * n;
    texMats.emblemBlue.emissiveIntensity = 0.12 + 0.4 * n;
    texMats.band.emissiveIntensity = 0.22 + 0.4 * n;
    texMats.en.emissiveIntensity = 0.25 + 0.4 * n;
    texMats.emblem.emissiveIntensity = 0.3 + 0.4 * n;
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
