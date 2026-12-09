// 鏡頭：操作像 Google 地圖（2026-12-08 使用者）——
//  - 一指拖曳／滑鼠左鍵：在地面上平移；兩指：捏合縮放＋轉動、傾斜；滑鼠右鍵：轉動；滾輪：往游標那一點縮放
//  - 點兩下地名標籤：飛到那裡放大；點兩下空地：往那一點放大一倍；兩指捏合縮小就退出
//  - 動態島按地標 → 平滑飛過去；按動物 → 飛過去後一路跟著牠

import { CameraControls } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import CameraControlsImpl from 'camera-controls';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { animalsAt } from '../data/fauna';
import { live, store, type AnimalKey } from '../state/store';
import { FOLLOW_OFFSET, OVERVIEW_CAM, OVERVIEW_TARGET, getSpots } from './spots';
import { reducedMotion } from '../lib/motion';
import { labelItems } from './Labels';
import { M } from '../lib/config';
import { getGrid, groundY } from './grid';

const { ACTION } = CameraControlsImpl;

/** 畫面越窄（直式手機）鏡頭拉越遠，全島才放得下；橫的電腦螢幕不變 */
/** 全島剛好入鏡的距離倍率：島（含擴出去的山坡、台21線、底下的岩石）半徑約 96 場景單位，照畫面直橫比算（2026-12-08 使用者：一進來看到整座島） */
function overviewScale() {
  const aspect = window.innerWidth / Math.max(1, window.innerHeight);
  const vf = THREE.MathUtils.degToRad(38 / 2), hf = Math.atan(Math.tan(vf) * aspect);
  const need = 96 / Math.sin(Math.min(vf, hf));
  return need / OVERVIEW_CAM.distanceTo(OVERVIEW_TARGET);
}

function fitScale() {
  const aspect = window.innerWidth / Math.max(1, window.innerHeight);
  return aspect >= 1.3 ? 1 : Math.min(2.6, Math.pow(1.3 / aspect, 1.0));
}

export function CameraRig() {
  const ref = useRef<CameraControls>(null);
  const flyN = useRef(-1);
  const following = useRef<AnimalKey | null>(null);
  const tmp = useRef(new THREE.Vector3());
  const gl = useThree((s) => s.gl);
  const camera = useThree((s) => s.camera);

  // 點兩下：手指（或滑鼠）按下到放開不到 0.28 秒、沒移動，兩次間隔 0.33 秒內、位置差不多 → 算點兩下
  useEffect(() => {
    // 標籤是疊在畫布上的 HTML（跟畫布同一層容器），點在標籤上時事件不會經過畫布 → 聽容器
    const el = gl.domElement.parentElement ?? gl.domElement;
    const active = new Set<number>();
    let down = { x: 0, y: 0, t: 0, multi: false };
    let last = { x: 0, y: 0, t: -1e9 };
    const onDown = (e: PointerEvent) => {
      // 容器的捕獲階段比畫布上的鏡頭控制先收到：按下那一刻有按著 Ctrl／Shift → 左鍵拖曳改成轉向
      if (e.pointerType === 'mouse' && ref.current) ref.current.mouseButtons.left = e.ctrlKey || e.shiftKey ? ACTION.ROTATE : ACTION.TRUCK;
      active.add(e.pointerId);
      if (active.size === 1) down = { x: e.clientX, y: e.clientY, t: performance.now(), multi: false };
      else down.multi = true;
    };
    const onUp = (e: PointerEvent) => {
      if (!active.delete(e.pointerId)) return;
      const now = performance.now();
      if (down.multi || active.size || now - down.t > 280 || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 10) return;
      // 開發用：無頭瀏覽器每一格很慢，?dbl=毫秒 放寬間隔（正式打包不會有）
      const gap = import.meta.env.DEV && location.search.includes('dbl=') ? Number(new URLSearchParams(location.search).get('dbl')) : 330;
      if (now - last.t < gap && Math.hypot(e.clientX - last.x, e.clientY - last.y) < 40) {
        last.t = -1e9;
        doubleTap(e.clientX, e.clientY);
      } else last = { x: e.clientX, y: e.clientY, t: now };
    };
    const onCancel = (e: PointerEvent) => { active.delete(e.pointerId); };
    const doubleTap = (cx: number, cy: number) => {
      const c = ref.current;
      if (!c) return;
      const r = el.getBoundingClientRect();
      const s = store.get();
      const v = new THREE.Vector3();
      // 1. 附近有地名標籤 → 飛到那裡
      let best: ReturnType<typeof labelItems>[number] | null = null, bd = 44;
      if (s.labels) for (const it of labelItems()) {
        if (s.hiddenLabels.includes(it.text)) continue;
        v.set(it.pos[0], it.pos[1] + live.floatY, it.pos[2]).project(camera);
        if (v.z > 1) continue;
        const sx = r.left + ((v.x + 1) / 2) * r.width, sy = r.top + ((1 - v.y) / 2) * r.height;
        const d = Math.hypot(sx - cx, sy - cy);
        if (d < bd) { bd = d; best = it; }
      }
      if (s.follow) store.set({ follow: null });
      following.current = null;
      c.smoothTime = reducedMotion() ? 0 : 0.7;
      const anim = !reducedMotion();
      if (best) {
        const h = Math.max(0, best.top - best.ground);
        const t = new THREE.Vector3(best.pos[0], best.ground + h * 0.4 + live.floatY, best.pos[2]);
        // 直式手機畫面窄，拉遠一點才放得下整棟
        const dist = THREE.MathUtils.clamp(4 + h * 2.5, 4, 10) * Math.sqrt(fitScale());
        const polar = Math.min(c.polarAngle, 0.95), az = c.azimuthAngle;
        const p = new THREE.Vector3().setFromSphericalCoords(dist, polar, az).add(t);
        c.setLookAt(p.x, p.y, p.z, t.x, t.y, t.z, anim);
        return;
      }
      // 2. 空地 → 手指底下那一點不動、距離拉近一半（跟 Google 地圖一樣）
      const ndc = new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
      const ray = new THREE.Raycaster();
      ray.setFromCamera(ndc, camera);
      const tg = c.getTarget(new THREE.Vector3());
      const hit = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -tg.y), new THREE.Vector3());
      if (!hit) { c.dolly(c.distance * 0.5, anim); return; }
      const pos = c.getPosition(new THREE.Vector3());
      const k = c.distance * 0.5 < 2.2 ? 2.2 / c.distance : 0.5;
      const nt = hit.clone().add(tg.clone().sub(hit).multiplyScalar(k));
      const np = hit.clone().add(pos.clone().sub(hit).multiplyScalar(k));
      c.setLookAt(np.x, np.y, np.z, nt.x, nt.y, nt.z, anim);
    };
    el.addEventListener('pointerdown', onDown, true);
    window.addEventListener('pointerup', onUp, true);
    window.addEventListener('pointercancel', onCancel, true);
    return () => {
      el.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('pointerup', onUp, true);
      window.removeEventListener('pointercancel', onCancel, true);
    };
  }, [gl, camera]);

  // 電腦版轉向（2026-12-09 使用者：電腦版不能轉向；筆電觸控板沒有右鍵拖曳）：
  //  - 按住 Ctrl 或 Shift 再用左鍵拖曳 → 轉向、傾斜（跟 Google 地圖一樣）
  //  - 鍵盤 ← → 轉向、↑ ↓ 傾斜（游標在輸入框裡時不動）
  useEffect(() => {
    const isField = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
    const setLeft = (rot: boolean) => { const c = ref.current; if (c) c.mouseButtons.left = rot ? ACTION.ROTATE : ACTION.TRUCK; };
    const onKey = (e: KeyboardEvent) => {
      setLeft(e.ctrlKey || e.shiftKey);
      if (e.type !== 'keydown' || isField(e.target)) return;
      const c = ref.current;
      if (!c) return;
      const step = THREE.MathUtils.degToRad(15);
      const map: Record<string, [number, number]> = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, -step / 2], ArrowDown: [0, step / 2] };
      const m = map[e.key];
      if (!m) return;
      e.preventDefault();
      c.smoothTime = 0.25;
      c.rotate(m[0], m[1], !reducedMotion());
    };
    const onBlur = () => setLeft(false);
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKey);
    window.addEventListener('blur', onBlur);
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('keyup', onKey); window.removeEventListener('blur', onBlur); };
  }, []);

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    {
      const f = overviewScale(), o = OVERVIEW_CAM.clone().sub(OVERVIEW_TARGET).multiplyScalar(f).add(OVERVIEW_TARGET);
      c.setLookAt(o.x, o.y, o.z, OVERVIEW_TARGET.x, OVERVIEW_TARGET.y, OVERVIEW_TARGET.z, false);
    }
    // 平移不要把島拖出畫面：鏡頭看的那一點限制在島的範圍內
    c.setBoundary(new THREE.Box3(new THREE.Vector3(-78, -40, -82), new THREE.Vector3(78, 60, 82)));
    const w = window as unknown as { __island?: Record<string, unknown> };
    if (import.meta.env.DEV && w.__island) w.__island.controls = c;
    // 開發用：網址帶 ?cam=px,py,pz,tx,ty,tz&hour=11 直接定好鏡頭（無頭瀏覽器截圖用）；正式打包不會有
    if (import.meta.env.DEV) {
      const q = new URLSearchParams(location.search);
      const cam = q.get('cam')?.split(',').map(Number);
      if (cam && cam.length === 6 && cam.every(Number.isFinite)) c.setLookAt(cam[0], cam[1], cam[2], cam[3], cam[4], cam[5], false);
      const hour = Number(q.get('hour'));
      if (q.has('hour') && Number.isFinite(hour)) { store.set({ hour, playing: false }); live.hour = hour; }
    }
  }, []);

  useFrame(() => {
    const c = ref.current;
    if (!c) return;
    const s = store.get();

    // 地標導覽：每按一次 n + 1
    if (s.fly && s.fly.n !== flyN.current) {
      flyN.current = s.fly.n;
      const sp = getSpots()[s.fly.key];
      const t = tmp.current.copy(sp.target);
      t.y += live.floatY;
      c.smoothTime = 0.85;
      const f = s.fly.key === 'overview' ? overviewScale() : 1; // 全島：直式手機拉遠一點才放得下
      c.setLookAt(t.x + sp.offset.x * f, t.y + sp.offset.y * f, t.z + sp.offset.z * f, t.x, t.y, t.z, !reducedMotion());
      if (s.follow) store.set({ follow: null });
      following.current = null;
    }

    // 跟隨動物
    if (s.follow !== following.current) {
      following.current = s.follow;
      if (s.follow) {
        const a = live.animalPos[s.follow];
        const off = FOLLOW_OFFSET[s.follow];
        c.smoothTime = 0.8;
        c.setLookAt(a.x + off.x, a.y + off.y, a.z + off.z, a.x, a.y, a.z, !reducedMotion());
      }
    } else if (s.follow) {
      if (!animalsAt(live.hour).includes(s.follow)) {
        // 牠下班了（時間跳到牠不在的時段）：停止跟隨
        store.set({ follow: null });
      } else {
        const a = live.animalPos[s.follow];
        c.smoothTime = 0.35;
        c.moveTo(a.x, a.y + 0.15, a.z, true);
      }
    }

    // 鏡頭不鑽進地形（2026-12-09 使用者）：鏡頭所在位置低於那裡的地面就往上推到地面上方一點；
    // 另外 maxPolarAngle 改成略小於 90°，鏡頭不會低於它看的那一點（不會從地底往上看）
    {
      const p = c.getPosition(tmp.current);
      const gy = groundY(getGrid(), p.x / M, p.z / M);
      if (gy != null && p.y < gy + live.floatY + 0.3) c.setPosition(p.x, gy + live.floatY + 0.3, p.z, false);
    }
    c.getTarget(live.camTarget);
    live.camDist = c.distance;
  });

  return (
    <CameraControls
      ref={ref}
      makeDefault
      minDistance={2.2}
      maxDistance={760}
      maxPolarAngle={Math.PI * 0.495}
      dollySpeed={1}
      dollyToCursor
      verticalDragToForward
      draggingSmoothTime={0.05}
      mouseButtons={{ left: ACTION.TRUCK, middle: ACTION.DOLLY, right: ACTION.ROTATE, wheel: ACTION.DOLLY }}
      touches={{ one: ACTION.TOUCH_TRUCK, two: ACTION.TOUCH_DOLLY_ROTATE, three: ACTION.TOUCH_ROTATE }}
    />
  );
}
