// 勵學坡走到行政大樓廣場的那個口：不鏽鋼裝置藝術（2026-12-22 使用者：「勵學坡往行政大樓中間的裝置藝術」，照 2026/10 街景）。
// 兩片面對面、頂端圓弧的高大不鏽鋼板，中間走得過去；靠近頂端用四根橫桿連起來，地上兩組斜斜的鋼條；
// 外側各一根淺色方石柱；底座是灰色菱形、淺色邊框。人從勵學坡走上來，正好從中間穿過去看到行政大樓。
import { quad, tube, type V3 } from './buildingGeometry';
import { drapePad } from './AreaPads';
import type { P2 } from '../lib/geo';
import { makeProps, PropMeshes } from './propsKit';

export const SLOPE_ART = { at: [69.5, -45.9] as P2, deg: 7.1 };
const COLORS = { steel: '#C9D0D6', inner: '#59626C', edge: '#E8EDF1', stone: '#DAD5CA', plinth: '#4B4D50', base: '#A9A7A2', border: '#E4E0D8' };

function build() {
  const P = makeProps(COLORS, ['steel', 'edge']), { A } = P, K = P.at(SLOPE_ART.at, SLOPE_ART.deg);
  const pad = (c: 'base' | 'border', r: number, lift: number) => drapePad(A(c), ([[-r, 0], [0, -r], [r, 0], [0, r]] as P2[]).map(([a, b]) => K.xz(a, b)), lift, K.baseY);
  pad('border', 5.4, 0.05); pad('base', 4.8, 0.068);
  const W = 2.3, H = 0.78, N = 20;
  for (const s of [-1, 1]) {
    const B = (a: number) => s * (2.0 + 0.35 * (1 - (a / W) ** 2)); // 板子微微往外彎
    // 輪廓：下半段直直上去，頂端半橢圓
    const ring = Array.from({ length: N + 1 }, (_, i) => { const t = Math.PI * (1 - i / N); return [Math.cos(t) * W, H * 0.45 + Math.sin(t) * H * 0.55] as P2; });
    const V = (a: number, y: number, o: number): V3 => K.at(a, B(a) + s * o, K.baseY + y);
    for (let i = 1; i < ring.length; i++) {
      const [p, q] = [ring[i - 1], ring[i]], d = K.dirOf('S');
      quad(A('steel'), [V(p[0], 0, 0.09), V(q[0], 0, 0.09), V(q[0], q[1], 0.09), V(p[0], p[1], 0.09)], [d[0] * s, 0, d[1] * s]); // 外面
      quad(A('inner'), [V(p[0], 0, -0.09), V(q[0], 0, -0.09), V(q[0], q[1], -0.09), V(p[0], p[1], -0.09)], [-d[0] * s, 0, -d[1] * s]); // 裡面深色
      tube(A('edge'), V(p[0], p[1], 0), V(q[0], q[1], 0), 0.014, 0.014, 6);
    }
    for (const e of [ring[0], ring[N]]) tube(A('edge'), V(e[0], 0, 0), V(e[0], e[1], 0), 0.014, 0.014, 6);
    K.bx('stone', [-0.5, 0.35, s * 3.45 - 0.42, s * 3.45 + 0.42], -0.2, 0.36); // 方石柱
  }
  K.bx('plinth', [0.8, 1.5, 3.1, 3.8], -0.2, 0.12);
  for (const [a, y] of [[-0.9, 0.62], [-0.3, 0.69], [0.3, 0.69], [0.9, 0.62]]) K.rod('edge', [a, -2.2, y], [a, 2.2, y], 0.012, 6);
  // 地上兩組斜鋼條
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const a = -1.3 + i * 0.5; K.rod('steel', [a, s * 1.5, 0.065], [a + 0.5, s * 0.75, 0.13], 0.011, 5); }
  return P.parts();
}
/** 菱形台座（步道停在邊上） */
export const SLOPE_ART_BASE: P2[] = ([[-5.3, 0], [0, -5.3], [5.3, 0], [0, 5.3]] as P2[]).map(([a, b]) => { const t = (SLOPE_ART.deg * Math.PI) / 180, c = Math.cos(t), s = Math.sin(t); return [SLOPE_ART.at[0] + c * a - s * b, SLOPE_ART.at[1] + s * a + c * b]; });
/** 樹、路燈讓開 */
export const SLOPE_ART_CLEAR: P2[] = [[62, -56], [80, -56], [80, -36], [62, -36]];
export const SlopeArt = () => <PropMeshes build={build} />;
