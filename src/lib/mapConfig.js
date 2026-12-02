// CARTO now requires a key. Tiles go through the signed, bounded server route;
// the provider key never enters the browser bundle or a browser request.
export const OSM_COPYRIGHT_URL = "https://www.openstreetmap.org/copyright";
export const OSM_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors &middot; &copy; <a href="https://carto.com/attribution/" target="_blank" rel="noreferrer">CARTO</a>';

// Photon (Komoot) geocoding: worldwide autocomplete, including Hebrew queries.
export const PHOTON_SEARCH_URL = "https://photon.komoot.io/api/";
export const PHOTON_REVERSE_URL = "https://photon.komoot.io/reverse";

export const ISRAEL_VIEW = { lat: 31.4, lng: 35.0, zoom: 7 };
export const WORLD_VIEW = { lat: 24, lng: 15, zoom: 2 };
export const ISRAEL_BIAS = { lat: 31.5, lon: 35 };