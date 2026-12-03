import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { ClientOnly } from "@tanstack/react-router";
import { Loader2, MapPin, Search, X } from "lucide-react";
import { searchPlaces } from "@/lib/server-fns";
import { searchPlacesClient } from "@/lib/photon";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";

const MiniMap = lazy(() => import("@/components/places/MiniMap"));

// Results are cached in memory for this session so retyping a name is instant.
const cache = new Map();
async function lookup(term) {
  if (cache.has(term)) return cache.get(term);
  let results;
  try {
    // Photon from this browser first; the server is only the fallback.
    results = await searchPlacesClient(term, null);
  } catch {
    results = (await searchPlaces({ data: { q: term, placesOnly: true } })).results || [];
  }
  cache.set(term, results);
  return results;
}

export default function PlacePicker({ value, onChange, parent }) {
  const [text, setText] = useState(value.place_name || "");
  const [results, setResults] = useState([]);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const seq = useRef(0);
  const chosen = useRef(value.place_name || "");
  const inherited = !!value.location_inherited && !!parent;
  const hasPoint = value.lat != null && value.lng != null;

  useEffect(() => {
    if (value.place_name !== undefined && value.place_name !== text && !open) setText(value.place_name || "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value.place_name]);

  const term = text.trim();
  useEffect(() => {
    if (inherited || term.length < 2 || term === chosen.current) {
      setResults([]);
      setBusy(false);
      return;
    }
    const id = ++seq.current;
    setBusy(true);
    const timer = setTimeout(async () => {
      try {
        const found = await lookup(term);
        if (seq.current === id) setResults(found.slice(0, 6));
      } catch {
        if (seq.current === id) setResults([]);
      } finally {
        if (seq.current === id) setBusy(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [term, inherited]);

  const type = (v) => {
    setText(v);
    setOpen(true);
    if (v.trim() !== chosen.current) onChange({ place_name: v, lat: null, lng: null });
    else onChange({ place_name: v });
  };

  const pick = (place) => {
    chosen.current = place.label || place.name;
    setText(place.label || place.name);
    setOpen(false);
    setResults([]);
    onChange({ place_name: place.label || place.name, lat: place.lat, lng: place.lng });
  };

  const clearPoint = () => {
    chosen.current = "";
    setText("");
    setOpen(false);
    onChange({ place_name: "", lat: null, lng: null });
  };

  return (
    <div className="space-y-3">
      {parent && (
        <label className="flex min-h-12 items-center justify-between gap-3">
          <span>השתמש במיקום של האלבום הראשי</span>
          <Switch
            checked={inherited}
            onCheckedChange={(on) =>
              onChange(on ? { location_inherited: true, lat: null, lng: null, place_name: null } : { location_inherited: false })
            }
          />
        </label>
      )}

      {!inherited && (
        <>
          <div className="relative">
            <div className="relative">
              <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={text}
                onChange={(e) => type(e.target.value)}
                onFocus={() => setOpen(true)}
                placeholder="חיפוש מקום, למשל: דלתון"
                aria-label="מקום"
                className="h-12 ps-9 pe-9 text-[17px]"
              />
              {busy && <Loader2 className="absolute end-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground" />}
              {!busy && text && (
                <button
                  type="button"
                  onClick={clearPoint}
                  className="absolute end-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-md hover:bg-secondary"
                  aria-label="ניקוי המקום"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            {open && results.length > 0 && (
              <div className="absolute z-30 mt-1 w-full overflow-hidden rounded-md border bg-card shadow-float">
                {results.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => pick(p)}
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
            {open && term.length >= 2 && !busy && results.length === 0 && term !== chosen.current && (
              <p className="mt-1 text-sm text-muted-foreground">לא נמצאו תוצאות. אפשר לסמן נקודה על המפה למטה.</p>
            )}
          </div>

          <ClientOnly fallback={<div className="h-44 rounded-md bg-secondary" />}>
            <Suspense fallback={<div className="h-44 animate-pulse rounded-md bg-secondary" />}>
              <MiniMap lat={value.lat} lng={value.lng} onPick={(lat, lng) => onChange({ lat, lng })} />
            </Suspense>
          </ClientOnly>

          <div className="flex items-center justify-between gap-2 text-sm text-muted-foreground">
            <span>{hasPoint ? "אפשר לגרור את הסיכה או ללחוץ על המפה לדיוק" : "לחצו על המפה כדי לסמן את המקום"}</span>
            {(hasPoint || text) && (
              <Button type="button" variant="ghost" className="h-10 px-2 text-sm" onClick={clearPoint}>
                אין מיקום
              </Button>
            )}
          </div>
        </>
      )}
    </div>
  );
}