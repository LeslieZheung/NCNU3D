// 右下角的地圖按鈕（2026-12-22）：羅盤（指北、點一下轉正）、2D／3D 切換、放大、縮小。
// 手機用手指捏合就好，只留羅盤與 2D／3D，不擋畫面。

import { useEffect, useRef, useState } from 'react';
import { LITE } from '../lib/config';
import { mapView } from '../world/mapView';

const BTN = 'pointer-events-auto grid h-11 w-11 place-items-center bg-white/95 text-slate-700 hover:bg-white active:bg-slate-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500';

export function MapButtons() {
  const needle = useRef<SVGSVGElement>(null);
  const [flat, setFlat] = useState(false);
  useEffect(() => {
    let raf = 0, last = NaN;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      if (needle.current && mapView.az !== last) {
        last = mapView.az;
        needle.current.style.transform = `rotate(${(last * 180) / Math.PI}deg)`;
      }
      setFlat(mapView.pol < 0.2);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <div className="pointer-events-none absolute right-3 z-20 flex flex-col items-center gap-2.5 bottom-[calc(1rem+env(safe-area-inset-bottom))]">
      <button type="button" className={`${BTN} rounded-full shadow-lg`} aria-label="轉正，北方朝上" title="轉正（N）" onClick={() => mapView.controls?.faceNorth()}>
        <svg ref={needle} viewBox="0 0 24 24" className="h-7 w-7" aria-hidden="true">
          <path d="M12 2.5 15.6 12H8.4Z" fill="#e5484d" />
          <path d="M12 21.5 8.4 12h7.2Z" fill="#b6bfcc" />
        </svg>
      </button>
      <button
        type="button"
        className={`${BTN} rounded-full text-sm font-semibold shadow-lg`}
        aria-label={flat ? '切換成立體視角' : '切換成正上方視角'}
        onClick={() => { const c = mapView.controls; if (c) c.flyTo({ x: c.target.x, y: c.target.y, z: c.target.z, dist: c.dist, az: c.az, pol: flat ? 0.95 : 0.02 }); }}
      >
        {flat ? '3D' : '2D'}
      </button>
      {!LITE && (
        <div className="flex flex-col overflow-hidden rounded-full shadow-lg">
          <button type="button" className={`${BTN} text-2xl leading-none`} aria-label="放大" title="放大（+）" onClick={() => mapView.controls?.zoomBy(0.6)}>+</button>
          <div className="h-px bg-slate-200" />
          <button type="button" className={`${BTN} text-2xl leading-none`} aria-label="縮小" title="縮小（-）" onClick={() => mapView.controls?.zoomBy(1 / 0.6)}>−</button>
        </div>
      )}
    </div>
  );
}
