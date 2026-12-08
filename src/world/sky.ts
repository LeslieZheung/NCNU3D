// 一天的天色關鍵影格：0–24 小時之間用色彩插值（THREE.Color.lerp）平滑過渡。
// 黃昏魔幻時刻（17:30 前後）＝深紫天頂、粉紫中段、橘紅地平線。

import * as THREE from 'three';

interface Key {
  h: number;
  top: string; mid: string; horizon: string; below: string;
  sun: string; sunI: number;
  hemiSky: string; hemiGround: string; hemiI: number;
  fog: string; cloud: string;
  exposure: number;
  /** 窗戶暖黃自發光（0 = 關） */
  window: number;
  /** 路燈 */
  lamp: number;
  stars: number;
}

// 四個指定的色溫節點（★）：06:00 晨曦、12:00 正午、17:30 魔幻時刻、00:00 深夜觀星。
// 「A 漸層至 B」一律把較亮的那一色放在地平線、較深的放在天頂（正午：天頂 #4FACFE → 地平線 #00F2FE）。
// 節點之間另有幾個過場影格（黎明、上午、傍晚、藍調時刻），一樣全部用 lerp 平滑過渡、不會瞬間切換。
const KEYS: Key[] = [
  // ★ 00:00 深夜觀星：天空 #090D16 → #1B263B；冷月光 #4A6FA5、強度 0.3（月光的顏色與強度在 SunLight）
  // 夜裡的環境光用偏藍紫的月色（不是全黑）：微縮模型晚上也要看得清楚動物和建築的輪廓
  { h: 0, top: '#090D16', mid: '#111a2b', horizon: '#1B263B', below: '#070a12', sun: '#4A6FA5', sunI: 0, hemiSky: '#6a80c4', hemiGround: '#46478a', hemiI: 0.85, fog: '#121a2b', cloud: '#283146', exposure: 1.0, window: 0.75, lamp: 1, stars: 1 },
  { h: 4.6, top: '#0d1426', mid: '#1a2238', horizon: '#2e3150', below: '#0b0e1c', sun: '#4A6FA5', sunI: 0, hemiSky: '#6c80c2', hemiGround: '#47488a', hemiI: 0.82, fog: '#1a2036', cloud: '#333a58', exposure: 1.0, window: 0.45, lamp: 1, stars: 0.9 },
  { h: 5.4, top: '#3b4c7c', mid: '#8a7ca2', horizon: '#e39a96', below: '#2c2638', sun: '#FFD1DC', sunI: 0.2, hemiSky: '#8a8cc4', hemiGround: '#55508a', hemiI: 0.82, fog: '#8a7a98', cloud: '#cfa0b4', exposure: 1.0, window: 0.5, lamp: 0.7, stars: 0.3 },
  // ★ 06:00 晨曦：天空 #FF9A8B → #87CEEB；主光暖粉橘 #FFD1DC
  { h: 6, top: '#87CEEB', mid: '#c7b7cf', horizon: '#FF9A8B', below: '#8a7280', sun: '#FFD1DC', sunI: 1.3, hemiSky: '#FFE6EC', hemiGround: '#8C8EE8', hemiI: 0.95, fog: '#efc2bc', cloud: '#ffe0e4', exposure: 1.02, window: 0.1, lamp: 0.15, stars: 0 },
  { h: 7.5, top: '#62b4f2', mid: '#9fd0f4', horizon: '#d8eefc', below: '#9fb7c8', sun: '#fff4ec', sunI: 1.9, hemiSky: '#FFF8EB', hemiGround: '#8C9EFF', hemiI: 1.05, fog: '#B7DEEE', cloud: '#ffffff', exposure: 1.0, window: 0, lamp: 0, stars: 0 },
  // ★ 12:00 正午：天空 #4FACFE → #00F2FE；主光強白光 #FFFDF9
  { h: 12, top: '#4FACFE', mid: '#3bcdfe', horizon: '#00F2FE', below: '#8fbfd0', sun: '#FFFDF9', sunI: 2.1, hemiSky: '#FFF8EB', hemiGround: '#8C9EFF', hemiI: 1.1, fog: '#A8D8EA', cloud: '#ffffff', exposure: 0.98, window: 0, lamp: 0, stars: 0 },
  { h: 16.1, top: '#4f9ff0', mid: '#8cc6f2', horizon: '#dceef8', below: '#a6b8c6', sun: '#fff0d6', sunI: 1.95, hemiSky: '#FFF4E4', hemiGround: '#8C9EFF', hemiI: 1.05, fog: '#B4DAEA', cloud: '#fffaf2', exposure: 1.0, window: 0, lamp: 0, stars: 0 },
  // ★ 17:30 魔幻時刻：天空 #FF7E5F（橘紅）→ #6A0572（深紫）；斜射陽光金橘 #FF9E44；霧氣暖紫橘 #B56576
  { h: 17.5, top: '#6A0572', mid: '#b8457a', horizon: '#FF7E5F', below: '#6e3a52', sun: '#FF9E44', sunI: 1.6, hemiSky: '#F4D2E2', hemiGround: '#8C86E0', hemiI: 0.95, fog: '#B56576', cloud: '#ffb49a', exposure: 1.04, window: 0.35, lamp: 0.25, stars: 0 },
  { h: 18.15, top: '#3e0f5c', mid: '#8a3a78', horizon: '#e0664f', below: '#4a2440', sun: '#ff7a3c', sunI: 0.3, hemiSky: '#8a6aa6', hemiGround: '#4a3a66', hemiI: 0.74, fog: '#7e4a70', cloud: '#cc8a9c', exposure: 1.05, window: 0.85, lamp: 0.8, stars: 0.1 },
  { h: 18.8, top: '#1d1c4c', mid: '#3a3170', horizon: '#7a4a78', below: '#1c1834', sun: '#4A6FA5', sunI: 0, hemiSky: '#7a76bc', hemiGround: '#4a4486', hemiI: 0.85, fog: '#2e2d58', cloud: '#4c4878', exposure: 1.0, window: 1, lamp: 1, stars: 0.45 },
  { h: 19.7, top: '#0c1222', mid: '#172034', horizon: '#26304a', below: '#0a0d18', sun: '#4A6FA5', sunI: 0, hemiSky: '#6c80c2', hemiGround: '#47488a', hemiI: 0.85, fog: '#151d30', cloud: '#2e364e', exposure: 1.0, window: 1, lamp: 1, stars: 0.85 },
  { h: 23, top: '#090D16', mid: '#111a2b', horizon: '#1B263B', below: '#070a12', sun: '#4A6FA5', sunI: 0, hemiSky: '#6a80c4', hemiGround: '#46478a', hemiI: 0.85, fog: '#121a2b', cloud: '#283146', exposure: 1.0, window: 0.85, lamp: 1, stars: 1 },
];

export interface SkyState {
  top: THREE.Color; mid: THREE.Color; horizon: THREE.Color; below: THREE.Color;
  sun: THREE.Color; sunI: number;
  hemiSky: THREE.Color; hemiGround: THREE.Color; hemiI: number;
  fog: THREE.Color; cloud: THREE.Color;
  exposure: number; window: number; lamp: number; stars: number;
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
    exposure: 1, window: 0, lamp: 0, stars: 0,
    sunDir: new THREE.Vector3(), moonDir: new THREE.Vector3(), night: 0,
  };
}

// 關鍵影格的顏色先轉成 THREE.Color（線性），每幀只做 lerp
type ColorKey = 'top' | 'mid' | 'horizon' | 'below' | 'sun' | 'hemiSky' | 'hemiGround' | 'fog' | 'cloud';
const COLOR_KEYS: ColorKey[] = ['top', 'mid', 'horizon', 'below', 'sun', 'hemiSky', 'hemiGround', 'fog', 'cloud'];
const PRE = KEYS.map((k) => {
  const c = {} as Record<ColorKey, THREE.Color>;
  for (const ck of COLOR_KEYS) c[ck] = new THREE.Color(k[ck]);
  return { k, c };
});
const smooth = (t: number) => t * t * (3 - 2 * t);

/** 太陽方向：6 點東方升起、正午偏南高掛約 68°、18 點西方落下（埔里北緯 24°） */
export function sunDirection(hour: number, out: THREE.Vector3) {
  const th = ((hour - 6) / 12) * Math.PI;
  return out.set(Math.cos(th), Math.sin(th) * 0.93, Math.sin(th) * 0.37 + 0.08).normalize();
}

export function skyAt(hour: number, out: SkyState): SkyState {
  const h = ((hour % 24) + 24) % 24;
  let a = PRE[PRE.length - 1], b = PRE[0], t = 0;
  for (let i = 0; i < PRE.length; i++) {
    const cur = PRE[i], nxt = PRE[(i + 1) % PRE.length];
    const h0 = cur.k.h, h1 = i + 1 < PRE.length ? nxt.k.h : nxt.k.h + 24;
    if (h >= h0 && h < h1) { a = cur; b = nxt; t = smooth((h - h0) / (h1 - h0)); break; }
  }
  for (const ck of COLOR_KEYS) out[ck].lerpColors(a.c[ck], b.c[ck], t);
  const lerp = (x: number, y: number) => x + (y - x) * t;
  out.sunI = lerp(a.k.sunI, b.k.sunI);
  out.hemiI = lerp(a.k.hemiI, b.k.hemiI);
  out.exposure = lerp(a.k.exposure, b.k.exposure);
  out.window = lerp(a.k.window, b.k.window);
  out.lamp = lerp(a.k.lamp, b.k.lamp);
  out.stars = lerp(a.k.stars, b.k.stars);
  sunDirection(h, out.sunDir);
  out.moonDir.set(-out.sunDir.x * 0.8, Math.max(0.25, -out.sunDir.y), -0.45).normalize();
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
  if (h < 18.4) return '魔幻時刻';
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
