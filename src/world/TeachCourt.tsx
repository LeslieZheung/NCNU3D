// 綜合教學大樓與教育學院之間的中庭、兩座學院大門（2026-12-22 使用者：「大拱門歪歪的」「兩棟之間地板詭異」，照 2026/10 環景重做）：
//  - 兩座大門：每側四根圓柱（2×2，柱腳一圈深灰）、前後各一道穿過柱子的橫樑、前面那一道是金字匾額，頂上一片前後斜的灰瓦屋頂。
//    方向跟兩旁大樓的牆平行、對在同一條中線上，左右都離大樓一點（位置在 pavings.ts 的 GEN_GATE／HUM_GATE）
//  - 中庭兩側：灰色牆腳、黃色橫紋磚牆、灰色壓頂；西側一片灰白雨庇，在月洞門上面拱起來；東側是停車間的門洞與斜雨庇
//  - 二樓：紅磚地的廣場、天橋、露台同一個高度，兩棟走得通（使用者 2026-12-22 附環景：「那是天橋也是二樓廣場，可以相通」）；
//    天橋是暗紅鋼樑＋水泥邊＋紅磚矮牆＋細欄杆，底下沒有柱子；廣場西緣兩個採光天井
//  - 中庭北端兩叢綠籬（天橋前）；往南四階台階下到勵學坡，對面再四階到人文學院（黃色止滑條、兩側矮牆）
import { useMemo } from 'react';
import * as THREE from 'three';
import { CLAY, M } from '../lib/config';
import { quad, tube, type Acc, type V3 } from './buildingGeometry';
import { type Box } from './campusKit';
import { EDU_F, GEN_F, GEN_GATE, GEN_STEP, HUM_GATE, HUM_STEP } from './pavings';
import { makeProps } from './propsKit';
import { deckY } from './teaching';

const COLORS = {
  stone: '#D3D6D7', foot: '#9EA1A3', roof: '#A3A9AC', rib: '#8C9296',
  wall: '#D6B878', rib2: '#B8955A', base: '#A3A5A5', cap: '#B4B6B6', canopy: '#E1E1DC', under: '#7D7F80',
  dark: '#2B2D31', white: '#F4F3EF', steel: '#C3C8CC', blue: '#A9CDD8', hedge: '#4B8E3F', tile: '#D3936F', tileLine: '#B87957', brick: '#A9472F', beam: '#9C3F4C', concrete: '#B9B8B3', slab: '#E3DFD6', seam: '#C9C4B9', yellow: '#E5BC3C',
};
type Kit = ReturnType<ReturnType<typeof makeProps<keyof typeof COLORS>>['at']> & { acc: (k: keyof typeof COLORS) => Acc };
type Gate = { O: [number, number]; deg: number; w: number; front: 1 | -1; text: string; en: string[] };
interface Sign { geo: THREE.BufferGeometry; tex: THREE.Texture }

/** 匾額：金色中文大字，右邊幾行小英文（透明底） */
export function signTexture(text: string, en: string[], color: [string, string, string], W = 1100, H = 250, tall = 1) {
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const c = cv.getContext('2d')!;
  const enW = en.length ? 215 : 0, big = Math.min((H * 0.8) / tall, ((W - enW - 40) / text.length) * 0.94), step = (W - enW - 30) / text.length;
  const fill = c.createLinearGradient(0, -H * 0.35, 0, H * 0.35), fillEn = c.createLinearGradient(0, H * 0.2, 0, H * 0.8);
  color.forEach((q, i) => { fill.addColorStop(i / 2, q); fillEn.addColorStop(i / 2, q); });
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  c.font = `700 ${big}px "DFKai-SB","BiauKai","標楷體","Noto Serif TC","PMingLiU",serif`;
  [...text].forEach((ch, i) => {
    const x = 15 + step * (i + 0.5), y = 5;
    c.save(); c.translate(0, H / 2); c.scale(1, tall);
    c.fillStyle = c.strokeStyle = 'rgba(40,30,12,0.55)'; c.lineWidth = 9; c.strokeText(ch, x + 4, y + 5);
    c.fillStyle = c.strokeStyle = fill; c.lineWidth = 5; c.strokeText(ch, x, y); c.fillText(ch, x, y);
    c.restore();
  });
  c.textAlign = 'left'; c.font = '700 40px "Times New Roman",serif'; c.fillStyle = fillEn;
  en.forEach((t, i) => c.fillText(t, W - enW, H / 2 + (i - (en.length - 1) / 2) * 46, enW - 4));
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return tex;
}

/** 貼在牆面上的字：中心在局部 (a, b)、高 y，正面朝 dir */
export function signPlane(k: { at: Kit['at']; baseY: number; rotOf: Kit['rotOf'] }, a: number, b: number, y: number, dir: 'N' | 'S' | 'E' | 'W', w: number, h: number): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(w, h), p = k.at(a, b, k.baseY + y);
  geo.rotateY(k.rotOf(dir));
  geo.translate(p[0], p[1], p[2]);
  return geo;
}

function gate(k: Kit, G: Gate, signs: Sign[]) {
  const W = G.w, out = W - 1.15, inn = W - 3.25, F = 1.75, f = G.front;
  for (const s of [-1, 1]) for (const a of [out, inn]) for (const b of [-F, F]) {
    k.rod('foot', [s * a, b, -0.12], [s * a, b, 0.17], 0.064, 18);
    k.rod('stone', [s * a, b, 0.17], [s * a, b, 1.74], 0.056, 18);
  }
  // 穿過柱子的橫樑：前後各一道（兩端超出外柱一點），左右各一道
  for (const b of [-F, F]) k.bx('stone', [-W + 0.35, W - 0.35, b - 0.3, b + 0.3], 1.24, 1.46);
  for (const s of [-1, 1]) for (const a of [out, inn]) k.bx('stone', [s * a - 0.24, s * a + 0.24, -F, F], 1.27, 1.43);
  // 柱頂的樑＋天花板
  for (const b of [-F, F]) k.bx('stone', [-W + 0.5, W - 0.5, b - 0.34, b + 0.34], 1.66, 1.76);
  for (const s of [-1, 1]) k.bx('stone', [s * out - 0.34, s * out + 0.34, -F, F], 1.66, 1.76);
  const D = 2.95;
  k.bx('stone', [-W + 0.1, W - 0.1, -D + 0.1, D - 0.1], 1.76, 1.8);
  // 前後斜的灰瓦屋頂：屋脊沿長邊
  const y0 = k.baseY + 1.8, y1 = k.baseY + 1.95;
  const P = (a: number, b: number): V3 => k.at(a, b, y0 + (y1 - y0) * (1 - Math.abs(b) / D));
  const A = k.acc;
  for (const s of [-1, 1] as const) {
    const n = k.dirOf(s > 0 ? 'S' : 'N');
    quad(A('roof'), [P(-W, s * D), P(W, s * D), P(W, 0), P(-W, 0)], [n[0] * 0.45, 1, n[1] * 0.45]);
    k.bx('roof', [-W, W, Math.min(s * D, s * (D - 0.25)), Math.max(s * D, s * (D - 0.25))], 1.765, 1.8);
    const e = k.dirOf(s > 0 ? 'E' : 'W');
    quad(A('roof'), [k.at(s * W, -D, y0 - 0.035), k.at(s * W, D, y0 - 0.035), P(s * W, 0), P(s * W, 0)], [e[0], 0, e[1]]);
    for (let i = 0; i <= 14; i++) { const a = -W + 0.08 + ((2 * W - 0.16) * i) / 14; tube(A('rib'), P(a, s * D), P(a, 0), 0.011, 0.011, 4); }
  }
  tube(A('rib'), P(-W, 0), P(W, 0), 0.022, 0.022, 6);
  signs.push({ geo: signPlane(k, 0, f * (F + 0.33), 1.35, f > 0 ? 'S' : 'N', (inn - 0.5) * 2 * M, 0.2), tex: signTexture(G.text, G.en, ['#FFE9A6', '#E2B345', '#B07E22'], 1100, 400, 1.4) });
}

/** 一段黃色橫紋磚牆：灰色牆腳、磚、一條條橫紋、灰色壓頂；side＝露出來的那一面 */
function ribWall(k: Kit, bx: Box, side: 'E' | 'W', h: number, skip?: [number, number]) {
  const L = bx[3] - bx[2];
  for (const [s0, s1] of skip ? [[0, skip[0]], [skip[1], L]] : [[0, L]]) {
    const q: Box = [bx[0], bx[1], bx[2] + s0, bx[2] + s1];
    k.bx('wall', q, -0.3, h);
    k.wallBlock('base' as never, q, side, 0, s1 - s0, -0.05, 0.08, k.baseY - 0.3, k.baseY + 0.1, 0);
    for (let y = 0.135; y < h - 0.05; y += 0.042) k.fc('rib2', q, side, 0, s1 - s0, 0.03, y, y + 0.013);
    k.wallBlock('cap' as never, q, side, 0, s1 - s0, -(q[1] - q[0]) - 0.05, 0.16, k.baseY + h - 0.03, k.baseY + h + 0.04, 0);
  }
}

/** 四階台階：b0（高的那一側）→ b1（低的那一側），黃色止滑條；兩邊矮牆 */
function steps(k: Kit, a0: number, a1: number, b0: number, b1: number, yTop: number, yLow: number) {
  const N = 4;
  for (let i = 0; i < N; i++) {
    const p = b0 + ((b1 - b0) * i) / N, q = b0 + ((b1 - b0) * (i + 1)) / N, y = yTop + ((yLow - yTop) * (i + 1)) / (N + 1);
    k.bx('slab', [a0, a1, Math.min(p, q), Math.max(p, q)], -0.3, y);
    k.bx('yellow', [a0, a1, Math.min(q, q - Math.sign(b1 - b0) * 0.16), Math.max(q, q - Math.sign(b1 - b0) * 0.16)], y - 0.004, y + 0.005);
  }
  k.bx('yellow', [a0, a1, b0 - 0.1, b0 + 0.06], yTop - 0.012, yTop + 0.005);
  for (const [w0, w1] of [[a0 - 0.7, a0], [a1, a1 + 0.7]]) k.bx('base', [w0, w1, Math.min(b0, b1) - 1.2, Math.max(b0, b1) + 0.5], -0.3, yTop + 0.055);
}

/** 一片水泥大板（分縫） */
function slab(k: Kit, bx: Box, y: number, step: number) {
  k.bx('slab', bx, -0.3, y);
  const Y = k.baseY + y + 0.003, line = (a0: number, a1: number, b0: number, b1: number) => quad(k.acc('seam'), [k.at(a0, b0, Y), k.at(a1, b0, Y), k.at(a1, b1, Y), k.at(a0, b1, Y)], [0, 1, 0]);
  for (let b = bx[2] + step; b < bx[3] - 0.5; b += step) line(bx[0], bx[1], b - 0.06, b + 0.06);
  for (const t of [1 / 3, 2 / 3]) { const a = bx[0] + (bx[1] - bx[0]) * t; line(a - 0.06, a + 0.06, bx[2], bx[3]); }
}

function build() {
  const S = makeProps(COLORS), signs: Sign[] = [];
  const kit = (O: [number, number], deg: number, baseY: number) => Object.assign(S.at(O, deg, baseY), { acc: S.A });
  const floor = S.gy(-8, -95) + 0.075; // 瓷磚地面（pavings.ts 的 lift）

  // ── 綜合教學大樓大門、台階 ──
  {
    const k = kit(GEN_GATE.O, GEN_GATE.deg, floor), [w0, w1] = GEN_STEP.w;
    gate(k, GEN_GATE, signs);
    const c = k.kAt(0, GEN_STEP.top + 3), low = S.gy(c[0], c[1]) + 0.036 - floor;
    slab(k, [w0, w1, GEN_STEP.tile, GEN_STEP.top], -0.002, 2.5);
    steps(k, w0 + 0.7, w1 - 0.7, GEN_STEP.top, GEN_STEP.top + 2.8, -0.002, low);
  }
  // ── 人文學院大門、台階（過勵學坡那一段比門前高四階） ──
  {
    const p = HUM_GATE.O, k = kit(p, HUM_GATE.deg, S.gy(p[0], p[1]) + 0.036), [w0, w1] = HUM_STEP.w;
    gate(k, HUM_GATE, signs);
    const n = k.kAt(0, HUM_STEP.north), s = k.kAt(0, HUM_STEP.top + 3), top = S.gy(n[0], n[1]) + 0.05 - k.baseY, low = S.gy(s[0], s[1]) + 0.036 - k.baseY;
    slab(k, [w0, w1, HUM_STEP.north, HUM_STEP.top], top, 3.6);
    steps(k, w0 + 0.7, w1 - 0.7, HUM_STEP.top, HUM_STEP.top + 2.8, top, low);
  }

  // ── 西側（綜合教學大樓）：南樓東面的牆腳、中庭圍牆、雨庇、月洞門 ──
  {
    const k = kit(GEN_F.O, GEN_F.deg, floor);
    ribWall(k, [50, 50.3, 51.2, 66.6], 'E', 0.56);
    const wall: Box = [45.5, 46, 29.4, 51], H = 0.5;
    ribWall(k, wall, 'E', H);
    // 月洞門：灰色圓框、深色門洞，下面往外撇
    const mb = 37.4, my = 0.235, R = 0.185, WIDE = 1.3, fa = 46.04;
    const at = (t: number, r: number): V3 => k.at(fa, mb + (Math.cos(t) * r * WIDE) / M, k.baseY + my + Math.sin(t) * r), E = k.dirOf('E'), n: V3 = [E[0], 0, E[1]], c = k.at(fa, mb, k.baseY + my);
    for (let i = 0; i < 28; i++) {
      const t0 = (i / 28) * Math.PI * 2, t1 = ((i + 1) / 28) * Math.PI * 2;
      quad(S.A('dark'), [c, at(t0, R), at(t1, R), c], n);
      if (Math.sin((t0 + t1) / 2) > -0.75) tube(S.A('base'), at(t0, R + 0.012), at(t1, R + 0.012), 0.022, 0.022, 6);
    }
    k.fc('dark', wall, 'E', mb - 29.4 - 1.75, mb - 29.4 + 1.75, 0.05, 0, 0.12);
    for (const s of [-1, 1]) k.rod('base', [fa, mb + s * 1.75, 0.11], [fa + 0.05, mb + s * 2.3, 0], 0.024);
    k.bx('cap', [46, 46.12, mb - 1.7, mb + 1.7], 0.455, 0.52); // 門上的石匾
    // 灰白雨庇：平平一條，到月洞門上面拱起來，北端再翹一點
    const hy = (b: number) => 0.56 + 0.13 * Math.exp(-(((b - mb) / 1.9) ** 2)) + 0.05 * Math.exp(-(((b - 31.8) / 1.5) ** 2)) - 0.03 * Math.exp(-(((b - 34.4) / 1.2) ** 2));
    const N = 40, bA = 31.8, bB = 51.4;
    for (let i = 0; i < N; i++) {
      const p = bA + ((bB - bA) * i) / N, q = bA + ((bB - bA) * (i + 1)) / N, Y = (b: number, d: number) => k.baseY + hy(b) + d;
      quad(S.A('canopy'), [k.at(45.4, p, Y(p, 0.05)), k.at(45.4, q, Y(q, 0.05)), k.at(47.7, q, Y(q, 0.02)), k.at(47.7, p, Y(p, 0.02))], [E[0] * 0.1, 1, E[1] * 0.1]);
      quad(S.A('canopy'), [k.at(47.7, p, Y(p, -0.025)), k.at(47.7, q, Y(q, -0.025)), k.at(47.7, q, Y(q, 0.02)), k.at(47.7, p, Y(p, 0.02))], n);
      quad(S.A('under'), [k.at(45.4, p, Y(p, -0.02)), k.at(45.4, q, Y(q, -0.02)), k.at(47.7, q, Y(q, -0.025)), k.at(47.7, p, Y(p, -0.025))], [0, -1, 0]);
      quad(S.A('cap'), [k.at(46.02, p, k.baseY + H), k.at(46.02, q, k.baseY + H), k.at(46.02, q, Y(q, 0)), k.at(46.02, p, Y(p, 0))], n); // 雨庇底下到牆頂
    }
    for (const b of [bA, bB]) quad(S.A('canopy'), [k.at(45.4, b, k.baseY + hy(b) - 0.02), k.at(47.7, b, k.baseY + hy(b) - 0.025), k.at(47.7, b, k.baseY + hy(b) + 0.02), k.at(45.4, b, k.baseY + hy(b) + 0.05)], b === bA ? [-k.dirOf('S')[0], 0, -k.dirOf('S')[1]] : [k.dirOf('S')[0], 0, k.dirOf('S')[1]]);
    signs.push({ geo: signPlane(k, 46.08, 33.2, 0.3, 'E', 0.36, 0.085), tex: signTexture('綜合教學大樓', [], ['#3A2F26', '#2E261F', '#2E261F']) });
    for (const b of [40.8, 41.5]) k.rod('white', [46.02, b, 0.42], [46.3, b, 0.42], 0.022, 10); // 壁燈
  }

  // ── 東側（教育學院）：三層樓的牆腳、停車間門洞、斜雨庇；再往北一段矮圍牆 ──
  {
    const k = kit(EDU_F.O, EDU_F.deg, floor);
    const w: Box = [-20.3, -20, 2.3, 23];
    ribWall(k, w, 'W', 0.56, [1.6, 7.2]);
    k.fc('dark', w, 'W', 1.6, 7.2, -0.12, 0, 0.44);
    k.bx('base', [-20.35, -20, 3.9, 9.5], 0.44, 0.6);
    k.bx('blue', [-20.55, -20, 2.2, 2.9], -0.3, 1.9); // 轉角淺藍色補強鋼板
    const W = k.dirOf('W'), Q = (a: number, b: number, y: number) => k.at(a, b, k.baseY + y);
    quad(S.A('canopy'), [Q(-22.3, 2.2, 0.6), Q(-22.3, 11.6, 0.6), Q(-20, 11.6, 0.68), Q(-20, 2.2, 0.68)], [W[0] * 0.3, 1, W[1] * 0.3]);
    quad(S.A('canopy'), [Q(-22.3, 2.2, 0.555), Q(-22.3, 11.6, 0.555), Q(-22.3, 11.6, 0.6), Q(-22.3, 2.2, 0.6)], [W[0], 0, W[1]]);
    quad(S.A('under'), [Q(-22.3, 2.2, 0.555), Q(-22.3, 11.6, 0.555), Q(-20, 11.6, 0.6), Q(-20, 2.2, 0.6)], [0, -1, 0]);
    for (const [b, s] of [[2.2, -1], [11.6, 1]] as const) { const d = k.dirOf('S'); quad(S.A('canopy'), [Q(-22.3, b, 0.555), Q(-20, b, 0.6), Q(-20, b, 0.68), Q(-22.3, b, 0.6)], [d[0] * s, 0, d[1] * s]); }
    ribWall(k, [-21.4, -21, -12, 1.2], 'W', 0.66); // 牆頂壓頂跟二樓廣場齊高
    k.bx('wall', [-21.4, -20, 1.2, 2.3], -0.3, 0.64);
    for (const b of [-8, -7.3]) k.rod('white', [-21.45, b, 0.36], [-21.7, b, 0.36], 0.022, 10);
    // 北端兩叢綠籬，中間留一條路（紅色空橋底下）
    for (const [a0, a1] of [[-36.6, -31.6], [-27, -22]]) k.bx('hedge', [a0, a1, -11.4, -9.4], -0.05, 0.12);
  }
  // ── 二樓：廣場、天橋、露台（同一個高度，兩棟走得通） ──
  {
    const D = deckY(), e = kit(EDU_F.O, EDU_F.deg, D), g = kit(GEN_F.O, GEN_F.deg, D), low = floor - D;
    const deck = (k: Kit, bx: Box, dy = 0) => {
      k.bx('concrete', bx, -0.1 + dy, -0.012 + dy);
      k.bx('tile', bx, -0.012 + dy, dy);
      const Y = D + dy + 0.003, ln = (a0: number, a1: number, b0: number, b1: number) => quad(k.acc('tileLine'), [k.at(a0, b0, Y), k.at(a1, b0, Y), k.at(a1, b1, Y), k.at(a0, b1, Y)], [0, 1, 0]);
      for (let a = Math.ceil(bx[0] / 1.5) * 1.5; a < bx[1]; a += 1.5) ln(a - 0.05, a + 0.05, bx[2], bx[3]);
      for (let b = Math.ceil(bx[2] / 1.5) * 1.5; b < bx[3]; b += 1.5) ln(bx[0], bx[1], b - 0.05, b + 0.05);
    };
    /** 欄杆：沿一條折線，brick＝底下一道紅磚矮牆，不然是水泥矮緣 */
    const rail = (k: Kit, pts: Array<[number, number]>, brick = false) => {
      const h = brick ? 0.12 : 0.05, top = h + (brick ? 0.075 : 0.15);
      for (let i = 1; i < pts.length; i++) {
        const [p, q] = [pts[i - 1], pts[i]], L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.round(L / 1.7));
        k.bx(brick ? 'brick' : 'cap', [Math.min(p[0], q[0]) - 0.14, Math.max(p[0], q[0]) + 0.14, Math.min(p[1], q[1]) - 0.14, Math.max(p[1], q[1]) + 0.14], -0.01, h);
        k.rod('steel', [p[0], p[1], top], [q[0], q[1], top], 0.009, 5);
        if (!brick) k.rod('steel', [p[0], p[1], (h + top) / 2], [q[0], q[1], (h + top) / 2], 0.006, 4);
        for (let j = 0; j <= n; j++) { const t = j / n, a = p[0] + (q[0] - p[0]) * t, b = p[1] + (q[1] - p[1]) * t; k.rod('steel', [a, b, h - 0.01], [a, b, top], 0.007, 4); }
      }
    };
    // 天橋：兩側暗紅鋼樑，橋身直接跨過中庭；兩端水泥托座
    deck(e, [-39.6, -20, -16.4, -11.8]);
    for (const b of [-16.2, -12]) { e.bx('beam', [-39.4, -21, b - 0.16, b + 0.16], -0.25, -0.1); e.bx('beam', [-39.4, -21, b - 0.34, b + 0.34], -0.265, -0.245); }
    for (const a of [-38.9, -21.6]) e.bx('concrete', [a - 0.6, a + 0.6, -16.6, -11.6], -0.36, -0.26);
    rail(e, [[-39.3, -16.25], [-20.2, -16.25]], true);
    rail(e, [[-35.8, -11.95], [-21.3, -11.95]], true);
    // 天橋西端轉進露台：繞過北樓東南角的一小塊平台
    deck(e, [-39.6, -35.8, -11.8, -8.8]);
    deck(e, [-42, -39.6, -11, -8.8], -0.002);
    rail(e, [[-35.95, -11.8], [-35.95, -8.95], [-41.4, -8.95]]);
    // 露台（綜合教學大樓東側）：北端接天橋、南端接南樓二樓走廊
    deck(g, [39.5, 45.5, 29, 51], -0.004);
    rail(g, [[45.35, 31.9], [45.35, 50.8]]);
    rail(g, [[39.65, 29.2], [39.65, 50.8]]);
    for (let b = 31; b < 51; b += 4) g.bx('brick', [39.65, 40.35, b - 0.35, b + 0.35], low - 0.2, -0.1);
    // 二樓廣場（教育學院西北側）：西緣兩個採光天井
    deck(e, [-20, -8.6, -16.4, -11.8]);
    deck(e, [-15, -2.3, -11.8, 2.35]);
    deck(e, [-21.4, -15, -7.4, -4.6]);
    deck(e, [-21.4, -15, -0.4, 2.35]);
    e.bx('slab', [-21, -15, -11.8, 2.3], low - 0.2, low);
    for (const [b0, b1] of [[-11.8, -7.4], [-4.6, -0.4]]) {
      rail(e, [[-20.9, b1 + 0.15], [-14.85, b1 + 0.15], [-14.85, b0 - 0.15], [-20.9, b0 - 0.15]]);
      e.bx('wall', [-15.05, -14.95, b0, b1], low, -0.1);
    }
    rail(e, [[-21.2, -7.4], [-21.2, -4.6]]);
    rail(e, [[-21.2, -0.4], [-21.2, 2.2]]);
    rail(e, [[-8.6, -14.6], [-8.6, -11.6], [-2.45, -11.6], [-2.45, 2.2]]); // 東北角接圓筒旁邊的白色棚頂（EduNorth.tsx）
    for (const a of [-13.5, -8.2, -3.2]) for (const b of [-10, -4.5, 1]) e.bx('brick', [a - 0.35, a + 0.35, b - 0.35, b + 0.35], low - 0.2, -0.1);
  }
  return { parts: S.parts(), signs };
}

export function TeachCourt() {
  const built = useMemo(() => {
    const b = build();
    return {
      parts: b.parts.map((p) => ({ geo: p.geo, mat: new THREE.MeshStandardMaterial({ color: p.color, ...CLAY }) })),
      signs: b.signs.map((s) => ({ geo: s.geo, mat: new THREE.MeshStandardMaterial({ map: s.tex, transparent: true, roughness: 0.45, metalness: 0.15, polygonOffset: true, polygonOffsetFactor: -2 }) })),
    };
  }, []);
  return (
    <group>
      {built.parts.map((p, i) => <mesh key={i} geometry={p.geo} material={p.mat} castShadow receiveShadow />)}
      {built.signs.map((p, i) => <mesh key={`s${i}`} geometry={p.geo} material={p.mat} />)}
    </group>
  );
}
