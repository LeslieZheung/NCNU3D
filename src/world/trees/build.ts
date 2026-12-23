// 把樹形（species.ts）變成網格，五級精細度：
//   3 貼近看（電腦）：跟 0 一樣，團塊更圓
//   0 近看：每一叢葉子是凹凸不平的小團塊、枝條全畫　1 中距離：同樣的位置，團塊面數減到 1/4
//   2 遠景：一顆貼合整個樹冠外形的殼（80 面）＋主幹　4 更遠（或在畫面外）：20 面的殼；位置、大小、顏色都從同一份樹形算出來，切換時輪廓不會跳
// 顏色分兩種：木頭直接寫死；葉子記「色號＋明暗」，換季時由 season.ts 改寫。

import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { LITE } from '../../lib/config';
import { hash2 } from '../../lib/rng';
import { layoutOf, paletteOf, SPECIES, warpOf, type Layout, type Lump, type SpeciesDef, type SpeciesId } from './species';
import type { SeasonColors } from '../season';

/** 3＝鏡頭貼近、還有大草原那棵特大的樹：團塊面數是 0 的四倍，輪廓才圓 */
export type TreeLod = 0 | 1 | 2 | 3 | 4;
export interface TreeGeo { geo: THREE.BufferGeometry; pal: SeasonColors[]; /** 每個頂點的色號，255＝木頭（不換色） */ idx: Uint8Array; shade: Float32Array }

interface Ball { p: Float32Array; i: number[] }
/** 單位球；rough > 0 時表面有一瓣一瓣的起伏（葉叢） */
function ball(detail: number, rough: number, seed = 0): Ball {
  const g = new THREE.IcosahedronGeometry(1, detail);
  g.deleteAttribute('normal'); g.deleteAttribute('uv');
  const m = mergeVertices(g, 1e-5), a = m.getAttribute('position'), p = new Float32Array(a.count * 3);
  for (let i = 0; i < a.count; i++) {
    const l = Math.hypot(a.getX(i), a.getY(i), a.getZ(i)), k = (1 + (hash2(i, seed, 9) - 0.5) * 2 * rough) / l;
    p[i * 3] = a.getX(i) * k; p[i * 3 + 1] = a.getY(i) * k; p[i * 3 + 2] = a.getZ(i) * k;
  }
  return { p, i: Array.from(m.index!.array) };
}
const BALLS: Record<TreeLod, Ball[]> = {
  0: [0, 1, 2, 3].map((s) => ball(1, 0.07, s)),
  1: [0, 1].map((s) => ball(0, 0.05, s)),
  2: [ball(1, 0)],
  4: [ball(0, 0)],
  3: [0, 1, 2, 3].map((s) => ball(2, 0.035, s)),
};

class Mesh {
  /** 每個頂點屬於哪一叢：叢的中心、編號（0＝木頭或外殼、1～499＝葉叢、500 以上＝一定留著的葉叢） */
  lump: number[] = [];
  /** 接下來加的頂點屬於這一叢 */
  cur: [number, number, number, number] = [0, 0, 0, 0];
  pos: number[] = []; nor: number[] = []; col: number[] = []; idx: number[] = []; shade: number[] = []; index: number[] = [];
  vert(x: number, y: number, z: number, nx: number, ny: number, nz: number, pal: number, shade: number, c?: THREE.Color) {
    const l = Math.hypot(nx, ny, nz) || 1;
    this.pos.push(x, y, z); this.nor.push(nx / l, ny / l, nz / l); this.idx.push(pal); this.shade.push(shade); this.lump.push(...this.cur);
    if (c) this.col.push(c.r, c.g, c.b); else this.col.push(1, 1, 1);
    return this.pos.length / 3 - 1;
  }
}

const tmp = new THREE.Color();
function wood(m: Mesh, l: Layout, light: THREE.Color, dark: THREE.Color, lod: TreeLod) {
  const near = lod === 0 || lod === 3;
  if (lod === 4 && l.lumps.length > 3) return;
  for (const t of l.sk.tubes) {
    if ((lod === 2 || lod === 4) && t.level > 0) continue;
    if (lod === 1 && t.level > 1) continue;
    const sides = near ? (t.level === 0 ? (LITE ? 6 : 8) : t.level === 1 ? 5 : 4) : lod === 1 ? (t.level === 0 ? 5 : 3) : 4;
    const rings = near || t.rings.length < 3 ? t.rings : t.level === 0 && lod === 1 ? t.rings.filter((_, i) => i !== 3) : [t.rings[0], t.rings[t.rings.length - 1]];
    const base = m.pos.length / 3;
    for (const r of rings) {
      const b = new THREE.Vector3().crossVectors(r.tan, r.nor);
      for (let j = 0; j < sides; j++) {
        const a = (j / sides) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
        const nx = c * r.nor.x + s * b.x, ny = c * r.nor.y + s * b.y, nz = c * r.nor.z + s * b.z;
        tmp.copy(light).lerp(dark, 0.5 - 0.5 * (nx * 0.6 + nz * 0.8));
        m.vert(r.pos.x + nx * r.r, r.pos.y + ny * r.r, r.pos.z + nz * r.r, nx, ny, nz, 255, 1, tmp);
      }
    }
    for (let k = 0; k < rings.length - 1; k++) for (let j = 0; j < sides; j++) {
      const a = base + k * sides + j, b = a + sides, a1 = base + k * sides + ((j + 1) % sides), b1 = a1 + sides;
      m.index.push(a, b1, b, a, a1, b1);
    }
  }
}

interface Box { cx: number; cy: number; cz: number; lo: number; hi: number; R: number }
function crownBox(l: Layout): Box {
  let lo = Infinity, hi = -Infinity, cx = 0, cz = 0, R = 0;
  for (const q of l.lumps) { lo = Math.min(lo, q.y - q.b); hi = Math.max(hi, q.y + q.b); cx += q.x / l.lumps.length; cz += q.z / l.lumps.length; }
  for (const q of l.lumps) R = Math.max(R, Math.hypot(q.x - cx, q.z - cz) + Math.min(q.a, q.c) * 0.8);
  return { cx, cy: lo + (hi - lo) * 0.42, cz, lo, hi, R };
}
/** 明暗：朝上亮、樹頂亮、樹冠裡面暗 */
const shadeAt = (b: Box, x: number, y: number, z: number, ny: number, tone: number) => {
  const h = (y - b.lo) / (b.hi - b.lo || 1), out = Math.min(1, Math.hypot(x - b.cx, z - b.cz) / b.R);
  return Math.max(0.42, Math.min(1.16, 0.52 + 0.3 * (0.5 + 0.5 * ny) + 0.2 * h + 0.14 * Math.max(out, h * h) + tone));
};
const axes = (q: Lump) => {
  const c = Math.cos(q.yaw), s = Math.sin(q.yaw), cp = Math.cos(q.pitch), sp = Math.sin(q.pitch);
  return { a: [c * cp, sp, s * cp], b: [-c * sp, cp, -s * sp], c: [-s, 0, c] };
};

function foliage(m: Mesh, l: Layout, box: Box, lod: TreeLod) {
  const set = BALLS[lod], grow = lod === 1 ? 1.13 : 1.03;
  l.lumps.forEach((q, qi) => {
    const { p, i } = set[qi % set.length], X = axes(q), base = m.pos.length / 3;
    m.cur = [q.x, q.y, q.z, 1 + qi + (q.core ? 500 : 0)];
    for (let k = 0; k < p.length; k += 3) {
      const u = p[k], v = p[k + 1], w = p[k + 2];
      const dx = (u * q.a * X.a[0] + v * q.b * X.b[0] + w * q.c * X.c[0]) * grow, dy = (u * q.a * X.a[1] + v * q.b * X.b[1]) * grow, dz = (u * q.a * X.a[2] + v * q.b * X.b[2] + w * q.c * X.c[2]) * grow;
      const x = q.x + dx, y = q.y + dy, z = q.z + dz;
      // 橢球的法向量，摻一點「從樹冠中心往外」的方向，整棵樹的光影才會連成一片
      let nx = u / q.a * X.a[0] + v / q.b * X.b[0] + w / q.c * X.c[0], ny = u / q.a * X.a[1] + v / q.b * X.b[1], nz = u / q.a * X.a[2] + v / q.b * X.b[2] + w / q.c * X.c[2];
      const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
      const ox = x - box.cx, oy = (y - box.cy) * 1.1, oz = z - box.cz, o = Math.hypot(ox, oy, oz) || 1;
      nx = nx * 0.68 + ox / o * 0.32; ny = ny * 0.68 + oy / o * 0.32; nz = nz * 0.68 + oz / o * 0.32;
      m.vert(x, y, z, nx, ny, nz, q.pal, shadeAt(box, x, y, z, ny, q.tone + (lod === 0 ? (hash2(k, qi, 4) - 0.5) * 0.1 : 0)));
    }
    for (const t of i) m.index.push(base + t);
  });
  m.cur = [0, 0, 0, 0];
}

/** 遠景：從樹冠中心往 42 個方向射線，取打到最外面那一叢的距離，連成一顆殼 */
function hull(m: Mesh, l: Layout, box: Box, lod: TreeLod) {
  const { p, i } = BALLS[lod][0], fat = lod === 4 ? 1.1 : 1, base = m.pos.length / 3, X = l.lumps.map(axes), cy = (box.lo + box.hi) / 2, H = (box.hi - box.lo) / 2;
  const S = [1, H / box.R, 1]; // 射線方向照樹冠的長寬比拉開
  const pts: number[] = [];
  for (let k = 0; k < p.length; k += 3) {
    let dx = p[k] * S[0], dy = p[k + 1] * S[1], dz = p[k + 2] * S[2];
    const n = Math.hypot(dx, dy, dz); dx /= n; dy /= n; dz /= n;
    let best = Math.min(box.R, H) * 0.35, hit = -1; // 至少有一點厚度
    l.lumps.forEach((q, qi) => {
      const { a, b, c } = X[qi], ox = box.cx - q.x, oy = cy - q.y, oz = box.cz - q.z;
      const e = [(ox * a[0] + oy * a[1] + oz * a[2]) / q.a, (ox * b[0] + oy * b[1] + oz * b[2]) / q.b, (ox * c[0] + oz * c[2]) / q.c];
      const f = [(dx * a[0] + dy * a[1] + dz * a[2]) / q.a, (dx * b[0] + dy * b[1] + dz * b[2]) / q.b, (dx * c[0] + dz * c[2]) / q.c];
      const A = f[0] ** 2 + f[1] ** 2 + f[2] ** 2, B = e[0] * f[0] + e[1] * f[1] + e[2] * f[2], C = e[0] ** 2 + e[1] ** 2 + e[2] ** 2 - 1.25, D = B * B - A * C;
      if (D < 0) return;
      const t = (-B + Math.sqrt(D)) / A;
      if (t > best) { best = t; hit = qi; }
    });
    pts.push(box.cx + dx * best * fat, cy + dy * best * fat, box.cz + dz * best * fat, hit);
  }
  for (let k = 0; k < pts.length; k += 4) {
    const x = pts[k], y = pts[k + 1], z = pts[k + 2], q = l.lumps[Math.max(0, pts[k + 3])];
    const nx = (x - box.cx) / box.R, ny = (y - cy) / H, nz = (z - box.cz) / box.R;
    m.vert(x, y, z, nx, ny, nz, q.pal, shadeAt(box, x, y, z, ny / (Math.hypot(nx, ny, nz) || 1), q.tone * 0.6 - 0.02));
  }
  for (const t of i) m.index.push(base + t);
}

/**
 * 每一棵都長得不一樣（2026-12-23 使用者：不要像蓋印章，找得到相同的樹只是轉了方向）。
 * 種子＝這一棵的位置，在頂點著色器裡：
 *   - 逐叢：大約七分之一的葉叢拿掉，其他的放大縮小、挪位置
 *   - 整棵：樹幹往隨機方向彎、樹冠壓成不同方向的橢圓、輪廓再加低頻的凹凸
 * 四級精細度和陰影用同一個種子，拉近拉遠時不會變成另一棵。
 */
const VARY = `
attribute vec4 aLump;
float tH(float n) { return fract(sin(n) * 43758.5453); }
vec3 treeShape(vec3 p) {
  #ifdef USE_INSTANCING
    vec2 o = floor(instanceMatrix[3].xz * 64.0);
    float s = tH(dot(o, vec2(0.129898, 0.78233))) * 61.0;
  #else
    float s = 7.3;
  #endif
  // 葉叢整團一起移動（只挪中心，團塊保持圓潤）；木頭和遠景的外殼逐點變形
  float id = floor(aLump.w), amp = fract(aLump.w);
  vec3 d = vec3(0.0);
  if (id > 0.5) {
    float h1 = tH(s + id * 7.13), h2 = tH(s * 1.7 + id * 3.77), h3 = tH(s * 2.3 + id * 5.31), h4 = tH(s * 0.6 + id * 9.17);
    float k = h1 < 0.14 && id < 499.5 ? 0.0 : mix(0.72, 1.36, h2);
    d = (p - aLump.xyz) * k * vec3(0.88 + 0.24 * h3, 0.84 + 0.3 * h4, 1.12 - 0.24 * h3);
    p = aLump.xyz + (vec3(h3, h4, fract(h1 * 7.0)) - 0.5) * (0.5 + 0.22 * length(aLump.xz)) * (amp + 0.25);
  }
  p.xz += (vec2(tH(s + 1.0), tH(s + 2.0)) - 0.5) * p.y * p.y * 0.016 * amp;
  float a = tH(s + 3.0) * 6.2832, e = (tH(s + 4.0) - 0.5) * 0.5 * amp;
  vec2 ax = vec2(cos(a), sin(a)), bx = vec2(-ax.y, ax.x);
  p.xz += ax * dot(p.xz, ax) * e - bx * dot(p.xz, bx) * e;
  float w = smoothstep(1.2, 5.0, p.y) * amp;
  vec3 q = p * 0.5 + s;
  p += d + w * vec3(0.85 * sin(q.y * 1.1 + q.z), 0.8 * sin(q.x + q.z * 0.8 + 1.0), 0.85 * sin(q.x * 0.9 + q.y * 1.3 + 2.0));
  return p;
}`;
function vary(sh: { vertexShader: string }) {
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>' + VARY)
    .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = treeShape(transformed);');
}
/** 素面的樹（中距離、遠景） */
export function plainTree(mat: THREE.MeshStandardMaterial) {
  mat.onBeforeCompile = vary;
  mat.customProgramCacheKey = () => 'tree-plain';
  return mat;
}
/** 陰影用同樣的變形 */
export const TREE_DEPTH = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
TREE_DEPTH.onBeforeCompile = vary;
TREE_DEPTH.customProgramCacheKey = () => 'tree-depth';

/**
 * 葉子的材質：近看時在葉叢表面加上一片一片的深淺和凹凸（世界座標的 3D 雜訊，沒有貼圖要下載）。
 * 樹幹不加（aLeaf = 0）。平均亮度不變，跟中、遠距離的素面材質接得起來。
 */
export function leafy(mat: THREE.MeshStandardMaterial) {
  mat.onBeforeCompile = (sh) => {
    vary(sh);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aLeaf;\nvarying vec4 vLeaf;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 lp = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          lp = instanceMatrix * lp;
        #endif
        vLeaf = vec4((modelMatrix * lp).xyz, aLeaf);`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec4 vLeaf;
        float lh(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        // 值雜訊＋梯度（一次算完：x＝值，yzw＝斜率）
        vec4 leafNoise(vec3 x) {
          vec3 i = floor(x), w = fract(x), u = w * w * (3.0 - 2.0 * w), du = 6.0 * w * (1.0 - w);
          float a = lh(i), b = lh(i + vec3(1,0,0)), c = lh(i + vec3(0,1,0)), d = lh(i + vec3(1,1,0)), e = lh(i + vec3(0,0,1)), f = lh(i + vec3(1,0,1)), g = lh(i + vec3(0,1,1)), h = lh(i + vec3(1,1,1));
          float k1 = b - a, k2 = c - a, k3 = e - a, k4 = a - b - c + d, k5 = a - c - e + g, k6 = a - b - e + f, k7 = -a + b + c - d + e - f - g + h;
          return vec4(a + k1*u.x + k2*u.y + k3*u.z + k4*u.x*u.y + k5*u.y*u.z + k6*u.z*u.x + k7*u.x*u.y*u.z,
            du * vec3(k1 + k4*u.y + k6*u.z + k7*u.y*u.z, k2 + k5*u.z + k4*u.x + k7*u.z*u.x, k3 + k6*u.x + k5*u.y + k7*u.x*u.y));
        }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec4 ln = vec4(0.5, 0.0, 0.0, 0.0);
        if (vLeaf.w > 0.5) {
          vec4 n1 = leafNoise(vLeaf.xyz * LEAF_F), n2 = leafNoise(vLeaf.zxy * LEAF_F * 2.3 + 7.0);
          float px = fwidth(vLeaf.x) + fwidth(vLeaf.y) + fwidth(vLeaf.z);
          float fade = clamp(1.4 - px * LEAF_F * 1.6, 0.0, 1.0); // 一片葉子不到兩個像素時淡掉，不閃爍
          float fine = clamp(1.2 - px * LEAF_F * 7.0, 0.0, 1.0); // 貼近看才加的細葉
          ln = vec4(n1.x * 0.5 + n2.x * 0.5, n1.yzw * 0.42 + n2.zwy * 0.7);
          if (fine > 0.0) { vec4 n3 = leafNoise(vLeaf.yzx * LEAF_F * 6.1 + 3.0); ln = mix(ln, vec4(ln.x * 0.62 + n3.x * 0.38, ln.yzw * 0.8 + n3.wyz * 0.75), fine); }
          ln = mix(vec4(0.5, 0.0, 0.0, 0.0), ln, fade);
          normal = normalize(normal - 0.62 * (viewMatrix * vec4(ln.yzw, 0.0)).xyz);
        }
        diffuseColor.rgb *= 0.68 + 0.64 * smoothstep(0.24, 0.76, ln.x);`)
      .replace('varying vec4 vLeaf;', '#define LEAF_F ' + LEAF_FREQ.toFixed(1) + '\n        varying vec4 vLeaf;');
  };
  mat.customProgramCacheKey = () => 'leafy';
  return mat;
}
/** 葉片紋理的密度（每個場景單位幾格；1 單位＝10 公尺） */
const LEAF_FREQ = 38;

/** 棕櫚扇葉：每片葉子兩段、中間高兩邊低，正反面都畫 */
function blades(m: Mesh, l: Layout, lod: TreeLod) {
  const seg = lod === 0 || lod === 3 ? 3 : 2, step = lod === 2 || lod === 4 ? 2 : 1;
  for (let k = 0; k < l.blades.length; k += step) {
    const b = l.blades[k], side = new THREE.Vector3(-b.dir.z, 0, b.dir.x).normalize(), w = b.wid * (lod === 2 || lod === 4 ? 1.5 : 1), base = m.pos.length / 3;
    for (let s = 0; s <= seg; s++) {
      const t = s / seg, y = b.p.y + b.dir.y * b.len * t - b.sag * b.len * t * t * 0.6, half = w * 0.5 * Math.sin(Math.PI * Math.min(1, 0.08 + t * 0.8)) * (s === seg ? 0.35 : 1);
      const cx = b.p.x + b.dir.x * b.len * t, cz = b.p.z + b.dir.z * b.len * t, sh = Math.min(1.12, 0.68 + 0.36 * t + b.tone);
      for (const e of [-1, 0, 1]) m.vert(cx + side.x * half * e, y - Math.abs(e) * half * 0.35, cz + side.z * half * e, b.dir.x * 0.35 + side.x * e * 0.3, 1, b.dir.z * 0.35 + side.z * e * 0.3, b.pal, sh * (e ? 0.94 : 1.04));
    }
    for (let s = 0; s < seg; s++) for (const e of [0, 1]) { const a = base + s * 3 + e, c = a + 3; m.index.push(a, a + 1, c + 1, a, c + 1, c, a, c + 1, a + 1, a, c, c + 1); }
  }
}

/** v＝第幾個版本（骨架不同的另一棵） */
export function buildTree(id: SpeciesId, lod: TreeLod, v = 0): TreeGeo {
  const l = layoutOf(id, v), d: SpeciesDef = SPECIES[id], m = new Mesh(), box = crownBox(l);
  wood(m, l, new THREE.Color(d.bark[0]), new THREE.Color(d.bark[1]), lod);
  if ((lod === 2 || lod === 4) && l.lumps.length > 3) hull(m, l, box, lod); else foliage(m, l, box, lod);
  blades(m, l, lod);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(m.pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(m.nor, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(m.col, 3));
  const warp = warpOf(id);
  geo.setAttribute('aLump', new THREE.Float32BufferAttribute(m.lump.map((q, i) => (i % 4 === 3 ? q + warp : q)), 4));
  geo.setIndex(m.index);
  if (lod === 0 || lod === 3) geo.setAttribute('aLeaf', new THREE.Float32BufferAttribute(m.idx.map((v) => (v === 255 ? 0 : 1)), 1));
  return { geo, pal: paletteOf(id), idx: Uint8Array.from(m.idx), shade: Float32Array.from(m.shade) };
}
