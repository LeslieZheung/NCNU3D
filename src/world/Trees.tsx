// 校園的樹：每一棵的位置、樹冠大小、深淺都照國土測繪中心 2023 正射影像（data/treeSpots.ts），樹種照 trees/planting.ts 的規則。
//  - 二十幾種樹，每一種五級精細度（貼近／近看／中距離／遠景／更遠，見 lod.ts；手機四級）；最遠那一級每棵只有 20 個三角形
//  - 停車場裡面的綠色一律當成雜草，不種樹（2026-12-23 使用者）
//  - 位置清單事先打散：畫質降級時只畫前面一部分，全島平均變疏，不會缺一塊
//  - 換季：葉子的頂點登記到 season.ts（色號 × 明暗），只改這份幾何的頂點顏色
import { GATE_CLEAR } from './CampusGate';
import { HIDDEN_FOREST, LIB_BACK_FOREST, LIB_FRONT, LIB_NORTH_CYPRESS, LIB_SIDE_PLAZAS, LIB_TREES, NO_TREE_POLYS, SAC_WOODS, SHED_POLYS, SOUTH_FOREST, stadium, TRACK } from './spotsHidden';
import { pointInPoly, type P2 } from '../lib/geo';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { campus } from '../data/types';
import { canopyAt, treeSpots } from '../data/treeSpots';
import { CELL_M, CLAY, LITE, M, MAX_TREES } from '../lib/config';
import { mulberry32 } from '../lib/rng';
import { useStore } from '../state/store';
import { C, CAFE_ROAD, cellOf, getGrid, groundY } from './grid';
import { giantTreeSpot, ncnuSpot } from './NcnuLetters';
import { SLOPE_ART_CLEAR } from './SlopeArt';
import { DORM_LANE_CLEAR } from './parking';
import { GYM_CLEAR, GYM_NO_TREE } from './gym';
import { COURT_CHERRIES, COURT_EVERGREEN, COURT_SHRUBS, EDU_NORTH_PINE, HUM_CHERRIES, HUM_COURT, HUM_EAST_TREES, HUM_TREES, noTreePolys } from './campusExtras';
import { critterClearings } from './fauna/homes';
import { registerTreeGeometry } from './season';
import { LIB_CARPORT } from './SolarCarport';
import { CARPORTS, LOTS, parkingRows, rowQuad } from './parking';
import { LodInstances } from './lod';
import { polyDist } from './roadNet';
import { buildTree, leafy, plainTree, TREE_DEPTH, type TreeLod } from './trees/build';
import { PATH_GROVE, POINTS, roadDist, speciesAt } from './trees/planting';
import { SPECIES, type SpeciesId } from './trees/species';

/** 畫質等級 → 畫幾成的樹 */
const TREE_FRACTION = [1, 1, 0.8, 0.6];

/** 哪一級精細度用到多遠（場景單位；1 單位＝10 公尺）：貼近（電腦才有）、近看、中距離、遠景、更遠 */
const LEVELS: Array<[TreeLod, number]> = LITE ? [[0, 7], [1, 18], [2, 45], [4, Infinity]] : [[3, 3.6], [0, 10], [1, 28], [2, 72], [4, Infinity]];

/** 樹的比例：建築高度是「公尺 × 0.16」，樹高也跟著拉高一點；樹冠寬照實際再加一成多，樹林才會連成一片 */
const TREE_W = M * 1.18, TREE_H = M * 1.42;

export interface Placement { x: number; y: number; z: number; sw: number; sh: number; r: number; tint: number }
interface Cand { sp: SpeciesId; x: number; z: number; d: number; tint: number; row: boolean }

function placeTrees(): Map<SpeciesId, Placement[]> {
  const g = getGrid();
  const rnd = mulberry32(20261207);
  const cand: Cand[] = [];
  const cherryLawn = campus.areas.findIndex((a) => a.name === '櫻花步道大草皮');

  // 打卡點「I ♥ NCNU」前後留空（字排在南北向 ±16 公尺，前面是拍照的人站的地方）
  /** 正門前留空：[x, z, 半徑]（公尺，OSM 座標；圖資大樓東側內凹處、對面的玻璃圓頂、行政大樓東側長邊中央往外、管理學院正門廣場、兩座新校碑與校名牆） */
  const ENTRANCE_CLEAR: Array<[number, number, number]> = [[-292, -96, 26], [-283, -72, 16], [-283, -120, 16], [-259, -90, 12], [168, -36, 22], [-174, -98, 17], ...GATE_CLEAR];
  // 大草原的 I ♥ NCNU 打卡點周圍不種樹（字長約 42 公尺），前方留空地給鏡頭看
  const spot = ncnuSpot();
  const sx = spot ? spot.x + Math.sin(spot.yaw) * 12 : 1e9, sz = spot ? spot.z + Math.cos(spot.yaw) * 12 : 1e9;
  // 字旁邊的大樹（CampusArt.tsx）樹冠底下不再種別的樹
  const big = giantTreeSpot();
  const extraClear = [...noTreePolys(), ...GYM_CLEAR, ...GYM_NO_TREE, SLOPE_ART_CLEAR, DORM_LANE_CLEAR];
  // 已經種下的樹（12 公尺一格的空間索引），查附近有沒有樹
  const bins = new Map<string, Cand[]>();
  const nearest = (x: number, z: number, max: number, ok: (c: Cand) => boolean = () => true) => {
    let best: Cand | null = null, bd = max;
    const i = Math.floor(x / 12), k = Math.floor(z / 12);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const c of bins.get(`${i + a},${k + b}`) ?? []) {
      const d = Math.hypot(c.x - x, c.z - z);
      if (d < bd && ok(c)) { bd = d; best = c; }
    }
    return best;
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
  const inCherry = (xm: number, zm: number) => {
    if (CHERRY_ZONES.some((z) => pointInPoly(xm, zm, z))) return true;
    const id = cellOf(g, xm, zm);
    return id >= 0 && g.area[id] === cherryLawn;
  };
  const trackNoTree = stadium(TRACK.r + TRACK.lanes * TRACK.lw + 2.5, 16); // 田徑場（跑道＋內場）不長樹
  // 太陽能停車棚底下不種樹，旁邊的樹冠也不伸到板子上面；靠建築的樹冠收小一點，不會插進牆裡
  const [lx0, lz0, lx1, lz1] = LIB_CARPORT;
  const roofDist = polyDist([[[lx0, lz0], [lx1, lz0], [lx1, lz1], [lx0, lz1]], ...CARPORTS.map((c) => c.q as P2[])], 9);
  const wallDist = polyDist(campus.buildings.map((q) => q.poly as P2[]), 9);
  // 停車場、路邊停車格裡面不長樹
  const parkPolys: P2[][] = [...LOTS.map((l) => l.poly), ...parkingRows().filter((r) => r.pad).map(rowQuad)];
  /** 這一點是不是已經在某一棵樹的樹冠底下 */
  const covered = (x: number, z: number) => {
    const i = Math.floor(x / 12), k = Math.floor(z / 12);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const c of bins.get(`${i + a},${k + b}`) ?? []) if (Math.hypot(c.x - x, c.z - z) < c.d * 0.54) return true;
    return false;
  };
  const clearings = critterClearings();
  /** 這裡能不能種：null＝可以、'move'＝壓到路或建築邊（可以往旁邊挪一點）、'no'＝不種 */
  const blocked = (xm: number, zm: number, row: boolean): 'move' | 'no' | null => {
    if (pointInPoly(xm, zm, trackNoTree) || roofDist(xm, zm) < 2.6 || parkPolys.some((p) => pointInPoly(xm, zm, p))) return 'no';
    if ((xm - sx) ** 2 + (zm - sz) ** 2 < 36 * 36) return 'no';
    if (big && (xm - big.x) ** 2 + (zm - big.z) ** 2 < 22 * 22) return 'no';
    // 圖資大樓、行政大樓正門前不種樹（照片上正門前是開闊的廣場、草坪，樹會擋住雨庇與門廊）
    for (const [ex, ez, er] of ENTRANCE_CLEAR) if ((xm - ex) ** 2 + (zm - ez) ** 2 < er * er) return 'no';
    // 棒球場、農場、咖啡園、狗舍裡面不種（樹列照種，櫻花在路邊）
    // 人文學院中庭是開闊的草地：只有兩棵大樹和幾株櫻花（2026-12-08、2026-12-23 使用者）
    if (!row && pointInPoly(xm, zm, HUM_COURT)) return 'no';
    if (!row && NO_TREE_POLYS.some((p) => pointInPoly(xm, zm, p))) return 'no';
    if (LIB_SIDE_PLAZAS.some((p) => pointInPoly(xm, zm, p))) return 'no'; // 圖書館兩側白色廣場：連行道樹也不種
    if (SHED_POLYS.some((p) => pointInPoly(xm, zm, p))) return 'no';
    const fixed = [...HUM_EAST_TREES, EDU_NORTH_PINE, ...LIB_TREES].some((q) => q[0] === xm && q[1] === zm); // 種在鋪面上的樹
    if (!fixed && extraClear.some((p) => pointInPoly(xm, zm, p))) return 'no';
    if (!fixed && pointInPoly(xm, zm, LIB_FRONT)) return 'no';
    const id = cellOf(g, xm, zm);
    if (id < 0 || !g.inside[id] || g.sdf[id] < 8) return 'no'; // 島緣圓角上不種
    const cv = g.cover[id];
    // 樹不站在水裡：池邊留 2.5 公尺
    for (let a = 0; a < 8; a++) { const q = cellOf(g, xm + Math.cos(a * 0.785) * 2.5, zm + Math.sin(a * 0.785) * 2.5); if (q >= 0 && g.cover[q] === C.Water) return 'move'; }
    if (clearings.some(([x, z, r]) => (xm - x) ** 2 + (zm - z) ** 2 < r * r)) return 'no'; // 小動物的家：樹太密會看不到牠們
    if (cv === C.Water || cv === C.Track || cv === C.Court || cv === C.Parking || cv === C.Paved) return 'no'; // 停車場裡的綠色是雜草
    if (!fixed && roadDist(xm, zm, 4, true) < 1.3) return 'move'; // 樹幹不站在路面上
    if (cv === C.Building || cv === C.Main || cv === C.Service || cv === C.Plaza) return 'move';
    return null;
  };
  /** 樹冠可以伸到馬路上方幾公尺：高的闊葉樹 2.2（街景最茂密的林蔭道，路中間還是看得到天空）；枝葉低的不伸出去 */
  const LOW = new Set<SpeciesId>(['cherry', 'taiwancherry', 'calocedrus', 'taiwania', 'baldcypress', 'sweetgum', 'bamboo', 'shrub', 'palm', 'barringtonia']);
  const put = (sp: SpeciesId, xm: number, zm: number, o: { d?: number; tint?: number; row?: boolean; free?: boolean } = {}) => {
    if (!o.free && blocked(xm, zm, !!o.row)) return null; // free：手動指定、確定種得下的（大樓圍起來的中庭）
    const w = SPECIES[sp].w, want = Math.max(w * (sp === 'cherry' || sp === 'taiwancherry' ? 0.8 : 0.55), o.d ?? w * (0.86 + rnd() * 0.28));
    const c: Cand = { sp, x: xm, z: zm, d: o.free ? want : Math.min(want, roofDist(xm, zm) * 1.84, (Math.max(0.6, wallDist(xm, zm)) + 1.2) * 1.84, (Math.max(1, roadDist(xm, zm, 12, true)) + (LOW.has(sp) ? 0.2 : 2.2)) * 1.7), tint: o.tint ?? 0.94 + rnd() * 0.12, row: !!o.row };
    cand.push(c);
    const key = `${Math.floor(xm / 12)},${Math.floor(zm / 12)}`, l = bins.get(key);
    if (l) l.push(c); else bins.set(key, [c]);
    return c;
  };
  const isForest = (x: number, z: number) => { const id = cellOf(g, x, z); return id >= 0 && (g.cover[id] === C.Forest || g.cover[id] === C.Outside); };
  /** 這裡的樹種：櫻花只在櫻花區（2026-12-09 使用者），其他照種植規則 */
  // 櫻花林靠主要道路的那一排：街景（r37、r52）是常綠樹和欒樹，櫻花退到後面
  const kind = (x: number, z: number): SpeciesId => (inCherry(x, z) && !(z < -240 && roadDist(x, z, 12, true) < 9) ? 'cherry' : speciesAt(x, z, rnd(), isForest(x, z)));

  // 1. 位置固定的樹：管理學院中庭的櫻花、人文學院中庭與東側、圖書館旁、教育學院北邊那棵松樹
  for (const [x, z] of COURT_CHERRIES) put('taiwancherry', x, z, { row: true, free: true });
  put('camphor', COURT_EVERGREEN[0], COURT_EVERGREEN[1], { row: true, free: true, d: 8.5 });
  for (const [x, z] of COURT_SHRUBS) put('shrub', x, z, { row: true, free: true });
  for (const [x, z] of HUM_CHERRIES) put('cherry', x, z, { row: true, free: true });
  for (const [x, z] of HUM_TREES) put('camphor', x, z, { row: true, free: true, d: 8.5 });
  for (const [x, z] of [...HUM_EAST_TREES, ...LIB_TREES]) put('camphor', x, z, { row: true });
  for (const [x, z] of LIB_NORTH_CYPRESS) put('calocedrus', x, z, { row: true, free: true, d: 3.9 });
  put('pine5', EDU_NORTH_PINE[0], EDU_NORTH_PINE[1], { row: true });

  // 2. 指定樹種的樹列：櫻花（櫻花步道、往福安宮）、勵學坡兩側的台灣肖楠
  type Row = (typeof campus.treeRows)[number];
  const along = (row: Row, f: (x: number, z: number) => void) => {
    for (let s = 1; s < row.pts.length; s++) {
      const [ax, az] = row.pts[s - 1], [bx, bz] = row.pts[s];
      const L = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / L, nz = (bx - ax) / L, off = row.off ?? 4;
      for (let d = 0; d < L; d += row.step ?? 10) for (const side of [-off, off]) f(ax + (bx - ax) * d / L + nx * side, az + (bz - az) * d / L + nz * side);
    }
  };
  for (const row of campus.treeRows) {
    if (row.species === 'cherry') along(row, (x, z) => put('cherry', x, z, { row: true }));
    else if (row.species === 'cypress') along(row, (x, z) => put('calocedrus', x, z, { row: true }));
  }

  // 3. 正射影像上量到的每一棵樹：壓到路或建築邊的往旁邊挪（地圖跟影像差一兩公尺），已經有樹列的地方不重複種
  const spots = treeSpots();
  let lumSum = 0;
  for (const s of spots) lumSum += s.lum;
  const lumAvg = lumSum / spots.length;
  for (const s of spots) {
    let { x, z } = s;
    const b = blocked(x, z, false);
    if (b === 'no') continue;
    if (b === 'move') {
      let ok = false;
      for (const r of [2.5, 5, 7.5]) {
        for (let a = 0; a < 8 && !ok; a++) { const nx = s.x + Math.cos(a * 0.785) * r, nz = s.z + Math.sin(a * 0.785) * r; if (!blocked(nx, nz, false)) { x = nx; z = nz; ok = true; } }
        if (ok) break;
      }
      if (!ok) continue;
    }
    if (nearest(x, z, Math.min(4.5, 1.6 + s.d * 0.22)) || nearest(x, z, 5.5, (q) => q.sp === 'cherry' && !!q.row)) continue;
    put(kind(x, z), x, z, { d: s.d, tint: Math.min(1.16, Math.max(0.84, 1 + (s.lum / lumAvg - 1) * 0.55)) });
  }

  // 4. 有座標紀錄的樹：把最近的那一棵換成正確樹種，附近沒有樹就補一棵
  for (const [sp, x, z, d] of POINTS) {
    const c = nearest(x, z, 11, (q) => q.sp !== 'cherry' && !q.row);
    if (c) { c.sp = sp; c.row = true; if (d) { c.x = x; c.z = z; c.d = d; } } else put(sp, x, z, { row: true, d });
  }

  // 5. 照片、街景核對過的樹列與全校道路兩側（2026-12-08 使用者：除了圖書館前，道路兩側都是樹木）：影像上漏掉的地方補滿
  for (const row of campus.treeRows) if (row.species !== 'cherry' && row.species !== 'cypress') along(row, (x, z) => { if (!nearest(x, z, 5)) put(kind(x, z), x, z, { row: true }); });
  for (const r of campus.roads) {
    if (r.kind !== 'main' && r.kind !== 'service') continue;
    // 學生餐廳北邊那條路（街景）：南側落葉地上一排大樹（離路邊 3 公尺）、北側在擋土牆後的草坡上
    const cafe = r.name === CAFE_ROAD.name, off = r.w / 2 + 3, step = 9;
    let carry = rnd() * step;
    for (let s = 1; s < r.pts.length; s++) {
      const [ax, az] = r.pts[s - 1], [bx, bz] = r.pts[s];
      const L = Math.hypot(bx - ax, bz - az);
      if (L < 1e-6) continue;
      const nx = -(bz - az) / L, nz = (bx - ax) / L;
      let d = carry;
      for (; d < L; d += step) for (const side of cafe ? [-(r.w / 2 + CAFE_ROAD.walk + 3), off] : [-off, off]) {
        const x = ax + (bx - ax) * d / L + nx * side, z = az + (bz - az) * d / L + nz * side;
        if (nearest(x, z, 6.5) || NO_TREE_POLYS.some((p) => pointInPoly(x, z, p))) continue;
        put(kind(x, z), x, z, { row: true });
      }
      carry = d - L;
    }
  }

  // 6. 樹林補滿（2026-12-23 使用者：以最茂密的為基準）：正射影像上有樹冠、或指定要茂密的樹林，還露出地面的地方補一棵
  const woods = [HIDDEN_FOREST, LIB_BACK_FOREST, SOUTH_FOREST, SAC_WOODS];
  for (let z0 = g.z0; z0 < g.z0 + g.nz * CELL_M; z0 += 5.5) for (let x0 = g.x0; x0 < g.x0 + g.nx * CELL_M; x0 += 5.5) {
    const x = x0 + (rnd() - 0.5) * 3, z = z0 + (rnd() - 0.5) * 3;
    const grove = x > PATH_GROVE[0] && x < PATH_GROVE[2] && z > PATH_GROVE[1] && z < PATH_GROVE[3];
    // 校區以外、但畫進島上的山坡和空地也種滿（2026-12-23 使用者）
    const beyond = !pointInPoly(x, z, campus.boundary as P2[]);
    if (covered(x, z) || !(beyond || grove || canopyAt(x, z) || (isForest(x, z) && woods.some((p) => pointInPoly(x, z, p))))) continue;
    const sp = beyond ? speciesAt(x, z, rnd(), true) : kind(x, z);
    put(sp, x, z, { d: SPECIES[sp].w * (beyond ? 1.15 + rnd() * 0.3 : isForest(x, z) ? 1.05 + rnd() * 0.3 : 0.8 + rnd() * 0.3) });
  }

  // 林緣的灌叢：車道穿過樹林的地方，路邊 3～9 公尺（街景 r17、r60、r63、r70：樹林邊緣是一整面綠）
  //    往校外的機車道、汽車道、桃米路整段都是；校園裡的大學路只有真的樹林才有（街景 r32、r37：樹下是乾淨的草地）
  for (const r of campus.roads) {
    if (r.kind !== 'main' && r.kind !== 'service') continue;
    const wild = /機車道|汽車道|汽車專用|桃米/.test(r.name ?? '');
    for (let s = 1; s < r.pts.length; s++) {
      const [ax, az] = r.pts[s - 1], [bx, bz] = r.pts[s], L = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / L, nz = (bx - ax) / L;
      for (let d = 0; d < L; d += 4.2) for (const side of [-1, 1]) for (const off of [r.w / 2 + 4.6 + rnd() * 1.4, r.w / 2 + 8.6 + rnd() * 1.6]) {
        const j = rnd() * 2, x = ax + (bx - ax) * (d + j) / L + nx * side * off, z = az + (bz - az) * (d + j) / L + nz * side * off;
        if (!(isForest(x, z) || (wild && (canopyAt(x, z) || canopyAt(x + nx * side * 6, z + nz * side * 6)))) || roadDist(x, z, 12, true) < 3.2 || wallDist(x, z) < 4 || nearest(x, z, 3.2, (c) => c.sp === 'shrub')) continue;
        put('shrub', x, z, { d: 4.6 + rnd() * 2.2 });
      }
    }
  }

  // 7. 人文學院、行政大樓旁各幾株櫻花（2026-12-09 使用者）
  for (const f of FEW) for (const c of cand) if (f.left > 0 && c.sp !== 'pine5' && c.sp !== 'taiwania' && c.sp !== 'flame' && c.sp !== 'shrub' && c.d < 8 && f.hit(c.x, c.z)) { f.left--; c.sp = 'cherry'; c.row = true; }

  // 超過上限：樹列全留，其他全島平均抽掉（正常不會超過）
  if (import.meta.env.DEV) console.info(`樹：${cand.length} 棵（上限 ${MAX_TREES}，其中灌叢 ${cand.filter((c) => c.sp === 'shrub').length}）`);
  const rows = cand.filter((c) => c.row).length;
  const keep = Math.min(1, (MAX_TREES - rows) / Math.max(1, cand.length - rows));
  // 手機抽掉的部分，用留下來的樹長大一點補回來，樹林一樣連成一片
  const wider = Math.min(1.34, Math.sqrt(1 / keep));
  const out = new Map<SpeciesId, Placement[]>();
  for (const c of cand) {
    if (!c.row && rnd() >= keep) continue;
    const def = SPECIES[c.sp], big = Math.min(1.4, Math.max(0.42, c.d / def.w)); // 樹冠是標準寬度的幾倍
    const id = cellOf(g, c.x, c.z);
    const p: Placement = { x: c.x * M, y: groundY(g, c.x, c.z) ?? g.h[id], z: c.z * M, sw: big * TREE_W * (c.row ? 1 : wider), sh: (0.5 + 0.5 * big) * (0.92 + rnd() * 0.16) * TREE_H, r: rnd() * Math.PI * 2, tint: c.tint };
    const l = out.get(c.sp);
    if (l) l.push(p); else out.set(c.sp, [p]);
  }
  // 打散（固定種子）：畫質降級時只畫前面幾成，全島平均變疏
  for (const a of out.values()) for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return out;
}

let PLACED: Map<SpeciesId, Placement[]> | null = null;
export function getTreePlacements() {
  if (!PLACED) PLACED = placeTrees();
  return PLACED;
}

const MAT = plainTree(new THREE.MeshStandardMaterial({ vertexColors: true, ...CLAY }));
// 近看的葉片紋理：手機省下來不畫
const MAT_NEAR = LITE ? MAT : leafy(new THREE.MeshStandardMaterial({ vertexColors: true, ...CLAY }));

/** 每種樹長幾個不同的版本（骨架完全重長）；棵數少的不用那麼多 */
const variantsOf = (n: number) => (n < 12 ? 1 : n < 90 || LITE ? 2 : n < 500 ? 3 : 4);

function SpeciesMesh({ sp, v, items }: { sp: SpeciesId; v: number; items: Placement[] }) {
  const lod = useMemo(() => {
    const matrices = new Float32Array(items.length * 16), colors = new Float32Array(items.length * 3);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    items.forEach((t, i) => {
      m.compose(p.set(t.x, t.y, t.z), q.setFromAxisAngle(up, t.r), s.set(t.sw, t.sh, t.sw)).toArray(matrices, i * 16);
      // 深淺照影像；再加一點點偏黃、偏藍的差別
      const warm = Math.sin(t.r * 5.3) * 0.055;
      colors[i * 3] = t.tint * (1 + warm); colors[i * 3 + 1] = t.tint; colors[i * 3 + 2] = t.tint * (1 - warm);
    });
    // 灌叢在樹冠底下，遠了看不到就不畫
    const levels = (sp === 'shrub' ? LEVELS.filter(([k]) => k !== 3 && k !== 4).map(([k, far]): [TreeLod, number] => [k, Math.min(far, 46)]) : LEVELS).map(([k, far]) => {
      const geo = () => { const t = buildTree(sp, k, v); registerTreeGeometry(t); return t.geo; }; // 靠近才做
      return { geo, mat: k === 0 || k === 3 ? MAT_NEAR : MAT, far };
    });
    return new LodInstances(levels, { count: items.length, matrices, colors, castShadow: true, receiveShadow: true, depth: TREE_DEPTH });
  }, [items, sp, v]);
  useEffect(() => () => lod.dispose(), [lod]);
  useFrame(({ camera, gl: r }) => lod.update(camera, r.info.render.frame));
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
  // 每種樹再依版本分組（清單已經打散，照順序輪流分就是隨機的）
  const groups = useMemo(() => [...getTreePlacements()].flatMap(([sp, items]) => {
    const n = variantsOf(items.length);
    return Array.from({ length: n }, (_, v) => ({ sp, v, items: items.filter((_t, i) => i % n === v) }));
  }), []);
  return (
    <group name="trees">
      {groups.map(({ sp, v, items }) => <SpeciesMesh key={`${sp}${v}`} sp={sp} v={v} items={items} />)}
    </group>
  );
}
