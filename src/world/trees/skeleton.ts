// 樹的骨架：主幹 → 大枝 → 小枝，每一根都是漸細的彎管。
//
// 改寫自 three.js 官方範例 examples/jsm/generators/TreeGenerator.js（https://threejs.org，MIT License）
//   Copyright © 2010-2026 three.js authors
//   授權全文見 THIRD_PARTY_NOTICES.md
// 保留的做法：黃金角散開枝條、達文西管徑法則（子枝比母枝細）、向光上揚、重力下垂、平行傳輸座標框。
// 改掉的地方：官方版的材質要載入整包 WebGPU（多 1 MB 以上），這裡只留骨架；多傳回每根枝條的末端，好在上面長葉叢。

import * as THREE from 'three';
import { mulberry32 } from '../../lib/rng';

export interface SkeletonParams {
  seed: number;
  /** 層數：1 只有主幹、2 主幹＋大枝、3 再加小枝 */
  levels: number;
  /** 每一層長幾根子枝 */
  children: number[];
  /** 子枝離開母枝的角度（度） */
  angle: number[];
  angleVar: number;
  /** 子枝長度 ÷ 母枝長度 */
  lengthRatio: number[];
  /** 越靠近母枝末端的子枝越短（0～1） */
  falloff: number;
  trunkLength: number;
  trunkRadius: number;
  taper: number;
  /** 向光：0 隨角度散開、1 直直往上 */
  upPull: number;
  droop: number;
  /** 每一層的彎曲程度 */
  gnarl: number[];
  /** 主幹下半段沒有枝條的比例 */
  trunkClear: number;
}

const DEFAULTS: SkeletonParams = {
  seed: 1, levels: 3, children: [6, 3], angle: [48, 42], angleVar: 10, lengthRatio: [0.62, 0.55], falloff: 0.3,
  trunkLength: 7, trunkRadius: 0.3, taper: 0.6, upPull: 0.3, droop: 0.02, gnarl: [0.04, 0.1, 0.16], trunkClear: 0.35,
};

interface Ring { pos: THREE.Vector3; tan: THREE.Vector3; nor: THREE.Vector3; r: number }
export interface Tube { rings: Ring[]; level: number }
export interface Skeleton { tubes: Tube[]; /** 最末端的枝條尖端（長葉叢的地方）；t＝在母枝上的位置 */ tips: Array<{ p: THREE.Vector3; dir: THREE.Vector3; level: number }> }

const GOLDEN = Math.PI * (3 - Math.sqrt(5));
const UP = new THREE.Vector3(0, 1, 0);
const axis = new THREE.Vector3();

function perpendicular(v: THREE.Vector3) {
  return new THREE.Vector3().crossVectors(v, Math.abs(v.x) < 0.9 ? axis.set(1, 0, 0) : axis.set(0, 1, 0)).normalize();
}
/** 把座標框的法向量轉到新的切線方向（不會扭轉） */
function transport(t0: THREE.Vector3, t1: THREE.Vector3, n: THREE.Vector3) {
  axis.crossVectors(t0, t1);
  const s = axis.length();
  if (s < 1e-6) return;
  n.applyAxisAngle(axis.divideScalar(s), Math.atan2(s, t0.dot(t1)));
}
function ringAt(rings: Ring[], t: number): Ring {
  const f = Math.max(0, Math.min(0.999, t)) * (rings.length - 1), i = Math.floor(f), k = f - i, a = rings[i], b = rings[i + 1];
  return { pos: a.pos.clone().lerp(b.pos, k), tan: a.tan.clone().lerp(b.tan, k).normalize(), nor: a.nor.clone().lerp(b.nor, k).normalize(), r: a.r + (b.r - a.r) * k };
}

export function growSkeleton(over: Partial<SkeletonParams>): Skeleton {
  const p = { ...DEFAULTS, ...over };
  const rnd = mulberry32(p.seed);
  const at = (a: number[], i: number) => a[Math.min(i, a.length - 1)];
  const out: Skeleton = { tubes: [], tips: [] };
  const grow = (base: THREE.Vector3, dir: THREE.Vector3, length: number, r0: number, level: number) => {
    const n = level === 0 ? 4 : level === 1 ? 3 : 2, step = length / n, g = at(p.gnarl, level);
    let tan = dir.clone().normalize();
    const nor = perpendicular(tan), pos = base.clone(), rings: Ring[] = [];
    for (let s = 0; s <= n; s++) {
      const t = s / n;
      let r = r0 * (1 - p.taper + p.taper * Math.pow(1 - t, 0.7));
      if (level === 0 && s === 0) r *= 1.45; // 樹頭粗一點
      rings.push({ pos: pos.clone(), tan: tan.clone(), nor: nor.clone(), r });
      if (s === n) break;
      const next = tan.clone();
      next.x += (rnd() * 2 - 1) * g; next.y += (rnd() * 2 - 1) * g - (level ? p.droop * step : 0); next.z += (rnd() * 2 - 1) * g;
      next.normalize();
      transport(tan, next, nor);
      pos.addScaledVector(next, step);
      tan = next;
    }
    out.tubes.push({ rings, level });
    if (level >= p.levels - 1) { out.tips.push({ p: pos.clone(), dir: tan.clone(), level }); return; }
    if (level === 0) out.tips.push({ p: pos.clone(), dir: tan.clone(), level });
    const c = at(p.children, level), start = level === 0 ? p.trunkClear : 0.35, drop = Math.pow(1 / c, 1 / 2.3);
    for (let i = 0; i < c; i++) {
      const t = start + ((i + 0.5 + (rnd() - 0.5) * 0.5) / c) * (1 - start), ring = ringAt(rings, t);
      const tilt = THREE.MathUtils.degToRad(at(p.angle, level) + (rnd() * 2 - 1) * p.angleVar), roll = i * GOLDEN + (rnd() * 2 - 1) * 0.3;
      const d = ring.tan.clone().applyAxisAngle(ring.nor, tilt).applyAxisAngle(ring.tan, roll);
      d.lerp(UP, p.upPull).normalize();
      grow(ring.pos, d, length * at(p.lengthRatio, level) * (1 - p.falloff * (t - start) / (1 - start)), Math.min(r0 * drop, ring.r), level + 1);
    }
  };
  grow(new THREE.Vector3(), UP, p.trunkLength, p.trunkRadius, 0);
  return out;
}
