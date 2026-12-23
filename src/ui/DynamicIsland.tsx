// 畫面上方的 Apple 風格「動態島」（與 3D 畫布分離，是一般 DOM，疊在畫布上）。
// 收合：校區時間（含時段名稱，如 17:45 夕陽晚霞）、微縮天氣圖示、校徽＋「國立暨南國際大學」；有動物出沒時輪流顯示「🐾 發現 ○○ 出沒」。
// 點一下展開成控制面板：
//  - 時段快速切換：晨曦／晴空／夕陽晚霞／星空夜晚（另有時間滑桿、自動播放）；晚霞 A 金黃暖陽／B 暮色藍紫（每天中午重抽，也可以手動切換）
//  - 校園作息廣播：時間經過 21:30、22:00 時，動態島跳出 3 秒提示（campusLights.ts 的 CAMPUS_NOTICES）
//  - 地標導覽：圖書館／研究生宿舍／櫻花區（＋全島），鏡頭平滑飛過去
//  - 飄落櫻花開關（Points 粒子）、天氣、季節
//  - 地名標籤：全部開關，也可以依分類（大樓、宿舍、體育場館…）逐一開關（2026-12-08 使用者要求）
//  - 生態雷達：這個時段出沒的動物，點了鏡頭跟隨，並在動態島裡顯示簡介；下方展開 60% 毛玻璃的生態圖鑑小卡（EcoCard）
// 所有狀態都在 state/store.ts，3D 那邊每一幀直接讀；這裡只負責畫面。

import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useMemo, useRef, useState } from 'react';
import { animalsAt, FAUNA, FAUNA_GROUPS, FAUNA_ORDER } from '../data/fauna';
import { live, store, useStore, type AnimalKey, type FlyKey, type NightMode, type Season, type Weather } from '../state/store';
import { LITE } from '../lib/config';
import { LABEL_GROUPS, labelEntries, labelGroupOf } from '../world/labelList';
import { CAMPUS_NOTICES, passed } from '../world/campusLights';
import { dayGradientCss, type SunsetMood } from '../world/sky';
import { EcoCard } from './EcoCard';
import { addDays, ANNIV, isAnniv, mmdd, moonPhase, moonPhaseName, todayTW } from '../world/calendar';

const EMBLEM = `${import.meta.env.BASE_URL}brand/ncnu-emblem.png`;
const SPRING = { type: 'spring', stiffness: 380, damping: 32, mass: 0.9 } as const;

const PRESETS: Array<{ label: string; hour: number; icon: string }> = [
  { label: '晨曦', hour: 6.2, icon: '🌅' },
  { label: '晴空', hour: 11, icon: '☀️' },
  { label: '夕陽晚霞', hour: 17.75, icon: '🌇' },
  { label: '星空夜晚', hour: 21.5, icon: '🌌' },
];
const LANDMARKS: Array<{ key: FlyKey; label: string; icon: string }> = [
  { key: 'library', label: '圖書館', icon: '📚' },
  { key: 'gradDorm', label: '研究生宿舍', icon: '🏠' },
  { key: 'cherry', label: '櫻花區', icon: '🌸' },
  { key: 'sheep', label: '小羊拍照區', icon: '🐑' },
  { key: 'motoGate', label: '桃米坑機車道校門口', icon: '🛵' },
  { key: 'busStop', label: '學人會館公車站', icon: '🚌' },
  { key: 'sunPond', label: '日池', icon: '🪷' },
  { key: 'wuthering', label: '咆嘯山莊', icon: '🐕' },
  { key: 'overview', label: '全島', icon: '🏝️' },
];
const WEATHERS: Array<{ key: Weather; label: string; icon: string }> = [
  { key: 'clear', label: '晴空', icon: '☀️' },
  { key: 'seaOfClouds', label: '山嵐雲海', icon: '🌫️' },
  { key: 'rain', label: '午後陣雨', icon: '🌧️' },
];
const SEASONS: Array<{ key: Season; label: string; icon: string }> = [
  { key: 'spring', label: '春櫻', icon: '🌸' },
  { key: 'summer', label: '夏綠', icon: '🌳' },
  { key: 'autumn', label: '秋冬落羽松', icon: '🍂' },
];
const NIGHT_MODES: Array<{ key: NightMode; label: string; icon: string }> = [
  { key: 'lamps', label: '路燈夜景', icon: '🏮' },
  { key: 'dark', label: '全黑星空', icon: '🌌' },
];
const MOODS: Array<{ key: SunsetMood; label: string; icon: string }> = [
  { key: 'golden', label: 'A 金黃暖陽', icon: '🌅' },
  { key: 'twilight', label: 'B 暮色藍紫', icon: '🌆' },
];
/** 動物的小圖示；沒有合適表情符號的（蜻蜓）畫一個牠身體顏色的圓點 */
const AnimalIcon = ({ k }: { k: AnimalKey }) => (FAUNA[k].icon ? <>{FAUNA[k].icon}</> : <span aria-hidden className="mr-0.5 inline-block h-2.5 w-2.5 rounded-full align-[-0.05em]" style={{ background: FAUNA[k].color }} />);
const sizeText = (m: number) => (m < 1 ? `${Math.round(m * 1000) / 10} 公分` : `${m} 公尺`);

function phaseOf(h: number) {
  if (h >= 5.5 && h < 7) return '晨曦';
  if (h >= 7 && h < 16.5) return '晴空';
  if (h >= 16.5 && h < 19) return '夕陽晚霞';
  return '星空夜晚';
}
function weatherIcon(w: Weather, h: number) {
  if (w === 'rain') return '🌧️';
  if (w === 'seaOfClouds') return '🌫️';
  return h >= 6 && h < 18 ? '☀️' : '🌙';
}
const hhmm = (h: number) => {
  const t = ((h % 24) + 24) % 24, hh = Math.floor(t), mm = Math.floor((t - hh) * 60);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
};

/** 每 250 毫秒讀一次 3D 那邊平滑後的時間（不讓每一幀觸發 React 重繪） */
function useLiveHour() {
  const [h, setH] = useState(live.hour);
  const [fps, setFps] = useState(live.fps);
  useEffect(() => {
    // 分頁在背景時不更新（畫面看不到，也省電）
    const id = window.setInterval(() => { if (!document.hidden) { setH(live.hour); setFps(live.fps); } }, 250);
    return () => window.clearInterval(id);
  }, []);
  return { h, fps };
}

function Chip({ on, onClick, children, title, small }: { on?: boolean; onClick: () => void; children: React.ReactNode; title?: string; small?: boolean }) {
  return (
    <button
      type="button"
      title={title}
      aria-pressed={on === undefined ? undefined : on}
      onClick={(e) => { e.stopPropagation(); onClick(); }}
      className={`flex items-center justify-center gap-1 rounded-full leading-none transition-colors focus-visible:outline-2 focus-visible:outline-white/70 ${small ? 'px-2.5 py-1 text-[0.75rem]' : 'px-3 py-1.5 text-[0.8125rem]'} ${
        on ? 'bg-white text-black' : 'bg-white/10 text-white hover:bg-white/20'
      }`}
    >
      {children}
    </button>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <div className="text-[0.6875rem] tracking-wide text-white/50">{title}</div>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

/**
 * 地名標籤：全部開關＋「逐一設定」展開後依分類列出每個地標，一個一個開關（也可以整類全開／全關）。
 * 關掉的標籤記在 store.hiddenLabels；在全部關掉時點了某一個，會把標籤打開、只顯示有開的那些。
 */
function LabelPicker() {
  const labels = useStore((s) => s.labels);
  const hidden = useStore((s) => s.hiddenLabels);
  const [open, setOpen] = useState(false);
  const groups = useMemo(() => {
    const texts = labelEntries().map((l) => l.text);
    return LABEL_GROUPS.map((g) => ({ ...g, items: texts.filter((t) => labelGroupOf(t) === g.key) })).filter((g) => g.items.length);
  }, []);
  const total = groups.reduce((n, g) => n + g.items.length, 0);
  const isOn = (t: string) => labels && !hidden.includes(t);
  const shown = groups.reduce((n, g) => n + g.items.filter(isOn).length, 0);
  // 全部關掉時點了某一個（或整類全開）：把標籤打開，其他沒選的先藏起來
  const apply = (fn: (h: string[]) => string[]) => store.set((s) => {
    const all = groups.flatMap((g) => g.items);
    const base = s.labels ? s.hiddenLabels : all;
    return { hiddenLabels: fn(base), labels: true };
  });
  const toggleOne = (t: string) => apply((h) => (isOn(t) ? [...h, t] : h.filter((x) => x !== t)));
  const setGroup = (items: string[], show: boolean) => apply((h) => (show ? h.filter((x) => !items.includes(x)) : [...new Set([...h, ...items])]));
  return (
    <div className="space-y-2">
      <div className="text-[0.6875rem] tracking-wide text-white/50">地名標籤（顯示 {shown}／{total}）</div>
      <div className="flex flex-wrap gap-2">
        <Chip on={labels} onClick={() => store.set((s) => ({ labels: !s.labels }))}>🏷️ 全部標籤 {labels ? '開' : '關'}</Chip>
        <Chip onClick={() => store.set({ labels: true, hiddenLabels: [] })}>全部顯示</Chip>
        <button
          type="button"
          aria-expanded={open}
          aria-controls="label-picker"
          onClick={(e) => { e.stopPropagation(); setOpen((o) => !o); }}
          className="flex items-center gap-1 rounded-full bg-white/10 px-3 py-1.5 text-[0.8125rem] leading-none text-white transition-colors hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-white/70"
        >
          逐一設定 <span aria-hidden="true" className={`inline-block transition-transform ${open ? 'rotate-180' : ''}`}>▾</span>
        </button>
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div id="label-picker" key="picker" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={SPRING} className="overflow-hidden">
            <div className="space-y-3 rounded-2xl bg-white/5 p-3 ring-1 ring-white/10">
              {groups.map((g) => (
                <div key={g.key} className="space-y-1.5">
                  <div className="flex items-center gap-2 text-[0.75rem] text-white/75">
                    <span>{g.icon} {g.title}</span>
                    <span className="font-mono tabular-nums text-white/40">{g.items.filter(isOn).length}/{g.items.length}</span>
                    <span className="ml-auto flex gap-1.5">
                      <Chip small onClick={() => setGroup(g.items, true)} title={`顯示所有${g.title}`}>全開</Chip>
                      <Chip small onClick={() => setGroup(g.items, false)} title={`隱藏所有${g.title}`}>全關</Chip>
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {g.items.map((t) => <Chip key={t} small on={isOn(t)} onClick={() => toggleOne(t)}>{t}</Chip>)}
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function DynamicIsland() {
  const expanded = useStore((s) => s.expanded);
  const petals = useStore((s) => s.petals);
  const playing = useStore((s) => s.playing);
  const weather = useStore((s) => s.weather);
  const season = useStore((s) => s.season);
  const nightMode = useStore((s) => s.nightMode);
  const sunsetMood = useStore((s) => s.sunsetMood);
  const follow = useStore((s) => s.follow);
  const target = useStore((s) => s.hour);
  const month = useStore((s) => s.month);
  const day = useStore((s) => s.day);
  const anniv = isAnniv(month, day);
  const moon = moonPhaseName(moonPhase(month, day, 0));
  const { h: hour, fps } = useLiveHour();
  const quality = useStore((s) => s.quality);
  const present = animalsAt(hour);
  const [tick, setTick] = useState(0);
  const [hold, setHold] = useState(false);
  // 不在場的動物：點了只看介紹（不跟隨）
  const [info, setInfo] = useState<AnimalKey | null>(null);
  const pillRef = useRef<HTMLDivElement>(null);
  // 校園作息廣播：時間往前經過 21:30、22:00 時跳出 3 秒（自動播放、拖滑桿經過都算；一次跳超過 3 小時不算）
  const [notice, setNotice] = useState<string | null>(null);
  const prevHour = useRef(hour);
  useEffect(() => {
    const prev = prevHour.current;
    prevHour.current = hour;
    const hit = CAMPUS_NOTICES.filter((n) => passed(prev, hour, n.at)).pop();
    if (!hit) return;
    setNotice(hit.text);
    const id = window.setTimeout(() => setNotice((t) => (t === hit.text ? null : t)), 3000);
    return () => window.clearTimeout(id);
  }, [hour]);
  const sliderBg = useMemo(dayGradientCss, []);
  const closeRef = useRef<HTMLButtonElement>(null);

  // 收合時的生態雷達：有動物出沒時每 4 秒換一隻顯示。
  // 滑鼠移上去、或鍵盤焦點在動態島上時暫停輪播（Modern Web Guidance：自動輪換的內容要能停下來看）
  useEffect(() => {
    if (hold) return;
    const id = window.setInterval(() => { if (!document.hidden) setTick((t) => t + 1); }, 4000);
    return () => window.clearInterval(id);
  }, [hold]);
  const spotting = present.length ? present[tick % present.length] : null;
  const shown = follow ?? info;

  const toggle = () => store.set((s) => ({ expanded: !s.expanded }));
  const fly = (key: FlyKey) => store.set((s) => ({ fly: { key, n: (s.fly?.n ?? 0) + 1 }, follow: null }));
  const setHour = (h: number) => store.set({ hour: h, playing: false });
  /** 全景視角／找回島嶼：解除跟隨、鏡頭平滑飛回全島（CameraRig 的 fly 'overview'） */
  const home = () => { setInfo(null); fly('overview'); };
  /** 10/07 校慶：日期跳到 10/07、早上 10:00，鏡頭飛到圖書館門口看慶祝 */
  const anniversary = () => { store.set({ month: ANNIV.month, day: ANNIV.day, hour: 10, playing: false }); fly('library'); };
  const shiftDay = (d: number) => store.set((st) => addDays(st.month, st.day, d));

  // 開發用：?ui=open 一開就展開、?follow=pangolin 直接跟隨、?night=dark 全黑星空（截圖檢查用；正式版不理會）
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const q = new URLSearchParams(location.search);
    if (q.get('ui') === 'open') store.set({ expanded: true });
    const f = q.get('follow') as AnimalKey | null;
    if (f && f in FAUNA) store.set({ follow: f });
    if (q.get('night') === 'dark') store.set({ nightMode: 'dark' });
    const mood = q.get('mood');
    if (mood === 'golden' || mood === 'twilight') { store.set({ sunsetMood: mood }); live.moodMix = mood === 'twilight' ? 1 : 0; }
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') store.set({ expanded: false }); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // 焦點管理：用鍵盤展開時焦點移到「收合」鈕；收合時（焦點原本在面板裡）回到動態島本身，鍵盤操作不會迷路
  // 手機上展開面板幾乎蓋住整個畫面（2026-12-11 回饋）：直式最多佔半個螢幕（上面那行 portrait:max-h），
  // 而且一碰地圖（3D 畫布）就自動收起，不用找關閉鈕
  useEffect(() => {
    if (!expanded) return;
    const onDown = (e: PointerEvent) => {
      if (e.target instanceof HTMLCanvasElement) store.set({ expanded: false });
    };
    window.addEventListener('pointerdown', onDown, true);
    return () => window.removeEventListener('pointerdown', onDown, true);
  }, [expanded]);
  const wasExpanded = useRef(expanded);
  useEffect(() => {
    if (expanded === wasExpanded.current) return;
    wasExpanded.current = expanded;
    const inside = pillRef.current?.contains(document.activeElement) ?? false;
    if (expanded && inside) closeRef.current?.focus({ preventScroll: true });
    else if (!expanded && inside) pillRef.current?.focus({ preventScroll: true });
  }, [expanded]);

  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-col items-center px-3 pt-3">
      {/* 展開／收起（2026-12-08 使用者錄影：收起時會縮成一團怪形狀）：不再用 layout 縮放整塊（超大圓角在縮放時會變成橢圓），
          寬度固定、只有面板高度在動，圓角另外平滑過渡 */}
      <motion.div
        initial={false}
        animate={{ borderRadius: expanded ? 28 : follow ? 22 : 24 }}
        transition={SPRING}
        onClick={expanded ? undefined : toggle}
        ref={pillRef}
        role={expanded ? 'dialog' : 'button'}
        aria-modal={expanded ? false : undefined}
        aria-expanded={expanded ? undefined : false}
        aria-label={expanded ? '控制面板' : '展開控制面板'}
        tabIndex={expanded ? -1 : 0}
        onPointerEnter={() => setHold(true)}
        onPointerLeave={() => setHold(false)}
        onFocus={() => setHold(true)}
        onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setHold(false); }}
        onKeyDown={(e) => { if (!expanded && !e.nativeEvent.isComposing && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); toggle(); } }}
        className={`pointer-events-auto overflow-hidden ${expanded && LITE ? 'bg-[#0d0f12]' : 'bg-black/90'} text-white shadow-[0_10px_40px_rgba(0,0,0,0.45)] ring-1 ring-white/10 ${LITE ? "" : "backdrop-blur-xl"} ${
          expanded ? 'cursor-default' : 'cursor-pointer'
        } w-[min(94vw,480px)]`}
      >
        {/* 收合列（展開時也留在最上面） */}
        <div className="flex items-center gap-2.5 px-3 py-2">
          <img src={EMBLEM} alt="暨大校徽" className="h-8 w-8 shrink-0 rounded-full bg-white object-contain p-0.5" draggable={false} />
          <div className="min-w-0 flex-1">
            <div className="truncate text-[0.8125rem] font-medium leading-tight">國立暨南國際大學</div>
            <AnimatePresence mode="wait" initial={false}>
              {anniv && !expanded ? (
                <motion.div key="anniv" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.25 }} className="truncate text-[0.6875rem] text-pink-300">
                  🎂 10/07 暨大校慶紀念日
                </motion.div>
              ) : spotting && !expanded ? (
                <motion.div key={`spot-${spotting}`} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.25 }} className="truncate text-[0.6875rem] text-emerald-300">
                  🐾 發現{FAUNA[spotting].short}出沒
                </motion.div>
              ) : (
                <motion.div key="campus" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.25 }} className="truncate text-[0.6875rem] text-white/55">
                  微縮積木浮空島
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          <span className="text-lg leading-none" aria-label="天氣">{weatherIcon(weather, hour)}</span>
          <div className="text-right">
            <div className="font-mono text-[0.9375rem] font-semibold tabular-nums leading-tight">{hhmm(hour)}</div>
            <div className="text-[0.625rem] leading-tight text-amber-300/90">{mmdd(month, day)} {phaseOf(hour)}</div>
          </div>
          {/* 全景視角／找回島嶼（2026-12-09 使用者）：收合、展開都看得到 */}
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); home(); }}
            onKeyDown={(e) => e.stopPropagation()}
            aria-label="全景視角，找回島嶼"
            title="全景視角／找回島嶼（解除跟隨、鏡頭回到全島）"
            className="ml-0.5 flex h-8 shrink-0 items-center gap-1 rounded-full bg-sky-400/90 px-2.5 text-[0.75rem] font-medium text-black hover:bg-sky-300 focus-visible:outline-2 focus-visible:outline-white/70"
          >🧭<span className="hidden min-[380px]:inline">全景</span></button>
          {expanded && (
            <button ref={closeRef} type="button" onClick={toggle} aria-label="收合" className="ml-1 flex h-7 w-7 items-center justify-center rounded-full bg-white/10 text-sm hover:bg-white/20">✕</button>
          )}
        </div>

        {/* 校園作息廣播（3 秒） */}
        <AnimatePresence initial={false}>
          {notice && (
            <motion.div key={notice} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={SPRING} className="overflow-hidden" role="status" aria-live="polite">
              <div className="px-4 pb-2.5 text-center text-[0.75rem] leading-snug text-amber-200">{notice}</div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* 跟隨動物時（面板收起、不擋住畫面中央的動物）：動態島裡顯示這隻動物的簡短生態介紹 */}
        <AnimatePresence initial={false}>
          {!expanded && follow && (
            <motion.div key={`mini-${follow}`} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={SPRING} className="overflow-hidden">
              <div className="px-4 pb-3 text-[0.75rem] leading-relaxed text-white/80">
                <div className="mb-0.5 flex items-center gap-2">
                  <span className="font-semibold text-emerald-300"><AnimalIcon k={follow} /> 跟隨中：{FAUNA[follow].name}</span>
                  <span className="text-[0.625rem] text-white/45">{FAUNA[follow].when}</span>
                </div>
                <p className="line-clamp-3">{FAUNA[follow].intro}</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence initial={false}>
          {expanded && (
            <motion.div
              key="panel"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto', transition: { height: SPRING, opacity: { duration: 0.22, delay: 0.06 } } }}
              exit={{ opacity: 0, height: 0, transition: { height: { type: 'spring', stiffness: 420, damping: 40 }, opacity: { duration: 0.12 } } }}
              className="max-h-[calc(100dvh-96px)] overflow-y-auto overscroll-contain portrait:max-h-[min(calc(100dvh-96px),52dvh)] [mask-image:linear-gradient(to_bottom,#000_calc(100%-28px),transparent)]"
            >
              <div className="space-y-4 px-4 pb-8 pt-1">
                {/* 生態雷達放在最上面（2026-12-08 使用者：手機上好像沒有動物介紹 → 原本要往下捲才看得到，不在場的動物也點不開） */}
                <Section title="生態雷達（點動物看介紹；出沒中的會鏡頭跟隨）">
                  {FAUNA_GROUPS.map((gr) => (
                    <div key={gr.key} className="flex w-full flex-wrap items-center gap-1.5">
                      <span className="w-full text-[0.6875rem] text-white/45">{gr.label}</span>
                      {FAUNA_ORDER.filter((k) => FAUNA[k].group === gr.key).map((k) => {
                    const here = present.includes(k);
                    const sel = follow === k || (!follow && info === k);
                    return (
                      <button
                        key={k}
                        type="button"
                        aria-pressed={sel}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (here) { setInfo(null); store.set({ follow: follow === k ? null : k, expanded: follow === k }); }
                          else setInfo(info === k ? null : k);
                        }}
                        title={here ? `跟隨${FAUNA[k].name}` : `${FAUNA[k].name}現在不在（${FAUNA[k].when}），點了看介紹`}
                        className={`flex items-center gap-1 rounded-full px-3 py-1.5 text-[0.8125rem] leading-none transition-colors focus-visible:outline-2 focus-visible:outline-white/70 ${
                          sel ? 'bg-emerald-400 text-black' : here ? 'bg-white/10 text-white hover:bg-white/20' : 'bg-white/5 text-white/50 hover:bg-white/10'
                        } ${spotting === k && !sel ? 'ring-1 ring-emerald-300/80' : ''}`}
                      >
                        <AnimalIcon k={k} /> {FAUNA[k].name}
                        {here && <span className="ml-0.5 inline-block h-1.5 w-1.5 rounded-full bg-emerald-300" aria-label="出沒中" />}
                      </button>
                    );
                  })}
                      {/* 介紹就接在這一類的下面：清單很長，放在最底下會看不到 */}
                      <AnimatePresence initial={false}>
                        {shown && FAUNA[shown].group === gr.key && (
                          <motion.div key={`intro-${shown}`} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={SPRING} className="w-full overflow-hidden">
                            <div className="rounded-2xl bg-white/8 p-3 text-[0.8125rem] leading-relaxed text-white/85 ring-1 ring-white/10">
                              <div className="mb-1 flex items-center gap-2">
                                <span className="font-semibold text-white"><AnimalIcon k={shown} /> {FAUNA[shown].name}</span>
                                <span className="rounded-full bg-white/10 px-2 py-0.5 text-[0.625rem] text-white/70">{FAUNA[shown].tag}</span>
                                <span className="ml-auto text-[0.6875rem] text-white/50">{FAUNA[shown].when}</span>
                              </div>
                              {FAUNA[shown].intro}
                              <div className="mt-1.5 text-[0.6875rem] text-white/55">模型照真實大小：約 {sizeText(FAUNA[shown].size)}　・　{FAUNA[shown].seen}</div>
                              {!present.includes(shown) && (
                                <div className="mt-1.5 text-[0.75rem] text-amber-200/90">🕒 牠現在不在，出沒時間：{FAUNA[shown].when}。把時間調到這個時段，就能讓鏡頭跟隨牠。</div>
                              )}
                              {shown === 'pangolin' && follow === 'pangolin' && (
                                <div className="mt-2">
                                  <Chip onClick={() => store.set((s) => ({ pangolinRoll: s.pangolinRoll + 1 }))}>🌀 讓牠捲成球</Chip>
                                </div>
                              )}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  ))}
                </Section>
                <Section title="時段">
                  {PRESETS.map((p) => (
                    <Chip key={p.label} on={!playing && Math.abs(target - p.hour) < 0.01} onClick={() => setHour(p.hour)}>{p.icon} {p.label}</Chip>
                  ))}
                </Section>
                <div className="flex items-center gap-3">
                  <input
                    type="range" min={0} max={23.99} step={0.05} value={target}
                    onChange={(e) => setHour(Number(e.target.value))}
                    aria-label="時間"
                    aria-valuetext={`${hhmm(target)} ${phaseOf(target)}`}
                    className="time-range flex-1"
                    style={{ background: sliderBg }}
                  />
                  <Chip on={playing} onClick={() => store.set((s) => ({ playing: !s.playing }))} title="時間自動流動">{playing ? '⏸ 暫停' : '▶ 播放'}</Chip>
                </div>

                <Section title={`日期（播放時過午夜自動換日）・今晚月相 ${moon.icon} ${moon.name}`}>
                  <Chip onClick={() => shiftDay(-1)} title="前一天">◀</Chip>
                  <span className="flex items-center rounded-full bg-white/10 px-3 py-1.5 font-mono text-[0.8125rem] tabular-nums leading-none">{mmdd(month, day)}</span>
                  <Chip onClick={() => shiftDay(1)} title="後一天">▶</Chip>
                  <Chip onClick={() => store.set(todayTW())} title="回到今天">📅 今天</Chip>
                  <Chip on={anniv} onClick={anniversary} title="跳到 10/07 早上 10:00，看圖書館前的慶祝">🎂 10/07 校慶紀念日</Chip>
                  {anniv && <Chip onClick={() => setHour(19)} title="19:00～20:30 圖書館頂樓、行政大樓後方放煙火">🎆 19:00 煙火</Chip>}
                </Section>

                <Section title="傍晚晚霞（每天中午 12:00 重新隨機）">
                  {MOODS.map((m) => <Chip key={m.key} on={sunsetMood === m.key} onClick={() => store.set({ sunsetMood: m.key })}>{m.icon} {m.label}</Chip>)}
                  <Chip onClick={() => store.set({ sunsetMood: Math.random() < 0.5 ? 'golden' : 'twilight' })} title="隨機抽一種">🎲 隨機</Chip>
                </Section>

                <Section title="夜晚模式（天黑後生效）">
                  {NIGHT_MODES.map((m) => <Chip key={m.key} on={nightMode === m.key} onClick={() => store.set({ nightMode: m.key })}>{m.icon} {m.label}</Chip>)}
                </Section>

                <Section title="地標導覽">
                  {LANDMARKS.map((l) => <Chip key={l.key} onClick={() => fly(l.key)}>{l.icon} {l.label}</Chip>)}
                </Section>

                <Section title="效果">
                  <Chip on={petals} onClick={() => store.set((s) => ({ petals: !s.petals }))}>🌸 飄落櫻花 {petals ? '開' : '關'}</Chip>
                </Section>
                <LabelPicker />
                <Section title="天氣">
                  {WEATHERS.map((w) => <Chip key={w.key} on={weather === w.key} onClick={() => store.set({ weather: w.key })}>{w.icon} {w.label}</Chip>)}
                </Section>
                <div className="flex items-center justify-between text-[0.6875rem] text-white/45">
                  <span>效能：上限 60 FPS，低於 45 自動降低畫質</span>
                  <span className={`font-mono tabular-nums ${fps >= 45 ? 'text-emerald-300/80' : 'text-amber-300'}`}>{Math.round(fps)} FPS・畫質 {['高', '中', '低', '省電'][quality] ?? quality}</span>
                </div>
                <Section title="季節">
                  {SEASONS.map((x) => <Chip key={x.key} on={season === x.key} onClick={() => store.set({ season: x.key })}>{x.icon} {x.label}</Chip>)}
                </Section>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      <EcoCard />
    </div>
  );
}
