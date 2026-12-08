import * as THREE from 'three';

export type V3 = [number, number, number];

/**
 * 自己累積頂點的小工具：島嶼、建築都是成千上萬個方塊面，直接寫進陣列再一次變成 BufferGeometry，
 * 每種材質只有一個 draw call。quad / tri 會照給的法向量自動修正頂點順序（正面朝外）。
 */
export class GeomAcc {
  pos: number[] = [];
  nor: number[] = [];
  col: number[] | null;
  idx: number[] = [];
  /** 每個頂點的「草地權重」：四季換色只動草地（attribute aGrass）；在呼叫 quad 之前設定 */
  grass = 0;
  private grassArr: number[] = [];
  private anyGrass = false;
  constructor(withColor = false) {
    this.col = withColor ? [] : null;
  }
  get vertexCount() { return this.pos.length / 3; }

  private v(p: V3, n: V3, c?: THREE.Color) {
    this.pos.push(p[0], p[1], p[2]);
    this.nor.push(n[0], n[1], n[2]);
    if (this.col) {
      const cc = c ?? WHITE;
      this.col.push(cc.r, cc.g, cc.b);
    }
    this.grassArr.push(this.grass);
    if (this.grass) this.anyGrass = true;
  }

  quad(a: V3, b: V3, c: V3, d: V3, n: V3, ca?: THREE.Color, cb?: THREE.Color, cc?: THREE.Color, cd?: THREE.Color) {
    const base = this.vertexCount;
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const ok = nx * n[0] + ny * n[1] + nz * n[2] >= 0;
    this.v(a, n, ca); this.v(b, n, cb ?? ca); this.v(c, n, cc ?? ca); this.v(d, n, cd ?? cb ?? ca);
    if (ok) this.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    else this.idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
  }

  tri(a: V3, b: V3, c: V3, n: V3, col?: THREE.Color) {
    const base = this.vertexCount;
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    this.v(a, n, col); this.v(b, n, col); this.v(c, n, col);
    if (nx * n[0] + ny * n[1] + nz * n[2] >= 0) this.idx.push(base, base + 1, base + 2);
    else this.idx.push(base, base + 2, base + 1);
  }

  toGeometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    if (this.col) g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    if (this.anyGrass) g.setAttribute('aGrass', new THREE.Float32BufferAttribute(this.grassArr, 1));
    const vc = this.vertexCount;
    g.setIndex(vc > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}

const WHITE = new THREE.Color(1, 1, 1);

/** sRGB 色碼 → 線性色（Three.js 的工作色彩空間） */
export const col = (hex: string) => new THREE.Color(hex);
