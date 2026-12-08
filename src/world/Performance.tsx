// 讓 FPS 穩定在 45–60：
//  1. FrameLimiter：自己跑 requestAnimationFrame，最多每秒 60 格（120／144Hz 螢幕不會白白多畫一倍）。
//  2. Quality：drei 的 PerformanceMonitor 量平均 FPS，低於 45 就降一級畫質、穩定高於 58 再升回來（降級後 20 秒內不升，避免來回震盪；不設次數上限，一直會調）。
//     手機（觸控、窄螢幕）從第 1 級開始。
//     等級只動解析度（DPR）與陰影貼圖大小，不重建任何 mesh、不重新編譯著色器。
//  3. FpsProbe：每 0.5 秒算一次平均 FPS，給動態島顯示。

import { PerformanceMonitor } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import { MAX_DPR } from '../lib/config';
import { live, store, useStore } from '../state/store';

export const FPS_CAP = 60;
/** 各畫質等級的解析度倍率上限（實際＝min(螢幕 DPR, 這個值)） */
export const QUALITY_DPR = [MAX_DPR, 1.5, 1.15, 0.85];
/** 各畫質等級的陰影貼圖大小 */
export const QUALITY_SHADOW = [2048, 2048, 1024, 512];

export function FrameLimiter({ fps = FPS_CAP }: { fps?: number }) {
  const advance = useThree((s) => s.advance);
  useEffect(() => {
    const step = 1000 / fps;
    let raf = 0;
    let last = -1e9;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      // 1 毫秒容差：60Hz 螢幕每一格都畫；120／144Hz 螢幕平均每秒 60 格
      if (now - last < step - 1) return;
      last = Math.max(last + step, now - step);
      advance(now / 1000);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [advance, fps]);
  return null;
}

export function FpsProbe() {
  const acc = useRef({ n: 0, t: 0 });
  useFrame((_, dt) => {
    const a = acc.current;
    a.n++;
    a.t += dt;
    if (a.t >= 0.5) {
      live.fps = a.n / a.t;
      a.n = 0;
      a.t = 0;
    }
  });
  return null;
}

/** 降級後至少等這麼久才准升級：上限 60 FPS，某一級跑滿 60 就會一直想升、又降回來，來回震盪（獨立審查） */
const INCLINE_COOLDOWN_MS = 20000;

export function AdaptiveQuality() {
  const setDpr = useThree((s) => s.setDpr);
  const q = useStore((s) => s.quality);
  const lastDecline = useRef(-1e9);
  useEffect(() => {
    setDpr(Math.min(window.devicePixelRatio || 1, QUALITY_DPR[q]));
  }, [q, setDpr]);
  return (
    <PerformanceMonitor
      bounds={() => [45, 58]}
      ms={400}
      iterations={6}
      flipflops={Infinity}
      onDecline={() => { lastDecline.current = performance.now(); store.set((s) => ({ quality: Math.min(QUALITY_DPR.length - 1, s.quality + 1) })); }}
      onIncline={() => { if (performance.now() - lastDecline.current < INCLINE_COOLDOWN_MS) return; store.set((s) => ({ quality: Math.max(0, s.quality - 1) })); }}
    />
  );
}
