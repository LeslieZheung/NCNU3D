// 體育館東北角的字（早年街景＋2026/10 環景）：磚牆上深灰色的館名「體育健康中心 Sports and Health Center」、
// 屋頂東端白色方形燈箱四面的「體育健康教育中心」（藍字，兩行）。牆和燈箱在 gym.ts。
import { useMemo } from 'react';
import * as THREE from 'three';
import { FLOOR_H, getBuildings } from './buildingGeometry';
import { GYM_POS } from './gym';
import { makeProps } from './propsKit';
import { signPlane } from './TeachCourt';

function canvas(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const c = cv.getContext('2d')!; c.textAlign = 'center'; c.textBaseline = 'middle'; draw(c);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return tex;
}
const HEI = '"Microsoft JhengHei","PingFang TC","Noto Sans TC","Noto Sans CJK TC",sans-serif';

export function GymFront() {
  const built = useMemo(() => {
    getBuildings();
    const k = makeProps({ x: '#fff' }).at(GYM_POS.O, GYM_POS.deg, GYM_POS.base);
    const name = canvas(1024, 330, (c) => {
      c.fillStyle = '#34373C'; c.font = `700 150px ${HEI}`;
      [...'體育健康中心'].forEach((ch, i) => c.fillText(ch, 92 + i * 168, 105));
      c.font = '600 82px "Segoe UI",Arial,"Noto Sans",sans-serif'; c.fillText('Sports and Health Center', 512, 260, 1000);
    });
    const box = canvas(512, 512, (c) => {
      c.fillStyle = '#FBFBF8'; c.fillRect(0, 0, 512, 512); c.fillStyle = '#27458F'; c.font = `700 118px ${HEI}`;
      [...'體育健康'].forEach((ch, i) => c.fillText(ch, 74 + i * 121, 170)); [...'教育中心'].forEach((ch, i) => c.fillText(ch, 74 + i * 121, 350));
    });
    const y = GYM_POS.lamp - GYM_POS.base + 0.24, o = 0.03;
    return {
      name: signPlane(k, 50.2, -5.1 - 0.08, FLOOR_H * 1.2, 'N', 1.02, 0.33), nameTex: name, boxTex: box,
      faces: [signPlane(k, 59.6, 13.6 - o, y, 'N', 0.3, 0.44), signPlane(k, 59.6, 16.6 + o, y, 'S', 0.3, 0.44), signPlane(k, 61.1 + o, 15.1, y, 'E', 0.3, 0.44), signPlane(k, 58.1 - o, 15.1, y, 'W', 0.3, 0.44)],
    };
  }, []);
  const mats = useMemo(() => [
    new THREE.MeshStandardMaterial({ map: built.nameTex, transparent: true, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2 }),
    new THREE.MeshStandardMaterial({ map: built.boxTex, roughness: 0.6 }),
  ], [built]);
  return (
    <group>
      <mesh geometry={built.name} material={mats[0]} />
      {built.faces.map((g, i) => <mesh key={i} geometry={g} material={mats[1]} />)}
    </group>
  );
}
