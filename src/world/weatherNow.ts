// 平滑後的天氣權重（0–1、加總 = 1）。AtmosphereSystem 每幀用 damp 往目標天氣推近，
// 其他元件（太陽光、花瓣、螢火蟲）直接讀，不經過 React。

import * as THREE from 'three';
import type { Weather } from '../state/store';

export const weatherNow = {
  clear: 1,
  sea: 0,
  rain: 0,
  /** 銀河、流星的顯示權重（時間 21:00–04:00 × 晴空） */
  milky: 0,
};

export const WEATHER_LABEL: Record<Weather, string> = { clear: '晴空', seaOfClouds: '山嵐雲海', rain: '午後陣雨' };

/** 天氣轉換的速度：約 2～3 秒完成（禁止瞬間切換） */
const LAMBDA = 1.25;

export function stepWeather(weather: Weather, dt: number) {
  const w = weatherNow;
  const tgt = { clear: weather === 'clear' ? 1 : 0, sea: weather === 'seaOfClouds' ? 1 : 0, rain: weather === 'rain' ? 1 : 0 };
  for (const k of ['clear', 'sea', 'rain'] as const) {
    const v = THREE.MathUtils.damp(w[k], tgt[k], LAMBDA, dt);
    w[k] = Math.abs(v - tgt[k]) < 0.001 ? tgt[k] : v;
  }
  const sum = w.clear + w.sea + w.rain || 1;
  w.clear /= sum;
  w.sea /= sum;
  w.rain /= sum;
}
