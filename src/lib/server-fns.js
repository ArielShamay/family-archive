import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import { albumMetaFor, applyMediaVisibility, listAll, recomputeTree, refreshStats } from "@/lib/archive.server";
import { dropAlbum, dropUser } from "@/lib/access-fanout.server";
import { normEmails } from "@/lib/visibility";
import { displayName, emailsById, hasUnread, notify } from "@/lib/notify.server";
import { ISRAEL_BIAS, PHOTON_REVERSE_URL, PHOTON_SEARCH_URL } from "@/lib/mapConfig";

const forbidden = () => Object.assign(new Error("Forbidden"), { status: 403 });
const isAdmin = (u) => u.role === "admin";
const ids = z.array(z.string().max(64)).max(200);

const chunk = (list, size) => {
  const out = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
};

// Creates (or refreshes) signed links for the photos the caller can read. One call per batch.
export const getSignedUrls = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ ids, variant: z.enum(["thumb", "display", "original"]) }))
  .handler(async ({ data, context }) => {
    if (!data.ids.length) return { urls: {} };
    // Queried as the caller: access rules decide which items come back.
    const page = await context.getBase44().entities.MediaItem.filter({ id: { $in: data.ids } }, { limit: 200 });
    const core = context.getBase44().asServiceRole.integrations.Core;
    const urls = {};
    const items = page.items;
    for (let i = 0; i < items.length; i += 25) {
      await Promise.all(
        items.slice(i, i + 25).map(async (m) => {
          const uri =
            data.variant === "original" ? m.file_uri_original
            : data.variant === "display" ? m.file_uri_display || m.file_uri_original
            : m.file_uri_thumb || m.file_uri_display || m.file_uri_original;
          if (!uri) return;
          // Fifteen minutes: the browser renews each link quietly before it runs out.
          const r = await core.CreateFileSignedUrl({ file_uri: uri, expires_in: 900 });
          urls[m.id] = r.signed_url;
        }),
      );
    }
    return { urls };
  });

export const checkDuplicates = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ hashes: z.array(z.string().max(80)).max(50) }))
  .handler(async ({ data, context }) => {
    if (!data.hashes.length) return { existing: [] };
    const page = await context
      .getBase44()
      .entities.MediaItem.filter({ sha256: { $in: data.hashes }, deleted_at: null }, { limit: 100 });
    return { existing: [...new Set(page.items.map((m) => m.sha256))] };
  });

// Sets server-computed visibility on new/changed photos, then refreshes album stats.
export const finalizeMedia = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ ids, alsoRefresh: z.array(z.string().max(64)).max(20).optional() }))
  .handler(async ({ data, context }) => {
    const sr = context.getBase44().asServiceRole;
    const page = await context.getBase44().entities.MediaItem.filter({ id: { $in: data.ids } }, { limit: 200 });
    const mine = page.items.filter((m) => m.created_by_id === context.user.id || isAdmin(context.user));
    const albums = await applyMediaVisibility(sr, mine);
    await refreshStats(sr, [...albums, ...(data.alsoRefresh || [])]);

    // An album with no place of its own takes the place of its first located photo.
    try {
      for (const albumId of [...new Set(albums)].slice(0, 20)) {
        const album = await sr.entities.Album.get(albumId).catch(() => null);
        if (!album || album.location_inherited || album.lat != null || album.lng != null) continue;
        const first = (
          await sr.entities.MediaItem.filter(
            { album_id: albumId, deleted_at: null, lat: { $exists: true } },
            { sort: "taken_at", limit: 1 },
          )
        ).items[0];
        if (first?.lat == null || first?.lng == null) continue;
        await sr.entities.Album.update(albumId, {
          lat: first.lat,
          lng: first.lng,
          place_name: first.placeName || null,
          location_inherited: false,
        });
      }
    } catch {
      /* a place is a bonus, never a failed upload */
    }

    // Let each album's creator know new photos arrived (one unread notice per album).
    try {
      const list = await sr.entities.Album.filter({ id: { $in: albums.slice(0, 20) } }, { limit: 20 });
      const emailOf = await emailsById(sr);
      const me = (context.user.email || "").toLowerCase();
      for (const a of list.items) {
        const email = emailOf.get(a.created_by_id);
        if (!email || email === me) continue;
        if (await hasUnread(sr, { user_email: email, type: "new_photos", related_album_id: a.id })) continue;
        await notify(sr, {
          email,
          actor: displayName(context.user),
          type: "new_photos",
          message: `נוספו תמונות לאלבום "${a.name}"`,
          albumId: a.id,
        });
      }
    } catch {
      /* notifications never block an upload */
    }
    return { updated: mine.length };
  });

// The legacy visibility pass (allowed_emails / effective_*) no longer decides anything:
// access is computed from grants by the fan-out. The album's stats are still refreshed.
export const recomputeVisibility = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ albumId: z.string().max(64) }))
  .handler(async ({ data, context }) => {
    const album = await context.getBase44().entities.Album.get(data.albumId);
    if ((album.owner_id || album.created_by_id) !== context.user.id && !isAdmin(context.user)) throw forbidden();
    const sr = context.getBase44().asServiceRole;
    await refreshStats(sr, [album.id]);
    return { updated: 0 };
  });

export const refreshAlbums = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ albumIds: z.array(z.string().max(64)).max(20) }))
  .handler(async ({ data, context }) => {
    const readable = await context.getBase44().entities.Album.filter({ id: { $in: data.albumIds } }, { limit: 20 });
    await refreshStats(context.getBase44().asServiceRole, readable.items.map((a) => a.id));
    return { ok: true };
  });

// Names and avatars of the people this viewer already shares something with: the members
// of their albums and of their groups. Nobody else, and never an email address.
export const listFamily = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const sr = context.getBase44().asServiceRole;
    const myAlbums = (await sr.entities.AlbumAccess.filter({ user_id: context.user.id }, { limit: 500 })).items;
    const ids = new Set([context.user.id]);
    for (const albums of chunk(myAlbums.map((row) => row.album_id), 200)) {
      if (!albums.length) continue;
      const rows = await sr.entities.AlbumAccess.filter({ album_id: { $in: albums } }, { limit: 500 });
      for (const row of rows.items) ids.add(row.user_id);
    }
    const myGroups = (await sr.entities.GroupMember.filter({ user_id: context.user.id }, { limit: 200 })).items;
    for (const groups of chunk(myGroups.map((row) => row.group_id), 100)) {
      if (!groups.length) continue;
      const rows = await sr.entities.GroupMember.filter({ group_id: { $in: groups } }, { limit: 500 });
      for (const row of rows.items) ids.add(row.user_id);
    }
    const profiles = await listAll(sr.entities.UserProfile, { user_id: { $in: [...ids].slice(0, 500) } });
    const nameOf = new Map(profiles.map((p) => [p.user_id, p]));
    return Promise.all(
      [...ids].map(async (id) => {
        const profile = nameOf.get(id);
        return {
          id,
          name: profile?.display_name || "בן משפחה",
          avatar_url: profile?.avatar_uri
            ? (await sr.integrations.Core.CreateFileSignedUrl({ file_uri: profile.avatar_uri, expires_in: 900 }).catch(() => null))
                ?.signed_url || null
            : null,
        };
      }),
    );
  });

// On sign-in: close the invitation that brought the person here. Nothing else is granted:
// access comes only from album grants and group membership, never from signing up.
export const ensureMembership = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const sr = context.getBase44().asServiceRole;
    const email = (context.user.email || "").toLowerCase();
    const inv = (await sr.entities.Invitation.filter({ email, status: "pending" }, { limit: 1 })).items[0];
    if (inv) await sr.entities.Invitation.update(inv.id, { status: "accepted" });
    return { changed: !!inv };
  });

const roleSchema = z.enum(["admin", "contributor", "viewer"]);

export const listMembers = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    if (!isAdmin(context.user)) throw forbidden();
    const sr = context.getBase44().asServiceRole;
    const [users, invites] = await Promise.all([sr.entities.User.list(), listAll(sr.entities.Invitation, { status: "pending" })]);
    const emails = new Set(users.map((u) => (u.email || "").toLowerCase()));
    return {
      members: users.map((u) => ({
        id: u.id,
        email: u.email,
        name: u.display_name || u.full_name || u.email,
        role: u.role === "admin" ? "admin" : u.family_role || "contributor",
        isMe: u.id === context.user.id,
      })),
      pending: invites.filter((i) => !emails.has(i.email)).map((i) => ({ id: i.id, email: i.email, role: i.family_role })),
    };
  });

export const inviteMember = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ email: z.string().email().max(200), role: roleSchema }))
  .handler(async ({ data, context }) => {
    if (!isAdmin(context.user)) throw forbidden();
    const email = data.email.trim().toLowerCase();
    await context.getBase44().users.inviteUser(email, data.role === "admin" ? "admin" : "user");
    const sr = context.getBase44().asServiceRole;
    const existing = (await sr.entities.Invitation.filter({ email }, { limit: 1 })).items[0];
    if (existing) await sr.entities.Invitation.update(existing.id, { family_role: data.role, status: "pending" });
    else await sr.entities.Invitation.create({ email, family_role: data.role, status: "pending" });
    return { ok: true };
  });

export const setMemberRole = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ userId: z.string().max(64), role: roleSchema }))
  .handler(async ({ data, context }) => {
    if (!isAdmin(context.user) || data.userId === context.user.id) throw forbidden();
    const patch = data.role === "admin" ? { role: "admin" } : { role: "user", family_role: data.role };
    await context.getBase44().asServiceRole.entities.User.update(data.userId, patch);
    return { ok: true };
  });

export const removeMember = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ userId: z.string().max(64).optional(), inviteId: z.string().max(64).optional() }))
  .handler(async ({ data, context }) => {
    if (!isAdmin(context.user) || data.userId === context.user.id) throw forbidden();
    const sr = context.getBase44().asServiceRole;
    if (data.userId) await sr.entities.User.delete(data.userId);
    if (data.inviteId) await sr.entities.Invitation.delete(data.inviteId);
    return { ok: true };
  });

// ---------- Places and the world map ----------

const placeCache = new Map();
const cachePlace = (key, value) => {
  if (placeCache.size > 300) placeCache.clear();
  placeCache.set(key, value);
};

// Photon supports autocomplete. Do not send autocomplete traffic to public Nominatim.
async function photon(url) {
  const res = await fetch(url, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(6000),
  });
  if (!res.ok) {
    // A 4xx from Photon names the offending parameter, so its body is the thing to read.
    const body = await res.text().catch(() => "");
    console.error(`Photon ${res.status} for ${url}: ${body.slice(0, 400)}`);
    throw Object.assign(new Error(`Place search failed (${res.status})`), { status: res.status });
  }
  return res.json();
}

// A city always outranks the district and the province that carry its name, and a street
// comes last: a family map is about places, not house numbers.
const PLACE_RANK = {
  city: 0, town: 1, village: 2, municipality: 2, locality: 3,
  borough: 4, suburb: 4, quarter: 4, neighbourhood: 4,
  county: 5, district: 6, state: 7, country: 8,
  street: 20, house: 30,
};

// Punctuation and spacing never decide a match: "תל אביב" must boost "תל אביב–יפו".
const plain = (value) => String(value || "").toLowerCase().replace(/[\s\-–—'"׳״.,]/g, "");

const distanceKm = (a, b) => {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(h)));
};

// `placesOnly` asks Photon for place objects instead of roads and house numbers, which is
// what the map search needs. Only these layer names exist: house, street, locality,
// district, city, county, state, country. No `lang` parameter either: Photon rejects any
// value but default/de/en/fr, and its default is the local name (Hebrew in Israel).
const PLACE_LAYERS = ["city", "locality", "district", "county", "state", "country"];

async function geocodeSearch(q, bias, placesOnly) {
  // lang=default returns the local name (Hebrew in Israel); without it Photon answers in
  // the language of the request's Accept-Language header.
  const params = new URLSearchParams({
    q,
    limit: "12",
    lat: String(bias.lat),
    lon: String(bias.lng),
    lang: "default",
  });
  if (placesOnly) for (const layer of PLACE_LAYERS) params.append("layer", layer);
  const json = await photon(`${PHOTON_SEARCH_URL}?${params}`);
  const seen = new Set();
  return (json.features || [])
    .map((feature) => placeOf(feature, bias, q))
    .filter(Boolean)
    .sort((a, b) => a.rank - b.rank || a.distance - b.distance)
    // One entry per name: no "חיפה" four times, no "Paris" twice.
    .filter((place) => {
      const key = place.name.trim().toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 5)
    .map(({ rank, distance, ...place }) => place);
}

async function geocodeReverse(lat, lng) {
  const json = await photon(`${PHOTON_REVERSE_URL}?lat=${lat}&lon=${lng}&limit=1&lang=default`);
  return (json.features || []).map(placeOf).filter(Boolean)[0] || null;
}

function placeOf(feature, bias, query) {
  const p = feature?.properties || {};
  const [lng, lat] = feature?.geometry?.coordinates || [];
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const name = p.name || p.street || p.city || p.county || p.state || "";
  if (!name) return null;
  // In search, only real places and boundaries: a landuse polygon named after a
  // neighbourhood ("מעונות סטודנטים…") is noise next to the city itself.
  if (bias && p.osm_key !== "place" && p.osm_key !== "boundary") return null;
  const extra = [p.city || p.county, p.state, p.country]
    .filter((value, i, all) => value && value !== name && all.indexOf(value) === i);
  const place = { id: `${p.osm_type || ""}${p.osm_id || `${lat},${lng}`}`, name,
    detail: extra.join(" · "), label: [name, ...extra.slice(0, 1)].join(", "), lat, lng };
  // Ranking only matters for search, never for a reverse lookup.
  if (!bias) return place;
  // A name that begins with what was typed wins, whatever kind of place it is.
  const typed = plain(query);
  const boost = typed && plain(name).startsWith(typed) ? 12 : 0;
  return { ...place, rank: (PLACE_RANK[p.type] ?? 15) - boost, distance: distanceKm(bias, { lat, lng }) };
}

// Albums are our own data, so their search always runs here; places are searched in the
// browser (see src/lib/photon.js) and this function is only the fallback.
export const searchAlbums = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ q: z.string().trim().min(2).max(80) }))
  .handler(async ({ data, context }) => {
    const pattern = data.q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const page = await context
      .getBase44()
      .entities.Album.filter(
        {
          $or: [
            { name: { $regex: pattern, $options: "i" } },
            { place_name: { $regex: pattern, $options: "i" } },
          ],
        },
        { sort: "name", limit: 4 },
      )
      .catch(() => ({ items: [] }));
    return { albums: page.items.map((a) => ({ id: a.id, name: a.name, place_name: a.place_name })) };
  });

export const searchPlaces = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({
    q: z.string().trim().min(2).max(80),
    includeAlbums: z.boolean().optional(),
    placesOnly: z.boolean().optional(),
    center: z.object({ lat: z.number(), lng: z.number() }).optional(),
  }))
  .handler(async ({ data, context }) => {
    // Results lean towards the area the map is showing, and are cached per area.
    // A world copy can hand the map a longitude outside ±180, so the centre is clamped,
    // never rejected: a search must still answer.
    const bias = data.center
      ? {
          lat: Math.max(-85, Math.min(85, data.center.lat)),
          lng: Math.max(-180, Math.min(180, data.center.lng)),
        }
      : { lat: ISRAEL_BIAS.lat, lng: ISRAEL_BIAS.lon };
    const key = `q:${data.q.toLowerCase()}|${bias.lat.toFixed(1)},${bias.lng.toFixed(1)}|${data.placesOnly ? 1 : 0}`;
    const pattern = data.q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const [found, albumPage] = await Promise.all([
      placeCache.has(key) ? placeCache.get(key) : geocodeSearch(data.q, bias, data.placesOnly)
        .then((results) => ({ results, unavailable: false }))
        .catch(() => ({ results: [], unavailable: true })),
      // An album query that fails must never take the place results down with it.
      data.includeAlbums
        ? context
            .getBase44()
            .entities.Album.filter(
              {
                $or: [
                  { name: { $regex: pattern, $options: "i" } },
                  { place_name: { $regex: pattern, $options: "i" } },
                ],
              },
              { sort: "name", limit: 4 },
            )
            .catch(() => ({ items: [] }))
        : { items: [] },
    ]);
    if (found.results.length) cachePlace(key, found);
    return { ...found, albums: albumPage.items.map((a) => ({ id: a.id, name: a.name, place_name: a.place_name })) };
  });

export const reversePlace = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }))
  .handler(async ({ data }) => {
    const key = `r:${data.lat.toFixed(3)},${data.lng.toFixed(3)}`;
    if (placeCache.has(key)) return placeCache.get(key);
    const out = { place: await geocodeReverse(data.lat, data.lng) };
    if (out.place) cachePlace(key, out);
    return out;
  });

// The map's album list: one query for the albums this person may see, one batch for their
// covers. Only what a pin needs travels to the browser.
export const getMapAlbums = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const base = context.getBase44();
    // Access rules decide which albums come back; an album that inherits its place gets no pin.
    const albums = (await base.entities.Album.filter(
      {
        location_inherited: { $ne: true },
        lat: { $gte: -90, $lte: 90 },
        lng: { $gte: -180, $lte: 180 },
      },
      { sort: "name", limit: 500 },
    )).items;

    // One batch query for the stored covers; a cover this viewer may not read stays empty.
    const wanted = [...new Set(albums.flatMap((a) => [a.cover_media_id, a.auto_cover_media_id]).filter(Boolean))].slice(0, 200);
    const media = wanted.length
      ? (await base.entities.MediaItem.filter({ id: { $in: wanted } }, { limit: 200 })).items
      : [];
    const uriOf = new Map(media.map((m) => [m.id, m.file_uri_thumb || m.file_uri_display || m.file_uri_original]));
    const core = base.asServiceRole.integrations.Core;
    const signed = new Map();
    await Promise.all([...uriOf].map(async ([id, uri]) => {
      if (!uri) return;
      try {
        signed.set(id, (await core.CreateFileSignedUrl({ file_uri: uri, expires_in: 900 })).signed_url);
      } catch {
        /* a missing cover never breaks the map */
      }
    }));

    // The year range is two numbers, so the pins can be filtered without sending dates.
    const yearOf = (value) => {
      const year = Number(String(value || "").slice(0, 4));
      return Number.isFinite(year) && year > 1800 ? year : null;
    };

    return albums.map((a) => {
      const coverId = [a.cover_media_id, a.auto_cover_media_id].find((id) => id && signed.has(id));
      return {
        id: a.id,
        name: a.name,
        lat: a.lat,
        lng: a.lng,
        y0: yearOf(a.date_start),
        y1: yearOf(a.date_end) ?? yearOf(a.date_start),
        coverThumbUrl: coverId ? signed.get(coverId) : null,
      };
    });
  });

export const getAlbumPhotos = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ albumId: z.string().max(64), limit: z.number().int().min(1).max(12).optional() }))
  .handler(async ({ data, context }) => {
    const page = await context
      .getBase44()
      .entities.MediaItem.filter({ album_id: data.albumId, deleted_at: null }, { sort: "-taken_at", limit: data.limit || 6 });
    return page.items;
  });

const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};

// Suggests a place for an album whose photos mostly carry GPS.
export const suggestAlbumLocation = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ albumId: z.string().max(64) }))
  .handler(async ({ data, context }) => {
    const base = context.getBase44();
    const album = await base.entities.Album.get(data.albumId).catch(() => null);
    if (!album || album.lat != null) return { suggestion: null };

    const [withGps, total, page] = await Promise.all([
      base.entities.MediaItem.count({ album_id: album.id, deleted_at: null, gps_lat: { $exists: true } }),
      base.entities.MediaItem.count({ album_id: album.id, deleted_at: null }),
      base.entities.MediaItem.filter(
        { album_id: album.id, deleted_at: null, gps_lat: { $exists: true } },
        { sort: "-taken_at", limit: 60 },
      ),
    ]);
    if (total < 3 || withGps < 3 || withGps * 2 < total) return { suggestion: null };

    const points = page.items.filter((m) => m.gps_lat != null && m.gps_lng != null);
    if (!points.length) return { suggestion: null };
    const lat = median(points.map((m) => m.gps_lat));
    const lng = median(points.map((m) => m.gps_lng));

    const place = await geocodeReverse(lat, lng);
    return { suggestion: { lat, lng, name: place?.label || place?.name || null, photos: withGps, total } };
  });

// ---------- What this viewer may see, in numbers ----------

// Album cards must never show the global count or a cover the viewer cannot open.
export const getAlbumMeta = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ albumIds: z.array(z.string().max(64)).max(80) }))
  .handler(async ({ data, context }) => {
    if (!data.albumIds.length) return { meta: {} };
    const base = context.getBase44();
    const albums = (await base.entities.Album.filter({ id: { $in: data.albumIds } }, { limit: 80 })).items;
    return { meta: await albumMetaFor(base, albums) };
  });

// ---------- Legacy circles: no longer part of any access decision ----------
// Sharing is grants and groups now, so these three helpers only clean up old rows.

const circleInput = z.object({
  id: z.string().max(64).optional(),
  name: z.string().trim().min(1).max(60),
  member_emails: z.array(z.string().email().max(200)).max(200),
});

export const saveCircle = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(circleInput)
  .handler(async ({ data, context }) => {
    const base = context.getBase44();
    const payload = { name: data.name, member_emails: normEmails(data.member_emails) };
    if (!data.id) return base.entities.Circle.create(payload);
    const circle = await base.entities.Circle.get(data.id).catch(() => null);
    if (!circle || circle.created_by_id !== context.user.id) throw forbidden();
    return base.entities.Circle.update(data.id, payload);
  });

export const deleteCircle = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ id: z.string().max(64) }))
  .handler(async ({ data, context }) => {
    const base = context.getBase44();
    const circle = await base.entities.Circle.get(data.id).catch(() => null);
    if (!circle || circle.created_by_id !== context.user.id) throw forbidden();
    await base.entities.Circle.delete(data.id);
    return { ok: true };
  });

// How many shares use this circle, so the app can offer to update them.
export const circleUsage = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ id: z.string().max(64) }))
  .handler(async ({ data, context }) => {
    const base = context.getBase44();
    // Read as the caller: a circle you do not own is invisible, so its usage stays private.
    const mine = await base.entities.Circle.get(data.id).catch(() => null);
    if (!mine) throw forbidden();
    const [albums, media] = await Promise.all([
      base.entities.Album.count({ allowed_circle_ids: data.id }),
      base.entities.MediaItem.count({ allowed_circle_ids: data.id }),
    ]);
    return { albums, media, total: albums + media };
  });

// Rewrites every share that uses the circle with its current members.
export const applyCircle = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ id: z.string().max(64), previous_emails: z.array(z.string().max(200)).max(200).optional() }))
  .handler(async ({ data, context }) => {
    const sr = context.getBase44().asServiceRole;
    const circle = await sr.entities.Circle.get(data.id).catch(() => null);
    if (!circle || circle.created_by_id !== context.user.id) throw forbidden();
    const next = normEmails(circle.member_emails);
    const prev = normEmails(data.previous_emails || []);
    const merged = (rec) => normEmails([...next, ...normEmails(rec.allowed_emails).filter((e) => !prev.includes(e))]);

    const albums = await listAll(sr.entities.Album, { allowed_circle_ids: data.id });
    const media = await listAll(sr.entities.MediaItem, { allowed_circle_ids: data.id });
    const albumPatch = albums.map((a) => ({ id: a.id, allowed_emails: merged(a) }));
    const mediaPatch = media.map((m) => ({ id: m.id, allowed_emails: merged(m) }));
    for (let i = 0; i < albumPatch.length; i += 500) await sr.entities.Album.bulkUpdate(albumPatch.slice(i, i + 500));
    for (let i = 0; i < mediaPatch.length; i += 500) await sr.entities.MediaItem.bulkUpdate(mediaPatch.slice(i, i + 500));

    for (const a of albums) await recomputeTree(sr, a.id);
    if (media.length) {
      const fresh = await listAll(sr.entities.MediaItem, { allowed_circle_ids: data.id });
      await applyMediaVisibility(sr, fresh);
      await refreshStats(sr, [...new Set(fresh.map((m) => m.album_id))]);
    }
    return { albums: albums.length, media: media.length };
  });

// ---------- Duplicate finder ----------

const dupFields = (m) => ({
  id: m.id,
  album_id: m.album_id,
  extra_album_ids: m.extra_album_ids || [],
  dhash: m.dhash || null,
  sha256: m.sha256 || null,
  width: m.width || null,
  height: m.height || null,
  size_bytes: m.size_bytes || null,
  caption: m.caption || "",
  taken_at: m.taken_at || null,
  created_date: m.created_date || null,
  created_by_id: m.created_by_id,
  is_video: !!m.is_video,
  original_name: m.original_name || null,
});

// Reads run as the caller: photos this person may not see never enter the scan.
export const duplicateCandidates = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(
    z.object({
      albumId: z.string().max(64).nullable().optional(),
      includeSubs: z.boolean().optional(),
      cursor: z.string().max(300).nullable().optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const base = context.getBase44();
    let albumIds = null;
    if (data.albumId) {
      albumIds = [data.albumId];
      if (data.includeSubs) {
        const all = (await base.entities.Album.list({ sort: "name", limit: 500 })).items;
        const children = {};
        for (const a of all) if (a.parent_album_id) (children[a.parent_album_id] ||= []).push(a.id);
        const seen = new Set(albumIds);
        for (let i = 0; i < albumIds.length && albumIds.length < 200; i += 1) {
          for (const kid of children[albumIds[i]] || []) {
            if (!seen.has(kid)) {
              seen.add(kid);
              albumIds.push(kid);
            }
          }
        }
      }
    }
    const query = { deleted_at: null, ...(albumIds ? { album_id: { $in: albumIds.slice(0, 200) } } : {}) };
    const [page, total] = await Promise.all([
      base.entities.MediaItem.filter(query, { sort: "created_date", limit: 500, ...(data.cursor ? { cursor: data.cursor } : {}) }),
      base.entities.MediaItem.count(query),
    ]);
    return { items: page.items.map(dupFields), has_more: !!page.has_more, next_cursor: page.next_cursor || null, total };
  });

// Moves copies to the trash only after their caption and album memberships were merged into the kept photo.
export const mergeAndTrashDuplicates = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ keepId: z.string().max(64), removeIds: z.array(z.string().max(64)).min(1).max(100) }))
  .handler(async ({ data, context }) => {
    const base = context.getBase44();
    const keep = await base.entities.MediaItem.get(data.keepId).catch(() => null);
    if (!keep) throw forbidden();
    const page = await base.entities.MediaItem.filter({ id: { $in: data.removeIds } }, { limit: 100 });
    const allowed = page.items.filter((m) => m.id !== keep.id && (m.created_by_id === context.user.id || isAdmin(context.user)));
    const blocked = page.items.filter((m) => !allowed.includes(m));

    if (allowed.length) {
      const canEditKeep = keep.created_by_id === context.user.id || isAdmin(context.user);
      if (canEditKeep) {
        let caption = keep.caption || "";
        const extras = new Set(keep.extra_album_ids || []);
        for (const m of allowed) {
          const text = (m.caption || "").trim();
          if (text && !caption.includes(text)) caption = caption ? `${caption}\n${text}` : text;
          if (m.album_id && m.album_id !== keep.album_id) extras.add(m.album_id);
          for (const id of m.extra_album_ids || []) if (id !== keep.album_id) extras.add(id);
        }
        const patch = { extra_album_ids: [...extras].slice(0, 50) };
        if (caption !== (keep.caption || "")) patch.caption = caption;
        await base.entities.MediaItem.update(keep.id, patch);
      }
      const now = new Date().toISOString();
      await base.entities.MediaItem.bulkUpdate(allowed.map((m) => ({ id: m.id, deleted_at: now })));
      await refreshStats(base.asServiceRole, [...new Set([keep.album_id, ...allowed.map((m) => m.album_id)])]);
    }
    return { trashed: allowed.length, blocked: blocked.map((m) => ({ id: m.id, uploader: m.created_by_id })) };
  });

// Asks the uploader of the kept photo to remove the copies this person may not trash.
export const requestDuplicateRemoval = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ keepId: z.string().max(64), removeIds: z.array(z.string().max(64)).min(1).max(100) }))
  .handler(async ({ data, context }) => {
    const base = context.getBase44();
    const keep = await base.entities.MediaItem.get(data.keepId).catch(() => null);
    if (!keep) throw forbidden();
    const users = await base.asServiceRole.entities.User.list().catch(() => []);
    const owner = users.find((u) => u.id === keep.created_by_id);
    if (!owner?.email) throw forbidden();
    const me = context.user.display_name || context.user.full_name || context.user.email;
    // Sent for someone else, so it goes through the server, not the caller's own write rule.
    await base.asServiceRole.entities.Notification.create({
      user_email: owner.email.toLowerCase(),
      actor_name: me,
      type: "duplicate_request",
      message: `${me} ביקש/ה להעביר ${data.removeIds.length} כפילויות של תמונה שהעלית לסל המחזור.`,
      related_item_id: keep.id,
      related_item_ids: data.removeIds,
      related_album_id: keep.album_id || "",
      read: false,
      status: "pending",
    });
    return { ok: true };
  });

export const unreadNotifications = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const email = (context.user.email || "").toLowerCase();
    const count = await context.getBase44().entities.Notification.count({ user_email: email, read: false });
    return { count };
  });

// ---------- Account deletion ----------

// Deletes everything the caller owns, then the account itself. The service role is needed
// because a person cannot remove their own User record through their own permissions.
export const deleteMyAccount = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const sr = context.getBase44().asServiceRole;
    const me = context.user;
    const email = (me.email || "").toLowerCase();

    // Albums are deleted by ownership, never by who created them: an album handed to
    // someone else belongs to them now and must survive.
    const owned = await listAll(sr.entities.Album, { owner_id: me.id });
    for (const album of owned) {
      await sr.entities.MediaItem.deleteMany({ album_id: album.id });
      await dropAlbum(sr, album.id);
      await sr.entities.Album.delete(album.id);
    }

    // Their own photos and stories go next, wherever they sit.
    await sr.entities.Story.deleteMany({ created_by_id: me.id });
    await sr.entities.MediaItem.deleteMany({ uploader_id: me.id });
    await sr.entities.MediaItem.deleteMany({ created_by_id: me.id });
    await sr.entities.FaceTag.deleteMany({ created_by_id: me.id });
    await sr.entities.DuplicateDismissal.deleteMany({ created_by_id: me.id });
    await sr.entities.Notification.deleteMany({ user_email: email });
    // Every row that named them as a member of someone else's album or group.
    await dropUser(sr, me.id);

    // The person stays in the family tree; only the link to the deleted account goes.
    const people = await listAll(sr.entities.Person, { linked_user_email: email });
    for (const person of people) await sr.entities.Person.update(person.id, { linked_user_email: null });

    await sr.entities.User.delete(me.id);
    return { ok: true };
  });