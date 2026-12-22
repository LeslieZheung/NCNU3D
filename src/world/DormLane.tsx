// 男、女生宿舍中間那條路（2026-12-22 使用者附 2025/9 環景：「學生宿舍兩棟之間長這樣喔」）與宿舍後方機車道旁的小東西。
//  - 路口兩支矮矮的灰色ㄇ字欄杆；兩側修剪整齊的矮綠籬；一支灰色路燈、藍色小告示牌
//  - 公布欄、組合屋不畫（2026-12-22 使用者：「公布欄和貨櫃屋可以不用啦」）
//  - 後方機車道：紅磚小屋、黃黑條紋的高燈桿；宿舍車道入口：女生宿舍紅色牌子＋黃色柵欄桿
import type { P2 } from '../lib/geo';
import { block } from './buildingGeometry';
import type { Box } from './campusKit';
import { DORM_LANE } from './parking';
import { makeProps, PropMeshes } from './propsKit';

const COLORS = {
  grey: '#9DA2A6', hedge: '#5B9A45', post: '#C9CCCE', dark: '#3E4247',
  blue: '#3A68A8', lamp: '#F6F1DF', brick: '#B0553F', yellow: '#EDB92E', black: '#33343A', red: '#C23B33',
};

function build() {
  const P = makeProps(COLORS), hw = DORM_LANE.w / 2;
  /** 沿路的一段：a＝沿路往東、b＝往南（路中線為 0） */
  const seg = (i: number) => {
    const p = DORM_LANE.pts[i], q = DORM_LANE.pts[i + 1], L = Math.hypot(q[0] - p[0], q[1] - p[1]), deg = (Math.atan2(q[1] - p[1], q[0] - p[0]) * 180) / Math.PI;
    return { p, L, deg };
  };
  const spot = (i: number, u: number) => { const { p, L, deg } = seg(i), t = u / L, q = DORM_LANE.pts[i + 1]; return P.at([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t], deg); };
  // 矮綠籬：兩側，一段 2 公尺貼著地形；綠光步道、棚子的地方留開
  for (let i = 0; i < 3; i++) {
    const { L } = seg(i);
    for (let u = 1; u < L - 0.5; u += 2) {
      const K = spot(i, u), x = K.kAt(0, 0)[0];
      for (const s of [-1, 1]) {
        if (x > -400.5 || (x > -418 && x < -403)) continue; // 路口、機車棚與步道
        const h = K.gr(0, s * (hw + 1.1));
        block(P.A('hedge'), K.box([-1.02, 1.02, s * (hw + 1.1) - 0.55, s * (hw + 1.1) + 0.55]), K.baseY + h - 0.1, K.baseY + h + 0.12, 0.02);
      }
    }
  }
  // 路口兩支ㄇ字欄杆
  { const K = spot(2, 7.5); for (const s of [-1, 1]) { const b = s * 1.25; for (const e of [-0.75, 0.75]) K.rod('grey', [0, b + e, -0.05], [0, b + e, 0.15], 0.012, 8); K.rod('grey', [0, b - 0.75, 0.15], [0, b + 0.75, 0.15], 0.012, 8); } }
  // 灰色路燈、藍色小牌
  { const K = spot(0, 20), b = -(hw + 2.4), h = K.gr(0, b); K.rod('grey', [0, b, h - 0.1], [0, b, h + 1.0], 0.016, 8); K.rod('grey', [0, b, h + 1.0], [0, b + 1.2, h + 1.03], 0.011, 6); K.bx('lamp', [-0.16, 0.16, b + 0.7, b + 1.4], h + 1.0, h + 1.02); }
  { const K = spot(2, 2.5), b = hw + 0.9, h = K.gr(0, b); K.rod('post', [0, b, h - 0.1], [0, b, h + 0.33], 0.009, 6); K.bx('blue', [-0.05, 0.05, b - 0.4, b + 0.4], h + 0.2, h + 0.34); }
  // 後方機車道：紅磚小屋
  { const K = P.at([-504, 345], 13), b: Box = [-1.7, 1.7, -1.4, 1.4]; K.bx('brick', b, -0.3, 0.42); K.bx('grey', [-2.1, 2.1, -1.8, 1.8], 0.42, 0.47); K.fc('dark', b, 'W', 0.7, 1.7, 0.04, 0, 0.32); }
  // 高燈桿（下段黃黑條紋）：沿機車道東側
  for (const [x, z] of [[-474.5, 214], [-486.5, 262], [-496, 303], [-508, 353], [-516, 378]] as P2[]) {
    const K = P.at([x, z], 0);
    for (let i = 0; i < 4; i++) K.rod(i % 2 ? 'black' : 'yellow', [0, 0, i * 0.06 - (i ? 0 : 0.1)], [0, 0, i * 0.06 + 0.06], 0.021, 8);
    K.rod('grey', [0, 0, 0.24], [0, 0, 1.35], 0.015, 8);
    K.rod('grey', [0, 0, 1.35], [-1.7, 0.4, 1.4], 0.011, 6); K.bx('lamp', [-2.2, -1.2, 0.2, 0.55], 1.38, 1.405);
  }
  // 女生宿舍前的紅色牌子、黃色柵欄桿
  { const K = P.at([-376.5, 199.5], -62), h = 0; K.rod('grey', [0, 0, h - 0.1], [0, 0, h + 0.42], 0.011, 6); K.bx('red', [-0.6, 0.6, -0.05, 0.05], h + 0.24, h + 0.42); K.bx('yellow', [1.6, 2.2, -0.3, 0.3], -0.1, 0.22); K.rod('yellow', [1.9, 0, 0.19], [1.9, -3.4, 0.21], 0.012, 6); }
  return P.parts();
}
export const DormLane = () => <PropMeshes build={build} />;
