import { CircleMarker, Tooltip } from "react-leaflet";

const STYLE = { color: "hsl(var(--primary))", fillColor: "hsl(var(--paper))", fillOpacity: 1, weight: 4 };

export default function SearchedPlaceMarker({ place }) {
  if (!place) return null;
  return (
    <CircleMarker center={[place.lat, place.lng]} radius={9} pathOptions={STYLE}>
      <Tooltip permanent direction="bottom" offset={[0, 12]}>
        <span dir="auto">{place.name}</span>
      </Tooltip>
    </CircleMarker>
  );
}