import { useEffect, useMemo, useState } from "react";
import { MapContainer, TileLayer, Marker, ZoomControl, AttributionControl, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { ISRAEL_VIEW, OSM_ATTRIBUTION, TILE_URL } from "@/lib/mapConfig";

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
    const fix = () => map.invalidateSize({ animate: false });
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
  useEffect(() => {
    if (!view) return;
    map.flyTo([view.lat, view.lng], view.zoom ?? map.getZoom(), { duration: 0.8 });
  }, [map, view]);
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

  return (
    <MapContainer
      center={initial.center}
      zoom={initial.zoom}
      zoomControl={false}
      attributionControl={false}
      className="relative h-full w-full"
      worldCopyJump
    >
      <TileLayer url={TILE_URL} attribution={OSM_ATTRIBUTION} maxZoom={19} />
      <ZoomControl position="bottomleft" />
      <AttributionControl position="bottomleft" prefix={false} />
      <MapSizer />
      <PinLayer pins={pins} selectedId={selectedId} onSelect={onSelect} />
      <ViewController view={view} />
    </MapContainer>
  );
}