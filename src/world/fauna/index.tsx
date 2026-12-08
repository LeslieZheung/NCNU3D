// 生態圈：五種積木動物。每一種都照日夜排班（data/fauna.ts 的 animalsAt）決定在不在場上；
// 不在場上的整組 visible = false、useFrame 直接 return，同一時間最多 3～4 組在運算。

import { Eagle, Magpies } from './Birds';
import { Hare, Muntjac, Pangolin } from './Ground';

export function Fauna() {
  return (
    <group>
      <Magpies />
      <Eagle />
      <Muntjac />
      <Hare />
      <Hare phase={2.3} rx={2.6} rz={4} follow={false} />
      <Pangolin />
    </group>
  );
}
