import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { ClientOnly, Link, createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Globe2, MapPin, Map as MapIcon } from "lucide-react";
import { getMapAlbums, getSignedUrls } from "@/lib/server-fns";
import { countMapLocations } from "@/lib/map-fns";
import { buildPins, overlapsRange, yearOf } from "@/lib/mapPins";
import { ISRAEL_VIEW, OSM_COPYRIGHT_URL, WORLD_VIEW } from "@/lib/mapConfig";
import MapSearchBox from "@/components/map/MapSearchBox";
import YearRangeSlider from "@/components/map/YearRangeSlider";
import AlbumMapSheet from "@/components/map/AlbumMapSheet";
import MapAreaSheet from "@/components/map/MapAreaSheet";
import { Skeleton } from "@/components/ui/skeleton";
// Loaded with the route, so the map's own styles are already applied when it mounts.
import "leaflet/dist/leaflet.css";

const AlbumMap = lazy(() => import("@/components/map/AlbumMap"));

export const Route = createFileRoute("/_authed/map")({
  validateSearch: (search) => ({ album: typeof search.album === "string" ? search.album : undefined }),
  component: MapPage,
  head: () => ({ meta: [{ title: "מפה · הארכיון המשפחתי" }] }),
});

const EMPTY_ALBUMS = [];
const quickBtn =
  "flex h-11 items-center gap-1.5 rounded-full border bg-card px-4 text-[15px] font-medium shadow-float hover:bg-accent";

function MapPage() {
  const { album: focusId } = Route.useSearch();
  const { data: albums = EMPTY_ALBUMS, isPending } = useQuery({
    queryKey: ["map", "albums"],
    queryFn: () => getMapAlbums(),
    staleTime: 60 * 1000,
    throwOnError: true,
  });

  const [selectedId, setSelectedId] = useState(null);
  const [areaIds, setAreaIds] = useState(null);
  const [range, setRange] = useState(null);
  const [view, setView] = useState(null);
  const [searchedPlace, setSearchedPlace] = useState(null);
  const [covers, setCovers] = useState({});

  // Every pin cover is signed in one batch.
  useEffect(() => {
    const ids = [...new Set(albums.map((a) => a.cover_photo_id).filter(Boolean))].slice(0, 200);
    if (!ids.length) return setCovers({});
    let alive = true;
    getSignedUrls({ data: { ids, variant: "thumb" } })
      .then((res) => alive && setCovers(res.urls))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [albums]);

  const pins = useMemo(
    () => buildPins(albums).map((p) => ({ ...p, cover_url: covers[p.cover_photo_id] || null })),
    [albums, covers],
  );

  const years = useMemo(() => {
    const found = albums.flatMap((a) => [yearOf(a.date_start), yearOf(a.date_end)]).filter(Boolean);
    const now = new Date().getFullYear();
    if (!found.length) return pins.length ? { min: 1950, max: now } : null;
    return { min: Math.min(...found), max: Math.max(...found, now) };
  }, [albums, pins.length]);

  const activeRange = useMemo(() => years ? range || [years.min, years.max] : null, [years, range]);
  const visiblePins = useMemo(() => activeRange ? pins.filter((p) => overlapsRange(p, activeRange[0], activeRange[1])) : pins,
    [pins, activeRange]);
  const { data: locationCount, isPending: countPending, isError: countError } = useQuery({
    queryKey: ["map", "location-count", activeRange?.[0] ?? null, activeRange?.[1] ?? null],
    queryFn: () => countMapLocations({ data: { range: activeRange } }), staleTime: 60 * 1000,
  });

  const selected = albums.find((a) => a.id === selectedId) || null;
  const selectedPin = pins.find((p) => p.id === selectedId) || null;
  const subAlbums = selected ? albums.filter((a) => a.parent_album_id === selected.id) : [];

  // Albums of the area whose cluster was tapped, with the cover and count the map already shows.
  const areaAlbums = useMemo(() => {
    if (!areaIds) return [];
    return areaIds
      .map((id) => {
        const album = albums.find((a) => a.id === id);
        if (!album) return null;
        return {
          ...album,
          cover_url: covers[album.cover_photo_id] || null,
          count: pins.find((p) => p.id === id)?.count ?? album.photo_count,
        };
      })
      .filter(Boolean);
  }, [areaIds, albums, covers, pins]);

  const goTo = (target) => setView({ ...target, ts: Date.now() });

  const focusAlbum = (id) => {
    const album = albums.find((a) => a.id === id);
    let pin = pins.find((p) => p.id === id);
    let parent = album;
    for (let i = 0; !pin && parent?.parent_album_id && i < 20; i += 1) {
      pin = pins.find((p) => p.id === parent.parent_album_id);
      parent = albums.find((a) => a.id === parent.parent_album_id);
    }
    setSearchedPlace(null);
    setAreaIds(null);
    if (pin) { setRange(null); goTo({ lat: pin.lat, lng: pin.lng, zoom: 13 }); }
    setSelectedId(id);
  };
  const openArea = (areaPins) => {
    setSelectedId(null);
    setSearchedPlace(null);
    setAreaIds(areaPins.map((p) => p.id));
  };
  const focusPlace = (place) => {
    setSelectedId(null);
    setAreaIds(null);
    setSearchedPlace(place);
    goTo({ lat: place.lat, lng: place.lng, zoom: 12 });
  };
  const overview = (target) => { setSelectedId(null); setAreaIds(null); setSearchedPlace(null); goTo(target); };

  // Arriving from an album screen: centre on it and open its card.
  useEffect(() => {
    if (!focusId || !albums.length) return;
    const pin = pins.find((p) => p.id === focusId);
    if (pin) setView({ lat: pin.lat, lng: pin.lng, zoom: 13, ts: Date.now() });
    setSelectedId(focusId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusId, albums.length, pins.length]);

  return (
    <div className="py-4">
      <div className="mb-3 flex items-end justify-between gap-3">
        <h1 className="font-display text-[30px] font-semibold lg:text-[40px]">מפה</h1>
        <span className="text-sm text-muted-foreground">
          {isPending || countPending ? "טוען מיקומי אלבומים..." : countError ? "ספירת המיקומים אינה זמינה כרגע" : `מיקומי אלבומים: ${locationCount}`}
        </span>
      </div>

      <div className="relative isolate h-[58vh] min-h-[360px] overflow-hidden rounded-3xl border border-border/60 bg-secondary shadow-polaroid lg:h-[calc(100vh-260px)]">
        <ClientOnly fallback={<div className="h-full w-full animate-pulse bg-secondary" />}>
          <Suspense fallback={<div className="h-full w-full animate-pulse bg-secondary" />}>
            <AlbumMap
              pins={visiblePins}
              selectedId={selectedId}
              view={view}
              onSelect={focusAlbum}
              onCluster={openArea}
              searchedPlace={searchedPlace}
            />
          </Suspense>
        </ClientOnly>

        <div className="absolute inset-x-3 top-3 z-30 lg:inset-x-auto lg:left-3 lg:w-80">
          <MapSearchBox onPickAlbum={focusAlbum} onPickPlace={focusPlace} />
        </div>

        <div className="absolute right-3 top-[70px] z-20 flex gap-2 lg:top-3">
          <button type="button" className={quickBtn} onClick={() => overview(ISRAEL_VIEW)}>
            <MapPin className="h-4 w-4 text-primary" />
            ישראל
          </button>
          <button type="button" className={quickBtn} onClick={() => overview(WORLD_VIEW)}>
            <Globe2 className="h-4 w-4 text-primary" />
            כל העולם
          </button>
        </div>

        {isPending && (
          <div className="pointer-events-none absolute inset-x-3 bottom-4 z-10 flex justify-center">
            <div className="flex items-center gap-2 rounded-md border bg-card px-4 py-3 text-sm shadow-float">
              <Skeleton className="h-4 w-4 rounded-full" />
              טוען את האלבומים...
            </div>
          </div>
        )}

        {selected && (
          <div className="fixed inset-x-3 bottom-[calc(var(--tabs-h)+env(safe-area-inset-bottom)+16px)] z-30 max-h-[62vh] overflow-y-auto lg:absolute lg:inset-x-auto lg:bottom-4 lg:right-4 lg:max-h-[calc(100%-2rem)] lg:w-[380px]">
            <AlbumMapSheet
              album={{ ...selected, count: selectedPin?.count ?? selected.photo_count }}
              subAlbums={subAlbums}
              onClose={() => setSelectedId(null)}
            />
          </div>
        )}

        {!selected && areaAlbums.length > 0 && (
          <div className="fixed inset-x-3 bottom-[calc(var(--tabs-h)+env(safe-area-inset-bottom)+16px)] z-30 lg:absolute lg:inset-x-auto lg:bottom-4 lg:right-4 lg:w-[380px]">
            <MapAreaSheet albums={areaAlbums} onPick={focusAlbum} onClose={() => setAreaIds(null)} />
          </div>
        )}
      </div>

      <div className="mt-4 space-y-3">
        {!isPending && pins.length === 0 && (
          <div className="flex items-start gap-3 rounded-3xl border border-border/70 bg-card p-4 shadow-polaroid">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-golden-hour text-ink shadow-sun">
              <MapIcon className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-display text-[17px] font-semibold leading-tight">עוד אין אלבומים עם מיקום</p>
              <p className="mt-0.5 text-[13px] leading-snug text-muted-foreground">
                מקום נקבע מתוך אלבום: פותחים אלבום, מוסיפים לו מקום, והוא מופיע כאן כסיכה.
              </p>
            </div>
            <Link to="/" className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-golden-hour px-4 text-[14px] font-semibold text-ink shadow-sun">
              <MapPin className="h-4 w-4" />
              לאלבומים
            </Link>
          </div>
        )}
        {activeRange && (
          <YearRangeSlider min={years.min} max={years.max} value={activeRange} onChange={setRange} />
        )}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <a href={OSM_COPYRIGHT_URL} target="_blank" rel="noreferrer" className="hover:underline">
            © OpenStreetMap contributors
          </a>
          <a href="https://carto.com/attribution/" target="_blank" rel="noreferrer" className="hover:underline">© CARTO</a>
        </div>
      </div>
    </div>
  );
}