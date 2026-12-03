import { MapPin } from "lucide-react";

// At most five results, in a list that never covers more than ~40% of the map.
export default function MapSearchResults({ search }) {
  const { open, q, busy, error, found, pickAlbum, pickPlace } = search;
  if (!open || q.trim().length < 2) return null;
  const empty = !found.results.length && !found.albums.length;
  const down = !busy && (error || found.unavailable);
  return (
    <div
      id="map-search-results"
      className="absolute z-30 mt-2 max-h-[min(40vh,300px)] w-full overflow-y-auto overscroll-contain rounded-xl border bg-card shadow-float"
      aria-label="תוצאות חיפוש"
    >
      {found.albums.length > 0 && (
        <div className="py-1">
          <div className="px-3 py-1 text-xs text-muted-foreground">אלבומים</div>
          {found.albums.slice(0, 3).map((album) => (
            <button key={album.id} type="button" onClick={() => pickAlbum(album)} className="flex w-full items-center gap-2 px-3 py-2 text-right hover:bg-secondary">
              <span className="truncate">{album.name}</span>
              <span className="truncate text-sm text-muted-foreground">{album.place_name}</span>
            </button>
          ))}
        </div>
      )}
      {found.results.length > 0 && (
        <div className="border-t py-1">
          <div className="px-3 py-1 text-xs text-muted-foreground">מקומות</div>
          {found.results.slice(0, 5).map((place) => (
            <button key={place.id} type="button" onClick={() => pickPlace(place)} className="flex w-full items-start gap-2 px-3 py-2 text-right hover:bg-secondary">
              <MapPin className="mt-1 h-4 w-4 shrink-0 text-primary" />
              <span className="min-w-0">
                <span className="block truncate">{place.name}</span>
                <span className="block truncate text-sm text-muted-foreground">{place.detail}</span>
              </span>
            </button>
          ))}
        </div>
      )}
      <div role="status" aria-live="polite">
        {busy && <p className="px-3 py-3 text-sm text-muted-foreground">מחפש מקומות…</p>}
        {down && (
          <div className="flex items-center justify-between gap-2 px-3 py-2">
            <p className="text-sm text-destructive">שירות חיפוש המקומות אינו זמין כרגע.</p>
            <button
              type="button"
              onClick={search.retry}
              className="h-9 shrink-0 rounded-full bg-secondary px-3 text-sm font-medium"
            >
              נסה שוב
            </button>
          </div>
        )}
        {!busy && !down && empty && <p className="px-3 py-3 text-sm text-muted-foreground">לא נמצאו תוצאות</p>}
      </div>
    </div>
  );
}