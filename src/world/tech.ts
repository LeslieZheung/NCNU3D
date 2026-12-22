// 科技學院一～四館（2026-12-22 使用者：照人文學院的方式，按現實空拍重劃）。
// 依據：Google 地圖衛星圖（2026）、街景（2026/10 中央廣場，四個方向）。
//  - 四層紅磚樓，一翼一翼圍成 ㄇ 字（一館是 L 字、旁邊多一條平行的矮翼）；窗是白框對開窗，窗上兩個小方孔
//  - 每一翼屋頂上都架一座沿長邊起脊的鐵皮棚（米色邊框、深色細鋼柱），兩面斜屋頂整片太陽能板；翼的盡頭留一小塊米色平頂
//  - 橫的那一翼朝西南那面是一整排白色陽台；中庭鋪紅磚、中間一道紅磚矮牆花台
//  - 朝中央廣場的轉角各一座高一層半的紅磚樓梯塔：階梯狀的窄窗、頂上一片灰瓦單斜屋頂
import { block, capPoly, FLOOR_H } from './buildingGeometry';
import { frame, makeKit, turned, type Box, type KitCtx, type Side } from './campusKit';

interface Arm { bx: Box; /** 屋脊方向 */ along: 'a' | 'b'; /** 太陽能棚的範圍（預設整塊） */ roof?: Box; floors?: number }
interface Tower { bx: Box; slope: Side; faces: Side[]; up?: number }
interface Hall { O: [number, number]; deg: number; arms: Arm[]; /** 白色陽台那一翼 */ bar: Box; towers: Tower[]; court?: Box; doors: Array<[Box, Side, number]> }

const HALLS: Record<string, Hall> = {
  科技一館: {
    O: [-220.1, -499], deg: 44.1,
    arms: [
      { bx: [-17.6, -5.7, -41.1, 9], along: 'b', roof: [-17.9, -5.4, -36.5, 4.5] },
      { bx: [-3.6, 6.5, -36.9, -6.5], along: 'b', roof: [-3.4, 6.7, -33.5, -8.4], floors: 3 },
      { bx: [-17.6, 33.8, 8.2, 25.4], along: 'a', roof: [-11.4, 33.4, 8.6, 25.8] },
    ],
    bar: [-17.6, 33.8, 8.2, 25.4],
    towers: [{ bx: [-19, -12, 8.4, 15], slope: 'W', faces: ['W', 'N', 'S'] }, { bx: [28, 34.6, 7.4, 13], slope: 'E', faces: ['E', 'N'], up: 0.7 }],
    doors: [[[-17.6, -5.7, -41.1, 9], 'W', 38]],
  },
  科技二館: {
    O: [-295.4, -412.4], deg: 44.7,
    arms: [
      { bx: [-26.8, -16.3, -31.5, 0], along: 'b', roof: [-27, -16, -20.6, 1.5] },
      { bx: [-26.8, -10.3, -1, 29], along: 'b', roof: [-27, -10, 1, 25.4] },
      { bx: [12.4, 25.8, -31.2, 31.6], along: 'b', roof: [12.2, 26.2, -20.6, 25.2] },
      { bx: [-26.6, 25.4, -31.5, -20], along: 'a', roof: [-20, 25.8, -31.8, -19.8] },
    ],
    bar: [-26.6, 25.4, -31.5, -20],
    towers: [{ bx: [-27.4, -20.6, -32.2, -25.6], slope: 'N', faces: ['N', 'W', 'S'] }, { bx: [-27.4, -21, 24.8, 30], slope: 'W', faces: ['W', 'S'], up: 0.7 }, { bx: [19.6, 26.4, 26, 32], slope: 'E', faces: ['E', 'S'], up: 0.7 }],
    court: [-9.6, 11.6, -19, 27],
    doors: [[[-26.8, -10.3, -31.5, 29], 'W', 22], [[12.4, 25.8, -31.2, 31.6], 'E', 30]],
  },
  科技三館: {
    O: [-274.7, -564.8], deg: 44.6,
    arms: [
      { bx: [-25.8, -7.2, -30.6, -1.6], along: 'b', roof: [-26, -7, -26, -1.4] },
      { bx: [-25.8, -10.2, -1.6, 20], along: 'b', roof: [-26, -10, -1.4, 18.4] },
      { bx: [11, 25.1, -31.9, -1.4], along: 'b', roof: [10.8, 25.4, -27.4, -1.2] },
      { bx: [14.5, 25.2, -1.4, 20], along: 'b', roof: [14.3, 25.5, -1.2, 18.6] },
      { bx: [-25.8, 25.2, 18.7, 31.3], along: 'a', roof: [-19.4, 19, 18.8, 31.7] },
    ],
    bar: [-25.8, 25.2, 18.7, 31.3],
    towers: [{ bx: [19.2, 25.9, 25.4, 32], slope: 'S', faces: ['E', 'S', 'W'] }, { bx: [-26.4, -19.6, 26, 32], slope: 'W', faces: ['W', 'S'], up: 0.7 }, { bx: [-14, -6.6, -31.2, -26.2], slope: 'N', faces: ['N', 'E'], up: 0.7 }],
    court: [-6.4, 10.4, -28, 18],
    doors: [[[11, 25.2, -31.9, 31.2], 'E', 40], [[-25.8, -7.2, -30.6, -1.6], 'W', 14]],
  },
  科技四館: {
    O: [-358.5, -477.5], deg: 45.8,
    arms: [
      { bx: [13.8, 25.7, -30.4, 0], along: 'b', roof: [13.6, 26, -17.8, 0.4] },
      { bx: [9.1, 25.7, -0.4, 30.7], along: 'b', roof: [8.9, 26, 0.2, 26.4] },
      { bx: [-26.1, -12.2, -30.3, 13.2], along: 'b', roof: [-26.4, -12, -17.8, 13.4] },
      { bx: [-26.1, -6.3, 13.2, 29.9], along: 'b', roof: [-26.4, -6.1, 13.4, 25.6] },
      { bx: [-26.1, 25.7, -30.4, -17.6], along: 'a', roof: [-26.4, 19.4, -30.8, -17.4] },
    ],
    bar: [-26.1, 25.7, -30.4, -17.6],
    towers: [{ bx: [19.6, 26.4, -31, -24.2], slope: 'E', faces: ['E', 'N', 'S'] }, { bx: [-26.8, -20, 25.2, 30.6], slope: 'W', faces: ['W', 'S'], up: 0.7 }, { bx: [19, 26.4, 26, 31.4], slope: 'S', faces: ['E', 'S'], up: 0.7 }],
    court: [-11.4, 8.4, -16.6, 28],
    doors: [[[9.1, 25.7, -30.4, 30.7], 'E', 24], [[-26.1, -6.3, -30.3, 29.9], 'W', 30]],
  },
};

export function buildTech(name: string, ctx: KitCtx): number {
  const { A, baseY, footY } = ctx, H = HALLS[name];
  const f = frame(H.O, H.deg), K = makeKit(ctx, f), T = makeKit(ctx, turned(f));
  const { yF } = K, FL = 4;
  const yR = yF(FL), yC = yR + 0.5 * FLOOR_H; // 屋頂、鐵皮棚的簷高
  const inside = (a: number, b: number, me: Box) => H.arms.some(({ bx }) => bx !== me && a > bx[0] + 0.05 && a < bx[1] - 0.05 && b > bx[2] + 0.05 && b < bx[3] - 0.05);

  for (const { bx, along, roof, floors = FL } of H.arms) {
    const y1 = yF(floors);
    block(A('trim'), K.box(bx, 0.03), footY, baseY + 0.1, 0);
    block(A('wall:coral'), K.box(bx), footY, y1 + 0.1, 0);
    capPoly(A('roof:flat'), K.box(bx, -0.03), y1 + 0.105);
    // 每一面牆：沒有被別的翼擋住的那幾段才開窗，每 4.6 公尺一扇
    for (const side of ['N', 'S', 'E', 'W'] as const) {
      if (side === 'S' && bx[0] === H.bar[0] && bx[1] === H.bar[1] && bx[2] === H.bar[2]) continue; // 這面是陽台
      const L = K.lenOf(bx, side), n = Math.round(L / 4.6);
      if (n < 1) continue;
      const ok: boolean[] = [];
      for (let i = 0; i < n; i++) { const s = (L * (i + 0.5)) / n; ok.push([-1.6, 0, 1.6].every((d) => { const [a, b] = K.onWall(bx, side, s + d, 0.6); return !inside(a, b, bx); })); }
      for (let i = 0; i < n; i++) {
        if (!ok[i]) continue;
        const s0 = (L * i) / n, s1 = (L * (i + 1)) / n;
        K.panes(bx, side, 0, floors, 1, { s0, s1, w: 3, vent: true });
      }
      // 二、四樓樓板各一條細細的白色滴水線
      for (const l of [1, floors]) for (let i = 0; i < n; i++) if (ok[i]) K.wallBlock('trim', bx, side, (L * i) / n, (L * (i + 1)) / n, 0, 0.16, yF(l) - 0.02, yF(l) + 0.02, 0);
    }
    const r = roof ?? bx, y = floors === FL ? yC : y1 + 0.42 * FLOOR_H;
    const opt = { mat: 'trim' as const, rise: 0.2, post: y1, edge: 0.8 };
    if (along === 'a') K.solarCanopy(r, y, opt); else T.solarCanopy([r[2], r[3], -r[1], -r[0]], y, opt);
  }

  // 橫的那一翼西南面：白色陽台（被直的那幾翼擋住的地方不做）
  {
    const bx = H.bar, L = bx[1] - bx[0], n = Math.round(L / 4.4);
    let run: number | null = null;
    for (let i = 0; i <= n; i++) {
      const a = bx[0] + (L * (i + 0.5)) / n, free = i < n && !H.arms.some(({ bx: q }) => a > q[0] && a < q[1] && bx[3] + 0.8 > q[2] && bx[3] + 0.8 < q[3]);
      if (free && run === null) run = i;
      if (!free && run !== null) {
        const seg: Box = [bx[0] + (L * run) / n, bx[0] + (L * i) / n, bx[2], bx[3]];
        const m = i - run;
        for (let fl = 1; fl <= FL; fl++) {
          K.wallBlock('wall:white', seg, 'S', 0, K.lenOf(seg, 'S'), 0, 1.6, yF(fl) - 0.05, yF(fl) + 0.02, 0);
          if (fl < FL) K.wallBlock('wall:white', seg, 'S', 0, K.lenOf(seg, 'S'), 1.35, 1.6, yF(fl) + 0.02, yF(fl) + 0.22, 0);
        }
        for (let k = 0; k <= m; k++) { const s = Math.min(K.lenOf(seg, 'S') - 0.3, Math.max(0.3, (K.lenOf(seg, 'S') * k) / m)); K.wallBlock('wall:coral', seg, 'S', s - 0.3, s + 0.3, 0, 1.75, footY, yF(FL), 0); }
        K.panes(seg, 'S', 0, FL, m, { w: 3 });
        run = null;
      }
    }
  }

  // 樓梯塔：紅磚、階梯狀窄窗，頂上一片灰瓦單斜屋頂
  for (const { bx, slope, faces, up = 1.25 } of H.towers) {
    const y1 = yF(FL) + up * FLOOR_H;
    block(A('trim'), K.box(bx, 0.03), footY, baseY + 0.1, 0);
    block(A('wall:coral'), K.box(bx), footY, y1, 0);
    capPoly(A('roof:deck'), K.box(bx, -0.02), y1 + 0.004);
    K.slope(bx, slope, y1, 0.3, 0.35, 'roof:tile', 'wall:coral');
    for (const s of faces) {
      const L = K.lenOf(bx, s);
      for (let k = 0; k < 3; k++) K.face('shadow', bx, s, L * 0.62 + k * 0.62, L * 0.62 + k * 0.62 + 0.4, 0.05, yF(2.4) + k * 0.34, yF(FL) + (up - 0.75) * FLOOR_H + k * 0.1);
      K.face('trim', bx, s, L * 0.14, L * 0.14 + 1.5, 0.05, y1 - 0.62 * FLOOR_H, y1 - 0.26 * FLOOR_H);
      K.face('glass', bx, s, L * 0.14 + 0.16, L * 0.14 + 1.34, 0.08, y1 - 0.58 * FLOOR_H, y1 - 0.3 * FLOOR_H);
      for (let fl = 0; fl < FL; fl++) K.face('glass', bx, s, L * 0.16, L * 0.16 + 0.9, 0.07, yF(fl) + 0.36 * FLOOR_H, yF(fl) + 0.72 * FLOOR_H);
    }
  }

  // 中庭：紅磚地、中間一道紅磚矮牆花台、幾階階梯
  if (H.court) {
    const [a0, a1, b0, b1] = H.court, m = (a0 + a1) / 2, y = baseY + 0.05;
    block(A('brick:paving'), K.box(H.court), footY, y, 0);
    const p: Box = [m - 2.6, m + 2.6, b0 + 9, b1 - 11];
    block(A('wall:coral'), K.box(p), y, y + 0.24, 0);
    block(A('hedge'), K.box(p, -0.05), y + 0.2, y + 0.31, 0);
    for (let k = 0; k < 4; k++) block(A('wall:granite'), K.box([a0 + 3, a1 - 3, b1 - 3.6 + k * 0.9, b1]), y, y + 0.04 + 0.035 * k, 0);
  }
  for (const [bx, side, s] of H.doors) { const q = K.onWall(bx, side, s, 0.12), p = K.xz(q[0], q[1]); ctx.door(p[0], baseY + 0.05, p[1], K.rotOf(side)); }
  return Math.max(K.top(), T.top());
}
