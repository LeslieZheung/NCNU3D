// 圖書館機車停車場與轉角空地（2026-12-23 使用者：「圖書館旁 管院正門口那個機車停車場怪怪的，檢視街景重劃」）。
// 照 2026/10 路面環景、2026/12 空中環景、遊客照片：轉角是一片舊石板空地（沿車道、大學路鋪小石磚），西邊一道洗石子花台矮牆，
// 牆腳是共享電動滑板車的白框停車位；機車停在牆後面高一階的樹林裡，從車道旁的缺口進去。往南一條步道接到圖書館前的廣場。
// 地面整片同一個高度、同一個 mesh，花樣由著色器照位置畫——不疊鋪面，不會互相穿插，也不會有鋸齒邊。
import { useMemo } from 'react';
import * as THREE from 'three';
import { CLAY, M } from '../lib/config';
import type { P2 } from '../lib/geo';
import { capPoly, quad } from './buildingGeometry';
import { getGrid, groundY } from './grid';
import { LIB_MOTO_UP } from './parking';
import { makeProps, PropMeshes } from './propsKit';
import { LIB_MOTO, libMotoAt } from './spotsHidden';
import { signPlane, signTexture } from './TeachCourt';

type V = [number, number, number?]; // a、b（公尺）、比空地高多少（場景單位）
/** 鋪面種類：0 大石板、1 小石磚、2 植草磚、3 機車格 */
const PIECES: Array<{ z: number; q: V[] }> = [
  { z: 0, q: [[0, 1.6], [0, 14.2], [11.5, 14.2], [11.5, 1.6]] },
  { z: 1, q: [[0, -1.8], [0, 1.6], [14, 1.6], [14, -1.45]] },
  { z: 1, q: [[11.5, 1.6], [11.5, 35], [14, 35], [14, 1.6]] },
  { z: 0, q: [[0, 14.2], [0, 35.1], [5, 35.1], [5, 14.2]] },
  { z: 1, q: [[5, 32.4], [5, 35], [11.5, 35], [11.5, 32.4]] },
  { z: 1, q: [[14, 7.4], [14, 9.2], [19, 9.2], [19, 7.4]] },
  { z: 2, q: [[-34, -2.75], [-34, -0.2], [-6.9, -0.1], [-6.9, -2.1]] },
  { z: 2, q: [[-4.5, -2], [-4.5, 0], [0, 0], [0, -1.8]] },
  { z: 0, q: [[-6.9, -2.1], [-6.9, -0.1], [-4.5, 0], [-4.5, -2]] },
  { z: 0, q: [[-6.9, -0.1], [-7, 1.7, 1], [-4.4, 1.7, 1], [-4.5, 0]] },
  { z: 3, q: [[-8, 1.7, 1], [-8, 16.4, 1], [-2, 16.4, 1], [-2, 1.7, 1]] },
  { z: 0, q: [[-2, 14.2, 1], [-2, 16.4, 1], [0, 16.4], [0, 14.2]] },
];
/** 花台：外牆、北邊短牆、內牆（繞一個小彎），裡面填土種草 */
const POCKET: P2[] = [[-1.95, 14], [-1.95, 1.9], [-3.3, 1.9], [-4, 1.35], [-4.35, 0.6], [-4.35, 0.15]];
const TOP = 0.03, WALL = 0.155;

export const libMotoY = () => (groundY(getGrid(), ...libMotoAt(-4, 6)) ?? 0) + TOP;

function ground() {
  const pos: number[] = [], uv: number[] = [], zone: number[] = [], y = libMotoY();
  const put = (p: V, z: number, yy?: number) => { const [x, w] = libMotoAt(p[0], p[1]); pos.push(x * M, yy ?? y + (p[2] ?? 0) * LIB_MOTO_UP, w * M); uv.push(p[0], p[1]); zone.push(z); };
  for (const { z, q } of PIECES) {
    for (const i of [0, 1, 2, 0, 2, 3]) put(q[i], z);
    // 四邊往下包一點，邊緣是直直一刀，不會露出底下的草
    q.forEach((p, i) => { const r = q[(i + 1) % 4]; put(p, z); put(p, z, y - 0.12); put(r, z, y - 0.12); put(p, z); put(r, z, y - 0.12); put(r, z); });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aUV', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aZone', new THREE.Float32BufferAttribute(zone, 1));
  g.computeVertexNormals();
  return g;
}

function groundMaterial() {
  const mat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', ...CLAY, side: THREE.DoubleSide });
  const v3 = (h: string) => { const c = new THREE.Color(h); return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`; };
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aUV;\nattribute float aZone;\nvarying vec2 vP;\nvarying float vZ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = aUV;\nvZ = aZone;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec2 vP;
varying float vZ;
float h2(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 437.5); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
// 一格格的縫（x）與每格深淺（y）；看遠了自動淡掉，不會閃
vec2 grid2(vec2 p, vec2 s, float w, float px) { vec2 q = p / s; q.x += 0.5 * mod(floor(q.y), 2.0) * step(s.x, 0.99); vec2 e = (0.5 - abs(fract(q) - 0.5)) * s; float m = min(s.x, s.y);
  return vec2((1.0 - smoothstep(w, w + px, min(e.x, e.y))) * (1.0 - smoothstep(m * 0.25, m * 0.7, px)), (h2(floor(q)) - 0.5) * (1.0 - smoothstep(m * 0.4, m, px))); }
float bar(float d, float w, float px) { return 1.0 - smoothstep(w, w + px, abs(d)); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  float px = max(fwidth(vP.x), fwidth(vP.y)), n = vn(vP * 0.45) * 0.6 + vn(vP * 1.7) * 0.4;
  vec3 c;
  if (vZ < 0.5) { vec2 g = grid2(vP, vec2(2.9, 2.35), 0.03, px); c = mix(${v3('#B9B2A6')}, ${v3('#D3CCC0')}, n) * (1.0 + g.y * 0.07 - g.x * 0.22); }
  else if (vZ < 1.5) { vec2 g = grid2(vP, vec2(0.62, 0.31), 0.018, px); c = mix(${v3('#B8A892')}, ${v3('#D0C2AE')}, n) * (1.0 + g.y * 0.14 - g.x * 0.2); }
  else if (vZ < 2.5) { vec2 g = grid2(vP, vec2(0.6, 0.4), 0.06, px); c = mix(mix(${v3('#B9B3A2')}, ${v3('#9DAE78')}, smoothstep(0.35, 0.75, n)) * (1.0 + g.y * 0.1), ${v3('#86A85E')}, g.x * 0.7); }
  else {
    c = mix(${v3('#A9A297')}, ${v3('#C2BBAF')}, n);
    float rows = step(-4.3, vP.x) + step(vP.x, -5.8), t = abs(fract(vP.y) - 0.5) - 0.5;
    float line = max(max(bar(vP.x + 4.3, 0.05, px), bar(vP.x + 5.8, 0.05, px)), rows * bar(t, 0.04, px) * (1.0 - smoothstep(0.3, 0.8, px)));
    c = mix(c, ${v3('#F2EFE8')}, line * step(2.0, vP.y) * 0.85);
  }
  // 共享電動滑板車的白框（牆腳下）
  if (vZ < 0.5 && vP.x > 0.0 && vP.y < 13.5) { vec2 d = abs(vP - vec2(1.35, 7.6)) - vec2(1.05, 4.5); c = mix(c, ${v3('#F6F3EC')}, bar(max(d.x, d.y), 0.07, px)); }
  diffuseColor.rgb = c;
}`);
  };
  mat.customProgramCacheKey = () => 'lib-moto';
  return mat;
}

const COLORS = { wall: '#B8B1A5', cap: '#CFC8BC', soil: '#7FB24C', shrub: '#5E9A41', dark: '#33363B', teal: '#6FC4DC', red: '#C9473F', white: '#F4F3EF', hyd: '#B4473E', board: '#3A3532', post: '#8C8F94', bollard: '#E8E5DD' };

function build() {
  const S = makeProps(COLORS), y = libMotoY(), k = S.at(LIB_MOTO.O, LIB_MOTO.deg, y), signs: Array<{ geo: THREE.BufferGeometry; tex: THREE.Texture }> = [];
  /** 沿一條線的矮牆：洗石子牆身、淺色壓頂 */
  const wall = (pts: P2[], w: number, h: number, y0 = -0.1) => {
    for (let i = 1; i < pts.length; i++) {
      const [p, q] = [pts[i - 1], pts[i]], L = Math.hypot(q[0] - p[0], q[1] - p[1]), e: P2 = [(q[0] - p[0]) / L, (q[1] - p[1]) / L], x = w / 2;
      const c = (s: number, o: number): P2 => [(s < 0 ? p[0] - e[0] * x : q[0] + e[0] * x) - e[1] * o, (s < 0 ? p[1] - e[1] * x : q[1] + e[1] * x) + e[0] * o];
      const ring = (o: number) => [c(-1, -o), c(1, -o), c(1, o), c(-1, o)];
      const side = (m: 'wall' | 'cap', o: number, lo: number, hi: number) => { const r = ring(o); r.forEach((u, j) => { const v = r[(j + 1) % 4], n = [v[1] - u[1], -(v[0] - u[0])], l = Math.hypot(n[0], n[1]), a = k.at(0, 0, 0), b = k.at(n[0] / l, n[1] / l, 0); quad(S.A(m), [k.at(u[0], u[1], y + lo), k.at(v[0], v[1], y + lo), k.at(v[0], v[1], y + hi), k.at(u[0], u[1], y + hi)], [(b[0] - a[0]) / M, 0, (b[2] - a[2]) / M]); }); };
      side('wall', x, y0, h - 0.018); side('cap', x + 0.03, h - 0.018, h);
      const t = ring(x + 0.03).map((u) => k.at(u[0], u[1], y + h)); quad(S.A('cap'), [t[0], t[3], t[2], t[1]], [0, 1, 0]);
    }
  };
  // 花台：外牆高、內牆比機車格高一點；裡面的草幾乎跟牆頂齊
  wall([[-0.18, 14.03], [-0.18, 0.17], [-4.35, 0.17]], 0.34, WALL);
  wall(POCKET, 0.22, WALL - 0.012); wall([[-1.95, 14.03], [-0.18, 14.03]], 0.3, WALL);
  capPoly(S.A('soil'), [[-0.2, 0.2], [-0.2, 14], ...POCKET.slice(0, -1), [-4.3, 0.2]].map(([a, b]) => { const p = libMotoAt(a, b); return [p[0] * M, p[1] * M] as P2; }), y + WALL - 0.022);
  // 樹林草地的擋牆：機車格西側、南側；沿車道那一道，東端轉一個圓角
  wall([[-34, 0], [-7.2, 0.05], [-7.35, 0.9], [-7.75, 1.5], [-8.1, 1.9], [-8.1, 16.5], [-0.2, 16.5]], 0.26, LIB_MOTO_UP + 0.055);
  // 往圖書館的步道西側矮牆，到廣場北緣往西轉
  wall([[-0.2, 16.5], [-0.2, 34.6], [-10, 34.4]], 0.26, 0.085);
  // 台灣肖楠那塊長花台：四周矮緣石
  wall([[5.15, 14.4], [5.15, 32.1], [8.9, 32.1], [8.9, 14.4], [5.15, 14.4]], 0.26, 0.055);
  // 共享電動滑板車：車頭朝牆，一台台斜斜靠著腳架；北端白色站牌
  for (let i = 0; i < 9; i++) {
    const b = 3.9 + i * 0.92 + ((i * 37) % 5) * 0.03, f = 0.62, r = 1.95;
    k.bx('dark', [f + 0.14, r - 0.1, b - 0.09, b + 0.09], 0.018, 0.03); k.bx('red', [1.1, 1.42, b - 0.095, b + 0.095], 0.02, 0.028);
    for (const a of [f, r]) k.rod('dark', [a, b - 0.05, 0.019], [a, b + 0.05, 0.019], 0.019, 8);
    k.rod('dark', [f + 0.03, b, 0.03], [f + 0.13, b, 0.075], 0.007); k.rod('teal', [f + 0.13, b, 0.075], [f + 0.27, b, 0.165], 0.0085); k.rod('dark', [f + 0.27, b, 0.165], [f + 0.3, b, 0.185], 0.01);
    k.rod('dark', [f + 0.3, b - 0.27, 0.185], [f + 0.3, b + 0.27, 0.185], 0.006);
    k.rod('dark', [r - 0.1, b, 0.03], [r + 0.12, b, 0.052], 0.008);
  }
  k.bx('white', [0.95, 1.6, 2.35, 2.75], 0, 0.008); k.bx('white', [1.02, 1.5, 2.5, 2.6], 0.008, 0.235); k.bx('white', [0.92, 1.5, 2.46, 2.64], 0.235, 0.25);
  signs.push({ geo: signPlane(k, 1.26, 2.48, 0.195, 'N', 0.044, 0.014), tex: signTexture('圖書館站', [], ['#3C4046', '#3C4046', '#3C4046'], 640, 200) });
  // 大學路旁：圖書館的黑色指示牌（2026/10 環景看得到字）、消防栓、短柱
  for (const b of [1.7, 3.7]) k.bx('board', [16.45, 16.57, b - 0.06, b + 0.06], -0.06, 0.2);
  k.bx('board', [16.46, 16.56, 1.7, 3.7], 0.09, 0.2);
  for (const [o, d] of [[16.6, 'E'], [16.42, 'W']] as const) signs.push({ geo: signPlane(k, o, 2.7, 0.15, d, 0.186, 0.036), tex: signTexture('圖書資訊暨多功能大樓', [], ['#F6F2E8', '#F2EEE4', '#D9D2C2'], 1300, 250) });
  k.rod('hyd', [14.7, 6.3, -0.04], [14.7, 6.3, 0.1], 0.02, 10); k.ball('hyd', [14.7, 6.3, 0.105], 0.023); k.rod('hyd', [14.7, 6.05, 0.066], [14.7, 6.55, 0.066], 0.011, 8);
  for (const b of [15, 21, 27]) k.rod('bollard', [17.6, b, -0.05], [17.6, b, 0.07], 0.01, 8);
  // 花台東北角、草地邊的矮灌木
  for (const [a, b, r] of [[-1.05, 1, 0.09], [-2.6, 1, 0.075], [-1.05, 12.6, 0.085], [-9.4, 0.95, 0.085], [-10.8, 1, 0.1], [-12.4, 0.95, 0.08]] as P3[]) k.ball('shrub', [a, b, WALL - 0.02 + r * 0.3], r, 0.75);
  return { parts: S.parts(), signs };
}
type P3 = [number, number, number];

export function LibMoto() {
  const { geo, mat, props, signs } = useMemo(() => { const b = build(); return { geo: ground(), mat: groundMaterial(), props: b.parts, signs: b.signs.map((s) => ({ geo: s.geo, mat: new THREE.MeshStandardMaterial({ map: s.tex, transparent: true, ...CLAY }) })) }; }, []);
  const get = useMemo(() => () => props, [props]);
  return (
    <group>
      <mesh geometry={geo} material={mat} receiveShadow />
      <PropMeshes build={get} />
      {signs.map((s, i) => <mesh key={i} geometry={s.geo} material={s.mat} receiveShadow />)}
    </group>
  );
}
