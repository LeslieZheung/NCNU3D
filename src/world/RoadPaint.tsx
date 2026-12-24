// 路面標線（2026-12-22：國土測繪正射影像 2023、2026/10 街景）：斑馬線、黃色網狀線。
// 每一處都自動吸附到最近的車道中線、順著路的方向；一條條貼著路面，全部合成黃、白兩個 mesh。
import { useMemo } from 'react';
import * as THREE from 'three';
import { CLAY, M } from '../lib/config';
import type { P2 } from '../lib/geo';
import { Acc, quad, type V3 } from './buildingGeometry';
import { getGrid, groundY } from './grid';
import { carNet, roadWidth } from './roadNet';

/** 照正射影像一處處量的（地圖公尺）；大草原南端 (-371,196)、活動中心前 (-240,-335) 等路口 */
const ZEBRA: P2[] = [[49.6, -129.2], [0.6, -153.8], [-14.6, -158.9], [-371, 196], [-254.4, -305.2], [-243.8, -291.6], [-297, 64], [-274, -97.5], [-274, -84.5], [-393.5, 406], [-411, 397], [-187, 121.5], [-172, 123.5], [-260, -170]];
/** 兩邊加一道橘黃色寬線的行人穿越道（2026/12 空拍環景：科技學院路口剛重畫） */
const EDGED = new Set(['-254.4,-305.2', '-243.8,-291.6']);
const BOX: Array<{ at: P2; len: number }> = [{ at: [7, -151.4], len: 9 }, { at: [44.5, -131.6], len: 9 }, { at: [-437.6, 442.8], len: 11 }, { at: [-273, -91], len: 9 }, { at: [-402, 402.6], len: 9 }, { at: [-381, -164], len: 9 }, { at: [-393.7, -46.7], len: 9 }, { at: [180, -383.5], len: 10 }];
/** 行政大樓北側、大學路支線兩邊的黃色斜線帶（不能停車）：四個角 */
const HATCH: P2[][] = [[[81.5, -157], [86, -156.8], [82, -136.5], [77.5, -137]], [[95.3, -154], [99.3, -153.5], [99.6, -137], [95, -138.5]]];
/** 活動中心東側的機車道：黃白減速墊、停止線（半邊） */
const BUMP: P2[] = [[-187.5, 182.5]], STOP: Array<{ at: P2; side: 1 | -1 }> = [{ at: [-181.6, 132.5], side: 1 }, { at: [-187.6, 198.4], side: -1 }];
const LIFT = 0.09;

function build() {
  const g = getGrid(), net = carNet(), white = new Acc(), yellow = new Acc();
  white.b = yellow.b = -1;
  /** 吸附到路中線：回傳中點、沿路方向、路寬 */
  const snap = ([x, z]: P2) => {
    const h = net.at(x, z)[0];
    if (!h) return null;
    const W = roadWidth(net.roads[h.r]), off = h.d + W / 2, t: P2 = [h.tx, h.tz];
    return { c: [x - h.gx * off, z - h.gz * off] as P2, t, n: [-t[1], t[0]] as P2, W };
  };
  const strip = (acc: Acc, p: P2, q: P2, w: number) => {
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, ox = (-(q[1] - p[1]) / L) * w * 0.5, oz = ((q[0] - p[0]) / L) * w * 0.5, n = Math.max(1, Math.ceil(L / 1.5));
    const V = (x: number, z: number): V3 => [x * M, (groundY(g, x, z) ?? 0) + LIFT, z * M];
    for (let i = 0; i < n; i++) {
      const a = i / n, b = (i + 1) / n, x0 = p[0] + (q[0] - p[0]) * a, z0 = p[1] + (q[1] - p[1]) * a, x1 = p[0] + (q[0] - p[0]) * b, z1 = p[1] + (q[1] - p[1]) * b;
      quad(acc, [V(x0 - ox, z0 - oz), V(x1 - ox, z1 - oz), V(x1 + ox, z1 + oz), V(x0 + ox, z0 + oz)], [0, 1, 0]);
    }
  };
  for (const at of ZEBRA) {
    const s = snap(at);
    if (!s) continue;
    const P = (u: number, v: number): P2 => [s.c[0] + s.t[0] * u + s.n[0] * v, s.c[1] + s.t[1] * u + s.n[1] * v];
    const n = Math.floor((s.W - 0.8) / 1.0);
    for (let i = 0; i < n; i++) { const v = (i - (n - 1) / 2) * 1.0; strip(white, P(-1.6, v), P(1.6, v), 0.5); }
    if (EDGED.has(`${at}`)) for (const u of [-2.1, 2.1]) strip(yellow, P(u, -s.W / 2 + 0.4), P(u, s.W / 2 - 0.4), 0.45);
  }
  for (const at of BUMP) {
    const s = snap(at);
    if (!s) continue;
    const P = (u: number, v: number): P2 => [s.c[0] + s.t[0] * u + s.n[0] * v, s.c[1] + s.t[1] * u + s.n[1] * v], n = Math.floor((s.W - 0.4) / 0.6);
    for (let i = 0; i < n; i++) { const v = (i - (n - 1) / 2) * 0.6; strip(i % 2 ? white : yellow, P(-0.3, v), P(0.3, v), 0.6); }
  }
  for (const b of STOP) {
    const s = snap(b.at);
    if (!s) continue;
    const P = (v: number): P2 => [s.c[0] + s.n[0] * v, s.c[1] + s.n[1] * v];
    strip(white, P(b.side * 0.3), P(b.side * (s.W / 2 - 0.4)), 0.45);
  }
  for (const b of BOX) {
    const s = snap(b.at);
    if (!s) continue;
    const P = (u: number, v: number): P2 => [s.c[0] + s.t[0] * u + s.n[0] * v, s.c[1] + s.t[1] * u + s.n[1] * v];
    const hu = b.len / 2, hv = s.W / 2 - 0.35;
    for (const [p, q] of [[[-hu, -hv], [hu, -hv]], [[hu, -hv], [hu, hv]], [[hu, hv], [-hu, hv]], [[-hu, hv], [-hu, -hv]]] as Array<[P2, P2]>) strip(yellow, P(...p), P(...q), 0.3);
    // 斜格：兩個方向各一排，切在外框裡
    for (const dir of [1, -1]) for (let k = -hu - hv * 2 + 1.1; k < hu + hv * 2; k += 2.2) {
      // v = dir*(u-k)：跟外框求交
      const cand = [[-hu, dir * (-hu - k)], [hu, dir * (hu - k)], [k + (dir * -hv), -hv], [k + dir * hv, hv]].filter(([u, v]) => Math.abs(u) <= hu + 1e-6 && Math.abs(v) <= hv + 1e-6) as P2[];
      if (cand.length >= 2 && Math.hypot(cand[0][0] - cand[1][0], cand[0][1] - cand[1][1]) > 0.5) strip(yellow, P(...cand[0]), P(...cand[1]), 0.2);
    }
  }
  for (const [a, b, c, d] of HATCH) {
    for (const [p, q] of [[a, b], [b, c], [c, d], [d, a]]) strip(yellow, p, q, 0.25);
    const at = (p: P2, q: P2, t: number): P2 => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
    for (let i = 0; i < 8; i++) strip(yellow, at(a, d, i / 8), at(b, c, (i + 1) / 8), 0.22);
  }
  return { white: white.geometry(), yellow: yellow.geometry() };
}

export function RoadPaint() {
  const { white, yellow, mw, my } = useMemo(() => {
    const mk = (color: string) => new THREE.MeshStandardMaterial({ color, ...CLAY, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });
    return { ...build(), mw: mk('#F7F5EF'), my: mk('#E9BE4B') };
  }, []);
  return (
    <>
      <mesh geometry={white} material={mw} receiveShadow />
      <mesh geometry={yellow} material={my} receiveShadow />
    </>
  );
}
