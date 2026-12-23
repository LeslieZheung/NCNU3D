// 小動物的「捏黏土」工具：一種動物＝一個合併好的幾何（一次繪製），長度用「公分」設計，輸出就是真實比例的場景大小。
// 會動的部位（翅膀、腿、頭、尾巴）把轉軸跟種類寫進頂點，角度由著色器的 uniform 決定，不用一堆巢狀物件。
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { M } from '../../lib/config';

export type V3 = [number, number, number];
export const CM = 0.01 * M;
/** 會動的部位：種類、轉軸（公分）、幅度（正負＝左右或前後相反） */
export type Move = [kind: 'wing' | 'leg' | 'head' | 'tail', pivot: V3, amp: number];
export interface Bit { g?: 'ball' | 'cone' | 'cap'; p: V3; s: V3 | number; r?: V3; c: string; /** 肚子那一面的顏色 */ under?: string; mv?: Move; seg?: number; /** 不透明度（蜻蜓的翅膀） */ a?: number }
const KIND = { wing: 1, leg: 2, head: 3, tail: 4 } as const;

const cache = new Map<string, THREE.BufferGeometry>();
function base(g: 'ball' | 'cone' | 'cap', seg: number) {
  const k = g + seg;
  let b = cache.get(k);
  if (!b) {
    b = g === 'ball' ? new THREE.SphereGeometry(1, seg, Math.round(seg * 0.7)) : g === 'cone' ? new THREE.ConeGeometry(1, 2, seg) : new THREE.CapsuleGeometry(1, 2, 4, seg);
    cache.set(k, b);
  }
  return b;
}
const lin = (c: string) => new THREE.Color(c);

/** 左右一對：x 鏡射、旋轉與擺動方向也鏡射 */
export function pair(b: Bit): Bit[] {
  const [x, y, z] = b.p, r = b.r ?? [0, 0, 0], m = b.mv;
  return [b, { ...b, p: [-x, y, z], r: [r[0], -r[1], -r[2]], mv: m && [m[0], [-m[1][0], m[1][1], m[1][2]], m[0] === 'head' ? m[2] : -m[2]] }];
}

/** 眼睛：黑眼珠＋一點反光（左右一對） */
export function eyes(x: number, y: number, z: number, size: number, mv?: Move, iris?: string): Bit[] {
  const out: Bit[] = [];
  if (iris) out.push(...pair({ p: [x * 0.96, y, z * 0.995], s: size * 1.35, c: iris, mv, seg: 10 }));
  for (const sd of [-1, 1]) {
    out.push({ p: [sd * x, y, z], s: size, c: '#15131a', mv, seg: 10 });
    out.push({ p: [sd * x + sd * size * 0.45, y + size * 0.5, z + size * 0.55], s: size * 0.32, c: '#ffffff', mv, seg: 6 });
  }
  return out;
}

export function clay(bits: Bit[]): THREE.BufferGeometry {
  const o = new THREE.Object3D();
  const list = bits.map((b) => {
    const g = base(b.g ?? 'ball', b.seg ?? 14).clone();
    g.deleteAttribute('uv');
    o.position.set(...b.p); o.rotation.set(...(b.r ?? [0, 0, 0]));
    if (typeof b.s === 'number') o.scale.setScalar(b.s); else o.scale.set(...b.s);
    o.updateMatrix();
    g.applyMatrix4(o.matrix);
    const n = g.attributes.position.count, nor = g.attributes.normal;
    const c = lin(b.c), u = b.under ? lin(b.under) : c, t = new THREE.Color();
    const col = new Float32Array(n * 4), piv = new Float32Array(n * 4), amp = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      t.copy(c); if (b.under) t.lerp(u, THREE.MathUtils.smoothstep(-nor.getY(i), 0.05, 0.6));
      col.set([t.r, t.g, t.b, b.a ?? 1], i * 4);
      if (b.mv) { piv.set([b.mv[1][0] * CM, b.mv[1][1] * CM, b.mv[1][2] * CM, KIND[b.mv[0]]], i * 4); amp[i] = b.mv[2]; }
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 4));
    g.setAttribute('aPiv', new THREE.BufferAttribute(piv, 4));
    g.setAttribute('aAmp', new THREE.BufferAttribute(amp, 1));
    g.scale(CM, CM, CM);
    return g.index ? g.toNonIndexed() : g;
  });
  return mergeGeometries(list)!;
}

/** 蛇：沿 z 軸的一條管子，rad(t) 半徑（公分）、col(t, a) 顏色（t＝0 頭 → 1 尾、a＝繞身體的角度，0＝背） */
export function snakeBody(len: number, rad: (t: number) => number, col: (t: number, a: number) => string, seg = 110): THREE.BufferGeometry {
  const R = 12, pos: number[] = [], nor: number[] = [], c: number[] = [], idx: number[] = [], k = new THREE.Color();
  for (let i = 0; i <= seg; i++) for (let j = 0; j <= R; j++) {
    const t = i / seg, a = (j / R) * Math.PI * 2, r = rad(t), y = Math.cos(a), x = Math.sin(a);
    pos.push(x * r * 1.05 * CM, (r * 0.9 + y * r * 0.9) * CM, (0.5 - t) * len * CM);
    nor.push(x, y, 0);
    k.set(col(t, Math.min(a, Math.PI * 2 - a))); c.push(k.r, k.g, k.b, 1);
  }
  for (let i = 0; i < seg; i++) for (let j = 0; j < R; j++) { const a = i * (R + 1) + j, b = a + R + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(), n = pos.length / 3;
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 4));
  g.setAttribute('aPiv', new THREE.Float32BufferAttribute(new Float32Array(n * 4), 4));
  g.setAttribute('aAmp', new THREE.Float32BufferAttribute(new Float32Array(n), 1));
  g.setIndex(idx);
  return g.toNonIndexed();
}
export const joinClay = (...g: THREE.BufferGeometry[]) => mergeGeometries(g)!;

/** 夜裡跟著動物看時補一點柔和的亮度（不然貓頭鷹、樹蛙黑成一團）：AtmosphereSystem 的月光之外再加的量 */
export const nightFill = { value: 0 };
/** 每一隻一份材質（各自的姿勢），著色器程式共用同一支；glass＝有半透明翅膀 */
export function critterMaterial(glass = false) {
  const u = {
    uWing: { value: 0 }, uStep: { value: 0 }, uGait: { value: 0 }, uLook: { value: 0 }, uNod: { value: 0 }, uTail: { value: 0 },
    uWave: { value: 0 }, uWaveT: { value: 0 }, uWaveK: { value: 0 }, uFill: nightFill,
  };
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.02, transparent: glass });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec4 aPiv; attribute float aAmp;
uniform float uWing, uStep, uGait, uLook, uNod, uTail, uWave, uWaveT, uWaveK;
mat3 rx(float a) { float s = sin(a), c = cos(a); return mat3(1., 0., 0., 0., c, s, 0., -s, c); }
mat3 ry(float a) { float s = sin(a), c = cos(a); return mat3(c, 0., -s, 0., 1., 0., s, 0., c); }
mat3 rz(float a) { float s = sin(a), c = cos(a); return mat3(c, s, 0., -s, c, 0., 0., 0., 1.); }
mat3 mvR() {
  if (aPiv.w < 0.5) return mat3(1.);
  if (aPiv.w < 1.5) return rz(uWing * aAmp);
  if (aPiv.w < 2.5) return rx(sin(uStep + (aAmp < 0. ? 3.14159 : 0.)) * uGait * abs(aAmp));
  if (aPiv.w < 3.5) return ry(uLook * aAmp) * rx(uNod * aAmp);
  return ry(uTail * abs(aAmp));
}`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = mvR() * normal;')
      .replace('#include <begin_vertex>', `vec3 transformed = aPiv.xyz + mvR() * (position - aPiv.xyz);
  transformed.x += uWave * sin(position.z * uWaveK + uWaveT);`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uFill;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += vColor.rgb * uFill;');
  };
  mat.customProgramCacheKey = () => 'critter';
  return { mat, u };
}
