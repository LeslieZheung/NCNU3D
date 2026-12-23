// 暨大生態：28 種黏土動物的名稱、實際大小、出沒時段、介紹與冷知識（2026-12-23 使用者追加 23 種，並要求照真實比例）。
// 有查到出處的寫出處（README 有連結）；「校園傳說」照傳說寫，不當成事實。
// seen：校園裡有沒有紀錄（iNaturalist 公開觀察、新聞）——沒查到的照實說沒查到。

import { ANIMAL_KEYS, type AnimalKey } from '../state/store';

export type FaunaGroup = 'mammal' | 'bird' | 'herp' | 'insect';
export const FAUNA_GROUPS: Array<{ key: FaunaGroup; label: string }> = [
  { key: 'mammal', label: '哺乳類' }, { key: 'bird', label: '鳥類' }, { key: 'herp', label: '兩棲爬蟲' }, { key: 'insect', label: '昆蟲' },
];
const SEEN = { campus: '校園有紀錄', report: '校園生態報導提過', puli: '埔里淺山有紀錄', none: '附近沒查到公開紀錄' } as const;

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
  group: FaunaGroup;
  /** 面板上的小圖示；沒有合適表情符號的（蜻蜓）留空，改畫一個色點 */
  icon: string;
  /** 畫面上看得到的最長邊（公尺，含尾巴或張開的翅膀）：模型照這個大小、鏡頭跟隨的距離也照這個算 */
  size: number;
  /** 出沒時間（24 小時制，可以跨午夜） */
  hours: Array<[number, number]>;
  seen: string;
}

export const FAUNA: Record<AnimalKey, Fauna> = {
  magpie: {
    key: 'magpie', name: '台灣藍鵲', short: '台灣藍鵲', when: '白天 06:00–18:00', color: '#2457d6', tag: '台灣特有種', group: 'bird', icon: '🐦', size: 0.64, hours: [[6, 18]], seen: SEEN.campus,
    intro: '寶藍色身體、紅嘴紅腳、長長的藍白尾羽。常 3～6 隻成群，在櫻花林與大草原上空一隻接一隻滑翔。暨大校方表示校園常見台灣藍鵲等保育類動物。',
    facts: [
      '台灣藍鵲會「合作生殖」：前一年出生的哥哥姊姊會留下來，幫爸媽餵養弟妹。',
      '育雛季護巢心很強，經過巢邊請保持距離、不要逗弄。牠是台灣特有種，俗稱「長尾山娘」。',
    ],
  },
  eagle: {
    key: 'eagle', name: '大冠鷲', short: '大冠鷲', when: '白天 06:00–16:30', color: '#6b5236', tag: '保育類猛禽', group: 'bird', icon: '🦅', size: 1.6, hours: [[6, 16.5]], seen: SEEN.puli,
    intro: '台灣低海拔山區最常見的猛禽。晴天上午乘著熱氣流在高空盤旋，邊飛邊發出「忽溜——忽溜」的叫聲。',
    facts: [
      '大冠鷲愛吃蛇，台語叫牠「蛇鵰」。飛行時翅膀下方有一條明顯的白色橫帶。',
    ],
  },
  muntjac: {
    key: 'muntjac', name: '山羌', short: '山羌', when: '黃昏 16:30–19:30、清晨 5–7 點', color: '#9b5a32', tag: '台灣特有亞種', group: 'mammal', icon: '🦌', size: 0.8, hours: [[5, 7], [16.5, 19.5]], seen: SEEN.campus,
    intro: '台灣體型最小的鹿，晨昏最活躍，喜歡在森林與草地交界的地方低頭吃草。暨大位在埔里桃米的淺山，櫻花林的林緣正是牠喜歡的環境。',
    facts: [
      '山羌受驚嚇時會發出像狗吠的叫聲，所以又叫「吠鹿」；公羌頭上有短角，嘴邊還有外露的小獠牙。',
    ],
  },
  hare: {
    key: 'hare', name: '台灣野兔', short: '野兔', when: '黃昏 16:30–19:00、清晨 5–6 點半', color: '#8a7a66', tag: '台灣特有亞種', group: 'mammal', icon: '🐇', size: 0.4, hours: [[5, 6.5], [16.5, 19]], seen: SEEN.puli,
    intro: '灰褐色、長耳朵、白色小圓尾。喜歡開闊的草地，多在晨昏出來吃草——暨大中央的大草原就是這樣的開闊草地。',
    facts: [
      '野兔跟家兔不一樣：小野兔一出生就有毛、眼睛是睜開的，沒多久就能跑。',
    ],
  },
  pangolin: {
    key: 'pangolin', name: '穿山甲', short: '穿山甲', when: '夜晚 18:12–05:30', color: '#6e4b32', tag: '保育類・暨大神獸', group: 'mammal', icon: '🦔', size: 0.8, hours: [[18.2, 5.5]], seen: SEEN.report,
    intro: '暨大最有名的居民，被暱稱「暨大神獸」。夜裡常在機車道旁、圖書館後方慢慢爬行找螞蟻吃；遇到危險會整隻捲成一顆球（點牠試試看）。',
    facts: [
      '校園傳說：夜裡遇見穿山甲，期末就會歐趴！牠還有個綽號叫「暨大地下校長」。',
      '2024 年一隻被狗咬傷、尾巴只剩三分之一的穿山甲「皮蛋」，治療後在原地野放，後來又在暨大校園現身。校方提醒校內要減速慢行（速限 30 公里），黃昏和夜間尤其要注意。',
      '校園東側還有一件公共藝術「馬賽克穿山甲」。',
    ],
  },
  mongoose: {
    key: 'mongoose', name: '食蟹獴', short: '食蟹獴', when: '黃昏 15:30–18:30、清晨', color: '#7d7364', tag: '保育類', group: 'mammal', icon: '🦡', size: 0.73, hours: [[5.5, 9], [15.5, 18.5]], seen: SEEN.report,
    intro: '灰褐色的長毛像披著蓑衣，臉頰到肩膀有一道白紋。沿著溪溝找螃蟹、青蛙、小魚吃，模型裡把牠放在桃米溪這一側的樹林。',
    facts: ['俗稱「棕簑貓」。牠會把螃蟹、田螺抓起來往石頭上摔，敲開硬殼再吃。', '溪溝有食蟹獴，通常代表水質不錯、溪邊的棲地還連得起來。'],
  },
  squirrel: {
    key: 'squirrel', name: '赤腹松鼠', short: '赤腹松鼠', when: '白天 06:00–18:00', color: '#a3492a', tag: '樹上活動', group: 'mammal', icon: '🐿️', size: 0.42, hours: [[6, 18]], seen: SEEN.puli,
    intro: '背部橄欖褐色、肚子偏紅的松鼠，尾巴跟身體差不多長。常在樹幹爬上爬下，偶爾下到草地撿果子。',
    facts: ['松鼠窩是用樹枝、樹葉編成的一顆圓球，卡在樹枝分岔的地方。', '遇到天敵時會大聲連叫警告同伴，尾巴跟著一甩一甩。'],
  },
  flyingSquirrel: {
    key: 'flyingSquirrel', name: '大赤鼯鼠', short: '大赤鼯鼠', when: '夜晚 19:00–05:00', color: '#8e3a22', tag: '飛鼠', group: 'mammal', icon: '🐿️', size: 0.9, hours: [[19, 5]], seen: SEEN.puli,
    intro: '赤褐色的大型飛鼠，連尾巴將近一公尺。夜裡張開前後腳之間的皮膜，從高處滑翔到另一棵樹。',
    facts: ['牠不會真的飛：是從高處跳下來「滑翔」，用長尾巴控制方向，落地前把身體拉起來煞車。', '只在夜裡活動，吃嫩葉、果實；用手電筒照到時，兩眼會反射出紅光。'],
  },
  scopsOwl: {
    key: 'scopsOwl', name: '領角鴞', short: '領角鴞', when: '夜晚 18:30–05:30', color: '#8b7560', tag: '保育類・貓頭鷹', group: 'bird', icon: '🦉', size: 0.25, hours: [[18.5, 5.5]], seen: SEEN.campus,
    intro: '台灣平地到低海拔最常見的貓頭鷹，灰褐色、頭上有兩簇角羽，脖子後面一圈淡色「領」。夜裡停在枝頭，低低地「嗚——」一聲。行政大樓曾發現過牠的雛鳥。',
    facts: ['角羽不是耳朵，是羽毛；真正的耳孔藏在臉旁邊的羽毛底下。', '貓頭鷹的眼球不能轉，所以脖子可以轉到將近 270 度。'],
  },
  grassOwl: {
    key: 'grassOwl', name: '草鴞', short: '草鴞', when: '夜晚 19:00–05:00', color: '#c9a56a', tag: '保育類・瀕臨絕種', group: 'bird', icon: '🦉', size: 0.35, hours: [[19, 5]], seen: SEEN.none,
    intro: '臉像切開的蘋果，又叫「猴面鷹」。住在開闊的高草地、在地上築巢，數量非常稀少。這裡放牠是想介紹牠，校園和附近沒有查到公開的觀察紀錄。',
    facts: ['台灣唯一在地面築巢的貓頭鷹，需要大片長草的荒地。', '老鼠藥是牠的一大威脅：吃到中毒的老鼠，牠也會跟著中毒。'],
  },
  barbet: {
    key: 'barbet', name: '五色鳥', short: '五色鳥', when: '白天 06:00–18:00', color: '#3f9b3a', tag: '台灣特有種', group: 'bird', icon: '🦜', size: 0.21, hours: [[6, 18]], seen: SEEN.campus,
    intro: '翠綠色的身體，頭上有紅、黃、藍、黑，加起來五個顏色。停在枝頭「叩、叩、叩」地叫，很像敲木魚，校園裡有觀察紀錄。',
    facts: ['因為叫聲像敲木魚，又被叫做「花和尚」。', '用厚厚的嘴在枯樹幹上鑿洞當巢，所以枯木對牠很重要。'],
  },
  partridge: {
    key: 'partridge', name: '竹雞', short: '竹雞', when: '清晨、黃昏', color: '#8a6a45', tag: '台灣特有種', group: 'bird', icon: '🐔', size: 0.25, hours: [[5.5, 9.5], [15, 18.5]], seen: SEEN.puli,
    intro: '圓滾滾的小野雞，臉和喉嚨磚紅色、胸口藍灰色。一小群在樹林底下邊走邊翻落葉，叫聲像在喊「雞狗乖、雞狗乖」。',
    facts: ['常常只聽見聲音、看不到鳥；受驚時會突然從草叢裡一起衝出來。'],
  },
  babbler: {
    key: 'babbler', name: '山紅頭', short: '山紅頭', when: '白天 06:00–18:00', color: '#b4552a', tag: '樹林底層', group: 'bird', icon: '🐤', size: 0.12, hours: [[6, 18]], seen: SEEN.puli,
    intro: '只有十二公分左右的小鳥，頭頂一塊磚紅色。在灌叢裡跳來跳去找小蟲，吹口哨似的「嘟、嘟、嘟、嘟」叫聲很好認。',
    facts: ['常跟繡眼畫眉等小鳥混成一群，一起在樹林底層找食物。'],
  },
  fulvetta: {
    key: 'fulvetta', name: '繡眼畫眉', short: '繡眼畫眉', when: '白天 06:00–18:00', color: '#9a7a4a', tag: '台灣特有種', group: 'bird', icon: '🐥', size: 0.13, hours: [[6, 18]], seen: SEEN.puli,
    intro: '灰色的頭、白白的眼圈像繡上去的。個性活潑、總是一群行動，是台灣中低海拔樹林裡數量很多的小鳥。',
    facts: ['牠們常帶頭組成不同種小鳥的「混群」，很多雙眼睛一起找食物、一起注意天敵。'],
  },
  boxTurtle: {
    key: 'boxTurtle', name: '食蛇龜', short: '食蛇龜', when: '上午 7–11 點、下午', color: '#5a4330', tag: '保育類', group: 'herp', icon: '🐢', size: 0.22, hours: [[7, 11], [14.5, 17.5]], seen: SEEN.campus,
    intro: '背甲高高隆起、中間一條黃色稜線的陸龜型淡水龜，住在樹林底層。校園裡有公開的觀察紀錄。',
    facts: ['名字叫食蛇，其實很少吃蛇，主要吃果實、蚯蚓和昆蟲。', '腹甲中間有韌帶可以折起來，頭腳縮進去後整個關緊，所以又叫「箱龜」。看到請不要帶走，盜獵是牠最大的威脅。'],
  },
  goldFrog: {
    key: 'goldFrog', name: '金線蛙', short: '金線蛙', when: '白天到入夜', color: '#6fae3c', tag: '保育類', group: 'herp', icon: '🐸', size: 0.07, hours: [[8, 22]], seen: SEEN.campus,
    intro: '背上兩條金褐色的寬線、身體翠綠。喜歡長滿浮水植物的池塘，常趴在葉片上曬太陽。模型裡放在日池。',
    facts: ['很少離開水邊，受驚會短短叫一聲「啾」，然後跳進水裡。'],
  },
  moltrecht: {
    key: 'moltrecht', name: '莫氏樹蛙', short: '莫氏樹蛙', when: '夜晚 18:30–05:00', color: '#4fae3a', tag: '台灣特有種', group: 'herp', icon: '🐸', size: 0.045, hours: [[18.5, 5]], seen: SEEN.campus,
    intro: '翠綠色的樹蛙，後腿內側藏著橘紅色和黑點，跳起來才看得到。校園南邊有公開的觀察紀錄。',
    facts: ['母蛙會把卵產在一團白色泡沫裡，泡沫可以幫卵保持濕潤。'],
  },
  idiootocus: {
    key: 'idiootocus', name: '面天樹蛙', short: '面天樹蛙', when: '夜晚 18:30–05:00', color: '#9a7a55', tag: '台灣特有種', group: 'herp', icon: '🐸', size: 0.032, hours: [[18.5, 5]], seen: SEEN.campus,
    intro: '只有三公分左右、褐色的小樹蛙，背上常有像「X」的深色花紋，趴在葉子上很難發現。校園裡有公開的觀察紀錄。',
    facts: ['在陸地上的落葉或土洞裡產卵，等大雨來，蝌蚪再被沖進水裡。'],
  },
  adenopleura: {
    key: 'adenopleura', name: '腹斑蛙', short: '腹斑蛙', when: '傍晚到半夜', color: '#a98a5c', tag: '池塘邊', group: 'herp', icon: '🐸', size: 0.06, hours: [[16, 1]], seen: SEEN.campus,
    intro: '褐色的蛙，身體兩側有明顯的黑斑。躲在池邊草叢裡「給、給、給」地叫，校園南邊有好幾筆公開觀察紀錄。',
    facts: ['通常只聽到叫聲、不容易看到：一靠近就安靜，停下來等一會兒才又開始叫。'],
  },
  latouchii: {
    key: 'latouchii', name: '拉都希氏赤蛙', short: '拉都希氏赤蛙', when: '夜晚 18:30–05:00', color: '#a5673a', tag: '水溝、池邊', group: 'herp', icon: '🐸', size: 0.05, hours: [[18.5, 5]], seen: SEEN.campus,
    intro: '紅褐色、背部兩側各有一條粗粗的褶。水溝、池塘、森林邊都住得慣，一年四季幾乎都聽得到牠。校園裡有兩筆公開觀察紀錄。',
    facts: ['叫聲像肚子痛在呻吟，有人用諧音叫牠「拉肚子吃西瓜」。'],
  },
  keelback: {
    key: 'keelback', name: '草花蛇', short: '草花蛇', when: '白天 08:00–17:00', color: '#8a8447', tag: '無毒', group: 'herp', icon: '🐍', size: 0.8, hours: [[8, 17]], seen: SEEN.none,
    intro: '住在水田、池塘邊的水蛇，橄欖黃色、身上有一格一格的黑斑，抓青蛙和小魚吃。校園和附近沒有查到公開紀錄，模型裡放在日池邊。',
    facts: ['沒有毒，但個性很兇，被逼急了會咬人。看到蛇請停下來、慢慢後退，不要去抓。'],
  },
  stejnegeri: {
    key: 'stejnegeri', name: '赤尾青竹絲', short: '赤尾青竹絲', when: '夜晚 19:00–05:00', color: '#3f9d3c', tag: '有毒', group: 'herp', icon: '🐍', size: 0.7, hours: [[19, 5]], seen: SEEN.puli,
    intro: '全身翠綠、尾巴磚紅色、頭呈三角形的毒蛇。夜裡掛在低矮的樹枝或溪邊等青蛙經過。',
    facts: ['出血性毒。晚上走山路請帶手電筒、不要徒手撥草；萬一被咬，記住蛇的樣子、少活動，盡快就醫。', '跟無毒的「青蛇」很像：青蛇的頭是圓的、尾巴也是綠的。'],
  },
  habu: {
    key: 'habu', name: '龜殼花', short: '龜殼花', when: '夜晚 19:00–05:00', color: '#9b7a4c', tag: '有毒', group: 'herp', icon: '🐍', size: 1.0, hours: [[19, 5]], seen: SEEN.campus,
    intro: '黃褐色、背上一塊塊相連的深色斑紋像龜甲。夜裡出來抓老鼠，校園裡有兩筆公開觀察紀錄。',
    facts: ['出血性毒。常躲在石縫、木堆、屋角，夜間走路請照亮腳邊；萬一被咬，保持冷靜、盡快就醫。'],
  },
  ratSnake: {
    key: 'ratSnake', name: '南蛇', short: '南蛇', when: '白天 08:00–17:00', color: '#7c6a3e', tag: '無毒', group: 'herp', icon: '🐍', size: 1.8, hours: [[8, 17]], seen: SEEN.puli,
    intro: '台灣平地到淺山體型數一數二大的無毒蛇，可以超過兩公尺。動作很快，白天在農地、草叢找老鼠和青蛙吃。',
    facts: ['農田裡的捕鼠高手，對農夫是好幫手。'],
  },
  butterfly: {
    key: 'butterfly', name: '蝴蝶', short: '蝴蝶', when: '白天 08:00–16:30', color: '#f0b429', tag: '超過百種', group: 'insect', icon: '🦋', size: 0.08, hours: [[8, 16.5]], seen: SEEN.campus,
    intro: '校方做過蝴蝶調查，記錄到一百多種。模型裡放了校園有公開紀錄的 11 種：亮色黃蝶、淡黃蝶、青帶鳳蝶、小紋青斑蝶、虎斑蝶、小紫斑蝶、孔雀青蛺蝶、玉帶鳳蝶、眼紋擬蛺蝶、小波紋蛇目蝶、烏鴉鳳蝶。',
    facts: ['埔里以前被叫做「蝴蝶王國」。', '斑蝶的幼蟲吃有毒的植物，毒性留在身上，鳥吃過一次就不敢再吃。', '每一種蝴蝶的幼蟲只吃特定幾種植物，所以植物種類越多，蝴蝶種類就越多。'],
  },
  slimRed: {
    key: 'slimRed', name: '纖紅蜻蜓', short: '纖紅蜻蜓', when: '白天 08:00–17:00', color: '#c8281e', tag: '林邊水窪', group: 'insect', icon: '', size: 0.067, hours: [[8, 17]], seen: SEEN.puli,
    intro: '雄蟲腹部鮮紅的小型蜻蜓，喜歡樹林邊比較陰涼的小水窪。',
    facts: ['蜻蜓的四片翅膀可以分開控制，所以能停在半空中，也能突然轉彎。'],
  },
  variegated: {
    key: 'variegated', name: '善變蜻蜓', short: '善變蜻蜓', when: '白天 08:00–17:00', color: '#b5482a', tag: '顏色多變', group: 'insect', icon: '', size: 0.062, hours: [[8, 17]], seen: SEEN.puli,
    intro: '翅膀大半是紅褐色，停下來像一片小小的彩色玻璃。雌蟲有好幾種花色，所以叫「善變」。模型裡放在日池。',
    facts: ['蜻蜓的幼蟲叫水蠆，在水裡住好幾個月，會抓孑孓吃。'],
  },
  triangulare: {
    key: 'triangulare', name: '鼎脈蜻蜓', short: '鼎脈蜻蜓', when: '白天 08:00–17:00', color: '#6f9ec6', tag: '溪溝常見', group: 'insect', icon: '', size: 0.077, hours: [[8, 17]], seen: SEEN.puli,
    intro: '雄蟲胸部黑色、腹部前半有一段粉藍色，像灑了一層粉。常在溪溝、林道邊停在同一根枝頭上守地盤。模型裡放在月池。',
    facts: ['雄蟲守著一小塊水邊當地盤，別的雄蟲靠近就會起飛驅趕。'],
  },
};

export const FAUNA_ORDER: readonly AnimalKey[] = ANIMAL_KEYS;

/** 日夜生態排班：每一種照自己的出沒時間（fauna.hours）上下場。魔幻黃昏 16:30–19:00 是日夜交班、最熱鬧的時候 */
export function animalsAt(hour: number): AnimalKey[] {
  const h = ((hour % 24) + 24) % 24;
  return FAUNA_ORDER.filter((k) => FAUNA[k].hours.some(([a, b]) => (a < b ? h >= a && h < b : h >= a || h < b)));
}

export const firefliesAt = (hour: number) => {
  const h = ((hour % 24) + 24) % 24;
  return h >= 19 || h < 5.5;
};
