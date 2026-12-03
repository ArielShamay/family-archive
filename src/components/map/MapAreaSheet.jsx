import { Images, X } from "lucide-react";
import { Image } from "@/components/ui/image";

// The albums that sit in one area of the map, opened by tapping a cluster.
export default function MapAreaSheet({ albums, onPick, onClose }) {
  return (
    <div className="rounded-3xl border border-border/70 bg-card p-4 shadow-glass">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-display text-[18px] font-semibold leading-tight">אלבומים באזור הזה</p>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            {albums.length === 1 ? "אלבום אחד במקום הזה" : `${albums.length} אלבומים במקום הזה`}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="סגירת רשימת האזור"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:bg-secondary"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <ul className="mt-3 max-h-[42vh] space-y-1 overflow-y-auto lg:max-h-[calc(100vh-420px)]">
        {albums.map((album) => (
          <li key={album.id}>
            <button
              type="button"
              onClick={() => onPick(album.id)}
              className="flex w-full items-center gap-3 rounded-2xl p-1.5 text-right transition-colors hover:bg-secondary"
            >
              <span className="h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-secondary">
                {album.cover_url ? (
                  <Image src={album.cover_url} alt="" className="h-full w-full object-cover" />
                ) : (
                  <span className="flex h-full w-full items-center justify-center text-muted-foreground">
                    <Images className="h-4 w-4" />
                  </span>
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-medium leading-tight">{album.name}</span>
                <span className="mt-0.5 block truncate text-[12px] text-muted-foreground">
                  {[album.place_name, album.count ? `${album.count} תמונות` : null].filter(Boolean).join(" · ") || "אלבום"}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}