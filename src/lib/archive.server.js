// Server-only helpers: visibility math, paging and album stats.

const PRIVATE = { v: "private", emails: [] };
const FAMILY = { v: "family", emails: [] };

const norm = (emails) => [...new Set((emails || []).map((e) => String(e).trim().toLowerCase()).filter(Boolean))];

// A setting can only narrow access, never widen it.
export function combine(a, b) {
  if (a.v === "private" || b.v === "private") return PRIVATE;
  if (a.v === "family") return b;
  if (b.v === "family") return a;
  const set = new Set(b.emails);
  return { v: "selected", emails: a.emails.filter((e) => set.has(e)) };
}

export function ownSetting(rec) {
  const v = rec.visibility && rec.visibility !== "inherit" ? rec.visibility : "family";
  return v === "selected" ? { v, emails: norm(rec.allowed_emails) } : v === "private" ? PRIVATE : FAMILY;
}

const storedEffective = (album) =>
  album.effective_visibility ? { v: album.effective_visibility, emails: norm(album.effective_viewers) } : ownSetting(album);

export async function listAll(entity, query) {
  const out = [];
  let cursor;
  do {
    const page = await entity.filter(query, { limit: 500, ...(cursor ? { cursor } : {}) });
    out.push(...page.items);
    cursor = page.has_more ? page.next_cursor : null;
  } while (cursor);
  return out;
}

async function applyToMedia(sr, items, albumEff) {
  const changes = [];
  for (const m of items) {
    const eff = combine(albumEff, ownSetting(m));
    const same = m.effective_visibility === eff.v && norm(m.effective_viewers).join() === eff.emails.join();
    if (!same) changes.push({ id: m.id, effective_visibility: eff.v, effective_viewers: eff.emails });
  }
  for (let i = 0; i < changes.length; i += 500) await sr.entities.MediaItem.bulkUpdate(changes.slice(i, i + 500));
  return changes.length;
}

export async function albumEffective(sr, album) {
  if (!album.parent_album_id) return ownSetting(album);
  const parent = await sr.entities.Album.get(album.parent_album_id);
  return combine(storedEffective(parent), ownSetting(album));
}

// Recomputes the album, its photos, and every sub-album below it.
export async function recomputeTree(sr, albumId, depth = 0) {
  const album = await sr.entities.Album.get(albumId);
  const eff = await albumEffective(sr, album);
  await sr.entities.Album.update(album.id, { effective_visibility: eff.v, effective_viewers: eff.emails });
  let updated = await applyToMedia(sr, await listAll(sr.entities.MediaItem, { album_id: album.id }), eff);
  if (depth < 3) {
    for (const child of await listAll(sr.entities.Album, { parent_album_id: album.id })) {
      updated += await recomputeTree(sr, child.id, depth + 1);
    }
  }
  return updated;
}

export async function applyMediaVisibility(sr, items) {
  const byAlbum = {};
  for (const m of items) (byAlbum[m.album_id] ||= []).push(m);
  for (const [albumId, list] of Object.entries(byAlbum)) {
    const album = await sr.entities.Album.get(albumId);
    await applyToMedia(sr, list, storedEffective(album));
  }
  return Object.keys(byAlbum);
}

export async function refreshStats(sr, albumIds) {
  const queue = [...new Set(albumIds.filter(Boolean))];
  const done = new Set();
  while (queue.length) {
    const id = queue.shift();
    if (done.has(id)) continue;
    done.add(id);
    const album = await sr.entities.Album.get(id).catch(() => null);
    if (!album) continue;
    const children = await listAll(sr.entities.Album, { parent_album_id: id });
    const q = { album_id: { $in: [id, ...children.map((c) => c.id)] }, deleted_at: null };
    const [count, first, last, cover] = await Promise.all([
      sr.entities.MediaItem.count(q),
      sr.entities.MediaItem.filter(q, { sort: "taken_at", limit: 1 }),
      sr.entities.MediaItem.filter(q, { sort: "-taken_at", limit: 1 }),
      sr.entities.MediaItem.filter({ ...q, effective_visibility: "family", is_video: { $ne: true } }, { sort: "taken_at", limit: 1 }),
    ]);
    const patch = { photo_count: count, last_activity_at: new Date().toISOString() };
    if (!album.dates_manual) {
      patch.date_start = first.items[0]?.taken_at?.slice(0, 10) || null;
      patch.date_end = last.items[0]?.taken_at?.slice(0, 10) || null;
    }
    patch.auto_cover_media_id = cover.items[0]?.id || null;
    if (!album.cover_media_id) patch.cover_thumbhash = cover.items[0]?.thumbhash || null;
    await sr.entities.Album.update(id, patch);
    if (album.parent_album_id) queue.push(album.parent_album_id);
  }
}