// 地標導覽：鏡頭飛去的目標點（場景座標，懸浮群組內）與鏡頭相對位置。

import * as THREE from 'three';
import { campus } from '../data/types';
import { M } from '../lib/config';
import { centroid, type P2 } from '../lib/geo';
import type { AnimalKey, FlyKey } from '../state/store';
import { getBuildings } from './buildingGeometry';
import { getGrid, groundY } from './grid';
import { BUS_STOP, SHEEP_SPOT, SUN_POND } from './campusExtras';
import { MOTO_STELE } from './CampusGate';
import { WH } from './spotsHidden';

export interface Spot { label: string; target: THREE.Vector3; offset: THREE.Vector3 }

export const OVERVIEW_CAM = new THREE.Vector3(158, 104, 186);
export const OVERVIEW_TARGET = new THREE.Vector3(-4, -6, 6);

let SPOTS: Record<FlyKey, Spot> | null = null;
export function getSpots(): Record<FlyKey, Spot> {
  if (SPOTS) return SPOTS;
  const g = getGrid();
  const tops = getBuildings().topOf;
  const avg = (names: string[]): P2 => {
    const cs = names.map((n) => campus.buildings.find((b) => b.name === n)).filter(Boolean).map((b) => centroid(b!.poly));
    return [cs.reduce((s, c) => s + c[0], 0) / cs.length, cs.reduce((s, c) => s + c[1], 0) / cs.length];
  };
  const at = (xz: P2, y: number) => new THREE.Vector3(xz[0] * M, y, xz[1] * M);
  const lib = avg(['圖書資訊大樓']);
  const dorm = avg(['男研究生宿舍', '女研究生宿舍']);
  const admin = avg(['行政大樓']);
  const cherryArea = campus.areas.find((a) => a.name === '櫻花步道大草皮');
  const cherry = cherryArea ? centroid(cherryArea.poly) : ([0, -300] as P2);
  SPOTS = {
    overview: { label: '全島', target: OVERVIEW_TARGET.clone(), offset: OVERVIEW_CAM.clone().sub(OVERVIEW_TARGET) },
    library: { label: '圖書館', target: at(lib, (tops.get('圖書資訊大樓') ?? 3) * 0.55), offset: new THREE.Vector3(15, 9, 14) },
    gradDorm: { label: '研究生宿舍', target: at(dorm, (tops.get('男研究生宿舍') ?? 3) * 0.55), offset: new THREE.Vector3(14, 11, 17) },
    cherry: { label: '櫻花區', target: at(cherry, (groundY(g, cherry[0], cherry[1]) ?? 2) + 1), offset: new THREE.Vector3(10, 11, 22) },
    sheep: { label: '小羊拍照區', target: at(SHEEP_SPOT, (groundY(g, SHEEP_SPOT[0], SHEEP_SPOT[1]) ?? 0) + 0.3), offset: new THREE.Vector3(3.5, 3.2, 5.5) },
    motoGate: { label: '桃米坑機車道校門口', target: at([MOTO_STELE.x, MOTO_STELE.z], (groundY(g, MOTO_STELE.x, MOTO_STELE.z) ?? 0) + 0.6), offset: new THREE.Vector3(-4.2, 6, 5.8) },
    busStop: { label: '學人會館公車站', target: at([BUS_STOP.x + 4, BUS_STOP.z], (groundY(g, BUS_STOP.x, BUS_STOP.z) ?? 0) + 0.6), offset: new THREE.Vector3(6, 5, 6.5) },
    sunPond: { label: '日池', target: at(SUN_POND, (groundY(g, SUN_POND[0], SUN_POND[1]) ?? 0) + 0.3), offset: new THREE.Vector3(5, 6, 8) },
    // 咆嘯山莊：鏡頭從東南方看石磚步道、鐵網門、前後棟（2026-12-09）
    wuthering: { label: '咆嘯山莊', target: at([WH.ax, -560], (groundY(g, WH.ax, -560) ?? 0) + 0.4), offset: new THREE.Vector3(7, 7.5, 9.5) },
    admin: { label: '行政大樓', target: at(admin, (tops.get('行政大樓') ?? 3) * 0.55), offset: new THREE.Vector3(20, 9, 9) },
  };
  return SPOTS;
}

/** 跟隨動物時的鏡頭距離（鳥飛得高、看大一點） */
export const FOLLOW_OFFSET: Record<AnimalKey, THREE.Vector3> = {
  magpie: new THREE.Vector3(5, 3, 7),
  eagle: new THREE.Vector3(9, 5, 12),
  muntjac: new THREE.Vector3(3.2, 2.2, 4.2),
  hare: new THREE.Vector3(2.8, 1.9, 3.6),
  pangolin: new THREE.Vector3(2.6, 4.6, 3.2), // 牠常走林緣，鏡頭拉高一點往下看，才不會被樹冠擋住
};
