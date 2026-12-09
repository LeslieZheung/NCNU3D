// 圖書館地下室的兩個下沉入口（南、北對稱；資料在 librarySunkenData.ts，坑在 grid.ts 7g 挖好）。
// 街景 2026/10（南端）：鋪面廣場、東側寬階梯往西下到廣場、貼大樓那一面是灰粉紅牆＋玻璃門、四周擋土牆上是綠籬花台。
// 動森風：方塊、圓角感的厚牆、牆頂一排綠籬。

import { useMemo } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CLAY, M } from '../lib/config';
import { getGrid } from './grid';
import { LIB_SUNKEN, LIB_SUNKEN_Y, SUNKEN_COLLAR, wallZ } from './librarySunkenData';

const COLOR: Record<string, string> = {
  floor: '#D9D3C8', // 坑底廣場鋪面
  step: '#CBC6BE', // 階梯
  wall: '#B9B6B0', // 擋土牆（清水模灰）
  deck: '#E2DCD1', // 坑外一圈地坪
  hedge: '#5E9E4A', // 花台綠籬
  rose: '#B87571', // 地下室灰粉紅牆（同 wall:rose）
  glass: '#3E5C76', // 玻璃門
  frame: '#E8E6E1', // 門框
};

export function LibrarySunken() {
  const meshes = useMemo(() => {
    getGrid(); // 確保 7g 已經算好高度
    const parts: Record<string, THREE.BufferGeometry[]> = Object.fromEntries(Object.keys(COLOR).map((k) => [k, []]));
    /** 軸對齊方塊（地圖公尺範圍、場景高度） */
    const box = (k: string, xa: number, za: number, xb: number, zb: number, y0: number, y1: number) => {
      const w = Math.abs(xb - xa), d = Math.abs(zb - za), h = y1 - y0;
      if (w < 0.01 || d < 0.01 || h <= 0) return;
      parts[k].push(new THREE.BoxGeometry(w * M, h, d * M).translate(((xa + xb) / 2) * M, (y0 + y1) / 2, ((za + zb) / 2) * M));
    };
    const C = SUNKEN_COLLAR;
    for (const c of LIB_SUNKEN) {
      const Y = LIB_SUNKEN_Y[c.name];
      if (!Y) continue;
      const { base, floor } = Y;
      const drop = base - floor;
      // 坑貼著大樓那一側：取外牆線往大樓裡面多 1 公尺（被大樓擋住），外側到 out
      const zIn = c.s > 0 ? Math.min(wallZ(c, c.x0), wallZ(c, c.x1)) - 1 : Math.max(wallZ(c, c.x0), wallZ(c, c.x1)) + 1;
      const zo = c.out;
      // 1. 坑底廣場鋪面
      box('floor', c.x0, zIn, c.x1, zo, floor - 0.1, floor + 0.012);
      // 2. 東段寬階梯：往西一階一階下到廣場（最東一階＝原地面）
      const N = 7, sw = (c.x1 - c.stairX) / N;
      for (let i = 0; i < N; i++) box('step', c.stairX + i * sw, zIn, c.x1, zo, floor, floor + ((i + 1) * drop) / N);
      // 階梯中間一道綠籬花台（衛星圖上階梯是一段一段夾著花台的鋸齒）
      const zm = (zIn + zo) / 2;
      for (let i = 1; i < N; i += 2) box('hedge', c.stairX + i * sw + 0.4, zm - 1.6, c.stairX + (i + 1) * sw - 0.4, zm + 1.6, floor + ((i + 1) * drop) / N, floor + ((i + 1) * drop) / N + 0.1);
      // 3. 擋土牆＋外圈地坪（實心到原地面，蓋住地形接回原地面的斜坡）：外側一條、西側一條、東側一條
      const zOut = zo + C * c.s;
      const rings: Array<[number, number, number, number]> = [
        [c.x0 - C, zo, c.x1 + C, zOut],
        [c.x0 - C, zIn, c.x0, zo],
        [c.x1, zIn, c.x1 + C, zo],
      ];
      for (const [xa, za, xb, zb] of rings) {
        box('wall', xa, za, xb, zb, floor - 0.1, base - 0.01);
        box('deck', xa, za, xb, zb, base - 0.01, base + 0.012);
      }
      // 4. 牆頂綠籬花台：沿坑的外緣、西緣（東緣接階梯頂，不擋）
      box('wall', c.x0, zo, c.x1, zo + 1.8 * c.s, base, base + 0.1);
      box('hedge', c.x0 + 0.2, zo + 0.3 * c.s, c.x1 - 0.2, zo + 1.5 * c.s, base + 0.1, base + 0.2);
      box('wall', c.x0 - 1.8, zIn, c.x0, zo, base, base + 0.1);
      box('hedge', c.x0 - 1.5, zIn + 0.3 * c.s, c.x0 - 0.3, zo, base + 0.1, base + 0.2);
      // 5. 地下室外牆（貼著大樓外牆、廣場那一段）：灰粉紅牆面＋三扇玻璃門
      const [[ax, az], [bx, bz]] = c.wall;
      const ang = Math.atan2(bz - az, bx - ax);
      const along = (x: number, off: number, len: number, y0: number, y1: number, k: string, th = 0.3) => {
        const z = wallZ(c, x) + off * c.s;
        parts[k].push(new THREE.BoxGeometry(len * M, y1 - y0, th * M).rotateY(-ang).translate(x * M, (y0 + y1) / 2, z * M));
      };
      const pw = c.stairX - c.x0;
      along((c.x0 + c.stairX) / 2, 1.2, pw, floor, base, 'rose', 0.6); // 大樓牆腳比外牆線凸出一點，牆面要在它外面
      const dc = (c.x0 + c.stairX) / 2;
      for (const dx of [-2.6, 0, 2.6]) {
        along(dc + dx, 1.55, 2.3, floor + 0.012, floor + drop * 0.72, 'frame', 0.15);
        along(dc + dx, 1.65, 1.9, floor + 0.03, floor + drop * 0.68, 'glass', 0.1);
      }
      along(dc, 2.0, 9, floor + drop * 0.74, floor + drop * 0.8, 'frame', 1.6); // 門上雨庇
    }
    return Object.entries(parts).filter(([, gs]) => gs.length).map(([k, gs]) => ({
      geo: mergeGeometries(gs)!,
      mat: new THREE.MeshStandardMaterial({ color: COLOR[k], ...CLAY, ...(k === 'glass' ? { roughness: 0.25, metalness: 0.3 } : {}) }),
    }));
  }, []);
  return (
    <group>
      {meshes.map((p, i) => <mesh key={i} geometry={p.geo} material={p.mat} castShadow receiveShadow />)}
    </group>
  );
}
