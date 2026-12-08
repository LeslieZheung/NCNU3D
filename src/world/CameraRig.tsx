// 鏡頭：可以拖曳旋轉、滾輪縮放；動態島按地標 → 平滑飛過去；按動物 → 飛過去後一路跟著牠。

import { CameraControls } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { animalsAt } from '../data/fauna';
import { live, store, type AnimalKey } from '../state/store';
import { FOLLOW_OFFSET, OVERVIEW_CAM, OVERVIEW_TARGET, getSpots } from './spots';
import { reducedMotion } from '../lib/motion';

/** 畫面越窄（直式手機）鏡頭拉越遠，全島才放得下；橫的電腦螢幕不變 */
function fitScale() {
  const aspect = window.innerWidth / Math.max(1, window.innerHeight);
  return aspect >= 1.3 ? 1 : Math.min(2.6, Math.pow(1.3 / aspect, 1.0));
}

export function CameraRig() {
  const ref = useRef<CameraControls>(null);
  const flyN = useRef(-1);
  const following = useRef<AnimalKey | null>(null);
  const tmp = useRef(new THREE.Vector3());

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    {
      const f = fitScale(), o = OVERVIEW_CAM.clone().sub(OVERVIEW_TARGET).multiplyScalar(f).add(OVERVIEW_TARGET);
      c.setLookAt(o.x, o.y, o.z, OVERVIEW_TARGET.x, OVERVIEW_TARGET.y, OVERVIEW_TARGET.z, false);
    }
    const w = window as unknown as { __island?: Record<string, unknown> };
    if (import.meta.env.DEV && w.__island) w.__island.controls = c;
    // 開發用：網址帶 ?cam=px,py,pz,tx,ty,tz&hour=11 直接定好鏡頭（無頭瀏覽器截圖用）；正式打包不會有
    if (import.meta.env.DEV) {
      const q = new URLSearchParams(location.search);
      const cam = q.get('cam')?.split(',').map(Number);
      if (cam && cam.length === 6 && cam.every(Number.isFinite)) c.setLookAt(cam[0], cam[1], cam[2], cam[3], cam[4], cam[5], false);
      const hour = Number(q.get('hour'));
      if (q.has('hour') && Number.isFinite(hour)) { store.set({ hour }); live.hour = hour; }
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
      const f = s.fly.key === 'overview' ? fitScale() : 1; // 全島：直式手機拉遠一點才放得下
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

    c.getTarget(live.camTarget);
    live.camDist = c.distance;
  });

  return (
    <CameraControls
      ref={ref}
      makeDefault
      minDistance={2.2}
      maxDistance={760}
      maxPolarAngle={Math.PI * 0.62}
      dollySpeed={0.6}
      draggingSmoothTime={0.12}
    />
  );
}
