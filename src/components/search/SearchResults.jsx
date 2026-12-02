import { Link } from "@tanstack/react-router";
import { Play } from "lucide-react";
import MediaThumb from "@/components/media/MediaThumb";

export default function SearchResults({ items, albums, onOpen }) {
  const groups = [];
  const byId = new Map();
  for (const m of items) {
    const id = m.album_id || "none";
    if (!byId.has(id)) {
      const group = { id, name: albums[id] || "ללא אלבום", items: [] };
      byId.set(id, group);
      groups.push(group);
    }
    byId.get(id).items.push(m);
  }

  return (
    <div className="space-y-7 pt-5">
      {groups.map((g) => (
        <section key={g.id}>
          <div className="mb-2 flex items-baseline gap-2">
            {g.id === "none" ? (
              <h2 className="font-heading font-bold text-[19px]">{g.name}</h2>
            ) : (
              <Link to="/albums/$albumId" params={{ albumId: g.id }} className="font-heading font-bold text-[19px] hover:text-primary">
                {g.name}
              </Link>
            )}
            <span className="text-sm text-muted-foreground">{g.items.length}</span>
          </div>
          <div className="grid grid-cols-3 gap-1 md:grid-cols-4 lg:grid-cols-6">
            {g.items.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={(e) => onOpen(m, e.currentTarget.getBoundingClientRect())}
                className="relative aspect-square overflow-hidden rounded-sm bg-secondary focus-visible:outline-2 focus-visible:outline-primary"
                aria-label={m.caption || m.ai_title || m.original_name || "תמונה"}
              >
                <MediaThumb item={m} className="h-full w-full" />
                {m.is_video && (
                  <span className="absolute bottom-1.5 left-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-white">
                    <Play className="h-3.5 w-3.5 fill-current" />
                  </span>
                )}
                {m.ai_title && (
                  <span className="absolute inset-x-0 bottom-0 line-clamp-2 bg-black/55 px-1.5 py-1 text-right text-[11px] leading-tight text-white">
                    {m.ai_title}
                  </span>
                )}
              </button>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}