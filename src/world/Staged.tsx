// 校園一塊一塊蓋（2026-12-11 載入畫面）：
// 原本四十幾個元件同一次掛上去，所有幾何計算擠在一個長任務裡，手機上主執行緒卡住半分鐘以上，
// 載入畫面完全不會動。改成每掛一個就讓出主執行緒、回報一次進度；元件本身一行都沒改。
// 全部掛好後才開始畫，等真的畫出兩格才把載入畫面淡出。

import { useFrame } from '@react-three/fiber';
import { Children, useEffect, useRef, useState, type ReactNode } from 'react';
import { bootDone, bootProgress, bootState } from '../boot';

/** 進度區間：0～15 下載程式、15～20 啟動、20～92 蓋校園、92～100 第一個畫面 */
const P0 = 20, P1 = 92;

export function Staged({ children }: { children: ReactNode }) {
  const list = Children.toArray(children);
  const [n, setN] = useState(0);
  useEffect(() => {
    if (n >= list.length) {
      bootState.building = false;
      bootProgress(P1, '畫出第一個畫面…');
      return;
    }
    bootProgress(P0 + ((P1 - P0) * n) / list.length, `建造校園中（${n + 1}／${list.length}）`);
    // setTimeout 讓瀏覽器有機會把進度畫出來，再蓋下一塊
    const id = setTimeout(() => setN((v) => v + 1), 0);
    return () => clearTimeout(id);
  }, [n, list.length]);
  return (
    <>
      {list.slice(0, n)}
      {n >= list.length && <FirstFrames />}
    </>
  );
}

/** 全部蓋好之後，真的畫了兩格才算載入完成（第一格會編譯材質，最花時間） */
function FirstFrames() {
  const count = useRef(0);
  useFrame(() => {
    if (++count.current === 2) bootDone();
  });
  return null;
}
