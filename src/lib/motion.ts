// 系統設定「減少動態效果」（prefers-reduced-motion）。
// Modern Web Guidance（ui-behaviors/motion、performance/large-scene-rendering）：持續的動態要能停、鏡頭不要飛來飛去。
// 3D 那邊每一幀直接讀 reducedMotion()；設定中途改了也會跟著變。

const mq = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
let reduce = !!mq?.matches;
mq?.addEventListener?.('change', (e) => { reduce = e.matches; });

export const reducedMotion = () => reduce;
