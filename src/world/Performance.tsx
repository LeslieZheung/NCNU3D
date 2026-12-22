import { bootState } from '../boot';
// 讓 FPS 穩定在 45–60：
//  1. FrameLimiter：自己跑 requestAnimationFrame，最多每秒 60 格（120／144Hz 螢幕不會白白多畫一倍）。
//  2. Quality：drei 的 PerformanceMonitor 量平均 FPS，低於 45 就降一級畫質、穩定高於 58 再升回來（降級後 20 秒內不升，避免來回震盪；不設次數上限，一直會調）。
//     手機（觸控、窄螢幕）從第 1 級開始。
//     等級只動解析度（DPR）與陰影貼圖大小，不重建任何 mesh、不重新編譯著色器。
//  3. FpsProbe：每 0.5 秒算一次平均 FPS，給動態島顯示。

import { PerformanceMonitor } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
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
      // 校園還在一塊一塊蓋（載入畫面）：先不畫，時間留給建造
      if (bootState.building) return;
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
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  // 開發用：主控台 __island.gl.info.render 看 draw call、三角形數（正式打包不會有）
  useEffect(() => {
    const w = window as unknown as { __island?: Record<string, unknown> };
    if (import.meta.env.DEV && w.__island) Object.assign(w.__island, { gl, scene, THREE });
  }, [gl, scene]);
  const perfN = useRef(0);
  useFrame((_, dt) => {
    const a = acc.current;
    // 開發用：?perf=1 每一格把繪製統計寫在 body 的 data-perf（無頭瀏覽器量效能用；正式打包不會有）
    if (import.meta.env.DEV && ++perfN.current > 0 && location.search.includes('perf=1')) {
      const r = gl.info.render, m = gl.info.memory;
      const top: Array<[number, string]> = [];
      scene.traverse((o) => {
        const m = o as THREE.Mesh & { count?: number; isInstancedMesh?: boolean; isPoints?: boolean };
        if (!m.geometry || !m.visible) return;
        const g = m.geometry, per = (g.index ? g.index.count : g.attributes.position?.count ?? 0) / 3, k = m.isInstancedMesh ? m.count ?? 1 : 1;
        const col = (m.material as THREE.MeshStandardMaterial)?.color?.getHexString?.() ?? '';
        let p: THREE.Object3D | null = m, path = '';
        for (let d = 0; d < 3 && p; d++, p = p.parent) path = (p.type + (p.name ? ':' + p.name : '')) + '/' + path;
        top.push([Math.round(per * k), (m.isInstancedMesh ? 'I' + k + 'x' + Math.round(per) : 'M') + ' #' + col + ' ' + path]);
      });
      top.sort((x, y) => y[0] - x[0]);
      document.body.dataset.top = JSON.stringify(top.slice(0, 25));
      document.body.dataset.perf = JSON.stringify({ n: perfN.current, calls: r.calls, tri: r.triangles, geo: m.geometries, tex: m.textures, prog: gl.info.programs?.length, dpr: gl.getPixelRatio(), q: store.get().quality, labels: document.querySelectorAll('[data-label]').length });
    }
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
