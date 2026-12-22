// 浮空島底部（2026-12-22 使用者：「整個漂浮島的底部作的正常點」；原本是一排藍色圓頭垂墜，拿掉）。
//  - 直接沿真正的島緣（islandSdf）往下長：離島緣越遠越深，所以半島、凹口底下都接得上，不用另外掛東西補
//  - rock：天然岩盤——草皮、表土、一層一層的岩石，切面分明，往下收成幾座岩峰
//  - strata：地質剖面——圓順的淺碗，一圈圈水平土層
//  - plinth：建築模型底座——外形筆直往下切成平底的木台
import { useFrame } from '@react-three/fiber';
import { useMemo } from 'react';
import * as THREE from 'three';
import { CLAY, M } from '../lib/config';
import { live } from '../state/store';
import { getGrid, groundY, islandSdf } from './grid';
import { CAP_TOTAL } from './islandGeometry';
import { BASE_STYLE } from './baseStyle';

const sstep = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const hash = (i: number, k: number, s = 0) => { const v = Math.sin(i * 127.1 + k * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
const noise = (x: number, z: number, s = 0) => {
  const i = Math.floor(x), k = Math.floor(z), u = sstep(0, 1, x - i), v = sstep(0, 1, z - k);
  return (hash(i, k, s) * (1 - u) + hash(i + 1, k, s) * u) * (1 - v) + (hash(i, k + 1, s) * (1 - u) + hash(i + 1, k + 1, s) * u) * v;
};

interface Style { cell: number; jitter: number; inset: number; flat: boolean; depth: (s: number, x: number, z: number) => number; color: (d: number, x: number, z: number, up: number) => THREE.Color }
const C = (h: string) => new THREE.Color(h);
const lerpC = (stops: Array<[number, THREE.Color]>, t: number) => {
  for (let i = 1; i < stops.length; i++) if (t <= stops[i][0]) return stops[i - 1][1].clone().lerp(stops[i][1], (t - stops[i - 1][0]) / (stops[i][0] - stops[i - 1][0]));
  return stops[stops.length - 1][1].clone();
};
const ROCK: Array<[number, THREE.Color]> = [[0, C('#9A7B5C')], [1.6, C('#94785D')], [3, C('#A39787')], [12, C('#948B80')], [24, C('#7F7A75')], [40, C('#6C6A6A')]];
const BANDS = ['#8A6547', '#A9825B', '#C4A074', '#B08A62', '#CDB08A', '#A98D72', '#BBA68E', '#94867A'].map(C);

const STYLES: Record<'rock' | 'strata', Style> = {
  rock: {
    cell: 26, jitter: 0.34, inset: 7, flat: true,
    depth: (s, x, z) => {
      if (s <= 0) return 0;
      const cliff = 3.2 * sstep(0, 26, s), body = 27 * Math.pow(Math.min(1, s / 430), 0.85);
      const crag = (noise(x / 95, z / 95, 1) - 0.42) * 11 * sstep(20, 170, s) + (noise(x / 38, z / 38, 2) - 0.5) * 3.4 * sstep(8, 60, s);
      return Math.max(1, cliff + body + crag);
    },
    color: (d, x, z, up) => lerpC(ROCK, d).multiplyScalar(0.93 + 0.12 * hash(Math.round(x), Math.round(z), 5)).multiplyScalar(0.94 + 0.1 * Math.abs(up)),
  },
  strata: {
    cell: 10, jitter: 0, inset: 7, flat: false,
    depth: (s) => (s <= 0 ? 0 : 1.6 * sstep(0, 16, s) + 19 * Math.pow(sstep(0, 470, s) * 0.55 + Math.min(1, s / 470) * 0.45, 0.8)),
    color: (d, x, z) => BANDS[Math.min(BANDS.length - 1, Math.floor(Math.max(0, d + 0.5 * noise(x / 120, z / 120, 3)) / 2.1))].clone(),
  },
};

/** 沿島緣往下長的底部：粗網格（公尺）做 marching squares，邊界縮進草皮帶底下 */
function buildUnderside(st: Style) {
  const g = getGrid(), S = st.cell;
  const nx = Math.ceil((g.nx * 6) / S) + 2, nz = Math.ceil((g.nz * 6) / S) + 2;
  const px = new Float32Array(nx * nz), pz = new Float32Array(nx * nz), sd = new Float32Array(nx * nz);
  for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) {
    const q = k * nx + i;
    px[q] = g.x0 + (i - 0.5 + (hash(i, k, 7) - 0.5) * st.jitter * 2) * S; pz[q] = g.z0 + (k - 0.5 + (hash(i, k, 8) - 0.5) * st.jitter * 2) * S;
    sd[q] = islandSdf(px[q], pz[q]) - st.inset;
  }
  // 島面的起伏越往下越不明顯：邊緣貼著島緣的高度，深處收到同一個基準
  let base = 0, bn = 0;
  for (let q = 0; q < nx * nz; q += 5) if (sd[q] > 0) { const y = groundY(g, px[q], pz[q], 'hr'); if (y !== null) { base += y; bn++; } }
  base /= bn;
  const V = (x: number, z: number, s: number): number[] => {
    const hr = groundY(g, x, z, 'hr') ?? base, d = st.depth(s, x, z), top = hr + (base - hr) * sstep(20, 160, s);
    return [x * M, Math.min(hr, top) - CAP_TOTAL + 0.25 - d, z * M, d];
  };
  const pos: number[] = [], col: number[] = [], P = new THREE.Vector3(), Q = new THREE.Vector3();
  const tri = (a: number[], b: number[], c: number[]) => {
    P.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); Q.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
    const n = P.cross(Q).normalize();
    const vs = n.y > 0 ? [a, c, b] : [a, b, c];
    const mx = (a[0] + b[0] + c[0]) / 3 / M, mz = (a[2] + b[2] + c[2]) / 3 / M, md = (a[3] + b[3] + c[3]) / 3, fc = st.flat ? st.color(md, mx, mz, n.y) : null;
    // 底下只有環境光，切面分不出明暗 → 依朝向先算好一點明暗（光從西南斜上方來）
    const flip = n.y > 0 ? -1 : 1, lit = st.flat ? 0.86 + 0.34 * flip * (-0.55 * n.x + 0.3 * n.y + 0.6 * n.z) : 1;
    for (const v of vs) { pos.push(v[0], v[1], v[2]); const cc = fc ?? st.color(v[3], v[0] / M, v[2] / M, n.y); col.push(cc.r * lit, cc.g * lit, cc.b * lit); }
  };
  for (let k = 0; k < nz - 1; k++) for (let i = 0; i < nx - 1; i++) {
    const cs = [k * nx + i, k * nx + i + 1, (k + 1) * nx + i + 1, (k + 1) * nx + i], w: number[][] = [];
    for (let e = 0; e < 4; e++) {
      const a = cs[e], b = cs[(e + 1) % 4];
      if (sd[a] > 0) w.push(V(px[a], pz[a], sd[a]));
      if (sd[a] > 0 !== sd[b] > 0) { const t = sd[a] / (sd[a] - sd[b]); w.push(V(px[a] + (px[b] - px[a]) * t, pz[a] + (pz[b] - pz[a]) * t, 0)); }
    }
    for (let n = 1; n < w.length - 1; n++) tri(w[0], w[n], w[n + 1]);
  }
  let geo: THREE.BufferGeometry = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  if (!st.flat) { // 圓順：同位置的頂點法向量平均
    const m = new Map<string, number[]>(), nr = geo.getAttribute('normal') as THREE.BufferAttribute, key = (i: number) => `${Math.round(pos[i * 3] * 200)},${Math.round(pos[i * 3 + 2] * 200)}`;
    for (let i = 0; i < nr.count; i++) { const a = m.get(key(i)) ?? [0, 0, 0]; a[0] += nr.getX(i); a[1] += nr.getY(i); a[2] += nr.getZ(i); m.set(key(i), a); }
    for (let i = 0; i < nr.count; i++) { const a = m.get(key(i))!, l = Math.hypot(a[0], a[1], a[2]) || 1; nr.setXYZ(i, a[0] / l, a[1] / l, a[2] / l); }
  }
  geo.computeBoundingSphere();
  return geo;
}

/** 建築模型底座：外形往內縮一點、筆直往下，平底 */
function buildPlinth() {
  const g = getGrid(), S = 6, IN = 5, nx = g.nx + 2, nz = g.nz + 2, sd = new Float32Array(nx * nz);
  const X = (i: number) => g.x0 + (i - 0.5) * S, Z = (k: number) => g.z0 + (k - 0.5) * S;
  let lo = Infinity;
  for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) { sd[k * nx + i] = islandSdf(X(i), Z(k)) - IN; if (sd[k * nx + i] > 0) lo = Math.min(lo, groundY(g, X(i), Z(k), 'hr') ?? Infinity); }
  const yb = lo - CAP_TOTAL - 2.6, pos: number[] = [], col: number[] = [], wood = C('#C9A77C'), dark = C('#8C6A48'), low = C('#B08E66');
  const add = (x: number, y: number, z: number, c: THREE.Color) => { pos.push(x * M, y, z * M); col.push(c.r, c.g, c.b); };
  for (let k = 0; k < nz - 1; k++) for (let i = 0; i < nx - 1; i++) {
    const cs: Array<[number, number]> = [[i, k], [i + 1, k], [i + 1, k + 1], [i, k + 1]], w: Array<[number, number, boolean]> = [];
    for (let e = 0; e < 4; e++) {
      const [ai, ak] = cs[e], [bi, bk] = cs[(e + 1) % 4], a = sd[ak * nx + ai], b = sd[bk * nx + bi];
      if (a > 0) w.push([X(ai), Z(ak), false]);
      if (a > 0 !== b > 0) { const t = a / (a - b); w.push([X(ai) + (X(bi) - X(ai)) * t, Z(ak) + (Z(bk) - Z(ak)) * t, true]); }
    }
    for (let n = 1; n < w.length - 1; n++) for (const p of [w[0], w[n], w[n + 1]]) add(p[0], yb, p[1], dark);
    for (let n = 0; n < w.length; n++) {
      const p = w[n], q = w[(n + 1) % w.length];
      if (!p[2] || !q[2]) continue;
      const y = (v: [number, number, boolean]) => (groundY(g, v[0], v[1], 'hr') ?? lo) - CAP_TOTAL + 0.3;
      add(p[0], y(p), p[1], wood); add(q[0], y(q), q[1], wood); add(q[0], yb, q[1], low);
      add(p[0], y(p), p[1], wood); add(q[0], yb, q[1], low); add(p[0], yb, p[1], low);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

export function RockBase() {
  const fill = useMemo(() => ({ value: 0.45 }), []);
  const geo = useMemo(() => (BASE_STYLE === 'plinth' ? buildPlinth() : buildUnderside(STYLES[BASE_STYLE])), []);
  const mat = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, ...CLAY, side: BASE_STYLE === 'plinth' ? THREE.DoubleSide : THREE.FrontSide });
    // 底下照不到太陽：照岩石本身的顏色補一點光（跟著天色走，夜裡會一起變暗）
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uFill = fill;
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uFill;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uFill;');
    };
    return m;
  }, [fill]);
  useFrame(() => { fill.value = 0.05 + 0.4 * THREE.MathUtils.smoothstep(Math.min(live.hour, 24 - live.hour), 4.5, 7.5); });
  return <mesh geometry={geo} material={mat} />;
}
