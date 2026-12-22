// 照參考圖的樹：闊葉樹、櫻花＝一叢圓鼓鼓的團塊樹冠＋紅棕色分叉樹幹；松樹＝四層往下垂的波浪裙擺。
//  - 每一種樹三級精細度（近看／中距離／遠景，見 lod.ts），每級一個 InstancedMesh ＝ 最多 9 個 draw call
//  - 位置用固定種子亂數，「哪裡比較會有哪種樹」照真實地表；總數超過上限時全島平均抽掉，不會只剩北半部
//  - 位置清單事先打散：畫質降級時只畫前面一部分，全島平均變疏，不會缺一塊
//  - 換季：樹冠那幾段頂點登記到 season.ts（顏色 × 每個頂點的明暗），只改這份幾何的頂點顏色

import { GATE_CLEAR } from './CampusGate';
import { COFFEE_POLY, HIDDEN_FOREST, LIB_BACK_FOREST, LIB_FRONT, LIB_SIDE_PLAZAS, LIB_TREES, SAC_WOODS, SOUTH_FOREST, NO_TREE_POLYS, SHED_POLYS, stadium, TRACK } from './spotsHidden';
import { CAR_ROAD_OUT } from './spotsGate21';
import { pointInPoly, type P2 } from '../lib/geo';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { campus } from '../data/types';
import { CELL_M, CLAY, LITE, M, MAX_TREES, TREE_EXAG } from '../lib/config';
import { mulberry32, valueNoise } from '../lib/rng';
import { useStore } from '../state/store';
import { C, CAFE_ROAD, cellOf, getGrid, groundY } from './grid';
import { giantTreeSpot, ncnuSpot } from './NcnuLetters';
import { SLOPE_ART_CLEAR } from './SlopeArt';
import { DORM_LANE_CLEAR } from './parking';
import { GYM_CLEAR, GYM_NO_TREE } from './gym';
import { COURT_RECT, courtyardCherries, EDU_NORTH_PINE, HUM_EAST_TREES, HUM_TREES, noTreePolys } from './campusExtras';
import { CANOPY, registerTreeGeometry } from './season';
import { LIB_CARPORT } from './SolarCarport';
import { CARPORTS, LOTS, parkingRows, rowQuad } from './parking';
import { LodInstances } from './lod';
import { broadTree, cherryTree, pineTree, type TreeLod } from './treeGeometry';

export type Species = 'cherry' | 'pine' | 'broad';

/** 畫質等級 → 畫幾成的樹 */
const TREE_FRACTION = [1, 1, 0.8, 0.6];

/** 每一級用到多遠（場景單位；1 單位＝10 公尺）：近看、中距離、遠景 */
const TREE_FAR = [LITE ? 12 : 17, LITE ? 32 : 50, Infinity];

function speciesGeometry(s: Species, lod: TreeLod): THREE.BufferGeometry {
  if (s === 'pine') return pineTree(lod);
  const t = s === 'cherry' ? cherryTree(CANOPY.cherry, lod) : broadTree(CANOPY.broad, lod);
  registerTreeGeometry(t.geo, t.canopy);
  return t.geo;
}

export interface Placement { x: number; y: number; z: number; s: number; r: number; tint: number; row: boolean }

function placeTrees(): Record<Species, Placement[]> {
  const g = getGrid();
  const rnd = mulberry32(20261207);
  const cand: Array<{ sp: Species; p: Placement }> = [];
  const cherryLawn = campus.areas.findIndex((a) => a.name === '櫻花步道大草皮');
  const sizeOf: Record<Species, number> = { cherry: 1.3, pine: 1.35, broad: 1.4 };

  // 打卡點「I ♥ NCNU」前後留空（字排在南北向 ±16 公尺，前面是拍照的人站的地方）
  /** 正門前留空：[x, z, 半徑]（公尺，OSM 座標；圖資大樓東側內凹處、對面的玻璃圓頂、行政大樓東側長邊中央往外、管理學院正門廣場、兩座新校碑與校名牆） */
  const ENTRANCE_CLEAR: Array<[number, number, number]> = [[-292, -96, 26], [-283, -72, 16], [-283, -120, 16], [-259, -90, 12], [168, -36, 22], [-174, -98, 17], ...GATE_CLEAR];
  // 大草原的 I ♥ NCNU 打卡點周圍不種樹（字長約 42 公尺），前方留空地給鏡頭看
  const spot = ncnuSpot();
  const sx = spot ? spot.x + Math.sin(spot.yaw) * 12 : 1e9, sz = spot ? spot.z + Math.cos(spot.yaw) * 12 : 1e9;
  // 字旁邊的大樹（CampusArt.tsx）樹冠底下不再種別的樹
  const big = giantTreeSpot();
  const extraClear = [...noTreePolys(), ...GYM_CLEAR, ...GYM_NO_TREE, SLOPE_ART_CLEAR, DORM_LANE_CLEAR];
  const rowCells = new Set<string>(); // 已經種了行道樹的 5 公尺格（全校行道樹不重複種）
  let trackRows = true; // 只記指定的樹列；全校行道樹自己不記（不然路對面那一棵會被當成重複）
  const rowNear = (xm: number, zm: number) => {
    const i = Math.round(xm / 5), k = Math.round(zm / 5);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (rowCells.has(`${i + a},${k + b}`)) return true;
    return false;
  };
  // 管理學院北側那一排、停車場西邊那塊草地：都是櫻花（2026-12-08 使用者）
  const CHERRY_ZONES: Array<Array<[number, number]>> = [
    [[-242, -228], [-92, -228], [-92, -203], [-242, -203]],
    [[-266, -296], [-238, -296], [-238, -212], [-266, -212]],
  ];
  // 櫻花只出現在（2026-12-09 使用者）：管理學院（上面兩塊＋中庭）、櫻花林（櫻花步道大草皮）、往土地公廟的路上，
  // 人文學院、行政大樓旁各幾株；其他地方原本是櫻花的一律換成一般闊葉樹
  const nearBld = (name: string, pad: number) => {
    const b = campus.buildings.find((bb) => bb.name === name);
    if (!b) return () => false;
    const xs = b.poly.map((q) => q[0]), zs = b.poly.map((q) => q[1]);
    const x0 = Math.min(...xs) - pad, x1 = Math.max(...xs) + pad, z0 = Math.min(...zs) - pad, z1 = Math.max(...zs) + pad;
    return (x: number, z: number) => x >= x0 && x <= x1 && z >= z0 && z <= z1;
  };
  const FEW: Array<{ hit: (x: number, z: number) => boolean; left: number }> = [
    { hit: nearBld('人文學院', 22), left: 5 },
    { hit: nearBld('行政大樓', 22), left: 5 },
  ];
  const cherryOk = (xm: number, zm: number, keep: boolean) => {
    if (keep || CHERRY_ZONES.some((z) => pointInPoly(xm, zm, z))) return true;
    const id = cellOf(g, xm, zm);
    if (id >= 0 && g.area[id] === cherryLawn) return true;
    return false;
  };
  const trackNoTree = stadium(TRACK.r + TRACK.lanes * TRACK.lw + 2.5, 16); // 田徑場（跑道＋內場）不長樹
  // 太陽能停車棚底下不種樹（2026-12-22：圖書館南邊那座有樹從板子中間穿出來）；樹冠會往外伸，多留 4 公尺
  const underCarport = (x: number, z: number) => [LIB_CARPORT].some(([x0, z0, x1, z1]) => x > x0 - 4 && x < x1 + 4 && z > z0 - 4 && z < z1 + 4)
    || CARPORTS.some(({ q }) => [[0, 0], [4, 0], [-4, 0], [0, 4], [0, -4]].some(([dx, dz]) => pointInPoly(x + dx, z + dz, q)));
  // 停車場、路邊停車格裡面不長樹
  const parkPolys: P2[][] = [...LOTS.map((l) => l.poly), ...parkingRows().filter((r) => r.pad).map(rowQuad)];
  const put = (sp0: Species, xm: number, zm: number, row = false, keep = false) => {
    if (pointInPoly(xm, zm, trackNoTree) || underCarport(xm, zm) || parkPolys.some((p) => pointInPoly(xm, zm, p))) return;
    const sp1: Species = CHERRY_ZONES.some((z) => pointInPoly(xm, zm, z)) ? 'cherry' : sp0;
    let sp: Species = sp1 === 'cherry' && !cherryOk(xm, zm, keep) ? 'broad' : sp1;
    if ((xm - sx) ** 2 + (zm - sz) ** 2 < 36 * 36) return;
    if (big && (xm - big.x) ** 2 + (zm - big.z) ** 2 < 22 * 22) return;
    // 圖資大樓、行政大樓正門前不種樹（照片上正門前是開闊的廣場、草坪，樹會擋住雨庇與門廊）
    for (const [ex, ez, er] of ENTRANCE_CLEAR) if ((xm - ex) ** 2 + (zm - ez) ** 2 < er * er) return;
    // 棒球場、農場、咖啡園、狗舍裡面不種（樹列照種，櫻花在路邊）
    if (!row && NO_TREE_POLYS.some((p) => pointInPoly(xm, zm, p))) return;
    if (LIB_SIDE_PLAZAS.some((p) => pointInPoly(xm, zm, p))) return; // 圖書館兩側白色廣場：連行道樹也不種
    if (SHED_POLYS.some((p) => pointInPoly(xm, zm, p))) return;
    const fixed = [...HUM_EAST_TREES, EDU_NORTH_PINE, ...LIB_TREES].some((q) => q[0] === xm && q[1] === zm); // 種在鋪面上的樹
    if (!fixed && extraClear.some((p) => pointInPoly(xm, zm, p))) return;
    if (!fixed && pointInPoly(xm, zm, LIB_FRONT)) return;
    const id = cellOf(g, xm, zm);
    if (id < 0 || !g.inside[id]) return;
    const cv = g.cover[id];
    if (cv === C.Water || cv === C.Building || cv === C.Main || cv === C.Service || cv === C.Track || cv === C.Court || cv === C.Parking || cv === C.Plaza) return;
    if (g.sdf[id] < 8) return; // 島緣圓角上不種
    // 人文學院、行政大樓旁：最先種到的幾棵闊葉樹改成櫻花（只有幾株）
    const f = sp !== 'pine' ? FEW.find((q) => q.hit(xm, zm) && q.left > 0) : undefined;
    if (f) { f.left--; sp = 'cherry'; row = true; } // 當成樹列：總數超過上限抽樹時不會被抽掉
    if (row && trackRows) rowCells.add(`${Math.round(xm / 5)},${Math.round(zm / 5)}`);
    cand.push({ sp, p: { x: xm * M, y: groundY(g, xm, zm) ?? g.h[id], z: zm * M, s: M * TREE_EXAG * sizeOf[sp] * (0.8 + rnd() * 0.45), r: rnd() * Math.PI * 2, tint: 0.9 + rnd() * 0.18, row } });
  };
  const pick = (wc: number, wp: number): Species => {
    const u = rnd() * (wc + wp + Math.max(0, 1 - wc - wp));
    return u < wc ? 'cherry' : u < wc + wp ? 'pine' : 'broad';
  };

  // 離主環道的距離（公尺）
  const mainSegs: number[][] = [];
  for (const r of campus.roads) if (r.kind === 'main') for (let q = 1; q < r.pts.length; q++) mainSegs.push([r.pts[q - 1][0], r.pts[q - 1][1], r.pts[q][0], r.pts[q][1]]);
  const mainDist = (x: number, z: number) => {
    let d = Infinity;
    for (const [ax, az, bx, bz] of mainSegs) {
      if (Math.abs(x - ax) > 80 && Math.abs(x - bx) > 80 && Math.sign(x - ax) === Math.sign(x - bx)) continue;
      const ex = bx - ax, ez = bz - az, L2 = ex * ex + ez * ez || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / L2));
      d = Math.min(d, Math.hypot(x - ax - ex * t, z - az - ez * t));
    }
    return d;
  };
  // 汽車專用道（校門到台21線）
  const carSegs: number[][] = [];
  for (let q = 1; q < CAR_ROAD_OUT.length; q++) carSegs.push([CAR_ROAD_OUT[q - 1][0], CAR_ROAD_OUT[q - 1][1], CAR_ROAD_OUT[q][0], CAR_ROAD_OUT[q][1]]);
  const carDist = (x: number, z: number) => {
    let d = Infinity;
    for (const [ax, az, bx, bz] of carSegs) {
      const ex = bx - ax, ez = bz - az, L2 = ex * ex + ez * ez || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / L2));
      d = Math.min(d, Math.hypot(x - ax - ex * t, z - az - ez * t));
    }
    return d;
  };
  for (let k = 0; k < g.nz; k++) for (let i = 0; i < g.nx; i++) {
    const id = k * g.nx + i;
    if (!g.inside[id]) continue;
    const cv = g.cover[id];
    const xm = g.x0 + (i + 0.5) * CELL_M, zm = g.z0 + (k + 0.5) * CELL_M;
    const jx = (rnd() - 0.5) * CELL_M * 0.7, jz = (rnd() - 0.5) * CELL_M * 0.7;
    const nb = [id - 1, id + 1, id - g.nx, id + g.nx];
    // 大學路兩側：櫻花（暨大著名的環校櫻花）；路旁的林地留一點空，路才看得到
    const nearMain = nb.some((n) => g.cover[n] === C.Main);
    const nearRoad = nearMain || nb.some((n) => g.cover[n] === C.Service);
    let p = 0, wc = 0, wp = 0;
    // 林地照低頻雜訊分成「密林」與「林間空地」（參考圖那種一叢一叢的樹），總數一樣、看起來比較茂密
    const grove = valueNoise(xm / 70, zm / 70, 7) * 0.65 + valueNoise(xm / 28, zm / 28, 11) * 0.35;
    const dense = 0.15 + 1.9 * Math.min(1, Math.max(0, (grove - 0.38) / 0.3));
    if (cv === C.Forest) { p = (nearRoad ? 0.06 : 0.3) * dense; wc = 0.05; wp = 0.32; }
    else if (cv === C.Green) { p = nearMain ? 0.3 : 0.1; wc = nearMain ? 0.85 : 0.3; wp = 0.2; }
    else if (cv === C.Lawn) {
      if (g.area[id] === cherryLawn) { p = 0.4; wc = 0.96; wp = 0.02; } // 櫻花區：櫻花超多（2026-12-08 使用者）
      else { p = nearMain ? 0.22 : 0.018; wc = nearMain ? 0.8 : 0.3; wp = 0.1; }
    }
    else if (cv === C.Park) { p = 0.12; wc = 0.35; wp = 0.15; }
    else if (cv === C.Residential) { p = 0.06; wc = 0.3; wp = 0.2; }
    else if (cv === C.Field) { p = 0.003; wc = 0.2; wp = 0.2; }
    // 科院後方的咖啡園、狗舍一帶是森林（2026-12-08 使用者：樹木茂密點）；咖啡園裡面樹稀一點，跟咖啡樹穿插
    const wild = cv === C.Forest || cv === C.Green || cv === C.Outside;
    if ((wild || cv === C.Lawn || cv === C.Park) && pointInPoly(xm, zm, HIDDEN_FOREST)) {
      if (pointInPoly(xm, zm, COFFEE_POLY)) { p = 0.16; wc = 0; wp = 0.25; }
      else { p = 0.6; wc = 0.03; wp = 0.35; }
    } else if ((wild || cv === C.Park || cv === C.Lawn) && !nearRoad && g.area[id] !== cherryLawn && (pointInPoly(xm, zm, LIB_BACK_FOREST) || pointInPoly(xm, zm, SOUTH_FOREST) || carDist(xm, zm) < 70)) {
      // 圖書館後方到農場一帶、汽車專用道兩側：茂密森林（2026-12-08 使用者：樹木超多）
      p = 0.7; wc = 0.04; wp = 0.35;
    } else if (wild && !nearRoad && (xm < -430 || mainDist(xm, zm) < 55)) {
      // 西半邊（農場、福安宮、宿舍區、研究生宿舍）、主環道兩側：後面都是森林（2026-12-08 使用者）
      p = Math.max(p, 0.5); wc = Math.min(wc, 0.06); wp = Math.max(wp, 0.3);
    }
    // 學生活動中心四周的草皮都是樹林（2026-12-09 使用者）；道路、廣場、建築本來就不種
    if ((cv === C.Lawn || cv === C.Green || cv === C.Park) && pointInPoly(xm, zm, SAC_WOODS)) { p = nearRoad ? 0.35 : 0.65; wc = 0; wp = 0.12; }
    if (pointInPoly(xm, zm, COURT_RECT)) p = 0; // 管理學院中庭另外種櫻花
    if ((cv === C.Lawn || cv === C.Green || cv === C.Forest || cv === C.Park) && CHERRY_ZONES.some((z) => pointInPoly(xm, zm, z))) { p = 0.5; wc = 1; wp = 0; }
    if (p && rnd() < p) put(pick(wc, wp), xm + jx, zm + jz);
  }

  // 管理學院中庭：步道兩旁的草地都是櫻花
  for (const [x, z] of courtyardCherries()) put('cherry', x, z, true, true);
  // 人文學院中庭：兩三棵大樹
  for (const [x, z] of [...HUM_TREES, ...HUM_EAST_TREES, ...LIB_TREES]) put('broad', x, z, true);
  put('pine', EDU_NORTH_PINE[0], EDU_NORTH_PINE[1], true);

  // OSM 的「暨大櫻花樹」樹列：每 10 公尺一棵，兩側各一排
  for (const row of campus.treeRows) {
    for (let s = 1; s < row.pts.length; s++) {
      const [ax, az] = row.pts[s - 1], [bx, bz] = row.pts[s];
      const L = Math.hypot(bx - ax, bz - az);
      const nx = -(bz - az) / L, nz = (bx - ax) / L;
      const off = row.off ?? 4, step = row.step ?? 10;
      for (let d = 0; d < L; d += step) {
        const t = d / L;
        for (const side of [-off, off]) put(row.species === 'cherry' ? 'cherry' : row.species === 'cypress' ? 'pine' : 'broad', ax + (bx - ax) * t + nx * side, az + (bz - az) * t + nz * side, true, row.name === '往福安宮的櫻花');
      }
    }
  }

  // 全校道路兩側的行道樹（2026-12-08 使用者：除了圖書館前，其他道路兩側都是樹木）：
  // 汽車道、服務道路每 15 公尺一棵、離路邊約 3 公尺；上面已經有樹列的地方不重複種；大學路上三成是櫻花
  trackRows = false;
  for (const r of campus.roads) {
    if (r.kind !== 'main' && r.kind !== 'service') continue;
    // 學生餐廳北邊那條路（街景）：南側落葉地上一排大樹（離路邊 3 公尺）、北側在擋土牆後的草坡上；樹比較密
    const cafe = r.name === CAFE_ROAD.name;
    const off = r.w / 2 + 3, step = cafe ? 11 : 15;
    let carry = rnd() * step;
    for (let s = 1; s < r.pts.length; s++) {
      const [ax, az] = r.pts[s - 1], [bx, bz] = r.pts[s];
      const L = Math.hypot(bx - ax, bz - az);
      if (L < 1e-6) continue;
      const nx = -(bz - az) / L, nz = (bx - ax) / L;
      let d = carry;
      for (; d < L; d += step) {
        const t = d / L;
        for (const side of cafe ? [-(r.w / 2 + CAFE_ROAD.walk + 3), off] : [-off, off]) {
          const x = ax + (bx - ax) * t + nx * side, z = az + (bz - az) * t + nz * side;
          if (rowNear(x, z) || NO_TREE_POLYS.some((p) => pointInPoly(x, z, p))) continue;
          put(r.kind === 'main' && rnd() < 0.3 ? 'cherry' : 'broad', x, z, true);
        }
      }
      carry = d - L;
    }
  }

  // 超過上限：樹列全留，其他全島平均抽掉
  const rows = cand.filter((c) => c.p.row).length;
  const keep = Math.min(1, (MAX_TREES - rows) / Math.max(1, cand.length - rows));
  const out: Record<Species, Placement[]> = { cherry: [], pine: [], broad: [] };
  for (const c of cand) if (c.p.row || rnd() < keep) out[c.sp].push(c.p);
  // 打散（固定種子）：畫質降級時只畫前面幾成，全島平均變疏
  for (const sp of ['cherry', 'pine', 'broad'] as Species[]) {
    const a = out[sp];
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  }
  return out;
}

let PLACED: Record<Species, Placement[]> | null = null;
export function getTreePlacements() {
  if (!PLACED) PLACED = placeTrees();
  return PLACED;
}

function SpeciesMesh({ sp, items }: { sp: Species; items: Placement[] }) {
  const lod = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, ...CLAY });
    const matrices = new Float32Array(items.length * 16), colors = new Float32Array(items.length * 3);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    items.forEach((t, i) => {
      m.compose(p.set(t.x, t.y, t.z), q.setFromAxisAngle(up, t.r), s.setScalar(t.s)).toArray(matrices, i * 16);
      colors.fill(t.tint, i * 3, i * 3 + 3);
    });
    const levels = ([0, 1, 2] as TreeLod[]).map((k) => ({ geo: speciesGeometry(sp, k), mat, far: TREE_FAR[k] }));
    return new LodInstances(levels, { count: items.length, matrices, colors, castShadow: true, receiveShadow: true });
  }, [items, sp]);
  useEffect(() => () => lod.dispose(), [lod]);
  useFrame(({ camera }) => lod.update(camera));
  // 畫質降級：少畫幾成（陰影是靜態的，數量變了要重畫一次陰影）
  const quality = useStore((st) => st.quality);
  const gl = useThree((st) => st.gl);
  useEffect(() => {
    lod.drawCount = Math.max(1, Math.floor(items.length * TREE_FRACTION[Math.min(quality, TREE_FRACTION.length - 1)]));
    gl.shadowMap.needsUpdate = true;
  }, [quality, items.length, gl, lod]);
  if (!items.length) return null;
  return <primitive object={lod} />;
}

export function Trees() {
  const placed = useMemo(() => getTreePlacements(), []);
  return (
    <group name="trees">
      <SpeciesMesh sp="cherry" items={placed.cherry} />
      <SpeciesMesh sp="pine" items={placed.pine} />
      <SpeciesMesh sp="broad" items={placed.broad} />
    </group>
  );
}
