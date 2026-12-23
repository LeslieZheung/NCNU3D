import { useFrame } from '@react-three/fiber';
import { useRef, type RefObject } from 'react';
import * as THREE from 'three';
import { animalsAt } from '../../data/fauna';
import { live, type AnimalKey } from '../../state/store';

// Q 版黏土動物共用：圓球、膠囊、小圓環（全部平滑、霧面軟陶）；材質依顏色快取（同色共用）
export const BALL = new THREE.SphereGeometry(1, 22, 16);
export const CAPSULE = new THREE.CapsuleGeometry(0.5, 1, 6, 12);
export const RING = new THREE.TorusGeometry(1, 0.16, 10, 28);
export const CONE = new THREE.ConeGeometry(0.5, 1, 14);
const MATS = new Map<string, THREE.MeshStandardMaterial>();
export function matOf(color: string) {
  let m = MATS.get(color);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: 0.82, metalness: 0.02 });
    MATS.set(color, m);
  }
  return m;
}

type V3 = [number, number, number];
interface PartProps { p?: V3; s?: V3 | number; r?: V3; c: string; geo?: THREE.BufferGeometry }
/** 一塊黏土（預設是圓球；s＝三軸半徑） */
export function Q({ p = [0, 0, 0], s = 1, r = [0, 0, 0], c, geo = BALL }: PartProps) {
  return <mesh geometry={geo} material={matOf(c)} position={p} scale={s} rotation={r} />;
}

/** 豆豆眼：黑色小橢圓＋一點白色反光（左右一對，x＝兩眼間距的一半） */
export function Eyes({ x, y, z, size = 0.03, tilt = 0 }: { x: number; y: number; z: number; size?: number; tilt?: number }) {
  return (
    <group>
      {[-1, 1].map((sd) => (
        <group key={sd} position={[sd * x, y, z]} rotation={[0, sd * tilt, 0]}>
          <Q s={[size * 0.8, size * 1.15, size * 0.6]} c="#1b1b22" />
          <Q p={[size * 0.3, size * 0.4, size * 0.45]} s={size * 0.3} c="#ffffff" />
        </group>
      ))}
    </group>
  );
}

/** 地上的圓形影子（動物會動，不參與陰影貼圖；用一片半透明圓代替） */
const SHADOW_GEO = new THREE.CircleGeometry(0.5, 16).rotateX(-Math.PI / 2);
const SHADOW_MAT = new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.22, depthWrite: false });
export function Blob({ size = 1 }: { size?: number }) {
  return <mesh geometry={SHADOW_GEO} material={SHADOW_MAT} position={[0, 0.02, 0]} scale={[size, 1, size]} renderOrder={1} />;
}

/**
 * 日夜排班：照目前時間決定在不在場上；進出場用縮放淡入淡出（不在場＝visible false，不算動畫）。
 * 每幀把動物的世界座標寫進 live.animalPos（鏡頭跟隨用）。
 * 回傳 presence（0–1）給動畫判斷要不要算。
 */
export function usePresence(key: AnimalKey, inner: RefObject<THREE.Object3D | null>, focus: RefObject<THREE.Object3D | null>) {
  const pres = useRef(animalsAt(live.hour).includes(key) ? 1 : 0);
  useFrame((_, dt) => {
    const want = animalsAt(live.hour).includes(key) ? 1 : 0;
    pres.current = THREE.MathUtils.damp(pres.current, want, 2.2, Math.min(dt, 0.1));
    if (Math.abs(pres.current - want) < 0.002) pres.current = want;
    const g = inner.current;
    if (g) {
      g.visible = pres.current > 0.005;
      g.scale.setScalar(Math.max(0.0001, pres.current));
    }
    const f = focus.current;
    if (f) {
      f.updateWorldMatrix(true, false);
      f.getWorldPosition(live.animalPos[key]);
    }
  }, -1);
  return pres;
}

/** 讓模型面向前進方向（模型的前方是 +z） */
export function headingOf(dx: number, dz: number) {
  return Math.atan2(dx, dz);
}
