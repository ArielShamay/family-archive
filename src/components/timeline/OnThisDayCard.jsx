import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarHeart, ChevronLeft } from "lucide-react";
import { onThisDay } from "@/lib/search-fns";
import MediaThumb from "@/components/media/MediaThumb";
import PhotoViewer from "@/components/viewer/PhotoViewer";

// "היום לפני X שנים": photos from today's date in earlier years, newest year first.
export default function OnThisDayCard() {
  const { data } = useQuery({ queryKey: ["on-this-day"], queryFn: () => onThisDay(), staleTime: 60 * 60 * 1000 });
  const [viewer, setViewer] = useState(null);
  const groups = data?.groups || [];
  if (!groups.length) return null;

  const flat = groups.flatMap((g) => g.items);
  const latest = groups[0];

  const neighbor = (item, dir) => {
    const i = flat.findIndex((m) => m.id === item.id);
    const next = flat[i + (dir === "next" ? 1 : -1)];
    return next || null;
  };

  return (
    <section className="mb-5 overflow-hidden rounded-lg border bg-card">
      <button
        type="button"
        onClick={() => setViewer({ item: latest.items[0], rect: null })}
        className="flex w-full items-center gap-2 px-4 pt-3 text-right"
      >
        <CalendarHeart className="h-5 w-5 text-primary" />
        <span className="flex-1">
          <span className="block font-heading font-bold text-[19px]">היום לפני {new Date().getFullYear() - latest.year} שנים</span>
          <span className="block text-sm text-muted-foreground">
            {flat.length} תמונות מ-{groups.map((g) => g.year).join(", ")}
          </span>
        </span>
        <ChevronLeft className="h-5 w-5 text-muted-foreground" />
      </button>
      <div className="no-scrollbar mt-3 flex gap-1.5 overflow-x-auto px-4 pb-4">
        {latest.items.slice(0, 8).map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setViewer({ item: m, rect: null })}
            className="h-20 w-20 shrink-0 overflow-hidden rounded-md focus-visible:outline-2 focus-visible:outline-primary"
            aria-label={m.caption || "תמונה מהיום הזה"}
          >
            <MediaThumb item={m} className="h-full w-full" />
          </button>
        ))}
      </div>
      {viewer && (
        <PhotoViewer
          start={viewer}
          neighbor={neighbor}
          canEditItem={() => false}
          canSetCover={false}
          onClose={() => setViewer(null)}
          onAction={() => {}}
        />
      )}
    </section>
  );
}