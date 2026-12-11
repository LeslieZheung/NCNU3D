import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';
import { live, store } from './state/store';
import { bootFail, bootProgress } from './boot';

// 程式下載完、開始執行（載入畫面的進度 15%）
bootProgress(15, '程式下載完成，準備場景…');

// 開發時方便測試（主控台輸入 __island.store.set({ hour: 12 })）；正式打包不會有
if (import.meta.env.DEV) Object.assign(window, { __island: { store, live } });

// 不包 StrictMode：開發模式下它會把 3D 畫布掛載兩次，drei 的 Html 標籤會在 React 19 報「同步卸載」警告
// 載入期間 React 出錯：載入畫面改成錯誤訊息＋重新整理
createRoot(document.getElementById('root')!, {
  onUncaughtError: (e) => {
    console.error(e);
    bootFail(e instanceof Error ? e.message : String(e));
  },
}).render(<App />);
