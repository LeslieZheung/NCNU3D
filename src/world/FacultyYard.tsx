// 教職員宿舍中間那塊草坪上的東西（國土測繪正射影像 2023）：綠色軟墊的兒童遊戲場（紅頂滑梯塔、綠滑梯、鞦韆）、
// 小足球門、環狀路南邊的圓形休息處、西側停車位上的白色車棚。
import type { P2 } from '../lib/geo';
import { M } from '../lib/config';
import { drapePad } from './AreaPads';
import { plate, tube, type V3 } from './buildingGeometry';
import { PLAYGROUND } from './facultyData';
import { makeProps, PropMeshes } from './propsKit';

const COLORS = { mat: '#4FA27E', red: '#D8402F', green: '#3FA35B', yellow: '#EDBE3E', blue: '#3D78C2', post: '#C9CDD0', wood: '#8A6A4C', stone: '#CFCAC0', white: '#F0F0EC', net: '#E8E8E4' };
const sc = (q: P2[]): P2[] => q.map(([x, z]) => [x * M, z * M]);

function build() {
  const P = makeProps(COLORS), { A } = P;
  drapePad(A('mat'), sc(PLAYGROUND), 0.035, P.gy(516.5, 285));
  const T = P.at([516.4, 285.2], 10); // 滑梯塔：a 往東
  for (const a of [-0.8, 0.8]) for (const b of [-0.8, 0.8]) T.rod('yellow', [a, b, -0.1], [a, b, 0.42], 0.01, 6);
  T.bx('blue', [-0.9, 0.9, -0.9, 0.9], 0.2, 0.22); for (const b of [-0.85, 0.85]) T.bx('green', [-0.8, 0.8, b - 0.04, b + 0.04], 0.22, 0.3);
  { const c = (v: number) => T.at(0, 0, T.baseY + v); tube(A('red'), c(0.4), c(0.42), 0.14, 0.14, 4); tube(A('red'), c(0.42), c(0.56), 0.14, 0.005, 4); }
  plate(A('green'), [T.at(-0.9, -0.35, T.baseY + 0.215), T.at(-0.9, 0.35, T.baseY + 0.215), T.at(-3.6, 0.35, T.baseY + 0.06), T.at(-3.6, -0.35, T.baseY + 0.06)], 0.012);
  for (const b of [-0.38, 0.38]) T.rod('green', [-0.9, b, 0.24], [-3.6, b, 0.085], 0.009, 5);
  for (let i = 0; i < 4; i++) T.rod('yellow', [1 + i * 0.22, -0.4, 0.17 - i * 0.045], [1 + i * 0.22, 0.4, 0.17 - i * 0.045], 0.008, 5);
  const W = P.at([521, 286], 10); // 鞦韆
  for (const a of [-1.5, 1.5]) for (const b of [-0.6, 0.6]) W.rod('red', [a, b, -0.05], [a, 0, 0.36], 0.009, 5);
  W.rod('red', [-1.5, 0, 0.36], [1.5, 0, 0.36], 0.01, 6);
  for (const a of [-0.65, 0.65]) { for (const d of [-0.18, 0.18]) W.rod('post', [a + d, 0, 0.36], [a + d, 0, 0.09], 0.003, 4); W.bx('blue', [a - 0.24, a + 0.24, -0.1, 0.1], 0.08, 0.092); }
  const G = P.at([521.2, 261.5], 4); // 小足球門
  for (const a of [-1.5, 1.5]) { G.rod('white', [a, 0, -0.05], [a, 0, 0.3], 0.01, 6); G.rod('white', [a, 0, 0.3], [a, -1.1, 0], 0.006, 5); }
  G.rod('white', [-1.5, 0, 0.3], [1.5, 0, 0.3], 0.01, 6); G.rod('white', [-1.5, -1.1, 0.01], [1.5, -1.1, 0.01], 0.006, 5);
  for (let i = 1; i < 6; i++) G.rod('net', [-1.5 + i * 0.5, 0, 0.3], [-1.5 + i * 0.5, -1.1, 0.01], 0.002, 3);
  // 圓形休息處：石板、兩張長椅
  const c0: P2 = [513.6, 299.3], ring: P2[] = Array.from({ length: 20 }, (_, i) => [c0[0] + Math.cos((i / 20) * 6.283) * 2.1, c0[1] + Math.sin((i / 20) * 6.283) * 2.1]);
  drapePad(A('stone'), sc(ring), 0.04, P.gy(...c0));
  for (const d of [20, 160]) { const B = P.at(c0, d); B.bx('wood', [-0.8, 0.8, -1.5, -1.05], 0.09, 0.11); for (const a of [-0.6, 0.6]) B.bx('stone', [a - 0.1, a + 0.1, -1.45, -1.1], -0.05, 0.09); }
  // 白色車棚
  const C = P.at([488.4, 284], 5), y = (v: number) => C.baseY + v;
  for (const a of [-1.9, 1.9]) for (const b of [-1.4, 1.4]) C.rod('post', [a, b, -0.1], [a, b, 0.36], 0.011, 6);
  plate(A('white'), [C.at(-2.2, -1.7, y(0.37)), C.at(2.2, -1.7, y(0.41)), C.at(2.2, 1.7, y(0.41)), C.at(-2.2, 1.7, y(0.37))] as V3[], 0.018);
  return P.parts();
}
export const FacultyYard = () => <PropMeshes build={build} />;
