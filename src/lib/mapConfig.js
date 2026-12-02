// Every map/geocoder endpoint lives here so it can be swapped in one place.
// The map has one job: show where the albums are. So the basemap is deliberately bare —
// CARTO Positron is pale, label-light and has no shops, POIs or landuse colours.
// Free, keyless, OpenStreetMap data; the attribution below is required by both.
export const TILE_URL = "https://basemaps.cartocdn.com/rastertiles/light_all/{z}/{x}/{y}.png";
export const OSM_COPYRIGHT_URL = "https://www.openstreetmap.org/copyright";
export const OSM_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors &middot; <a href="https://carto.com/attributions" target="_blank" rel="noreferrer">CARTO</a>';

// Spare basemap, used only if the CARTO tile server refuses this host: plain OpenStreetMap
// tiles (more detail, but the map keeps working).
export const TILE_FALLBACK_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
export const FALLBACK_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors';

// Photon (Komoot) geocoding: free, OpenStreetMap based, worldwide, handles Hebrew.
export const PHOTON_SEARCH_URL = "https://photon.komoot.io/api/";
export const PHOTON_REVERSE_URL = "https://photon.komoot.io/reverse";

export const ISRAEL_VIEW = { lat: 31.4, lng: 35.0, zoom: 7 };
export const WORLD_VIEW = { lat: 24, lng: 15, zoom: 2 };
export const ISRAEL_BIAS = { lat: 31.5, lon: 35 };