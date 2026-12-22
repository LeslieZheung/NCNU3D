import { MotionConfig } from 'framer-motion';
import { DynamicIsland } from './ui/DynamicIsland';
import { MapButtons } from './ui/MapButtons';
import { Scene } from './world/Scene';

export default function App() {
  return (
    // 系統設定「減少動態效果」時，framer-motion 只保留淡入淡出、不做位移與縮放（Modern Web Guidance：motion）
    <MotionConfig reducedMotion="user">
    <div className="relative h-full w-full select-none">
      <Scene />
      {/* 動態島：一般 DOM，疊在 3D 畫布上方（與畫布分離） */}
      <DynamicIsland />
      <MapButtons />
    </div>
    </MotionConfig>
  );
}
