import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { ClientOnly, Link, createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Camera, Globe2, Loader2, MapPin, Map as MapIcon, X } from "lucide-react";
import { getMapAlbums } from "@/lib/server-fns";
import { ISRAEL_VIEW, WORLD_VIEW } from "@/lib/mapConfig";
import { getPosition, hasGeolocation } from "@/lib/geolocation";
import { requestPermission } from "@/lib/permissionGate";
import { reversePlaceClient } from "@/lib/photon";
import MapSearchBox from "@/components/map/MapSearchBox";
import AlbumMapSheet from "@/components/map/AlbumMapSheet";
import MapAreaSheet from "@/components/map/MapAreaSheet";
import MapSpotPopup from "@/components/map/MapSpotPopup";
import CaptureHereSheet from "@/components/map/CaptureHereSheet";
import AlbumFormSheet from "@/components/albums/AlbumFormSheet";
import YearRangeSlider from "@/components/map/YearRangeSlider";

const AlbumMap = lazy(() => import("@/components/map/AlbumMap"));

export const Route = createFileRoute("/_authed/map")({
  validateSearch: (search) => ({ album: typeof search.album === "string" ? search.album : undefined }),
  component: MapPage,
  head: () => ({ meta: [{ title: "מפה · הארכיון המשפחתי" }] }),
});

const EMPTY_ALBUMS = [];
const quickBtn =
  "flex h-11 items-center gap-1.5 rounded-full border border-border/60 bg-card px-4 text-[15px] font-medium hover:bg-accent";

const LOCATION_ERROR = {
  0: "הדפדפן הזה לא מאפשר איתור מיקום.",
  1: "אין הרשאת מיקום. באייפון: הגדרות ← פרטיות ← שירותי מיקום ← Safari. באנדרואיד: הרשאות האתר ב-Chrome.",
  2: "לא הצלחנו לאתר את המיקום.",
  3: "לא הצלחנו לאתר את המיקום.",
};

function MapPage() {
  const { album: focusId } = Route.useSearch();
  const qc = useQueryClient();
  const { data: albums = EMPTY_ALBUMS, isPending } = useQuery({
    queryKey: ["map", "albums"],
    queryFn: () => getMapAlbums(),
    staleTime: 60 * 1000,
  });

  const [selectedId, setSelectedId] = useState(null);
  const [areaIds, setAreaIds] = useState(null);
  const [view, setView] = useState(null);
  const [searchedPlace, setSearchedPlace] = useState(null);
  const [spot, setSpot] = useState(null);
  const [capture, setCapture] = useState(null);
  const [albumForm, setAlbumForm] = useState(null);
  const [awaitingSpot, setAwaitingSpot] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState(null);
  const [canLocate, setCanLocate] = useState(false);
  const [finePointer, setFinePointer] = useState(false);
  const spotRef = useRef(null);
  // The area the map is showing, used to lean place results towards it.
  const centerRef = useRef({ lat: ISRAEL_VIEW.lat, lng: ISRAEL_VIEW.lng });

  useEffect(() => {
    setCanLocate(hasGeolocation());
    setFinePointer(window.matchMedia("(pointer: fine)").matches);
  }, []);

  const selected = albums.find((a) => a.id === selectedId) || null;
  const areaAlbums = useMemo(
    () => (areaIds || []).map((id) => albums.find((a) => a.id === id)).filter(Boolean),
    [areaIds, albums],
  );

  // The years the pinned albums actually cover, so the slider never offers an empty period.
  const years = useMemo(() => {
    const values = albums.flatMap((a) => [a.y0, a.y1]).filter((v) => Number.isFinite(v));
    if (!values.length) return null;
    return [Math.min(...values), Math.max(...values)];
  }, [albums]);
  const [range, setRange] = useState(null);
  const activeRange = range || years;
  const filtering = !!(years && activeRange && (activeRange[0] > years[0] || activeRange[1] < years[1]));

  const goTo = (target) => setView({ ...target, ts: Date.now() });

  const focusAlbum = (id) => {
    const album = albums.find((a) => a.id === id);
    setSearchedPlace(null);
    setAreaIds(null);
    setSpot(null);
    if (album) goTo({ lat: album.lat, lng: album.lng, zoom: 13 });
    setSelectedId(id);
  };
  const openArea = (ids) => {
    setSelectedId(null);
    setSearchedPlace(null);
    setSpot(null);
    setAreaIds(ids);
  };
  const focusPlace = (place) => {
    setSelectedId(null);
    setAreaIds(null);
    setSpot(null);
    setSearchedPlace(place);
    goTo({ lat: place.lat, lng: place.lng, zoom: 12 });
  };
  const overview = (target) => {
    setSelectedId(null);
    setAreaIds(null);
    setSearchedPlace(null);
    setSpot(null);
    goTo(target);
  };

  // Arriving from an album screen: fly to it and open its card.
  useEffect(() => {
    if (!focusId || !albums.length) return;
    const album = albums.find((a) => a.id === focusId);
    if (album) setView({ lat: album.lat, lng: album.lng, zoom: 13, ts: Date.now() });
    setSelectedId(focusId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusId, albums.length]);

  // A marked point: the card names it with Photon, in this browser.
  const markSpot = (next) => {
    setSelectedId(null);
    setAreaIds(null);
    setSpot({ ...next, name: null, loading: true });
    reversePlaceClient(next.lat, next.lng)
      .then((found) => setSpot((prev) => (prev && prev.point === next.point ? { ...prev, name: found?.label || found?.name || null, loading: false } : prev)))
      .catch(() => setSpot((prev) => (prev && prev.point === next.point ? { ...prev, loading: false } : prev)));
  };

  const handleMapClick = (next) => {
    if (awaitingSpot) {
      setAwaitingSpot(false);
      setCapture({ lat: next.lat, lng: next.lng, accuracy: null, placeName: null });
      return;
    }
    setSpot(null);
  };

  // A click outside the card, a drag, or Esc closes it.
  useEffect(() => {
    if (!spot) return undefined;
    const onDown = (event) => {
      if (spotRef.current && !spotRef.current.contains(event.target)) setSpot(null);
    };
    const onKey = (event) => {
      if (event.key === "Escape") setSpot(null);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [spot]);

  // "צלם כאן": a single device fix, only from this click, and only after the short explanation.
  const captureHere = async () => {
    setLocError(null);
    if (!(await requestPermission("location"))) return;
    setLocating(true);
    try {
      const position = await getPosition();
      const found = await reversePlaceClient(position.lat, position.lng).catch(() => null);
      setCapture({ ...position, placeName: found?.label || found?.name || null });
    } catch (error) {
      setLocError({ code: error?.code ?? 3, message: LOCATION_ERROR[error?.code] || LOCATION_ERROR[3] });
    } finally {
      setLocating(false);
    }
  };

  const hint = finePointer
    ? "לחיצה ימנית על המפה פותחת אלבום חדש במקום"
    : "לחיצה ארוכה על המפה פותחת אלבום חדש במקום";

  return (
    <div className="lg:py-4">
      <div className="mb-3 hidden items-end justify-between gap-3 lg:flex">
        <h1 className="font-display text-[40px] font-semibold">מפה</h1>
        <span className="text-sm text-muted-foreground">
          {isPending ? "טוען מיקומי אלבומים…" : `מיקומי אלבומים: ${albums.length}`}
        </span>
      </div>

      {/* Mobile: the map fills every pixel between the navigation bar and the tab bar, like Apple Maps. */}
      <div className="map-shell fixed inset-x-0 bottom-[var(--tabs-h)] top-[calc(env(safe-area-inset-top)+48px)] z-0 overflow-hidden border-y border-border/60 bg-[var(--map-land)] lg:relative lg:h-[calc(100vh-250px)] lg:rounded-2xl lg:border">
        <ClientOnly fallback={<div className="h-full w-full bg-[var(--map-land)]" />}>
          <Suspense fallback={<div className="h-full w-full bg-[var(--map-land)]" />}>
            <AlbumMap
              albums={albums}
              selectedId={selectedId}
              view={view}
              yearRange={filtering ? activeRange : null}
              onSelect={focusAlbum}
              onCluster={openArea}
              onMoveEnd={(center) => { centerRef.current = center; }}
              searchedPlace={searchedPlace}
              spot={spot}
              onSpot={markSpot}
              onMapClick={handleMapClick}
              onDismiss={() => setSpot(null)}
            />
          </Suspense>
        </ClientOnly>

        <div className="absolute inset-x-3 top-3 z-30 lg:inset-x-auto lg:left-3 lg:w-80">
          <MapSearchBox centerRef={centerRef} onPickAlbum={focusAlbum} onPickPlace={focusPlace} />
        </div>

        <div className="absolute start-3 top-[70px] z-20 flex gap-2 lg:top-3">
          <button type="button" className={quickBtn} onClick={() => overview(ISRAEL_VIEW)}>
            <MapPin className="h-4 w-4 text-primary" />
            ישראל
          </button>
          <button type="button" className={quickBtn} onClick={() => overview(WORLD_VIEW)}>
            <Globe2 className="h-4 w-4 text-primary" />
            כל העולם
          </button>
        </div>

        {canLocate && (
          <button
            type="button"
            onClick={captureHere}
            disabled={locating}
            className="absolute start-3 top-[126px] z-20 flex h-11 items-center gap-2 rounded-full bg-primary px-4 text-[15px] font-semibold text-primary-foreground shadow-float disabled:opacity-70 lg:top-[70px]"
          >
            {locating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
            {locating ? "מאתר מיקום…" : "צלם כאן"}
          </button>
        )}

        {spot && (
          <div ref={spotRef}>
            <MapSpotPopup
              spot={spot}
              onClose={() => setSpot(null)}
              onNewAlbum={() => {
                const chosen = spot;
                setSpot(null);
                setAlbumForm({ lat: chosen.lat, lng: chosen.lng, place_name: chosen.name || "", origin: "spot" });
              }}
            />
          </div>
        )}

        {isPending && (
          <div className="pointer-events-none absolute inset-x-3 bottom-4 z-10 flex justify-center">
            <div className="flex items-center gap-2 rounded-xl border border-border/60 bg-card px-4 py-3 text-sm">
              טוען את האלבומים…
            </div>
          </div>
        )}

        {!isPending && albums.length === 0 && (
          <div className="material absolute inset-x-3 bottom-4 z-20 flex items-start gap-3 rounded-2xl p-4">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-secondary text-primary">
              <MapIcon className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-display text-[17px] font-semibold leading-tight">עוד אין אלבומים עם מיקום</p>
              <p className="mt-0.5 text-[13px] leading-snug text-muted-foreground">
                מקום נקבע מתוך אלבום: פותחים אלבום, מוסיפים לו מקום, והוא מופיע כאן כסיכה.
              </p>
              <p className="mt-1 text-[12px] text-muted-foreground">{hint}</p>
            </div>
            <Link
              to="/"
              className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-primary px-4 text-[14px] font-semibold text-primary-foreground"
            >
              <MapPin className="h-4 w-4" />
              לאלבומים
            </Link>
          </div>
        )}

        {!selected && areaAlbums.length === 0 && years && years[0] < years[1] && (
          <div className="absolute inset-x-3 bottom-3 z-20 lg:inset-x-auto lg:bottom-4 lg:start-4 lg:w-[340px]">
            <YearRangeSlider min={years[0]} max={years[1]} value={activeRange} onChange={setRange} />
          </div>
        )}

        {!selected && !areaAlbums.length && albums.length > 0 && !spot && (
          <div className={`pointer-events-none absolute inset-x-0 z-10 flex justify-center ${years ? "bottom-[122px]" : "bottom-4"}`}>
            <p className="rounded-full bg-card/85 px-3 py-1 text-[12px] text-muted-foreground backdrop-blur">
              {hint}
            </p>
          </div>
        )}

        {selected && (
          <div className="absolute inset-x-3 bottom-3 z-30 max-h-[62vh] overflow-y-auto lg:inset-x-auto lg:bottom-4 lg:right-4 lg:max-h-[calc(100%-2rem)] lg:w-[380px]">
            <AlbumMapSheet album={selected} subAlbums={[]} onClose={() => setSelectedId(null)} />
          </div>
        )}

        {!selected && areaAlbums.length > 0 && (
          <div className="absolute inset-x-3 bottom-3 z-30 lg:inset-x-auto lg:bottom-4 lg:right-4 lg:w-[380px]">
            <MapAreaSheet
              albums={areaAlbums.map((album) => ({ ...album, cover_url: album.coverThumbUrl }))}
              onPick={focusAlbum}
              onClose={() => setAreaIds(null)}
            />
          </div>
        )}

        {locError && (
          <div className="material absolute inset-x-3 bottom-4 z-40 rounded-2xl p-4">
            <div className="flex items-start justify-between gap-2">
              <p className="text-[14px] leading-snug">{locError.message}</p>
              <button
                type="button"
                onClick={() => setLocError(null)}
                aria-label="סגירה"
                className="-me-1 -mt-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:bg-secondary"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-2 flex gap-2">
              <button type="button" onClick={captureHere} className="h-11 flex-1 rounded-xl bg-primary text-[15px] font-semibold text-primary-foreground">
                נסה שוב
              </button>
              <button
                type="button"
                onClick={() => { setLocError(null); setAwaitingSpot(true); }}
                className="h-11 flex-1 rounded-xl bg-secondary text-[15px] font-semibold"
              >
                בחר במפה
              </button>
            </div>
          </div>
        )}

        {awaitingSpot && !capture && (
          <div className="pointer-events-none absolute inset-x-0 top-1/2 z-40 flex justify-center">
            <p className="material rounded-full px-4 py-2 text-[14px]">הקישו על המפה כדי לבחור מקום</p>
          </div>
        )}
      </div>

      <CaptureHereSheet
        open={!!capture}
        point={capture}
        initialAlbumId={capture?.albumId || ""}
        onOpenChange={(next) => { if (!next) setCapture(null); }}
        onPickOnMap={() => { setCapture(null); setAwaitingSpot(true); }}
        onNewAlbum={(next) => {
          setCapture(null);
          setAlbumForm({ ...next, origin: "capture" });
        }}
        onUploaded={(at) => {
          qc.invalidateQueries({ queryKey: ["map"] });
          qc.invalidateQueries({ queryKey: ["albums"] });
          goTo({ lat: at.lat, lng: at.lng, zoom: 13 });
        }}
      />

      <AlbumFormSheet
        open={!!albumForm}
        onOpenChange={(next) => { if (!next) setAlbumForm(null); }}
        initialLocation={albumForm}
        onCreated={(created) => {
          const origin = albumForm?.origin;
          const at = albumForm;
          setAlbumForm(null);
          qc.invalidateQueries({ queryKey: ["map"] });
          if (origin === "capture" && at) {
            setCapture({ lat: at.lat, lng: at.lng, accuracy: null, placeName: at.place_name || null, albumId: created.id });
            return;
          }
          if (at) goTo({ lat: at.lat, lng: at.lng, zoom: 13 });
        }}
      />
    </div>
  );
}