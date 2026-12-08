// 中區戶外探索教育中心（2026-12-08 使用者；2022 年體育署補助興建、低中高空探索設施共 42 項，報導提到索道）。
// 位置照 Google 地圖標記（23.9478347, 120.9278065）＋衛星：大學路東側、體育館停車場南邊、田徑場西邊。
//  - 北邊一大片黃土地上是高空繩索場：一格一格的高木柱、柱頂平台、柱間鋼索與網
//  - 中間兩棟相連的太陽能板屋頂建築、西邊一棟 L 形白色小屋、北邊一間白色小屋
//  - 東南角（田徑場西南角旁）是低空挑戰區：矮木樁、橫木、輪胎
//  - 一條索道：北邊木塔往東南拉到地錨
// 資料（OSM 公尺）在 spotsHidden.ts 的 OUTDOOR。

import { useMemo } from 'react';
import * as THREE from 'three';
import { CLAY, M } from '../lib/config';
import { type P2 } from '../lib/geo';
import { drapePad } from './AreaPads';
import { Acc, block, quad, rectAt, tube, type V3 } from './buildingGeometry';
import { getGrid, groundY } from './grid';
import { DIRT_PATH, OUTDOOR, STAND, trackAt } from './spotsHidden';

const K = M * 1.6;

function build() {
  const g = getGrid();
  const gy = (x: number, z: number) => groundY(g, x, z) ?? 0;
  const keys = ['dirt', 'grassPad', 'wood', 'woodDark', 'steel', 'cable', 'net', 'white', 'roofGrey', 'solar', 'glass', 'tyre', 'orange', 'seat', 'path'] as const;
  const A = Object.fromEntries(keys.map((k) => [k, new Acc()])) as Record<(typeof keys)[number], Acc>;
  for (const a of Object.values(A)) a.b = -1;
  const toScene = (poly: P2[]): P2[] => poly.map(([x, z]) => [x * M, z * M]);
  const U: P2 = [1, 0], N: P2 = [0, 1];
  const rect = (x0: number, z0: number, x1: number, z1: number): P2[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  const yS = gy(OUTDOOR.site[0][0] * 0.5 + OUTDOOR.site[2][0] * 0.5, OUTDOOR.site[0][1] * 0.5 + OUTDOOR.site[2][1] * 0.5);
  const top = (x: number, z: number, h: number): V3 => [x * M, gy(x, z) + h * K, z * M];

  // 黃土地（整個基地）、低空挑戰區的草地
  drapePad(A.dirt, toScene(OUTDOOR.site), 0.04, yS);
  drapePad(A.dirt, toScene(OUTDOOR.low), 0.045, yS);

  // ---------- 高空繩索場 ----------
  {
    const { xs, zs, h } = OUTDOOR.ropes;
    for (const x of xs) for (const z of zs) {
      tube(A.wood, top(x, z, -0.3), top(x, z, h + 0.6), 0.16 * K, 0.13 * K, 8);
      // 柱頂平台（有的柱子才有）
      {
        const yb = gy(x, z) + h * K;
        block(A.woodDark, toScene(rectAt(x, z, U, N, 1.2, 1.2)), yb - 0.04, yb, 0.01);
        // 平台護欄
        for (const [dx, dz] of [[1.2, 1.2], [-1.2, 1.2], [-1.2, -1.2], [1.2, -1.2]]) tube(A.steel, top(x + dx, z + dz, h), top(x + dx, z + dz, h + 0.9), 0.03 * K, 0.03 * K, 5);
      }
    }
    // 柱與柱之間：上面一條走的鋼索＋扶手鋼索；有幾段掛成網、幾段是吊木
    let k = 0;
    const link = (x0: number, z0: number, x1: number, z1: number) => {
      k++;
      tube(A.cable, top(x0, z0, h), top(x1, z1, h), 0.025 * K, 0.025 * K, 5);
      tube(A.cable, top(x0, z0, h + 1.5), top(x1, z1, h + 1.5), 0.02 * K, 0.02 * K, 5);
      if (k % 4 === 0) {
        // 網：一片半透明的四邊形（繩網，淺麻色，只掛少數幾段）
        const a = top(x0, z0, h - 0.1), b = top(x1, z1, h - 0.1), c = top(x1, z1, h + 1.4), d = top(x0, z0, h + 1.4);
        const nx = -(b[2] - a[2]), nz = b[0] - a[0], l = Math.hypot(nx, nz) || 1;
        quad(A.net, [a, b, c, d], [nx / l, 0, nz / l]);
        quad(A.net, [a, d, c, b], [-nx / l, 0, -nz / l]);
      } else if (k % 2 === 1) {
        // 吊木：一段段垂下來的木板
        for (let t = 0.15; t < 0.9; t += 0.15) {
          const px = x0 + (x1 - x0) * t, pz = z0 + (z1 - z0) * t;
          block(A.woodDark, toScene(rectAt(px, pz, [(x1 - x0) / Math.hypot(x1 - x0, z1 - z0), (z1 - z0) / Math.hypot(x1 - x0, z1 - z0)], [-(z1 - z0) / Math.hypot(x1 - x0, z1 - z0), (x1 - x0) / Math.hypot(x1 - x0, z1 - z0)], 0.35, 0.5)), gy(px, pz) + (h - 0.15) * K, gy(px, pz) + h * K, 0.005);
        }
      }
    };
    for (const z of zs) for (let i = 1; i < xs.length; i++) link(xs[i - 1], z, xs[i], z);
    for (const x of xs) for (let i = 1; i < zs.length; i++) link(x, zs[i - 1], x, zs[i]);
    // 攀爬網：北側中間一格從地面斜拉到平台（只有一格，不整面）
    const xa = xs[1], xb = xs[2], z0 = zs[0];
    quad(A.net, [top(xa, z0 - 3, 0), top(xb, z0 - 3, 0), top(xb, z0, h), top(xa, z0, h)], [0, 0.5, -1]);
    quad(A.net, [top(xa, z0 - 3, 0), top(xa, z0, h), top(xb, z0, h), top(xb, z0 - 3, 0)], [0, -0.5, 1]);
  }

  // ---------- 索道：北邊木塔 → 東南地錨 ----------
  {
    const [tx, tz] = OUTDOOR.zipFrom, [ax, az] = OUTDOOR.zipTo;
    const th = OUTDOOR.zipH;
    for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) tube(A.wood, top(tx + dx * 1.3, tz + dz * 1.3, -0.3), top(tx + dx * 0.9, tz + dz * 0.9, th), 0.13 * K, 0.11 * K, 6);
    const yb = gy(tx, tz) + th * K;
    block(A.woodDark, toScene(rectAt(tx, tz, U, N, 1.6, 1.6)), yb - 0.05, yb, 0.01);
    block(A.orange, toScene(rectAt(tx, tz, U, N, 1.7, 1.7)), yb + 1.6 * K, yb + 1.75 * K, 0.01);
    for (const [dx, dz] of [[-1.5, -1.5], [1.5, -1.5], [1.5, 1.5], [-1.5, 1.5]]) tube(A.wood, top(tx + dx, tz + dz, th), top(tx + dx, tz + dz, th + 1.6), 0.06 * K, 0.06 * K, 5);
    // 爬梯
    for (let y = 0.5; y < th; y += 0.7) tube(A.woodDark, top(tx - 1.2, tz + 1.4, y), top(tx + 1.2, tz + 1.4, y), 0.04 * K, 0.04 * K, 5);
    // 鋼索：微微下垂
    const S = 12;
    let prev: V3 = top(tx, tz, th + 1.2);
    for (let i = 1; i <= S; i++) {
      const t = i / S;
      const x = tx + (ax - tx) * t, z = tz + (az - tz) * t;
      const h = (th + 1.2) * (1 - t) + 1.4 * t - Math.sin(Math.PI * t) * 1.0;
      const p: V3 = [x * M, gy(tx, tz) * (1 - t) + gy(ax, az) * t + h * K, z * M];
      tube(A.cable, prev, p, 0.025 * K, 0.025 * K, 5);
      prev = p;
    }
    tube(A.steel, top(ax, az, -0.2), top(ax, az, 1.6), 0.09 * K, 0.09 * K, 6);
    tube(A.orange, top(ax, az, 0.2), top(ax, az, 0.6), 0.25 * K, 0.25 * K, 10); // 煞車緩衝
  }

  // ---------- 建築 ----------
  for (const b of OUTDOOR.buildings) {
    const [x0, z0, x1, z1] = b.r;
    const poly = rect(x0, z0, x1, z1);
    const yb = Math.min(...poly.map((p) => gy(p[0], p[1])));
    const yw = yb + b.h * K;
    block(A.white, toScene(poly), yb - 0.4, yw, 0.01);
    // 窗、門（南北兩面一排）
    for (const zz of [z0 - 0.05, z1 + 0.05]) {
      for (let x = x0 + 2; x < x1 - 1.5; x += 3.2) block(A.glass, toScene(rectAt(x, zz, U, N, 0.8, 0.06)), yb + 1.0 * K, yb + Math.min(b.h - 0.6, 2.4) * K, 0.003);
    }
    if (b.solar) {
      // 單斜的太陽能板屋頂：往南傾斜，板子一格一格
      const rise = 0.6 * K;
      const pN: V3[] = [[x0 * M - 0.05, yw + rise, z0 * M - 0.05], [x1 * M + 0.05, yw + rise, z0 * M - 0.05]];
      const pS: V3[] = [[x1 * M + 0.05, yw, z1 * M + 0.05], [x0 * M - 0.05, yw, z1 * M + 0.05]];
      quad(A.roofGrey, [pN[0], pN[1], pS[0], pS[1]], [0, 1, 0.2]);
      quad(A.white, [[x0 * M, yw, z0 * M], [x1 * M, yw, z0 * M], [x1 * M, yw + rise, z0 * M], [x0 * M, yw + rise, z0 * M]], [0, 0, -1]);
      for (const xx of [x0, x1]) quad(A.white, [[xx * M, yw, z0 * M], [xx * M, yw, z1 * M], [xx * M, yw + rise, z0 * M], [xx * M, yw + rise, z0 * M]], [xx === x0 ? -1 : 1, 0, 0]);
      const cols = Math.max(2, Math.round((x1 - x0) / 2.6)), rows = Math.max(2, Math.round((z1 - z0) / 2.2));
      for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
        const u0 = (i + 0.06) / cols, u1 = (i + 0.94) / cols, v0 = (j + 0.08) / rows, v1 = (j + 0.92) / rows;
        const P = (u: number, v: number): V3 => [(x0 + (x1 - x0) * u) * M, yw + rise * (1 - v) + 0.02, (z0 + (z1 - z0) * v) * M];
        quad(A.solar, [P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)], [0, 1, 0.2]);
      }
    } else {
      block(A.roofGrey, toScene(rect(x0 - 0.4, z0 - 0.4, x1 + 0.4, z1 + 0.4)), yw, yw + 0.12 * K, 0.01);
    }
  }

  // ---------- 低空挑戰區：矮木樁、橫木、輪胎 ----------
  const tyres: Array<{ pos: V3; flat: boolean }> = [];
  {
    const [lx0, lz0, lx1, lz1] = OUTDOOR.lowBox;
    let n = 0;
    for (let x = lx0 + 2; x < lx1 - 1; x += 5) for (let z = lz0 + 2; z < lz1 - 1; z += 5) {
      n++;
      const kind = n % 4;
      if (kind === 0) {
        // 平衡木：兩根短樁＋一根橫木
        tube(A.wood, top(x, z, -0.2), top(x, z, 0.8), 0.12 * K, 0.12 * K, 6);
        tube(A.wood, top(x + 3, z, -0.2), top(x + 3, z, 0.8), 0.12 * K, 0.12 * K, 6);
        tube(A.woodDark, top(x, z, 0.8), top(x + 3, z, 0.8), 0.1 * K, 0.1 * K, 6);
      } else if (kind === 1) {
        // 一排高低木樁
        for (let i = 0; i < 4; i++) tube(A.wood, top(x + i * 0.9, z, -0.2), top(x + i * 0.9, z, 0.4 + (i % 2) * 0.4), 0.18 * K, 0.18 * K, 8);
      } else if (kind === 2) {
        // 擺盪輪胎：門形架掛一個輪胎
        tube(A.wood, top(x, z, -0.2), top(x, z, 2.4), 0.1 * K, 0.1 * K, 6);
        tube(A.wood, top(x + 2.6, z, -0.2), top(x + 2.6, z, 2.4), 0.1 * K, 0.1 * K, 6);
        tube(A.woodDark, top(x, z, 2.4), top(x + 2.6, z, 2.4), 0.09 * K, 0.09 * K, 6);
        tube(A.cable, top(x + 1.3, z, 2.4), top(x + 1.3, z, 0.9), 0.02 * K, 0.02 * K, 4);
        tyres.push({ pos: top(x + 1.3, z, 0.7), flat: true });
      } else {
        // 地上一串輪胎
        for (let i = 0; i < 3; i++) tyres.push({ pos: top(x + i * 1.1, z + (i % 2) * 0.8, 0.12), flat: true });
      }
    }
  }

  // ---------- 田徑場西側看台棚 ----------
  // 2026-12-08 使用者：「不要那麼長，四周都是柱子，上方才是太陽能板」
  // 地上四排矮階座位；四周一圈鋼柱（前、後、兩端都有，沒有牆，整個通透）撐著鋼樑，屋頂就是一整片太陽能板。
  {
    const { al0, al1, ac0, ac1 } = STAND;
    const W = (al: number, ac: number): P2 => { const q = trackAt(al, ac); return [q[0] * M, q[1] * M]; };
    const V = (al: number, ac: number, y: number): V3 => { const q = trackAt(al, ac); return [q[0] * M, y, q[1] * M]; };
    const box = (b0: number, b1: number, c0: number, c1: number): P2[] => [W(b0, c0), W(b1, c0), W(b1, c1), W(b0, c1)];
    const gyT = (al: number, ac: number) => { const q = trackAt(al, ac); return gy(q[0], q[1]); };
    let yF = Infinity, yB = -Infinity;
    for (let al = al0; al <= al1; al += 4) { yF = Math.min(yF, gyT(al, ac1)); yB = Math.max(yB, gyT(al, ac0)); }
    yF += 0.02;
    // 座位：前面一條走道＋四排矮階（每階前緣一條藍色座椅），兩端各留 1.5 公尺給柱子
    const s0 = al0 + 1.5, s1 = al1 - 1.5, TIERS = 4, depth = (ac1 - 1.2 - (ac0 + 1.2)) / TIERS;
    const rise = Math.max(0.04, Math.min(0.08, (yB + 0.03 - yF) / TIERS));
    const foot = yF - 0.5;
    block(A.white, box(s0, s1, ac1 - 1.2, ac1), foot, yF, 0.01);
    for (let i = 0; i < TIERS; i++) {
      const cA = ac1 - 1.2 - depth * (i + 1), cB = ac1 - 1.2 - depth * i, yt = Math.max(yF + rise * (i + 1), gyT((s0 + s1) / 2, cA) + 0.03);
      block(A.white, box(s0, s1, cA, cB), foot, yt, 0.006);
      block(A.seat, box(s0 + 0.5, s1 - 0.5, cB - 0.55, cB - 0.1), yt, yt + 0.025, 0.004);
    }
    // 屋頂：前低後高的單斜面，前、後緣都比座位高出一個人以上
    const yTop = Math.max(yF + rise * TIERS, yB);
    const yRF = yTop + 3.0 * K, yRB = yTop + 3.4 * K;
    const yAt = (ac: number) => yRF + (yRB - yRF) * ((ac1 - ac) / (ac1 - ac0));
    const nrm: V3 = [0, 1, 0];
    // 四周的柱子：前、後兩排每 6 公尺一根，兩端中間再各一根
    const NA = Math.max(2, Math.round((al1 - al0) / 6)), col = 0.07 * K;
    const post = (al: number, ac: number) => tube(A.steel, V(al, ac, gyT(al, ac) - 0.02), V(al, ac, yAt(ac) - 0.02), col, col, 6);
    for (let i = 0; i <= NA; i++) { const al = al0 + ((al1 - al0) * i) / NA; post(al, ac1); post(al, ac0); }
    for (const al of [al0, al1]) post(al, (ac0 + ac1) / 2);
    // 鋼樑：四周一圈＋每根柱子上一條橫樑
    const beam = (a: V3, b: V3) => tube(A.steel, a, b, col * 0.75, col * 0.75, 6);
    const yb = (ac: number) => yAt(ac) - 0.03;
    beam(V(al0, ac1, yb(ac1)), V(al1, ac1, yb(ac1)));
    beam(V(al0, ac0, yb(ac0)), V(al1, ac0, yb(ac0)));
    for (let i = 0; i <= NA; i++) { const al = al0 + ((al1 - al0) * i) / NA; beam(V(al, ac1, yb(ac1)), V(al, ac0, yb(ac0))); }
    // 太陽能板：整個屋頂鋪滿（板與板之間留細縫，看得出一片一片），底下一層薄薄的鋁框
    const e = 0.4;
    quad(A.steel, [V(al0 - e, ac0 - e, yAt(ac0 - e) - 0.012), V(al1 + e, ac0 - e, yAt(ac0 - e) - 0.012), V(al1 + e, ac1 + e, yAt(ac1 + e) - 0.012), V(al0 - e, ac1 + e, yAt(ac1 + e) - 0.012)], [0, -1, 0]);
    quad(A.steel, [V(al0 - e, ac0 - e, yAt(ac0 - e) - 0.006), V(al0 - e, ac1 + e, yAt(ac1 + e) - 0.006), V(al1 + e, ac1 + e, yAt(ac1 + e) - 0.006), V(al1 + e, ac0 - e, yAt(ac0 - e) - 0.006)], nrm);
    const PA = Math.round((al1 - al0 + 2 * e) / 2), PC = 4, gap = 0.12;
    const la = (al1 - al0 + 2 * e) / PA, lc = (ac1 - ac0 + 2 * e) / PC;
    for (let i = 0; i < PA; i++) for (let j = 0; j < PC; j++) {
      const a0 = al0 - e + la * i + gap, a1 = al0 - e + la * (i + 1) - gap, c0 = ac0 - e + lc * j + gap, c1 = ac0 - e + lc * (j + 1) - gap;
      quad(A.solar, [V(a0, c0, yAt(c0) + 0.004), V(a0, c1, yAt(c1) + 0.004), V(a1, c1, yAt(c1) + 0.004), V(a1, c0, yAt(c0) + 0.004)], nrm);
    }
  }

  // ---------- 唯一下到田徑場的土路（沿馬路那側，順著地形）----------
  for (let i = 1; i < DIRT_PATH.length; i++) {
    const [ax, az] = DIRT_PATH[i - 1], [bx, bz] = DIRT_PATH[i];
    const L = Math.hypot(bx - ax, bz - az), nx = (-(bz - az) / L) * 1.2, nz = ((bx - ax) / L) * 1.2, NS = Math.max(2, Math.ceil(L / 2));
    for (let k = 0; k < NS; k++) {
      const t0 = k / NS, t1 = (k + 1) / NS;
      const p = (t: number, sgn: number): V3 => { const x = ax + (bx - ax) * t + nx * sgn, z = az + (bz - az) * t + nz * sgn; return [x * M, gy(x, z) + 0.03, z * M]; };
      quad(A.path, [p(t0, -1), p(t1, -1), p(t1, 1), p(t0, 1)], [0, 1, 0]);
    }
  }

  const colors: Record<(typeof keys)[number], string> = {
    dirt: '#D9B98A', grassPad: '#8DBF63', wood: '#A7764A', woodDark: '#7E5634', steel: '#9AA2A8', cable: '#4A4F55', net: '#CDB98C',
    white: '#F1EFEA', roofGrey: '#A9AEB2', solar: '#2E4A78', glass: '#5C7C99', tyre: '#2B2B2E', orange: '#E8833A', seat: '#3E6FA8', path: '#B8925E',
  };
  return { parts: keys.map((k) => ({ geo: A[k].geometry(), color: colors[k], k })), tyres };
}

export function OutdoorCenter() {
  const built = useMemo(build, []);
  const mats = useMemo(() => built.parts.map((p) => p.k === 'net'
    ? new THREE.MeshStandardMaterial({ color: p.color, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide })
    : new THREE.MeshStandardMaterial({ color: p.color, ...CLAY, ...(p.k === 'solar' ? { metalness: 0.25, roughness: 0.4 } : {}) })), [built]);
  const tyreGeo = useMemo(() => new THREE.TorusGeometry(0.42 * K, 0.17 * K, 8, 16), []);
  const tyreMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#2B2B2E', ...CLAY }), []);
  return (
    <group>
      {built.parts.map((p, i) => <mesh key={i} geometry={p.geo} material={mats[i]} frustumCulled={false} receiveShadow castShadow={p.k !== 'dirt' && p.k !== 'grassPad' && p.k !== 'net' && p.k !== 'path'} />)}
      {built.tyres.map((t, i) => <mesh key={i} geometry={tyreGeo} material={tyreMat} position={t.pos} rotation={[t.flat ? Math.PI / 2 : 0, 0, 0]} castShadow />)}
    </group>
  );
}
