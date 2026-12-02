import { useEffect, useRef } from "react";
import { MapContainer, Marker, AttributionControl, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { ISRAEL_VIEW } from "@/lib/mapConfig";
import MapTiles from "@/components/map/MapTiles";

const pinIcon = L.divIcon({
  className: "fa-pin-wrap",
  html: `<div class="fa-pin fa-pin-marker"><svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M12 2a7 7 0 0 0-7 7c0 5.25 7 13 7 13s7-7.75 7-13a7 7 0 0 0-7-7Zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5Z"/></svg></div>`,
  iconSize: [40, 40],
  iconAnchor: [20, 36],
});

function Recenter({ lat, lng }) {
  const map = useMap();
  const last = useRef(null);
  useEffect(() => {
    if (lat == null || lng == null) return;
    if (last.current && Math.abs(last.current.lat - lat) < 1e-6 && Math.abs(last.current.lng - lng) < 1e-6) return;
    last.current = { lat, lng };
    const target = L.latLng(lat, lng);
    // Never animate this small map: it can unmount mid-zoom (inside a sheet), which leaves
    // Leaflet animating a layer it has already dropped.
    if (!map.getBounds().pad(-0.25).contains(target)) map.setView(target, Math.max(map.getZoom(), 11), { animate: false });
  }, [map, lat, lng]);
  return null;
}

// Press and hold (or a single tap) anywhere on the map to drop the pin there.
function LongPress({ onPick }) {
  const map = useMap();
  const handler = useRef(onPick);
  handler.current = onPick;

  // A plain click or tap drops the pin too, which is what desktop users expect.
  useMapEvents({
    click: (e) => handler.current(e.latlng.lat, e.latlng.lng),
  });

  useEffect(() => {
    const el = map.getContainer();
    let timer = null;
    let origin = null;
    let moved = false;

    const place = (clientX, clientY) => {
      const rect = el.getBoundingClientRect();
      const point = L.point(clientX - rect.left, clientY - rect.top);
      const ll = map.containerPointToLatLng(point);
      handler.current(ll.lat, ll.lng);
    };
    const down = (e) => {
      if (e.button != null && e.button !== 0) return;
      origin = { x: e.clientX, y: e.clientY };
      moved = false;
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (moved) return;
        place(e.clientX, e.clientY);
        navigator.vibrate?.(10);
      }, 500);
    };
    const move = (e) => {
      if (origin && Math.hypot(e.clientX - origin.x, e.clientY - origin.y) > 12) moved = true;
    };
    const up = () => {
      clearTimeout(timer);
      origin = null;
    };

    el.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      clearTimeout(timer);
      el.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }, [map]);

  return null;
}

export default function MiniMap({ lat, lng, onPick, className = "h-44" }) {
  const center = lat != null && lng != null ? [lat, lng] : [ISRAEL_VIEW.lat, ISRAEL_VIEW.lng];
  return (
    <div className={`overflow-hidden rounded-md border ${className}`}>
      <MapContainer center={center} zoom={lat != null ? 12 : ISRAEL_VIEW.zoom} minZoom={2} maxZoom={17} zoomAnimation={false} fadeAnimation={false} markerZoomAnimation={false} zoomControl={false} attributionControl={false} className="relative isolate z-0 h-full w-full">
        <MapTiles />
        <AttributionControl position="bottomright" prefix={false} />
        {lat != null && lng != null && (
          <Marker
            position={[lat, lng]}
            icon={pinIcon}
            draggable
            eventHandlers={{
              dragend: (e) => {
                const p = e.target.getLatLng();
                onPick(p.lat, p.lng);
              },
            }}
          />
        )}
        <LongPress onPick={onPick} />
        <Recenter lat={lat} lng={lng} />
      </MapContainer>
    </div>
  );
}