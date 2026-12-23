// 道路：照 OSM 真實路線畫成貼著地表的平順路面。
//  - 大學路、機車道、校外道路：柔和的暖灰柏油＋黃色虛線；宿舍後方的機車道是雙黃線＋白邊線（街景）
//  - 步道、廣場步道：奶白色石板（#F2EFE9）一塊塊鋪設（著色器畫石板縫）
// 路口不疊層（2026-12-22）：車道合成一整片、步道合成一整片（步道碰到車道、停車場、廣場就停在邊上），見 roadNet.ts。
// 全部合成一個 mesh、一個 draw call。

import { useMemo } from 'react';
import * as THREE from 'three';
import { campus, type Road } from '../data/types';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BUILDING_EXAG, CLAY, M } from '../lib/config';
import { CAFE_ROAD, getGrid, groundY, islandSdf, offsetLine } from './grid';
import { carNet, isCar, makeNet, polyDist, roadWidth, roundBends, unionDist, type Hit, type Net } from './roadNet';
import { extraPads, TECH_PLAZA, type ExtraPadKind } from './campusExtras';
import { bbox, type P2 } from '../lib/geo';
import { SLOPE_ART_BASE } from './SlopeArt';
import { DOME_PLAT } from './LibraryDome';
import { LIFE_POOL } from './CampusArt';

const ASPHALT = new THREE.Color('#B9B2C0');
const MOTO = new THREE.Color('#B7AAB4'); // 機車道：帶一點暖粉的灰，從空中分得出來
const PAVER = new THREE.Color('#F2EFE9');
const BRICK = new THREE.Color('#A8968A'); // 學生餐廳北邊人行道：灰褐色磚（街景）
const colorOf = (r: Road) => (isCar(r) ? (r.moto ? MOTO : ASPHALT) : r.pave === 'brick' ? BRICK : PAVER);
/** 宿舍後方到研究生宿舍的機車道（2026/10 街景）：中間雙黃線、兩側白邊線，沒有虛線 */
const doubleYellow = (r: Road, x: number, z: number) => (!!r.moto && x < -384 && z > 40 && z < 560) || (r.kind === 'main' && x > -330 && x < -255 && z > -330 && z < -300); // 後面這段：咖啡塾前的大學路（2025/10 環景、正射影像）
const dashed = (r: Road) => r.edge !== 'red' && (r.kind === 'main' || (r.kind === 'service' && !!r.moto));

/** 離地高度（場景單位）：步道比車道低一點點，交界處塞在路緣底下 */
const LIFT_CAR = 0.078, LIFT_WALK = 0.058;
/** 另外鋪的地磚（pavings.ts）：步道碰到就停在邊上。以前兩塊差不到 1 公分高，疊在一起會閃、邊緣一塊一塊破掉（2026-12-23） */
const PAVED = new Set<ExtraPadKind>(['pink', 'gravelLight', 'paved', 'tan', 'pale', 'redbrick', 'concrete', 'tile', 'slate', 'slab', 'asphalt']);
const pavedPads = (): P2[][] => extraPads().filter((p) => PAVED.has(p.k)).map((p) => p.poly).filter((q) => { const b = bbox(q); return Math.min(b.maxX - b.minX, b.maxZ - b.minZ) > 2.2; });
const step01 = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

function buildRoads(): THREE.BufferGeometry {
  const g = getGrid();
  const pos: number[] = [], nor: number[] = [], colr: number[] = [], road: number[] = [], mark: number[] = [], idx: number[] = [];
  const car = carNet(), walk = makeNet(campus.roads.filter((r) => !isCar(r)).map((r) => ({ ...r, pts: roundBends(r.pts) })), 5);
  const carDist = (x: number, z: number) => unionDist(car.at(x, z), 6);
  // 步道不鋪進去的地方：停車場、廣場、鋪面、球場（高低差太大、平板會半截埋進土裡的不算）
  const flat = campus.areas.filter((a) => {
    if (!['parking', 'paved', 'plaza', 'court', 'track'].includes(a.kind)) return false;
    if (a.kind === 'parking') return true;
    const hs = a.poly.map(([x, z]) => groundY(g, x, z)).filter((y): y is number => y !== null);
    return hs.length > 0 && Math.max(...hs) - Math.min(...hs) < 0.5;
  });
  const padDist = polyDist(flat.map((a) => a.poly));
  // 花台、水池、裝置藝術的台座也讓開（步道會從草地、水面穿出來）
  const disc: P2[] = Array.from({ length: 40 }, (_, i) => { const t = (i / 40) * Math.PI * 2, r = TECH_PLAZA.r - 0.3; return [TECH_PLAZA.c[0] + Math.cos(t) * r, TECH_PLAZA.c[1] + Math.sin(t) * r]; });
  const tileDist = polyDist([...pavedPads(), disc, SLOPE_ART_BASE, DOME_PLAT(), LIFE_POOL]);

  const field = {
    car: (h: Hit[], x: number, z: number) => Math.max(unionDist(h, 6), 0.5 - islandSdf(x, z)),
    walk: (h: Hit[], x: number, z: number) => Math.max(unionDist(h, 2.6), -carDist(x, z) - 0.2, -padDist(x, z) - 0.35, -tileDist(x, z) - 0.1, 0.5 - islandSdf(x, z)),
  };
  const nrm = new THREE.Vector3();
  const layer = (net: Net, f: (h: Hit[], x: number, z: number) => number, S: number, lift: number) => {
    // 只算路附近的格子
    const cells = new Set<number>(), W = 8192, H0 = W / 2;
    for (const r of net.roads) {
      const pad = roadWidth(r) / 2 + 2.5;
      for (let s = 1; s < r.pts.length; s++) {
        const [ax, az] = r.pts[s - 1], [bx, bz] = r.pts[s], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(L / S));
        for (let t = 0; t <= n; t++) {
          const x = ax + ((bx - ax) * t) / n, z = az + ((bz - az) * t) / n;
          for (let i = Math.floor((x - pad) / S); i <= Math.floor((x + pad) / S); i++) for (let k = Math.floor((z - pad) / S); k <= Math.floor((z + pad) / S); k++) cells.add((i + H0) * W + k + H0);
        }
      }
    }
    const dNode = new Map<number, number>();
    const dist = (i: number, k: number) => {
      const key = i * W + k;
      let d = dNode.get(key);
      if (d === undefined) {
        const x = (i - H0) * S, z = (k - H0) * S;
        d = groundY(g, x, z) === null ? 1 : f(net.at(x, z), x, z);
        dNode.set(key, d);
      }
      return d;
    };
    const ids = new Map<string, number>();
    const vert = (key: string, x: number, z: number, d: number) => {
      let id = ids.get(key);
      if (id !== undefined) return id;
      const h = net.at(x, z), a = h[0], r = net.roads[a?.r ?? 0], c = colorOf(r);
      const y = groundY(g, x, z) ?? groundY(g, x + 1, z) ?? groundY(g, x - 1, z) ?? groundY(g, x, z + 1) ?? groundY(g, x, z - 1) ?? 0;
      const hx = (groundY(g, x + 3, z) ?? y) - (groundY(g, x - 3, z) ?? y), hz = (groundY(g, x, z + 3) ?? y) - (groundY(g, x, z - 3) ?? y);
      nrm.set(-hx / (6 * M), 1, -hz / (6 * M)).normalize();
      // 路口：附近有另一條不同方向的路 → 虛線、石板縫都停掉
      let plain = false;
      for (let i = 1; i < h.length && !plain; i++) if (h[i].d < (isCar(r) ? 2.5 : 1)) plain = !isCar(r) || Math.abs(a.tx * h[i].tx + a.tz * h[i].tz) < 0.85;
      if (isCar(r) && x > -256.5 && x < -240 && z > -314 && z < -289) plain = true; // 科技學院路口：斑馬線中間不再有黃虛線
      // 步道的石板縫：靠近路口慢慢淡掉（以前一格一格開關，路口邊上剩下一塊塊三角形的磚紋）
      let slab = isCar(r) || !a ? 0 : step01(0.3, 1.6, carDist(x, z));
      for (let i = 1; i < h.length && slab > 0; i++) {
        const same = Math.abs(a.tx * h[i].tx + a.tz * h[i].tz) > 0.95 && Math.abs(Math.abs(a.s) - Math.abs(h[i].s)) < 0.8;
        if (!same) slab *= step01(1.4, 3.2, h[i].d);
      }
      id = pos.length / 3;
      pos.push(x * M, y + lift, z * M); nor.push(nrm.x, nrm.y, nrm.z); colr.push(c.r, c.g, c.b);
      road.push(a?.u ?? 0, a?.s ?? 0, d);
      const dbl = doubleYellow(r, x, z);
      mark.push(!plain && dashed(r) && !dbl ? 1 : 0, slab, r.edge === 'red' && !plain ? 1 : 0, !plain && dbl ? 1 : 0);
      ids.set(key, id);
      return id;
    };
    const C4 = [[0, 0], [0, 1], [1, 1], [1, 0]] as const; // 這個順序的三角形正面朝上
    for (const cell of cells) {
      const ci = Math.floor(cell / W), ck = cell % W;
      const d = C4.map(([a, b]) => dist(ci + a, ck + b));
      if (d.every((v) => v >= 0)) continue;
      const ring: number[] = [];
      for (let q = 0; q < 4; q++) {
        const p = (q + 1) % 4, ia = ci + C4[q][0], ka = ck + C4[q][1], ib = ci + C4[p][0], kb = ck + C4[p][1];
        if (d[q] < 0) ring.push(vert(`${ia},${ka}`, (ia - H0) * S, (ka - H0) * S, d[q]));
        if (d[q] < 0 !== d[p] < 0) {
          // 邊界點：先用兩端距離內插，再修一次（路窄的時候才準）
          const xa = (ia - H0) * S, za = (ka - H0) * S, xb = (ib - H0) * S, zb = (kb - H0) * S;
          let lo = d[q] < 0 ? 0 : 1, hi = 1 - lo, dl = Math.min(d[q], d[p]), dh = Math.max(d[q], d[p]), t = lo;
          for (let it = 0; it < 2; it++) {
            t = lo + ((hi - lo) * -dl) / (dh - dl || 1);
            const x = xa + (xb - xa) * t, z = za + (zb - za) * t, v = f(net.at(x, z), x, z);
            if (v < 0) { lo = t; dl = v; } else { hi = t; dh = v; }
            if (Math.abs(v) < 0.02) break;
          }
          const key = ia * W + ka < ib * W + kb ? `${ia},${ka}|${ib},${kb}` : `${ib},${kb}|${ia},${ka}`;
          ring.push(vert(key, xa + (xb - xa) * t, za + (zb - za) * t, 0));
        }
      }
      for (let q = 2; q < ring.length; q++) idx.push(ring[0], ring[q - 1], ring[q]);
    }
  };
  layer(car, field.car, 1.25, LIFT_CAR); // 2026-12-23：2 → 1.25 公尺，路口的轉角才圓
  layer(walk, field.walk, 1.25, LIFT_WALK);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3));
  geo.setAttribute('aRoad', new THREE.Float32BufferAttribute(road, 3));
  geo.setAttribute('aMark', new THREE.Float32BufferAttribute(mark, 4));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  return geo;
}

function roadMaterial() {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, ...CLAY, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aRoad;\nattribute vec4 aMark;\nvarying vec3 vRoad;\nvarying vec4 vMark;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRoad = aRoad;\nvMark = aMark;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRoad;\nvarying vec4 vMark;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {
          // vRoad：沿路距離、離中線、離路緣（公尺，裡面為負）；vMark：虛線、石板、紅邊線、雙黃線＋白邊線（路口為 0）
          vec3 fwR = max(fwidth(vRoad), vec3(1e-4));
          // 石板：沿路 1.3 公尺、橫向 1.6 公尺一塊、錯縫（導數在分支外算，各家顯卡結果才一致）
          vec2 q = vec2(vRoad.x / 1.3, vRoad.y / 1.6);
          q.x += step(1.0, mod(floor(q.y), 2.0)) * 0.5;
          vec2 fw = max(fwR.xy / vec2(1.3, 1.6), vec2(1e-4));
          if (vMark.y > 0.01) {
            vec2 f = abs(fract(q) - 0.5);
            float d = length(max(f - 0.34, 0.0)) - 0.07;
            float gap = smoothstep(0.0, max(fw.x, fw.y) * 1.5, d);
            float fade = 1.0 - smoothstep(0.2, 0.5, max(fw.x, fw.y));
            diffuseColor.rgb *= 1.0 - 0.16 * gap * fade * vMark.y;
          }
          if (vMark.z > 0.95) {
            // 兩側紅色邊線（離路緣約 0.35 公尺、寬約 0.15 公尺）
            float red = 1.0 - smoothstep(0.08, 0.08 + fwR.z * 1.5, abs(-vRoad.z - 0.4));
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.22, 0.24), red);
          }
          if (vMark.x > 0.95) {
            // 黃色中線虛線（6 公尺一段；街景）
            float dash = (1.0 - smoothstep(0.28, 0.28 + fwR.y * 1.5, abs(vRoad.y))) * step(fract(vRoad.x / 6.0), 0.5);
            float fade = 1.0 - smoothstep(0.3, 0.8, fwR.x / 6.0);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.96, 0.8, 0.42), dash * fade);
          }
          if (vMark.w > 0.95) {
            float yl = 1.0 - smoothstep(0.09, 0.09 + fwR.y * 1.5, abs(abs(vRoad.y) - 0.24));
            float wh = 1.0 - smoothstep(0.09, 0.09 + fwR.z * 1.5, abs(-vRoad.z - 0.45));
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.7, 0.25), yl);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.97, 0.96, 0.93), wh);
          }
          diffuseColor.rgb *= 0.9 + 0.1 * smoothstep(0.0, 0.6, -vRoad.z); // 柔和路緣
        }`,
      );
  };
  mat.customProgramCacheKey = () => 'road-clay-4';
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
