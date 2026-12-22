// 教育學院北面（大學路這一側，2026-12-22 使用者附 2026/10 環景：「周圍包含教育學院背面樣子」；位置對 NLSC 2023 正射影像）：
//  - 正中陽台欄牆上的金字「教育學院」、兩條深藍布條；步道旁那道黃褐色橫紋院名牆，右端一扇扇形窗、上面院名，牆前綠籬
//  - 步道兩側的坡道扶手、一排石條凳、石桌椅
//  - 紅磚圓筒：東北、西北兩扇門（水泥門框、門旁圓燈）；圓筒與二樓廣場之間一片白色浪板棚頂
//  - 東北角塊的門廊：水泥外梯、平台、八角窗、暗紅門，轉角一格挑空、兩條紅布條
//  - 圓筒西邊小路口兩座 ∩ 形車擋、草地上的石桌椅
import { useMemo } from 'react';
import * as THREE from 'three';
import { campus } from '../data/types';
import { CLAY } from '../lib/config';
import { FLOOR_H, plate, quad, type V3 } from './buildingGeometry';
import type { Box } from './campusKit';
import { getGrid, groundY } from './grid';
import { EDU_F } from './pavings';
import { makeProps } from './propsKit';
import { deckY, DRUM } from './teaching';
import { signPlane, signTexture } from './TeachCourt';

const COLORS = {
  rib: '#C9A873', line: '#94713F', cap: '#A9A49A', conc: '#B4B3AE', concDark: '#7F8082', dark: '#2E3136', door: '#A3A5A2', red: '#8E2F2B', steel: '#D2D7DA', bench: '#CFCCC3', leaf: '#5E9A48',
  white: '#EEEDE8', ribw: '#CFD2D1', lamp: '#F4F2EA', navy: '#27367E', banner: '#C22F3B', bannerP: '#D85B86', table: '#8D8C86', couplet: '#D3322E',
};
interface Sign { geo: THREE.BufferGeometry; tex: THREE.Texture }

/** 布條：純色底、白字 */
function bannerTexture(text: string, bg: string) {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 150;
  const c = cv.getContext('2d')!;
  c.fillStyle = bg; c.fillRect(0, 0, 1024, 150);
  c.fillStyle = '#FFFFFF'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 74px "Microsoft JhengHei","Noto Sans TC",sans-serif';
  c.fillText(text, 512, 80, 960);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return tex;
}

function build() {
  const S = makeProps(COLORS), signs: Sign[] = [];
  const kAt0 = S.at(EDU_F.O, EDU_F.deg, 0), gA = (a: number, b: number) => kAt0.gr(a, b);
  const FH = FLOOR_H, base = deckY() - 0.735; // 中庭地面
  const e = S.at(EDU_F.O, EDU_F.deg, base);
  // ── 正面的字、布條 ──
  const yB = eduBase();
  const f = S.at(EDU_F.O, EDU_F.deg, yB);
  signs.push({ geo: signPlane(f, 22.5, -1.05, FH * 2 + 0.118, 'N', 0.62, 0.135), tex: signTexture('教育學院', [], ['#F2D58A', '#CFA24A', '#A37A2C'], 900, 200) });
  for (const [y, a, t] of [[FH * 3 + 0.12, 21.6, '恭賀 本院教師榮獲國科會傑出研究獎'], [FH + 0.12, 23.2, '國立暨南國際大學 教育學院']] as const) signs.push({ geo: signPlane(f, a, -1.06, y, 'N', 0.98, 0.144), tex: bannerTexture(t, COLORS.navy) });

  // ── 院名牆：兩段橫紋磚牆，西段（面對時的右手邊）開一扇扇形窗 ──
  {
    const w = S.at([56.5, -117.2], 7.2), H = 0.27, L0 = -6.2, L1 = 6.2, cx = -3.9;
    const wall = (a0: number, a1: number, b: number, y0: number, y1: number) => {
      const bx: Box = [a0, a1, b - 0.3, b + 0.3];
      w.bx('rib', bx, y0, y1);
      for (let y = Math.max(0.02, y0); y < y1 - 0.01; y += 0.034) for (const s of ['N', 'S'] as const) w.fc('line', bx, s, 0, a1 - a0, 0.03, y, y + 0.009);
    };
    wall(0, L1, 0.5, -0.3, H - 0.02);
    // 扇形窗：上寬下窄，窗的左右、上下各補一段牆
    const wu = 1.35, y0 = 0.05, y1 = 0.17;
    wall(L0, cx - wu, 0, -0.3, H); wall(cx + wu, 0.4, 0, -0.3, H); wall(cx - wu, cx + wu, 0, y1, H); wall(cx - wu, cx + wu, 0, -0.3, y0);
    for (const s of [-1, 1]) for (const b of [-0.32, 0.32]) quad(S.A('rib'), [w.at(cx + s * wu, b, w.baseY + y0), w.at(cx + s * (wu - 0.45), b, w.baseY + y0), w.at(cx + s * wu, b, w.baseY + y1), w.at(cx + s * wu, b, w.baseY + y1)], [0, 0, b > 0 ? 1 : -1]);
    for (const b of [-0.34, 0.34]) {
      for (const s of [-1, 1]) w.rod('cap', [cx + s * wu, b, y1], [cx + s * (wu - 0.45), b, y0], 0.012, 6);
      for (let i = 0; i < 8; i++) { const P = (t: number, r: number, y: number): [number, number, number] => [cx + (t * 2 - 1) * r, b, y + Math.sin(t * Math.PI) * 0.03]; w.rod('cap', P(i / 8, wu, y1), P((i + 1) / 8, wu, y1), 0.012, 6); w.rod('cap', P(i / 8, wu - 0.45, y0), P((i + 1) / 8, wu - 0.45, y0), 0.012, 6); }
    }
    w.bx('cap', [L0 - 0.05, 0.4, -0.36, 0.36], H, H + 0.015); w.bx('cap', [0, L1, 0.14, 0.86], H - 0.02, H - 0.005);
    signs.push({ geo: signPlane(w, cx, -0.35, 0.226, 'N', 0.36, 0.06), tex: signTexture('教育學院', ['COLLEGE OF', 'EDUCATION'], ['#3B3128', '#2E261F', '#2E261F'], 1100, 200) });
    w.bx('leaf', [1.4, 5.6, -1.6, -0.4], -0.1, 0.12);
  }

  // ── 坡道扶手（沿弧形坡道兩側，步道口留開）、石條凳、石桌椅 ──
  const world = S.at([0, 0], 0, 0), gy = S.gy;
  const rail2 = (pts: Array<[number, number]>) => {
    for (let i = 1; i < pts.length; i++) {
      const [p, q] = [pts[i - 1], pts[i]], n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 1.8)), y = (x: number, z: number) => gy(x, z) + 0.06;
      for (let j = 0; j < n; j++) {
        const A = [0, 1].map((d) => { const t = (j + d) / n; return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t] as const; });
        for (const h of [0.07, 0.125]) world.rod('steel', [A[0][0], A[0][1], y(...A[0]) + h], [A[1][0], A[1][1], y(...A[1]) + h], 0.0085, 5);
        world.rod('steel', [A[0][0], A[0][1], y(...A[0]) - 0.05], [A[0][0], A[0][1], y(...A[0]) + 0.125], 0.008, 5);
      }
      if (i === pts.length - 1) world.rod('steel', [q[0], q[1], y(q[0], q[1]) - 0.05], [q[0], q[1], y(q[0], q[1]) + 0.125], 0.008, 5);
    }
  };
  rail2([[24, -116.8], [30, -116.4], [35, -115.4], [39.2, -114.2]]);
  rail2([[45, -112.7], [50.2, -109.6], [55.2, -106], [59.6, -102.8]]);
  rail2([[24, -112.2], [30, -112], [36, -111], [42.6, -109.2], [50, -106.2]]);
  const bench = (x: number, z: number, deg: number, L: number) => { const k = S.at([x, z], deg); k.bx('bench', [-L / 2, L / 2, -0.35, 0.35], 0.06, 0.09); for (const s of [-1, 1]) k.bx('bench', [s * (L / 2 - 0.35) - 0.15, s * (L / 2 - 0.35) + 0.15, -0.28, 0.28], -0.05, 0.065); };
  bench(38.6, -125.6, 78, 3); bench(38, -122.2, 82, 3); bench(37.4, -119.4, 80, 2.2); bench(36.6, -126.4, 12, 2.6); bench(47.6, -122, 95, 2.4); bench(45.6, -116.4, 5, 2);
  const table = (x: number, z: number, sq = false) => {
    const k = S.at([x, z], 15);
    if (sq) { k.bx('table', [-1, 1, -0.6, 0.6], 0.085, 0.11); k.bx('table', [-0.5, 0.5, -0.4, 0.4], -0.05, 0.09); } else { k.rod('table', [0, 0, 0.085], [0, 0, 0.11], 0.075, 14); k.rod('table', [0, 0, -0.05], [0, 0, 0.09], 0.035, 10); }
    for (const [a, b] of [[1.5, 0], [-1.5, 0], [0.2, 1.3], [-0.2, -1.3]]) k.rod('table', [a, b, -0.05], [a, b, 0.055], 0.034, 10);
  };
  table(5.6, -141.4, true); table(34.6, -119.4); table(58, -108);
  // ∩ 形車擋（大學路斑馬線過來的小路口）
  for (const [x, z] of [[-1.6, -150.6], [0.8, -149.9]]) {
    const k = S.at([x, z], 14), y = 0.05;
    for (const s of [-0.8, 0.8]) k.rod('steel', [s, 0, y - 0.1], [s, 0, y + 0.15], 0.012, 8);
    k.rod('steel', [-0.8, 0, y + 0.15], [0.8, 0, y + 0.15], 0.012, 8);
  }

  // ── 圓筒的兩扇門：東北（白色雙扇門）、西北（灰門、門前一塊瓷磚地） ──
  const dc = e.kAt(DRUM.a, DRUM.b);
  for (const [bearing, col] of [[43, 'white'], [-50, 'door']] as const) {
    const k = S.at([dc[0], dc[1]], bearing, base), b = -DRUM.r + 0.1, out = k.kAt(0, b - 0.6), y0 = gy(out[0], out[1]) - base;
    k.bx('conc', [-1.35, 1.35, b - 0.5, b + 0.6], y0 - 0.2, y0 + 0.44);
    k.bx(col, [-0.95, 0.95, b - 0.56, b - 0.4], y0, y0 + 0.36); k.bx('concDark', [-0.03, 0.03, b - 0.6, b - 0.5], y0, y0 + 0.36);
    for (const s of [-2.3, 2.3]) k.rod('lamp', [s, b + 0.2, y0 + 0.42], [s, b - 0.12, y0 + 0.42], 0.026, 12);
  }
  // 圓筒旁邊、二樓廣場東北角：白色浪板棚頂（底下是入口，轉角一根柱子貼紅春聯）
  {
    const y = deckY() - 0.1 - base, r: Box = [-8.7, -2, -17.6, -11.7];
    plate(S.A('white'), [e.at(r[0], r[2], base + y + 0.03), e.at(r[1], r[2], base + y - 0.02), e.at(r[1], r[3], base + y - 0.02), e.at(r[0], r[3], base + y + 0.03)], 0.03);
    for (let b = r[2] + 0.4; b < r[3]; b += 0.75) e.rod('ribw', [r[0], b, y + 0.04], [r[1], b, y - 0.01], 0.012, 4);
    for (const [a, b] of [[-2.5, -17.1], [-2.5, -12.2], [-6, -17.1]]) e.bx('conc', [a - 0.28, a + 0.28, b - 0.28, b + 0.28], -0.3, y - 0.02);
    e.bx('couplet', [-2.8, -2.2, -17.42, -17.36], 0.16, 0.42);
    e.bx('dark', [-8.6, -7.8, -14.6, -11.9], 0, y - 0.06);
    // 圓筒西南角一小塊三角形白色棚頂
    const P = (a: number, b: number): V3 => e.at(a, b, base + y + 0.02);
    quad(S.A('white'), [P(-21.4, -18.4), P(-17.6, -16.5), P(-21.4, -16.5), P(-21.4, -16.5)], [0, 1, 0]);
  }

  // ── 東北角塊的門廊（朝北） ──
  {
    const k = S.at(EDU_F.O, EDU_F.deg, yB), y1 = FH, B = -21.5;
    const gf = Math.max(gA(50, -25) - yB, gA(56, -24) - yB) + 0.03;
    k.bx('concDark', [46.4, 47, B - 3.6, B], -0.3, y1); k.bx('conc', [46.4, 52.6, B - 3.6, B], y1 - 0.08, y1); // 平台
    k.bx('conc', [46.4, 52.6, B - 3.7, B - 3.5], y1 - 0.08, y1 + 0.16); k.bx('conc', [46.3, 46.55, B - 3.7, B], y1 - 0.08, y1 + 0.16);
    k.bx('concDark', [52, 52.6, B - 3.6, B], -0.3, y1 - 0.08);
    k.bx('dark', [47, 52, B - 0.3, B + 0.1], gf, y1 - 0.1); k.bx('red', [48.6, 50.4, B - 0.42, B - 0.28], gf, gf + 0.4);
    for (let i = 0; i < 8; i++) { const t = (i / 8) * Math.PI * 2 + Math.PI / 8, u = ((i + 1) / 8) * Math.PI * 2 + Math.PI / 8, P = (q: number): V3 => k.at(46.36, B - 1.8 + Math.cos(q) * 0.75, yB + gf + 0.27 + Math.sin(q) * 0.13), c = k.at(46.36, B - 1.8, yB + gf + 0.27); quad(S.A('dark'), [c, P(t), P(u), c], [-1, 0, 0]); } // 八角窗
    // 外梯：從東端往上到平台，實心水泥欄牆
    const N = 10, s0 = 58.4, s1 = 52.6, b0 = B - 2.2;
    for (let i = 0; i < N; i++) { const a1 = s0 + ((s1 - s0) * i) / N, a0 = s0 + ((s1 - s0) * (i + 1)) / N; k.bx('conc', [a0, a1, b0, B], -0.3, gf + ((y1 - gf) * (i + 1)) / N); }
    const bal = (t: number, d: number) => yB + gf + (y1 - gf) * t + d, nN = k.dirOf('N');
    for (const [b, sg] of [[b0 - 0.2, 1], [b0, -1]] as const) quad(S.A('conc'), [k.at(s0, b, bal(0, -0.05)), k.at(s1, b, bal(1, -0.08)), k.at(s1, b, bal(1, 0.16)), k.at(s0, b, bal(0, 0.16))], [nN[0] * sg, 0, nN[1] * sg]);
    quad(S.A('conc'), [k.at(s0, b0 - 0.2, bal(0, 0.16)), k.at(s1, b0 - 0.2, bal(1, 0.16)), k.at(s1, b0, bal(1, 0.16)), k.at(s0, b0, bal(0, 0.16))], [0, 1, 0]);
    k.rod('steel', [s0, b0 - 0.1, gf + 0.21], [s1, b0 - 0.1, y1 + 0.21], 0.008, 5); k.rod('steel', [s1, b0 - 0.1, y1 + 0.21], [46.5, B - 3.6, y1 + 0.21], 0.008, 5);
    // 西北角：一樓挑空門廊、二樓方形開口；兩條紅布條
    const nb: Box = [38, 58.6, B, 0];
    for (const [sd, s] of [['N', 0.9], ['W', 0.9]] as const) { k.fc('dark', nb, sd, s, s + 3.4, 0.14, gf, y1 - 0.12); k.fc('dark', nb, sd, s, s + 3, 0.14, y1 + 0.2, y1 + 0.5); }
    for (const s of [6.2, 7.2]) for (const f0 of [0.2, 0.86]) k.fc('dark', nb, 'N', s, s + 0.55, 0.12, f0, f0 + 0.32);
    signs.push({ geo: signPlane(k, 40.6, B - 0.42, y1 + 0.02, 'N', 0.46, 0.085), tex: bannerTexture('NO 本校全面禁菸', COLORS.banner) });
    signs.push({ geo: signPlane(k, 40.6, B - 0.42, y1 + 0.13, 'N', 0.42, 0.07), tex: bannerTexture('校園健康促進', '#A32436') });
    k.bx('bench', [39.4, 41.8, B - 1.6, B - 0.9], gf + 0.05, gf + 0.09); for (const a of [39.8, 41.4]) k.bx('bench', [a - 0.15, a + 0.15, B - 1.5, B - 1], gf - 0.05, gf + 0.05);
  }
  return { parts: S.parts(), signs };
}

/** 教育學院的地基高度：跟 buildingGeometry 一樣，取外框各點地面的平均 */
function eduBase() {
  const g = getGrid(), p = campus.buildings.find((b) => b.name === '教育學院')?.poly ?? [];
  return p.length ? p.reduce((s, [x, z]) => s + (groundY(g, x, z) ?? 0), 0) / p.length : deckY() - 0.735;
}

export function EduNorth() {
  const built = useMemo(() => {
    const b = build();
    return {
      parts: b.parts.map((p) => ({ geo: p.geo, mat: new THREE.MeshStandardMaterial({ color: p.color, ...CLAY }) })),
      signs: b.signs.map((s) => ({ geo: s.geo, mat: new THREE.MeshStandardMaterial({ map: s.tex, transparent: true, roughness: 0.5, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }) })),
    };
  }, []);
  return (
    <group>
      {built.parts.map((p, i) => <mesh key={i} geometry={p.geo} material={p.mat} castShadow receiveShadow />)}
      {built.signs.map((p, i) => <mesh key={`s${i}`} geometry={p.geo} material={p.mat} />)}
    </group>
  );
}
