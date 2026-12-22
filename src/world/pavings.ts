// 照國土測繪正射影像（2023）描的鋪面：綜合教學大樓與教育學院之間、管理學院中庭與正門、體育館四周、研究生宿舍、科院三館中庭。
// 行政大樓西側廣場是 2025 年重鋪的，照 2026 衛星圖。點直接寫影像上的像素，px() 換成地圖公尺，之後要改對著影像改就好。
import type { P2 } from '../lib/geo';
import { FAC_HOUSES, facDrive } from './facultyData';
import { SLIP_ISLE, SLIP_LANE } from './spotsGate21';
import { HUM_EAST, type ExtraPad, type ExtraPadKind } from './campusExtras';

/** 影像左上角（地圖公尺）、每公尺幾像素 → 一串像素點換成地圖公尺 */
const px = (x0: number, z0: number, ppm: number) => (...q: number[][]): P2[] => q.map(([x, y]) => [x0 + x / ppm, z0 + y / ppm]);

/** 用一個凸多邊形（逆、順時針都可以）去切鋪面；切剩太小就不要 */
function clip(poly: P2[], win: P2[]): P2[] | null {
  let a = 0;
  for (let i = 0; i < win.length; i++) { const p = win[i], q = win[(i + 1) % win.length]; a += p[0] * q[1] - q[0] * p[1]; }
  const s = a > 0 ? 1 : -1;
  let out = poly;
  for (let i = 0; i < win.length && out.length; i++) {
    const p = win[i], q = win[(i + 1) % win.length], d = (v: P2) => s * ((q[0] - p[0]) * (v[1] - p[1]) - (q[1] - p[1]) * (v[0] - p[0]));
    const nx: P2[] = [];
    for (let k = 0; k < out.length; k++) {
      const u = out[k], v = out[(k + 1) % out.length], du = d(u), dv = d(v);
      if (du >= 0) nx.push(u);
      if (du >= 0 !== dv >= 0) { const t = du / (du - dv); nx.push([u[0] + (v[0] - u[0]) * t, u[1] + (v[1] - u[1]) * t]); }
    }
    out = nx;
  }
  if (out.length < 3) return null;
  let area = 0;
  for (let i = 0; i < out.length; i++) { const p = out[i], q = out[(i + 1) % out.length]; area += p[0] * q[1] - q[0] * p[1]; }
  return Math.abs(area) < 0.1 ? null : out;
}
const span = (poly: P2[], o: P2, u: P2) => { const t = poly.map((p) => (p[0] - o[0]) * u[0] + (p[1] - o[1]) * u[1]); return [Math.min(...t), Math.max(...t)]; };
/** 一條條平行線：從 o 開始、沿 u 方向延伸、每 step 公尺一條、寬 w */
function stripes(k: ExtraPadKind, poly: P2[], o: P2, u: P2, step: number, w: number, lift: number, offs: number[] = [0]): ExtraPad[] {
  const L = Math.hypot(...u), e: P2 = [u[0] / L, u[1] / L], n: P2 = [-e[1], e[0]], [a0, a1] = span(poly, o, e), [b0, b1] = span(poly, o, n), out: ExtraPad[] = [];
  for (let i = Math.floor(b0 / step) - 1; i <= Math.ceil(b1 / step) + 1; i++) for (const f of offs) {
    const b = i * step + f, P = (s: number, t: number): P2 => [o[0] + e[0] * s + n[0] * t, o[1] + e[1] * s + n[1] * t];
    const c = clip(poly, [P(a0 - 1, b - w / 2), P(a1 + 1, b - w / 2), P(a1 + 1, b + w / 2), P(a0 - 1, b + w / 2)]);
    if (c) out.push({ k, poly: c, lift });
  }
  return out;
}
/** 棋盤格：一格 s 公尺，隔一格鋪一塊；fill＜1 時每格中間一塊、四周留縫 */
function checker(k: ExtraPadKind, poly: P2[], o: P2, u: P2, s: number, lift: number, all = false, fill = 1): ExtraPad[] {
  const L = Math.hypot(...u), e: P2 = [u[0] / L, u[1] / L], n: P2 = [-e[1], e[0]], [a0, a1] = span(poly, o, e), [b0, b1] = span(poly, o, n), out: ExtraPad[] = [], g = (s * (1 - fill)) / 2;
  for (let i = Math.floor(a0 / s); i * s < a1; i++) for (let j = Math.floor(b0 / s); j * s < b1; j++) {
    if (!all && (i + j) % 2) continue;
    const P = (a: number, b: number): P2 => [o[0] + e[0] * a + n[0] * b, o[1] + e[1] * a + n[1] * b];
    const c = clip(poly, [P(i * s + g, j * s + g), P((i + 1) * s - g, j * s + g), P((i + 1) * s - g, (j + 1) * s - g), P(i * s + g, (j + 1) * s - g)]);
    if (c) out.push({ k, poly: c, lift });
  }
  return out;
}
const disc = (c: P2, r: number, n = 36): P2[] => Array.from({ length: n }, (_, i) => [c[0] + Math.cos((i / n) * Math.PI * 2) * r, c[1] + Math.sin((i / n) * Math.PI * 2) * r] as P2);
const pad = (k: ExtraPadKind, poly: P2[], lift = 0.036): ExtraPad => ({ k, poly, lift });
const LINE = 0.046;

/**
 * 綜合教學大樓與教育學院之間（2026-12-22 使用者附 2026/10 環景重做）：整片灰色小磚、磚角一顆顆白色小菱格的瓷磚地，兩邊鋪到磚牆腳；
 * 往南下四階到勵學坡，過了勵學坡再下四階，到人文學院大門。大門、台階、磚牆在 TeachCourt.tsx。
 * 大樓自己的局部座標（公尺）：a 往東、b 往南，跟 teaching.ts 同一組原點與角度。
 */
export const local = (O: P2, deg: number) => { const t = (deg * Math.PI) / 180, c = Math.cos(t), s = Math.sin(t); return (a: number, b: number): P2 => [O[0] + c * a - s * b, O[1] + s * a + c * b]; };
export const GEN_F = { O: [-57.9, -150.2] as P2, deg: 6.72 }, EDU_F = { O: [23.7, -99.9] as P2, deg: 7.2 };
/** 兩座學院大門：門的中心、方向（跟兩旁大樓的牆平行）、屋頂半寬。兩座門對在同一條中線上，左右都跟大樓留空隙 */
export const GEN_GATE = { O: [-8.4, -84.2] as P2, deg: 6.72, w: 5.9, front: 1 as const, text: '綜合教學大樓', en: ['GENERAL', 'CLASSROOM', 'BUILDING'] };
export const HUM_GATE = { O: [-15.3, -29.5] as P2, deg: 7.2, w: 6.1, front: -1 as const, text: '人文學院', en: ['COLLEGE OF', 'HUMANITIES'] };
const gn = local(GEN_F.O, GEN_F.deg), ed = local(EDU_F.O, EDU_F.deg), gg = local(GEN_GATE.O, GEN_GATE.deg), hg = local(HUM_GATE.O, HUM_GATE.deg);
/** 瓷磚地南緣、台階（門的局部座標 b） */
export const GEN_STEP = { tile: 6.6, top: 11.6, w: [-6.6, 6.4] as P2 }, HUM_STEP = { north: -28.7, top: -19.6, w: [-6.9, 6.9] as P2 };
export const TEACH_COURT: P2[] = [gn(47.6, 26.6), ed(-21.4, -16.4), ed(-21.4, 1), ed(-20, 2.4), ed(-20, 22.8), gg(8.6, GEN_STEP.tile), gg(-7.2, GEN_STEP.tile), gn(50, 66.4), gn(50, 50.8), gn(46, 50.8), gn(46, 28.8), gn(47.6, 28.8)];
/** 天橋北邊：瓷磚小路繞著一塊圓圓的草皮，貼著紅磚圓筒往北到大學路（2026/10 環景） */
const NORTH_PATH: P2[] = [[-9, -117], [2.4, -117], [3.2, -126], [3, -134], [1.6, -141.5], [0.3, -150.8], [-3, -150.8], [-2.2, -142], [-1.2, -134.5], [-1.6, -128], [-3.6, -122.6], [-6, -120]];
const NORTH_LAWN: P2[] = Array.from({ length: 26 }, (_, i) => { const t = (i / 26) * Math.PI * 2; return [-7.4 + Math.cos(t) * 5.4, -129.6 + Math.sin(t) * 8.4] as P2; });
const rect = (f: (a: number, b: number) => P2, a0: number, a1: number, b0: number, b1: number): P2[] => [f(a0, b0), f(a1, b0), f(a1, b1), f(a0, b1)];
export const TEACH_WALK = rect(gg, GEN_STEP.w[0], GEN_STEP.w[1], GEN_STEP.tile, 14.6);
export const HUM_WALK = rect(hg, HUM_STEP.w[0], HUM_STEP.w[1], HUM_STEP.north, 6);
/** 教育學院北面（正射影像 2023、環景 2026/10）：大學路進來的步道（中間水泥、兩邊石子板）、弧形坡道、東北角塊門前、圓筒與北樓外面的水泥地 */
const eduNorth = (): ExtraPad[] => {
  const arc: P2[] = [[22.6, -116.6], [30, -116.2], [35.5, -115.2], [40.4, -113.6], [44.4, -112.6], [50, -109.4], [55, -105.8], [59.8, -102.4], [58.4, -100.8], [50.4, -106.4], [42.6, -109.4], [36, -111.2], [30, -112.2], [22.6, -112.4]];
  const walk: P2[] = [[40.9, -127.2], [45.7, -125.4], [44.4, -112.8], [39.6, -114]];
  return [
    pad('paved', arc, 0.062), pad('gravelLight', walk, 0.066), pad('concrete', [[42.6, -126.5], [44, -126], [42.8, -113], [41.4, -113.4]], 0.072),
    ...[0, 1, 2, 3, 4].flatMap((i) => [0, 1].map((k): ExtraPad => { const z = -125 + i * 2.4, x = (k ? 44.3 : 41) - i * 0.27; return pad('slate', [[x, z], [x + 1.1, z + 0.2], [x + 1, z + 1.9], [x - 0.1, z + 1.7]], 0.071); })),
    pad('gravelLight', [[59, -121.6], [72.6, -120], [72.2, -117], [62.8, -117.6]], 0.05), pad('concrete', [[57.6, -121.8], [59.4, -121.6], [59, -117.4], [57.4, -117.6]], 0.056),
    pad('concrete', [[-3.4, -152], [2.6, -150.4], [2, -142.6], [-9.4, -142.4], [-9.6, -146], [-15.6, -146.9], [-16, -151.4], [-4.4, -148.8]], 0.056),
    pad('tile', [[2.6, -137.4], [7, -136], [5.2, -132.6], [2.6, -131.6]], 0.052),
  ];
};
function teaching(): ExtraPad[] {
  const T = px(-55, -140, 10), panels = rect(hg, -6.6, 6.6, -8.6, -3.9);
  return [
    pad('tile', TEACH_COURT, 0.075), pad('tile', NORTH_PATH, 0.05), pad('infield', NORTH_LAWN, 0.045), pad('redbrick', T([365, 248], [413, 248], [390, 435], [345, 430])), ...eduNorth(),
    pad('pale', TEACH_WALK), pad('pale', HUM_WALK),
    // 人文學院門前兩排深灰石板，中間白色縫（2026/10 環景）
    ...[0, 1].flatMap((r) => [0, 1, 2, 3, 4].map((k) => pad('slate', rect(hg, -6.4 + k * 2.6, -4.4 + k * 2.6, -8.6 + r * 2.5, -6.6 + r * 2.5), LINE))),
    ...stripes('seam', HUM_WALK, panels[0], [1, Math.tan((HUM_GATE.deg * Math.PI) / 180)], 100, 0.4, LINE, [-3, 5.6]),
  ];
}

/** 管理學院：北側中庭（圓形鋪面、一條斜斜的步道、門廳前的半圓鋪面）、南側正門的紅磚廣場（斜紋） */
const G = px(-223, -195, 10);
export const MGMT_TERRACE = G([445, 803], [556, 820], [540, 935], [508, 1052], [385, 1045], [390, 940]);
const MGMT_STRIP: P2[] = G([428, 803], [452, 806], [404, 944], [392, 1045], [368, 1040], [374, 936]);
function management(): ExtraPad[] {
  return [
    pad('paved', G([553, 158], [650, 182], [648, 292], [525, 275]), 0.03), pad('tan', disc(G([597, 225])[0], 5.5)),
    pad('tan', G([600, 200], [712, 246], [708, 273], [600, 250]), 0.037), pad('paved', G([465, 188], [548, 196], [548, 228], [466, 208]), 0.03),
    pad('tan', G([588, 245], [622, 250], [552, 556], [520, 552]), 0.037),
    pad('paved', G([462, 514], [586, 532], [578, 622], [450, 595]), 0.03), pad('tan', disc(G([515, 590])[0], 6)),
    pad('tan', G([455, 560], [520, 570], [650, 596], [650, 624], [450, 598]), 0.037),
    pad('pale', G([130, 478], [455, 545], [455, 572], [130, 547]), 0.03), pad('paved', G([471, 318], [480, 318], [460, 520], [450, 520]), 0.03),
    pad('paved', G([160, 240], [300, 262], [390, 235], [430, 165], [432, 85], [462, 120], [465, 188], [440, 235], [375, 295], [260, 300], [160, 270]), 0.03),
    pad('pale', G([425, 768], [566, 792], [556, 822], [430, 802]), 0.034), pad('pale', G([383, 1043], [552, 1056], [556, 1100], [335, 1100]), 0.034),
    // 北邊：大鼓後面的水泥地、往停車場的黃磚小路；西邊：入口前的水泥地（正射影像）
    pad('concrete', [[-200.4, -205.6], [-181, -203.8], [-181.4, -196.4], [-186.4, -193.6], [-205.6, -196.6], [-205, -199], [-200.8, -198.6]], 0.034), pad('tan', [[-196.2, -221], [-192.6, -221], [-193, -204.6], [-196.4, -204.9]], 0.04),
    pad('concrete', [[-234, -181], [-222.6, -180], [-223.6, -168], [-234.6, -171.4]], 0.034),
    // 正門左邊一條白石板步道，一塊塊深灰橫條
    pad('pale', MGMT_STRIP, 0.05), ...stripes('slate', MGMT_STRIP, MGMT_STRIP[0], [1, 0.12], 1.9, 0.75, 0.056),
    pad('redbrick', MGMT_TERRACE), ...stripes('joint', MGMT_TERRACE, MGMT_TERRACE[0], [-0.72, 0.69], 2.1, 0.28, LINE),
  ];
}

/** 體育館：北面、東面一整片淺紅石磚廣場，中間嵌兩條灰色步道；南側一條紅磚人行道，一塊塊白色方格 */
const Y = px(-360, 185, 1600 / 170);
export const GYM_PLAZA = Y([695, 140], [860, 150], [866, 290], [850, 400], [905, 540], [960, 600], [960, 652], [1105, 652], [1168, 540], [1256, 480], [1252, 600], [1330, 690], [1398, 700], [1396, 765], [1492, 782], [1482, 862], [1240, 852], [1130, 840], [1130, 768], [765, 725], [765, 655], [718, 652], [762, 290], [680, 278]);
export const GYM_WALK_S = Y([0, 1112], [262, 1146], [1036, 1236], [1332, 1270], [1330, 1316], [1060, 1306], [510, 1240], [262, 1212], [0, 1182]);
function gym(): ExtraPad[] {
  const ns = Y([768, 150], [806, 152], [785, 420], [768, 655], [738, 655], [752, 420]), ew = Y([765, 662], [1398, 722], [1396, 765], [765, 700]);
  const out = [
    pad('pale', Y([612, 18], [836, 14], [822, 152], [690, 142], [610, 108])),
    pad('tan', GYM_PLAZA), ...stripes('joint', GYM_PLAZA, Y([822, 420])[0], [0.03, 1], 7.2, 0.4, LINE), pad('gravelLight', ns, 0.05), pad('gravelLight', ew, 0.05),
    pad('redbrick', GYM_WALK_S), pad('tan', Y([955, 404], [1000, 404], [1016, 480], [958, 476])),
  ];
  for (let i = 0; i < 22; i++) { const x = 62 + i * 55.2, y = 1147 + (x - 62) * 0.117; out.push(pad('seam', Y([x - 5, y - 5], [x + 5, y - 5], [x + 5, y + 5], [x - 5, y + 5]), LINE)); }
  return out;
}

/** 研究生宿舍：兩棟之間的棋盤格廣場（靠女生宿舍那一段被大樓的影子蓋住，兩頭都看得到同樣的棋盤格，所以連成一整片）、門邊的小棋盤格、後面兩塊晒衣場 */
const R = px(-485, 442, 10);
export const GRAD_PLAZA = R([575, 30], [650, 30], [663, 210], [673, 360], [681, 468], [645, 466], [552, 582], [388, 586], [400, 527], [572, 320], [562, 165], [470, 160]);
/** 廣場南半段：平的、跟門口同高（grid.ts 7f） */
export const GRAD_TERRACE: P2[] = R([590, 330], [650, 330], [681, 468], [645, 466], [552, 582], [388, 586], [400, 527], [560, 345]);
function grad(): ExtraPad[] {
  const out: ExtraPad[] = [], north = R([575, 30], [650, 30], [661, 180], [562, 180], [562, 165], [470, 160]);
  // 灰、淺灰相間，顏色差一點點（正射影像）：南半段的格子斜 45 度、北半段跟大樓平行，縫是淺色
  for (const [p, a, s] of [
    [GRAD_PLAZA, [0.7, 0.72], 3], [R([862, 208], [998, 192], [1000, 284], [874, 286]), [1, 0], 2.4], [R([350, 818], [414, 812], [430, 965], [350, 960]), [1, 0], 2.2],
  ] as Array<[P2[], P2, number]>) out.push(pad('slab', p), ...checker('paved', p, p[0], a, s, 0.041), ...stripes('seam', p, p[0], a, s, 0.12, LINE), ...stripes('seam', p, p[0], [-a[1], a[0]], s, 0.12, LINE));
  out.push(pad('slab', north, 0.05), ...checker('paved', north, north[0], [1, 0.08], 2.5, 0.055), ...stripes('seam', north, north[0], [1, 0.08], 2.5, 0.12, 0.06), ...stripes('seam', north, north[0], [-0.08, 1], 2.5, 0.12, 0.06));
  for (const q of [R([720, 480], [870, 470], [874, 535], [724, 542]), R([585, 645], [640, 640], [645, 800], [600, 800])]) out.push(pad('paved', q));
  // 馬路接到女研門口的水泥步道，中間一條黃色導盲磚；門前往北的小路
  out.push(pad('concrete', [[-438.5, 449.5], [-436, 446.6], [-426, 449], [-420, 451.5], [-419.6, 458.5], [-428, 457.6]], 0.062), pad('tan', [[-436.6, 450.6], [-436, 449.6], [-420.4, 454.4], [-420.6, 455.5]], 0.07));
  out.push(pad('concrete', [[-424.6, 434], [-421.6, 434.6], [-424.4, 445.4], [-427.4, 445]], 0.05));
  return out;
}

/** 學生活動中心東側（正射影像 2023）：大樓前的水泥平台、下面沿著馬路的紅磚人行道、三塊接馬路的水泥 */
export const SAC_TERRACE: P2[] = [[-206.6, 153], [-201.4, 153.6], [-205.4, 188.4], [-211, 187.8]];
const sacEast = (): ExtraPad[] => [
  pad('redbrick', [[-194.4, 139], [-191.6, 139.4], [-194, 162], [-197.4, 187], [-200.4, 216], [-203, 215.6], [-200.2, 187], [-196.8, 162]], 0.045),
  pad('concrete', [[-197.4, 161.6], [-187.6, 162.6], [-188.2, 168.4], [-198, 167.6]], 0.055), pad('concrete', [[-200.4, 180.6], [-190, 182], [-190.6, 187.2], [-201, 186]], 0.055), pad('concrete', [[-200, 198.8], [-192, 199.6], [-192.4, 203.6], [-200.4, 203]], 0.055),
  // 北邊樹下彎彎的小路
  pad('pale', [[-207.6, 142.6], [-203, 140.4], [-197, 139.6], [-194.4, 140], [-194.6, 141.6], [-198, 141.4], [-203, 142.4], [-206.8, 144.4]], 0.04),
];

/** 科院三館中庭：淺橘色鋪面，中間一塊草地 */
const tech3 = (): ExtraPad[] => [pad('tan', [[-292.5, -563], [-276, -565], [-274, -549], [-290.5, -547]]), pad('infield', [[-287, -559], [-280.4, -560], [-279.4, -553], [-286, -552]], 0.05)];

/** 行政大樓西側的廣場（2026 衛星圖；沒有噴水池）：淺褐地磚、兩組雙線斜格，扇形花圃、兩塊方草地；兩條淺色步道通到大樓騎樓 */
const S = px(100 - 550 / 14.8, -48 - 450 / 14.8, 14.8);
export const ADMIN_PLAZA = {
  outline: S([340, 180], [480, 172], [515, 145], [560, 190], [625, 290], [740, 350], [830, 415], [808, 525], [775, 575], [690, 605], [600, 645], [480, 730], [440, 765], [385, 830], [290, 765], [215, 675], [330, 620], [250, 500], [120, 435], [200, 380], [320, 350], [290, 225]),
  bed: S([485, 450], [590, 358], [628, 385], [652, 422], [660, 460], [648, 505], [620, 545], [580, 576]),
  hedge: S([597, 358], [622, 385], [638, 418], [645, 455], [638, 488], [615, 520], [572, 560]),
  gravel: S([525, 455], [597, 392], [622, 420], [630, 455], [622, 485], [582, 530]),
  lawns: [S([437, 243], [478, 207], [517, 252], [477, 290]), S([385, 643], [430, 602], [472, 645], [428, 685])],
  stone: S([577, 463])[0],
};
function admin(arcade: P2[]): ExtraPad[] {
  const p = ADMIN_PLAZA, o = S([395, 372])[0], d1: P2 = [-75, 58], d2: P2 = [60, 75], step = 6.45;
  return [
    pad('pale', S([505, 145], [850, 188], [852, 222], [540, 182]), 0.03), pad('pale', S([450, 725], [735, 752], [735, 784], [440, 768]), 0.03), pad('pale', arcade, 0.034),
    pad('tan', p.outline), ...stripes('seam', p.outline, o, d1, step, 0.3, LINE, [-0.8, 0.8]), ...stripes('seam', p.outline, o, d2, step, 0.3, LINE, [-0.8, 0.8]),
    pad('infield', p.bed, 0.056), pad('gravel', p.gravel, 0.064), ...p.lawns.map((q) => pad('infield', q, 0.056)),
  ];
}

/** 候車亭前的半圓形迴車道：淺色水泥（蓋在路面上），中間的草地島空出來 */
const busCrescent = (): ExtraPad[] => [pad('concrete', [[541, 101.3], [535.5, 104.2], [530, 108], [526, 112.5], [523.7, 118], [523.2, 125], [525, 133], [529.5, 138.8], [534.5, 142.8], [536.8, 143], [537.7, 134.5], [534.5, 131.2], [531.5, 129.8], [529.8, 125], [530.2, 119.5], [532.5, 116], [535.5, 114.8], [539.6, 116.2], [540, 112]], 0.07)];
/** 教師宿舍門前的停車位：水泥板中間夾幾條草縫 */
const facDrives = (): ExtraPad[] => FAC_HOUSES.flatMap((h) => [pad('pale', facDrive(h), 0.05), ...[-1.3, 0, 1.3].map((a) => pad('infield', facDrive(h, a - 0.25, a + 0.25, 9.6, 14.8), 0.056))]);

/** 綜合教學大樓大門到勵學坡之間：越靠近勵學坡越寬 */
const genApron = (): ExtraPad[] => [pad('paved', [gg(-8.4, 14.2), gg(7.4, 14.2), gg(9.8, 24), gg(-14, 24)], 0.04)];

/** 台21線路口：校碑安全島北邊的右轉車道、中間三角形的槽化島（正射影像） */
const gate21 = (): ExtraPad[] => [pad('asphalt', SLIP_LANE, 0.079), pad('concrete', SLIP_ISLE, 0.105), pad('infield', SLIP_ISLE.map(([x, z]) => [x + (842.8 - x) * 0.14, z + (159.8 - z) * 0.14] as P2), 0.115)];

export const orthoPavings = (arcade: P2[]): ExtraPad[] => [pad('redbrick', HUM_EAST, 0.05), ...gate21(), ...teaching(), ...genApron(), ...management(), ...gym(), ...grad(), ...sacEast(), ...tech3(), ...admin(arcade), ...busCrescent(), ...facDrives()];
