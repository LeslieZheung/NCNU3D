// 虛擬日期（2026-12-09 使用者：月亮盈虧、10/07 校慶彩蛋）。
// 年份固定 2026（只拿來算月相）；月、日存在 store，播放時跨過午夜自動進到下一天。

import * as THREE from 'three';

export const YEAR = 2026;
const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

/** 暨大校慶紀念日 10/07（1996 年訂定） */
export const ANNIV = { month: 10, day: 7 };
export const isAnniv = (m: number, d: number) => m === ANNIV.month && d === ANNIV.day;

/** 台灣現在的日期 */
export function todayTW(): { month: number; day: number } {
  const t = new Date(Date.now() + 8 * 3600e3);
  return { month: t.getUTCMonth() + 1, day: t.getUTCDate() };
}

/** 往後（delta＞0）或往前推幾天，12/31 接 1/1 */
export function addDays(month: number, day: number, delta: number): { month: number; day: number } {
  let m = month, d = day + delta;
  while (d > MONTH_DAYS[m - 1]) { d -= MONTH_DAYS[m - 1]; m = (m % 12) + 1; }
  while (d < 1) { m = ((m + 10) % 12) + 1; d += MONTH_DAYS[m - 1]; }
  return { month: m, day: d };
}

const SYNODIC = 29.530588853;
// 2000-01-06 18:14 UTC 新月
const NEW_MOON_REF = Date.UTC(2000, 0, 6, 18, 14);

/** 月相 0～1：0＝新月、0.25＝上弦、0.5＝滿月、0.75＝下弦（照台灣時間的日期＋時間平滑變化） */
export function moonPhase(month: number, day: number, hour: number): number {
  const t = Date.UTC(YEAR, month - 1, day) + (hour - 8) * 3600e3;
  const p = ((t - NEW_MOON_REF) / 86400e3 / SYNODIC) % 1;
  return p < 0 ? p + 1 : p;
}

/** 被照亮的比例 0～1 */
export const moonLit = (p: number) => (1 - Math.cos(p * Math.PI * 2)) / 2;

export function moonPhaseName(p: number): { icon: string; name: string } {
  const i = Math.round(p * 8) % 8;
  return [
    { icon: '🌑', name: '新月' }, { icon: '🌒', name: '眉月' }, { icon: '🌓', name: '上弦月' }, { icon: '🌔', name: '盈凸月' },
    { icon: '🌕', name: '滿月' }, { icon: '🌖', name: '虧凸月' }, { icon: '🌗', name: '下弦月' }, { icon: '🌘', name: '殘月' },
  ][i];
}

export const mmdd = (m: number, d: number) => `${String(m).padStart(2, '0')}/${String(d).padStart(2, '0')}`;

/** 慶祝活動的淡入淡出：在 [from, to] 時段內是 1，前後各 fade 小時漸變 */
export function windowAmount(h: number, from: number, to: number, fade = 0.15): number {
  return THREE.MathUtils.clamp(Math.min((h - from) / fade + 1, (to - h) / fade + 1), 0, 1);
}
