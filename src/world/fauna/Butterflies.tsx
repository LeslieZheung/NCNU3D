// 蝴蝶：校園有公開紀錄的 11 種，照真實大小（張開 4～10 公分）。全部一次繪製，飛行、拍翅都在著色器裡算；離花叢 90 公尺以上就不畫。
import { useFrame } from '@react-three/fiber';
import { useMemo } from 'react';
import * as THREE from 'three';
import { animalsAt } from '../../data/fauna';
import { M } from '../../lib/config';
import { live, store } from '../../state/store';
import { clay, type Bit } from './clay';
import { BUTTERFLY_SPOTS, critterHomes, surfaceY } from './homes';

/** [名稱, 主色, 邊緣色, 斑紋色, 花紋, 展翅公分] */
const KINDS: Array<[string, string, string, string, number, number]> = [
  ['孔雀青蛺蝶', '#2f6fc4', '#2a231f', '#e88a3a', 4, 5.5],
  ['亮色黃蝶', '#f7dc3a', '#2b2418', '#f7dc3a', 0, 4.5],
  ['淡黃蝶', '#eef0b4', '#4a4632', '#eef0b4', 0, 6],
  ['青帶鳳蝶', '#17181c', '#17181c', '#57d3c4', 1, 7.5],
  ['小紋青斑蝶', '#231d1c', '#1a1615', '#a9d6dc', 2, 8],
  ['虎斑蝶', '#e2762a', '#1d1613', '#f6f1e6', 3, 7.5],
  ['小紫斑蝶', '#3b3a8e', '#231c22', '#dfe3f3', 5, 6.5],
  ['玉帶鳳蝶', '#1b1a1e', '#141317', '#f3f0e4', 6, 9],
  ['眼紋擬蛺蝶', '#a98a66', '#4b3a2c', '#d9822e', 4, 5.5],
  ['小波紋蛇目蝶', '#8d7657', '#5f4d3a', '#e2b84a', 4, 4],
  ['烏鴉鳳蝶', '#1f6a63', '#15161c', '#3b6fb8', 7, 10],
];
const PER_SPOT = KINDS.length;

/** 翅膀：扇形三角網，中心 edge＝0、外緣 edge＝1；p＝翅面座標（x 往外 0～1） */
function wingGeometry() {
  const pos: number[] = [], edge: number[] = [], part: number[] = [];
  const FORE: Array<[number, number]> = [[0.03, 0.05], [0.25, 0.34], [0.55, 0.62], [0.85, 0.78], [0.98, 0.74], [1, 0.6], [0.93, 0.38], [0.86, 0.14], [0.74, -0.02], [0.4, -0.05], [0.03, -0.04]];
  const HIND: Array<[number, number]> = [[0.03, 0], [0.4, 0.02], [0.68, -0.06], [0.78, -0.24], [0.76, -0.46], [0.62, -0.66], [0.42, -0.76], [0.24, -0.68], [0.1, -0.46], [0.03, -0.2]];
  const smooth = (q: Array<[number, number]>) => q.flatMap((a, i): Array<[number, number]> => { const b = q[(i + 1) % q.length]; return [[a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]]; });
  for (const sd of [-1, 1]) for (const [k, raw] of [[1, FORE], [2, HIND]] as const) {
    const q = smooth(raw), cx = q.reduce((s, p) => s + p[0], 0) / q.length, cz = q.reduce((s, p) => s + p[1], 0) / q.length, y = k === 1 ? 0.012 : 0;
    q.forEach((a, i) => { const b = q[(i + 1) % q.length]; for (const [x, z, e] of [[cx, cz, 0], [a[0], a[1], 1], [b[0], b[1], 1]]) { pos.push(x * sd, y, z); edge.push(e); part.push(k * sd); } });
  }
  const body = new THREE.CapsuleGeometry(0.045, 0.5, 3, 6).rotateX(Math.PI / 2).translate(0, 0, 0.02).toNonIndexed();
  const bp = body.getAttribute('position');
  for (let i = 0; i < bp.count; i++) { pos.push(bp.getX(i), bp.getY(i), bp.getZ(i)); edge.push(0); part.push(0); }
  for (const sd of [-1, 1]) for (const v of [[0, 0.02, 0.28], [0.13 * sd, 0.08, 0.56], [0.15 * sd, 0.08, 0.55]]) { pos.push(...v); edge.push(0); part.push(0); } // 觸角
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute('aEdge', new THREE.Float32BufferAttribute(edge, 1));
  g.setAttribute('aPart', new THREE.Float32BufferAttribute(part, 1));
  return g;
}

/** 飛行路線（公尺，相對自己的花）：跟著色器裡的 path() 一模一樣，鏡頭跟隨第一隻時用 */
const path = (t: number, s: number): [number, number, number] => [
  Math.sin(t * 0.43 + s * 5) * 1.1 + Math.sin(t * 1.21 + s * 11) * 0.28,
  0.75 + Math.sin(t * 0.67 + s * 7) * 0.3 + Math.sin(t * 5.3 + s * 3) * 0.045,
  Math.cos(t * 0.37 + s * 9) * 1.1 + Math.sin(t * 1.47 + s * 2) * 0.28,
];
const GLSL_PATH = `vec3 path(float t, float s) { return vec3(sin(t*0.43+s*5.)*1.1+sin(t*1.21+s*11.)*0.28, 0.75+sin(t*0.67+s*7.)*0.3+sin(t*5.3+s*3.)*0.045, cos(t*0.37+s*9.)*1.1+sin(t*1.47+s*2.)*0.28); }`;

/** 花叢：蝴蝶繞著飛 */
function flowers(seed: number) {
  let s = seed; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647), out: Bit[] = [], C = ['#f4a7c3', '#f7d34a', '#ffffff', '#c58be0', '#f08a4b'];
  for (let i = 0; i < 46; i++) {
    const a = rnd() * 6.283, d = Math.sqrt(rnd()) * 150, x = Math.cos(a) * d, z = Math.sin(a) * d, h = 18 + rnd() * 26, c = C[Math.floor(rnd() * C.length)];
    out.push({ g: 'cap', p: [x, h / 2 - 3, z], s: [0.5, h / 4 + 1, 0.5], c: '#5d9a3c', seg: 5 }, { p: [x, h, z], s: [3.4, 1.7, 3.4], c, seg: 8 }, { p: [x, h + 1.2, z], s: [1.2, 0.9, 1.2], c: '#e9a92e', seg: 6 }, { p: [x + 3, h * 0.45, z], s: [4.4, 0.8, 1.8], r: [0, a, 0.5], c: '#6fae48', seg: 6 });
  }
  return clay(out);
}

export function Butterflies() {
  const { group, wings, u, spots, home0, beds } = useMemo(() => {
    const H = critterHomes().butterfly, spots: Array<[number, number]> = [[H.x, H.z], ...BUTTERFLY_SPOTS], n = spots.length * PER_SPOT;
    const g = wingGeometry(), home = new Float32Array(n * 4), size = new Float32Array(n * 2), a = new Float32Array(n * 3), b = new Float32Array(n * 3), c = new Float32Array(n * 3), k = new THREE.Color();
    const hash = (v: number) => { const q = Math.sin(v * 91.7 + 1.3) * 43758.5453; return q - Math.floor(q); };
    for (let i = 0; i < n; i++) {
      const [sx, sz] = spots[Math.floor(i / PER_SPOT)], kind = KINDS[i % PER_SPOT], r = i ? 1.6 * Math.sqrt(hash(i)) : 0, th = hash(i + 0.5) * 6.283, x = sx + Math.cos(th) * r, z = sz + Math.sin(th) * r;
      home.set([x * M, surfaceY(x, z), z * M, hash(i + 7) * 6], i * 4); size.set([kind[5] * 0.005 * M, kind[4]], i * 2);
      [[a, 1], [b, 2], [c, 3]].forEach(([arr, j]) => { k.set(kind[j as number] as string); (arr as Float32Array).set([k.r, k.g, k.b], i * 3); });
    }
    g.setAttribute('aHome', new THREE.InstancedBufferAttribute(home, 4)); g.setAttribute('aSize', new THREE.InstancedBufferAttribute(size, 2));
    g.setAttribute('aA', new THREE.InstancedBufferAttribute(a, 3)); g.setAttribute('aB', new THREE.InstancedBufferAttribute(b, 3)); g.setAttribute('aC', new THREE.InstancedBufferAttribute(c, 3));
    g.instanceCount = n;
    const u = { uT: { value: 0 }, uShow: { value: 0 } };
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.7, side: THREE.DoubleSide });
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
attribute float aEdge, aPart; attribute vec4 aHome; attribute vec2 aSize; attribute vec3 aA, aB, aC;
uniform float uT, uShow; varying vec3 vA, vB, vC; varying vec4 vW; varying float vK;
${GLSL_PATH}
mat3 frame(out float ang) {
  float s = aHome.w; vec3 d = path(uT + 0.05, s) - path(uT, s); vec2 h = normalize(d.xz + 1e-5);
  float beat = sin(uT * (15. + s) + s * 9.), rest = smoothstep(0.35, 0.8, sin(uT * 0.8 + s * 4.));
  ang = aPart == 0. ? 0. : sign(aPart) * mix(0.35 + beat * 0.95, 0.25, rest * 0.85);
  float c = cos(ang), n = sin(ang);
  return mat3(h.y, 0., -h.x, 0., 1., 0., h.x, 0., h.y) * mat3(c, n, 0., -n, c, 0., 0., 0., 1.);
}`)
        .replace('#include <beginnormal_vertex>', 'float ang; mat3 fr = frame(ang); vec3 objectNormal = fr * normal;')
        .replace('#include <begin_vertex>', `vec3 transformed = aHome.xyz + path(uT, aHome.w) * ${M.toFixed(4)} + fr * position * aSize.x * uShow;
  vA = aA; vB = aB; vC = aC; vW = vec4(abs(position.x), position.z, aEdge, abs(aPart)); vK = aSize.y;`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vA, vB, vC; varying vec4 vW; varying float vK;')
        .replace('#include <color_fragment>', `
  vec3 col = vA; float x = vW.x, z = vW.y, e = vW.z, k = vK, an = atan(z, x + 0.05);
  float rim = smoothstep(0.8, 0.9, e), fore = vW.w < 1.5 ? 1. : 0.;
  if (vW.w < 0.5) col = vec3(0.03, 0.025, 0.025);
  else if (k < 0.5) col = mix(col, vB, rim * mix(0.25, smoothstep(0.55, 0.8, x), fore));
  else if (k < 1.5) col = mix(col, vC, smoothstep(0.11, 0.085, abs(x - 0.47 - z * 0.3)) * (1. - rim));
  else if (k < 2.5) col = mix(col, vC, max(smoothstep(0.2, 0.5, sin(an * 15.)) * smoothstep(0.62, 0.5, e) * step(0.12, x), smoothstep(0.55, 0.75, sin(an * 24.)) * smoothstep(0.05, 0.03, abs(e - 0.8))));
  else if (k < 3.5) { col = mix(col, vB, max(rim, max(smoothstep(0.86, 0.95, sin(an * 17.)) * 0.9, fore * smoothstep(0.66, 0.72, x)))); col = mix(col, vC, max(fore * smoothstep(0.05, 0.03, abs(x - 0.78)) * step(0.25, z), step(0.7, sin(an * 34.)) * smoothstep(0.035, 0.02, abs(e - 0.92)))); }
  else if (k < 4.5) { if (fore > 0.5) col = mix(vB, vA, 0.35); col = mix(col, vB, rim * 0.8); vec2 c1 = fore > 0.5 ? vec2(0.7, 0.3) : vec2(0.5, -0.42); float d = length(vec2(x, z) - c1); col = mix(col, vC, smoothstep(0.17, 0.14, d)); col = mix(col, vec3(0.02), smoothstep(0.11, 0.09, d)); col = mix(col, vec3(0.75, 0.85, 1.), smoothstep(0.045, 0.03, length(vec2(x, z) - c1 - vec2(-0.02, 0.03)))); }
  else if (k < 5.5) { col = mix(vA, vB, smoothstep(0.35, 0.75, e)); col = mix(col, vC, step(0.75, sin(an * 26.)) * smoothstep(0.05, 0.03, abs(e - 0.84))); }
  else if (k < 6.5) { if (fore < 0.5) col = mix(col, vC, smoothstep(0.12, 0.07, abs(e - 0.5)) * smoothstep(-0.5, 0.1, sin(an * 20.))); else col = mix(col, vC, 0.25 * smoothstep(0.3, 0.9, sin(an * 26.)) * smoothstep(0.4, 0.9, e)); }
  else { col = mix(vA, vB, smoothstep(0.3, 0.9, e)); if (fore < 0.5) col = mix(col, vC, smoothstep(0.35, 0.1, abs(e - 0.45)) * 0.7); }
  diffuseColor.rgb = col;`);
    };
    const wings = new THREE.Mesh(g, mat); wings.frustumCulled = false;
    const group = new THREE.Group(); group.add(wings); group.visible = false;
    const beds: Array<THREE.Mesh | null> = spots.map(() => null);
    return { group, wings, u, spots, home0: new THREE.Vector3(home[0], home[1], home[2]), beds };
  }, []);
  const s0 = useMemo(() => ((wings.geometry.getAttribute('aHome') as THREE.BufferAttribute).getW(0)), [wings]);
  const bedMat = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), []);

  useFrame(({ clock, camera }, dt) => {
    const t = clock.elapsedTime, here = animalsAt(live.hour).includes('butterfly');
    u.uT.value = t;
    u.uShow.value = THREE.MathUtils.damp(u.uShow.value, here ? 1 : 0, 2.2, Math.min(dt, 0.1));
    const p = path(t, s0);
    group.updateWorldMatrix(true, false);
    group.localToWorld(live.animalPos.butterfly.set(home0.x + p[0] * M, home0.y + p[1] * M, home0.z + p[2] * M));
    let near = Infinity;
    spots.forEach(([x, z], i) => {
      const d = Math.hypot(camera.position.x - x * M, camera.position.y - live.floatY - surfaceY(x, z), camera.position.z - z * M);
      near = Math.min(near, d);
      if (d < 18 && !beds[i]) { const m = (beds[i] = new THREE.Mesh(flowers(i * 77 + 5), bedMat)); m.position.set(x * M, surfaceY(x, z), z * M); group.add(m); }
      if (beds[i]) beds[i]!.visible = d < 18;
    });
    group.visible = near < 18 || store.get().follow === 'butterfly';
    wings.visible = u.uShow.value > 0.01 && (near < 9 || store.get().follow === 'butterfly');
  }, -1);
  return <primitive object={group} />;
}
