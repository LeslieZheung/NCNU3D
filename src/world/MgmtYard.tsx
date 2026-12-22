// 管理學院兩個門口的小東西（2026/10、2022/5 環景）：
//  - 正門：門框上的字「管理學院 College of Management」、五階寬台階、左邊沿著大樓的坡道（兩道不鏽鋼扶手）、門邊的方形壁燈
//  - 西側入口：右邊灰石材牆上的深藍字、坡道扶手、一盞喇叭形的燈、兩側的灌木
import { useMemo } from 'react';
import * as THREE from 'three';
import { CLAY } from '../lib/config';
import { FLOOR_H, getBuildings } from './buildingGeometry';
import { MGMT } from './management';
import { makeProps } from './propsKit';
import { signPlane } from './TeachCourt';

const COLORS = { step: '#A8A6A1', edge: '#8E8C88', ramp: '#BDBBB5', steel: '#D2D7DA', pole: '#B9C2B8', lamp: '#F1EDE0', leaf: '#5C9A45', leaf2: '#4B8440', dark: '#3A3D42' };

function nameTexture() {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 300;
  const c = cv.getContext('2d')!;
  c.fillStyle = c.strokeStyle = '#1F2F63'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 5;
  c.font = '700 170px "DFKai-SB","BiauKai","標楷體","Noto Serif TC","PMingLiU",serif';
  [...'管理學院'].forEach((ch, i) => { const x = 152 + i * 240; c.strokeText(ch, x, 100); c.fillText(ch, x, 100); });
  c.font = '600 80px "Segoe UI","Noto Sans",Arial,sans-serif'; c.fillText('College of Management', 512, 245, 960);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return tex;
}

function build() {
  getBuildings();
  const S = makeProps(COLORS), k = S.at(MGMT.O, MGMT.deg, MGMT.base), signs: THREE.BufferGeometry[] = [];
  const g = k.gr, FH = FLOOR_H;
  /** 斜坡扶手：兩道橫桿＋直桿 */
  const rail = (p: [number, number, number], q: [number, number, number], n: number, hs = [0.08, 0.14]) => {
    for (const h of hs) k.rod('steel', [p[0], p[1], p[2] + h], [q[0], q[1], q[2] + h], 0.008, 6);
    for (let i = 0; i <= n; i++) { const t = i / n, a = p[0] + (q[0] - p[0]) * t, b = p[1] + (q[1] - p[1]) * t, y = p[2] + (q[2] - p[2]) * t; k.rod('steel', [a, b, y - 0.02], [a, b, y + hs[1]], 0.008, 5); }
  };

  // ── 正門 ──
  signs.push(signPlane(k, 60.65, 73.2, FH * 1.92, 'S', 0.78, 0.228));
  const top = 0.1, n = 5, low = Math.min(g(48, 77), g(60, 77), g(72, 77)), a0 = 47.4, a1 = 72.6;
  k.bx('step', [a0, a1, 71.7, 73.6], low - 0.3, top);
  for (let i = 0; i < n; i++) { const y = top - ((top - low) * (i + 1)) / (n + 0.3), b = 73.6 + i * 0.62; k.bx('step', [a0, a1, b, b + 0.62], low - 0.3, y); k.bx('edge', [a0, a1, b + 0.55, b + 0.62], y, y + 0.004); }
  k.bx('edge', [a0, a1, 73.53, 73.6], top, top + 0.004);
  for (const a of [54.6, 66.8]) { k.bx('dark', [a - 0.2, a + 0.2, 72.3, 72.5], FH * 0.75, FH * 0.75 + 0.1); k.bx('lamp', [a - 0.14, a + 0.14, 72.45, 72.56], FH * 0.75 + 0.012, FH * 0.75 + 0.088); }
  { // 坡道：從左塔腳往西一路下到草地
    const x0 = 34, y0 = g(x0, 74.2) + 0.012, m = 8;
    for (let i = 0; i < m; i++) { const u = x0 + ((a0 - x0) * i) / m, v = x0 + ((a0 - x0) * (i + 1)) / m; k.bx('ramp', [u, v, 73.2, 75.4], low - 0.3, y0 + ((top - y0) * (i + 0.6)) / m); }
    for (const b of [73.3, 75.3]) rail([x0, b, y0], [a0, b, top], 8);
  }

  // ── 西側入口（地面高一層樓） ──
  const y1 = FH + 0.01;
  signs.push(signPlane(k, -1.02, 29.4, FH * 1.62, 'W', 0.62, 0.182));
  k.bx('ramp', [-3.6, 0.2, 17.2, 25.8], g(-3, 21) - 0.2, Math.max(y1, g(-3, 21) + 0.03));
  for (const b of [26.2, 28]) rail([-7.6, b, g(-7.6, b)], [-0.9, b, Math.max(y1, g(-1, b))], 4);
  { const a = -6.6, b = 25.2, y = g(a, b); k.rod('pole', [a, b, y], [a, b, y + 0.5], 0.014, 8); k.rod('pole', [a, b, y + 0.5], [a, b, y + 0.56], 0.05, 12); k.rod('lamp', [a, b, y + 0.56], [a, b, y + 0.585], 0.075, 14); }
  for (const [a, b, r, c] of [[-4.6, 31.2, 0.15, 'leaf'], [-5, 35.4, 0.12, 'leaf2'], [-4.4, 14.6, 0.16, 'leaf'], [-5.4, 12.2, 0.12, 'leaf2'], [-4.6, 39.6, 0.13, 'leaf']] as Array<[number, number, number, 'leaf' | 'leaf2']>)
    for (const [da, db, t] of [[0, 0, 1], [0.9, 0.7, 0.72], [-0.5, 1, 0.7], [0.3, -0.9, 0.66]]) k.ball(c, [a + da, b + db, g(a, b) + r * 0.6 * t], r * t);
  return { parts: S.parts(), signs };
}

export function MgmtYard() {
  const built = useMemo(() => {
    const b = build();
    return { parts: b.parts.map((p) => ({ geo: p.geo, mat: new THREE.MeshStandardMaterial({ color: p.color, ...CLAY }) })), signs: b.signs, mat: new THREE.MeshStandardMaterial({ map: nameTexture(), transparent: true, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2 }) };
  }, []);
  return (
    <group>
      {built.parts.map((p, i) => <mesh key={i} geometry={p.geo} material={p.mat} castShadow receiveShadow />)}
      {built.signs.map((q, i) => <mesh key={`s${i}`} geometry={q} material={built.mat} />)}
    </group>
  );
}
