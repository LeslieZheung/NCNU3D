// 全域尺度與效能設定。真實資料一律是公尺，進場景前乘上 M。

/** 1 公尺 = 0.1 場景單位（整座校園約 143 × 151 單位） */
export const M = 0.1;

/** 積木（voxel）邊長：6 公尺一格 */
export const CELL_M = 6;
export const CELL = CELL_M * M;

/** 積木高度：3 公尺一層；地形高程照這個量化成梯田狀 */
export const LAYER_M = 3;
export const LAYER = LAYER_M * M;

/** 高程 560 公尺（校園主台地）＝ y 0 */
export const BASE_ELEV = 560;

/** 地形高度照實（1 倍）；建築與樹放大一些，微縮模型才看得清楚 */
export const TERRAIN_EXAG = 1;
export const BUILDING_EXAG = 1.8;
export const TREE_EXAG = 1.5;

/** 一層樓 3.6 公尺、一個開間（窗）4 公尺 */
export const FLOOR_M = 3.6;
export const BAY_M = 4;

/**
 * 手機、平板（觸控、窄螢幕）：用較簡單的幾何（樹冠球面、窗框圓角段數少一些），一開始就用較低畫質。
 * 2026-12-08 使用者：手機平均不到 20 FPS。量到每格約 1,780 萬個三角形，大多是窗框（2,117 個 × 2,228）與樹冠。
 */
export const LITE = typeof window !== 'undefined' && (!!window.matchMedia?.('(pointer: coarse)').matches || window.innerWidth < 768);

/** 解析度上限：DPR 最高 2（4K / 高 DPI 手機不會把 GPU 吃滿） */
export const MAX_DPR = 2;

/** 陰影貼圖：島嶼 ~150 單位寬，2048 約 0.75 公尺一個像素 */
export const SHADOW_MAP = 2048;

/** 樹的上限（黏土風的樹比較胖、頂點比較多，數量少一點也比較可愛） */
export const MAX_TREES = 6500; // 2026-12-08 全校道路兩側都種樹（行道樹約 1,700 棵另算在這裡面）

// ---------- 黏土玩具風（Stylized Clay / Toy Diorama） ----------
// 規格書的數字（圓角 0.15、草皮平台厚 0.6）是以「島寬約 18 單位」的小場景為準；
// 本專案島寬約 150 單位，所以一律換算成「佔物件大小的比例」，看起來的圓潤程度一致。
/** 島緣大圓角的半徑（公尺） */
export const RIM_M = 18;
/** 島緣側面：抹茶綠草皮帶、埔里紅土帶的厚度（場景單位） */
export const CAP_GREEN = 1.1;
export const CAP_CLAY = 1.6;
/** 霧面軟陶材質（所有物體統一） */
export const CLAY = { roughness: 0.88, metalness: 0.02 } as const;
/** 建築高度：Q 版壓到 65%。圖書館、行政大樓原本橫向放大 1.14／1.12 倍，2026-12-22 照國土測繪正射影像改回 1:1 */
export const Q_HEIGHT = 0.65;
export const Q_WIDEN: Record<string, number> = {};
