// 島底樣式（模擬圖用：開發版網址加 ?base=rock／strata／plinth 比較）
export type BaseStyle = 'rock' | 'strata' | 'plinth';
const q = import.meta.env.DEV ? new URLSearchParams(location.search).get('base') : null;
export const BASE_STYLE: BaseStyle = q === 'strata' || q === 'plinth' ? q : 'rock';
/** 草皮下面那一圈的顏色：上、下、底面 */
export const EDGE_COLORS: Record<BaseStyle, [string, string, string]> = {
  rock: ['#8B6B4C', '#94765A', '#7F6A56'],
  strata: ['#7E5B40', '#8A6547', '#8A6547'],
  plinth: ['#D3B48C', '#C9A77C', '#A98560'],
};
