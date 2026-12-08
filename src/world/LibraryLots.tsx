// 圖書資訊大樓北邊的兩個停車場（2026-12-08 使用者附空拍）：機車停車場停一排排機車、圖資大樓停車場停幾台車。
// 地面鋪面、周圍的樹在 grid.ts（areas、treeRows）；這裡只放車。

import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { CLAY, M } from '../lib/config';
import { mulberry32 } from '../lib/rng';
import { getGrid, groundY } from './grid';
import { pointInPoly } from '../lib/geo';
import { LIB_CAR_LOT, LIB_MOTO_LOT } from './spotsHidden';

const K = M * 1.6;
const SCOOTER_COLORS = ['#E9E6DF', '#3D4A5C', '#B33A3A', '#2E2E30', '#7FA7C9', '#D9C27A'];
const CAR_COLORS = ['#F2F2F0', '#9AA0A6', '#2F3438', '#7A1F24', '#3B5B8A'];

interface Inst { x: number; y: number; z: number; color: string; rot: number }

function layout() {
  const g = getGrid();
  const rnd = mulberry32(1208);
  const scooters: Inst[] = [], cars: Inst[] = [];
  const box = (poly: number[][]) => [Math.min(...poly.map((p) => p[0])), Math.min(...poly.map((p) => p[1])), Math.max(...poly.map((p) => p[0])), Math.max(...poly.map((p) => p[1]))];
  for (const lot of [LIB_MOTO_LOT]) {
    const [x0, z0, x1, z1] = box(lot);
    // 東西向一排排，每排機車頭朝南北交錯
    for (let z = z0 + 2; z < z1 - 1.5; z += 4) for (let x = x0 + 1; x < x1 - 0.8; x += 1.1) {
      if (rnd() < 0.18 || !pointInPoly(x, z, lot)) continue;
      scooters.push({ x, z, y: groundY(g, x, z) ?? 0, color: SCOOTER_COLORS[Math.floor(rnd() * SCOOTER_COLORS.length)], rot: (Math.round((z - z0) / 4) % 2) * Math.PI });
    }
  }
  {
    const [x0, z0, x1, z1] = box(LIB_CAR_LOT);
    for (const z of [z0 + 4, z1 - 4]) for (let x = x0 + 2.5; x < x1 - 2; x += 3) {
      if (rnd() < 0.35) continue;
      cars.push({ x, z, y: groundY(g, x, z) ?? 0, color: CAR_COLORS[Math.floor(rnd() * CAR_COLORS.length)], rot: 0 });
    }
  }
  return { scooters, cars };
}

function Fleet({ list, geo }: { list: Inst[]; geo: THREE.BufferGeometry }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ ...CLAY }), []);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const o = new THREE.Object3D(), c = new THREE.Color();
    list.forEach((s, i) => {
      o.position.set(s.x * M, s.y, s.z * M);
      o.rotation.set(0, s.rot, 0);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      m.setColorAt(i, c.set(s.color));
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [list]);
  return <instancedMesh ref={ref} args={[geo, mat, list.length]} castShadow receiveShadow />;
}

export function LibraryLots() {
  const { scooters, cars } = useMemo(layout, []);
  // 機車：車身＋座墊一塊圓角盒（沿 z 長）；汽車：車身＋車頂
  const scooterGeo = useMemo(() => {
    const body = new THREE.BoxGeometry(0.55 * K, 0.7 * K, 1.6 * K); body.translate(0, 0.45 * K, 0);
    const seat = new THREE.BoxGeometry(0.45 * K, 0.25 * K, 0.8 * K); seat.translate(0, 0.9 * K, 0.25 * K);
    const g = mergeBoxes([body, seat]);
    return g;
  }, []);
  const carGeo = useMemo(() => {
    const body = new THREE.BoxGeometry(1.8 * K, 0.9 * K, 4.2 * K); body.translate(0, 0.6 * K, 0);
    const cab = new THREE.BoxGeometry(1.6 * K, 0.7 * K, 2.2 * K); cab.translate(0, 1.4 * K, -0.2 * K);
    return mergeBoxes([body, cab]);
  }, []);
  return (
    <group>
      <Fleet list={scooters} geo={scooterGeo} />
      <Fleet list={cars} geo={carGeo} />
    </group>
  );
}

function mergeBoxes(list: THREE.BufferGeometry[]) {
  const pos: number[] = [], nor: number[] = [], idx: number[] = [];
  let base = 0;
  for (const g of list) {
    const p = g.getAttribute('position'), n = g.getAttribute('normal'), ix = g.getIndex()!;
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); }
    for (let i = 0; i < ix.count; i++) idx.push(ix.getX(i) + base);
    base += p.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setIndex(idx);
  return out;
}
