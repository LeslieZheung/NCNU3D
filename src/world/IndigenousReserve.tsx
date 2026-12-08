// 暨大原住民保留地（位置與資料來源見 spotsHidden.ts 的 RESERVE）。
// 照片（中央社 2022/12/06、自由時報 2019/05/07）：被大樹圍著的一片草地，
//  - 排灣族石板屋：深灰石板疊的側牆、正面大片灰石板、屋簷下一整條雕刻木楣樑（人頭、百步蛇紋）、橘色木門與兩扇木窗、
//    低斜的石板屋頂（屋緣壓一排白色石頭）、門上一小片白色雨遮，前面一張木桌椅
//  - 屋前左邊一塊立石（米黃色砂岩）站在石板疊的方座上，座上放幾顆河石；周圍石板鋪面、縫裡長草
//  - 屋前草地上一組太陽能板（2×4 片，原專班學生爭取企業贊助）
//  - 「原住民保留地」黃色木牌（兩根木柱）
//  - 後面：泰雅竹屋（竹牆、灰色茅草屋頂）、賽德克族高腳穀倉（四根柱子、防鼠板、茅草屋頂）、藍白條紋的遮雨布棚
// Q 版：尺寸跟校門、福安宮一樣放大 1.6 倍（K）。
import { useMemo } from 'react';
import * as THREE from 'three';
import { CLAY, M } from '../lib/config';
import type { P2 } from '../lib/geo';
import { drapePad } from './AreaPads';
import { Acc, block, quad, rectAt, tube, type V3 } from './buildingGeometry';
import { getGrid, groundY } from './grid';
import { RESERVE, RESERVE_POLY } from './spotsHidden';

const K = M * 1.6;
type Ball = { p: V3; s: [number, number, number]; c: string };

function signTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#E8B23A';
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = '#8A5A22'; ctx.lineWidth = 14; ctx.strokeRect(7, 7, 498, 242);
  // 木牌上的字是彩色的（照片：每個字不同顏色）
  const rows = ['原住民', '保留地'];
  const cols = ['#C8372D', '#2E62B0', '#2F8A4A', '#7A3FA0', '#D2551E', '#1F7A8C'];
  ctx.font = '700 92px "DFKai-SB", "BiauKai", "標楷體", "Noto Serif TC", serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  rows.forEach((row, r) => [...row].forEach((ch, i) => {
    ctx.fillStyle = cols[(r * 3 + i) % cols.length];
    ctx.fillText(ch, 136 + i * 120, 74 + r * 112);
  }));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** 石板屋楣樑的雕刻：深褐底、淺色的人頭與百步蛇菱形紋 */
function lintelTexture() {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#7A4527'; ctx.fillRect(0, 0, 1024, 128);
  ctx.strokeStyle = '#C98A55'; ctx.fillStyle = '#B9784A'; ctx.lineWidth = 6;
  for (let i = 0; i < 9; i++) {
    const x = 60 + i * 113;
    if (i % 3 === 1) {
      // 人頭
      ctx.beginPath(); ctx.ellipse(x, 64, 30, 40, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#5A3018';
      ctx.beginPath(); ctx.arc(x - 11, 56, 5, 0, Math.PI * 2); ctx.arc(x + 11, 56, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(x - 10, 80, 20, 5);
      ctx.fillStyle = '#B9784A';
    } else {
      // 百步蛇的菱形紋＋圓紋
      ctx.beginPath(); ctx.moveTo(x - 40, 64); ctx.lineTo(x, 24); ctx.lineTo(x + 40, 64); ctx.lineTo(x, 104); ctx.closePath(); ctx.stroke();
      ctx.beginPath(); ctx.arc(x, 64, 14, 0, Math.PI * 2); ctx.stroke();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function build() {
  const g = getGrid();
  const keys = ['lawn', 'slateDark', 'slate', 'slateRoof', 'orange', 'wood', 'woodDark', 'white', 'stone', 'flag', 'solar', 'frame', 'bamboo', 'thatch', 'tarpBlue', 'tarpWhite', 'post'] as const;
  const A = Object.fromEntries(keys.map((k) => [k, new Acc()])) as Record<(typeof keys)[number], Acc>;
  for (const a of Object.values(A)) a.b = -1;
  const balls: Ball[] = [];
  const planes: Array<{ pos: V3; yaw: number; w: number; h: number; kind: 'sign' | 'lintel' }> = [];

  const C: P2 = [RESERVE.x, RESERVE.z];
  const y0 = groundY(g, C[0], C[1]) ?? 0; // 整平過，整塊同一個高度
  // 局部座標（Q 版公尺）：a＝往東、b＝往南
  const xz = (a: number, b: number): [number, number] => [C[0] * M + a * K, C[1] * M + b * K];
  const P = (a: number, b: number, y: number): V3 => { const p = xz(a, b); return [p[0], y0 + y * K, p[1]]; };
  const U: P2 = [1, 0], N: P2 = [0, 1];
  const box = (acc: Acc, a: number, b: number, ha: number, hb: number, ya: number, yb: number, r = 0.006) =>
    block(acc, rectAt(...xz(a, b), U, N, ha * K, hb * K), ya <= 0 ? y0 - 0.3 : y0 + ya * K, y0 + yb * K, r);
  /** 兩坡屋頂，屋脊沿 a（東西）或 b（南北） */
  const gable = (acc: Acc, a: number, b: number, ha: number, hb: number, ye: number, yr: number, along: 'a' | 'b') => {
    const up: V3 = [0, 1, 0];
    if (along === 'a') {
      quad(acc, [P(a - ha, b - hb, ye), P(a + ha, b - hb, ye), P(a + ha, b, yr), P(a - ha, b, yr)], up);
      quad(acc, [P(a + ha, b + hb, ye), P(a - ha, b + hb, ye), P(a - ha, b, yr), P(a + ha, b, yr)], up);
    } else {
      quad(acc, [P(a - ha, b + hb, ye), P(a - ha, b - hb, ye), P(a, b - hb, yr), P(a, b + hb, yr)], up);
      quad(acc, [P(a + ha, b - hb, ye), P(a + ha, b + hb, ye), P(a, b + hb, yr), P(a, b - hb, yr)], up);
    }
  };

  // 草地（整平過的那一塊）
  drapePad(A.lawn, RESERVE_POLY.map(([x, z]) => [x * M, z * M] as P2), 0.03, y0);

  // ---------- 排灣族石板屋（正面朝東） ----------
  {
    const a = -5, b = -3, ha = 2.4, hb = 4.0, H = 2.3; // 深 4.8、寬 8 公尺
    box(A.slateDark, a, b, ha + 0.25, hb + 0.25, 0, 0.25, 0.01); // 石板台基
    box(A.slateDark, a, b, ha, hb, 0.25, H, 0.004); // 側牆、後牆：深色疊石板
    // 正面：大片灰色石板（比側牆淺），兩端一截深色疊石
    const fa = a + ha + 0.02;
    box(A.slate, fa, b + 0.4, 0.04, hb - 1.0, 0.25, H - 0.35, 0.002);
    const E: V3 = [1, 0, 0];
    // 橘色木門（左＝北邊）與兩扇木窗
    quad(A.orange, [P(fa + 0.05, b - hb + 1.2, 0.3), P(fa + 0.05, b - hb + 2.2, 0.3), P(fa + 0.05, b - hb + 2.2, 2.0), P(fa + 0.05, b - hb + 1.2, 2.0)], E);
    for (const wb of [b - 0.2, b + 2.0]) quad(A.orange, [P(fa + 0.05, wb - 0.55, 1.15), P(fa + 0.05, wb + 0.55, 1.15), P(fa + 0.05, wb + 0.55, 1.9), P(fa + 0.05, wb - 0.55, 1.9)], E);
    // 門上的白色小雨遮
    quad(A.white, [P(fa + 0.05, b - hb + 1.0, 2.2), P(fa + 0.05, b - hb + 2.4, 2.2), P(fa + 0.7, b - hb + 2.4, 2.05), P(fa + 0.7, b - hb + 1.0, 2.05)], [0.2, 1, 0]);
    // 雕刻木楣樑（整面寬），貼圖畫在 planes
    box(A.wood, fa + 0.08, b, 0.12, hb + 0.15, H - 0.38, H, 0.004);
    const lp = P(fa + 0.21, b, H - 0.19);
    planes.push({ pos: lp, yaw: Math.PI / 2, w: (2 * hb + 0.3) * K, h: 0.38 * K, kind: 'lintel' });
    // 低斜的石板屋頂（前高後低一點點，出簷），屋緣一排白色石頭
    const yr = H + 0.75;
    gable(A.slateRoof, a, b, ha + 0.6, hb + 0.45, H - 0.05, yr, 'b');
    for (let s = -hb; s <= hb + 0.01; s += 1.0) balls.push({ p: P(a, b + s, yr + 0.08), s: [0.1, 0.07, 0.1], c: '#ECE8DF' });
    // 前面的木桌椅
    box(A.woodDark, fa + 1.6, b - 0.6, 0.7, 0.45, 0.65, 0.75, 0.004);
    for (const [da, db] of [[-0.6, -0.35], [0.6, -0.35], [-0.6, 0.35], [0.6, 0.35]]) box(A.woodDark, fa + 1.6 + da, b - 0.6 + db, 0.05, 0.05, 0, 0.65, 0.002);
    box(A.woodDark, fa + 1.6, b + 0.35, 0.7, 0.18, 0.4, 0.46, 0.003);
  }

  // ---------- 立石（石板疊的座＋米黃色砂岩）＋河石 ----------
  {
    const a = 1.5, b = 3.5;
    for (let i = 0; i < 6; i++) box(A.slateDark, a, b, 0.75 - (i % 2) * 0.02, 0.6 - (i % 2) * 0.02, i * 0.16, i * 0.16 + 0.15, 0.004);
    tube(A.stone, P(a - 0.05, b, 0.95), P(a + 0.08, b - 0.05, 3.4), 0.42 * K, 0.12 * K, 5);
    for (const [da, db] of [[-0.5, -0.4], [0.45, -0.35], [-0.4, 0.4], [0.5, 0.42], [0, 0.48]]) balls.push({ p: P(a + da, b + db, 1.02), s: [0.16, 0.1, 0.13], c: '#E7DCC7' });
  }

  // ---------- 石板鋪面（縫裡長草） ----------
  for (let i = -3; i <= 3; i++) for (let j = -3; j <= 4; j++) {
    const a = 0.2 + i * 1.05 + (j % 2) * 0.45, b = 0.6 + j * 0.75;
    if (Math.hypot(a - 1.5, b - 3.5) < 1.1) continue;
    box(A.flag, a, b, 0.42, 0.28, 0.02, 0.06, 0.002);
  }

  // ---------- 太陽能板 2×4（屋前東北邊的草地） ----------
  {
    const a = 6.5, b = -6.5;
    for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) {
      const pa = a + r * 1.15, pb = b + (c - 1.5) * 1.75;
      const lo = 0.35, hi = 0.6;
      quad(A.solar, [P(pa - 0.55, pb - 0.82, hi), P(pa - 0.55, pb + 0.82, hi), P(pa + 0.55, pb + 0.82, lo), P(pa + 0.55, pb - 0.82, lo)], [0.22, 1, 0]);
      tube(A.frame, P(pa + 0.4, pb, 0), P(pa + 0.4, pb, lo), 0.03 * K, 0.03 * K, 4);
      tube(A.frame, P(pa - 0.4, pb, 0), P(pa - 0.4, pb, hi), 0.03 * K, 0.03 * K, 4);
    }
  }

  // ---------- 「原住民保留地」木牌（朝東） ----------
  {
    const a = 8, b = 8.5;
    for (const db of [-0.75, 0.75]) tube(A.post, P(a, b + db, 0), P(a, b + db, 1.7), 0.06 * K, 0.06 * K, 6);
    box(A.wood, a - 0.04, b, 0.04, 0.95, 0.85, 1.75, 0.003);
    planes.push({ pos: P(a + 0.02, b, 1.3), yaw: Math.PI / 2, w: 1.8 * K, h: 0.86 * K, kind: 'sign' });
  }

  // ---------- 泰雅竹屋（西南邊）----------
  {
    const a = -9, b = 8;
    box(A.bamboo, a, b, 2.2, 1.8, 0, 2.0, 0.004);
    for (let s = -2.1; s <= 2.1; s += 0.35) tube(A.woodDark, P(a + s, b + 1.82, 0), P(a + s, b + 1.82, 2.0), 0.025 * K, 0.025 * K, 4);
    box(A.woodDark, a + 0.6, b + 1.83, 0.45, 0.02, 0, 1.7, 0.002); // 門
    gable(A.thatch, a, b, 2.6, 2.2, 1.9, 3.1, 'a');
  }

  // ---------- 賽德克族高腳穀倉 ----------
  {
    const a = -2, b = 10.5;
    for (const [da, db] of [[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]]) {
      tube(A.woodDark, P(a + da, b + db, 0), P(a + da, b + db, 1.6), 0.08 * K, 0.08 * K, 6);
      // 防鼠板（柱頂的圓板）
      tube(A.woodDark, P(a + da, b + db, 1.3), P(a + da, b + db, 1.36), 0.3 * K, 0.3 * K, 12);
    }
    box(A.wood, a, b, 1.2, 1.2, 1.6, 1.75, 0.003);
    box(A.bamboo, a, b, 1.05, 1.05, 1.75, 3.0, 0.003);
    gable(A.thatch, a, b, 1.6, 1.6, 2.85, 4.1, 'a');
    // 梯子
    tube(A.woodDark, P(a + 1.6, b - 0.2, 0), P(a + 1.15, b - 0.2, 1.7), 0.04 * K, 0.04 * K, 4);
    tube(A.woodDark, P(a + 1.6, b + 0.2, 0), P(a + 1.15, b + 0.2, 1.7), 0.04 * K, 0.04 * K, 4);
  }

  // ---------- 藍白條紋遮雨布棚（竹屋與石板屋中間）----------
  {
    const a = -6, b = 4.5, ha = 1.8, hb = 1.4;
    for (const [da, db, h] of [[-ha, -hb, 2.2], [ha, -hb, 2.6], [-ha, hb, 2.2], [ha, hb, 2.6]] as Array<[number, number, number]>) tube(A.post, P(a + da, b + db, 0), P(a + da, b + db, h), 0.04 * K, 0.04 * K, 5);
    const n = 6;
    for (let i = 0; i < n; i++) {
      const b0 = b - hb + (2 * hb * i) / n, b1 = b - hb + (2 * hb * (i + 1)) / n;
      quad(i % 2 ? A.tarpWhite : A.tarpBlue, [P(a - ha, b0, 2.2), P(a + ha, b0, 2.6), P(a + ha, b1, 2.6), P(a - ha, b1, 2.2)], [-0.2, 1, 0]);
    }
  }

  const colors: Record<(typeof keys)[number], string> = {
    lawn: '#78B856', slateDark: '#4B4F55', slate: '#80868C', slateRoof: '#3F4348', orange: '#D9792E', wood: '#A8673A', woodDark: '#6E4A2E',
    white: '#F2F0EA', stone: '#CDBF9C', flag: '#9CA0A3', solar: '#2E4470', frame: '#C9CDD2', bamboo: '#C9B27A', thatch: '#8E8A73',
    tarpBlue: '#4A78B5', tarpWhite: '#EEF2F6', post: '#8B6A45',
  };
  return { parts: keys.map((k) => ({ k, geo: A[k].geometry(), color: colors[k] })), balls, planes };
}

export function IndigenousReserve() {
  const built = useMemo(build, []);
  const mats = useMemo(
    () => built.parts.map((p) => new THREE.MeshStandardMaterial({
      color: p.color, ...CLAY,
      ...(p.k === 'solar' ? { roughness: 0.25, metalness: 0.4 } : {}),
      side: ['slateRoof', 'thatch', 'tarpBlue', 'tarpWhite', 'solar', 'orange', 'white'].includes(p.k) ? THREE.DoubleSide : THREE.FrontSide,
    })),
    [built],
  );
  const texSign = useMemo(signTexture, []);
  const texLintel = useMemo(lintelTexture, []);
  const balls = useMemo(() => {
    const geo = new THREE.SphereGeometry(1, 10, 8);
    const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ ...CLAY }), built.balls.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
    built.balls.forEach((b, i) => {
      m.compose(new THREE.Vector3(...b.p), q, new THREE.Vector3(...b.s).multiplyScalar(K));
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, c.set(b.c));
    });
    return mesh;
  }, [built]);
  return (
    <group>
      {built.parts.map((p, i) => (
        <mesh key={p.k} geometry={p.geo} material={mats[i]} castShadow receiveShadow />
      ))}
      <primitive object={balls} />
      {built.planes.map((pl, i) => (
        <mesh key={i} position={pl.pos} rotation={[0, pl.yaw, 0]}>
          <planeGeometry args={[pl.w, pl.h]} />
          <meshStandardMaterial map={pl.kind === 'sign' ? texSign : texLintel} {...CLAY} side={THREE.DoubleSide} />
        </mesh>
      ))}
    </group>
  );
}
