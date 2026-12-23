// 鏡頭：操作像 Google 地圖（2026-12-08 使用者；2026-12-22 重寫成自己的控制器，手勢都在 mapControls.ts）——
//  - 一指拖曳／滑鼠左鍵：平移（抓住的地面黏在手指底下，放手會滑一段）；兩指：捏合縮放＋轉動，一起上下滑＝傾斜；
//    滑鼠右鍵或 Ctrl／Shift＋左鍵：轉向、傾斜；滾輪：往游標那一點縮放
//  - 點兩下地名標籤：飛到那裡放大；點兩下空地：往那一點放大一倍；兩指輕點：縮小
//  - 鏡頭不會穿過建築：離牆、離屋頂至少 1 公尺就停住（solids.ts）
//  - 鍵盤：方向鍵轉向、傾斜，＋／－ 縮放，N 轉正
//  - 動態島按地標 → 平滑飛過去；按動物 → 飛過去後一路跟著牠

import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { animalsAt } from '../data/fauna';
import { live, store, type AnimalKey } from '../state/store';
import { followView, OVERVIEW_CAM, OVERVIEW_TARGET, getSpots } from './spots';
import { labelItems, visibleLabels } from './Labels';
import { MapControls } from './mapControls';
import { mapView } from './mapView';
import { reducedMotion } from '../lib/motion';
import { M } from '../lib/config';
import { surfaceY } from './fauna/homes';
import { getGrid, groundY } from './grid';
import { getSolids, prepareSolids } from './solids';

/** 全島剛好入鏡的距離倍率：島（含擴出去的山坡、台21線、底下的岩石）半徑約 96 場景單位，照畫面直橫比算（2026-12-08 使用者：一進來看到整座島） */
function overviewScale() {
  const aspect = window.innerWidth / Math.max(1, window.innerHeight);
  const vf = THREE.MathUtils.degToRad(38 / 2), hf = Math.atan(Math.tan(vf) * aspect);
  const need = 96 / Math.sin(Math.min(vf, hf));
  return need / OVERVIEW_CAM.distanceTo(OVERVIEW_TARGET);
}

/**
 * 縮放範圍（2026-12-11 回饋：放大過頭只剩一片草地、縮小過頭整座島出框，要按全景才找得回來）
 *  - 最近：minDist()（看得到一整棟樓跟旁邊的路，不會只剩草地）；跟隨動物時照牠的身長放寬（spots.ts 的 followView）
 *  - 最遠：全島剛好入鏡的距離再多 35%（照畫面直橫比算，直式手機自然拉得比較遠）
 *  - 拉越遠，鏡頭看的那一點越往島中央收：縮到最遠時整座島一定在畫面中間
 */
const MIN_DIST = 9;
/** 直式手機畫面窄，左右看得到的範圍少很多 → 最近距離跟著拉遠（電腦 9、直式手機約 14） */
const minDist = () => MIN_DIST * Math.sqrt(fitScale());
const ISLAND_R = 98; // 看的那一點平常可以移動的範圍（場景單位）：最遠的台21線路口離島中央約 93，要去得了新校碑
function overviewDist() {
  return OVERVIEW_CAM.distanceTo(OVERVIEW_TARGET) * overviewScale();
}

function fitScale() {
  const aspect = window.innerWidth / Math.max(1, window.innerHeight);
  return aspect >= 1.3 ? 1 : Math.min(2.6, Math.pow(1.3 / aspect, 1.0));
}

/** 看的點允許離島中央多遠：拉近時整座島都能去，縮到最遠時收到中央（整座島一定在畫面中間） */
function clampTarget(t: THREE.Vector3, dist: number) {
  const far = overviewDist();
  const k = THREE.MathUtils.clamp((dist - far * 0.5) / (far * 0.5), 0, 1);
  const allow = THREE.MathUtils.lerp(ISLAND_R, 12, k);
  const dx = t.x - OVERVIEW_TARGET.x, dz = t.z - OVERVIEW_TARGET.z, d = Math.hypot(dx, dz);
  if (d > allow) { t.x = OVERVIEW_TARGET.x + (dx * allow) / d; t.z = OVERVIEW_TARGET.z + (dz * allow) / d; }
}

const isField = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));

export function CameraRig() {
  const ref = useRef<MapControls | null>(null);
  const flyN = useRef(-1);
  const following = useRef<AnimalKey | null>(null);
  const gl = useThree((s) => s.gl);
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;

  useEffect(() => {
    const el = gl.domElement;
    const v = new THREE.Vector3();
    /** 點兩下：附近有看得到的地名標籤 → 飛到那裡 */
    const onDoubleTap = (cx: number, cy: number) => {
      const s = store.get(), c = ref.current;
      if (!c || !s.labels) return false;
      const r = el.getBoundingClientRect();
      let best: ReturnType<typeof labelItems>[number] | null = null, bd = 44;
      for (const it of labelItems()) {
        if (s.hiddenLabels.includes(it.text) || !visibleLabels.has(it.text)) continue;
        v.set(it.pos[0], it.pos[1] + live.floatY, it.pos[2]).project(camera);
        if (v.z > 1) continue;
        const d = Math.hypot(r.left + ((v.x + 1) / 2) * r.width - cx, r.top + ((1 - v.y) / 2) * r.height - cy);
        if (d < bd) { bd = d; best = it; }
      }
      if (!best) return false;
      if (s.follow) store.set({ follow: null });
      const h = Math.max(0, best.top - best.ground);
      // 直式手機畫面窄，拉遠一點才放得下整棟
      const dist = Math.max(minDist(), THREE.MathUtils.clamp(4 + h * 2.5, 4, 10) * Math.sqrt(fitScale()));
      c.flyTo({ x: best.pos[0], y: best.ground + h * 0.4 + live.floatY, z: best.pos[2], dist, az: c.az, pol: Math.min(c.pol, 0.95) });
      return true;
    };
    const g = getGrid();
    const c = new MapControls(camera, el, {
      ground: (x, z) => (groundY(g, x / M, z / M) === null ? null : surfaceY(x / M, z / M) + live.floatY),
      solid: (x, z) => getSolids().safe(x, z) + live.floatY,
      minDist: () => { const f = store.get().follow; return f ? followView(f).min : minDist(); },
      maxDist: () => overviewDist() * 1.35,
      clampTarget,
      onDoubleTap,
      onPan: () => { if (store.get().follow) store.set({ follow: null }); },
      reduced: reducedMotion,
    });
    ref.current = c;
    mapView.controls = c;
    const o = OVERVIEW_CAM.clone().sub(OVERVIEW_TARGET).multiplyScalar(overviewScale()).add(OVERVIEW_TARGET);
    c.setLookAt(o.x, o.y, o.z, OVERVIEW_TARGET.x, OVERVIEW_TARGET.y, OVERVIEW_TARGET.z, false);

    const onKey = (e: KeyboardEvent) => {
      if (isField(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
      const step = THREE.MathUtils.degToRad(15);
      if (e.key === 'ArrowLeft') c.turnBy(step, 0);
      else if (e.key === 'ArrowRight') c.turnBy(-step, 0);
      else if (e.key === 'ArrowUp') c.turnBy(0, -step / 2);
      else if (e.key === 'ArrowDown') c.turnBy(0, step / 2);
      else if (e.key === '+' || e.key === '=') c.zoomBy(0.66);
      else if (e.key === '-' || e.key === '_') c.zoomBy(1.5);
      else if (e.key === 'n' || e.key === 'N') c.faceNorth();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    prepareSolids();

    if (import.meta.env.DEV) {
      const w = window as unknown as { __island?: Record<string, unknown> };
      if (w.__island) w.__island.controls = c;
      // 開發用：網址帶 ?cam=px,py,pz,tx,ty,tz&hour=11 直接定好鏡頭（無頭瀏覽器截圖用）；正式打包不會有
      const q = new URLSearchParams(location.search);
      const cam = q.get('cam')?.split(',').map(Number);
      if (cam && cam.length === 6 && cam.every(Number.isFinite)) c.setLookAt(cam[0], cam[1], cam[2], cam[3], cam[4], cam[5], false);
      const hour = Number(q.get('hour'));
      if (q.has('hour') && Number.isFinite(hour)) { store.set({ hour, playing: false }); live.hour = hour; }
    }
    return () => { window.removeEventListener('keydown', onKey); c.dispose(); ref.current = null; mapView.controls = null; };
  }, [gl, camera]);

  useFrame((_, dt) => {
    const c = ref.current;
    if (!c) return;
    const s = store.get();

    // 地標導覽：每按一次 n + 1
    if (s.fly && s.fly.n !== flyN.current) {
      flyN.current = s.fly.n;
      const sp = getSpots()[s.fly.key];
      const f = s.fly.key === 'overview' ? overviewScale() : 1; // 全島：直式手機拉遠一點才放得下
      const t = sp.target, o = sp.offset, y = t.y + live.floatY;
      if (s.follow) store.set({ follow: null });
      following.current = null;
      c.setLookAt(t.x + o.x * f, y + o.y * f, t.z + o.z * f, t.x, y, t.z, true);
    }

    // 跟隨動物
    const who = store.get().follow;
    if (who !== following.current) {
      following.current = who;
      if (who) {
        const a = live.animalPos[who], f = followView(who);
        c.flyTo({ x: a.x, y: a.y, z: a.z, dist: f.dist * Math.sqrt(fitScale()), az: f.az, pol: f.pol });
      } else if (c.dist < minDist()) c.flyTo({ x: c.target.x, y: c.target.y, z: c.target.z, dist: minDist(), az: c.az, pol: Math.min(c.pol, 0.95) }); // 停止跟隨：從很近的地方慢慢退回來，不要一下子跳開
    } else if (who) {
      if (!animalsAt(live.hour).includes(who)) store.set({ follow: null }); // 牠下班了：停止跟隨
      else { const a = live.animalPos[who]; c.follow(a.x, a.y, a.z, dt); }
    }

    c.update(dt, !!store.get().follow);
    live.camTarget.copy(c.target);
    live.camDist = c.dist;
    mapView.az = c.az;
    mapView.pol = c.pol;
  });

  return null;
}
