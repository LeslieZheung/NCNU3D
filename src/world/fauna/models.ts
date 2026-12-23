// 每一種小動物的造型（單位：公分，前方＝ +z、腳底＝ y 0）。比例照實際體型，不是大頭版。
import * as THREE from 'three';
import type { AnimalKey } from '../../state/store';
import { clay, eyes, joinClay, pair, snakeBody, type Bit, type Move, type V3 } from './clay';

type Geo = THREE.BufferGeometry;

/** 四肢（左右一對，對角同步擺動） */
const legs = (x: number, z: number, y: number, r: number, c: string, sign: 1 | -1, foot = 1.3): Bit[] => pair({ g: 'cap', p: [x, y / 2, z], s: [r, y / 4, r], c, mv: ['leg', [x, y, z], sign], seg: 8 })
  .concat(pair({ p: [x, r * 0.6, z + r * 0.6], s: [r * foot, r * 0.7, r * foot * 1.5], c, mv: ['leg', [x, y, z], sign], seg: 8 }));

function mongoose(): Geo {
  const f = '#7f766a', d = '#4c4338', H: Move = ['head', [0, 13, 13], 1];
  return clay([
    { p: [0, 12, -5], s: [6.2, 6, 11], c: f, under: '#5d5347', r: [0.05, 0, 0] }, { p: [0, 12.2, 6], s: [5.4, 5.4, 9], c: f, under: '#5d5347' },
    { p: [0, 13.4, 13], s: [3.9, 4, 6], c: f, r: [-0.15, 0, 0] },
    { p: [0, 14.4, 18.5], s: [3.6, 3.3, 4.6], c: '#8a8074', mv: H }, { p: [0, 13.5, 23], s: [1.9, 1.7, 3.4], c: '#9a8f80', mv: H }, { p: [0, 13.9, 26.2], s: [0.8, 0.7, 0.6], c: '#c98f86', mv: H },
    ...pair({ p: [2.7, 13, 19.5], s: [0.9, 0.8, 4.6], r: [0.1, 0.28, 0], c: '#f3efe4', mv: H }), ...pair({ p: [4.1, 12.4, 11.5], s: [0.9, 1, 6], r: [0.12, 0.1, 0], c: '#f3efe4' }),
    ...pair({ p: [3.1, 16.4, 16.6], s: [1.2, 1.3, 0.7], c: '#6d6458', mv: H }), ...eyes(2.35, 15, 21.2, 0.55, H, '#b5722c'),
    ...legs(3.6, 7, 9, 1.35, d, 1), ...legs(3.8, -10, 9, 1.6, d, -1),
    { p: [0, 11.4, -20], s: [3.2, 3, 9], r: [0.12, 0, 0], c: f, mv: ['tail', [0, 12, -14], 1] }, { p: [0, 9.6, -31], s: [2.3, 2.1, 9], r: [0.22, 0, 0], c: '#a89d8c', mv: ['tail', [0, 12, -14], 1] },
  ]);
}

function squirrel(): Geo {
  const b = '#76683f', r = '#a6452a', H: Move = ['head', [0, 7, 6], 1], T: Move = ['tail', [0, 5, -7], 1];
  return clay([
    { p: [0, 5.4, -2.5], s: [3.7, 4, 6.2], c: b, under: r }, { p: [0, 6, 3.4], s: [2.9, 3, 4.4], c: b, under: r },
    { p: [0, 8, 8], s: [2.3, 2.2, 2.9], c: b, under: '#b8683f', mv: H }, { p: [0, 7.4, 10.4], s: [1.2, 1.1, 1.3], c: '#8b7b50', mv: H }, { p: [0, 7.7, 11.6], s: 0.35, c: '#2a1d18', mv: H, seg: 6 },
    ...pair({ p: [1.6, 10, 6.8], s: [0.75, 1.1, 0.5], c: '#6a5c36', mv: H }), ...eyes(1.7, 8.6, 9.2, 0.55, H, '#c9b98a'),
    ...legs(2.2, 5, 3.6, 0.7, '#6a5c36', 1), ...pair({ p: [3, 3, -4.5], s: [1.5, 2.6, 3], c: b, under: r }), ...legs(3, -5, 2.2, 0.8, '#6a5c36', -1, 1.6),
    { p: [0, 5.6, -11], s: [2, 1.8, 5], r: [0.25, 0, 0], c: '#6f6340', mv: T }, { p: [0, 8.6, -16], s: [2.3, 2, 5], r: [0.75, 0, 0], c: '#7f7450', mv: T }, { p: [0, 13.4, -17.8], s: [1.9, 3.6, 1.9], c: '#958a68', mv: T },
  ]);
}

function flyingSquirrel(): Geo {
  const r = '#8e3a22', m = '#a5492d', H: Move = ['head', [0, 2, 15], 1];
  return clay([
    { p: [0, 1.6, 0], s: [6.4, 3.4, 19], c: r, under: '#d9a778' }, { p: [0, 1.4, 0], s: [16.5, 0.6, 15], c: m, under: '#dcae84', seg: 22 }, { p: [0, 1.35, 10], s: [22.5, 0.5, 5.6], c: m, under: '#dcae84', seg: 22 }, { p: [0, 1.35, -10], s: [21.5, 0.5, 6], c: m, under: '#dcae84', seg: 22 }, ...pair({ p: [14.5, 1.3, 0], s: [4.6, 0.5, 13], c: m, under: '#dcae84', seg: 16 }),
    { p: [0, 2.6, 20], s: [4.2, 3.7, 4.8], c: '#93402a', under: '#d9b08c', mv: H }, { p: [0, 1.8, 24], s: [2, 1.6, 2], c: '#6e3022', mv: H }, { p: [0, 2.2, 25.8], s: 0.55, c: '#2a1814', mv: H },
    ...pair({ p: [3, 5.6, 18.4], s: [1.2, 1.5, 0.7], c: '#7a3020', mv: H }), ...eyes(2.7, 3.7, 22.4, 1, H),
    ...pair({ g: 'cap', p: [13, 1.5, 12.5], s: [1.4, 5.2, 1.4], r: [Math.PI / 2, 0, -1.2], c: r }), ...pair({ p: [21.5, 1.2, 15], s: [2, 0.9, 2.2], c: '#3a2620' }),
    ...pair({ g: 'cap', p: [12, 1.5, -12.5], s: [1.5, 5, 1.5], r: [Math.PI / 2, 0, 1.2], c: r }), ...pair({ p: [20, 1.2, -15], s: [2, 0.9, 2.4], c: '#3a2620' }),
    { g: 'cap', p: [0, 1.2, -40], s: [2.6, 11, 2.2], r: [Math.PI / 2, 0, 0], c: '#7c3220', mv: ['tail', [0, 1, -17], 1] }, { p: [0, 1.2, -64], s: [2.3, 1.9, 5], c: '#3b1f1a', mv: ['tail', [0, 1, -17], 1] },
  ]);
}

interface OwlLook { h: number; back: string; under: string; face: string; ring: string; eye?: string; tufts?: boolean; collar?: string; leg: number }
function owl(o: OwlLook): Geo {
  const k = o.h / 25, H: Move = ['head', [0, 16 * k, 0], 1], y = o.leg;
  const S = (v: V3): V3 => [v[0] * k, v[1] * k, v[2] * k], P = (v: V3): V3 => [v[0] * k, v[1] * k + y, v[2] * k];
  return clay([
    { p: P([0, 9.5, 0]), s: S([5.4, 8.4, 5]), r: [-0.08, 0, 0], c: o.back }, { p: P([0, 9, 1.3]), s: S([4.7, 7.6, 4.2]), c: o.under },
    { p: P([0, 19, 0.4]), s: S([5.3, 4.6, 4.7]), c: o.back, mv: H },
    ...pair({ p: P([2.05, 18.9, 3.1]), s: S([2.7, 3.1, 1.7]), r: [0, 0.32, o.tufts ? 0 : 0.28], c: o.ring, mv: H }), ...pair({ p: P([2, 18.9, 3.6]), s: S([2.25, 2.65, 1.55]), r: [0, 0.32, o.tufts ? 0 : 0.28], c: o.face, mv: H }),
    ...eyes(1.9 * k, 19.3 * k + y, 4.95 * k, (o.tufts ? 0.95 : 0.62) * k, H, o.eye), { g: 'cone', p: P([0, 17.8, 5.4]), s: S([0.5, 0.95, 0.5]), r: [Math.PI * 0.86, 0, 0], c: '#c9bfa6', mv: H, seg: 8 },
    ...(o.tufts ? pair({ g: 'cone', p: P([3.7, 23.2, 1.2]), s: S([0.95, 1.9, 0.6]), r: [-0.15, 0, -0.42], c: o.back, mv: H, seg: 8 }) : []),
    ...(o.collar ? [{ p: P([0, 15.6, -0.9]), s: S([5.1, 1.3, 4.6]), r: [0.2, 0, 0], c: o.collar } as Bit] : []),
    ...pair({ p: P([4.7, 9, -1.2]), s: S([1.5, 7.2, 3.7]), r: [-0.12, 0, 0.06], c: o.back, mv: ['wing', P([4.2, 15, -1]), 0.12] }), ...pair({ p: P([4.9, 7.4, -1]), s: S([1.45, 4.2, 2.9]), r: [-0.12, 0, 0.06], c: o.ring, mv: ['wing', P([4.2, 15, -1]), 0.12] }),
    { p: P([0, 2.4, -3.8]), s: S([2.7, 4.4, 0.9]), r: [0.3, 0, 0], c: o.back },
    ...pair({ g: 'cap', p: [1.9 * k, y * 0.55 + 0.6, 0.8], s: [0.8 * k, Math.max(0.3, y * 0.3), 0.8 * k], c: o.under, seg: 8 }), ...pair({ p: [1.9 * k, 0.45, 1.4], s: [1.05 * k, 0.45, 1.5 * k], c: '#b9a58a', seg: 8 }),
    // 胸前的深色縱斑
    ...[-2.4, -0.8, 0.8, 2.4].flatMap((x, i) => [5.6, 9.6, 13].map((yy, j): Bit => ({ p: P([x + (j % 2) * 0.6, yy + (i % 2) * 1.2, 5.35 - Math.abs(x) * 0.24 - Math.abs(yy - 9) * 0.1]), s: S([0.22, 0.75, 0.25]), c: o.ring, seg: 6 }))),
  ]);
}

interface BirdLook { l: number; back: string; belly: string; head: string; face?: string; tail: string; wing: string; beak: string; bl: number; bw?: number; plump?: number; legC?: string; legH?: number; extra?: (k: number, H: Move) => Bit[] }
/** 一般小鳥：l＝全長（嘴尖到尾尖） */
function bird(b: BirdLook): Geo {
  const k = b.l / 13, fat = b.plump ?? 1, y = (b.legH ?? 1.7) * k, H: Move = ['head', [0, y + 4.2 * k, 2 * k], 1];
  const P = (x: number, yy: number, z: number): V3 => [x * k, y + yy * k, z * k], S = (x: number, yy: number, z: number): V3 => [x * k, yy * k, z * k];
  return clay([
    { p: P(0, 2.5, 0), s: S(2 * fat, 2 * fat, 3.3), r: [-0.32, 0, 0], c: b.back, under: b.belly }, { p: P(0, 2, 0.7), s: S(1.75 * fat, 1.75 * fat, 2.7), r: [-0.3, 0, 0], c: b.belly },
    { p: P(0, 5, 2.8), s: S(1.6, 1.5, 1.65), c: b.head, mv: H }, ...(b.face ? [{ p: P(0, 4.6, 3.3), s: S(1.32, 1.15, 1.32), c: b.face, mv: H } as Bit] : []),
    { g: 'cone', p: P(0, 4.8, 4.3 + b.bl / 2), s: S(b.bw ?? 0.34, b.bl / 2 + 0.25, b.bw ?? 0.34), r: [Math.PI / 2 + 0.06, 0, 0], c: b.beak, mv: H, seg: 9 }, ...eyes(1.22 * k, y + 5.3 * k, 3.75 * k, 0.33 * k, H),
    ...pair({ p: P(1.75 * fat, 2.7, -0.7), s: S(0.6, 1.4, 2.9), r: [-0.3, 0.06, 0.12], c: b.wing, mv: ['wing', P(1.5, 3.8, 0), 0.5] }),
    { p: P(0, 1.6, -4.6), s: S(0.85, 0.32, 2.5), r: [-0.18, 0, 0], c: b.tail, mv: ['tail', P(0, 2, -2.6), 1] },
    ...pair({ g: 'cap', p: [0.75 * k, y / 2, 0.2 * k], s: [0.13 * k, y / 4, 0.13 * k], c: b.legC ?? '#8a6a55', mv: ['leg', [0.75 * k, y, 0.2 * k], 1], seg: 6 }), ...pair({ p: [0.75 * k, 0.13 * k, 0.6 * k], s: [0.32 * k, 0.13 * k, 0.75 * k], c: b.legC ?? '#8a6a55', mv: ['leg', [0.75 * k, y, 0.2 * k], 1], seg: 6 }),
    ...(b.extra?.(k, H) ?? []).map((q) => ({ ...q, p: [q.p[0] * k, y + q.p[1] * k, q.p[2] * k] as V3, s: typeof q.s === 'number' ? q.s * k : (q.s.map((v) => v * k) as V3) })),
  ]);
}

function boxTurtle(): Geo {
  const H: Move = ['head', [0, 3.6, 7], 1];
  const scutes: Bit[] = [];
  for (const [x, z] of [[0, -5], [0, -1.8], [0, 1.6], [0, 4.8]]) scutes.push({ p: [x, 8.05 - Math.abs(z) * 0.16, z], s: [1.7, 0.55, 1.55], c: '#4a3423', seg: 8 });
  return clay([
    { p: [0, 4, 0], s: [5.7, 4.3, 7.6], c: '#38281b', under: '#1f1711', seg: 20 }, { p: [0, 2.9, 0], s: [6.1, 1.3, 8.1], c: '#2a1f16', seg: 20 }, ...scutes,
    ...[-3.4, 0, 3.4].flatMap((z) => pair({ p: [3.4, 6.5, z], s: [1.6, 0.8, 1.55], r: [0, 0, -0.75], c: '#453020', seg: 8 })),
    { p: [0, 8.45, 0], s: [0.42, 0.3, 6], c: '#d0a548' }, { p: [0, 1.5, 0], s: [4.6, 0.8, 6.8], c: '#17110d' },
    { p: [0, 3.9, 9.6], s: [1.75, 1.6, 2.5], c: '#93a05c', under: '#e0b05a', mv: H }, ...pair({ p: [1.5, 4.5, 9.2], s: [0.4, 0.32, 2.2], r: [0, 0.12, 0], c: '#e6c944', mv: H }), ...eyes(1.35, 4.35, 11, 0.34, H, '#c9a03a'), { p: [0, 3.5, 12], s: [0.7, 0.6, 0.5], c: '#7f8a4c', mv: H, seg: 8 },
    ...pair({ p: [4.6, 1.5, 5], s: [1.6, 1.3, 2.2], r: [0, 0.6, 0], c: '#5e4632', mv: ['leg', [4, 2, 4], 1] }), ...pair({ p: [4.5, 1.4, -5.2], s: [1.6, 1.3, 2], r: [0, -0.6, 0], c: '#5e4632', mv: ['leg', [4, 2, -4], -1] }), { g: 'cone', p: [0, 2, -8.7], s: [0.55, 1.3, 0.5], r: [-1.7, 0, 0], c: '#5e4632' },
  ]);
}

interface FrogLook { l: number; back: string; belly: string; side?: string; leg?: string; lines?: string; spots?: string; backSpots?: string; pads?: boolean; thigh?: string; wide?: number; iris?: string }
/** 坐著的青蛙：l＝吻端到肛門的體長 */
function frog(f: FrogLook): Geo {
  const L = f.l, w = f.wide ?? 1, leg = f.leg ?? f.back, P = (x: number, y: number, z: number): V3 => [x * L * w, y * L, z * L], S = (x: number, y: number, z: number): V3 => [x * L * w, y * L, z * L];
  return clay([
    { p: P(0, 0.29, -0.1), s: S(0.23, 0.18, 0.38), r: [-0.42, 0, 0], c: f.back, under: f.belly, seg: 18 }, { p: P(0, 0.42, 0.24), s: S(0.21, 0.145, 0.24), r: [-0.12, 0, 0], c: f.back, under: f.belly, seg: 18 }, { p: P(0, 0.36, 0.2), s: S(0.18, 0.13, 0.2), c: f.belly },
    ...pair({ p: P(0.135, 0.53, 0.24), s: S(0.075, 0.075, 0.08), c: f.back, seg: 10 }), ...eyes(0.17 * L * w, 0.535 * L, 0.262 * L, 0.052 * L, undefined, f.iris ?? '#c99a34'),
    ...(f.side ? pair({ p: P(0.19, 0.31, -0.06), s: S(0.06, 0.1, 0.3), r: [-0.4, 0, 0], c: f.side }) : []),
    ...(f.lines ? pair({ p: P(0.125, 0.41, -0.06), s: S(0.045, 0.045, 0.4), r: [-0.46, 0.03, 0], c: f.lines }) : []),
    ...(f.spots ? [-0.24, -0.08, 0.08].flatMap((z, i) => pair({ p: P(0.215 - i * 0.006, 0.24 + (z + 0.24) * 0.42, z), s: S(0.035, 0.045, 0.055), c: f.spots!, seg: 8 })) : []),
    ...(f.backSpots ? ([[0.05, 0.1], [-0.05, 0.1], [0, 0.02], [0.06, -0.08], [-0.06, -0.08], [0.1, 0.2], [-0.1, 0.2]] as const).map(([x, z]): Bit => ({ p: P(x, 0.455 + (z + 0.1) * 0.36, z - 0.02), s: S(0.035, 0.02, 0.055), r: [-0.45, x * 4, 0], c: f.backSpots!, seg: 8 })) : []),
    ...pair({ p: P(0.25, 0.16, -0.24), s: S(0.09, 0.1, 0.25), r: [0.25, -0.5, 0], c: leg, under: f.thigh ?? f.belly }), ...pair({ p: P(0.31, 0.09, -0.12), s: S(0.05, 0.05, 0.24), r: [0.1, 0.45, 0], c: leg }), ...pair({ p: P(0.33, 0.03, -0.02), s: S(0.055, 0.022, 0.2), r: [0, 0.35, 0], c: leg }),
    ...(f.thigh ? pair({ p: P(0.27, 0.13, -0.38), s: S(0.06, 0.07, 0.08), c: f.thigh, seg: 8 }) : []),
    ...pair({ g: 'cap', p: P(0.2, 0.17, 0.2), s: S(0.04, 0.075, 0.04), r: [0.25, 0, 0.12], c: leg, seg: 8 }), ...pair({ p: P(0.225, 0.02, 0.27), s: S(0.07, 0.02, 0.07), c: leg, seg: 8 }),
    ...(f.pads ? [-0.06, 0, 0.06].flatMap((d) => [...pair({ p: P(0.225 + d, 0.02, 0.34 - Math.abs(d) * 0.4), s: 0.024 * L, c: f.belly, seg: 6 }), ...pair({ p: P(0.38 + d, 0.02, 0.16 - Math.abs(d) * 0.4), s: 0.026 * L, c: f.belly, seg: 6 })]) : []),
  ]);
}

const snakeR = (r: number, neck: number) => (t: number) => r * Math.min(1, neck + Math.max(0, t - 0.03) * 9) * (t < 0.55 ? 1 : Math.max(0.1, 1 - ((t - 0.55) / 0.45) ** 1.35 * 0.92));
/** 蛇頭：wide＝三角形的頭（毒蛇） */
const snakeHead = (z: number, r: number, wide: boolean, c: string, under: string, eye: string): Bit[] => [
  { p: [0, r * 1.05, z + r * 0.9], s: wide ? [r * 1.5, r * 0.85, r * 1.7] : [r * 1.02, r * 0.85, r * 1.7], c, under }, { p: [0, r * 0.98, z + r * 2.5], s: wide ? [r * 0.92, r * 0.66, r * 1.5] : [r * 0.8, r * 0.66, r * 1.4], c, under },
  ...eyes(wide ? r * 1.02 : r * 0.82, r * 1.35, z + r * 2, r * 0.24, undefined, eye),
];
const frac = (v: number) => v - Math.floor(v);
function keelback(): Geo {
  return joinClay(snakeBody(78, snakeR(1.25, 0.72), (t, a) => (a > 2.2 ? '#e9e2bd' : (Math.floor(t * 46) + Math.floor(a * 2.6)) % 2 && t < 0.9 ? '#2e2a18' : '#96904d')), clay(snakeHead(39, 1.05, false, '#8d8748', '#efe8c6', '#c9b14a').concat(pair({ p: [0.75, 1.0, 41.4], s: [0.16, 0.5, 0.2], r: [0.3, 0, 0.3], c: '#1f1c12', seg: 6 }))));
}
function stejnegeri(): Geo {
  return joinClay(snakeBody(68, snakeR(1.05, 0.5), (t, a) => (t > 0.86 && a < 2.2 ? '#a5432c' : a > 2.15 ? '#cfe08a' : a > 1.75 ? '#f4f0c8' : '#3c9b3b')), clay(snakeHead(34, 1.0, true, '#43a441', '#d5e592', '#e2632f')));
}
function habu(): Geo {
  return joinClay(snakeBody(98, snakeR(1.45, 0.45), (t, a) => { const s = frac(t * 24), m = Math.abs(s - 0.5) * 2; return a > 2.2 ? '#d9c9a2' : a < 1.05 && m < 0.72 ? (m > 0.52 || a > 0.85 ? '#2d1f12' : '#5a3d22') : a > 1.35 && a < 1.8 && m > 0.55 ? '#4a3420' : '#a98855'; }, 190), clay(snakeHead(49, 1.4, true, '#957345', '#d9c9a2', '#c78a2c').concat(pair({ p: [1.15, 1.9, 50.3], s: [0.25, 0.16, 1.5], r: [0, 0.2, 0], c: '#3a2815', seg: 6 }))));
}
function ratSnake(): Geo {
  return joinClay(snakeBody(178, snakeR(2.2, 0.72), (t, a) => (a > 2.25 ? '#e4d9ac' : t > 0.5 && frac(t * 52) < 0.36 ? '#221c12' : t > 0.32 && frac(t * 52) < 0.14 ? '#4c4126' : '#86744a'), 260), clay(snakeHead(89, 1.75, false, '#8c7a50', '#eadfb4', '#5c4420')));
}

/** 飛行中的台灣藍鵲：身體 24 公分＋長尾羽 40 公分 */
function magpie(): Geo {
  const B = '#2a5fc4', H: Move = ['head', [0, 0, 8], 1], W: Move = ['wing', [2.5, 1.2, 1], 1];
  return clay([
    { p: [0, 0, 0], s: [4, 3.7, 9], c: B, under: '#5f7fc4' }, { p: [0, 0.8, 9.4], s: [3, 2.9, 4.2], c: '#17181d', mv: H }, { p: [0, -0.4, 6.4], s: [3.3, 3.1, 4], c: '#17181d' },
    { g: 'cone', p: [0, 0.6, 14.6], s: [1, 2, 0.9], r: [Math.PI / 2 + 0.08, 0, 0], c: '#dd3226', mv: H }, ...eyes(2.3, 1.7, 11, 0.5, H, '#ecd24a'),
    ...pair({ p: [10, 1.3, 1], s: [9, 0.6, 5.2], r: [0, -0.08, 0], c: B, mv: W, seg: 18 }), ...pair({ p: [19, 1.3, -1.4], s: [7.5, 0.45, 3.9], r: [0, 0.42, 0], c: '#23519f', mv: W, seg: 16 }), ...pair({ p: [24.5, 1.3, -4], s: [2, 0.4, 1.7], r: [0, 0.5, 0], c: '#e9eefb', mv: W, seg: 10 }),
    ...pair({ p: [1.3, 0, -24], s: [1.35, 0.4, 17], r: [0.03, 0.03, 0], c: B, mv: ['tail', [0, 0, -8], 1] }), ...pair({ p: [1.8, -0.5, -40.5], s: [1.3, 0.4, 2.6], r: [0, 0.03, 0], c: '#f2f5ff', mv: ['tail', [0, 0, -8], 1] }),
    ...pair({ p: [3, -0.4, -16], s: [1.2, 0.35, 7.5], r: [0, 0.2, 0], c: '#23519f', mv: ['tail', [0, 0, -8], 1] }), ...pair({ p: [4.3, -0.5, -22.6], s: [1.1, 0.35, 1.5], r: [0, 0.2, 0], c: '#e9eefb', mv: ['tail', [0, 0, -8], 1] }), ...pair({ g: 'cap', p: [1.4, -3, -5], s: [0.45, 1.4, 0.45], r: [1.3, 0, 0], c: '#d8452f', seg: 6 }),
  ]);
}
/** 盤旋中的大冠鷲：張開翅膀約 1.6 公尺，翅膀跟尾巴下面各有一道白色寬帶 */
function eagle(): Geo {
  const B = '#5d4330', D = '#33261c', L = '#eee7d8', H: Move = ['head', [0, 1, 18], 1], W: Move = ['wing', [6, 2, 4], 1];
  return clay([
    { p: [0, 0, 0], s: [8, 7.4, 20], c: B, under: '#a47a55' }, { p: [0, 2.2, 21], s: [5.4, 5.2, 7], c: '#46332a', mv: H }, { p: [0, 6, 16.5], s: [4, 2.6, 4.6], r: [0.3, 0, 0], c: '#211a16', mv: H }, { p: [0, 6.4, 13], s: [3, 1.4, 2], c: L, mv: H },
    { p: [0, 1.6, 26.5], s: [3, 2.4, 2.6], c: '#eebf2c', mv: H }, { g: 'cone', p: [0, 0.8, 30], s: [1.3, 2.4, 1.6], r: [Math.PI / 2 + 0.45, 0, 0], c: '#2d2d30', mv: H }, ...eyes(3.4, 3.4, 25, 0.85, H, '#f0c93a'),
    ...pair({ p: [24, 2, 4], s: [21, 1.4, 13.5], c: B, under: '#8a6546', mv: W, seg: 22 }), ...pair({ p: [55, 2, 1], s: [22, 1.1, 11.5], r: [0, 0.12, 0], c: B, under: '#8a6546', mv: W, seg: 22 }),
    ...pair({ p: [40, 1.3, -6.6], s: [32, 1.1, 2.6], r: [0, 0.05, 0], c: L, mv: W, seg: 18 }), ...pair({ p: [40, 1.7, -9.6], s: [33, 1, 2.2], r: [0, 0.05, 0], c: D, mv: W, seg: 18 }),
    ...[0, 1, 2, 3, 4].flatMap((i) => pair({ p: [70 + i * 1.6, 2, 7 - i * 4.4], s: [9.5 - i * 0.6, 0.6, 1.7], r: [0, -0.18 + i * 0.17, 0.06], c: D, mv: W, seg: 8 })),
    { p: [0, 0.4, -25], s: [9.5, 1, 11], c: D }, { p: [0, 0.2, -28.5], s: [9.8, 1.1, 2.4], c: L },
  ]);
}
/** 山羌：肩高約 45 公分，臉上有兩道深色縱紋，公的有短短的角 */
function muntjac(): Geo {
  const f = '#a4602f', d = '#4a2f1f', H: Move = ['head', [0, 38, 19], 1];
  return clay([
    { p: [0, 35, -8], s: [9.6, 10.4, 17], c: f, under: '#d9ae80', seg: 18 }, { p: [0, 34, 9], s: [8.6, 9.6, 14], c: f, under: '#d2a274', seg: 18 },
    { g: 'cap', p: [0, 42.5, 24], s: [4.6, 5.6, 4.8], r: [0.72, 0, 0], c: f, mv: H }, { p: [0, 51, 31], s: [4.7, 4.6, 7], r: [0.28, 0, 0], c: '#ac6a37', mv: H }, { p: [0, 48.4, 38], s: [2.8, 2.6, 4.6], r: [0.3, 0, 0], c: '#b98253', under: '#eadbc4', mv: H }, { p: [0, 48, 42.6], s: [1.5, 1.2, 1], c: '#1f1512', mv: H },
    ...pair({ p: [1.5, 53.6, 34.5], s: [0.6, 0.8, 5], r: [0.42, 0.16, 0], c: d, mv: H, seg: 8 }), ...eyes(3.7, 51.6, 34.2, 1, H), ...pair({ p: [5.6, 56.5, 27.6], s: [2.5, 4.8, 1.5], r: [-0.15, 0.3, -0.62], c: '#9a5a2e', mv: H }), ...pair({ p: [5.7, 56.3, 28.5], s: [1.6, 3.4, 0.9], r: [-0.15, 0.3, -0.62], c: '#e2c4a2', mv: H }),
    ...pair({ g: 'cap', p: [2.2, 57.8, 27.4], s: [0.9, 2.4, 0.9], r: [-0.55, 0, -0.12], c: '#7a4c2b', mv: H, seg: 8 }), ...pair({ g: 'cone', p: [2.8, 62.6, 24.6], s: [0.8, 2.6, 0.8], r: [-0.5, 0, -0.05], c: '#d8c8ae', mv: H, seg: 8 }),
    ...([[5, 14, 1], [5.2, -17, -1]] as const).flatMap(([x, z, sg]) => [...pair({ g: 'cap', p: [x, 22, z], s: [2.5, 5, 3], c: f, mv: ['leg', [x, 28, z], sg], seg: 10 }), ...pair({ g: 'cap', p: [x, 9.5, z + 0.6], s: [1.3, 4.6, 1.4], c: d, mv: ['leg', [x, 28, z], sg], seg: 8 }), ...pair({ p: [x, 1.2, z + 1.6], s: [1.5, 1.4, 2.4], c: '#1f1713', mv: ['leg', [x, 28, z], sg], seg: 8 })]),
    { p: [0, 38, -25.5], s: [2.6, 5, 2.2], r: [0.5, 0, 0], c: f, mv: ['tail', [0, 41, -24], 1] }, { p: [0, 36.4, -27], s: [2.2, 4.4, 1.2], r: [0.5, 0, 0], c: '#f6efe2', mv: ['tail', [0, 41, -24], 1] },
  ]);
}
/** 台灣野兔：身長約 45 公分，耳尖有黑斑 */
function hare(): Geo {
  const f = '#93795a', b = '#e9dcc6', H: Move = ['head', [0, 15, 9], 1];
  return clay([
    { p: [0, 11.5, -5], s: [6.6, 7.6, 10.5], r: [0.12, 0, 0], c: f, under: b, seg: 18 }, { p: [0, 11, 5.5], s: [5.2, 6, 7.5], c: f, under: b }, { p: [0, 17.6, 12.6], s: [3.8, 3.9, 5.4], r: [0.18, 0, 0], c: '#9b8262', under: b, mv: H }, { p: [0, 16.2, 17], s: [2.3, 2.1, 2.3], c: '#b7a285', mv: H }, { p: [0, 16.8, 19.1], s: [0.65, 0.5, 0.4], c: '#c27f78', mv: H, seg: 8 },
    ...eyes(3.35, 18.9, 14.2, 0.85, H, '#a9743a'), ...pair({ p: [2.3, 26, 8.6], s: [1.5, 6, 0.9], r: [-0.42, 0, -0.16], c: '#8f7556', mv: H }), ...pair({ p: [2.3, 25.8, 9.2], s: [0.95, 4.8, 0.6], r: [-0.42, 0, -0.16], c: '#d9b09c', mv: H }), ...pair({ p: [3.2, 31, 6.2], s: [0.9, 1.5, 0.75], r: [-0.42, 0, -0.16], c: '#1f1915', mv: H, seg: 8 }),
    ...pair({ p: [4.4, 8, -8.5], s: [3.2, 5.6, 6.4], r: [0.3, 0, 0], c: f, mv: ['leg', [4.4, 11, -8], -1] }), ...pair({ p: [4.6, 1.6, -5.6], s: [1.6, 1.4, 6.6], c: '#a98f70', mv: ['leg', [4.4, 11, -8], -1] }), ...pair({ g: 'cap', p: [2.6, 4.4, 9.5], s: [1.25, 2.2, 1.35], c: '#a98f70', mv: ['leg', [2.6, 9, 9], 1], seg: 8 }), { p: [0, 12.6, -15.8], s: [2.3, 2.6, 2.2], c: '#f4eee2' },
  ]);
}
interface DragonLook { k: number; body: string; thorax: string; tip?: string; wing: string; base: string; baseLen: number }
/** 停著的蜻蜓（頭朝 +z）：身體約 4～5 公分 */
function dragonfly(o: DragonLook): Geo {
  const W = (z: number): Move => ['wing', [0.3, 0.75, z], 1];
  return clay(([
    { p: [0, 0.35, 0], s: [0.42, 0.5, 0.7], r: [-0.2, 0, 0], c: o.thorax }, { p: [0, 0.35, 0.95], s: [0.42, 0.34, 0.3], c: o.thorax }, ...pair({ p: [0.24, 0.45, 1.02], s: [0.25, 0.28, 0.26], c: '#5b2a20' }),
    { g: 'cap', p: [0, 0.32, -1.5], s: [0.2, 0.55, 0.2], r: [Math.PI / 2, 0, 0], c: o.body, seg: 8 }, { g: 'cap', p: [0, 0.3, -2.9], s: [0.17, 0.42, 0.17], r: [Math.PI / 2, 0, 0], c: o.tip ?? o.body, seg: 8 },
    ...pair({ p: [1.75, 0.78, 0.25], s: [1.6, 0.03, 0.4], r: [0, -0.08, 0], c: o.wing, a: 0.42, mv: W(0.3), seg: 16 }), ...pair({ p: [1.6, 0.76, -0.55], s: [1.5, 0.03, 0.52], r: [0, 0.14, 0], c: o.wing, a: 0.42, mv: W(-0.4), seg: 16 }),
    ...pair({ p: [0.3 + o.baseLen, 0.785, 0.25], s: [o.baseLen, 0.032, 0.36], r: [0, -0.08, 0], c: o.base, a: 0.82, mv: W(0.3), seg: 14 }), ...pair({ p: [0.3 + o.baseLen, 0.765, -0.5], s: [o.baseLen, 0.032, 0.47], r: [0, 0.14, 0], c: o.base, a: 0.82, mv: W(-0.4), seg: 14 }),
    ...pair({ p: [2.9, 0.79, 0.42], s: [0.18, 0.035, 0.06], c: '#2a1c14', mv: W(0.3), seg: 6 }), ...pair({ g: 'cap', p: [0.3, 0.05, 0.4], s: [0.04, 0.12, 0.04], r: [0.5, 0, 0.5], c: '#1d1714', seg: 5 }),
  ] as Bit[]).map((b) => ({ ...b, p: b.p.map((v) => v * o.k) as V3, s: typeof b.s === 'number' ? b.s * o.k : (b.s.map((v) => v * o.k) as V3), mv: b.mv && ([b.mv[0], b.mv[1].map((v) => v * o.k) as V3, b.mv[2]] as Move) })));
}

/** 大小、顏色都照真實動物；鍵值對應 data/fauna.ts */
export const MODELS: Partial<Record<AnimalKey, () => Geo>> = {
  mongoose, squirrel, flyingSquirrel, magpie, eagle, muntjac, hare,
  slimRed: () => dragonfly({ k: 1, body: '#cf2a1c', thorax: '#5b3a2a', wing: '#e8eef0', base: '#d8b48a', baseLen: 0.22 }),
  variegated: () => dragonfly({ k: 0.93, body: '#b5381f', thorax: '#7a2f1f', wing: '#eef0ee', base: '#a83d1f', baseLen: 0.98 }),
  triangulare: () => dragonfly({ k: 1.15, body: '#86aed0', thorax: '#1d2026', tip: '#17181c', wing: '#e6edf2', base: '#3a2c26', baseLen: 0.24 }),
  scopsOwl: () => owl({ h: 23, back: '#857059', under: '#c0ae94', face: '#b09c80', ring: '#4d3d2f', eye: '#8a4a1c', tufts: true, collar: '#d3c3a5', leg: 0.8 }),
  grassOwl: () => owl({ h: 31, back: '#5b4129', under: '#ecdcbc', face: '#f4ecdd', ring: '#a9743c', leg: 4 }),
  barbet: () => bird({ l: 21, back: '#3f9a38', belly: '#86c65a', head: '#2f74b8', tail: '#2f8431', wing: '#338a34', beak: '#23252b', bl: 1.5, bw: 0.62, plump: 1.12, legC: '#7d8a7a', extra: (_, H) => [
    { p: [0, 5.95, 3.1], s: [1.25, 0.72, 1.35], c: '#efc331', mv: H }, { p: [0, 3.95, 3.7], s: [1.1, 0.72, 0.9], c: '#edc436', mv: H }, { p: [0, 5.2, 4.35], s: [0.6, 0.4, 0.35], c: '#d3302a', mv: H }, { p: [0, 3.2, 3.2], s: [0.75, 0.5, 0.7], c: '#d3302a', mv: H },
    ...pair({ p: [1.12, 5.85, 3.3], s: [0.4, 0.22, 1.0], c: '#1b1c22', mv: H, seg: 8 }) ] }),
  partridge: () => bird({ l: 25, back: '#75634a', belly: '#b58a58', head: '#858d95', face: '#96432a', tail: '#7d5a37', wing: '#6f5434', beak: '#4a4038', bl: 0.75, bw: 0.36, plump: 1.3, legC: '#8c8b62', legH: 2, extra: (_, H) => [
    { p: [0, 4.35, 3.35], s: [1.5, 0.95, 1.4], c: '#96432a', mv: H }, ...pair({ p: [0.95, 4.7, 3.1], s: [0.72, 0.7, 0.95], c: '#96432a', mv: H }), { p: [0, 2.9, 2.0], s: [1.95, 1.2, 1.35], c: '#8f9aa3' }, ...[[-0.8, 4.3, -0.6], [0.7, 4.4, -1.2], [0, 4.6, 0.2], [-0.5, 3.9, -2.2], [0.8, 3.7, -2.6]].map(([x, y, z]): Bit => ({ p: [x, y, z], s: [0.3, 0.16, 0.42], c: '#4b2f1c', seg: 6 })) ] }),
  babbler: () => bird({ l: 12, back: '#857648', belly: '#d9c38c', head: '#8a7a4a', face: '#d6c088', tail: '#776a42', wing: '#7a6c42', beak: '#5a4a40', bl: 0.95, extra: (_, H) => [{ p: [0, 5.9, 2.75], s: [1.38, 0.78, 1.45], c: '#b5532a', mv: H }] }),
  fulvetta: () => bird({ l: 13, back: '#957443', belly: '#e0cda6', head: '#7b8187', face: '#c3c3bd', tail: '#8a6a3c', wing: '#8d6c3d', beak: '#3f3a38', bl: 0.8, extra: (_, H) => pair({ p: [1.08, 5.3, 3.62], s: [0.38, 0.55, 0.52], c: '#ffffff', mv: H, seg: 10 }) }),
  boxTurtle,
  goldFrog: () => frog({ l: 6.8, back: '#5fa836', belly: '#f1efd2', lines: '#8f7a4c', side: '#7fc04a', wide: 1.12 }),
  moltrecht: () => frog({ l: 4.5, back: '#4db039', belly: '#f3e6a4', thigh: '#dc5528', pads: true, iris: '#e0a02a' }),
  idiootocus: () => frog({ l: 3.2, back: '#86725a', belly: '#e8dcc2', backSpots: '#453226', pads: true }),
  adenopleura: () => frog({ l: 6, back: '#8f7d60', belly: '#f0e8d4', side: '#b7a685', spots: '#241c16', lines: '#b09a76' }),
  latouchii: () => frog({ l: 5, back: '#8a5a3c', belly: '#f0dfc4', side: '#5a3c2b', lines: '#a5714c' }),
  keelback, stejnegeri, habu, ratSnake,
};

// ───────────── 棲地小道具（枯木、樹枝、葉片、草叢、浮葉） ─────────────

const WOODC = '#8d7a66', WOODD = '#6d5c4b';
/** 枯樹幹：h 公尺高、第一根橫枝在 b 公尺（給貓頭鷹、五色鳥、松鼠、飛鼠） */
export const snag = (h: number, b: number): Geo => clay([
  { g: 'cap', p: [0, h * 50, 0], s: [9, h * 25, 9], c: WOODC, seg: 12 }, { p: [0, 6, 0], s: [17, 12, 16], c: WOODD }, { g: 'cone', p: [3, h * 100 + 6, 0], s: [8, 16, 8], r: [0, 0, -0.25], c: WOODD, seg: 8 },
  { g: 'cap', p: [24, b * 100, 3], s: [3, 14, 3], r: [0, 0, -1.52], c: WOODC, seg: 8 }, { g: 'cap', p: [57, b * 100 + 5, 4], s: [2, 8, 2], r: [0.2, 0, -1.3], c: WOODD, seg: 8 },
  { g: 'cap', p: [-18, b * 70, -2], s: [3.4, 12, 3.4], r: [0.1, 0, 0.9], c: WOODC, seg: 8 }, { p: [2, b * 100 + 34, 8.6], s: [3.4, 4, 1], c: '#2a2019' },
]);
/** 低矮的橫枝：赤尾青竹絲趴在上面 */
export const lowBranch = (): Geo => clay([
  { g: 'cap', p: [0, 45, 0], s: [3.4, 24, 3.4], r: [Math.PI / 2, 0, 0.05], c: WOODC, seg: 10 }, { g: 'cap', p: [0, 24, -40], s: [4, 14, 4], c: WOODD, seg: 10 }, { g: 'cap', p: [4, 22, 38], s: [3, 13, 3], r: [0.15, 0, 0.1], c: WOODD, seg: 10 },
  ...[[-15, 56, 30], [-13, 40, -18], [-15, 50, -44], [-8, 34, 40], [-14, 62, 6]].map(([x, y, z], i): Bit => ({ p: [x, y, z], s: [7, 1, 13], r: [0.3, i * 1.7, 0.4], c: i % 2 ? '#5b9a3c' : '#6fae48' })),
]);
/** 姑婆芋的大葉子：樹蛙坐在上面（葉面高 h 公分） */
export const bigLeaf = (h: number): Geo => clay([
  { p: [0, h - 1, 2], s: [17, 0.7, 22], r: [0.06, 0, 0], c: '#4c9a3a', under: '#7dba5c', seg: 20 }, { p: [0, h - 0.4, 2], s: [0.7, 0.5, 20], r: [0.06, 0, 0], c: '#8ccf68' }, { g: 'cap', p: [0, h / 2, -14], s: [0.9, h / 4, 0.9], r: [0.3, 0, 0], c: '#6fae48', seg: 8 },
  { p: [24, h * 0.7, -10], s: [14, 0.7, 18], r: [0.25, 0.9, -0.3], c: '#438c35', under: '#7dba5c', seg: 16 }, { g: 'cap', p: [12, h * 0.36, -12], s: [0.9, h * 0.18, 0.9], r: [0.1, 0, -0.5], c: '#6fae48', seg: 8 },
  { p: [-22, h * 0.55, -14], s: [12, 0.7, 16], r: [0.2, -1, 0.35], c: '#529f40', under: '#7dba5c', seg: 16 }, { g: 'cap', p: [-11, h * 0.28, -13], s: [0.9, h * 0.15, 0.9], r: [0.1, 0, 0.5], c: '#6fae48', seg: 8 },
]);
/** 草叢：n 根、高 h 公分、散布半徑 r 公分（inner 內不長，留給動物） */
export function tuft(n: number, h: number, r: number, inner: number, seed: number): Geo {
  let s = seed; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  return clay(Array.from({ length: n }, (): Bit => {
    const a = rnd() * 6.283, d = inner + (r - inner) * Math.sqrt(rnd()), k = h * (0.6 + rnd() * 0.6);
    return { g: 'cone', p: [Math.cos(a) * d, k * 0.46, Math.sin(a) * d], s: [k * 0.045 + 0.25, k * 0.5, k * 0.045 + 0.25], r: [(rnd() - 0.5) * 0.7, rnd() * 3, (rnd() - 0.5) * 0.7], c: ['#6fae3f', '#86bd4d', '#5c9a38', '#a3b85a'][Math.floor(rnd() * 4)], seg: 4 };
  }));
}
/** 浮葉：一圈圓葉子＋一朵睡蓮 */
export function lilyPads(): Geo {
  const PADS: V3[] = [[0, 0, 15], [26, 9, 12], [-22, 16, 13], [-14, -24, 11], [16, -25, 13], [44, -12, 10], [-46, -4, 12], [8, 38, 11]];
  const out: Bit[] = [{ p: [30, 7, 26], s: [2.2, 3.4, 2.2], c: '#f6c8d8' }, { g: 'cap', p: [30, 2, 26], s: [0.4, 2, 0.4], c: '#7dae58', seg: 6 }];
  PADS.forEach(([x, z, r], i) => out.push({ p: [x, 0.5, z], s: [r, 0.45, r], c: i % 2 ? '#5fa047' : '#6fae52', seg: 18 }, { p: [x, 0.8, z], s: [r * 0.14, 0.3, r * 0.14], c: '#b9d68a', seg: 8 }));
  for (let i = 0; i < 5; i++) { const a = i * 1.257; out.push({ p: [30 + Math.cos(a) * 2.6, 6, 26 + Math.sin(a) * 2.6], s: [1.3, 3, 1.3], r: [Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6], c: '#f3a9c2' }); }
  return clay(out);
}
/** 岸邊的細蘆葦：蜻蜓停在頂端（公分） */
export const REEDS: V3[] = [[0, 52, 0], [34, 64, 16], [-30, 44, 22], [18, 38, -26], [-20, 58, -18]];
export const reeds = (): Geo => clay(REEDS.flatMap(([x, h, z], i): Bit[] => [{ g: 'cap', p: [x, h / 2 - 10, z], s: [0.35, h / 4 + 5, 0.35], c: i % 2 ? '#7fae4a' : '#96b85c', seg: 6 }, { g: 'cone', p: [x + 3, h * 0.42, z], s: [0.8, h * 0.4, 0.35], r: [0, i, -0.16], c: '#6fa043', seg: 5 }]));
