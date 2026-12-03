import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Images } from "lucide-react";
import { useSignedUrl } from "@/lib/signedUrls";
import { hashToDataUrl } from "@/lib/thumbhashUrl";
import { VisibilityLock } from "@/components/sharing/VisibilityInfo";
import { cn } from "@/lib/utils";

export function yearsRange(start, end) {
  if (!start) return "";
  const a = String(start).slice(0, 4);
  const b = end ? String(end).slice(0, 4) : a;
  return a === b ? a : `${a}–${b}`;
}

/**
 * meta comes from the server and is scoped to this viewer: the count only includes
 * photos they may see, and the cover is only set when they are allowed to open it.
 */
export default function AlbumCard({ album, meta, className }) {
  const url = useSignedUrl(meta?.cover_photo_id, "thumb");
  const ph = hashToDataUrl(meta?.cover_thumbhash);
  const [loaded, setLoaded] = useState(false);
  const visibility = album.effective_visibility || album.visibility;
  const locked = visibility !== "family";
  const count = meta?.count;
  const details = [yearsRange(album.date_start, album.date_end), count == null ? null : `${count} תמונות`]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className={cn("group relative", className)}>
      <Link
        to="/albums/$albumId"
        params={{ albumId: album.id }}
        className="block overflow-hidden rounded-2xl bg-card transition-opacity active:opacity-70"
      >
        <div className="relative aspect-[4/3] overflow-hidden bg-secondary">
          {ph && <img src={ph} alt="" className="absolute inset-0 h-full w-full object-cover" />}
          {url ? (
            <img
              src={url}
              alt={album.name}
              loading="lazy"
              decoding="async"
              onLoad={() => setLoaded(true)}
              className={cn(
                "absolute inset-0 h-full w-full object-cover transition-opacity duration-300",
                loaded ? "opacity-100" : "opacity-0",
              )}
            />
          ) : (
            !ph && (
              <div className="absolute inset-0 flex items-center justify-center text-muted-foreground">
                <Images className="h-9 w-9" strokeWidth={1.6} />
              </div>
            )
          )}
        </div>

        <div className="px-3 pb-2.5 pt-2">
          <h3 className="truncate text-[15px] font-semibold leading-tight">{album.name}</h3>
          {details && <p className="mt-0.5 truncate text-[13px] text-muted-foreground">{details}</p>}
        </div>
      </Link>

      {locked && (
        <VisibilityLock
          visibility={visibility}
          emails={album.effective_viewers || album.allowed_emails}
          title={album.name}
          tone="card"
          className="absolute left-2 top-2 z-10 h-8 w-8 justify-center rounded-full bg-black/35 text-white backdrop-blur-sm"
        />
      )}
    </div>
  );
}