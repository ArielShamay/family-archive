import { MapContainer, Marker, AttributionControl } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { OSM_COPYRIGHT_URL } from "@/lib/mapConfig";
import MapTiles from "@/components/map/MapTiles";

const dot = L.divIcon({
  className: "fa-pin-wrap",
  html: `<div class="fa-pin fa-pin-marker"><svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M12 2a7 7 0 0 0-7 7c0 5.25 7 13 7 13s7-7.75 7-13a7 7 0 0 0-7-7Zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5Z"/></svg></div>`,
  iconSize: [38, 38],
  iconAnchor: [19, 34],
});

// A small, non-interactive map for the photo info panel. Nothing is prefetched: only this view's tiles load.
export default function StaticMapThumb({ lat, lng }) {
  return (
    <div className="mt-2">
      <div className="h-32 overflow-hidden rounded-md border">
        <MapContainer
          center={[lat, lng]}
          zoom={13}
          zoomControl={false}
          attributionControl={false}
          dragging={false}
          scrollWheelZoom={false}
          doubleClickZoom={false}
          touchZoom={false}
          boxZoom={false}
          keyboard={false}
          minZoom={2}
          maxZoom={17}
          zoomAnimation={false}
          fadeAnimation={false}
          className="relative isolate z-0 h-full w-full"
        >
          <MapTiles />
          <AttributionControl position="bottomright" prefix={false} />
          <Marker position={[lat, lng]} icon={dot} />
        </MapContainer>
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