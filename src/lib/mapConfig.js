// OpenFreeMap needs no key, no account and no request limit; its attribution lives in the
// map style itself, so the browser talks to the tile CDN directly.
export const OSM_COPYRIGHT_URL = "https://www.openstreetmap.org/copyright";

// Photon (Komoot) geocoding: worldwide search, including Hebrew queries.
// Photon is built for autocomplete; the public Nominatim must not be used for type-ahead.
export const PHOTON_SEARCH_URL = "https://photon.komoot.io/api/";
export const PHOTON_REVERSE_URL = "https://photon.komoot.io/reverse";

export const ISRAEL_VIEW = { lat: 31.4, lng: 35.0, zoom: 7 };
export const WORLD_VIEW = { lat: 24, lng: 15, zoom: 2 };
export const ISRAEL_BIAS = { lat: 31.5, lon: 35 };