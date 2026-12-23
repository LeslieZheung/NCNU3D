// 生態圈：28 種黏土動物，照真實比例。每一種都照日夜排班（data/fauna.ts 的 hours）上下場；離鏡頭遠、看不到的不畫也不算。
import { Butterflies } from './Butterflies';
import { Critters } from './Critters';
import { Pangolin } from './Ground';

export function Fauna() {
  return (
    <group>
      <Critters />
      <Butterflies />
      <Pangolin />
    </group>
  );
}
