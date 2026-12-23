// 管理學院中庭的 T 字走道（2026-12-23 使用者：「中間的走道也處理，是磁磚」「一個 T 樣的」「跟周遭不合、還破圖」）。
// 形狀照 2023 國土測繪正射影像：一條直的從大門廳往北，頂端一橫往東西兩邊；兩頭各一塊方形廣場包一個圓。
// 整片是同一塊平的石板（一個 mesh、一個高度），圖案由著色器照位置畫——不再一層一層疊鋪面，所以不會互相穿插。
import { useMemo } from 'react';
import * as THREE from 'three';
import { CLAY, M } from '../lib/config';
import type { P2 } from '../lib/geo';
import { getBuildings } from './buildingGeometry';
import { MGMT } from './management';

/** 走道自己的座標：原點＝北邊那個圓的圓心，u 往東、v 往南（沿著那一豎）；單位公尺 */
const C: P2 = [-162.3, -171.6], EV: P2 = [-0.2351, 0.972], EU: P2 = [0.972, 0.2351];
const at = (u: number, v: number): P2 => [C[0] + EU[0] * u + EV[0] * v, C[1] + EU[1] * u + EV[1] * v];
/** 一塊塊長方形：中心、半寬、半長；最後一塊是西邊那條窄步道（斜一點點） */
const BOXES: Array<{ c: P2; h: P2; r?: number }> = [
  { c: [0, 0], h: [5.3, 5.3] }, { c: [0, 17.5], h: [1.7, 13] }, { c: [12.2, 0], h: [7.4, 1.7] }, { c: [-10, 0], h: [5, 1.3] }, { c: [0, 36], h: [5.3, 5.9] },
  { c: [-9.8, 17.6], h: [0.62, 18.4], r: -0.114 },
];
const TOP = 0.042, SKIRT = 0.16;

function geometry() {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [];
  const y1 = MGMT.base + TOP, y0 = y1 - SKIRT;
  const put = (p: P2, y: number, n: [number, number, number]) => { const q = at(p[0], p[1]); pos.push(q[0] * M, y, q[1] * M); nor.push(...n); uv.push(p[0], p[1]); return pos.length / 3 - 1; };
  for (const b of BOXES) {
    const co = Math.cos(b.r ?? 0), si = Math.sin(b.r ?? 0), P = (x: number, z: number): P2 => [b.c[0] + x * b.h[0] * co - z * b.h[1] * si, b.c[1] + x * b.h[0] * si + z * b.h[1] * co];
    const q = [P(-1, -1), P(-1, 1), P(1, 1), P(1, -1)], t = q.map((p) => put(p, y1, [0, 1, 0]));
    idx.push(t[0], t[1], t[2], t[0], t[2], t[3]);
    q.forEach((p, i) => {
      const r = q[(i + 1) % 4], A = at(...p), B = at(...r), L = Math.hypot(B[0] - A[0], B[1] - A[1]), n: [number, number, number] = [-(B[1] - A[1]) / L, 0, (B[0] - A[0]) / L];
      const a = put(p, y1, n), c = put(p, y0, n), d = put(r, y0, n), e = put(r, y1, n);
      idx.push(a, c, d, a, d, e);
    });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('aUV', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}

const f = (n: number) => n.toFixed(4);
function material() {
  const mat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', ...CLAY, side: THREE.DoubleSide }), v3 = (h: string) => { const c = new THREE.Color(h); return `vec3(${f(c.r)}, ${f(c.g)}, ${f(c.b)})`; };
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aUV;\nvarying vec2 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = aUV;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec2 vP;
float bx(vec2 p, vec2 h) { vec2 d = abs(p) - h; return min(max(d.x, d.y), 0.0) + length(max(d, 0.0)); }
float ln(float d, float w, float px) { return 1.0 - smoothstep(w, w + px, abs(d)); }
vec2 joints(vec2 p, float s, float w) { vec2 q = p / s, e = (0.5 - abs(fract(q) - 0.5)) * s; float px = max(fwidth(p.x), fwidth(p.y));
  return vec2((1.0 - smoothstep(w, w + px, min(e.x, e.y))) * (1.0 - smoothstep(s * 0.25, s * 0.7, px)), (fract(sin(dot(floor(q), vec2(12.99, 78.23))) * 437.5) - 0.5) * (1.0 - smoothstep(s * 0.4, s, px))); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  float px = max(fwidth(vP.x), fwidth(vP.y));
  float all = 1e3;
  ${BOXES.map((b) => { const co = Math.cos(b.r ?? 0), si = Math.sin(b.r ?? 0); return `{ vec2 q = vP - vec2(${f(b.c[0])}, ${f(b.c[1])}); all = min(all, bx(vec2(q.x * ${f(co)} + q.y * ${f(si)}, q.y * ${f(co)} - q.x * ${f(si)}), vec2(${f(b.h[0])}, ${f(b.h[1])}))); }`; }).join('\n  ')}
  float tee = min(bx(vP - vec2(0.0, 17.75), vec2(1.7, 17.75)), bx(vP - vec2(7.15, 0.0), vec2(12.45, 1.7)));
  float cir = min(length(vP), length(vP - vec2(0.0, 35.5))) - 4.55;
  vec2 big = joints(vP, 0.9, 0.012), small = joints(vP + vec2(0.05, 0.0), 0.45, 0.012);
  vec3 stone = mix(${v3('#D9D4C9')}, ${v3('#E6E0D5')}, 1.0 - smoothstep(0.0, px, cir)) * (1.0 + big.y * 0.05 - big.x * 0.12);
  vec3 tile = ${v3('#EDDFCC')} * (1.0 + small.y * 0.08 - small.x * 0.13);
  float inT = 1.0 - smoothstep(-px * 0.5, px * 0.5, tee);
  vec3 c = mix(stone, tile, inT);
  float open = smoothstep(0.3, 0.5, -all);
  c = mix(c, ${v3('#C3B8A8')}, ln(cir, 0.07, px) * (1.0 - inT) * open * 0.75);
  c = mix(c, ${v3('#CDB79E')}, ln(tee + 0.16, 0.07, px) * open * 0.8);
  c = mix(c, ${v3('#F3EFE6')}, 1.0 - smoothstep(0.24, 0.24 + px, -all));
  c = mix(c, ${v3('#BDB5A8')}, ln(all + 0.27, 0.025, px) * 0.7);
  diffuseColor.rgb = c;
}`);
  };
  mat.customProgramCacheKey = () => 'mgmt-path';
  return mat;
}

export function MgmtPath() {
  const { geo, mat } = useMemo(() => { getBuildings(); return { geo: geometry(), mat: material() }; }, []);
  return <mesh geometry={geo} material={mat} receiveShadow />;
}
