import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MapContainer, Marker, ZoomControl, AttributionControl, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Image } from "@/components/ui/image";
import { SCENES } from "@/lib/scenery";
import { FALLBACK_ATTRIBUTION, ISRAEL_VIEW, OSM_ATTRIBUTION, TILE_FALLBACK_URL, TILE_URL } from "@/lib/mapConfig";

const esc = (value) => String(value).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

const pinIcon = (url, count, selected) =>
  L.divIcon({
    className: "fa-pin-wrap",
    html: `<div class="fa-pin${selected ? " is-selected" : ""}">${
      url
        ? `<img src="${esc(url)}" alt="" />`
        : `<span class="fa-pin-empty"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.5" fill="currentColor" stroke="none"/><path d="M21 16l-5-5-6 6"/></svg></span>`
    }${count > 0 ? `<b>${count > 999 ? "999+" : count}</b>` : ""}</div>`,
    iconSize: [44, 44],
    iconAnchor: [22, 22],
  });

const clusterIcon = (count, selected) =>
  L.divIcon({
    className: "fa-pin-wrap",
    html: `<div class="fa-cluster${selected ? " is-selected" : ""}">${count}</div>`,
    iconSize: [46, 46],
    iconAnchor: [23, 23],
  });

// Groups pins that land in the same 78px cell at the current zoom.
function clusterPins(pins, map, zoom) {
  const size = 78;
  const buckets = new Map();
  for (const pin of pins) {
    const point = map.project([pin.lat, pin.lng], zoom);
    const key = `${Math.floor(point.x / size)}:${Math.floor(point.y / size)}`;
    const bucket = buckets.get(key);
    if (bucket) bucket.push(pin);
    else buckets.set(key, [pin]);
  }
  const groups = [];
  for (const [key, list] of buckets) {
    if (list.length === 1) groups.push({ type: "pin", key, pin: list[0] });
    else
      groups.push({
        type: "cluster",
        key,
        lat: list.reduce((s, p) => s + p.lat, 0) / list.length,
        lng: list.reduce((s, p) => s + p.lng, 0) / list.length,
        count: list.length,
      });
  }
  return groups;
}

function PinLayer({ pins, selectedId, onSelect }) {
  const map = useMap();
  const [zoom, setZoom] = useState(() => map.getZoom());
  const [tick, setTick] = useState(0);

  useMapEvents({
    zoomend: () => {
      setZoom(map.getZoom());
      setTick((t) => t + 1);
    },
    moveend: () => setTick((t) => t + 1),
  });

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const groups = useMemo(() => clusterPins(pins, map, zoom), [pins, map, zoom, tick]);

  return groups.map((group) => {
    if (group.type === "cluster") {
      return (
        <Marker
          key={group.key}
          position={[group.lat, group.lng]}
          icon={clusterIcon(group.count)}
          eventHandlers={{ click: () => map.flyTo([group.lat, group.lng], Math.min(zoom + 2, 15)) }}
        />
      );
    }
    const pin = group.pin;
    const selected = pin.id === selectedId;
    return (
      <Marker
        key={pin.id}
        position={[pin.lat, pin.lng]}
        icon={pinIcon(pin.cover_url, pin.count, selected)}
        zIndexOffset={selected ? 1000 : 0}
        eventHandlers={{ click: () => onSelect(pin.id) }}
      />
    );
  });
}

// Leaflet measures its container once, at mount. Inside a lazily mounted page that box can
// still be settling, which leaves the map blank with no tiles. Re-measure after mount and
// whenever the box really changes.
function MapSizer() {
  const map = useMap();
  useEffect(() => {
    const container = map.getContainer();
    // Re-measuring during a zoom animation leaves Leaflet animating a dropped layer, so only
    // act when the box really changed size.
    const last = { w: 0, h: 0 };
    const fix = () => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (!w || !h || (w === last.w && h === last.h)) return;
      last.w = w;
      last.h = h;
      map.invalidateSize({ animate: false });
    };
    fix();
    const timer = setTimeout(fix, 200);
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(fix) : null;
    observer?.observe(container);
    window.addEventListener("resize", fix);
    return () => {
      clearTimeout(timer);
      observer?.disconnect();
      window.removeEventListener("resize", fix);
    };
  }, [map]);
  return null;
}

function ViewController({ view }) {
  const map = useMap();
  const key = view ? `${view.lat.toFixed(4)}:${view.lng.toFixed(4)}:${view.zoom ?? ""}:${view.ts ?? ""}` : "";
  const applied = useRef("");

  useEffect(() => {
    if (!view || key === applied.current) return;
    // Before the container is measured a fly has nothing to animate on.
    if (!map.getSize().x) return;
    applied.current = key;
    // Already there (opening straight onto a pin): no animation needed.
    if (map.getCenter().equals([view.lat, view.lng], 1e-4) && (view.zoom == null || map.getZoom() === view.zoom)) return;
    map.stop();
    map.flyTo([view.lat, view.lng], view.zoom ?? map.getZoom(), { duration: 0.8 });
  }, [map, key, view]);
  return null;
}

/**
 * A tile layer that keeps the Referer the OSM tile policy requires, and reports a block
 * instead of painting broken tiles.
 */
function PolicyTileLayer({ source, onFail }) {
  const map = useMap();
  const failRef = useRef(onFail);
  failRef.current = onFail;

  useEffect(() => {
    let errors = 0;
    // referrerPolicy is set by Leaflet before the tile's src, so every tile request carries a
    // Referer (the OSM tile policy requires one) even when the page around it is stricter.
    const layer = L.tileLayer(source.url, {
      attribution: source.attribution,
      minZoom: 2,
      // Album pins never need street-level detail. Above 17 the same tile is scaled up, so
      // zooming right in costs no extra downloads, and keepBuffer 1 keeps a smaller ring
      // of tiles around the view (fewer requests while panning).
      maxNativeZoom: 17,
      maxZoom: 17,
      keepBuffer: 1,
      referrerPolicy: "origin",
    });
    // Leaflet can still run a queued zoom frame on a layer it has already detached
    // ("Cannot read properties of null (reading 'project' / 'options')"). Every one of those
    // frames starts by dereferencing this._map, so a detached layer simply does nothing.
    for (const name of ["_setView", "_resetGrid", "_updateLevels", "_update", "_animateZoom"]) {
      const original = layer[name];
      if (typeof original !== "function") continue;
      layer[name] = function guarded(...args) {
        if (!this._map) return this;
        return original.apply(this, args);
      };
    }
    layer.on("tileerror", () => {
      errors += 1;
      if (errors === 3) failRef.current?.();
    });
    layer.addTo(map);
    return () => {
      layer.off();
      // Removing a layer the map no longer owns (or is mid-animation on) is what throws,
      // so end any running zoom animation before letting the layer go.
      const owner = layer._map;
      if (owner) {
        owner.stop();
        owner.removeLayer(layer);
      }
    };
  }, [map, source.url, source.attribution]);

  return null;
}

export default function AlbumMap({ pins, selectedId, view, onSelect }) {
  const initial = useMemo(
    () => ({
      center: [view?.lat ?? ISRAEL_VIEW.lat, view?.lng ?? ISRAEL_VIEW.lng],
      zoom: view?.zoom ?? ISRAEL_VIEW.zoom,
    }),
    // Only the first render matters here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const [spare, setSpare] = useState(false);
  const [dead, setDead] = useState(false);
  const stage = useRef(0);

  // First failure: swap to the spare basemap. Second: show the illustrated notice.
  const handleFail = useCallback(() => {
    stage.current += 1;
    if (stage.current === 1) setSpare(true);
    else setDead(true);
  }, []);

  const source = spare
    ? { url: TILE_FALLBACK_URL, attribution: FALLBACK_ATTRIBUTION }
    : { url: TILE_URL, attribution: OSM_ATTRIBUTION };

  return (
    <MapContainer
      center={initial.center}
      zoom={initial.zoom}
      zoomControl={false}
      attributionControl={false}
      minZoom={2}
      className="relative h-full w-full"
      worldCopyJump
    >
      <PolicyTileLayer source={source} onFail={handleFail} />
      <ZoomControl position="bottomleft" />
      <AttributionControl position="bottomleft" prefix={false} />
      <MapSizer />
      <PinLayer pins={pins} selectedId={selectedId} onSelect={onSelect} />
      <ViewController view={view} />

      {dead && (
        <div className="absolute inset-0 z-[900] flex items-center justify-center p-4">
          <div className="max-w-sm overflow-hidden rounded-3xl border border-border/70 bg-card text-center shadow-polaroid">
            <div className="relative h-28 w-full">
              <Image src={SCENES.galilee} alt="" fittingType="fill" className="h-full w-full opacity-80" />
              <div className="absolute inset-0 bg-gradient-to-t from-card via-card/40 to-transparent" />
            </div>
            <div className="px-4 pb-4 pt-1">
              <p className="font-display text-[18px] font-semibold">המפה לא נטענה כרגע</p>
              <p className="mt-1 text-[14px] leading-snug text-muted-foreground">
                שירות המפות החופשי לא ענה. האלבומים והמקומות שמורים, ואפשר לפתוח כל אלבום מהרשימה.
              </p>
            </div>
          </div>
        </div>
      )}
    </MapContainer>
  );
}