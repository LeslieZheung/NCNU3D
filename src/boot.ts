// 載入畫面的進度回報（畫面本身寫在 index.html 裡，網頁一打開就出現）。
// 這裡只是把進度、完成、失敗轉給 window.__boot；找不到（例如測試環境）就什麼都不做。

type Boot = {
  progress: (p: number, label?: string) => void;
  done: () => void;
  fail: (msg?: string) => void;
  isDone: () => boolean;
};

const b = (): Boot | undefined => (window as unknown as { __boot?: Boot }).__boot;

/** 校園還在一塊一塊蓋：先不要畫（省下每一格的繪製時間給建造），蓋完才開始畫 */
export const bootState = { building: true };

export const bootProgress = (p: number, label?: string) => b()?.progress(p, label);
export const bootDone = () => b()?.done();
export const bootFail = (msg?: string) => b()?.fail(msg);
export const bootIsDone = () => b()?.isDone() ?? true;
