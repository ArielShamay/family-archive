import { ISRAEL_BIAS, PHOTON_REVERSE_URL, PHOTON_SEARCH_URL } from "@/lib/mapConfig";

// Photon is called from the browser, so every visitor leaves from their own address: the
// public service throttles the shared addresses of a hosting platform. The server keeps a
// fallback (see useMapSearch), but the normal path never touches it.
const PLACE_LAYERS = ["city", "locality", "district", "county", "state", "country"];
const PLACE_RANK = {
  city: 0, town: 1, village: 2, municipality: 2, locality: 3,
  borough: 4, suburb: 4, quarter: 4, neighbourhood: 4,
  county: 5, district: 6, state: 7, country: 8,
  street: 20, house: 30,
};
const TTL = 10 * 60 * 1000;
const cache = new Map();

// Punctuation and spacing never decide a match: "תל אביב" must boost "תל אביב–יפו".
const plain = (value) => String(value || "").toLowerCase().replace(/[\s\-–—'"׳״.,]/g, "");

const distanceKm = (a, b) => {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(h)));
};

// A world copy can hand the map a longitude outside ±180: the centre is clamped, never rejected.
export const clampBias = (center) =>
  center && Number.isFinite(center.lat) && Number.isFinite(center.lng)
    ? { lat: Math.max(-85, Math.min(85, center.lat)), lng: Math.max(-180, Math.min(180, center.lng)) }
    : { lat: ISRAEL_BIAS.lat, lng: ISRAEL_BIAS.lon };

function placeOf(feature, bias, query) {
  const p = feature?.properties || {};
  const [lng, lat] = feature?.geometry?.coordinates || [];
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const name = p.name || p.street || p.city || p.county || p.state || "";
  if (!name) return null;
  // In search, only real places and boundaries: a landuse polygon named after a
  // neighbourhood is noise next to the city itself.
  if (bias && p.osm_key !== "place" && p.osm_key !== "boundary") return null;
  const extra = [p.city || p.county, p.state, p.country]
    .filter((value, i, all) => value && value !== name && all.indexOf(value) === i);
  const place = {
    id: `${p.osm_type || ""}${p.osm_id || `${lat},${lng}`}`,
    name,
    detail: extra.join(" · "),
    label: [name, ...extra.slice(0, 1)].join(", "),
    lat,
    lng,
  };
  if (!bias) return place;
  const typed = plain(query);
  const boost = typed && plain(name).startsWith(typed) ? 12 : 0;
  return { ...place, rank: (PLACE_RANK[p.type] ?? 15) - boost, distance: distanceKm(bias, { lat, lng }) };
}

async function getJson(url, signal) {
  const res = await fetch(url, { headers: { Accept: "application/json" }, signal });
  if (!res.ok) {
    // A 4xx names the offending parameter, so its body is the thing to read.
    const body = await res.text().catch(() => "");
    console.error(`Photon ${res.status} for ${url}: ${body.slice(0, 300)}`);
    throw Object.assign(new Error(`Place search failed (${res.status})`), { status: res.status });
  }
  return res.json();
}

const cached = (key) => {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.value;
  cache.delete(key);
  return null;
};
const remember = (key, value) => {
  if (cache.size > 200) cache.clear();
  cache.set(key, { at: Date.now(), value });
  return value;
};

/** Place search, straight from this browser. Same parameters the server used. */
export async function searchPlacesClient(q, center, signal) {
  const bias = clampBias(center);
  const key = `q:${q.toLowerCase()}|${bias.lat.toFixed(1)},${bias.lng.toFixed(1)}`;
  const hit = cached(key);
  if (hit) return hit;
  // lang=default asks Photon for the local name; without it, it reads the browser's own
  // Accept-Language and answers "Haifa" to a Hebrew speaker.
  const params = new URLSearchParams({ q, limit: "12", lat: String(bias.lat), lon: String(bias.lng), lang: "default" });
  for (const layer of PLACE_LAYERS) params.append("layer", layer);
  const json = await getJson(`${PHOTON_SEARCH_URL}?${params}`, signal);
  const seen = new Set();
  const results = (json.features || [])
    .map((feature) => placeOf(feature, bias, q))
    .filter(Boolean)
    .sort((a, b) => a.rank - b.rank || a.distance - b.distance)
    // One entry per name: no "חיפה" four times.
    .filter((place) => {
      const key2 = place.name.trim().toLowerCase();
      if (seen.has(key2)) return false;
      seen.add(key2);
      return true;
    })
    .slice(0, 5)
    .map(({ rank, distance, ...place }) => place);
  return remember(key, results);
}

/** The name of a point, from Photon in the browser. */
export async function reversePlaceClient(lat, lng, signal) {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const key = `r:${lat.toFixed(3)},${lng.toFixed(3)}`;
  const hit = cached(key);
  if (hit) return hit;
  const json = await getJson(`${PHOTON_REVERSE_URL}?lat=${lat}&lon=${lng}&limit=1&lang=default`, signal);
  const place = (json.features || []).map((feature) => placeOf(feature)).filter(Boolean)[0] || null;
  return place ? remember(key, place) : null;
}