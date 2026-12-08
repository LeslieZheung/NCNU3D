// 暨大生態：五種積木動物的名稱、出沒時段、介紹與冷知識。
// 有查到出處的寫出處（README 有連結）；「校園傳說」照傳說寫，不當成事實。

import type { AnimalKey } from '../state/store';

export interface Fauna {
  key: AnimalKey;
  name: string;
  /** 動態島收合時的微提示用 */
  short: string;
  when: string;
  color: string;
  intro: string;
  /** 圖鑑卡片的冷知識 */
  facts: string[];
  tag: string;
}

export const FAUNA: Record<AnimalKey, Fauna> = {
  magpie: {
    key: 'magpie', name: '台灣藍鵲', short: '台灣藍鵲', when: '白天 06:00–18:00', color: '#2457d6', tag: '台灣特有種',
    intro: '寶藍色身體、紅嘴紅腳、長長的藍白尾羽。常 3～6 隻成群，在櫻花林與大草原上空一隻接一隻滑翔。暨大校方表示校園常見台灣藍鵲等保育類動物。',
    facts: [
      '台灣藍鵲會「合作生殖」：前一年出生的哥哥姊姊會留下來，幫爸媽餵養弟妹。',
      '育雛季護巢心很強，經過巢邊請保持距離、不要逗弄。牠是台灣特有種，俗稱「長尾山娘」。',
    ],
  },
  eagle: {
    key: 'eagle', name: '大冠鷲', short: '大冠鷲', when: '白天 06:00–16:30', color: '#6b5236', tag: '保育類猛禽',
    intro: '台灣低海拔山區最常見的猛禽。晴天上午乘著熱氣流在高空盤旋，邊飛邊發出「忽溜——忽溜」的叫聲。',
    facts: [
      '大冠鷲愛吃蛇，台語叫牠「蛇鵰」。飛行時翅膀下方有一條明顯的白色橫帶。',
    ],
  },
  muntjac: {
    key: 'muntjac', name: '山羌', short: '山羌', when: '黃昏 16:30–19:00、清晨', color: '#9b5a32', tag: '台灣特有亞種',
    intro: '台灣體型最小的鹿，晨昏最活躍，喜歡在森林與草地交界的地方低頭吃草。暨大位在埔里桃米的淺山，櫻花林的林緣正是牠喜歡的環境。',
    facts: [
      '山羌受驚嚇時會發出像狗吠的叫聲，所以又叫「吠鹿」；公羌頭上有短角，嘴邊還有外露的小獠牙。',
    ],
  },
  hare: {
    key: 'hare', name: '台灣野兔', short: '野兔', when: '黃昏 16:30–19:00、清晨', color: '#8a7a66', tag: '台灣特有亞種',
    intro: '灰褐色、長耳朵、白色小圓尾。喜歡開闊的草地，多在晨昏出來吃草——暨大中央的大草原就是這樣的開闊草地。',
    facts: [
      '野兔跟家兔不一樣：小野兔一出生就有毛、眼睛是睜開的，沒多久就能跑。',
    ],
  },
  pangolin: {
    key: 'pangolin', name: '穿山甲', short: '穿山甲', when: '夜晚 18:12–05:30', color: '#6e4b32', tag: '保育類・暨大神獸',
    intro: '暨大最有名的居民，被暱稱「暨大神獸」。夜裡常在機車道旁、圖書館後方慢慢爬行找螞蟻吃；遇到危險會整隻捲成一顆球（點牠試試看）。',
    facts: [
      '校園傳說：夜裡遇見穿山甲，期末就會歐趴！牠還有個綽號叫「暨大地下校長」。',
      '2024 年一隻被狗咬傷、尾巴只剩三分之一的穿山甲「皮蛋」，治療後在原地野放，後來又在暨大校園現身。校方提醒校內要減速慢行（速限 30 公里），黃昏和夜間尤其要注意。',
      '校園東側還有一件公共藝術「馬賽克穿山甲」。',
    ],
  },
};

export const FAUNA_ORDER: AnimalKey[] = ['magpie', 'eagle', 'muntjac', 'hare', 'pangolin'];

/**
 * 日夜生態排班（同一時間最多 3～4 組動物在場上運算）
 *  白天 06:00–16:30：台灣藍鵲、大冠鷲
 *  魔幻黃昏 16:30–19:00：山羌、野兔上場；藍鵲 18:00 前歸巢；穿山甲 18:12 起出門 → 交班最熱鬧
 *  夜晚 19:00–05:30：穿山甲＋螢火蟲
 *  清晨 05:30–06:00：山羌、野兔
 */
export function animalsAt(hour: number): AnimalKey[] {
  const h = ((hour % 24) + 24) % 24;
  const out: AnimalKey[] = [];
  const day = h >= 6 && h < 16.5;
  const dusk = h >= 16.5 && h < 19;
  const night = h >= 19 || h < 5.5;
  const dawn = h >= 5.5 && h < 6;
  if (day || (dusk && h < 18)) out.push('magpie');
  if (day) out.push('eagle');
  if (dusk || dawn) out.push('muntjac', 'hare');
  if (night || (dusk && h >= 18.2)) out.push('pangolin');
  return out;
}

export const firefliesAt = (hour: number) => {
  const h = ((hour % 24) + 24) % 24;
  return h >= 19 || h < 5.5;
};
