// 圖書館正面（朝東、大學路這一側；2026-12-22 使用者：「階梯與正面白色地磚廣場再三確認」）。
// 尺寸：國土測繪 2023 正射影像（每公尺 10 像素量的）；樣子：2025/1 空拍全景、2026/10 環景。局部座標跟 library.ts 一樣（a 往東、b 往南）。
//  - 門廊地坪前緣一條黃色導盲磚、四階窄階梯（兩側石牆、中間扶手）下到廣場
//  - 廣場：南北向一長條（13 × 106 公尺）白色大方磚，整片是平的，兩頭緩緩接到草地；北端跟馬路接平、南端高出馬路一段
//  - 廣場跟大樓之間：南北各一塊草坪（南邊四棵樹、北邊兩叢灌木），靠大樓是柱廊的灰色石台
//  - 東緣：花台、一段寬階梯、花台＋斜坡板、一段寬階梯、花台，下到路邊鋪面；南端再一道無障礙坡道、牆面一塊石刻
import { useEffect, useMemo } from 'react';
import { FLOOR_H, getBuildings, LIB_PLAZA, quad } from './buildingGeometry';
import { emblemText } from './CampusGate';
import { libAt, LIB_ARCADE, LIB_FRAME, LIB_H, libRoadY, libWall, PLAZA_B, PLAZA_E, PLAZA_W, plazaY } from './librarySunkenData';
import { makeProps, PropMeshes } from './propsKit';
import { carEdge } from './roadNet';

const COLORS = {
  tile: '#ECEAE4', joint: '#CFCCC5', step: '#DDDAD3', stepEdge: '#B7B4AD', conc: '#BDBAB3', plinth: '#8F8E8C', lawn: '#82B84F', hedge: '#4F8F3A', soil: '#8A7355', steel: '#C9CED1', yellow: '#E8C15A', dark: '#4A4C50', plaque: '#8B8C8E', pave: '#D3CFC7', kerb: '#C9504A',
};

function build() {
  getBuildings(); // 門廊地坪的高度（LIB_PLAZA.y）在蓋圖書館時算好
  const S = makeProps(COLORS), yP = LIB_PLAZA.y, k = S.at(LIB_FRAME.O, LIB_FRAME.deg, yP), G = (a: number, b: number) => S.gy(...k.kAt(a, b));
  const W = PLAZA_W, E = PLAZA_E, B0 = -PLAZA_B, B1 = PLAZA_B, yU = yP - 0.27;
  /** 廣場的高度（librarySunkenData.ts：中間平的，兩頭緩緩接到草地；底下的地表已經挖掉，不會疊在一起） */
  const yAt = plazaY;
  const eastOf = (b: number) => E - 2.7 * Math.max(0, (Math.abs(b) - 38) / (PLAZA_B - 38));
  /** 沿 b 方向鋪一條，兩邊的 a 可以隨 b 變 */
  const strip = (c: keyof typeof COLORS, aw: (b: number) => number, ae: (b: number) => number, b0: number, b1: number, lift: number, step = 1.9) => {
    const n = Math.max(1, Math.ceil((b1 - b0) / step));
    for (let i = 0; i < n; i++) {
      const p = b0 + ((b1 - b0) * i) / n, q = b0 + ((b1 - b0) * (i + 1)) / n;
      quad(S.A(c), [k.at(aw(p), p, yAt(p) + lift), k.at(ae(p), p, yAt(p) + lift), k.at(ae(q), q, yAt(q) + lift), k.at(aw(q), q, yAt(q) + lift)], [0, 1, 0]);
    }
  };
  /** 立面：沿 b 方向，從鋪面往下包到地面 */
  const skirt = (c: keyof typeof COLORS, av: (b: number) => number, sg: 1 | -1, b0: number, b1: number, lift: number, low = 0.25) => {
    const n = Math.max(1, Math.ceil((b1 - b0) / 1.9)), d = k.dirOf(sg > 0 ? 'E' : 'W');
    for (let i = 0; i < n; i++) {
      const p = b0 + ((b1 - b0) * i) / n, q = b0 + ((b1 - b0) * (i + 1)) / n, lp = Math.min(G(av(p), p), yAt(p), libRoadY(p)) - low, lq = Math.min(G(av(q), q), yAt(q), libRoadY(q)) - low;
      quad(S.A(c), [k.at(av(p), p, lp), k.at(av(q), q, lq), k.at(av(q), q, yAt(q) + lift), k.at(av(p), p, yAt(p) + lift)], [d[0], 0, d[1]]);
    }
  };

  // ── 廣場：白色大方磚，細細的灰縫 ──
  strip('tile', () => W, eastOf, B0, B1, 0);
  for (let a = W + 1.3; a < E; a += 1.3) strip('joint', (b) => Math.min(a - 0.035, eastOf(b)), (b) => Math.min(a + 0.035, eastOf(b)), B0, B1, 0.004);
  for (let b = B0 + 1.3; b < B1; b += 1.3) strip('joint', () => W, eastOf, b - 0.035, b + 0.035, 0.004);
  skirt('conc', eastOf, 1, B0, B1, 0);
  for (const [b, side] of [[B0, 'N'], [B1, 'S']] as const) { const d = k.dirOf(side), y = yAt(b); quad(S.A('conc'), [k.at(8, b, y - 0.25), k.at(eastOf(b), b, y - 0.25), k.at(eastOf(b), b, y), k.at(8, b, y)], [d[0], 0, d[1]]); }
  /** 矮緣石 */
  const curb = (a0: number, a1: number, b0: number, b1: number, h: number) => {
    strip('conc', () => a0, () => a1, b0, b1, h);
    skirt('conc', () => a0, -1, b0, b1, h); skirt('conc', () => a1, 1, b0, b1, h);
  };
  // ── 草坪：大樓跟廣場之間，外圍一圈緣石 ──
  for (const [b0, b1] of [[-libWall(-1) - 13.4, -11.8], [11.8, libWall(1) + 13]]) {
    strip('lawn', () => 8, () => W - 0.4, b0, b1, 0.012); skirt('conc', () => 8, -1, b0, b1, 0.012);
    curb(W - 0.45, W, b0, b1, 0.045);
    for (const b of [b0, b1]) k.bx('conc', [8, W, b - 0.2, b + 0.2], yAt(b) - yP - 0.5, yAt(b) - yP + 0.045);
  }
  // 草坪兩頭：廣場接到下沉庭院階梯頂的步道；北端再往北接到機車停車場那條
  for (const m of [-1, 1] as const) {
    const v = libWall(m) + 13, [b0, b1] = m > 0 ? [v, B1] : [B0, -v];
    strip('tile', () => 8, () => W, b0, b1, 0.001);
    for (let a = 9.3; a < W; a += 1.3) strip('joint', () => a - 0.035, () => a + 0.035, b0, b1, 0.005);
    for (let b = b0 + 1.3; b < b1; b += 1.3) strip('joint', () => 8, () => W, b - 0.035, b + 0.035, 0.005);
  }
  strip('tile', () => 11, () => 22.5, B0 - 10, B0 + 0.6, 0.014); // 往廣場疊進去一點，交界才不會露出一條草
  for (let a = 12.3; a < 22; a += 1.3) strip('joint', () => a - 0.035, () => a + 0.035, B0 - 10, B0 + 0.6, 0.018);
  for (let b = B0 - 10; b < B0; b += 1.3) strip('joint', () => 11, () => 22.5, b - 0.035, b + 0.035, 0.018);
  // 北側草坪兩叢灌木、靠石台一排矮樹籬
  for (const [a, b, r] of [[10.6, -34, 0.13], [11.4, -31.6, 0.1], [12.6, -25, 0.08], [10.4, -20, 0.09]]) for (const [da, db, t] of [[0, 0, 1], [0.9, 0.5, 0.75], [-0.7, 0.8, 0.7]]) k.ball('hedge', [a + da, b + db, yAt(b) - yP + r * 0.6 * t], r * t);
  for (const [b0, b1] of [[-33, -15], [16, 34]]) k.bx('hedge', [8.4, 9.5, b0, b1], yU - yP - 0.06, yU - yP + 0.09);
  // 兩翼走廊的地板、底下的灰色石台（跟門廊同高，轉角接南北兩側的走廊；柱子、天花在 library.ts）
  for (const m of [-1, 1] as const) {
    const w = libWall(m), [b0, b1] = m > 0 ? [11.4, w + LIB_ARCADE] : [-w - LIB_ARCADE, -11.4];
    k.bx('plinth', [1, 8.45, b0, b1], yU - yP - 0.6, -0.03); k.bx('conc', [1, 8.55, b0 - (m < 0 ? 0.1 : 0), b1 + (m > 0 ? 0.1 : 0)], -0.03, -0.002);
    k.bx('tile', [1, 8.3, b0, b1], -0.03, 0.002);
    for (let b = b0 + 1.3; b < b1; b += 1.3) k.bx('joint', [4, 8.3, b - 0.03, b + 0.03], 0.002, 0.005);
    // 南北兩側的走廊地板：外緣一道淺灰帶
    const RW = m > 0 ? -32.2 : -30.2, side = (o0: number, o1: number): [number, number] => (m > 0 ? [w + o0, w + o1] : [-w - o1, -w - o0]);
    k.bx('conc', [RW, 1, ...side(-0.5, LIB_ARCADE + 0.12)], -0.18, -0.002); k.bx('tile', [RW, 1, ...side(-0.5, LIB_ARCADE - 0.05)], -0.03, 0.002);
    for (let a = RW + 1; a < 4; a += 1.3) k.bx('joint', [a - 0.03, a + 0.03, ...side(0, LIB_ARCADE - 0.05)], 0.002, 0.005);
  }

  // ── 門廊地坪、導盲磚、四階、兩側石牆（牆頂扶手） ──
  const F = 14, H = 11.4, N1 = 4, RUN = 0.42;
  k.bx('tile', [-0.5, F, -H, H], yU - yP - 0.6, 0);
  for (let a = 1.6; a < F - 1; a += 2.4) k.bx('joint', [a - 0.04, a + 0.04, -H, H], 0, 0.004);
  for (let b = -H + 2.3; b < H; b += 2.3) k.bx('joint', [0, F, b - 0.04, b + 0.04], 0, 0.004);
  k.bx('yellow', [F - 1, F - 0.6, -9.6, 9.6], 0, 0.006);
  for (let i = 0; i < N1; i++) { const y = -(0.27 * (i + 1)) / (N1 + 1); k.bx('step', [F + i * RUN, F + (i + 1) * RUN, -9.8, 9.8], -0.6, y); k.bx('stepEdge', [F + (i + 1) * RUN - 0.07, F + (i + 1) * RUN, -9.8, 9.8], y, y + 0.004); }
  for (const s of [-1, 1]) {
    k.bx('plinth', [8.4, F + N1 * RUN, s > 0 ? 9.8 : -11.7, s > 0 ? 11.7 : -9.8], -0.6, 0.05);
    for (const h of [0.1, 0.16]) k.rod('steel', [F + 1.6, s * 10, -0.2 + h], [F - 0.4, s * 10, 0.05 + h], 0.009, 5);
  }
  for (const b of [-3.2, 3.2]) { for (const h of [0.09, 0.15]) k.rod('steel', [F + 1.7, b, -0.25 + h], [F, b, h], 0.009, 5); for (const [a, y] of [[F + 1.7, -0.25], [F, 0]]) k.rod('steel', [a, b, y - 0.02], [a, b, y + 0.15], 0.009, 5); }

  // ── 東緣：兩段寬階梯、三座花台、中間一塊斜坡板 ──
  const A1 = 31.4, N2 = 9, run = (A1 - E) / N2, yL = (b: number) => libRoadY(b) + 0.03;
  const flights: Array<[number, number]> = [[-21.5, -3.4], [5.8, 22.4]];
  const lowest = Math.min(...[-21, -10, 0, 10, 22].map(yL)), drop = (yU - lowest) / (N2 + 0.6);
  for (const [b0, b1] of flights) for (let i = 0; i < N2; i++) {
    const y = yU - drop * (i + 1) - yP;
    k.bx('step', [E + i * run, E + (i + 1) * run, b0, b1], yU - yP - 0.8, y);
    k.bx('stepEdge', [E + (i + 1) * run - 0.06, E + (i + 1) * run, b0, b1], y, y + 0.004);
  }
  for (const [b0, b1] of flights) k.bx('stepEdge', [E - 0.3, E, b0, b1], yU - yP - 0.02, yU - yP + 0.006);
  // 路邊鋪面：一路鋪到大學路的路緣，緣石漆紅（街景）
  {
    const n = 28, b0 = -24, b1 = 30;
    /** 這一排的路緣在哪（a） */
    const edge = (b: number) => { let a = 35; for (let i = 0; i < 5; i++) { const e = carEdge(...k.kAt(a, b)); if (e > 30) return 35.2; a += e - 0.35; } return Math.min(42, Math.max(33, a)); };
    const d = k.dirOf('E');
    for (let i = 0; i < n; i++) {
      const p = b0 + ((b1 - b0) * i) / n, q = b0 + ((b1 - b0) * (i + 1)) / n, ep = edge(p), eq = edge(q);
      quad(S.A('pave'), [k.at(E + 0.4, p, yL(p)), k.at(ep, p, yL(p)), k.at(eq, q, yL(q)), k.at(E + 0.4, q, yL(q))], [0, 1, 0]);
      quad(S.A('kerb'), [k.at(ep, p, yL(p) + 0.012), k.at(ep + 0.3, p, yL(p) + 0.012), k.at(eq + 0.3, q, yL(q) + 0.012), k.at(eq, q, yL(q) + 0.012)], [0, 1, 0]);
      quad(S.A('kerb'), [k.at(ep + 0.3, p, yL(p) - 0.1), k.at(eq + 0.3, q, yL(q) - 0.1), k.at(eq + 0.3, q, yL(q) + 0.012), k.at(ep + 0.3, p, yL(p) + 0.012)], [d[0], 0, d[1]]);
    }
  }
  const planter = (a0: number, a1: number, b0: number, b1: number, h = 0.07) => {
    k.bx('conc', [a0, a1, b0, b1], yU - yP - 0.8, yU - yP + h); k.bx('soil', [a0 + 0.3, a1 - 0.3, b0 + 0.3, b1 - 0.3], yU - yP + h, yU - yP + h + 0.004);
    k.bx('hedge', [a0 + 0.4, a1 - 0.4, b0 + 0.4, b1 - 0.4], yU - yP + h, yU - yP + h + 0.13);
  };
  planter(E, 30.3, -27, -21.5); planter(E, 30, -3.4, 5.8); planter(E, 30.4, 22.4, 26.6);
  { // 中間花台前面的斜坡板
    const p = yU - 0.03, q = yL(1.2) + 0.008, d = k.dirOf('S');
    quad(S.A('step'), [k.at(30, -3.4, p), k.at(34.6, -3.4, q), k.at(34.6, 5.8, q), k.at(30, 5.8, p)], [0, 1, 0]);
    for (const [b, s] of [[-3.4, -1], [5.8, 1]]) quad(S.A('conc'), [k.at(30, b, q - 0.2), k.at(34.6, b, q - 0.2), k.at(34.6, b, q), k.at(30, b, p)], [d[0] * s, 0, d[1] * s]);
  }
  for (const b of [-21.3, 22.2, -12.4, 14.1]) { // 階梯扶手
    const p: [number, number, number] = [E, b, yU - yP], q: [number, number, number] = [A1, b, Math.max(yL(b), yU - drop * N2) - yP];
    for (const h of [0.08, 0.145]) k.rod('steel', [p[0], p[1], p[2] + h], [q[0], q[1], q[2] + h], 0.009, 5);
    for (let i = 0; i <= 3; i++) { const t = i / 3, a = p[0] + (q[0] - p[0]) * t, y = p[2] + (q[2] - p[2]) * t; k.rod('steel', [a, b, y - 0.03], [a, b, y + 0.145], 0.009, 5); }
  }
  // 南端：無障礙坡道（水泥牆、兩道扶手），牆北端一塊石刻
  {
    const b0 = 26.6, b1 = 43, n = 9, top = (b: number) => yU + (Math.min(yU, yL(b1) + 0.05) - yU) * ((b - b0) / (b1 - b0)) - yP;
    for (let i = 0; i < n; i++) {
      const p = b0 + ((b1 - b0) * i) / n, q = b0 + ((b1 - b0) * (i + 1)) / n;
      k.bx('conc', [30.6, 31, p, q], yU - yP - 0.8, top((p + q) / 2) + 0.05);
      quad(S.A('step'), [k.at(28.4, p, yP + top(p)), k.at(30.6, p, yP + top(p)), k.at(30.6, q, yP + top(q)), k.at(28.4, q, yP + top(q))], [0, 1, 0]);
      for (const h of [0.12, 0.18]) k.rod('steel', [30.8, p, top(p) + h], [30.8, q, top(q) + h], 0.009, 5);
      k.rod('steel', [30.8, p, top(p)], [30.8, p, top(p) + 0.18], 0.009, 5);
    }
    k.bx('conc', [28, 28.4, b0, b1], yU - yP - 0.8, yU - yP - 0.02);
    k.bx('conc', [30.4, 31.2, 22.2, 27], yU - yP - 0.8, yU - yP + 0.05); // 石刻：深灰石板嵌在牆上
    k.bx('plaque', [31.2, 31.34, 22.6, 26.6], yL(24.6) - yP + 0.05, yU - yP - 0.01); k.bx('dark', [31.34, 31.36, 22.7, 26.5], yU - yP - 0.02, yU - yP - 0.014);
  }
  return S.parts();
}

/** 門廊後面橫樑正中的銀白色校徽（Google 地圖的正面照） */
function Emblem() {
  const m = useMemo(() => {
    getBuildings();
    const map = emblemText(false), [x, z] = libAt(1, 0);
    return { map, x, z, y: LIB_PLAZA.y - LIB_H.floor + 2 * FLOOR_H - 0.12 };
  }, []);
  useEffect(() => () => m.map.dispose(), [m]);
  return (
    <mesh position={[m.x * 0.1, m.y, m.z * 0.1]} rotation-y={Math.PI / 2 - (LIB_FRAME.deg * Math.PI) / 180}>
      <planeGeometry args={[0.24, 0.24]} />
      <meshStandardMaterial map={m.map} transparent depthWrite={false} roughness={0.4} metalness={0.2} polygonOffset polygonOffsetFactor={-2} />
    </mesh>
  );
}

export const LibraryFront = () => <><PropMeshes build={build} /><Emblem /></>;
