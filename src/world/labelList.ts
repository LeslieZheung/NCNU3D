// 地名標籤的清單與分類：Labels.tsx（放在 3D 裡）跟動態島（逐一開關）共用同一份。
// 2026-12-08 使用者：「還需要做可以開關閉各棟大樓與體育場等地標名稱」。

import { campus } from '../data/types';
import { centroid } from '../lib/geo';
import { ncnuSpot } from './NcnuLetters';
import { GATE21_LABELS } from './spotsGate21';
import { HIDDEN_LABELS } from './spotsHidden';
import { SHEEP_SPOT, TECH_LOT_LABELS } from './campusExtras';

export interface LabelEntry { text: string; at: [number, number]; dy: number }

let memo: LabelEntry[] | null = null;
/** 畫面上所有地名標籤（不需要地形，動態島也能直接用） */
export function labelEntries(): LabelEntry[] {
  if (memo) return memo;
  const out: LabelEntry[] = [];
  // 打卡點就在大草原中央：跟「大草原」合成一個標籤（兩個疊在一起會看不清楚）
  const spot = ncnuSpot();
  // 櫻花步道改叫櫻花區（2026-12-08 使用者）
  for (const l of campus.labels) out.push({ text: spot && l.text === '大草原' ? '大草原・I ♥ NCNU 打卡點' : l.text === '櫻花步道' ? '櫻花區' : l.text, at: l.at, dy: l.dy ?? 0 });
  // 資料裡沒有的標籤：研究生宿舍（男、女研究生宿舍中間）
  const dorms = campus.buildings.filter((b) => b.name === '男研究生宿舍' || b.name === '女研究生宿舍');
  if (dorms.length) {
    const cs = dorms.map((d) => centroid(d.poly));
    out.push({ text: '研究生宿舍', at: [cs.reduce((s, c) => s + c[0], 0) / cs.length, cs.reduce((s, c) => s + c[1], 0) / cs.length], dy: 0 });
  }
  // 隱藏點、棒球場、福安宮…（spotsHidden.ts）；台21線、新校碑（spotsGate21.ts）
  for (const l of [...HIDDEN_LABELS, ...GATE21_LABELS, ...TECH_LOT_LABELS]) out.push({ text: l.text, at: l.at, dy: 0 });
  out.push({ text: '小羊拍照區', at: [SHEEP_SPOT[0], SHEEP_SPOT[1]], dy: 0 });
  memo = out;
  return out;
}

/** 動態島裡的分組（照名稱判斷；沒對到的放「景點與生態」） */
export const LABEL_GROUPS = [
  { key: 'academic', title: '教學與行政大樓', icon: '🏛️', has: ['行政大樓', '圖書資訊大樓', '學院', '耐震實驗室'] },
  { key: 'dorm', title: '宿舍與住宿', icon: '🏠', has: ['宿舍', '行旅', '學生餐廳', '學生活動中心'] },
  { key: 'sport', title: '體育場館與運動場', icon: '🏟️', has: ['體育', '田徑場', '棒球場', '射箭場', '高爾夫', '戶外探索'] },
  { key: 'traffic', title: '校門、道路與停車場', icon: '🚗', has: ['校門', '機車', '台21線', '校碑', '停車場', '公車站'] },
  { key: 'scenic', title: '景點與生態', icon: '🌳', has: [] as string[] },
] as const;
export type LabelGroupKey = (typeof LABEL_GROUPS)[number]['key'];

export function labelGroupOf(text: string): LabelGroupKey {
  for (const g of LABEL_GROUPS) if (g.has.some((w) => text.includes(w))) return g.key;
  return 'scenic';
}
