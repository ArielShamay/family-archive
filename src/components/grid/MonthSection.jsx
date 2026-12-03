import { monthLabel } from "@/lib/format";
import { estimateRows } from "@/lib/justify";
import PhotoTile from "@/components/grid/PhotoTile";

export const HEADER = 48;
const GAP = 4;

function inRange(y, h, relTop, span) {
  return y < relTop + span * 2 && y + h > relTop - span;
}

export default function MonthSection({ sec, width, rowH, view, selected, tileProps }) {
  const span = view.bottom - view.top;
  const relTop = view.top - sec.top - HEADER;

  let body;
  if (sec.lay) {
    body = sec.lay.rows
      .filter((r) => inRange(r.y, r.h, relTop, span))
      .flatMap((r) =>
        r.tiles.map((t) => (
          <PhotoTile
            key={t.item.id}
            item={t.item}
            style={{ top: r.y, right: t.x, width: t.w, height: r.h }}
            selected={selected.has(t.item.id)}
            {...tileProps}
          />
        )),
      );
  } else {
    // Skeleton in the estimated shape of the month until its photos arrive.
    const { perRow, rows } = estimateRows(sec.count, width, rowH, GAP);
    const w = (width - GAP * (perRow - 1)) / perRow;
    body = [];
    for (let r = 0; r < rows; r++) {
      const y = r * (rowH + GAP);
      if (!inRange(y, rowH, relTop, span)) continue;
      for (let c = 0; c < Math.min(perRow, sec.count - r * perRow); c++) {
        body.push(<div key={`${r}-${c}`} className="absolute bg-secondary animate-pulse" style={{ top: y, right: c * (w + GAP), width: w, height: rowH }} />);
      }
    }
  }

  return (
    <section className="absolute inset-x-0" style={{ top: sec.top, height: sec.h }}>
      <h2 className="chrome sticky top-14 lg:top-0 z-10 h-12 flex items-center gap-2 border-b border-border/40 font-heading font-bold text-lg">
        {monthLabel(sec.key)}
        <span className="text-sm font-normal text-muted-foreground">{sec.count}</span>
      </h2>
      <div className="absolute inset-x-0 bottom-0" style={{ top: HEADER }}>
        {body}
      </div>
    </section>
  );
}