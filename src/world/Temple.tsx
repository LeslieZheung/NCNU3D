// 埔里大坪福安宮（後山土地公廟）。2026-12-22 重畫（使用者：「看到水塔壓在路上 怪怪的」）：
//  - 位置、朝向、院子的形狀、旁邊幾間鐵皮屋：國土測繪正射影像 2023（廟正面朝東南、屋脊東北－西南；水泥院子西、南兩邊有矮牆）
//  - 廟的樣子：2026/10 照片——兩層紅瓦屋頂、燕尾翹脊、屋脊上的龍、葫蘆；青綠彩繪的樑、「福安宮」匾；紅色八角柱金字對聯、
//    圓燈籠、灰石牆；繡花紅桌裙的供桌、前左方一座三足銅香爐；後面一排南洋杉
//  - 水塔（黑色）、洗手台都在院子南邊靠牆，不在路上
import { useFrame } from '@react-three/fiber';
import { useMemo } from 'react';
import * as THREE from 'three';
import { CLAY, M } from '../lib/config';
import type { P2 } from '../lib/geo';
import { drapePad } from './AreaPads';
import { plate, quad, tube, type V3 } from './buildingGeometry';
import type { Box } from './campusKit';
import { makeProps, PropMeshes } from './propsKit';
import { skyNow } from './skyNow';
import { TEMPLE, TEMPLE_LOT, TEMPLE_YARD } from './spotsHidden';

const COLORS = {
  yard: '#BDB8AE', lot: '#D3C8B4', wall: '#EFE6D2', cap: '#D98A4E', stone: '#A9ABA8', stoneD: '#8E908E', tile: '#C8452F', tileD: '#A93A28', ridge: '#D8D2C2', green: '#3F8F78', blue: '#3B6FA8',
  red: '#C5362B', gold: '#E0B23E', dark: '#4A3B34', white: '#F1EFE9', sky: '#CFE6DA', metal: '#B6BABD', tank: '#33363A', sheet: '#D0503A', orange: '#E0793F', bronze: '#8A6A38', trunk: '#7A5A3C', pine: '#3E7A45', steel: '#C8CCCE', cloth: '#B9262C',
};
const lampSpots: V3[] = [];

function build() {
  const P = makeProps(COLORS, ['steel']), { A } = P;
  const sc = (q: P2[]): P2[] => q.map(([x, z]) => [x * M, z * M]), y0 = P.gy(TEMPLE.x, TEMPLE.z);
  drapePad(A('lot'), sc(TEMPLE_LOT), 0.03, y0);
  drapePad(A('yard'), sc(TEMPLE_YARD), 0.045, y0);
  lampSpots.length = 0;

  // ---- 廟：a 沿屋脊（往東北）、b 往前（正面，東南） ----
  const deg = (Math.atan2(TEMPLE.f[1], TEMPLE.f[0]) * 180) / Math.PI - 90, K = P.at([TEMPLE.x, TEMPLE.z], deg);
  const y = (v: number) => K.baseY + v, HA = 4.4, F0 = 0.1; // 半寬、台基高
  K.bx('stone', [-5, 5, -2.9, 3.6], -0.3, F0);
  for (let i = 0; i < 2; i++) K.bx('stoneD', [-2.2, 2.2, 3.6 + i * 0.4, 4 + i * 0.4], -0.3, F0 - 0.035 * (i + 1));
  const body: Box = [-HA, HA, -2.5, 0.9], H = 0.46;
  K.bx('stone', body, F0, H);
  for (const s of ['N', 'E', 'W'] as const) { const L = K.lenOf(body, s); K.fc('stoneD', body, s, 0.2, L - 0.2, 0.03, F0 + 0.02, F0 + 0.1); for (let i = 1; i < L / 1.1; i++) K.fc('stoneD', body, s, i * 1.1 - 0.02, i * 1.1 + 0.02, 0.035, F0 + 0.1, H - 0.05); }
  // 正面三開間：中間大門（門神紅門）、左右圓窗
  K.fc('dark', body, 'S', HA - 1.3, HA + 1.3, 0.05, F0, H - 0.07); K.fc('red', body, 'S', HA - 1.25, HA - 0.72, 0.1, F0, H - 0.09); K.fc('red', body, 'S', HA + 0.72, HA + 1.25, 0.1, F0, H - 0.09);
  for (const s of [-1, 1]) {
    const c = K.at(s * 2.9, 0.98, y(F0 + 0.2)), d = K.dirOf('S');
    tube(A('green'), c, [c[0] + d[0] * 0.012, c[1], c[2] + d[1] * 0.012], 0.08, 0.08, 16); tube(A('dark'), c, [c[0] + d[0] * 0.018, c[1], c[2] + d[1] * 0.018], 0.062, 0.062, 16);
    for (let i = -2; i <= 2; i++) K.rod('gold', [s * 2.9 + i * 0.22, 1.18, F0 + 0.145], [s * 2.9 + i * 0.22, 1.18, F0 + 0.255], 0.004, 4);
  }
  // 前廊：四根紅色八角柱（金字對聯）、青綠彩繪的樑、匾額、圓燈籠
  for (const a of [-4, -1.5, 1.5, 4]) {
    K.rod('stoneD', [a, 2.7, F0 - 0.02], [a, 2.7, F0 + 0.05], 0.034, 8); K.rod('red', [a, 2.7, F0 + 0.05], [a, 2.7, H + 0.02], 0.024, 8);
    K.bx('gold', [a - 0.09, a + 0.09, 2.94, 2.97], F0 + 0.1, H - 0.07);
  }
  K.bx('green', [-4.4, 4.4, 2.5, 2.95], H - 0.03, H + 0.05); K.bx('blue', [-4.3, 4.3, 2.95, 3], H - 0.015, H + 0.012); K.bx('gold', [-4.3, 4.3, 2.95, 2.99], H + 0.022, H + 0.034);
  for (const a of [-4, -1.5, 1.5, 4]) K.bx('gold', [a - 0.5, a + 0.5, 2.55, 2.9], H - 0.06, H - 0.03);
  K.bx('blue', [-1.1, 1.1, 2.98, 3.12], H + 0.005, H + 0.12); K.bx('gold', [-0.85, 0.85, 3.12, 3.15], H + 0.035, H + 0.09);
  for (const a of [-2.75, 2.75, -0.95, 0.95]) lampSpots.push(K.at(a, 3.15, y(H - 0.09)));
  // 兩層屋頂：下層前後拜亭、上層高一截；燕尾翹脊
  const roof = (a0: number, a1: number, b0: number, b1: number, ye: number, yr: number, big: boolean) => {
    const m = (b0 + b1) / 2, S = K.dirOf('S'), E = K.dirOf('E');
    for (const [b, s] of [[b1, 1], [b0, -1]] as const) {
      const N = 4, prof = (t: number) => ye + (yr - ye) * (0.62 * t + 0.38 * t * t); // 往上越來越陡
      for (let i = 0; i < N; i++) {
        const t0 = i / N, t1 = (i + 1) / N, c0 = b + (m - b) * t0, c1 = b + (m - b) * t1;
        plate(A('tile'), [K.at(a0, c0, y(prof(t0))), K.at(a1, c0, y(prof(t0))), K.at(a1, c1, y(prof(t1))), K.at(a0, c1, y(prof(t1)))], 0.03);
        for (let a = a0 + 0.35; a < a1; a += 0.7) tube(A('tileD'), K.at(a, c0, y(prof(t0) + 0.022)), K.at(a, c1, y(prof(t1) + 0.022)), 0.008, 0.008, 5);
      }
      K.bx('green', [a0, a1, s > 0 ? b - 0.06 : b, s > 0 ? b : b + 0.06], ye - 0.035, ye);
    }
    for (const [a, s] of [[a0 + 0.35, -1], [a1 - 0.35, 1]] as const) { // 山牆
      const q: V3[] = [K.at(a, b0 + 0.3, y(ye)), K.at(a, b1 - 0.3, y(ye)), K.at(a, m, y(yr - 0.02)), K.at(a, m, y(yr - 0.02))];
      quad(A('red'), q, [E[0] * s, 0, E[1] * s]);
    }
    K.bx('ridge', [a0 + 0.3, a1 - 0.3, m - 0.16, m + 0.16], yr - 0.01, yr + 0.055); K.bx('green', [a0 + 0.5, a1 - 0.5, m - 0.19, m + 0.19], yr + 0.01, yr + 0.035);
    for (const [a, s] of [[a0, -1], [a1, 1]] as const) {
      tube(A('tile'), K.at(a - s * 0.4, m, y(yr + 0.04)), K.at(a + s * 0.35, m, y(yr + 0.1)), 0.02, 0.014, 6); tube(A('tile'), K.at(a + s * 0.35, m, y(yr + 0.1)), K.at(a + s * 0.75, m, y(yr + 0.2)), 0.014, 0.004, 6);
      for (const b of [b0, b1]) { const t = b === b1 ? 1 : -1; tube(A('tile'), K.at(a, b, y(ye + 0.02)), K.at(a + s * 0.35, b + t * 0.3, y(ye + 0.09)), 0.014, 0.004, 5); }
      if (big) { // 屋脊上的龍：一節一節彎起來
        const pts = [[1.0, 0.06], [1.35, 0.13], [1.75, 0.1], [2.1, 0.16], [2.4, 0.13]].map(([u, h]) => K.at(a - s * u, m, y(yr + h)));
        for (let i = 1; i < pts.length; i++) tube(A(i % 2 ? 'green' : 'gold'), pts[i - 1], pts[i], 0.018, 0.016, 6);
      }
    }
    void S;
  };
  roof(-5.1, 5.1, 0.6, 3.6, H + 0.05, H + 0.24, false);
  K.bx('stone', [-HA, HA, -2.4, 1.1], H, H + 0.2);
  roof(-5.3, 5.3, -2.9, 1.7, H + 0.2, H + 0.52, true);
  // 葫蘆、屋面中間一塊淺綠色採光板
  { const c = K.at(0, -0.6, y(H + 0.55)); tube(A('red'), c, [c[0], c[1] + 0.05, c[2]], 0.02, 0.03, 8); tube(A('gold'), [c[0], c[1] + 0.05, c[2]], [c[0], c[1] + 0.1, c[2]], 0.032, 0.02, 10); tube(A('gold'), [c[0], c[1] + 0.1, c[2]], [c[0], c[1] + 0.17, c[2]], 0.02, 0.003, 8); }
  plate(A('sky'), [K.at(-1.2, -2.3, y(H + 0.27)), K.at(1.2, -2.3, y(H + 0.27)), K.at(1.2, -1.1, y(H + 0.43)), K.at(-1.2, -1.1, y(H + 0.43))], 0.01);
  // 供桌（繡花紅桌裙）、三足銅香爐在前左方的圓座上
  K.bx('cloth', [-1.25, 1.25, 1.5, 2.2], F0, F0 + 0.13); K.bx('gold', [-1.25, 1.25, 2.2, 2.23], F0 + 0.095, F0 + 0.115); for (const a of [-0.7, 0, 0.7]) K.bx('gold', [a - 0.14, a + 0.14, 2.2, 2.23], F0 + 0.03, F0 + 0.07);
  { const a = -3.3, b = 5.6, h = K.gr(a, b) + 0.045, c = (v: number) => K.at(a, b, y(h + v)); tube(A('stone'), c(-0.1), c(0.05), 0.075, 0.075, 16); for (let i = 0; i < 3; i++) { const t = (i / 3) * 6.283; K.rod('bronze', [a + Math.cos(t) * 0.42, b + Math.sin(t) * 0.42, h + 0.04], [a + Math.cos(t) * 0.36, b + Math.sin(t) * 0.36, h + 0.13], 0.01, 6); } tube(A('bronze'), c(0.11), c(0.16), 0.035, 0.055, 14); tube(A('bronze'), c(0.16), c(0.2), 0.055, 0.05, 14); for (const s of [-1, 1]) K.rod('bronze', [a + s * 0.5, b, h + 0.17], [a + s * 0.52, b, h + 0.25], 0.008, 5); }

  // ---- 金爐亭：圓錐紅瓦小亭 ----
  { const J = P.at([-612.2, -82.6], 0); for (let i = 0; i < 6; i++) { const t = (i / 6) * 6.283; J.rod('red', [Math.cos(t) * 0.95, Math.sin(t) * 0.95, -0.1], [Math.cos(t) * 0.95, Math.sin(t) * 0.95, 0.27], 0.01, 6); } J.rod('bronze', [0, 0, -0.1], [0, 0, 0.2], 0.055, 10); const c = (v: number) => J.at(0, 0, J.baseY + v); tube(A('tileD'), c(0.27), c(0.29), 0.14, 0.14, 6); tube(A('tile'), c(0.29), c(0.42), 0.14, 0.02, 6); tube(A('gold'), c(0.42), c(0.47), 0.015, 0.004, 6); }

  /** 鐵皮小屋：斜屋頂（往 +b 低） */
  const shed = (O: P2, dg: number, w: number, d: number, h: number, col: keyof typeof COLORS, open: boolean) => {
    const S = P.at(O, dg), b: Box = [0, w, 0, d];
    if (open) for (const a of [0.3, w / 2, w - 0.3]) for (const q of [0.3, d - 0.3]) S.rod('metal', [a, q, -0.2], [a, q, h], 0.012, 6);
    else { S.bx('white', b, -0.3, h); for (let i = 0; i < Math.floor(w / 2.4); i++) S.fc('dark', b, 'S', 0.7 + i * 2.4, 1.9 + i * 2.4, 0.05, 0.1, h - 0.06); }
    plate(A(col), [S.at(-0.4, -0.4, S.baseY + h + 0.05), S.at(w + 0.4, -0.4, S.baseY + h + 0.05), S.at(w + 0.4, d + 0.5, S.baseY + h), S.at(-0.4, d + 0.5, S.baseY + h)], 0.02);
    for (let a = 0.2; a < w; a += 0.8) tube(A('metal'), S.at(a, -0.4, S.baseY + h + 0.062), S.at(a, d + 0.5, S.baseY + h + 0.012), 0.004, 0.004, 3);
    return S;
  };
  shed([-602, -86], 18, 8, 1.7, 0.27, 'sheet', true); // 東北邊一條長棚：椅子、桌子
  { const T = P.at([-602, -86], 18); for (const a of [1.6, 4, 6.4]) { T.bx('dark', [a - 0.6, a + 0.6, 0.5, 1.2], 0.07, 0.085); T.bx('metal', [a - 0.05, a + 0.05, 0.8, 0.9], -0.1, 0.07); } }
  shed([-608.3, -69.3], -13, 8.2, 3.2, 0.29, 'sheet', false); // 南邊紅屋頂的房子
  shed([-593, -73.2], 0, 5, 9, 0.29, 'orange', false); // 東南邊橘色屋頂
  shed([-618.4, -81.4], 8, 2.2, 4.8, 0.24, 'metal', false); // 西邊小屋
  // 黑色水塔（兩個，鐵架上）：南邊靠牆；旁邊不鏽鋼洗手台
  for (const [x, z] of [[-610.7, -68.8], [-610.3, -67.2]]) { const W = P.at([x, z], -13), c = (v: number) => W.at(0, 0, W.baseY + v); for (const s of [-0.45, 0.45]) for (const t of [-0.45, 0.45]) W.rod('metal', [s, t, -0.1], [s, t, 0.09], 0.007, 4); W.bx('metal', [-0.6, 0.6, -0.6, 0.6], 0.09, 0.1); tube(A('tank'), c(0.1), c(0.24), 0.058, 0.058, 14); tube(A('tank'), c(0.24), c(0.275), 0.058, 0.02, 14); }
  { const W = P.at([-613.4, -68.6], 20); W.bx('steel', [-1.1, 1.1, -0.3, 0.3], 0.06, 0.09); W.bx('metal', [-1, 1, -0.2, 0.2], -0.1, 0.06); for (const a of [-0.7, 0, 0.7]) W.rod('steel', [a, -0.28, 0.09], [a, -0.2, 0.13], 0.005, 5); }
  // 院子西、南兩邊的矮牆（米色、橘色壓頂）
  const wall: P2[] = [[-620.2, -80.5], [-619.9, -72.5], [-615, -67.2], [-611, -65.8], [-608.6, -65.9]];
  for (let i = 1; i < wall.length; i++) {
    const [p, q] = [wall[i - 1], wall[i]], L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.ceil(L / 2), dg = (Math.atan2(q[1] - p[1], q[0] - p[0]) * 180) / Math.PI;
    for (let k = 0; k < n; k++) { const t = k / n, W = P.at([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t], dg); W.bx('wall', [0, L / n + 0.05, -0.12, 0.12], -0.3, 0.1); W.bx('cap', [0, L / n + 0.05, -0.18, 0.18], 0.1, 0.12); }
  }
  // 廟後一排南洋杉
  for (const [x, z, h] of [[-614.5, -87.5, 1.35], [-611, -89.8, 1.55], [-607, -91.5, 1.3], [-617.5, -85, 1.2]]) {
    const T = P.at([x, z], 0), c = (v: number) => T.at(0, 0, T.baseY + v);
    tube(A('trunk'), c(-0.1), c(h * 0.9), 0.022, 0.008, 6);
    for (let i = 0; i < 7; i++) { const t = i / 7, v = h * (0.18 + 0.8 * t); tube(A('pine'), c(v), c(v + h * 0.075), 0.2 * (1 - t * 0.85), 0.05 * (1 - t), 7); }
  }
  return P.parts();
}

export function Temple() {
  const lamps = useMemo(() => { build(); return lampSpots.slice(); }, []);
  const geo = useMemo(() => new THREE.SphereGeometry(0.036, 12, 10).scale(1, 1.15, 1), []);
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#D8382C', emissive: '#FF5A2E', emissiveIntensity: 0.2, ...CLAY }), []);
  useFrame(() => { mat.emissiveIntensity = 0.2 + 1.1 * skyNow.night; });
  return (
    <group>
      <PropMeshes build={build} />
      {lamps.map((p, i) => <mesh key={i} geometry={geo} material={mat} position={p} />)}
    </group>
  );
}
