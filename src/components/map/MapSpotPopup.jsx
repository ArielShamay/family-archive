import { MapPin } from "lucide-react";
import { coordinatesLabel } from "@/lib/geolocation";

/** The small card that sits on a point the person marked, before an album exists there. */
export default function MapSpotPopup({ spot, onNewAlbum, onClose }) {
  return (
    <div
      className="absolute z-40 w-[264px] max-w-[78vw] -translate-x-1/2 -translate-y-[calc(100%+16px)]"
      style={{ left: spot.point.x, top: spot.point.y }}
      dir="rtl"
    >
      <div className="material rounded-2xl p-3">
        <p className="flex items-center gap-1.5 text-[15px] font-semibold leading-tight">
          <MapPin className="h-4 w-4 shrink-0 text-primary" />
          <span className="min-w-0 truncate">
            {spot.loading ? "…" : spot.name || coordinatesLabel(spot.lat, spot.lng)}
          </span>
        </p>
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={onNewAlbum}
            className="h-11 flex-1 rounded-xl bg-primary px-3 text-[15px] font-semibold text-primary-foreground"
          >
            אלבום חדש כאן
          </button>
          <button type="button" onClick={onClose} className="h-11 rounded-xl bg-secondary px-4 text-[15px] font-semibold">
            ביטול
          </button>
        </div>
      </div>
    </div>
  );
}