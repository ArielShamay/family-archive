import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import { applyMediaVisibility, listAll, recomputeTree, refreshStats } from "@/lib/archive.server";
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

async function photon(url) {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const res = await fetch(url, {
        headers: { Accept: "application/json", "User-Agent": "FamilyArchive/1.0" },
        signal: AbortSignal.timeout(6000),
      });
      if (res.ok) return await res.json();
    } catch {
      /* the geocoder is occasionally unavailable: retry once, then degrade */
    }
    if (attempt === 0) await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error("photon unavailable");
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
    try {
      // lat/lon bias makes Israeli places win over same-named places elsewhere.
      const json = await photon(`${PHOTON_SEARCH_URL}?q=${encodeURIComponent(data.q)}&limit=6&lat=31.5&lon=35`);
      const out = { results: (json.features || []).map(placeOf).filter(Boolean) };
      cachePlace(key, out);
      return out;
    } catch {
      return { results: [] };
    }
  });

export const reversePlace = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }))
  .handler(async ({ data }) => {
    const key = `r:${data.lat.toFixed(3)},${data.lng.toFixed(3)}`;
    const hit = placeCache.get(key);
    if (hit) return hit;
    try {
      const json = await photon(`${PHOTON_REVERSE_URL}?lat=${data.lat}&lon=${data.lng}&limit=1`);
      const out = { place: (json.features || []).map(placeOf).filter(Boolean)[0] || null };
      cachePlace(key, out);
      return out;
    } catch {
      return { place: null };
    }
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
        photo_count: a.photo_count || 0,
        cover_photo_id: found?.id || null,
        cover_thumbhash: found?.thumbhash || a.cover_thumbhash || null,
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

    let place = null;
    try {
      const json = await photon(`${PHOTON_REVERSE_URL}?lat=${lat}&lon=${lng}&limit=1`);
      place = (json.features || []).map(placeOf).filter(Boolean)[0] || null;
    } catch {
      place = null;
    }
    return { suggestion: { lat, lng, name: place?.label || place?.name || null, photos: withGps, total } };
  });