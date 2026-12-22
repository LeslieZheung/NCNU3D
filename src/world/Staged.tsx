// 校園一塊一塊蓋（2026-12-11 載入畫面）：
// 原本四十幾個元件同一次掛上去，所有幾何計算擠在一個長任務裡，手機上主執行緒卡住半分鐘以上，
// 載入畫面完全不會動。改成每掛一個就讓出主執行緒、回報一次進度；元件本身一行都沒改。
// 全部掛好後才開始畫，等真的畫出兩格才把載入畫面淡出。

import { useFrame, useThree } from '@react-three/fiber';
import { Children, useEffect, useRef, useState, type ReactNode } from 'react';
import { bootDone, bootProgress, bootState } from '../boot';

/** 進度區間：0～15 下載程式、15～20 啟動、20～92 蓋校園、92～100 第一個畫面 */
const P0 = 20, P1 = 92;

export function Staged({ children }: { children: ReactNode }) {
  const list = Children.toArray(children);
  const [n, setN] = useState(0);
  const gl = useThree((s) => s.gl), scene = useThree((s) => s.scene), camera = useThree((s) => s.camera);
  useEffect(() => {
    if (n >= list.length) {
      bootProgress(P1, '畫出第一個畫面…');
      // 四十幾種著色器先在背景一起編譯（顯示卡驅動支援時會用多個執行緒），編好才開始畫；
      // 不然第一格會一個一個等，畫面整個卡住。編譯失敗或超過 6 秒就直接畫，不會卡在載入畫面
      let done = false;
      const start = () => { if (!done) { done = true; bootState.building = false; } };
      gl.compileAsync(scene, camera).then(start, start);
      const id = setTimeout(start, 6000);
      return () => clearTimeout(id);
    }
    bootProgress(P0 + ((P1 - P0) * n) / list.length, `建造校園中（${n + 1}／${list.length}）`);
    // 讓出主執行緒，瀏覽器才有機會把進度畫出來，再蓋下一塊。
    // 用 MessageChannel：連續的 setTimeout 會被瀏覽器強制至少隔 4 毫秒，四十幾塊白等
    const ch = new MessageChannel();
    ch.port1.onmessage = () => setN((v) => v + 1);
    ch.port2.postMessage(0);
    return () => { ch.port1.onmessage = null; ch.port1.close(); };
  }, [n, list.length, gl, scene, camera]);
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
