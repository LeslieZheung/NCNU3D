// 戶外體育場（田徑場）、宿舍旁球場的迷你投光燈柱（2026-12-09 使用者，CampusLightingSchedule）：
// 17:30 亮、21:30 整「啪」一聲瞬間熄滅（模擬球場定時斷電；2026-12-09 起跟建築物一樣 21:30）。時間表在 campusLights.ts。
// 效能：不新增任何 PointLight——燈柱一個 InstancedMesh、燈頭（發光小球）一個 InstancedMesh、光暈一個 Points，共 3 個 draw call。

import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { campus } from '../data/types';
import { BUILDING_EXAG, M } from '../lib/config';
import { bbox, type P2 } from '../lib/geo';
import { live } from '../state/store';
import { campusLightsAt, type CampusLights } from './campusLights';
import { getGrid, groundY } from './grid';
import { glowTexture } from './materials';
import { skyNow } from './skyNow';
import { TRACK } from './spotsHidden';

/** 1 公尺在燈柱上＝幾個場景單位（跟路燈一樣放大） */
const U = M * BUILDING_EXAG * 1.25;
const POLE_H = 9; // 公尺
/** 燈頭：橫桿上 2 × 2 顆小球 */
const HEADS: Array<[number, number]> = [[-0.45, 0.25], [0.45, 0.25], [-0.45, -0.25], [0.45, -0.25]];

/** 燈柱位置（OSM 公尺）＋朝向（燈頭面向場地中心） */
function polePlaces(): Array<{ x: number; z: number; face: number }> {
  const out: Array<{ x: number; z: number; face: number }> = [];
  // 田徑場：直道兩端外側，四個角各一根
  const { c, u, half, r } = TRACK;
  const n: P2 = [-u[1], u[0]];
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    const x = c[0] + u[0] * a * (half * 0.75) + n[0] * b * (r + 14), z = c[1] + u[1] * a * (half * 0.75) + n[1] * b * (r + 14);
    out.push({ x, z, face: Math.atan2(c[0] - x, c[1] - z) });
  }
  // 宿舍旁球場：整片球場的四個角外側
  const courts = campus.areas.filter((a) => a.kind === 'court');
  if (courts.length) {
    const bs = courts.map((a) => bbox(a.poly));
    const minX = Math.min(...bs.map((b) => b.minX)) - 3, maxX = Math.max(...bs.map((b) => b.maxX)) + 3;
    const minZ = Math.min(...bs.map((b) => b.minZ)) - 3, maxZ = Math.max(...bs.map((b) => b.maxZ)) + 3;
    const cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
    for (const x of [minX, maxX]) for (const z of [minZ, maxZ]) out.push({ x, z, face: Math.atan2(cx - x, cz - z) });
  }
  return out;
}

export function Floodlights() {
  const places = useMemo(() => {
    const g = getGrid();
    return polePlaces().map((p) => ({ ...p, y: groundY(g, p.x, p.z) ?? 0 }));
  }, []);
  const poleRef = useRef<THREE.InstancedMesh>(null);
  const headRef = useRef<THREE.InstancedMesh>(null);
  const geos = useMemo(() => {
    const post = new THREE.CylinderGeometry(0.1, 0.16, POLE_H, 8);
    post.translate(0, POLE_H / 2, 0);
    const bar = new THREE.BoxGeometry(1.4, 0.1, 0.12);
    bar.translate(0, POLE_H + 0.05, 0);
    post.deleteAttribute('uv'); bar.deleteAttribute('uv');
    const pole = mergeGeometries([post, bar], false)!;
    pole.scale(U, U, U);
    const head = new THREE.SphereGeometry(0.22, 12, 8);
    head.scale(U, U, U);
    return { pole, head };
  }, []);
  const poleMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#8A93A0', roughness: 0.6, metalness: 0.25 }), []);
  // 燈頭：白天、熄燈時是暗灰色小球，亮燈時自發光暖白
  const headMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#4B5563', emissive: '#FFF4D6', emissiveIntensity: 0, roughness: 0.4 }), []);
  const halo = useMemo(() => {
    const pos: number[] = [];
    for (const p of places) {
      const s = Math.sin(p.face), co = Math.cos(p.face);
      for (const [hx, hy] of HEADS) pos.push((p.x * M) + co * hx * U, p.y + (POLE_H + 0.35 + hy) * U, (p.z * M) - s * hx * U);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ size: 2.2, map: glowTexture(), color: '#FFF1CF', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    return { geo, mat };
  }, [places]);

  useEffect(() => {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3();
    places.forEach((p, i) => {
      q.setFromAxisAngle(up, p.face + Math.PI / 2);
      poleRef.current?.setMatrixAt(i, m.compose(v.set(p.x * M, p.y, p.z * M), q, s));
      HEADS.forEach(([hx, hy], k) => {
        const sn = Math.sin(p.face), co = Math.cos(p.face);
        headRef.current?.setMatrixAt(i * HEADS.length + k, m.compose(v.set(p.x * M + co * hx * U, p.y + (POLE_H + 0.35 + hy) * U, p.z * M - sn * hx * U), q, s));
      });
    });
    for (const r of [poleRef.current, headRef.current]) {
      if (!r) continue;
      r.instanceMatrix.needsUpdate = true;
      r.computeBoundingSphere();
    }
  }, [places]);

  const cl = useMemo(() => ({}) as CampusLights, []);
  useFrame(() => {
    // 21:30 整瞬間關（flood 直接變 0，不慢慢暗）
    const k = campusLightsAt(live.hour, cl).flood * skyNow.lightsOn;
    headMat.emissiveIntensity = 2.6 * k;
    headMat.color.set(k > 0.01 ? '#FFF4D6' : '#4B5563');
    halo.mat.opacity = 0.55 * k;
    halo.mat.visible = k > 0.01;
  });

  return (
    <group>
      <instancedMesh ref={poleRef} args={[geos.pole, poleMat, places.length]} castShadow />
      <instancedMesh ref={headRef} args={[geos.head, headMat, places.length * HEADS.length]} />
      <points geometry={halo.geo} material={halo.mat} renderOrder={2} />
    </group>
  );
}
