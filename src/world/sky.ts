// 一天的天色關鍵影格：0–24 小時之間用色彩插值（THREE.Color.lerp）平滑過渡。
// 2026-12-09 使用者：原本的魔幻時刻（深紫天頂、紫紅霧）太濃烈、像恐怖片 → 重寫成清透的粉彩台灣山城日夜：
//  05:00 黎明藍調 → 06:15 清晨日出 → 10:00～15:30 晴朗白天 → 17:15～18:15 傍晚（隨機兩種晚霞）→ 19:00～04:30 靜謐星空。
// 晚霞：A 金黃暖陽晚霞、B 暮色藍紫霞光；每次進網頁、每次時間經過中午 12:00 隨機抽一種（動態島也可以切換），
// 換晚霞時兩組顏色也是慢慢混過去（moodMix：0＝A、1＝B）。霧一律不用紫紅色。

import * as THREE from 'three';

interface Key {
  h: number;
  top: string; mid: string; horizon: string; below: string;
  sun: string; sunI: number;
  hemiSky: string; hemiGround: string; hemiI: number;
  fog: string; cloud: string;
  exposure: number;
  /** 一般窗戶亮燈程度（0 = 關；各大樓的作息在 campusLights.ts） */
  window: number;
  /** 路燈 */
  lamp: number;
  stars: number;
}
type KeyColors = Omit<Key, 'h' | 'sunI' | 'hemiI' | 'exposure' | 'window' | 'lamp' | 'stars'>;

// 夜（19:00～04:30）：深邃寶石藍 #0F1B33 → 地平線灰藍 #1E3152（不用死黑）；月光清冷銀藍 #7A9CC6；霧深靛藍 #162440
const NIGHT: Omit<Key, 'h'> = { top: '#0F1B33', mid: '#16243f', horizon: '#1E3152', below: '#0c1528', sun: '#7A9CC6', sunI: 0, hemiSky: '#7290c4', hemiGround: '#33476a', hemiI: 0.82, fog: '#162440', cloud: '#2b3b5a', exposure: 1.0, window: 1, lamp: 1, stars: 1 };
// 晴朗白天（10:00～15:30）：馬卡龍天藍 #7EC8F2 → 地平線奶油白藍 #DDF2FD；清爽陽光 #FFFDF7；地面反射草原綠 #B8D8BA
const DAY: Omit<Key, 'h'> = { top: '#7EC8F2', mid: '#ade0f8', horizon: '#DDF2FD', below: '#a9c6d4', sun: '#FFFDF7', sunI: 2.0, hemiSky: '#FFFDF7', hemiGround: '#B8D8BA', hemiI: 1.1, fog: '#D3ECF8', cloud: '#ffffff', exposure: 0.98, window: 0, lamp: 0, stars: 0 };

const KEYS: Array<Key & { mood?: 0 | 1 }> = [
  { h: 0, ...NIGHT },
  { h: 4.5, ...NIGHT },
  // 05:00 黎明破曉（藍調時刻）：天空深藍 #1E3254 → 地平線微光淡粉藍 #8FB3D9，環境光開始微亮
  { h: 5, top: '#1E3254', mid: '#4c6c9c', horizon: '#8FB3D9', below: '#1a2840', sun: '#FFE0B2', sunI: 0, hemiSky: '#90a9d6', hemiGround: '#40577a', hemiI: 0.88, fog: '#536f98', cloud: '#8196bb', exposure: 1.0, window: 0.6, lamp: 1, stars: 0.35 },
  // 06:15 清晨日出（校門口＝東方來光）：地平線水蜜桃金 #FFE0B2、天空淺天藍 #89C4F4、陽光晨曦暖白 #FFF1D6
  { h: 6.25, top: '#89C4F4', mid: '#c4dcf0', horizon: '#FFE0B2', below: '#a3b0bc', sun: '#FFF1D6', sunI: 1.5, hemiSky: '#f6f2ea', hemiGround: '#adc9ae', hemiI: 1.0, fog: '#ece5d8', cloud: '#fff3e2', exposure: 1.0, window: 0.1, lamp: 0.15, stars: 0 },
  { h: 8, top: '#80c5f1', mid: '#b2dcf5', horizon: '#e4f3f8', below: '#a9c2cf', sun: '#FFF9EE', sunI: 1.9, hemiSky: '#fcfaf3', hemiGround: '#B8D8BA', hemiI: 1.06, fog: '#d6ebf4', cloud: '#ffffff', exposure: 0.99, window: 0, lamp: 0, stars: 0 },
  { h: 10, ...DAY },
  { h: 15.5, ...DAY },
  // 17:15～18:15 傍晚夕陽（圖書館＝西方落日）：顏色照抽到的晚霞（mood 0＝夕陽、1＝夕陽尾聲），見 MOOD
  { h: 17.25, ...DAY, sunI: 1.5, hemiI: 1.0, exposure: 1.02, window: 0.3, lamp: 0.2, stars: 0, mood: 0 },
  { h: 18.25, ...DAY, sunI: 0.2, hemiI: 0.86, exposure: 1.02, window: 0.9, lamp: 0.9, stars: 0.15, mood: 1 },
  { h: 19, ...NIGHT },
  { h: 23.99, ...NIGHT },
];

export type SunsetMood = 'golden' | 'twilight';
export const SUNSET_MOODS: SunsetMood[] = ['golden', 'twilight'];

/** 兩種台灣傍晚天空：[夕陽, 夕陽尾聲] */
const MOOD: Record<SunsetMood, [KeyColors, KeyColors]> = {
  // 模式 A：金黃暖陽晚霞——清澈淺藍 #6BA3D6 → 柔杏桃橘 #FBC28B → 暖金黃 #FFE29A；陽光琥珀金 #FFD28E；霧極淡暖米黃 #F7E3C6
  golden: [
    { top: '#6BA3D6', mid: '#FBC28B', horizon: '#FFE29A', below: '#c9ad8e', sun: '#FFD28E', hemiSky: '#fbe8d2', hemiGround: '#b9caa6', fog: '#F7E3C6', cloud: '#ffe8c8' },
    { top: '#41639a', mid: '#dba57f', horizon: '#f3cc8e', below: '#5e5250', sun: '#FFB880', hemiSky: '#bdb0aa', hemiGround: '#5c6c6a', fog: '#bcae96', cloud: '#cfae92' },
  ],
  // 模式 B：暮色藍紫霞光——靜謐暮藍 #3A5A8C → 粉紫薰衣草 #9D8EC7 → 淡粉霞 #F4B8C4；陽光淡粉橘 #FFC6B3；霧清透霧霾藍紫 #8FA4C7
  twilight: [
    { top: '#3A5A8C', mid: '#9D8EC7', horizon: '#F4B8C4', below: '#6c6a8a', sun: '#FFC6B3', hemiSky: '#e4daee', hemiGround: '#9eaabb', fog: '#8FA4C7', cloud: '#f3d6de' },
    { top: '#284168', mid: '#706ca2', horizon: '#c993a8', below: '#3e3d5a', sun: '#f2ada6', hemiSky: '#9c9bc2', hemiGround: '#4c5672', fog: '#62749c', cloud: '#8c89ae' },
  ],
};

export interface SkyState {
  top: THREE.Color; mid: THREE.Color; horizon: THREE.Color; below: THREE.Color;
  sun: THREE.Color; sunI: number;
  hemiSky: THREE.Color; hemiGround: THREE.Color; hemiI: number;
  fog: THREE.Color; cloud: THREE.Color;
  exposure: number; window: number; lamp: number; stars: number;
  /** 0＝全黑星空模式（燈全關）→ 1＝照作息亮燈；AtmosphereSystem 依夜晚模式設定 */
  lightsOn: number;
  sunDir: THREE.Vector3; moonDir: THREE.Vector3;
  /** 0 白天 → 1 深夜（給材質、動物用） */
  night: number;
}

export function createSkyState(): SkyState {
  return {
    top: new THREE.Color(), mid: new THREE.Color(), horizon: new THREE.Color(), below: new THREE.Color(),
    sun: new THREE.Color(), sunI: 0,
    hemiSky: new THREE.Color(), hemiGround: new THREE.Color(), hemiI: 0,
    fog: new THREE.Color(), cloud: new THREE.Color(),
    exposure: 1, window: 0, lamp: 0, stars: 0, lightsOn: 1,
    sunDir: new THREE.Vector3(), moonDir: new THREE.Vector3(), night: 0,
  };
}

// 關鍵影格的顏色先轉成 THREE.Color（線性），每幀只做 lerp
type ColorKey = keyof KeyColors;
const COLOR_KEYS: ColorKey[] = ['top', 'mid', 'horizon', 'below', 'sun', 'hemiSky', 'hemiGround', 'fog', 'cloud'];
const toColors = (k: KeyColors) => {
  const c = {} as Record<ColorKey, THREE.Color>;
  for (const ck of COLOR_KEYS) c[ck] = new THREE.Color(k[ck]);
  return c;
};
const MOOD_C = { golden: MOOD.golden.map(toColors), twilight: MOOD.twilight.map(toColors) };
const PRE = KEYS.map((k) => ({ k, c: toColors(k) }));
const smooth = (t: number) => t * t * (3 - 2 * t);

/** 晚霞的影格：A、B 兩組依 moodMix 混好（寫進暫存；同一次插值的兩端是不同影格，各用各的暫存） */
const moodTmp = [toColors(MOOD.golden[0]), toColors(MOOD.golden[1])];
function colorsOf(p: (typeof PRE)[number], mix: number) {
  const m = p.k.mood;
  if (m === undefined) return p.c;
  const out = moodTmp[m];
  for (const ck of COLOR_KEYS) out[ck].lerpColors(MOOD_C.golden[m][ck], MOOD_C.twilight[m][ck], mix);
  return out;
}

/** 太陽軌跡（2026-12-09 使用者：照暨大真實方位）：+X＝東（校門口）、-X＝西（圖書館）、+Z＝南。
 *  06:00 從東方地平線升起（長影子投向圖書館）→ 正午在浮空島正上方偏南（影子縮在建築底下）→ 18:00 落到西方地平線
 *  （17:30 夕陽從圖書館背後低低照向校門口，影子拉向東方）。軌跡是 XY 平面上的半圓，平面往南（+Z）傾 15°。 */
const SUN_TILT = THREE.MathUtils.degToRad(15);
export function sunDirection(hour: number, out: THREE.Vector3) {
  const th = ((hour - 6) / 12) * Math.PI;
  return out.set(Math.cos(th), Math.sin(th) * Math.cos(SUN_TILT), Math.sin(th) * Math.sin(SUN_TILT)).normalize();
}
/** 月亮接力：18:00 從東方升起、午夜高掛（偏南 25°、低一點）、06:00 西方落下 */
const MOON_TILT = THREE.MathUtils.degToRad(25);
export function moonDirection(hour: number, out: THREE.Vector3) {
  const th = (((((hour - 18) % 24) + 24) % 24) / 12) * Math.PI;
  return out.set(Math.cos(th), Math.sin(th) * Math.cos(MOON_TILT) * 0.85, Math.sin(th) * Math.sin(MOON_TILT)).normalize();
}

/** moodMix：0＝A 金黃暖陽晚霞、1＝B 暮色藍紫霞光（中間值＝兩種混合，換晚霞時用） */
export function skyAt(hour: number, out: SkyState, moodMix = 0): SkyState {
  const h = ((hour % 24) + 24) % 24;
  let a = PRE[PRE.length - 1], b = PRE[0], t = 0;
  for (let i = 0; i < PRE.length; i++) {
    const cur = PRE[i], nxt = PRE[(i + 1) % PRE.length];
    const h0 = cur.k.h, h1 = i + 1 < PRE.length ? nxt.k.h : nxt.k.h + 24;
    if (h >= h0 && h < h1) { a = cur; b = nxt; t = smooth((h - h0) / (h1 - h0)); break; }
  }
  const ca = colorsOf(a, moodMix), cb = colorsOf(b, moodMix);
  for (const ck of COLOR_KEYS) out[ck].lerpColors(ca[ck], cb[ck], t);
  const lerp = (x: number, y: number) => x + (y - x) * t;
  out.sunI = lerp(a.k.sunI, b.k.sunI);
  out.hemiI = lerp(a.k.hemiI, b.k.hemiI);
  out.exposure = lerp(a.k.exposure, b.k.exposure);
  out.window = lerp(a.k.window, b.k.window);
  out.lamp = lerp(a.k.lamp, b.k.lamp);
  out.stars = lerp(a.k.stars, b.k.stars);
  out.lightsOn = 1;
  sunDirection(h, out.sunDir);
  moonDirection(h, out.moonDir);
  out.night = THREE.MathUtils.clamp((0.12 - out.sunDir.y) / 0.32, 0, 1);
  return out;
}

/** 時段名稱（動態島顯示） */
export function phaseName(hour: number): string {
  const h = ((hour % 24) + 24) % 24;
  if (h < 4.5) return '深夜觀星';
  if (h < 5.6) return '黎明';
  if (h < 7) return '晨曦';
  if (h < 16.4) return '晴空';
  if (h < 17.1) return '黃昏';
  if (h < 18.4) return '夕陽晚霞';
  if (h < 19.3) return '藍調時刻';
  return '星空夜晚';
}

export type SkyIcon = 'sun' | 'sunrise' | 'sunset' | 'moon';
export function skyIcon(hour: number): SkyIcon {
  const h = ((hour % 24) + 24) % 24;
  if (h >= 5.5 && h < 7) return 'sunrise';
  if (h >= 7 && h < 16.5) return 'sun';
  if (h >= 16.5 && h < 19) return 'sunset';
  return 'moon';
}

/** 慢慢接近目標時間（走最短的一圈：23:50 → 00:10 往前，不會倒退繞一整天） */
export function dampHour(current: number, target: number, lambda: number, dt: number) {
  let d = target - current;
  if (d > 12) d -= 24;
  if (d < -12) d += 24;
  const next = current + d * (1 - Math.exp(-lambda * dt));
  return ((next % 24) + 24) % 24;
}

/** 動態島滑桿的背景：一天的地平線顏色漸層 */
export function dayGradientCss(): string {
  const stops: string[] = [];
  const tmp = createSkyState();
  for (let h = 0; h <= 24; h += 1.5) {
    skyAt(h, tmp);
    const c = tmp.horizon.clone().lerp(tmp.mid, 0.5);
    stops.push(`#${c.getHexString(THREE.SRGBColorSpace)} ${((h / 24) * 100).toFixed(1)}%`);
  }
  return `linear-gradient(90deg, ${stops.join(', ')})`;
}
