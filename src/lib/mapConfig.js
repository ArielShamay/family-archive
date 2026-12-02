// Every map/geocoder endpoint lives here so it can be swapped in one place.
// OpenStreetMap tiles: free, no key. The attribution below is required by their tile policy.
export const TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
export const OSM_COPYRIGHT_URL = "https://www.openstreetmap.org/copyright";
export const OSM_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors';

// Photon (Komoot) geocoding: free, OpenStreetMap based, worldwide, handles Hebrew.
export const PHOTON_SEARCH_URL = "https://photon.komoot.io/api/";
export const PHOTON_REVERSE_URL = "https://photon.komoot.io/reverse";

export const ISRAEL_VIEW = { lat: 31.4, lng: 35.0, zoom: 7 };
export const WORLD_VIEW = { lat: 24, lng: 15, zoom: 2 };
export const ISRAEL_BIAS = { lat: 31.5, lon: 35 };