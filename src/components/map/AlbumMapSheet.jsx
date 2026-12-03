import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronLeft, Folder, Images, MapPin, Play, X } from "lucide-react";
import { useSignedUrl } from "@/lib/signedUrls";
import { hashToDataUrl } from "@/lib/thumbhashUrl";
import { yearsRange } from "@/components/albums/AlbumCard";
import { useAlbumPhotos } from "@/lib/queries";
import PhotoViewer from "@/components/viewer/PhotoViewer";
import { Button } from "@/components/ui/button";

function Thumb({ item, onOpen }) {
  const url = useSignedUrl(item.id, "thumb");
  const ph = hashToDataUrl(item.thumbhash);
  return (
    <button
      type="button"
      onClick={(e) => onOpen(item, e.currentTarget.getBoundingClientRect())}
      className="relative aspect-square w-[68px] shrink-0 overflow-hidden rounded-md bg-secondary"
      aria-label={item.caption || item.original_name || "תמונה"}
    >
      {ph && <img src={ph} alt="" className="absolute inset-0 h-full w-full object-cover" />}
      {url && <img src={url} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />}
      {item.is_video && (
        <span className="absolute bottom-1 start-1 rounded bg-black/60 p-0.5 text-white">
          <Play className="h-3 w-3" />
        </span>
      )}
    </button>
  );
}

export default function AlbumMapSheet({ album, subAlbums = [], onClose }) {
  const { data: photos = [], isPending } = useAlbumPhotos(album?.id);
  const [viewer, setViewer] = useState(null);
  if (!album) return null;

  const years = yearsRange(album.date_start, album.date_end);
  const neighbor = (item, dir) => {
    const i = photos.findIndex((p) => p.id === item.id);
    const next = dir === "next" ? photos[i + 1] : photos[i - 1];
    return next || null;
  };

  return (
    <>
      <div className="rounded-lg border bg-card shadow-float">
        <div className="flex items-start gap-2 p-4 pb-2">
          <div className="min-w-0 flex-1">
            <h2 className="truncate font-heading text-[20px] font-bold">{album.name}</h2>
            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
              {album.place_name && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-4 w-4" />
                  {album.place_name}
                </span>
              )}
              {years && <span>{years}</span>}
              {album.count ? <span>{album.count} תמונות</span> : null}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md hover:bg-secondary"
            aria-label="סגירה"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="no-scrollbar flex gap-2 overflow-x-auto px-4 pb-3">
          {isPending && <div className="h-[68px] w-full animate-pulse rounded-md bg-secondary" />}
          {!isPending && photos.length === 0 && <p className="text-sm text-muted-foreground">אין כאן עדיין תמונות</p>}
          {photos.map((item) => (
            <Thumb key={item.id} item={item} onOpen={(it, rect) => setViewer({ item: it, rect })} />
          ))}
        </div>

        {subAlbums.length > 0 && (
          <div className="border-t px-4 py-3">
            <div className="mb-2 flex items-center gap-1 text-sm text-muted-foreground">
              <Folder className="h-4 w-4" />
              תתי-אלבומים
            </div>
            <ul className="space-y-1">
              {subAlbums.map((sub) => (
                <li key={sub.id}>
                  <Link
                    to="/albums/$albumId"
                    params={{ albumId: sub.id }}
                    className="flex min-h-10 items-center gap-2 rounded-md px-2 text-[15px] hover:bg-secondary"
                  >
                    <ChevronLeft className="h-4 w-4 text-muted-foreground" />
                    <span className="truncate">{sub.name}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="p-4 pt-2">
          <Button asChild className="h-12 w-full rounded-md text-[17px] [&_svg]:size-5">
            <Link to="/albums/$albumId" params={{ albumId: album.id }}>
              <Images />
              פתח אלבום
            </Link>
          </Button>
        </div>
      </div>

      {viewer && (
        <PhotoViewer
          start={viewer}
          neighbor={neighbor}
          album={album}
          canEditItem={() => false}
          canSetCover={false}
          onClose={() => setViewer(null)}
          onAction={() => {}}
        />
      )}
    </>
  );
}