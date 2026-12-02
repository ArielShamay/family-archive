import { Link } from "@tanstack/react-router";
import { Lock, Images } from "lucide-react";

export function yearsRange(start, end) {
  if (!start) return "";
  const a = String(start).slice(0, 4);
  const b = end ? String(end).slice(0, 4) : a;
  return a === b ? a : `${a}–${b}`;
}

export default function AlbumCard({ album, coverUrl, placeholder }) {
  const locked = (album.effective_visibility || album.visibility) !== "family";
  return (
    <Link to="/albums/$albumId" params={{ albumId: album.id }} className="group block">
      <div
        className="relative aspect-[4/3] overflow-hidden rounded-lg bg-secondary bg-cover bg-center"
        style={placeholder ? { backgroundImage: `url(${placeholder})` } : undefined}
      >
        {coverUrl ? (
          <img
            src={coverUrl}
            alt={album.name}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-200 ease-out group-hover:scale-[1.03]"
          />
        ) : (
          !placeholder && (
            <div className="h-full w-full flex items-center justify-center text-muted-foreground">
              <Images className="h-10 w-10" />
            </div>
          )
        )}
        {locked && (
          <span className="absolute top-2 left-2 h-8 w-8 rounded-full bg-card/90 flex items-center justify-center" aria-label="פרטי">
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