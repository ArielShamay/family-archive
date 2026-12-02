import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import { albumMetaFor, applyMediaVisibility, listAll, recomputeTree, refreshStats } from "@/lib/archive.server";
import { normEmails } from "@/lib/visibility";
import { displayName, emailsById, hasUnread, notify } from "@/lib/notify.server";
import { PHOTON_REVERSE_URL, PHOTON_SEARCH_URL } from "@/lib/mapConfig";

const forbidden = () => Object.assign(new Error("Forbidden"), { status: 403 });
const isAdmin = (u) => u.role === "admin";
const ids = z.array(z.string().max(64)).max(200);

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
          const r = await core.CreateFileSignedUrl({ file_uri: uri, expires_in: 3600 });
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

export const recomputeVisibility = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ albumId: z.string().max(64) }))
  .handler(async ({ data, context }) => {
    const album = await context.getBase44().entities.Album.get(data.albumId);
    if (album.created_by_id !== context.user.id && !isAdmin(context.user)) throw forbidden();
    const sr = context.getBase44().asServiceRole;
    const updated = await recomputeTree(sr, album.id);
    await refreshStats(sr, [album.id]);
    return { updated };
  });

export const refreshAlbums = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ albumIds: z.array(z.string().max(64)).max(20) }))
  .handler(async ({ data, context }) => {
    const readable = await context.getBase44().entities.Album.filter({ id: { $in: data.albumIds } }, { limit: 20 });
    await refreshStats(context.getBase44().asServiceRole, readable.items.map((a) => a.id));
    return { ok: true };
  });

// Names and avatars of the family, for pickers and "uploaded by".
export const listFamily = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const sr = context.getBase44().asServiceRole;
    const users = await sr.entities.User.list();
    return Promise.all(
      users.map(async (u) => ({
        id: u.id,
        email: (u.email || "").toLowerCase(),
        name: u.display_name || u.full_name || u.email,
        role: u.role === "admin" ? "admin" : u.family_role || "contributor",
        avatar_url: u.avatar_uri
          ? (await sr.integrations.Core.CreateFileSignedUrl({ file_uri: u.avatar_uri, expires_in: 3600 })).signed_url
          : null,
      })),
    );
  });

// On sign-in: give the user the family role their invitation set (default contributor).
export const ensureMembership = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const u = context.user;
    if (u.role === "admin" || u.family_role) return { changed: false };
    const sr = context.getBase44().asServiceRole;
    const inv = (await sr.entities.Invitation.filter({ email: (u.email || "").toLowerCase() }, { limit: 1 })).items[0];
    await sr.entities.User.update(u.id, { family_role: inv?.family_role === "viewer" ? "viewer" : "contributor" });
    if (inv) await sr.entities.Invitation.update(inv.id, { status: "accepted" });
    return { changed: true };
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

// Single attempt: a slow or empty answer falls straight through to Nominatim instead of
// making the person wait through a retry.
async function photon(url) {
  const res = await fetch(url, {
    headers: { Accept: "application/json", "User-Agent": "FamilyArchive/1.0" },
    signal: AbortSignal.timeout(3500),
  });
  if (!res.ok) throw new Error("photon unavailable");
  const json = await res.json();
  if (!json || !(json.features || []).length) throw new Error("photon empty");
  return json;
}

// Photon handles Hebrew well, but its public instance is sometimes unreachable from server
// networks. Nominatim (the official OSM geocoder) is the free fallback: same map data, no key.
const NOMINATIM_SEARCH = "https://nominatim.openstreetmap.org/search";
const NOMINATIM_REVERSE = "https://nominatim.openstreetmap.org/reverse";
const ISRAEL_BOX = "34.2,33.4,35.9,29.4";

async function nominatim(url) {
  const res = await fetch(url, {
    headers: { Accept: "application/json", "User-Agent": "FamilyArchive/1.0 (family photo archive)" },
    signal: AbortSignal.timeout(7000),
  });
  if (!res.ok) throw new Error("nominatim unavailable");
  const json = await res.json();
  if (!json || json.error || (Array.isArray(json) && !json.length)) throw new Error("nominatim empty");
  return json;
}

// One Nominatim row -> the same place shape the pickers use.
function nominatimPlace(row) {
  if (!row) return null;
  const lat = Number(row.lat);
  const lng = Number(row.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const a = row.address || {};
  const display = String(row.display_name || "").split(",").map((p) => p.trim()).filter(Boolean);
  // The settlement first: for an album's place name "תל אביב" helps more than a street.
  const local = a.city || a.town || a.village || a.municipality || a.county || a.state;
  const name = local || row.name || display[0];
  if (!name) return null;
  const extra = [a.city, a.town, a.village, a.municipality, a.county, a.state, a.country]
    .filter((x, i, arr) => x && x !== name && arr.indexOf(x) === i);
  const detail = extra.slice(0, 3).join(" · ") || display.filter((p) => p !== name).slice(0, 2).join(" · ");
  const label = [name, extra[0]].filter(Boolean).slice(0, 2).join(", ") || name;
  return { id: String(row.osm_id || row.place_id || `${lat},${lng}`), name, detail, label, lat, lng };
}

// Photon first, then Nominatim: a dead geocoder must never look like "no results".
async function geocodeSearch(q) {
  try {
    const json = await photon(`${PHOTON_SEARCH_URL}?q=${encodeURIComponent(q)}&limit=6&lat=31.5&lon=35`);
    const results = (json.features || []).map(placeOf).filter(Boolean);
    if (results.length) return results;
  } catch {
    /* fall through to Nominatim */
  }
  try {
    const rows = await nominatim(
      `${NOMINATIM_SEARCH}?q=${encodeURIComponent(q)}&format=jsonv2&limit=6&accept-language=he&viewbox=${ISRAEL_BOX}&bounded=0`,
    );
    return rows.map(nominatimPlace).filter(Boolean);
  } catch {
    return [];
  }
}

// Reverse lookup for a tapped point or a photo's GPS.
async function geocodeReverse(lat, lng) {
  try {
    const json = await photon(`${PHOTON_REVERSE_URL}?lat=${lat}&lon=${lng}&limit=1`);
    const place = (json.features || []).map(placeOf).filter(Boolean)[0];
    if (place) return place;
  } catch {
    /* fall through to Nominatim */
  }
  try {
    const row = await nominatim(`${NOMINATIM_REVERSE}?lat=${lat}&lon=${lng}&format=jsonv2&accept-language=he`);
    return nominatimPlace(row);
  } catch {
    return null;
  }
}

// One Photon feature -> the shape the pickers use.
function placeOf(feature) {
  const p = feature?.properties || {};
  const lng = feature?.geometry?.coordinates?.[0];
  const lat = feature?.geometry?.coordinates?.[1];
  if (lat == null || lng == null) return null;
  const name = p.name || p.street || p.city || p.county || p.state || "";
  if (!name) return null;
  const detail = [p.city || p.county, p.state, p.country].filter((x, i, arr) => x && x !== name && arr.indexOf(x) === i).join(" · ");
  const label = [name, p.city || p.county || p.state, p.country]
    .filter((x, i, arr) => x && x !== name && arr.indexOf(x) === i)
    .slice(0, 2)
    .join(", ");
  return { id: String(p.osm_id || `${lat},${lng}`), name, detail, label: label || name, lat, lng };
}

export const searchPlaces = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ q: z.string().trim().min(2).max(80) }))
  .handler(async ({ data }) => {
    const key = `q:${data.q.toLowerCase()}`;
    const hit = placeCache.get(key);
    if (hit) return hit;
    // The Israel bias makes local places win over same-named places elsewhere.
    const results = await geocodeSearch(data.q);
    const out = { results };
    if (results.length) cachePlace(key, out);
    return out;
  });

export const reversePlace = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }))
  .handler(async ({ data }) => {
    const key = `r:${data.lat.toFixed(3)},${data.lng.toFixed(3)}`;
    const hit = placeCache.get(key);
    if (hit) return hit;
    const place = await geocodeReverse(data.lat, data.lng);
    const out = { place };
    if (place) cachePlace(key, out);
    return out;
  });

// Light album list for the map: readable albums only, each with a cover this user is allowed to see.
export const getMapAlbums = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const base = context.getBase44();
    const albums = (await base.entities.Album.list({ sort: "name", limit: 500 })).items;
    const photos = (await base.entities.MediaItem.filter({ deleted_at: null }, { sort: "-taken_at", limit: 400 })).items;

    const visible = new Map();
    const newest = new Map();
    const note = (m) => {
      if (!m?.id) return;
      visible.set(m.id, m);
      if (m.album_id && !newest.has(m.album_id)) newest.set(m.album_id, m);
    };
    photos.forEach(note);

    // Albums whose photos weren't in that first page: check their stored cover is readable.
    const wanted = albums
      .flatMap((a) => [a.cover_media_id, a.auto_cover_media_id])
      .filter((id) => id && !visible.has(id));
    if (wanted.length) {
      try {
        const page = await base.entities.MediaItem.filter({ id: { $in: [...new Set(wanted)].slice(0, 300) } }, { limit: 300 });
        page.items.forEach(note);
      } catch {
        /* a stale cover id must never break the whole map */
      }
    }

    // Counts are computed for this viewer only: a hidden photo never reaches a pin badge.
    const byId = new Map(albums.map((a) => [a.id, a]));
    const located = new Set(albums.filter((a) => !a.location_inherited && a.lat != null).map((a) => a.id));
    const childMap = {};
    for (const a of albums) if (a.parent_album_id) (childMap[a.parent_album_id] ||= []).push(a.id);
    const contributes = (album) => {
      let cur = album;
      for (let guard = 0; cur && guard < 20; guard += 1) {
        if (located.has(cur.id)) return true;
        cur = cur.parent_album_id ? byId.get(cur.parent_album_id) : null;
      }
      return false;
    };
    const counts = {};
    const targets = albums.filter(contributes);
    for (let i = 0; i < targets.length; i += 8) {
      await Promise.all(
        targets.slice(i, i + 8).map(async (a) => {
          counts[a.id] = await base.entities.MediaItem.count({
            album_id: { $in: [a.id, ...(childMap[a.id] || [])] },
            deleted_at: null,
          });
        }),
      );
    }

    return albums.map((a) => {
      // The chosen cover first, then the album's automatic cover, then the newest photo this user may see.
      const found =
        (a.cover_media_id && visible.get(a.cover_media_id)) ||
        (a.auto_cover_media_id && visible.get(a.auto_cover_media_id)) ||
        newest.get(a.id) ||
        null;
      return {
        id: a.id,
        name: a.name,
        parent_album_id: a.parent_album_id || null,
        lat: a.lat ?? null,
        lng: a.lng ?? null,
        place_name: a.place_name || null,
        location_inherited: !!a.location_inherited,
        date_start: a.date_start || null,
        date_end: a.date_end || null,
        photo_count: counts[a.id] || 0,
        cover_photo_id: found?.id || null,
        cover_thumbhash: found?.thumbhash || null,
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

// ---------- Circles (מעגלים) ----------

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
    await base.entities.Notification.create({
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