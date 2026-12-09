// 暨大校園真實作息燈火（CampusLightingSchedule）＋路燈分區節能（StreetlightSystem）：綁定全域時間（0～24 的浮點數）。
// 2026-12-09 使用者指定的時間表：
//  - 圖書館：17:15～21:25 書香黃光（#FFE082、1.2）；21:25～21:30 一區一區暗掉，21:30 閉館，只留 1 樓大門與走廊的安全夜燈（0.15）
//  - 學生活動中心、體育館：17:30～21:30 暖白光，21:30 平滑轉暗；戶外體育場、球場的投光燈 21:30 瞬間「啪」一聲熄滅
//    （2026-12-09 使用者「建築物都統一 9 點半」：跟圖書館閉館同一時間；宿舍照舊、路燈節能照舊 22:00）
//  - 學生宿舍：18:00～23:30 約 80% 亮（讀書暖黃＋螢幕冷白）；23:30～02:30 每 15 分鐘隨機切換一些窗、降到約 30%；
//    02:30～05:30 只剩 3～5 扇（趕報告的大學生），日出後全滅
//  - 路燈：17:30～22:00 全亮（#FFCC66）；22:00～05:30 節能——宿舍區、機車道、學生餐廳周邊全亮，
//    圖書館前主環道只留正門口和每 3 盞的 1 盞，其餘（大草原步道、行政大樓周邊、次要道路）全關
// 這裡只放「幾點該怎樣」的純函式；畫面在 Buildings（窗戶，一個 InstancedMesh）、StreetLamps（路燈）、Floodlights（投光燈）。

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const sm = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** 每個時刻都一樣的時間表值 */
export interface CampusLights {
  /** 圖書館主要燈光（0～1）與「一區一區暗掉」的門檻（窗戶亂數 ≤ 門檻才亮） */
  libMain: number; libCut: number;
  /** 圖書館閉館後 1 樓的安全夜燈（相對於 1.2 的比例；0.15 ÷ 1.2） */
  libSafe: number;
  /** 學生活動中心、體育館窗戶 */
  sac: number;
  /** 戶外體育場、球場投光燈（21:30 瞬間關） */
  flood: number;
  /** 宿舍：亮燈比例、每 15 分鐘隨機切換的幅度、是不是「只剩幾扇」的凌晨時段 */
  dormP: number; dormJ: number; dormFew: boolean;
  /** 路燈節能時段（22:00～05:30） */
  eco: boolean;
}

export const LIB_SAFE = 0.15 / 1.2;
export const LIB_CLOSE = 21.5;
export const SPORTS_OFF = LIB_CLOSE; // 建築物、球場燈都跟圖書館一樣 21:30
/** 路燈節能開始（宿舍、餐廳、機車道以外的路燈關掉） */
export const ECO_ON = 22;

export function campusLightsAt(hour: number, out: CampusLights): CampusLights {
  const h = ((hour % 24) + 24) % 24;
  // 圖書館：17:15 前後慢慢亮起；21:25 起一區一區暗；21:30 閉館
  out.libMain = h >= 17 && h < LIB_CLOSE ? sm(17, 17.5, h) : 0;
  out.libCut = h < LIB_CLOSE - 5 / 60 ? 1 : clamp01((LIB_CLOSE - h) / (5 / 60));
  out.libSafe = h >= LIB_CLOSE || h < 6 ? LIB_SAFE : 0;
  // 活動中心、體育館：17:30 亮、21:30 起 15 分鐘平滑轉暗
  out.sac = h >= 17.25 && h < SPORTS_OFF ? sm(17.25, 17.75, h) : h >= SPORTS_OFF && h < SPORTS_OFF + 0.25 ? 1 - sm(SPORTS_OFF, SPORTS_OFF + 0.25, h) : 0;
  // 投光燈：17:30 點亮、21:30 整瞬間關（定時斷電）
  out.flood = h >= 17.4 && h < SPORTS_OFF ? sm(17.4, 17.5, h) : 0;
  // 宿舍
  out.dormJ = 0;
  out.dormFew = false;
  if (h >= 17.5 && h < 23.5) out.dormP = 0.8 * sm(17.5, 18, h);
  else if (h >= 23.5 || h < 2.5) {
    const t = (h >= 23.5 ? h - 23.5 : h + 0.5) / 3; // 23:30 → 02:30
    out.dormP = 0.8 - 0.5 * t;
    out.dormJ = 0.15 * sm(0, 0.08, t);
  } else if (h < 5.5) { out.dormP = 0; out.dormFew = true; }
  else if (h < 6.25) { out.dormP = 0; out.dormFew = true; }
  else out.dormP = 0;
  out.eco = h >= ECO_ON || h < 5.5;
  return out;
}

/** 凌晨時段宿舍還亮著的扇數：02:30～05:30 四扇，日出（05:30～06:15）慢慢只剩 0 */
export function dormFewCount(hour: number) {
  const h = ((hour % 24) + 24) % 24;
  if (h >= 2.5 && h < 5.5) return 4;
  if (h >= 5.5 && h < 6.25) return Math.round(4 * (1 - (h - 5.5) / 0.75));
  return 0;
}

// ───── 路燈分區 ─────
export type LampZone = 'dorm' | 'scooter_lane' | 'cafeteria' | 'library_main_road' | 'library_door' | 'general';

/** 這盞路燈現在亮不亮（index＝同一區裡的編號，主環道每 3 盞留 1 盞） */
export function lampOn(zone: LampZone, index: number, eco: boolean) {
  if (!eco) return true;
  switch (zone) {
    case 'dorm':
    case 'scooter_lane':
    case 'cafeteria':
    case 'library_door':
      return true;
    case 'library_main_road':
      return index % 3 === 0;
    default:
      return false;
  }
}

// ───── 動態島作息廣播 ─────
export const CAMPUS_NOTICES: Array<{ at: number; text: string }> = [
  // 咆嘯山莊下午遛狗（WutheringHeights.tsx；時段 DOG_WALK）
  { at: 15, text: '🐕 下午時光15-17:30：咆嘯山莊的狗狗會由同學正帶著往土地公廟、學餐與圖書館機車道散步' },
  { at: 17.5, text: '🟠 1900K 生態低照度鈉燈開啟｜低藍光減壓設計，守護夜行性動物與埔里星空' },
  { at: LIB_CLOSE, text: '📖 21:30 圖書館閉館，活動中心、體育館與球場熄燈，同學們辛苦了！' },
  { at: ECO_ON, text: '💡 22:00 校園進入夜間節能模式，僅保留宿舍、餐廳與機車道照明' },
];

/** 從 prev 走到 cur（往前、一次不超過 3 小時；跨午夜也算）有沒有經過 at */
export function passed(prev: number, cur: number, at: number) {
  let d = cur - prev;
  if (d < -12) d += 24;
  if (d <= 0 || d > 3) return false;
  const rel = (((at - prev) % 24) + 24) % 24;
  return rel > 0 && rel <= d;
}
