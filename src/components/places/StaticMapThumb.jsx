import { useEffect } from "react";
import maplibregl from "@/lib/maplibre";
import useMapLibre from "@/hooks/useMapLibre";
import { OSM_COPYRIGHT_URL } from "@/lib/mapConfig";

const DOT_SVG =
  '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M12 2a7 7 0 0 0-7 7c0 5.25 7 13 7 13s7-7.75 7-13a7 7 0 0 0-7-7Zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5Z"/></svg>';

// A small, non-interactive map for the photo info panel.
export default function StaticMapThumb({ lat, lng }) {
  const { containerRef, mapRef, ready } = useMapLibre({ center: { lat, lng }, zoom: 13, interactive: false });

  // A different photo in the same panel moves the thumb with it.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const center = map.getCenter();
    if (Math.abs(center.lat - lat) > 0.0005 || Math.abs(center.lng - lng) > 0.0005) {
      map.jumpTo({ center: [lng, lat] });
    }
  }, [lat, lng, mapRef, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return undefined;
    const element = document.createElement("div");
    element.className = "fa-map-pin";
    element.innerHTML = DOT_SVG;
    const marker = new maplibregl.Marker({ element, anchor: "bottom" }).setLngLat([lng, lat]).addTo(map);
    return () => marker.remove();
  }, [lat, lng, mapRef, ready]);

  return (
    <div className="mt-2">
      <div className="h-32 overflow-hidden rounded-xl border">
        <div ref={containerRef} className="h-full w-full" />
      </div>
      <a
        href={OSM_COPYRIGHT_URL}
        target="_blank"
        rel="noreferrer"
        className="mt-1 block text-[11px] text-muted-foreground hover:underline"
      >
        © OpenStreetMap contributors
      </a>
    </div>
  );
}