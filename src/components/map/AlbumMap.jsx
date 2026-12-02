import { useMemo, useState } from "react";
import { MapContainer, Marker, ZoomControl, AttributionControl, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { ISRAEL_VIEW } from "@/lib/mapConfig";
import MapTiles from "@/components/map/MapTiles";
import MapViewport from "@/components/map/MapViewport";
import SearchedPlaceMarker from "@/components/map/SearchedPlaceMarker";

const esc = (value) => String(value).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

const pinIcon = (url, count, selected, name) =>
  L.divIcon({
    className: "fa-pin-wrap",
    html: `${name ? `<span class="fa-pin-name">${esc(name)}</span>` : ""}<div class="fa-pin${selected ? " is-selected" : ""}">${
      url
        ? `<img src="${esc(url)}" alt="" />`
        : `<span class="fa-pin-empty"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.5" fill="currentColor" stroke="none"/><path d="M21 16l-5-5-6 6"/></svg></span>`
    }${count > 0 ? `<b>${count > 999 ? "999+" : count}</b>` : ""}</div>`,
    iconSize: [44, 44],
    iconAnchor: [22, 22],
  });

// A cluster is an area: it shows the covers of the albums there and how many albums sit in it.
const clusterIcon = (group, selected) => {
  const covers = group.pins.map((pin) => pin.cover_url).filter(Boolean).slice(0, 3);
  const label = group.count > 999 ? "999+" : group.count;
  const html = covers.length
    ? `<div class="fa-cluster fa-cluster-media${selected ? " is-selected" : ""}">${covers
        .map((url) => `<img src="${esc(url)}" alt="" />`)
        .join("")}<b>${label}</b></div>`
    : `<div class="fa-cluster${selected ? " is-selected" : ""}">${label}</div>`;
  const width = covers.length ? 46 + covers.length * 21 + (label.length - 1) * 7 : 46;
  return L.divIcon({
    className: "fa-pin-wrap",
    html,
    iconSize: [width, covers.length ? 42 : 46],
    iconAnchor: [width / 2, covers.length ? 21 : 23],
  });
};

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
        pins: list,
      });
  }
  return groups;
}

function PinLayer({ pins, selectedId, onSelect, onCluster }) {
  const map = useMap();
  const [zoom, setZoom] = useState(() => map.getZoom());
  useMapEvents({ zoomend: () => setZoom(map.getZoom()) });
  // Cells use world coordinates, so dragging does not change clusters or recreate icons.
  const groups = useMemo(() => clusterPins(pins, map, zoom), [pins, map, zoom]);

  return groups.map((group) => {
    if (group.type === "cluster") {
      return (
        <Marker
          key={group.key}
          position={[group.lat, group.lng]}
          icon={clusterIcon(group, group.pins.some((pin) => pin.id === selectedId))}
          zIndexOffset={500}
          eventHandlers={{ click: () => onCluster(group.pins) }}
        />
      );
    }
    const pin = group.pin;
    const selected = pin.id === selectedId;
    return (
      <Marker
        key={pin.id}
        position={[pin.lat, pin.lng]}
        icon={pinIcon(pin.cover_url, pin.count, selected, pin.name)}
        zIndexOffset={selected ? 1000 : 0}
        eventHandlers={{ click: () => onSelect(pin.id) }}
      />
    );
  });
}

export default function AlbumMap({ pins, selectedId, view, onSelect, onCluster, searchedPlace }) {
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
      minZoom={2}
      maxZoom={17}
      zoomAnimation={false}
      fadeAnimation={false}
      markerZoomAnimation={false}
      className="album-map relative isolate z-0 h-full w-full"
      worldCopyJump
    >
      <MapTiles />
      <ZoomControl position="bottomleft" />
      <AttributionControl position="bottomleft" prefix={false} />
      <PinLayer pins={pins} selectedId={selectedId} onSelect={onSelect} onCluster={onCluster} />
      <SearchedPlaceMarker place={searchedPlace} />
      <MapViewport view={view} />
    </MapContainer>
  );
}