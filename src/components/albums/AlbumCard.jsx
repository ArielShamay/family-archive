import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Lock, Images } from "lucide-react";
import { useSignedUrl } from "@/lib/signedUrls";
import { hashToDataUrl } from "@/lib/thumbhashUrl";
import { cn } from "@/lib/utils";

export function yearsRange(start, end) {
  if (!start) return "";
  const a = String(start).slice(0, 4);
  const b = end ? String(end).slice(0, 4) : a;
  return a === b ? a : `${a}–${b}`;
}

export default function AlbumCard({ album, className }) {
  const url = useSignedUrl(album.cover_media_id || album.auto_cover_media_id, "thumb");
  const ph = hashToDataUrl(album.cover_thumbhash);
  const [loaded, setLoaded] = useState(false);
  const locked = (album.effective_visibility || album.visibility) !== "family";
  return (
    <Link to="/albums/$albumId" params={{ albumId: album.id }} className={cn("group block", className)}>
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
        {locked && (
          <span className="absolute top-2 left-2 h-8 w-8 rounded-full bg-card/90 flex items-center justify-center" title="לא גלוי לכל המשפחה">
            <Lock className="h-4 w-4" />
          </span>
        )}
      </div>
      <div className="pt-2 px-1">
        <h3 className="font-heading font-bold text-[17px] leading-snug truncate">{album.name}</h3>
        <p className="text-sm text-muted-foreground">
          {[yearsRange(album.date_start, album.date_end), `${album.photo_count || 0} תמונות`].filter(Boolean).join(" · ")}
        </p>
      </div>
    </Link>
  );
}