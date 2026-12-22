// 行政大樓四周的小東西（2026-12-22：2026/9 街景、2026 衛星圖）。鋪面在 pavings.ts／campusExtras.ts。
//  - 正門前紅磚鋪面靠大樓那一側：修剪整齊的矮綠籬、一盞盞矮矮的圓球燈
//  - 西側廣場中間的扇形花圃：弧形那一邊是一道高高的深色綠籬，裡面碎石、幾塊石頭、一塊白色的石座
import type { P2 } from '../lib/geo';
import { ADMIN_FORECOURT } from './campusExtras';
import { ADMIN_PLAZA } from './pavings';
import { makeProps, PropMeshes } from './propsKit';

const COLORS = { hedge: '#5E9C48', tall: '#3F7A3C', curb: '#D9D3C7', stone: '#A9A49A', white: '#F4F2EC', pole: '#5B6064', lamp: '#FBF6E6' };

function build() {
  const P = makeProps(COLORS);
  /** 沿一串點每隔 step 公尺放一段 */
  const along = (pts: P2[], step: number, fn: (p: P2, deg: number, len: number) => void) => {
    for (let i = 1; i < pts.length; i++) {
      const [a, b] = [pts[i - 1], pts[i]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / step)), deg = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
      for (let k = 0; k < n; k++) { const t = (k + 0.5) / n; fn([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], deg, L / n); }
    }
  };
  const west = [ADMIN_FORECOURT[0], ADMIN_FORECOURT[8], ADMIN_FORECOURT[7], ADMIN_FORECOURT[6]];
  let n = 0;
  along(west, 3, (p, deg, len) => {
    if (p[1] > -51 && p[1] < -29) return; // 正門的階梯
    const K = P.at(p, deg);
    K.bx('hedge', [-len / 2 - 0.05, len / 2 + 0.05, 0.3, 1.6], -0.1, 0.11);
    if (n++ % 3 === 1) { K.rod('pole', [0, -0.5, -0.1], [0, -0.5, 0.16], 0.012, 8); K.rod('lamp', [0, -0.5, 0.16], [0, -0.5, 0.23], 0.04, 12); }
  });
  along(ADMIN_PLAZA.hedge, 1.6, (p, deg, len) => { const K = P.at(p, deg); K.bx('tall', [-len / 2 - 0.12, len / 2 + 0.12, -0.85, 0.85], -0.1, 0.24); });
  along([...ADMIN_PLAZA.bed, ADMIN_PLAZA.bed[0]], 2, (p, deg, len) => P.at(p, deg).bx('curb', [-len / 2 - 0.05, len / 2 + 0.05, -0.16, 0.16], -0.1, 0.075));
  { const K = P.at(ADMIN_PLAZA.stone, 6); K.bx('stone', [-1.1, 1.1, -1.5, 1.5], -0.1, 0.1); K.bx('white', [-0.8, 0.8, -1.2, 1.2], 0.1, 0.24); }
  for (const [x, z, s] of [[100.4, -49.6, 0.7], [103.4, -44.2, 0.9], [99.8, -46.2, 0.5], [103.8, -48.4, 0.6], [102.4, -50.4, 0.5]]) P.at([x, z], x * 40).bx('stone', [-s, s, -s * 0.7, s * 0.7], -0.05, s * 0.11 + 0.05);
  return P.parts();
}
export const AdminYard = () => <PropMeshes build={build} />;
