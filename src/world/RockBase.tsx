// 浮空島底座（照參考圖）：一整塊藍色圓潤的「垂墜岩」，不是一顆顆分開的石頭。
//  - 從島的外形往下長：上緣貼著草皮帶下方，一路收成倒圓錐
//  - 外圈是一根根直立的圓柱狀凸起（長短不一、底部圓頭），中間是收尖的核心
//  - 一個平滑的網格（角度 × 深度）、平滑法向量、頂點顏色上淺下深＝一個 draw call
//  - 機車道坡道半島底下掛幾顆小的圓垂墜（參考圖左下那塊小平台的樣子）

import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { campus } from '../data/types';
import { CLAY, M } from '../lib/config';
import { mulberry32 } from '../lib/rng';
import { getGrid, groundY, islandSdf, OUTLINE } from './grid';
import { CAP_TOTAL } from './islandGeometry';

/** 參考圖的藍：上緣亮、往下漸深 */
const BLUE_TOP = new THREE.Color('#6AA8EA');
const BLUE_MID = new THREE.Color('#5290DA');
const BLUE_LOW = new THREE.Color('#3C70BE');

const ANG = 640; // 繞一圈幾個點
const RINGS = 150; // 由上到下幾圈

const smax = (a: number, b: number, k: number) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.max(a, b) + h * h * k * 0.25;
};
const sstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * 島的外形 → 從中心往外的半徑（公尺）：沿每條射線走島的距離場（islandSdf，含往外長的森林與台21線那一大塊），
 * 取最後一個還在島上的點；中間短暫出島（凹口、半島之間的缺口）不超過 GAP 公尺就當成同一塊，底座才不會在半島底下缺一角。
 */
let POLAR: { cx: number; cz: number; r: Float32Array } | null = null;
function polarOutline() {
  if (POLAR) return POLAR;
  let a = 0, cx = 0, cz = 0;
  for (let i = 0; i < OUTLINE.length; i++) {
    const [x1, z1] = OUTLINE[i], [x2, z2] = OUTLINE[(i + 1) % OUTLINE.length];
    const f = x1 * z2 - x2 * z1;
    a += f; cx += (x1 + x2) * f; cz += (z1 + z2) * f;
  }
  cx /= 3 * a; cz /= 3 * a;
  const STEP = 6, GAP = 48, MAX = 1600;
  const r = new Float32Array(ANG);
  for (let k = 0; k < ANG; k++) {
    const th = (k / ANG) * Math.PI * 2;
    const dx = Math.cos(th), dz = Math.sin(th);
    let last = 0;
    for (let t = 0; t < MAX; t += STEP) {
      if (islandSdf(cx + dx * t, cz + dz * t) > 0) last = t;
      else if (t - last > GAP) break;
    }
    // 最後一段二分找邊
    let lo = last, hi = last + STEP;
    for (let it = 0; it < 6; it++) { const m = (lo + hi) / 2; if (islandSdf(cx + dx * m, cz + dz * m) > 0) lo = m; else hi = m; }
    r[k] = lo;
  }
  POLAR = { cx, cz, r };
  return POLAR;
}
/** (x, z) 在不在底座正上方（往內留 margin 公尺） */
function underSkirt(x: number, z: number, margin: number) {
  const { cx, cz, r } = polarOutline();
  let th = Math.atan2(z - cz, x - cx);
  if (th < 0) th += Math.PI * 2;
  const k = Math.round((th / (Math.PI * 2)) * ANG) % ANG;
  return Math.hypot(x - cx, z - cz) < r[k] - margin;
}

function blurRing(src: Float32Array, win: number, passes: number) {
  let a = src;
  for (let p = 0; p < passes; p++) {
    const b = new Float32Array(a.length);
    for (let i = 0; i < a.length; i++) {
      let s = 0;
      for (let d = -win; d <= win; d++) s += a[(i + d + a.length) % a.length];
      b[i] = s / (2 * win + 1);
    }
    a = b;
  }
  return a;
}

function buildSkirt(): THREE.BufferGeometry {
  const g = getGrid();
  const rnd = mulberry32(90417);
  const { cx, cz, r } = polarOutline();

  // 每個角度：半徑（場景單位，往內縮一點藏在草皮帶下）、上緣高度
  const R = new Float32Array(ANG), yTop = new Float32Array(ANG);
  for (let k = 0; k < ANG; k++) {
    const th = (k / ANG) * Math.PI * 2;
    R[k] = r[k] * M - 0.45;
    const probe = Math.max(0, r[k] - 4);
    const hr = groundY(g, cx + Math.cos(th) * probe, cz + Math.sin(th) * probe, 'hr');
    yTop[k] = (hr ?? 0) - CAP_TOTAL + 0.5; // +0.5：伸進草皮帶裡，接縫看不到
  }
  const Rs = blurRing(R, 40, 3); // 往下越來越圓：深處用平滑後的外形
  let Rbar = 0, yMin = Infinity, yAvg = 0;
  for (let k = 0; k < ANG; k++) { Rbar += R[k]; yMin = Math.min(yMin, yTop[k]); yAvg += yTop[k]; }
  Rbar /= ANG; yAvg /= ANG;
  const D = Rbar * 0.78; // 總深度
  const yBot = yMin - D;

  // 柱子：沿外緣的弧長平均切，每根長短不一
  const arc = new Float32Array(ANG + 1);
  for (let k = 0; k < ANG; k++) {
    const th0 = (k / ANG) * Math.PI * 2, th1 = ((k + 1) / ANG) * Math.PI * 2;
    const x0 = Math.cos(th0) * R[k], z0 = Math.sin(th0) * R[k];
    const k1 = (k + 1) % ANG;
    const x1 = Math.cos(th1) * R[k1], z1 = Math.sin(th1) * R[k1];
    arc[k + 1] = arc[k] + Math.hypot(x1 - x0, z1 - z0);
  }
  const P = arc[ANG];
  const mkCols = (width: number, lo: number, hi: number) => {
    const K = Math.max(8, Math.round(P / width));
    const L: number[] = [];
    for (let j = 0; j < K; j++) L.push(D * (lo + (hi - lo) * Math.pow(rnd(), 0.8)));
    return { K, L, phase: rnd() };
  };
  const outer = mkCols(Rbar * 0.3, 0.2, 0.7); // 外圈：較粗、較短
  const inner = mkCols(Rbar * 0.42, 0.5, 0.94); // 內圈：從外圈後面再長出來，較長

  // 每根柱子的橫切面是圓的（中央 1、兩側縫 0）；柱底也是圓頭：越靠兩側越短，縫的地方只剩很短一截
  //   → 柱與柱之間是深深的 V 形凹谷，一根根分開垂下來（參考圖的樣子）
  const EDGE = 0.07 * D;
  const colAt = (cols: ReturnType<typeof mkCols>, s: number) => {
    const x = (s / P) * cols.K + cols.phase;
    const j = ((Math.floor(x) % cols.K) + cols.K) % cols.K;
    const u = x - Math.floor(x) - 0.5; // -0.5..0.5
    const b = Math.sqrt(Math.max(0, 1 - 4 * u * u));
    const len = EDGE + (cols.L[j] - EDGE) * Math.pow(b, 0.6);
    return { b, len };
  };
  const lobe = (q: number) => (q >= 1 ? 0 : Math.pow(1 - Math.pow(q, 2.4), 1 / 2.4)); // 圓頭

  const pos = new Float32Array((ANG * RINGS + 1) * 3);
  const col = new Float32Array((ANG * RINGS + 1) * 3);
  const c = new THREE.Color();
  for (let k = 0; k < ANG; k++) {
    const th = (k / ANG) * Math.PI * 2;
    const ca = Math.cos(th), sa = Math.sin(th);
    const o = colAt(outer, arc[k]), n = colAt(inner, arc[k]);
    for (let i = 0; i < RINGS; i++) {
      const t = i / RINGS;
      const d = t * D;
      const core = 0.93 * Math.pow(Math.max(0, 1 - Math.pow(t, 1.6)), 0.5) * (1 - 0.62 * t);
      const qo = d / o.len, qn = d / n.len;
      const fade = sstep(0, 0.06, t); // 最上緣是完整的外形，往下才分出一根根
      const crossO = 1 - 0.13 * (1 - o.b) * fade;
      const bulge = 1 + 0.05 * Math.sin(Math.PI * Math.min(1, qo * 1.4)) * o.b;
      const fo = lobe(qo) * (1 - 0.16 * t) * crossO * bulge;
      const fn = lobe(qn) * 0.84 * (1 - 0.36 * t) * (1 - 0.13 * (1 - n.b) * sstep(0.05, 0.2, t));
      const f = smax(core, smax(fo, fn, 0.05), 0.06);
      const rr = R[k] + (Rs[k] - R[k]) * sstep(0, 0.3, t);
      const rad = rr * f;
      const y = yTop[k] + (yBot - yTop[k]) * t;
      const v = k * RINGS + i;
      pos[v * 3] = cx * M + ca * rad;
      pos[v * 3 + 1] = y;
      pos[v * 3 + 2] = cz * M + sa * rad;
      // 顏色：上淺下深；柱子中央亮一點、縫裡暗一點（像陰影）
      const tt = Math.min(1, (yAvg - y) / (yAvg - yBot));
      if (tt < 0.45) c.copy(BLUE_TOP).lerp(BLUE_MID, tt / 0.45);
      else c.copy(BLUE_MID).lerp(BLUE_LOW, (tt - 0.45) / 0.55);
      const dom = fo >= fn ? o.b : n.b;
      c.multiplyScalar(0.84 + 0.16 * dom);
      col[v * 3] = c.r; col[v * 3 + 1] = c.g; col[v * 3 + 2] = c.b;
    }
  }
  const tip = ANG * RINGS;
  pos[tip * 3] = cx * M; pos[tip * 3 + 1] = yBot; pos[tip * 3 + 2] = cz * M;
  col[tip * 3] = BLUE_LOW.r * 0.95; col[tip * 3 + 1] = BLUE_LOW.g * 0.95; col[tip * 3 + 2] = BLUE_LOW.b * 0.95;

  // 角度方向首尾相接（共用頂點）＝接縫處法向量也平滑
  const idx: number[] = [];
  for (let k = 0; k < ANG; k++) {
    const k1 = (k + 1) % ANG;
    for (let i = 0; i < RINGS - 1; i++) {
      const a = k * RINGS + i, b = k1 * RINGS + i, c2 = k1 * RINGS + i + 1, d2 = k * RINGS + i + 1;
      // 角度往 +θ（x→z）、深度往下：(a, b, d2) 的法向量朝外
      idx.push(a, b, d2, b, c2, d2);
    }
    idx.push(k * RINGS + RINGS - 1, k1 * RINGS + RINGS - 1, tip);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  // 檢查方向：最上面一圈的法向量要朝外，不然整個翻過來
  const nrm = geo.getAttribute('normal') as THREE.BufferAttribute;
  const v0 = 5; // 第 0 個角度、第 5 圈
  if (nrm.getX(v0) * (pos[v0 * 3] - cx * M) + nrm.getZ(v0) * (pos[v0 * 3 + 2] - cz * M) < 0) {
    for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
    geo.setIndex(idx);
    geo.computeVertexNormals();
  }
  geo.computeBoundingSphere();
  return geo;
}

/** 坡道半島底下的小垂墜 */
function peninsulaDrops() {
  const g = getGrid();
  const rnd = mulberry32(3307);
  const out: Array<{ x: number; y: number; z: number; rx: number; ry: number; shade: number }> = [];
  for (const p of campus.peninsulas ?? []) {
    let acc = 0;
    for (let s = 1; s < p.pts.length; s++) {
      const [ax, az] = p.pts[s - 1], [bx, bz] = p.pts[s];
      const L = Math.hypot(bx - ax, bz - az);
      for (let d = acc; d < L; d += 16) {
        const x = ax + ((bx - ax) * d) / L, z = az + ((bz - az) * d) / L;
        const hr = groundY(g, x, z, 'hr');
        if (hr === null) continue;
        // 很寬的半島（機車道周圍的森林）：中間一顆、兩側各一顆，垂墜不會大得離譜
        const wide = p.r > 40;
        const nx = -(bz - az) / L, nz = (bx - ax) / L;
        for (const off of wide ? [-0.55, 0, 0.55] : [0]) {
          const px = x + nx * off * p.r, pz = z + nz * off * p.r;
          const h2 = off ? groundY(g, px, pz, 'hr') : hr;
          if (h2 === null) continue;
          if (underSkirt(px, pz, 25)) continue; // 底座已經蓋到的地方不用再掛
          const rx = (wide ? p.r * 0.5 : p.r) * M * (0.78 + rnd() * 0.2);
          const ry = rx * (1.1 + rnd() * 0.8);
          out.push({ x: px * M, y: h2 - CAP_TOTAL + 0.4 - ry * 0.55, z: pz * M, rx, ry, shade: 0.88 + rnd() * 0.14 });
        }
      }
      acc = Math.max(0, acc - L);
    }
  }
  return out;
}

export function RockBase() {
  const skirt = useMemo(buildSkirt, []);
  // 底下照不到太陽：加一點自發光把暗面撐起來（參考圖的暗面也是亮藍，不是深藍）
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, ...CLAY, emissive: '#1F4F93', emissiveIntensity: 0.55 }), []);
  const drops = useMemo(peninsulaDrops, []);
  const dropGeo = useMemo(() => new THREE.SphereGeometry(1, 28, 20), []);
  const dropMat = useMemo(() => new THREE.MeshStandardMaterial({ color: BLUE_MID, ...CLAY, emissive: '#1F4F93', emissiveIntensity: 0.55 }), []);
  const ref = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const m = new THREE.Matrix4(), c = new THREE.Color();
    drops.forEach((d, i) => {
      mesh.setMatrixAt(i, m.compose(new THREE.Vector3(d.x, d.y, d.z), new THREE.Quaternion(), new THREE.Vector3(d.rx, d.ry, d.rx)));
      mesh.setColorAt(i, c.setScalar(d.shade));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [drops]);
  return (
    <group>
      <mesh geometry={skirt} material={mat} />
      {drops.length > 0 && <instancedMesh ref={ref} args={[dropGeo, dropMat, drops.length]} />}
    </group>
  );
}
