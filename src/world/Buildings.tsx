// 建築（黏土玩具風）：牆、線條、屋頂板＝每種顏色一個 mesh；窗、門、瓦片、陽台＝InstancedMesh。
// 全部是霧面軟陶材質（roughness 0.88、metalness 0.02）；窗戶玻璃獨立材質，黃昏、夜晚暖黃自發光。

import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CLAY, LITE } from '../lib/config';
import { DOOR_H, DOOR_W, getBuildings, MAT_COLOR, WIN_H, WIN_W, type Inst } from './buildingGeometry';
import { campus } from '../data/types';
import { live } from '../state/store';
import { campusLightsAt, dormFewCount, type CampusLights } from './campusLights';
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

/** 窗戶分組（2026-12-09 使用者：照暨大真實作息亮燈，見 campusLights.ts） */
const WIN_GROUP: Record<string, number> = {
  圖書資訊大樓: 1,
  學生活動中心: 2, 體育健康中心: 2,
  男生宿舍: 3, 女生宿舍: 3, 男研究生宿舍: 3, 女研究生宿舍: 3,
};
/** 每扇窗的燈色（instanceColor）：圖書館書香黃、活動中心暖白、宿舍讀書暖黃／螢幕冷白混著、其他暖橘 */
const WIN_COLOR = {
  lib: new THREE.Color('#FFE082'), sac: new THREE.Color('#FFF1D8'),
  dormWarm: new THREE.Color('#FFD54F'), dormCool: new THREE.Color('#E1F5FE'), other: new THREE.Color('#ffb54f'),
};

/** 窗戶材質：白天淡藍玻璃；夜裡照作息自發光。所有窗戶（含宿舍數百扇）是同一個 InstancedMesh、同一個材質：
 *  每扇窗的燈色放 instanceColor（不染玻璃本身的顏色，只當自發光顏色），亮不亮在著色器裡照分組與時間算，不用每幀改 CPU 資料。
 *  aGrp：0 不亮、1 圖書館、2 活動中心／體育館、3 宿舍、4 其他夜裡亮燈的大樓（照舊跟著天色）；aLit＝每扇窗固定的亂數；aF0＝1 樓 */
function makeWindowMaterial(u: Record<string, { value: number }>) {
  const m = new THREE.MeshStandardMaterial({ color: '#9CC6E8', roughness: 0.3, metalness: 0.05, emissive: new THREE.Color('#ffffff'), emissiveIntensity: 1 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aLit;\nattribute float aGrp;\nattribute float aF0;\nvarying float vLit;\nvarying float vGrp;\nvarying float vF0;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLit = aLit; vGrp = aGrp; vF0 = aF0;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
varying float vLit; varying float vGrp; varying float vF0;
uniform float uHour, uLibMain, uLibCut, uLibSafe, uSac, uDormP, uDormJ, uLitCut, uGenI, uNight, uMaster;
float winLit() {
  if (vGrp < 0.5) return 0.0;
  if (vGrp < 1.5) return max(uLibMain * step(vLit, uLibCut), vF0 * uLibSafe) * 1.2;
  if (vGrp < 2.5) return uSac;
  if (vGrp < 3.5) {
    // 宿舍：每 15 分鐘（虛擬時間）一格，格子換了就有一部分窗戶隨機切換開關
    float slot = floor(uHour * 4.0);
    float r = fract(sin(dot(vec2(vLit * 517.3, slot), vec2(12.9898, 78.233))) * 43758.5453);
    float v = vLit * (1.0 - uDormJ) + uDormJ * r;
    return step(v, uDormP) * 0.95;
  }
  return step(uLitCut, vLit) * (0.65 + 0.35 * vLit) * uGenI;
}`)
      .replace('#include <color_fragment>', '')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
float wl = winLit() * uMaster;
#ifdef USE_INSTANCING_COLOR
totalEmissiveRadiance = vColor.rgb * wl;
#else
totalEmissiveRadiance = vec3(1.0, 0.71, 0.31) * wl;
#endif
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.2, 0.3), uNight * (1.0 - step(0.005, wl)) * 0.85);`);
  };
  m.customProgramCacheKey = () => 'ncnu-window-schedule';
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
  const wu = useMemo(() => Object.fromEntries(['uHour', 'uLibMain', 'uLibCut', 'uLibSafe', 'uSac', 'uDormP', 'uDormJ', 'uLitCut', 'uGenI', 'uNight', 'uMaster'].map((k) => [k, { value: 0 }])) as Record<string, { value: number }>, []);
  const winMat = useMemo(() => withJelly(makeWindowMaterial(wu), 'win'), [wu]);
  const cl = useMemo(() => ({}) as CampusLights, []);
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
    win.setAttribute('aGrp', new THREE.InstancedBufferAttribute(new Float32Array(built.windows.count), 1));
    win.setAttribute('aF0', new THREE.InstancedBufferAttribute(new Float32Array(built.windows.count), 1));
    return { frame: windowFrameGeometry(), win, doorF: doorFrameGeometry(), doorP: doorPanelGeometry(), balc: balconyGeometry(), tile: tileGeometry() };
  }, [built]);

  const frameRef = useRef<THREE.InstancedMesh>(null);
  const glassRef = useRef<THREE.InstancedMesh>(null);
  const doorFRef = useRef<THREE.InstancedMesh>(null);
  const doorPRef = useRef<THREE.InstancedMesh>(null);
  const balcRef = useRef<THREE.InstancedMesh>(null);
  const tileRef = useRef<THREE.InstancedMesh>(null);

  // 每扇窗：分組、亂數、是不是 1 樓、燈色；宿舍窗戶依亂數排名（凌晨只剩前幾扇亮）
  const winInfo = useMemo(() => {
    const d = built.windows.data, n = built.windows.count;
    const grp = new Float32Array(n), lit = new Float32Array(n), f0 = new Float32Array(n);
    const minY = new Map<number, number>();
    for (let i = 0; i < n; i++) { const b = d[i * 6 + 5], y = d[i * 6 + 1]; minY.set(b, Math.min(minY.get(b) ?? Infinity, y)); }
    let dorm = 0;
    for (let i = 0; i < n; i++) {
      const o = i * 6, l = d[o + 4], b = d[o + 5];
      const g = WIN_GROUP[campus.buildings[b]?.name ?? ''] ?? (l >= 0 ? 4 : 0);
      grp[i] = g;
      lit[i] = Math.max(0, l);
      f0[i] = d[o + 1] - (minY.get(b) ?? 0) < 0.3 ? 1 : 0;
      if (g === 3) dorm++;
    }
    // 宿舍的亂數重新排成 0..1 均勻分布（照比例亮燈才準）
    const di = [...grp.keys()].filter((i) => grp[i] === 3).sort((x, y) => lit[x] - lit[y]);
    di.forEach((i, r) => { lit[i] = (r + 0.5) / Math.max(1, di.length); });
    return { grp, lit, f0, dorm };
  }, [built]);
  const setLit = useMemo(() => (i: number, _o: number, mesh: THREE.InstancedMesh) => {
    const geo = mesh.geometry;
    (geo.getAttribute('aLit') as THREE.InstancedBufferAttribute).setX(i, winInfo.lit[i]);
    (geo.getAttribute('aGrp') as THREE.InstancedBufferAttribute).setX(i, winInfo.grp[i]);
    (geo.getAttribute('aF0') as THREE.InstancedBufferAttribute).setX(i, winInfo.f0[i]);
    const g = winInfo.grp[i];
    const c = g === 1 ? WIN_COLOR.lib : g === 2 ? WIN_COLOR.sac : g === 3 ? (((i * 2654435761) >>> 0) % 10 < 6 ? WIN_COLOR.dormWarm : WIN_COLOR.dormCool) : WIN_COLOR.other;
    mesh.setColorAt(i, c);
    if (i === built.windows.count - 1) for (const k of ['aLit', 'aGrp', 'aF0']) geo.getAttribute(k).needsUpdate = true;
  }, [built, winInfo]);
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
    campusLightsAt(live.hour, cl);
    wu.uHour.value = live.hour;
    wu.uLibMain.value = cl.libMain;
    wu.uLibCut.value = cl.libCut;
    wu.uLibSafe.value = cl.libSafe;
    wu.uSac.value = cl.sac;
    // 凌晨：宿舍只剩幾扇（照排名前幾名）
    wu.uDormP.value = cl.dormFew ? dormFewCount(live.hour) / Math.max(1, winInfo.dorm) : cl.dormP;
    wu.uDormJ.value = cl.dormJ;
    wu.uLitCut.value = 1 - 0.92 * w;
    wu.uGenI.value = w > 0.01 ? 0.6 + 1.8 * w : 0;
    wu.uNight.value = skyNow.night;
    wu.uMaster.value = skyNow.lightsOn;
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
