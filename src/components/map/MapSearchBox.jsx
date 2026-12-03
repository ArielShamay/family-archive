import { Loader2, Search, X } from "lucide-react";
import useMapSearch from "@/hooks/useMapSearch";
import MapSearchResults from "@/components/map/MapSearchResults";

export default function MapSearchBox({ onPickAlbum, onPickPlace, centerRef }) {
  const search = useMapSearch({ onPickAlbum, onPickPlace, centerRef });
  return (
    <div className="relative" onKeyDown={(event) => { if (event.key === "Escape") search.dismiss(); }}>
      <form onSubmit={search.submit} role="search" className="flex items-center gap-2 rounded-xl border border-border/60 bg-card px-3 shadow-float">
        <button type="submit" className="flex h-10 w-7 shrink-0 items-center justify-center text-muted-foreground" aria-label="חיפוש במפה">
          <Search className="h-4 w-4" />
        </button>
        <input value={search.q} maxLength={80} autoComplete="off" enterKeyHint="search"
          onChange={(event) => search.type(event.target.value)} onFocus={search.focus}
          placeholder="חיפוש מקום או אלבום" aria-label="חיפוש מקום או אלבום"
          aria-expanded={search.open} aria-controls="map-search-results"
          className="h-11 min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-muted-foreground" />
        <span className="flex h-5 w-5 shrink-0 items-center justify-center">
          {search.busy && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
        </span>
        {search.q && <button type="button" onClick={search.clear} className="-me-2 flex h-9 w-9 shrink-0 items-center justify-center rounded-md hover:bg-secondary" aria-label="ניקוי החיפוש">
          <X className="h-4 w-4" />
        </button>}
      </form>
      <MapSearchResults search={search} />
    </div>
  );
}