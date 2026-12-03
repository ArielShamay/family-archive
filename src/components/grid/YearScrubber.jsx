import { useMemo, useRef, useState } from "react";
import { monthLabel } from "@/lib/format";
import { cn } from "@/lib/utils";

// Fast-scroll track: drag (or tap) anywhere to jump through the years instantly.
export default function YearScrubber({ layout, total, containerRef, viewTop }) {
  const track = useRef(null);
  const [drag, setDrag] = useState(null);
  const years = useMemo(() => {
    const seen = new Map();
    for (const l of layout) {
      const y = l.key.slice(0, 4);
      if (!seen.has(y)) seen.set(y, l.top / total);
    }
    let last = -1;
    return [...seen].filter(([, f]) => (f - last >= 0.06 ? ((last = f), true) : false));
  }, [layout, total]);

  const jump = (clientY) => {
    const r = track.current.getBoundingClientRect();
    const f = Math.min(1, Math.max(0, (clientY - r.top) / r.height));
    const base = containerRef.current.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: base + f * total - 64 });
    const sec = [...layout].reverse().find((l) => l.top <= f * total) || layout[0];
    setDrag({ f, label: sec ? monthLabel(sec.key) : "" });
  };

  const thumb = Math.min(1, Math.max(0, viewTop / total));
  return (
    <div
      ref={track}
      className="group fixed left-0 top-28 bottom-[calc(var(--tabs-h)+16px)] lg:top-16 lg:bottom-10 w-12 z-20 touch-none select-none cursor-pointer"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        jump(e.clientY);
      }}
      onPointerMove={(e) => drag && jump(e.clientY)}
      onPointerUp={() => setDrag(null)}
      onPointerCancel={() => setDrag(null)}
      aria-label="גלילה מהירה לפי שנים"
    >
      {years.map(([year, f]) => (
        <span
          key={year}
          className={cn(
            "absolute left-2 -translate-y-1/2 rounded-sm bg-card/95 px-1.5 text-xs font-medium shadow-float transition-opacity duration-150",
            drag ? "opacity-100" : "opacity-0 [@media(hover:hover)]:group-hover:opacity-100",
          )}
          style={{ top: `${f * 100}%` }}
        >
          {year}
        </span>
      ))}
      <span className="absolute left-1 h-10 w-2 -translate-y-1/2 rounded-full bg-primary/80" style={{ top: `${(drag ? drag.f : thumb) * 100}%` }} />
      {drag && (
        <span
          className="absolute left-14 -translate-y-1/2 whitespace-nowrap rounded-md bg-foreground px-3 py-1.5 text-background font-medium shadow-float"
          style={{ top: `${drag.f * 100}%` }}
        >
          {drag.label}
        </span>
      )}
    </div>
  );
}