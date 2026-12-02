import { useEffect, useRef, useState } from "react";
import { Loader2, MapPin, Search, X } from "lucide-react";
import { searchPlaces } from "@/lib/server-fns";

export default function MapSearchBox({ albums, onPickAlbum, onPickPlace }) {
  const [q, setQ] = useState("");
  const [places, setPlaces] = useState([]);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const seq = useRef(0);

  const term = q.trim();
  const albumHits = term
    ? albums.filter((a) => [a.name, a.place_name].some((t) => t && t.includes(term))).slice(0, 4)
    : [];

  useEffect(() => {
    if (term.length < 2) {
      setPlaces([]);
      setBusy(false);
      return;
    }
    const id = ++seq.current;
    setBusy(true);
    const timer = setTimeout(async () => {
      try {
        const res = await searchPlaces({ data: { q: term } });
        if (seq.current === id) setPlaces(res.results.slice(0, 5));
      } catch {
        if (seq.current === id) setPlaces([]);
      } finally {
        if (seq.current === id) setBusy(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [term]);

  const clear = () => {
    setQ("");
    setOpen(false);
    setPlaces([]);
  };

  const pickAlbum = (id) => {
    onPickAlbum(id);
    clear();
  };
  const pickPlace = (place) => {
    onPickPlace(place);
    clear();
  };

  return (
    <div className="relative">
      <div className="flex items-center gap-2 rounded-md border bg-card px-3 shadow-float">
        <Search className="h-4 w-4 text-muted-foreground shrink-0" />
        <input
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          placeholder="חיפוש מקום או אלבום"
          aria-label="חיפוש מקום או אלבום"
          className="h-11 min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-muted-foreground"
        />
        {busy && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
        {q && (
          <button type="button" onClick={clear} className="h-9 w-9 -me-2 flex items-center justify-center rounded-md hover:bg-secondary" aria-label="ניקוי החיפוש">
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {open && term.length > 0 && (
        <div className="absolute z-30 mt-2 w-full overflow-hidden rounded-md border bg-card shadow-float">
          {albumHits.length > 0 && (
            <div className="py-1">
              <div className="px-3 py-1 text-xs text-muted-foreground">אלבומים</div>
              {albumHits.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => pickAlbum(a.id)}
                  className="flex w-full items-center gap-2 px-3 py-2 text-right hover:bg-secondary"
                >
                  <span className="truncate">{a.name}</span>
                  {a.place_name && <span className="truncate text-sm text-muted-foreground">{a.place_name}</span>}
                </button>
              ))}
            </div>
          )}
          {places.length > 0 && (
            <div className="border-t py-1">
              <div className="px-3 py-1 text-xs text-muted-foreground">מקומות</div>
              {places.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => pickPlace(p)}
                  className="flex w-full items-start gap-2 px-3 py-2 text-right hover:bg-secondary"
                >
                  <MapPin className="mt-1 h-4 w-4 shrink-0 text-primary" />
                  <span className="min-w-0">
                    <span className="block truncate">{p.name}</span>
                    {p.detail && <span className="block truncate text-sm text-muted-foreground">{p.detail}</span>}
                  </span>
                </button>
              ))}
            </div>
          )}
          {!busy && albumHits.length === 0 && places.length === 0 && term.length >= 2 && (
            <p className="px-3 py-3 text-sm text-muted-foreground">לא נמצאו תוצאות</p>
          )}
        </div>
      )}
    </div>
  );
}