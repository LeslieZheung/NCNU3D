// 星空廣場（2026-12-08 使用者：學生活動中心旁的半弧形廣場）。2026-12-22 改照國土測繪正射影像：
//  - 外面一大圈灰色鋪面，東南邊斜斜切掉一段；往裡一道弧形草坡（西南邊厚、兩端收尖）
//  - 再往裡是灰褐色鋪面，圓心偏東北：一圈米色石材、中間小圓舞台；北邊一道斜斜的石階進來
//  - 四周一整圈濃密的樹（grid.ts 的樹列）；「星空」：外緣一圈小地燈，晚上會亮
import { useFrame } from '@react-three/fiber';
import { useMemo } from 'react';
import * as THREE from 'three';
import { CLAY, M } from '../lib/config';
import { type P2 } from '../lib/geo';
import { drapePad } from './AreaPads';
import { Acc, tube, type V3 } from './buildingGeometry';
import { getGrid, groundY } from './grid';
import { skyNow } from './skyNow';
import { STAR_PLAZA } from './spotsHidden';

const K = M * 1.6;
const COLORS = { pave: '#A8A49C', lawn: '#7FBF5A', curb: '#E9E4D8', inner: '#A3968A', ring: '#DCC6A4', stage: '#B7AFA2', step: '#D6D0C4', post: '#4C5358' };
/** 東南邊切掉的那條線：經過 P、方向 D，切掉線的東南側 */
const CP: P2 = [-235.3, 242.6], CD: P2 = [0.743, -0.669];

function build() {
  const g = getGrid(), { c, r } = STAR_PLAZA, y0 = groundY(g, c[0], c[1]) ?? 0;
  const A = Object.fromEntries(Object.keys(COLORS).map((k) => [k, new Acc()])) as Record<keyof typeof COLORS, Acc>;
  for (const a of Object.values(A)) a.b = -1;
  const side = (p: P2) => (p[0] - CP[0]) * -CD[1] + (p[1] - CP[1]) * CD[0]; // ＞0＝東南側
  const disc = (o: P2, rad: number): P2[] => Array.from({ length: 60 }, (_, i) => {
    const p: P2 = [o[0] + Math.cos((i / 60) * Math.PI * 2) * rad, o[1] + Math.sin((i / 60) * Math.PI * 2) * rad], s = side(p);
    return s > 0 ? [p[0] + CD[1] * s, p[1] - CD[0] * s] : p;
  });
  const put = (k: keyof typeof COLORS, poly: P2[], lift: number) => drapePad(A[k], poly.map(([x, z]) => [x * M, z * M]), lift, y0);
  put('pave', disc(c, r), 0.05);
  put('curb', disc([-232, 225.9], 12.9), 0.062);
  put('lawn', disc([-232, 225.9], 12.5), 0.074);
  put('curb', disc([-230.9, 224.9], 9.7), 0.086);
  put('inner', disc([-230.9, 224.9], 9.3), 0.098);
  put('ring', disc([-230.1, 224.5], 5.5), 0.11);
  put('stage', disc([-230.1, 224.5], 3.6), 0.122);
  put('ring', disc([-230.1, 224.5], 2.2), 0.134);
  // 北邊的石階：一階一階斜斜往下
  for (let i = 0; i < 9; i++) { const x = -252 + i * 0.55, z = 205.2 + i * 1.05; put('step', [[x, z], [x + 4.2, z - 0.9], [x + 4.35, z - 0.2], [x + 0.15, z + 0.7]], 0.05); }
  const lamps: V3[] = [];
  for (let a = 0; a < 360; a += 20) {
    const x = c[0] + Math.cos((a * Math.PI) / 180) * (r - 0.6), z = c[1] + Math.sin((a * Math.PI) / 180) * (r - 0.6);
    if (side([x, z]) > -0.5) continue;
    const yb = groundY(g, x, z) ?? y0;
    tube(A.post, [x * M, yb, z * M], [x * M, yb + 0.45 * K, z * M], 0.05 * K, 0.05 * K, 6);
    lamps.push([x * M, yb + 0.5 * K, z * M]);
  }
  return { parts: (Object.keys(COLORS) as Array<keyof typeof COLORS>).map((k) => ({ geo: A[k].geometry(), color: COLORS[k] })), lamps };
}

export function StarPlaza() {
  const built = useMemo(build, []);
  const mats = useMemo(() => built.parts.map((p) => new THREE.MeshStandardMaterial({ color: p.color, ...CLAY })), [built]);
  const lampGeo = useMemo(() => new THREE.SphereGeometry(0.09 * K, 10, 8), []);
  const lampMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#FFF3C4', emissive: '#FFD970', emissiveIntensity: 0, ...CLAY }), []);
  useFrame(() => { lampMat.emissiveIntensity = 1.6 * skyNow.night; });
  return (
    <group>
      {built.parts.map((p, i) => <mesh key={i} geometry={p.geo} material={mats[i]} receiveShadow />)}
      {built.lamps.map((l, i) => <mesh key={i} geometry={lampGeo} material={lampMat} position={l} />)}
    </group>
  );
}
