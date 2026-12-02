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

  return (
    <div className={cn("group relative", className)}>
      <Link to="/albums/$albumId" params={{ albumId: album.id }} className="block">
        <div className="relative aspect-[4/3] overflow-hidden rounded-lg bg-secondary">
          {ph && <img src={ph} alt="" className="absolute inset-0 h-full w-full object-cover" />}
          {url ? (
            <img
              src={url}
              alt={album.name}
              loading="lazy"
              decoding="async"
              onLoad={() => setLoaded(true)}
              className={cn(
                "absolute inset-0 h-full w-full object-cover transition duration-200 ease-out group-hover:scale-[1.03]",
                loaded ? "opacity-100" : "opacity-0",
              )}
            />
          ) : (
            !ph && (
              <div className="absolute inset-0 flex items-center justify-center text-muted-foreground">
                <Images className="h-10 w-10" />
              </div>
            )
          )}
        </div>
        <div className="px-1 pt-2">
          <h3 className="truncate font-heading text-[17px] font-bold leading-snug">{album.name}</h3>
          <p className="text-sm text-muted-foreground">
            {[yearsRange(album.date_start, album.date_end), count == null ? null : `${count} תמונות`].filter(Boolean).join(" · ")}
          </p>
        </div>
      </Link>
      {locked && (
        <VisibilityLock
          visibility={visibility}
          emails={album.effective_viewers || album.allowed_emails}
          title={album.name}
          tone="card"
          className="absolute left-2 top-2 z-10 h-8 w-8 justify-center"
        />
      )}
    </div>
  );
}