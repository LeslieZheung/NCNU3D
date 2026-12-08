import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';
import { live, store } from './state/store';

// 開發時方便測試（主控台輸入 __island.store.set({ hour: 12 })）；正式打包不會有
if (import.meta.env.DEV) Object.assign(window, { __island: { store, live } });

// 不包 StrictMode：開發模式下它會把 3D 畫布掛載兩次，drei 的 Html 標籤會在 React 19 報「同步卸載」警告
createRoot(document.getElementById('root')!).render(<App />);
