import { useSyncExternalStore } from 'react';
import * as THREE from 'three';
import { LITE } from '../lib/config';
import { reducedMotion } from '../lib/motion';
import type { SunsetMood } from '../world/sky';
import { todayTW } from '../world/calendar';

export type FlyKey = 'overview' | 'library' | 'gradDorm' | 'cherry' | 'admin' | 'sheep' | 'motoGate' | 'busStop' | 'sunPond' | 'wuthering';
export const ANIMAL_KEYS = [
  'pangolin', 'muntjac', 'mongoose', 'squirrel', 'flyingSquirrel', 'hare',
  'magpie', 'eagle', 'scopsOwl', 'grassOwl', 'barbet', 'partridge', 'babbler', 'fulvetta',
  'boxTurtle', 'goldFrog', 'moltrecht', 'idiootocus', 'adenopleura', 'latouchii', 'keelback', 'stejnegeri', 'habu', 'ratSnake',
  'butterfly', 'slimRed', 'variegated', 'triangulare',
] as const;
export type AnimalKey = (typeof ANIMAL_KEYS)[number];
/** 埔里山城微氣候：晴空／山嵐雲海／午後陣雨 */
export type Weather = 'clear' | 'seaOfClouds' | 'rain';
/** 四季：春櫻／夏綠／秋冬落羽松 */
export type Season = 'spring' | 'summer' | 'autumn';
/** 夜晚：路燈夜景（指定的大樓亮燈＋路燈）／全黑星空（燈全關，星星、銀河更清楚） */
export type NightMode = 'lamps' | 'dark';

export interface UiState {
  /** 目標時間（0–24）；畫面上的天色會平滑追上它 */
  hour: number;
  /** 虛擬日期（月、日）：月亮盈虧、10/07 校慶彩蛋；播放時跨午夜自動進到下一天（2026-12-09） */
  month: number;
  day: number;
  playing: boolean;
  labels: boolean;
  /** 個別關掉的地名標籤（標籤文字） */
  hiddenLabels: string[];
  petals: boolean;
  expanded: boolean;
  /** 鏡頭飛行要求（n 每次 +1，同一個地標再按一次也會飛） */
  fly: { key: FlyKey; n: number } | null;
  /** 正在跟隨的動物 */
  follow: AnimalKey | null;
  /** 穿山甲捲成球的要求次數 */
  pangolinRoll: number;
  weather: Weather;
  season: Season;
  nightMode: NightMode;
  /** 傍晚晚霞（A 金黃暖陽／B 暮色藍紫）：進網頁、每次經過中午 12:00 隨機抽一種；動態島也可以切換 */
  sunsetMood: SunsetMood;
  /** 畫質等級：0 最好（DPR 2、陰影 2048）→ 3 最省；由 FPS 自動調整，維持 45–60 */
  quality: number;
}

// React 外的小型 store：UI 用 useStore 訂閱；3D 每一幀直接讀 store.get()，不觸發 React 重繪。
let state: UiState = {
  // 一進來是早上 10 點（2026-12-08）；2026-12-09 使用者改成預設暫停
  hour: 10,
  ...todayTW(),
  playing: false, // 2026-12-09 使用者：預設暫停，按播放才走
  labels: true,
  hiddenLabels: [],
  // 系統設定「減少動態效果」時，飄落櫻花預設關閉（面板裡照樣可以打開）
  petals: !reducedMotion(),
  expanded: false,
  fly: null,
  follow: null,
  pangolinRoll: 0,
  weather: 'clear',
  season: 'spring',
  nightMode: 'lamps',
  sunsetMood: Math.random() < 0.5 ? 'golden' : 'twilight',
  // 手機（觸控、窄螢幕）一開始就用第 2 級（解析度倍率 1.15、陰影 1024），不用等 PerformanceMonitor 量好幾秒才降
  quality: LITE ? 2 : 0,
};
const listeners = new Set<() => void>();

export const store = {
  get: () => state,
  set(patch: Partial<UiState> | ((s: UiState) => Partial<UiState>)) {
    const p = typeof patch === 'function' ? patch(state) : patch;
    state = { ...state, ...p };
    listeners.forEach((l) => l());
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => { listeners.delete(l); };
  },
};

export function useStore<T>(sel: (s: UiState) => T): T {
  return useSyncExternalStore(store.subscribe, () => sel(state), () => sel(state));
}

/**
 * 每一幀都在變、但 React 不需要知道的值（平滑後的時間、天色、島嶼漂浮高度、動物世界座標）。
 * 由 TimeDriver 與各元件在 useFrame 裡寫入。
 */
export const live = {
  hour: state.hour,
  floatY: 0,
  animalPos: Object.fromEntries(ANIMAL_KEYS.map((k) => [k, new THREE.Vector3()])) as Record<AnimalKey, THREE.Vector3>,
  /** 鏡頭看的點與距離（下雨的範圍跟著鏡頭走） */
  camTarget: new THREE.Vector3(),
  camDist: 260,
  /** 校車離穿山甲過馬路的地方還有多遠（沿路線，場景單位）：穿山甲看到校車來了才過馬路 */
  busAhead: 999,
  /** 穿山甲正在過馬路（校車看到就減速停下） */
  pangolinCrossing: false,
  /** 最近 0.5 秒的平均 FPS（動態島顯示） */
  fps: 60,
  /** 晚霞混合：0＝A 金黃暖陽、1＝B 暮色藍紫（換晚霞時慢慢混過去） */
  moodMix: state.sunsetMood === 'twilight' ? 1 : 0,
  /** 月相 0～1（0＝新月、0.5＝滿月），TimeDriver 每幀照虛擬日期＋時間更新 */
  moonPhase: 0.5,
};
