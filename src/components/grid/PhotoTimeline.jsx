import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { justify, estimateHeight } from "@/lib/justify";
import MonthSection, { HEADER } from "@/components/grid/MonthSection";
import YearScrubber from "@/components/grid/YearScrubber";

const SECTION_GAP = 12;

// Virtualized month-by-month justified grid: only sections and rows near the viewport are in the DOM.
export default function PhotoTimeline({ sections, ensure, selected, tileProps }) {
  const ref = useRef(null);
  const [width, setWidth] = useState(0);
  const [view, setView] = useState({ top: 0, bottom: 900 });

  useLayoutEffect(() => {
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const r = ref.current?.getBoundingClientRect();
      if (r) setView({ top: -r.top, bottom: -r.top + window.innerHeight });
    };
    const on = () => (raf ||= requestAnimationFrame(update));
    update();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => {
      window.removeEventListener("scroll", on);
      window.removeEventListener("resize", on);
      cancelAnimationFrame(raf);
    };
  }, []);

  const rowH = width < 640 ? 120 : 180;
  const layout = useMemo(() => {
    const w = width || 360;
    let top = 0;
    return sections.map((s) => {
      const lay = s.items && width ? justify(s.items, w, rowH, 4) : null;
      const h = HEADER + (lay ? lay.height : estimateHeight(s.count, w, rowH));
      const out = { ...s, top, h, lay };
      top += h + SECTION_GAP;
      return out;
    });
  }, [sections, width, rowH]);
  const total = layout.length ? layout.at(-1).top + layout.at(-1).h : 0;

  // Keep what's on screen still when sections above it get their real height.
  const prev = useRef(null);
  useLayoutEffect(() => {
    const p = prev.current;
    prev.current = { layout, width };
    if (!p || p.width !== width || !ref.current) return;
    const viewTop = -ref.current.getBoundingClientRect().top;
    if (viewTop <= 0) return;
    const anchor = p.layout.find((l) => l.top + l.h > viewTop);
    const now = anchor && layout.find((l) => l.key === anchor.key);
    if (now && now.top !== anchor.top) window.scrollBy(0, now.top - anchor.top);
  }, [layout, width]);

  const span = view.bottom - view.top;
  const visible = layout.filter((l) => l.top < view.bottom + span * 1.5 && l.top + l.h > view.top - span);
  useEffect(() => {
    visible.forEach((v) => ensure(v.key));
  });

  return (
    <div ref={ref} className="relative" style={{ height: total }}>
      {visible.map((sec) => (
        <MonthSection key={sec.key} sec={sec} width={width || 360} rowH={rowH} view={view} selected={selected} tileProps={tileProps} />
      ))}
      {total > 2500 && <YearScrubber layout={layout} total={total} containerRef={ref} viewTop={view.top} />}
    </div>
  );
}