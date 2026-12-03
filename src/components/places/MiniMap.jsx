import { useEffect, useRef } from "react";
import maplibregl from "@/lib/maplibre";
import useMapLibre from "@/hooks/useMapLibre";
import { ISRAEL_VIEW } from "@/lib/mapConfig";

const PIN_SVG =
  '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M12 2a7 7 0 0 0-7 7c0 5.25 7 13 7 13s7-7.75 7-13a7 7 0 0 0-7-7Zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5Z"/></svg>';

const pinElement = () => {
  const element = document.createElement("div");
  element.className = "fa-map-pin";
  element.innerHTML = PIN_SVG;
  return element;
};

/** A small pick-a-place map: tap or drag the pin to choose where an album was taken. */
export default function MiniMap({ lat, lng, onPick, className = "h-44" }) {
  const hasPoint = lat != null && lng != null;
  const { containerRef, mapRef, ready } = useMapLibre({
    center: hasPoint ? { lat, lng } : ISRAEL_VIEW,
    zoom: hasPoint ? 12 : ISRAEL_VIEW.zoom,
  });
  const markerRef = useRef(null);
  const pick = useRef(onPick);
  pick.current = onPick;

  // A tap, or a long press (contextmenu) on touch, drops the pin where it landed.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return undefined;
    const place = (event) => pick.current?.(event.lngLat.lat, event.lngLat.lng);
    map.on("click", place);
    map.on("contextmenu", place);
    return () => {
      map.off("click", place);
      map.off("contextmenu", place);
    };
  }, [mapRef, ready]);

  // One draggable pin, created once.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !hasPoint) return undefined;
    const marker = new maplibregl.Marker({ element: pinElement(), anchor: "bottom", draggable: true })
      .setLngLat([lng, lat])
      .addTo(map);
    marker.on("dragend", () => {
      const point = marker.getLngLat();
      pick.current?.(point.lat, point.lng);
    });
    markerRef.current = marker;
    return () => {
      marker.remove();
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasPoint, mapRef, ready]);

  // Follow a point that changed from outside (a picked search result).
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !hasPoint) return;
    markerRef.current?.setLngLat([lng, lat]);
    const center = map.getCenter();
    if (Math.abs(center.lat - lat) > 0.0005 || Math.abs(center.lng - lng) > 0.0005) {
      map.jumpTo({ center: [lng, lat], zoom: Math.max(map.getZoom(), 11) });
    }
  }, [lat, lng, hasPoint, mapRef, ready]);

  return (
    <div className={`overflow-hidden rounded-xl border ${className}`}>
      <div ref={containerRef} className="h-full w-full" />
    </div>
  );
}