// 原點．暨大行旅（NCNU Campus Inn，校園實習旅館）：2026-12-08 使用者「這是原點．暨大行旅，是一層樓白色建築，重劃」。
// 照 Google 地圖的相片（2020/11）與空拍：一排一層樓的白牆長屋，深灰色低斜屋頂一路蓋出去成前廊（細白柱），
// 廊下掛一整串彩色紙燈籠、擺木棧板椅，前面一片草地和開黃花的阿勃勒；空拍是ㄈ字形（開口朝東的中庭），跟 OSM 外框一樣。
// OSM 的這棟（4 層、通用外牆）在 buildingGeometry 跳過不畫，但仍留在建築清單裡：網格照樣把地整平、不長樹。
import { useFrame } from '@react-three/fiber';
import { useMemo } from 'react';
import * as THREE from 'three';
import { campus } from '../data/types';
import { CLAY, M } from '../lib/config';
import type { P2 } from '../lib/geo';
import { drapePad } from './AreaPads';
import { Acc, block, quad, tube, type V3 } from './buildingGeometry';
import { FLOOR_H } from './buildingGeometry';
import { getGrid, groundY } from './grid';
import { skyNow } from './skyNow';

export const INN_NAME = '暨大行旅';
/** 外框西北角與兩個軸（OSM 公尺）：a＝沿北翼往東、b＝沿西翼往南 */
const O: P2 = [-479.8, 22.5];
const U: P2 = [0.98131, 0.19241];
const N: P2 = [-0.19241, 0.98131];
/** 三翼＋兩個小突出（a0, a1, b0, b1；公尺）；ridge＝屋脊方向 */
const WINGS: Array<{ a0: number; a1: number; b0: number; b1: number; ridge: 'a' | 'b'; ov: [number, number] }> = [
  // ov＝屋脊兩側的出簷（公尺）：[靠 a/b 小的那側, 大的那側]；有前廊的那側出簷 2.6
  { a0: 0, a1: 19.1, b0: 0, b1: 52.3, ridge: 'b', ov: [2.6, 2.6] }, // 西翼：西側（草地）與中庭側都有前廊
  { a0: 19.1, a1: 41.6, b0: 0, b1: 11.6, ridge: 'a', ov: [0.8, 2.6] }, // 北翼：中庭側前廊
  { a0: 19.1, a1: 46.3, b0: 43.2, b1: 52.4, ridge: 'a', ov: [2.6, 0.8] }, // 南翼：中庭側前廊
  { a0: 36.8, a1: 46.4, b0: 6.4, b1: 17.0, ridge: 'b', ov: [0.7, 0.7] },
  { a0: 38.1, a1: 46.4, b0: 36.5, b1: 43.2, ridge: 'b', ov: [0.7, 0.7] },
];
/** 前廊（沿牆的一邊）：wall＝牆在哪條線、out＝往外的方向 */
const PORCHES: Array<{ axis: 'a' | 'b'; at: number; from: number; to: number; out: 1 | -1; lanterns?: boolean }> = [
  { axis: 'a', at: 0, from: 1, to: 51.3, out: -1, lanterns: true }, // 西翼西側（相片那一面）
  { axis: 'a', at: 19.1, from: 11.6, to: 43.2, out: 1, lanterns: true }, // 西翼中庭側
  { axis: 'b', at: 11.6, from: 19.1, to: 36.8, out: 1 }, // 北翼中庭側
  { axis: 'b', at: 43.2, from: 19.1, to: 38.1, out: -1 }, // 南翼中庭側
];
const LANTERN_COLORS = ['#E2432B', '#F2C230', '#F08A2C', '#8E5BB5', '#F7F2E8', '#3FA7A0', '#E86C9A', '#4A7FD0'];

type Ball = { p: V3; s: [number, number, number]; c: string };

function build() {
  const g = getGrid();
  const A = { wall: new Acc(), roof: new Acc(), gable: new Acc(), trim: new Acc(), deck: new Acc(), glass: new Acc(), wood: new Acc(), base: new Acc(), lawn: new Acc(), trunk: new Acc(), cord: new Acc() };
  for (const a of Object.values(A)) a.b = -1;
  const W = (a: number, b: number): P2 => [O[0] + U[0] * a + N[0] * b, O[1] + U[1] * a + N[1] * b];
  const S = (a: number, b: number): P2 => { const w = W(a, b); return [w[0] * M, w[1] * M]; };
  const b = campus.buildings.find((x) => x.name === INN_NAME);
  // 地基高度：整個基地（grid.ts 把旅館的建築格擴大成基地範圍並整平）的地面
  const ys = (b?.poly ?? [O]).map(([x, z]) => groundY(g, x, z) ?? 0);
  const base = ys.reduce((s, y) => s + y, 0) / ys.length + 0.04;
  const footY = Math.min(...ys) - 0.3;
  const wallH = 1.12 * FLOOR_H, rise = 0.5 * FLOOR_H;
  const yw = base + wallH;
  const P = (a: number, bb: number, y: number): V3 => { const s = S(a, bb); return [s[0], y, s[1]]; };
  // block() 要逆時針（正面積）的多邊形
  const ccw = (q: P2[]): P2[] => {
    let s2 = 0;
    for (let i = 0; i < q.length; i++) { const j = (i + 1) % q.length; s2 += q[i][0] * q[j][1] - q[j][0] * q[i][1]; }
    return s2 < 0 ? [...q].reverse() : q;
  };
  const rect = (a0: number, a1: number, b0: number, b1: number): P2[] => ccw([S(a0, b0), S(a1, b0), S(a1, b1), S(a0, b1)]);
  const nU: V3 = [U[0], 0, U[1]], nN: V3 = [N[0], 0, N[1]];
  const neg = (v: V3): V3 => [-v[0], -v[1], -v[2]];

  // 一圈低台基（淺灰）＋白牆
  for (const w of WINGS) {
    block(A.base, rect(w.a0 - 0.3, w.a1 + 0.3, w.b0 - 0.3, w.b1 + 0.3), footY, base, 0.02);
    block(A.wall, rect(w.a0, w.a1, w.b0, w.b1), base, yw, 0.02);
  }
  // 兩坡屋頂（深灰），兩端山牆白色三角
  for (const w of WINGS) {
    const along = w.ridge;
    const [l0, l1] = along === 'a' ? [w.a0 - 0.6, w.a1 + 0.6] : [w.b0 - 0.6, w.b1 + 0.6];
    const [c0, c1] = along === 'a' ? [w.b0, w.b1] : [w.a0, w.a1];
    const mid = (c0 + c1) / 2;
    const e0 = c0 - w.ov[0], e1 = c1 + w.ov[1];
    // 出簷越長屋簷越低（同一個坡度往外延伸）
    const slope = rise / ((c1 - c0) / 2);
    const y0 = yw - slope * w.ov[0], y1 = yw - slope * w.ov[1];
    const Q = (l: number, c: number, y: number) => (along === 'a' ? P(l, c, y) : P(c, l, y));
    const up: V3 = [0, 1, 0];
    quad(A.roof, [Q(l0, e0, y0), Q(l1, e0, y0), Q(l1, mid, yw + rise), Q(l0, mid, yw + rise)], up);
    quad(A.roof, [Q(l1, e1, y1), Q(l0, e1, y1), Q(l0, mid, yw + rise), Q(l1, mid, yw + rise)], up);
    // 屋頂的厚度（簷口一條）
    tube(A.roof, Q(l0, e0, y0 - 0.02), Q(l1, e0, y0 - 0.02), 0.035, 0.035, 4);
    tube(A.roof, Q(l0, e1, y1 - 0.02), Q(l1, e1, y1 - 0.02), 0.035, 0.035, 4);
    tube(A.trim, Q(l0, mid, yw + rise + 0.02), Q(l1, mid, yw + rise + 0.02), 0.03, 0.03, 4);
    for (const l of [l0 + 0.6, l1 - 0.6]) {
      const end0 = l === l0 + 0.6;
      const n = along === 'a' ? (end0 ? neg(nU) : nU) : (end0 ? neg(nN) : nN);
      quad(A.gable, [Q(l, c0, yw), Q(l, c1, yw), Q(l, mid, yw + rise - 0.03), Q(l, mid, yw + rise - 0.03)], n);
    }
  }

  // 前廊：木地板、細白柱、門窗、木棧板椅、燈籠
  const balls: Ball[] = [];
  for (const p of PORCHES) {
    const depth = 2.3;
    const L = (s: number, t: number, y: number): V3 => (p.axis === 'a' ? P(p.at + p.out * t, s, y) : P(s, p.at + p.out * t, y));
    const R = (s0: number, s1: number, t0: number, t1: number): P2[] => {
      const q = [L(s0, t0, 0), L(s1, t0, 0), L(s1, t1, 0), L(s0, t1, 0)];
      return ccw(q.map((v) => [v[0], v[2]] as P2));
    };
    const outN: V3 = p.axis === 'a' ? (p.out > 0 ? nU : neg(nU)) : (p.out > 0 ? nN : neg(nN));
    // 前廊底下是淺灰石台（坡地那側露出來），上面一層薄木地板
    block(A.base, R(p.from, p.to, 0, depth + 0.1), footY, base - 0.02, 0.01);
    block(A.deck, R(p.from, p.to, 0, depth), base - 0.03, base + 0.02, 0.005);
    const slopeY = yw - (rise / 9.5) * depth; // 簷下大約的高度
    const n = Math.max(2, Math.round((p.to - p.from) / 3.6));
    for (let i = 0; i <= n; i++) {
      const s = p.from + ((p.to - p.from) * i) / n;
      tube(A.trim, L(s, depth - 0.15, base), L(s, depth - 0.15, slopeY), 0.028, 0.028, 6);
      // 柱子之間：落地玻璃門（深色）＋白框
      if (i < n) {
        const s0 = s + 0.45, s1 = s + (p.to - p.from) / n - 0.45;
        const off = 0.012;
        quad(A.glass, [L(s0, off, base + 0.08), L(s1, off, base + 0.08), L(s1, off, base + 0.78 * FLOOR_H), L(s0, off, base + 0.78 * FLOOR_H)], outN);
        tube(A.trim, L(s0, off * 2, base + 0.79 * FLOOR_H), L(s1, off * 2, base + 0.79 * FLOOR_H), 0.012, 0.012, 4);
      }
      // 木棧板椅（隔一格一張）
      if (i < n && i % 2 === 0) {
        const s0 = s + 0.7, s1 = s + 2.0;
        block(A.wood, R(s0, s1, depth + 0.5, depth + 1.3), base - 0.1, base + 0.06, 0.008);
      }
    }
    if (p.lanterns) {
      tube(A.cord, L(p.from, depth - 0.15, slopeY - 0.04), L(p.to, depth - 0.15, slopeY - 0.04), 0.006, 0.006, 3);
      let k = 0;
      for (let s = p.from + 0.6; s < p.to; s += 1.7, k++) {
        const v = L(s, depth - 0.15, slopeY - 0.16);
        balls.push({ p: v, s: [0.048, 0.056, 0.048], c: LANTERN_COLORS[k % LANTERN_COLORS.length] });
      }
    }
  }

  // 西側草地＋阿勃勒（黃花一串串垂下來）
  drapePad(A.lawn, [S(-14.5, -0.5), S(-2.8, -0.5), S(-2.8, 52.9), S(-14.5, 52.9)], 0.03, base);
  // 中庭草地
  drapePad(A.lawn, [S(21.5, 14), S(46.5, 14), S(46.5, 34.4), S(21.5, 34.4)], 0.03, base);
  for (const [ta, tb] of [[-11, 6], [-12.5, 22], [-10, 38], [-12, 49]] as Array<[number, number]>) {
    const w = W(ta, tb), y = groundY(g, w[0], w[1]) ?? base;
    const x = w[0] * M, z = w[1] * M;
    tube(A.trunk, [x, y, z], [x, y + 0.5, z], 0.035, 0.025, 6);
    balls.push({ p: [x, y + 0.62, z], s: [0.24, 0.2, 0.24], c: '#5E9E45' });
    for (let i = 0; i < 6; i++) {
      const t = (i / 6) * Math.PI * 2;
      balls.push({ p: [x + Math.cos(t) * 0.16, y + 0.5 + (i % 2) * 0.06, z + Math.sin(t) * 0.16], s: [0.08, 0.13, 0.08], c: '#F3C631' });
    }
  }

  const colors: Record<keyof typeof A, string> = {
    wall: '#F6F3EC', roof: '#6F6B67', gable: '#F1EDE5', trim: '#FFFFFF', deck: '#B79A78', glass: '#46576A', wood: '#C9A06A',
    base: '#C9C5BD', lawn: '#7DBB5A', trunk: '#7A5A3C', cord: '#3A3A3A',
  };
  const geos = (Object.keys(A) as Array<keyof typeof A>).map((k) => ({ k, geo: A[k].geometry(), color: colors[k] }));
  return { geos, balls };
}

export function CampusInn() {
  const built = useMemo(build, []);
  const mats = useMemo(
    () => built.geos.map((g) => new THREE.MeshStandardMaterial({ color: g.color, ...CLAY, side: g.k === 'roof' || g.k === 'gable' || g.k === 'glass' ? THREE.DoubleSide : THREE.FrontSide })),
    [built],
  );
  const ballMat = useMemo(() => new THREE.MeshStandardMaterial({ ...CLAY, emissive: new THREE.Color('#FFB46A'), emissiveIntensity: 0 }), []);
  const balls = useMemo(() => {
    const geo = new THREE.SphereGeometry(1, 12, 10);
    const mesh = new THREE.InstancedMesh(geo, ballMat, built.balls.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
    built.balls.forEach((b, i) => {
      m.compose(new THREE.Vector3(...b.p), q, new THREE.Vector3(...b.s));
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, c.set(b.c));
    });
    mesh.castShadow = true;
    return mesh;
  }, [built, ballMat]);
  // 晚上燈籠微微亮（阿勃勒的花也會跟著帶一點暖色，看不太出來）
  useFrame(() => { ballMat.emissiveIntensity = 0.35 * skyNow.night; });
  return (
    <group>
      {built.geos.map((g, i) => (
        <mesh key={g.k} geometry={g.geo} material={mats[i]} castShadow receiveShadow />
      ))}
      <primitive object={balls} />
    </group>
  );
}
