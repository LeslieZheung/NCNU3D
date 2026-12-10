// 道路：照 OSM 真實路線畫成貼著地表的平順緞帶（圓頭收尾），不再是一格一格的方塊。
//  - 大學路、機車道、校外道路：柔和的暖灰柏油＋奶白虛線
//  - 步道、廣場步道：奶白色石板（#F2EFE9）一塊塊鋪設（著色器畫石板縫）
// 全部合成一個 mesh、一個 draw call。

import { useMemo } from 'react';
import * as THREE from 'three';
import { campus, type Road } from '../data/types';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BUILDING_EXAG, CLAY, M } from '../lib/config';
import { CAFE_ROAD, getGrid, groundY, offsetLine } from './grid';

const ASPHALT = new THREE.Color('#B9B2C0');
const MOTO = new THREE.Color('#B7AAB4'); // 機車道：帶一點暖粉的灰，從空中分得出來
const PAVER = new THREE.Color('#F2EFE9');
const BRICK = new THREE.Color('#A8968A'); // 學生餐廳北邊人行道：灰褐色磚（街景）

/** 每種路的畫法：寬度（公尺）、離地高度（場景單位，避免跟地表打架）、樣式（0 柏油有虛線、1 石板、2 柏油無線、3 柏油兩側紅線） */
function styleOf(r: Road): { w: number; lift: number; style: number; color: THREE.Color } {
  if (r.edge === 'red') return { w: r.w, lift: 0.075, style: 3, color: ASPHALT };
  if (r.pave === 'brick') return { w: r.w, lift: 0.06, style: 1, color: BRICK };
  if (r.kind === 'main') return { w: Math.max(r.w, 8), lift: 0.09, style: 0, color: r.moto ? MOTO : ASPHALT };
  if (r.kind === 'service') return { w: Math.max(r.w, 5.5), lift: 0.075, style: r.moto ? 0 : 2, color: r.moto ? MOTO : ASPHALT };
  if (r.kind === 'plaza') return { w: 4.2, lift: 0.06, style: 1, color: PAVER };
  return { w: 3.2, lift: 0.055, style: 1, color: PAVER };
}

function buildRoads(): THREE.BufferGeometry {
  const g = getGrid();
  const pos: number[] = [], nor: number[] = [], colr: number[] = [], uv: number[] = [], sty: number[] = [], idx: number[] = [];
  const add = (x: number, y: number, z: number, n: THREE.Vector3, c: THREE.Color, u: number, v: number, s: number) => {
    pos.push(x, y, z); nor.push(n.x, n.y, n.z); colr.push(c.r, c.g, c.b); uv.push(u, v); sty.push(s);
    return pos.length / 3 - 1;
  };
  /** 三角形一律正面朝上（路面是單面的，翻面會整條變暗） */
  const triUp = (a: number, b: number, c: number) => {
    const ux = pos[b * 3] - pos[a * 3], uz = pos[b * 3 + 2] - pos[a * 3 + 2];
    const vx = pos[c * 3] - pos[a * 3], vz = pos[c * 3 + 2] - pos[a * 3 + 2];
    if (uz * vx - ux * vz >= 0) idx.push(a, b, c);
    else idx.push(a, c, b);
  };
  const nrm = new THREE.Vector3();
  const normalAt = (x: number, z: number) => {
    const e = 3;
    const hx = (groundY(g, x + e, z) ?? 0) - (groundY(g, x - e, z) ?? 0);
    const hz = (groundY(g, x, z + e) ?? 0) - (groundY(g, x, z - e) ?? 0);
    return nrm.set(-hx / (2 * e * M), 1, -hz / (2 * e * M)).normalize();
  };

  const order = { foot: 0, plaza: 1, service: 2, main: 3 } as const;
  const roads = [...campus.roads].sort((a, b) => order[a.kind] - order[b.kind]);
  roads.forEach((r, ri) => {
    const { w, style, color } = styleOf(r);
    const lift = styleOf(r).lift + (ri % 3) * 0.004;
    // 每 2.5 公尺取一點（保留轉角）
    const pts: Array<[number, number]> = [];
    for (let s = 1; s < r.pts.length; s++) {
      const [ax, az] = r.pts[s - 1], [bx, bz] = r.pts[s];
      const L = Math.hypot(bx - ax, bz - az);
      const n = Math.max(1, Math.ceil(L / 2.5));
      for (let t = 0; t < n; t++) pts.push([ax + ((bx - ax) * t) / n, az + ((bz - az) * t) / n]);
    }
    pts.push(r.pts[r.pts.length - 1]);
    // 切成島內連續的幾段
    let run: Array<[number, number, number]> = [];
    const flush = () => {
      if (run.length >= 2) strip(run);
      run = [];
    };
    const strip = (P: Array<[number, number, number]>) => {
      let u = 0;
      const base = pos.length / 3;
      for (let i = 0; i < P.length; i++) {
        const [x, y, z] = P[i];
        if (i > 0) u += Math.hypot(x - P[i - 1][0], z - P[i - 1][2]);
        const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)];
        let tx = b[0] - a[0], tz = b[2] - a[2];
        const tl = Math.hypot(tx, tz) || 1;
        tx /= tl; tz /= tl;
        const ox = -tz * (w / 2), oz = tx * (w / 2);
        const n = normalAt(x, z);
        add((x + ox) * M, y, (z + oz) * M, n, color, u, 0, style);
        add((x - ox) * M, y, (z - oz) * M, n, color, u, 1, style);
        if (i > 0) {
          const v0 = base + (i - 1) * 2, v1 = v0 + 1, v2 = v0 + 2, v3 = v0 + 3;
          triUp(v0, v1, v2); triUp(v1, v3, v2);
        }
      }
      // 兩端圓頭（2026-12-08 使用者回報校門口、路口「破圖」：圓頭的頂點 v 全是 0.5，著色器把整個圓頭當成中線虛線塗成白色
      // → 圓頭一律用「無虛線」樣式，路緣暗邊照實際橫向位置給 v）
      const capStyle = style === 0 || style === 1 || style === 3 ? 2 : style;
      for (const end of [0, P.length - 1]) {
        const [x, y, z] = P[end];
        const o = P[end === 0 ? 1 : P.length - 2];
        let dx = x - o[0], dz = z - o[2];
        const dl = Math.hypot(dx, dz) || 1;
        dx /= dl; dz /= dl;
        const n = normalAt(x, z);
        const c0 = add(x * M, y, z * M, n, color, end === 0 ? 0 : u, 0.5, capStyle);
        const SEG = 6;
        let prev = -1;
        for (let s = 0; s <= SEG; s++) {
          const ang = -Math.PI / 2 + (s / SEG) * Math.PI;
          // 以行進方向 (dx,dz) 為中心的半圓
          const cx = Math.cos(ang) * dx - Math.sin(ang) * dz, cz = Math.sin(ang) * dx + Math.cos(ang) * dz;
          const v = add((x + cx * (w / 2)) * M, y, (z + cz * (w / 2)) * M, n, color, end === 0 ? 0 : u, 0.5 - 0.5 * Math.sin(ang) * (end === 0 ? -1 : 1), capStyle);
          if (prev >= 0) triUp(c0, prev, v);
          prev = v;
        }
      }
    };
    for (const [x, z] of pts) {
      const y = groundY(g, x, z);
      if (y === null) { flush(); continue; }
      run.push([x, y + lift, z]);
    }
    flush();
  });

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3));
  geo.setAttribute('aRoad', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('aStyle', new THREE.Float32BufferAttribute(sty, 1));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  return geo;
}

function roadMaterial() {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, ...CLAY, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aRoad;\nattribute float aStyle;\nvarying vec2 vRoad;\nvarying float vStyle;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRoad = aRoad;\nvStyle = aStyle;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vRoad;\nvarying float vStyle;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {
          vec2 fwR = max(fwidth(vRoad), vec2(1e-4));
          // 石板：沿路 1.3 公尺一塊、橫向兩塊、錯縫（導數在分支外算，各家顯卡結果才一致）
          vec2 q = vec2(vRoad.x / 1.3, vRoad.y * 2.0);
          q.x += step(1.0, mod(floor(q.y), 2.0)) * 0.5;
          vec2 fw = max(fwidth(q), vec2(1e-4));
          if (vStyle > 0.5 && vStyle < 1.5) {
            vec2 f = abs(fract(q) - 0.5);
            float d = length(max(f - 0.34, 0.0)) - 0.07;
            float gap = smoothstep(0.0, max(fw.x, fw.y) * 1.5, d);
            float fade = 1.0 - smoothstep(0.2, 0.5, max(fw.x, fw.y));
            diffuseColor.rgb *= 1.0 - 0.16 * gap * fade;
          } else if (vStyle > 2.5) {
            // 兩側紅色邊線（離路緣約 0.35 公尺、寬約 0.15 公尺）
            float d = abs(abs(vRoad.y - 0.5) - 0.44);
            float red = 1.0 - smoothstep(0.012, 0.012 + fwR.y * 1.5, d);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.22, 0.24), red);
          } else if (vStyle < 0.5) {
            // 奶白中線虛線（6 公尺一段）＋柔和路緣
            float dash = (1.0 - smoothstep(0.035, 0.035 + fwR.y * 1.5, abs(vRoad.y - 0.5))) * step(fract(vRoad.x / 6.0), 0.5);
            float fade = 1.0 - smoothstep(0.3, 0.8, fwR.x / 6.0);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.98, 0.95, 0.9), dash * fade);
          }
          float edge = smoothstep(0.0, 0.08, min(vRoad.y, 1.0 - vRoad.y));
          diffuseColor.rgb *= 0.9 + 0.1 * edge;
        }`,
      );
  };
  mat.customProgramCacheKey = () => 'road-clay';
  return mat;
}

/** 學生餐廳北邊人行道外側的矮水泥擋土牆（街景：約 0.8 公尺高、牆頂平的），沿人行道北緣一段一段接起來 */
function buildCafeWall(): THREE.BufferGeometry | null {
  const walk = campus.roads.find((r) => r.name === CAFE_ROAD.walkName);
  if (!walk) return null;
  const g = getGrid();
  const line = offsetLine(walk.pts, -(CAFE_ROAD.walk / 2 + 0.25));
  const H = 0.8 * M * BUILDING_EXAG, T = 0.35; // 高（場景單位）、厚（公尺）
  const parts: THREE.BufferGeometry[] = [];
  for (let s = 1; s < line.length; s++) {
    const [ax, az] = line[s - 1], [bx, bz] = line[s];
    const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(L / 3));
    for (let k = 0; k < n; k++) {
      const t0 = k / n, t1 = (k + 1) / n;
      const x0 = ax + (bx - ax) * t0, z0 = az + (bz - az) * t0, x1 = ax + (bx - ax) * t1, z1 = az + (bz - az) * t1;
      const y0 = groundY(g, x0, z0), y1 = groundY(g, x1, z1);
      if (y0 == null || y1 == null) continue;
      const len = Math.hypot(x1 - x0, z1 - z0);
      const box = new THREE.BoxGeometry(len * M + 0.01, H + 0.15, T * M);
      box.translate(0, (H + 0.15) / 2 - 0.15, 0);
      box.rotateY(-Math.atan2(z1 - z0, x1 - x0));
      box.translate(((x0 + x1) / 2) * M, Math.min(y0, y1) + 0.02, ((z0 + z1) / 2) * M);
      parts.push(box);
    }
  }
  if (!parts.length) return null;
  const geo = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return geo;
}

export function Roads() {
  const { geo, mat, wall, wallMat } = useMemo(() => ({
    geo: buildRoads(), mat: roadMaterial(), wall: buildCafeWall(),
    wallMat: new THREE.MeshStandardMaterial({ color: '#C9C6BF', ...CLAY }),
  }), []);
  return (
    <>
      <mesh geometry={geo} material={mat} receiveShadow />
      {wall && <mesh geometry={wall} material={wallMat} castShadow receiveShadow />}
    </>
  );
}
