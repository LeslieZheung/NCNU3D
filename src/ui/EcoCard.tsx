// 迷你生態圖鑑卡片：追蹤某隻動物時，在動態島下方順勢展開一張半透明 60% 毛玻璃小卡，寫著簡短的科普冷知識。
// 有好幾則冷知識的動物，每 7 秒換一則（也可以點卡片換下一則）。

import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { FAUNA } from '../data/fauna';
import { reducedMotion } from '../lib/motion';
import { store, useStore } from '../state/store';

export function EcoCard() {
  const follow = useStore((s) => s.follow);
  const [i, setI] = useState(0);
  // 滑鼠移上去、焦點在卡片上，或系統設定「減少動態效果」時，冷知識不自動換（點卡片照樣換下一則）
  const [hold, setHold] = useState(false);
  useEffect(() => { setI(0); }, [follow]);
  useEffect(() => {
    if (!follow || FAUNA[follow].facts.length < 2 || hold || reducedMotion()) return;
    const id = window.setInterval(() => { if (!document.hidden) setI((x) => x + 1); }, 7000);
    return () => window.clearInterval(id);
  }, [follow, hold]);
  const f = follow ? FAUNA[follow] : null;
  const fact = f ? f.facts[i % f.facts.length] : '';

  return (
    <AnimatePresence>
      {f && (
        <motion.div
          key={f.key}
          initial={{ opacity: 0, y: -16, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -12, scale: 0.97 }}
          transition={{ type: 'spring', stiffness: 320, damping: 30 }}
          onClick={() => setI((x) => x + 1)}
          onPointerEnter={() => setHold(true)}
          onPointerLeave={() => setHold(false)}
          onFocus={() => setHold(true)}
          onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setHold(false); }}
          aria-live="polite"
          className="pointer-events-auto mt-2 max-h-[34dvh] w-[min(90vw,400px)] cursor-pointer overflow-y-auto overscroll-contain rounded-3xl bg-white/60 p-3.5 text-slate-900 shadow-[0_8px_30px_rgba(0,0,0,0.25)] ring-1 ring-white/50 backdrop-blur-xl"
        >
          <div className="mb-1.5 flex items-center gap-2 text-[0.75rem]">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: f.color }} />
            <span className="font-semibold">生態圖鑑・{f.name}</span>
            {f.key === 'pangolin' && (
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); store.set((s) => ({ pangolinRoll: s.pangolinRoll + 1 })); }}
                className="ml-auto rounded-full bg-black/10 px-2 py-0.5 text-[0.6875rem] hover:bg-black/20"
              >
                🌀 捲成球
              </button>
            )}
            <button
              type="button"
              aria-label="停止跟隨"
              onClick={(e) => { e.stopPropagation(); store.set({ follow: null }); }}
              className={`${f.key === 'pangolin' ? '' : 'ml-auto '}rounded-full bg-black/10 px-2 py-0.5 text-[0.6875rem] hover:bg-black/20`}
            >
              停止跟隨
            </button>
          </div>
          <AnimatePresence mode="wait" initial={false}>
            <motion.p key={i % f.facts.length} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} className="text-[0.8125rem] leading-relaxed">
              💡 {fact}
            </motion.p>
          </AnimatePresence>
          {f.facts.length > 1 && <div className="mt-1 text-right text-[0.625rem] text-slate-600">點卡片看下一則（{(i % f.facts.length) + 1}/{f.facts.length}）</div>}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
