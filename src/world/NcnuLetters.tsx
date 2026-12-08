// 暨大打卡點「I ♥ NCNU」立體大字：放在校園中央的大草原上（OSM「大草原」），
// 字面朝向圖資大樓：從圖書館這側看出去，字是正的（2026-12-08 使用者：「應該是從圖書館這側看出去會看到 NCNU，樹木在右邊」）。
// 顏色照 2026 年的照片（暨大官網新聞〈2026 HLU年會暨WURI排名發布〉）：I 奶白、♥ 紅、N 粉橘、C 天藍、N 綠、U 奶白。
// 字形自己用 Shape 畫（不載入字型檔），擠出後加圓角倒邊＝軟陶玩具字。微縮模型裡比實物放大約 3 倍才看得到。

import { useMemo } from 'react';
import * as THREE from 'three';
import { campus } from '../data/types';
import { CLAY, M } from '../lib/config';
import { centroid } from '../lib/geo';
import { getGrid, groundY } from './grid';

/** 字高（場景單位）與筆畫粗細 */
const H = 0.7;
const W = 0.19;
const DEPTH = 0.15;
const GAP = 0.09;

function shapeI() {
  const s = new THREE.Shape();
  s.moveTo(0, 0); s.lineTo(W * 1.1, 0); s.lineTo(W * 1.1, H); s.lineTo(0, H); s.closePath();
  return { shape: s, w: W * 1.1 };
}
function shapeN() {
  const w = H * 0.8, e = H * 0.36;
  const s = new THREE.Shape();
  s.moveTo(0, 0); s.lineTo(W, 0); s.lineTo(W, H - e); s.lineTo(w - W, 0); s.lineTo(w, 0);
  s.lineTo(w, H); s.lineTo(w - W, H); s.lineTo(w - W, e); s.lineTo(W, H); s.lineTo(0, H); s.closePath();
  return { shape: s, w };
}
function shapeC() {
  const ro = H / 2, ri = ro - W, a0 = 0.72, a1 = Math.PI * 2 - 0.72;
  const s = new THREE.Shape();
  s.absarc(ro, ro, ro, a0, a1, false);
  s.absarc(ro, ro, ri, a1, a0, true);
  s.closePath();
  return { shape: s, w: ro * 2 };
}
function shapeU() {
  const w = H * 0.74, r = w / 2;
  const s = new THREE.Shape();
  s.moveTo(0, H); s.lineTo(0, r);
  s.absarc(r, r, r, Math.PI, Math.PI * 2, false);
  s.lineTo(w, H); s.lineTo(w - W, H); s.lineTo(w - W, r);
  s.absarc(r, r, r - W, 0, -Math.PI, true);
  s.lineTo(W, H); s.closePath();
  return { shape: s, w };
}
function shapeHeart() {
  const k = H * 0.5;
  const s = new THREE.Shape();
  s.moveTo(k, 0);
  s.bezierCurveTo(k * 0.45, k * 0.45, -k * 0.05, k * 0.9, 0, k * 1.38);
  s.bezierCurveTo(k * 0.05, k * 1.85, k * 0.58, k * 2.05, k, k * 1.62);
  s.bezierCurveTo(k * 1.42, k * 2.05, k * 1.95, k * 1.85, k * 2, k * 1.38);
  s.bezierCurveTo(k * 2.05, k * 0.9, k * 1.55, k * 0.45, k, 0);
  return { shape: s, w: k * 2 };
}

const LETTERS: Array<{ make: () => { shape: THREE.Shape; w: number }; color: string }> = [
  { make: shapeI, color: '#F4F1EA' },
  { make: shapeHeart, color: '#E5383B' },
  { make: shapeN, color: '#F6BFAE' },
  { make: shapeC, color: '#4FA3E3' },
  { make: shapeN, color: '#5DBB4C' },
  { make: shapeU, color: '#F3EEDF' },
];

/** 打卡點的位置（公尺座標）與朝向（rotation.y：字面＝局部 +z 轉到這個方向）。樹木避開、標籤也用這個 */
export function ncnuSpot(): { x: number; z: number; yaw: number } | null {
  const lawn = campus.areas.find((a) => a.name === '大草原');
  if (!lawn) return null;
  const [x, z] = centroid(lawn.poly);
  // 從圖書館這側看出去要讀得到「I ♥ NCNU」→ 字面朝圖資大樓（大約西北西）
  const lib = campus.buildings.find((b) => b.name === '圖書資訊大樓');
  if (!lib) return { x, z, yaw: Math.atan2(-0.67, -0.74) };
  const [lx, lz] = centroid(lib.poly);
  return { x, z, yaw: Math.atan2(lx - x, lz - z) };
}

/**
 * 字旁邊那棵超大的樹（2026-12-08 使用者附照片：大草原上 NCNU 旁邊一棵超大樹，是特色）：
 * 從圖書館這側站在字前面看，樹在字的右邊（U 那一端）再往外、稍微後面一點。公尺座標。
 */
export function giantTreeSpot(): { x: number; z: number } | null {
  const s = ncnuSpot();
  if (!s) return null;
  const rx = Math.cos(s.yaw), rz = -Math.sin(s.yaw); // 字排列的方向（I → U）
  const fx = Math.sin(s.yaw), fz = Math.cos(s.yaw); // 字面朝向
  return { x: s.x + rx * 34 - fx * 3, z: s.z + rz * 34 - fz * 3 };
}

export function NcnuLetters() {
  const items = useMemo(() => {
    const spot = ncnuSpot();
    if (!spot) return null;
    const g = getGrid();
    const cx = spot.x, cz = spot.z;
    // 字排列的方向（局部 +x 轉到世界）：(cos yaw, -sin yaw)
    const rx = Math.cos(spot.yaw), rz = -Math.sin(spot.yaw);
    const built = LETTERS.map((l) => {
      const { shape, w } = l.make();
      const geo = new THREE.ExtrudeGeometry(shape, {
        depth: DEPTH, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.035, bevelSegments: 4, curveSegments: 18,
      });
      geo.translate(0, 0, -DEPTH / 2);
      return { geo, w, mat: new THREE.MeshStandardMaterial({ color: l.color, ...CLAY }) };
    });
    const total = built.reduce((s, b) => s + b.w, 0) + GAP * (built.length - 1) + GAP * 0.6; // 愛心前後多留一點
    let x = -total / 2;
    const out = built.map((b, i) => {
      const at = x;
      x += b.w + GAP + (i === 0 ? GAP * 0.6 : 0);
      const lx = at + b.w / 2;
      const wx = cx * M + rx * lx, wz = cz * M + rz * lx;
      const gy = groundY(g, wx / M, wz / M) ?? 0;
      return { ...b, pos: [wx, gy - 0.02, wz] as [number, number, number], offX: -b.w / 2, yaw: spot.yaw + (i % 2 ? 1 : -1) * 0.05 };
    });
    return out;
  }, []);
  if (!items) return null;
  return (
    <group>
      {items.map((it, i) => (
        <group key={i} position={it.pos} rotation={[0, it.yaw, 0]}>
          <mesh geometry={it.geo} material={it.mat} position={[it.offX, 0, 0]} castShadow receiveShadow userData={{ jelly: 'ncnu' }} />
        </group>
      ))}
    </group>
  );
}
