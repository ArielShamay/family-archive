import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Maximize2, Minus, Plus } from "lucide-react";
import MediaThumb from "@/components/media/MediaThumb";

const CARD_W = 150;
const CARD_H = 138;
const GAP_X = 28;
const GAP_Y = 92;

const years = (p) => {
  const b = p.birth_date ? String(p.birth_date).slice(0, 4) : "";
  const d = p.death_date ? String(p.death_date).slice(0, 4) : "";
  if (!b && !d) return "";
  return `${b || "?"}–${d || ""}`.replace(/–$/, "");
};

function buildLayout(persons, relationships) {
  const level = new Map(persons.map((p) => [p.id, 0]));
  const parentRels = relationships.filter((r) => r.type === "parent" && level.has(r.person_a) && level.has(r.person_b));
  for (let round = 0; round < 40; round += 1) {
    let changed = false;
    for (const r of parentRels) {
      const want = Math.min(39, level.get(r.person_a) + 1);
      if (level.get(r.person_b) < want) {
        level.set(r.person_b, want);
        changed = true;
      }
    }
    if (!changed) break;
  }

  const groups = new Map();
  for (const p of persons) {
    const l = level.get(p.id) || 0;
    if (!groups.has(l)) groups.set(l, []);
    groups.get(l).push(p);
  }
  const pos = new Map();
  let width = 0;
  let height = 0;
  for (const [l, list] of [...groups.entries()].sort((a, b) => a[0] - b[0])) {
    const sorted = [...list].sort((a, b) => {
      const ab = a.birth_date || "9999";
      const bb = b.birth_date || "9999";
      return ab === bb ? a.name.localeCompare(b.name, "he") : ab < bb ? -1 : 1;
    });
    sorted.forEach((p, i) => {
      const x = i * (CARD_W + GAP_X);
      const y = l * (CARD_H + GAP_Y);
      pos.set(p.id, { x, y });
      width = Math.max(width, x + CARD_W);
      height = Math.max(height, y + CARD_H);
    });
  }

  const edges = [];
  for (const r of parentRels) {
    const a = pos.get(r.person_a);
    const b = pos.get(r.person_b);
    if (!a || !b) continue;
    const x1 = a.x + CARD_W / 2;
    const y1 = a.y + CARD_H;
    const x2 = b.x + CARD_W / 2;
    const y2 = b.y;
    const mid = (y1 + y2) / 2;
    edges.push(`M ${x1} ${y1} C ${x1} ${mid}, ${x2} ${mid}, ${x2} ${y2}`);
  }
  return { pos, edges, width: width + 40, height: height + 40 };
}

export default function TreeCanvas({ persons, relationships }) {
  const { pos, edges, width, height } = useMemo(() => buildLayout(persons, relationships), [persons, relationships]);
  const [view, setView] = useState({ k: 1, x: 0, y: 0 });
  const surface = useRef(null);
  const pointers = useRef(new Map());
  const drag = useRef(null);
  const pinch = useRef(null);

  const clampK = (k) => Math.min(2.5, Math.max(0.3, k));

  function zoomAt(factor, cx, cy) {
    setView((v) => {
      const k = clampK(v.k * factor);
      const ratio = k / v.k;
      return { k, x: cx - (cx - v.x) * ratio, y: cy - (cy - v.y) * ratio };
    });
  }

  function onPointerDown(e) {
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 1) drag.current = { px: e.clientX, py: e.clientY, x: view.x, y: view.y };
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinch.current = { dist: Math.hypot(a.x - b.x, a.y - b.y), k: view.k, x: view.x, y: view.y };
      drag.current = null;
    }
  }

  function onPointerMove(e) {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2 && pinch.current) {
      const [a, b] = [...pointers.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      const k = clampK((pinch.current.k * dist) / (pinch.current.dist || dist));
      setView({ k, x: pinch.current.x, y: pinch.current.y });
      return;
    }
    if (drag.current) {
      setView((v) => ({ ...v, x: drag.current.x + (e.clientX - drag.current.px), y: drag.current.y + (e.clientY - drag.current.py) }));
    }
  }

  function onPointerUp(e) {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
    if (pointers.current.size === 0) drag.current = null;
  }

  // Wheel must be a native non-passive listener so the page itself does not scroll.
  useEffect(() => {
    const el = surface.current;
    if (!el) return undefined;
    const handler = (e) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      zoomAt(e.deltaY < 0 ? 1.12 : 0.89, e.clientX - r.left, e.clientY - r.top);
    };
    el.addEventListener("wheel", handler, { passive: false });
    return () => el.removeEventListener("wheel", handler);
  }, []);

  const btn = "flex h-11 w-11 items-center justify-center rounded-[10px] border border-border/60 bg-card hover:bg-secondary";

  return (
    <div
      ref={surface}
      className="relative h-[70vh] touch-none overflow-hidden rounded-lg border bg-secondary/50"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      style={{ cursor: "grab" }}
    >
      <div className="absolute" style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})`, transformOrigin: "0 0" }}>
        <svg width={width} height={height} className="pointer-events-none absolute inset-0">
          {edges.map((d, i) => <path key={i} d={d} fill="none" stroke="hsl(var(--border))" strokeWidth={2} />)}
        </svg>
        {persons.map((p) => {
          const at = pos.get(p.id);
          if (!at) return null;
          return (
            <Link
              key={p.id}
              to="/people/$personId"
              params={{ personId: p.id }}
              draggable={false}
              className="absolute flex flex-col items-center gap-1 rounded-lg border bg-card p-2 text-center shadow-sm transition-shadow hover:shadow-float"
              style={{ left: at.x, top: at.y, width: CARD_W, height: CARD_H }}
            >
              <MediaThumb item={{ id: p.profile_media_id }} className="h-16 w-16 rounded-full" />
              <span className="line-clamp-2 text-[15px] font-medium leading-tight">{p.name}</span>
              <span className="text-[13px] text-muted-foreground">{years(p)}</span>
            </Link>
          );
        })}
      </div>

      <div className="absolute bottom-3 left-3 flex flex-col gap-2" dir="ltr">
        <button type="button" className={btn} onClick={() => zoomAt(1.2, 200, 200)} aria-label="הגדלה"><Plus className="h-4 w-4" /></button>
        <button type="button" className={btn} onClick={() => zoomAt(0.83, 200, 200)} aria-label="הקטנה"><Minus className="h-4 w-4" /></button>
        <button type="button" className={btn} onClick={() => setView({ k: 1, x: 0, y: 0 })} aria-label="איפוס תצוגה"><Maximize2 className="h-4 w-4" /></button>
      </div>
    </div>
  );
}