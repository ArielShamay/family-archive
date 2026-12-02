// Pure helpers that turn the album list into map pins. Kept free of React/Leaflet so they can be tested.

export const yearOf = (value) => {
  if (!value) return null;
  const y = Number(String(value).slice(0, 4));
  return Number.isFinite(y) && y > 1800 ? y : null;
};

// True when the album's own date range overlaps [from, to]. Albums without dates always pass.
export function overlapsRange(album, from, to) {
  const start = yearOf(album.date_start);
  if (!start) return true;
  const end = yearOf(album.date_end) || start;
  return start <= to && end >= from;
}

const hasOwnLocation = (a) => !!a && !a.location_inherited && a.lat != null && a.lng != null;

/**
 * One pin per album that has its own location. An album that inherits its place gets no pin:
 * its photos are counted inside the pin of the nearest ancestor that has one.
 */
export function buildPins(albums) {
  const list = albums || [];
  const byId = new Map(list.map((a) => [a.id, a]));
  const children = new Map();
  for (const a of list) {
    const key = a.parent_album_id || null;
    if (!children.has(key)) children.set(key, []);
    children.get(key).push(a);
  }

  // photo_count already includes direct children, so an album's own photos are what is left
  // after subtracting each child's own photos (computed bottom-up).
  const own = new Map();
  const visiting = new Set();
  function ownCount(a) {
    if (own.has(a.id)) return own.get(a.id);
    if (visiting.has(a.id)) return 0;
    visiting.add(a.id);
    const kids = children.get(a.id) || [];
    const fromKids = kids.reduce((sum, c) => sum + ownCount(c), 0);
    const value = Math.max(0, (a.photo_count || 0) - fromKids);
    visiting.delete(a.id);
    own.set(a.id, value);
    return value;
  }

  const counts = new Map();
  for (const a of list) {
    let cur = a;
    let guard = 0;
    while (cur && !hasOwnLocation(cur) && guard < 20) {
      guard += 1;
      cur = cur.parent_album_id ? byId.get(cur.parent_album_id) : null;
    }
    if (cur && hasOwnLocation(cur)) counts.set(cur.id, (counts.get(cur.id) || 0) + ownCount(a));
  }

  return list.filter(hasOwnLocation).map((a) => ({
    id: a.id,
    name: a.name,
    place_name: a.place_name || null,
    lat: a.lat,
    lng: a.lng,
    date_start: a.date_start || null,
    date_end: a.date_end || null,
    cover_photo_id: a.cover_photo_id || null,
    cover_thumbhash: a.cover_thumbhash || null,
    count: counts.get(a.id) || ownCount(a),
  }));
}