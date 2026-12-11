// 地名標籤（HTML 疊在 3D 上；動態島可以全部關掉，也可以一個一個開關）
// 2026-12-11 標籤避讓：全景時中央幾十個標籤疊成一團（手機直式更嚴重）。
// 每隔幾格把標籤投影到畫面上，依「重要程度 × 離鏡頭遠近」排序，跟已經擺上去的重疊就先藏起來；
// 轉角度、拉近之後空間夠了，被藏的會自己淡入。

import { Html } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { campus } from '../data/types';
import { M } from '../lib/config';
import { pointInPoly } from '../lib/geo';
import { live, useStore } from '../state/store';
import { getBuildings } from './buildingGeometry';
import { getGrid, groundY } from './grid';
import { labelEntries, labelGroupOf, type LabelGroupKey } from './labelList';

export interface LabelItem { text: string; pos: [number, number, number]; ground: number; top: number }
let ITEMS: LabelItem[] | null = null;
/** 每個標籤在島上的位置（場景座標，不含漂浮高度）；鏡頭「點兩下飛過去」也用這份 */
export function labelItems(): LabelItem[] {
  if (ITEMS) return ITEMS;
  const g = getGrid();
  const tops = getBuildings().topOf;
  ITEMS = labelEntries().map((l) => {
    const b = campus.buildings.find((bb) => pointInPoly(l.at[0], l.at[1], bb.poly));
    const ground = groundY(g, l.at[0], l.at[1]) ?? 0;
    const top = b ? (tops.get(b.name) ?? ground) : ground;
    const y = Math.max(ground + 2.2, b ? top + 1.4 : 0) + l.dy * 1.5;
    return { text: l.text, pos: [l.at[0] * M, y, l.at[1] * M] as [number, number, number], ground, top };
  });
  return ITEMS;
}

/** 目前畫面上看得到的標籤（點兩下飛過去只認看得到的） */
export const visibleLabels = new Set<string>();

/** 重要程度：數字越小越先擺（教學大樓 > 宿舍餐廳 > 運動場 > 景點 > 交通） */
const TIER: Record<LabelGroupKey, number> = { academic: 0, dorm: 1, sport: 2, scenic: 3, traffic: 4 };
/** 全景一定要先出現的幾個（地標中的地標） */
const TOP = ['圖書資訊大樓', '行政大樓', '學生活動中心', '學生餐廳', '大草原・I ♥ NCNU 打卡點'];
const PAD = 4; // 標籤之間至少留幾個像素

export function Labels() {
  const on = useStore((s) => s.labels);
  const hidden = useStore((s) => s.hiddenLabels);
  const items = useMemo(labelItems, []);
  const els = useRef(new Map<string, HTMLDivElement>());
  const shown = useRef(new Map<string, boolean>());
  const frame = useRef(0);
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const v = useMemo(() => new THREE.Vector3(), []);
  const camPos = useMemo(() => new THREE.Vector3(), []);
  const weight = useMemo(() => {
    const w = new Map<string, number>();
    // TOP 越前面越優先（圖書館最先）
    for (const it of items) { const i = TOP.indexOf(it.text); w.set(it.text, i >= 0 ? -1 - (TOP.length - i) * 0.15 : TIER[labelGroupOf(it.text)]); }
    return w;
  }, [items]);

  useFrame(() => {
    if (!on || ++frame.current % 3) return; // 每三格算一次就夠
    camera.getWorldPosition(camPos);
    const W = size.width, H = size.height;
    type C = { text: string; x: number; y: number; w: number; h: number; score: number };
    const cand: C[] = [];
    for (const it of items) {
      const el = els.current.get(it.text);
      if (!el || hidden.includes(it.text)) continue;
      v.set(it.pos[0], it.pos[1] + live.floatY, it.pos[2]);
      const dist = v.distanceTo(camPos);
      v.project(camera);
      const x = ((v.x + 1) / 2) * W, y = ((1 - v.y) / 2) * H;
      const w = el.offsetWidth || 60, h = el.offsetHeight || 18;
      const inView = v.z < 1 && x > -w / 2 && x < W + w / 2 && y > -h && y < H + h;
      if (!inView) { cand.push({ text: it.text, x, y, w, h, score: Infinity }); continue; }
      // 越重要、越近越先擺；上一輪已經顯示的稍微加分，避免轉動時一直閃
      const tier = weight.get(it.text) ?? 3;
      const score = dist * (1 + 0.45 * (tier + 1)) * (shown.current.get(it.text) ? 0.85 : 1);
      cand.push({ text: it.text, x, y, w, h, score });
    }
    cand.sort((a, b) => a.score - b.score);
    const placed: C[] = [];
    visibleLabels.clear();
    for (const c of cand) {
      let ok = c.score !== Infinity;
      if (ok) for (const p of placed) {
        if (Math.abs(c.x - p.x) * 2 < c.w + p.w + PAD * 2 && Math.abs(c.y - p.y) * 2 < c.h + p.h + PAD * 2) { ok = false; break; }
      }
      if (ok) { placed.push(c); visibleLabels.add(c.text); }
      if (shown.current.get(c.text) !== ok) {
        shown.current.set(c.text, ok);
        const el = els.current.get(c.text);
        if (el) { el.style.opacity = ok ? '1' : '0'; el.style.visibility = ok ? 'visible' : 'hidden'; }
      }
    }
  });

  if (!on) return null;
  // 標籤不用背景模糊：幾十個標籤每一格都在移動，手機上模糊很吃效能
  return (
    <group>
      {items.filter((it) => !hidden.includes(it.text)).map((it) => (
        <Html key={it.text} position={it.pos} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
          <div
            ref={(el) => { shown.current.delete(it.text); if (el) els.current.set(it.text, el); else els.current.delete(it.text); }}
            style={{ opacity: 0, visibility: 'hidden', transition: 'opacity .25s ease, visibility .25s' }}
            className="whitespace-nowrap rounded-full bg-black/55 px-2 py-0.5 text-[0.6875rem] font-medium tracking-wide text-white shadow"
          >
            {it.text}
          </div>
        </Html>
      ))}
    </group>
  );
}
