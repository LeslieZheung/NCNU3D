// 鏡頭目前的方位與控制器：給畫面上的羅盤、縮放鈕用（不經過 React 狀態，每一格直接讀）。
import type { MapControls } from './mapControls';

export const mapView: { az: number; pol: number; controls: MapControls | null } = { az: 0, pol: 0.9, controls: null };
