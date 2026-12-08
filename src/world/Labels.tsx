// 地名標籤（HTML 疊在 3D 上；動態島可以全部關掉，也可以一個一個開關）

import { Html } from '@react-three/drei';
import { useMemo } from 'react';
import { campus } from '../data/types';
import { M } from '../lib/config';
import { pointInPoly } from '../lib/geo';
import { useStore } from '../state/store';
import { getBuildings } from './buildingGeometry';
import { getGrid, groundY } from './grid';
import { labelEntries } from './labelList';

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

export function Labels() {
  const on = useStore((s) => s.labels);
  const hidden = useStore((s) => s.hiddenLabels);
  const items = useMemo(labelItems, []);
  if (!on) return null;
  // 標籤不用背景模糊：31 個標籤每一格都在移動，手機上模糊很吃效能
  return (
    <group>
      {items.filter((it) => !hidden.includes(it.text)).map((it) => (
        <Html key={it.text} position={it.pos} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
          <div className="whitespace-nowrap rounded-full bg-black/55 px-2 py-0.5 text-[0.6875rem] font-medium tracking-wide text-white shadow">
            {it.text}
          </div>
        </Html>
      ))}
    </group>
  );
}
