// 建築（黏土玩具風）：牆、線條、屋頂板＝每種顏色一個 mesh；窗、門、瓦片、陽台＝InstancedMesh。
// 全部是霧面軟陶材質（roughness 0.88、metalness 0.02）；窗戶玻璃獨立材質，黃昏、夜晚暖黃自發光。

import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CLAY, LITE } from '../lib/config';
import { DOOR_H, DOOR_W, getBuildings, MAT_COLOR, WIN_H, WIN_W, type Inst } from './buildingGeometry';
import { stepJelly, withJelly } from './jelly';
import { skyNow } from './skyNow';

const CREAM = '#FAF3E8';
const DOOR_BLUE = '#3E5F9E';

function roundRect(w: number, h: number, r: number, x = 0, y = 0) {
  const s = new THREE.Shape();
  const x0 = x - w / 2, y0 = y - h / 2;
  s.moveTo(x0 + r, y0);
  s.lineTo(x0 + w - r, y0); s.quadraticCurveTo(x0 + w, y0, x0 + w, y0 + r);
  s.lineTo(x0 + w, y0 + h - r); s.quadraticCurveTo(x0 + w, y0 + h, x0 + w - r, y0 + h);
  s.lineTo(x0 + r, y0 + h); s.quadraticCurveTo(x0, y0 + h, x0, y0 + h - r);
  s.lineTo(x0, y0 + r); s.quadraticCurveTo(x0, y0, x0 + r, y0);
  return s;
}
function archShape(w: number, h: number) {
  const s = new THREE.Shape();
  const r = w / 2;
  s.moveTo(-r, 0); s.lineTo(r, 0); s.lineTo(r, h - r);
  s.absarc(0, h - r, r, 0, Math.PI, false);
  s.lineTo(-r, 0);
  return s;
}
const extrude = (shape: THREE.Shape, depth: number, bevel: number) => {
  // 窗框、門框每棟樓上千個：圓角段數電腦 2／4（原本 3／6，一個窗框 2,228 面，太多）；手機不做斜角、圓角 2 段
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0 && !LITE, bevelThickness: bevel, bevelSize: bevel, bevelSegments: LITE ? 1 : 2, curveSegments: LITE ? 2 : 4 });
  g.deleteAttribute('uv');
  return g;
};

/** 窗框：厚厚的奶油白圓角框＋十字窗櫺（照參考圖的白窗框） */
function windowFrameGeometry() {
  const fr = 0.055;
  const outer = roundRect(WIN_W + fr * 2, WIN_H + fr * 2, 0.08);
  outer.holes.push(roundRect(WIN_W, WIN_H, 0.05));
  const frame = extrude(outer, 0.03, 0.014);
  const bars = [
    extrude(roundRect(0.026, WIN_H, 0.01), 0.018, 0.004),
    extrude(roundRect(WIN_W, 0.026, 0.01), 0.018, 0.004),
  ];
  const sill = extrude(roundRect(WIN_W + fr * 2 + 0.06, 0.045, 0.02, 0, -WIN_H / 2 - fr), 0.07, 0.012);
  const g = mergeGeometries([frame, ...bars, sill], false)!;
  return g;
}
function glassGeometry() {
  const g = new THREE.ShapeGeometry(roundRect(WIN_W + 0.01, WIN_H + 0.01, 0.05), 4);
  g.deleteAttribute('uv');
  g.translate(0, 0, 0.005);
  return g;
}
function doorFrameGeometry() {
  const fr = 0.06;
  const outer = archShape(DOOR_W + fr * 2, DOOR_H + fr);
  const hole = archShape(DOOR_W, DOOR_H);
  outer.holes.push(new THREE.Path(hole.getPoints(12).reverse()));
  return extrude(outer, 0.035, 0.015);
}
function doorPanelGeometry() {
  const g = extrude(archShape(DOOR_W, DOOR_H), 0.02, 0);
  g.translate(0, 0, -0.005);
  return g;
}
function balconyGeometry() {
  const slab = new RoundedBoxGeometry(0.56, 0.06, 0.24, 2, 0.025);
  slab.translate(0, 0, 0.12);
  const rail = new RoundedBoxGeometry(0.56, 0.035, 0.035, 2, 0.015);
  rail.translate(0, 0.2, 0.225);
  const parts: THREE.BufferGeometry[] = [slab, rail];
  for (const x of [-0.26, -0.13, 0, 0.13, 0.26]) {
    const post = new THREE.CylinderGeometry(0.012, 0.012, 0.17, 5);
    post.translate(x, 0.115, 0.225);
    parts.push(post);
  }
  return mergeGeometries(parts.map((p) => { p.deleteAttribute('uv'); return p.index ? p.toNonIndexed() : p; }), false)!;
}
function tileGeometry() {
  const g = new THREE.CylinderGeometry(1, 1, 1, 8, 1);
  g.deleteAttribute('uv');
  g.rotateX(Math.PI / 2); // 軸朝 +z（往外）
  return g;
}

/** 窗戶材質：白天淡藍玻璃；黃昏、夜晚暖黃自發光（每扇窗 aLit 決定幾點熄燈） */
function makeWindowMaterial(litCut: { value: number }) {
  const m = new THREE.MeshStandardMaterial({ color: '#9CC6E8', roughness: 0.3, metalness: 0.05, emissive: new THREE.Color('#ffb54f'), emissiveIntensity: 0 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uLitCut = litCut;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aLit;\nvarying float vLit;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLit = aLit;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vLit;\nuniform float uLitCut;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= step(uLitCut, vLit) * (0.65 + 0.35 * vLit);\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.2, 0.3), step(uLitCut, 1.0) * (1.0 - step(uLitCut, vLit)) * 0.85);');
  };
  m.customProgramCacheKey = () => 'ncnu-window';
  return m;
}

/** 依實例資料擺好 InstancedMesh（stride＝每筆幾個數；位置 0..2、旋轉 3、建築編號在 bldAt） */
function useInstances(ref: React.RefObject<THREE.InstancedMesh | null>, inst: Inst, stride: number, bldAt: number, extra?: (i: number, o: number, m: THREE.InstancedMesh) => void) {
  useEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1);
    const up = new THREE.Vector3(0, 1, 0);
    const bld = new Float32Array(inst.count);
    for (let i = 0; i < inst.count; i++) {
      const o = i * stride;
      p.set(inst.data[o], inst.data[o + 1], inst.data[o + 2]);
      q.setFromAxisAngle(up, inst.data[o + 3]);
      mesh.setMatrixAt(i, m.compose(p, q, s));
      bld[i] = inst.data[o + bldAt];
      extra?.(i, o, mesh);
    }
    mesh.geometry.setAttribute('aBld', new THREE.InstancedBufferAttribute(bld, 1));
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [ref, inst, stride, bldAt, extra]);
}

export function Buildings() {
  const built = useMemo(() => getBuildings(), []);
  const litCut = useMemo(() => ({ value: 1.1 }), []);
  const winMat = useMemo(() => withJelly(makeWindowMaterial(litCut), 'win'), [litCut]);
  const mats = useMemo(() => {
    const out = new Map<string, THREE.Material>();
    for (const k of built.geoms.keys()) out.set(k, withJelly(new THREE.MeshStandardMaterial({ color: MAT_COLOR[k], ...CLAY }), 'b'));
    return out;
  }, [built]);
  const creamMat = useMemo(() => withJelly(new THREE.MeshStandardMaterial({ color: CREAM, ...CLAY }), 'i'), []);
  const doorMat = useMemo(() => withJelly(new THREE.MeshStandardMaterial({ color: DOOR_BLUE, ...CLAY }), 'i'), []);
  const tileMat = useMemo(() => withJelly(new THREE.MeshStandardMaterial({ color: '#ffffff', ...CLAY }), 'i'), []);

  const geos = useMemo(() => {
    const win = glassGeometry();
    win.setAttribute('aLit', new THREE.InstancedBufferAttribute(new Float32Array(built.windows.count), 1));
    return { frame: windowFrameGeometry(), win, doorF: doorFrameGeometry(), doorP: doorPanelGeometry(), balc: balconyGeometry(), tile: tileGeometry() };
  }, [built]);

  const frameRef = useRef<THREE.InstancedMesh>(null);
  const glassRef = useRef<THREE.InstancedMesh>(null);
  const doorFRef = useRef<THREE.InstancedMesh>(null);
  const doorPRef = useRef<THREE.InstancedMesh>(null);
  const balcRef = useRef<THREE.InstancedMesh>(null);
  const tileRef = useRef<THREE.InstancedMesh>(null);

  const setLit = useMemo(() => (i: number, o: number, mesh: THREE.InstancedMesh) => {
    (mesh.geometry.getAttribute('aLit') as THREE.InstancedBufferAttribute).setX(i, built.windows.data[o + 4]);
    if (i === built.windows.count - 1) mesh.geometry.getAttribute('aLit').needsUpdate = true;
  }, [built]);
  useInstances(frameRef, built.windows, 6, 5);
  useInstances(glassRef, built.windows, 6, 5, setLit);
  useInstances(doorFRef, built.doors, 5, 4);
  useInstances(doorPRef, built.doors, 5, 4);
  useInstances(balcRef, built.balconies, 5, 4);

  // 瓦片：位置、朝外、往下傾、長度、顏色（紅瓦／藍瓦／行政大樓灰藍瓦）
  useEffect(() => {
    const mesh = tileRef.current;
    const t = built.tiles;
    if (!mesh) return;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), p = new THREE.Vector3(), s = new THREE.Vector3();
    // 瓦片顏色編號：0 紅瓦、1 藍瓦、2 行政大樓的灰藍瓦（跟屋頂板同色、亮一點）
    const pal = (['roof:red', 'roof:blue', 'roof:slate'] as const).map((k) => new THREE.Color(MAT_COLOR[k]).offsetHSL(0, 0, 0.04));
    const c = new THREE.Color();
    const bld = new Float32Array(t.count);
    for (let i = 0; i < t.count; i++) {
      const o = i * 9;
      p.set(t.data[o], t.data[o + 1], t.data[o + 2]);
      q.setFromEuler(e.set(t.data[o + 4], t.data[o + 3], 0));
      s.set(0.075, 0.075, t.data[o + 5]);
      mesh.setMatrixAt(i, m.compose(p, q, s));
      mesh.setColorAt(i, c.copy(pal[t.data[o + 8]] ?? pal[0]).multiplyScalar(t.data[o + 6]));
      bld[i] = t.data[o + 7];
    }
    mesh.geometry.setAttribute('aBld', new THREE.InstancedBufferAttribute(bld, 1));
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [built]);

  // 黃昏、夜晚：窗戶亮起；Q 彈動畫
  useFrame(({ clock }) => {
    const w = skyNow.window;
    winMat.emissiveIntensity = w > 0.01 ? 0.6 + 1.8 * w : 0;
    litCut.value = 1 - 0.92 * w;
    stepJelly(clock.elapsedTime);
  });

  return (
    <group>
      {[...built.geoms].map(([k, g]) => (
        <mesh key={k} geometry={g} material={mats.get(k)} castShadow receiveShadow userData={{ buildings: true }} />
      ))}
      <instancedMesh ref={tileRef} args={[geos.tile, tileMat, Math.max(1, built.tiles.count)]} castShadow receiveShadow userData={{ buildings: true }} />
      <instancedMesh ref={frameRef} args={[geos.frame, creamMat, Math.max(1, built.windows.count)]} userData={{ buildings: true }} />
      <instancedMesh ref={glassRef} args={[geos.win, winMat, Math.max(1, built.windows.count)]} userData={{ buildings: true }} />
      <instancedMesh ref={doorFRef} args={[geos.doorF, creamMat, Math.max(1, built.doors.count)]} userData={{ buildings: true }} />
      <instancedMesh ref={doorPRef} args={[geos.doorP, doorMat, Math.max(1, built.doors.count)]} userData={{ buildings: true }} />
      <instancedMesh ref={balcRef} args={[geos.balc, creamMat, Math.max(1, built.balconies.count)]} castShadow userData={{ buildings: true }} />
      {built.fountains.map((f, i) => (
        <group key={i} position={[f.x, f.y, f.z]}>
          <mesh position={[0, 0.07, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.58, 0.64, 0.14, 24]} />
            <meshStandardMaterial color={CREAM} {...CLAY} />
          </mesh>
          <mesh position={[0, 0.145, 0]}>
            <cylinderGeometry args={[0.5, 0.5, 0.02, 24]} />
            <meshStandardMaterial color="#7FC4E6" roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.32, 0]}>
            <sphereGeometry args={[0.13, 16, 12]} />
            <meshStandardMaterial color="#d6efff" transparent opacity={0.75} roughness={0.2} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
