// 照國土測繪正射影像（2023）描的鋪面：綜合教學大樓與教育學院之間、管理學院中庭與正門、體育館四周、研究生宿舍、科院三館中庭。
// 行政大樓西側廣場是 2025 年重鋪的，照 2026 衛星圖。點直接寫影像上的像素，px() 換成地圖公尺，之後要改對著影像改就好。
import type { P2 } from '../lib/geo';
import { FAC_HOUSES, facDrive } from './facultyData';
import type { ExtraPad, ExtraPadKind } from './campusExtras';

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

/** 綜合教學大樓與教育學院之間：格子地磚廣場、紅磚走道；往南一條十幾公尺寬的白色鋪面穿過勵學坡，到人文學院大門 */
const T = px(-55, -140, 10);
export const TEACH_COURT = T([412, 210], [596, 232], [572, 575], [405, 575]);
export const TEACH_WALK = T([380, 574], [535, 580], [522, 694], [360, 694]);
export const HUM_WALK = T([345, 795], [500, 806], [470, 1080], [300, 1075], [322, 985]);
function teaching(): ExtraPad[] {
  const drive = T([935, 130], [1000, 145], [985, 268], [950, 262]);
  return [
    pad('pale', TEACH_COURT), ...checker('joint', TEACH_COURT, TEACH_COURT[0], [1, 0.02], 2.15, LINE, true, 0.62),
    pad('redbrick', T([365, 248], [413, 248], [390, 435], [345, 430])), pad('redbrick', drive),
    pad('pale', TEACH_WALK), ...stripes('seam', TEACH_WALK, TEACH_WALK[0], [1, 0.08], 5.6, 0.45, LINE),
    pad('pale', HUM_WALK), ...stripes('seam', HUM_WALK, HUM_WALK[0], [1, 0.08], 4.6, 0.45, LINE), ...stripes('seam', HUM_WALK, HUM_WALK[1], [-0.1, 1], 100, 0.5, LINE, [-3]),
  ];
}

/** 管理學院：北側中庭（圓形鋪面、一條斜斜的步道、門廳前的半圓鋪面）、南側正門的紅磚廣場（斜紋） */
const G = px(-223, -195, 10);
export const MGMT_TERRACE = G([445, 803], [556, 820], [540, 935], [508, 1052], [385, 1045], [390, 940]);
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
function grad(): ExtraPad[] {
  const out: ExtraPad[] = [];
  for (const [p, a, s] of [
    [GRAD_PLAZA, [0.7, 0.72], 3], [R([862, 208], [998, 192], [1000, 284], [874, 286]), [1, 0], 2.4], [R([350, 818], [414, 812], [430, 965], [350, 960]), [1, 0], 2.2],
  ] as Array<[P2[], P2, number]>) out.push(pad('paved', p), ...checker('joint', p, p[0], a, s, LINE));
  for (const q of [R([720, 480], [870, 470], [874, 535], [724, 542]), R([585, 645], [640, 640], [645, 800], [600, 800])]) out.push(pad('paved', q));
  return out;
}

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
const genApron = (): ExtraPad[] => [pad('pale', [[-19.3, -71.2], [-2.8, -71.2], [-1.5, -61.2], [-25, -63.2]], 0.04)];

export const orthoPavings = (arcade: P2[]): ExtraPad[] => [...teaching(), ...genApron(), ...management(), ...gym(), ...grad(), ...tech3(), ...admin(arcade), ...busCrescent(), ...facDrives()];
