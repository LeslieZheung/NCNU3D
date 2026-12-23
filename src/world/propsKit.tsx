// 小場景共用：用大樓那套零件（campusKit）蓋小東西，但顏色自己訂。顏色寫在頂點上，一個小場景只有一兩個 mesh。
import { useMemo } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CLAY } from '../lib/config';
import type { P2 } from '../lib/geo';
import { Acc, tube, type MatKey, type V3 } from './buildingGeometry';
import { frame, makeKit, type Box } from './campusKit';
import { getGrid, groundY } from './grid';

export interface PropPart { geo: THREE.BufferGeometry; color: string; shiny: boolean }

export function makeProps<C extends string>(colors: Record<C, string>, shiny: NoInfer<C>[] = []) {
  const g = getGrid(), accs = new Map<string, Acc>();
  const A = (k: C): Acc => { let a = accs.get(k); if (!a) { a = new Acc(); a.b = -1; accs.set(k, a); } return a; };
  const gy = (x: number, z: number) => groundY(g, x, z) ?? 0;
  /** 以 O 為原點、a 軸轉 deg 度的一組零件；材質名稱用自己的顏色 */
  const at = (O: P2, deg: number, baseY = gy(O[0], O[1]), foot = 0.3) => {
    const K = makeKit({ A: A as unknown as (k: MatKey) => Acc, window: () => {}, door: () => {}, baseY, footY: baseY - foot }, frame(O, deg));
    const k = (c: C) => c as unknown as MatKey;
    return {
      ...K, baseY,
      /** 方塊：局部範圍（公尺）、離基準面的高度（場景單位） */
      bx: (c: C, b: Box, y0: number, y1: number) => K.wallBlock(k(c), b, 'N', 0, b[1] - b[0], b[2] - b[3], 0, baseY + y0, baseY + y1, 0),
      fc: (c: C, b: Box, side: 'N' | 'S' | 'E' | 'W', s0: number, s1: number, o: number, y0: number, y1: number) => K.face(k(c), b, side, s0, s1, o, baseY + y0, baseY + y1),
      rod: (c: C, p: [number, number, number], q: [number, number, number], r: number, seg = 6) => tube(A(c), K.at(p[0], p[1], baseY + p[2]) as V3, K.at(q[0], q[1], baseY + q[2]) as V3, r, r, seg),
      /** 兩頭粗細不同的圓柱、圓錐（半徑用場景單位） */
      rod2: (c: C, p: [number, number, number], q: [number, number, number], r0: number, r1: number, seg = 18) => tube(A(c), K.at(p[0], p[1], baseY + p[2]) as V3, K.at(q[0], q[1], baseY + q[2]) as V3, r0, r1, seg),
      /** 圓圓的一團樹葉：中心、半徑（場景單位），上下扁一點 */
      ball: (c: C, p: [number, number, number], r: number, flat = 0.82) => {
        const N = 5, q = (i: number): [number, number] => { const t = -Math.PI / 2 + (Math.PI * i) / N; return [Math.max(0.001, Math.cos(t) * r), Math.sin(t) * r * flat]; };
        for (let i = 0; i < N; i++) { const [r0, y0] = q(i), [r1, y1] = q(i + 1); tube(A(c), K.at(p[0], p[1], baseY + p[2] + y0) as V3, K.at(p[0], p[1], baseY + p[2] + y1) as V3, r0, r1, 10); }
      },
      /** 這一點的地面離基準面多高 */
      gr: (a: number, b: number) => gy(...K.kAt(a, b)) - baseY,
    };
  };
  const parts = (): PropPart[] => [...accs].map(([k, a]) => ({ geo: a.geometry(), color: colors[k as C], shiny: shiny.includes(k as C) }));
  return { A, at, gy, parts };
}

/** 同一種材質的顏色寫進頂點、合成一個 mesh（以前一種顏色一個 mesh，一個小場景就多十幾次繪圖） */
function merged(parts: PropPart[]): THREE.BufferGeometry | null {
  const list = parts.filter((p) => p.geo.getAttribute('position').count > 0);
  if (!list.length) return null;
  const c = new THREE.Color();
  for (const p of list) {
    c.set(p.color);
    const n = p.geo.getAttribute('position').count, col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
    p.geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  }
  const geo = mergeGeometries(list.map((p) => p.geo), false);
  list.forEach((p) => p.geo.dispose());
  return geo;
}

export function PropMeshes({ build }: { build: () => PropPart[] }) {
  const list = useMemo(() => {
    const parts = build();
    return [
      { geo: merged(parts.filter((p) => !p.shiny)), mat: new THREE.MeshStandardMaterial({ vertexColors: true, ...CLAY }) },
      { geo: merged(parts.filter((p) => p.shiny)), mat: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.22, metalness: 0.75, envMapIntensity: 1.2, side: THREE.DoubleSide }) },
    ];
  }, [build]);
  return <group>{list.map((p, i) => p.geo && <mesh key={i} geometry={p.geo} material={p.mat} castShadow receiveShadow />)}</group>;
}
