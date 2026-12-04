// Keeps AlbumAccess, Album.viewer_ids and User.album_ids in step with the grants.
// Server only: every write here runs with the service role, after a server function
// has already decided that the caller is allowed to cause it.
import { roleOnAlbum } from "./access.js";

const CHUNK = 500;

/** Every page of a query, up to a sane ceiling. */
export async function listAll(entity, query, sort) {
  const out = [];
  let cursor = null;
  for (let i = 0; i < 40; i += 1) {
    const page = await entity.filter(query, {
      limit: CHUNK,
      ...(sort ? { sort } : {}),
      ...(cursor ? { cursor } : {}),
    });
    out.push(...page.items);
    if (!page.has_more) break;
    cursor = page.next_cursor;
  }
  return out;
}

const chunked = (list, size = CHUNK) => {
  const out = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
};

/** groupId → [userId] and userId → [groupId], from one read of GroupMember. */
export async function loadGroups(sr) {
  const rows = await listAll(sr.entities.GroupMember, {});
  const byGroup = new Map();
  const byUser = new Map();
  for (const row of rows) {
    if (!byGroup.has(row.group_id)) byGroup.set(row.group_id, []);
    byGroup.get(row.group_id).push(row.user_id);
    if (!byUser.has(row.user_id)) byUser.set(row.user_id, []);
    byUser.get(row.user_id).push(row.group_id);
  }
  return { byGroup: Object.fromEntries(byGroup), byUser, rows };
}

/** Both directions of a block close the door. */
export async function loadBlocks(sr) {
  const rows = await listAll(sr.entities.UserBlock, {});
  const pairs = new Set();
  for (const row of rows) {
    pairs.add(`${row.blocker_id}|${row.blocked_id}`);
    pairs.add(`${row.blocked_id}|${row.blocker_id}`);
  }
  return pairs;
}

const isBlocked = (pairs, a, b) => (a && b ? pairs.has(`${a}|${b}`) : false);

export async function loadGrants(sr, albumIds) {
  const out = [];
  for (const ids of chunked(albumIds)) {
    if (!ids.length) continue;
    out.push(...(await listAll(sr.entities.AlbumGrant, { album_id: { $in: ids } })));
  }
  return out;
}

export async function loadAlbums(sr) {
  const albums = await listAll(sr.entities.Album, {}, "name");
  return new Map(albums.map((a) => [a.id, a]));
}

/** The album followed by its parent chain, deepest last. */
export function chainOf(album, albumsById) {
  const chain = [album];
  let current = album;
  for (let i = 0; i < 20 && current?.parent_album_id; i += 1) {
    const parent = albumsById.get(current.parent_album_id);
    if (!parent || chain.includes(parent)) break;
    chain.push(parent);
    current = parent;
  }
  return chain;
}

/**
 * userId → effective role for one album: the album's own grants, the groups it was
 * shared with, and everything its ancestors grant. The owner is always the owner.
 */
export function rolesForAlbum(album, { albumsById, grantsByAlbum, groups, blocks }) {
  const ownerId = album.owner_id || album.created_by_id;
  const chain = chainOf(album, albumsById);
  const own = grantsByAlbum.get(album.id) || [];
  const inherited = chain.slice(1).flatMap((a) => grantsByAlbum.get(a.id) || []);

  const candidates = new Set();
  if (ownerId) candidates.add(ownerId);
  for (const grant of [...own, ...inherited]) {
    if (grant.principal_type === "user") candidates.add(grant.principal_id);
    else for (const member of groups[grant.principal_id] || []) candidates.add(member);
  }

  const roles = new Map();
  for (const userId of candidates) {
    const role = roleOnAlbum({
      userId,
      ownerId,
      grants: own,
      ancestorGrants: inherited,
      groupMembers: groups,
      blocked: isBlocked(blocks, userId, ownerId),
      // Someone who left stays out, even when a group grant would let them back in.
      left: (album.left_ids || []).includes(userId),
    });
    if (role) roles.set(userId, role);
  }
  return { ownerId, roles };
}

async function upsertRows(entity, rows) {
  for (const part of chunked(rows)) {
    if (!part.length) continue;
    if (entity.bulkCreate) await entity.bulkCreate(part);
  }
}

async function updateRows(entity, rows) {
  for (const part of chunked(rows)) {
    if (!part.length) continue;
    await entity.bulkUpdate(part);
  }
}

async function deleteRows(entity, ids) {
  for (const part of chunked(ids)) {
    if (!part.length) continue;
    await entity.deleteMany({ id: { $in: part } });
  }
}

/**
 * Rewrites one album's access rows and viewer list, then refreshes the album list of
 * everyone whose access changed. Removals happen before additions, so a grant that is
 * being narrowed never leaves a moment where the old rights still apply.
 */
export async function syncAlbum(sr, albumId, ctx) {
  const shared = ctx || (await contextFor(sr, [albumId]));
  const album = shared.albumsById.get(albumId);
  if (!album) return { removed: 0, added: 0, changed: 0, users: [] };

  const { ownerId, roles } = rolesForAlbum(album, shared);
  const existing = await listAll(sr.entities.AlbumAccess, { album_id: albumId });
  const byUser = new Map(existing.map((row) => [row.user_id, row]));

  const toRemove = existing.filter((row) => !roles.has(row.user_id));
  const toAdd = [];
  const toUpdate = [];
  // Everyone whose row is written, by id: the map is keyed by user, so a changed
  // role is remembered here and reaches syncUsers.
  const touchedUsers = new Set(toRemove.map((row) => row.user_id));
  for (const [userId, role] of roles) {
    const row = byUser.get(userId);
    if (!row) {
      toAdd.push({ album_id: albumId, user_id: userId, role, owner_id: ownerId });
      touchedUsers.add(userId);
    } else if (row.role !== role || row.owner_id !== ownerId) {
      toUpdate.push({ id: row.id, role, owner_id: ownerId });
      touchedUsers.add(userId);
    }
  }

  if (toRemove.length) await deleteRows(sr.entities.AlbumAccess, toRemove.map((row) => row.id));
  if (toAdd.length) await upsertRows(sr.entities.AlbumAccess, toAdd);
  if (toUpdate.length) await updateRows(sr.entities.AlbumAccess, toUpdate);

  const viewerIds = [...roles.keys()].sort();
  const current = [...(album.viewer_ids || [])].sort();
  if (viewerIds.join() !== current.join() || album.owner_id !== ownerId) {
    await sr.entities.Album.update(albumId, { viewer_ids: viewerIds, owner_id: ownerId });
  }

  return { removed: toRemove.length, added: toAdd.length, changed: toUpdate.length, users: [...touchedUsers] };
}

/** The shared in-memory context one fan-out run works from. */
export async function contextFor(sr, albumIds) {
  const [albumsById, groups, blocks] = await Promise.all([loadAlbums(sr), loadGroups(sr), loadBlocks(sr)]);
  // No list means the whole archive (rebuild and the consistency report).
  const wanted = new Set(albumIds && albumIds.length ? albumIds : albumsById.keys());
  // Ancestors matter too: a grant on a parent reaches its children.
  for (const id of [...wanted]) {
    const album = albumsById.get(id);
    for (const ancestor of album ? chainOf(album, albumsById) : []) wanted.add(ancestor.id);
  }
  const grants = await loadGrants(sr, [...wanted]);
  const grantsByAlbum = new Map();
  for (const grant of grants) {
    if (!grantsByAlbum.has(grant.album_id)) grantsByAlbum.set(grant.album_id, []);
    grantsByAlbum.get(grant.album_id).push(grant);
  }
  // `wanted` is remembered so a run never trusts a context that never read an album's grants.
  return { albumsById, groups: groups.byGroup, blocks, grantsByAlbum, wanted };
}

/** Recomputes a set of albums, then the album list of everyone affected. */
export async function syncAlbums(sr, albumIds, ctx) {
  const ids = [...new Set(albumIds)].filter(Boolean);
  if (!ids.length) return { albums: 0, users: 0 };
  // A context that never read one of these albums is no context at all.
  const usable = ctx && ctx.wanted && ids.every((id) => ctx.wanted.has(id));
  const shared = usable ? ctx : await contextFor(sr, ids);
  const touched = new Set();
  let albums = 0;
  for (const id of ids) {
    const result = await syncAlbum(sr, id, shared);
    albums += 1;
    for (const userId of result.users) touched.add(userId);
  }
  const users = await syncUsers(sr, [...touched]);
  return { albums, users };
}

/** A sub-album inherits, so a change on a parent reaches its whole subtree. */
export async function syncAlbumTree(sr, albumId, ctx) {
  const shared = ctx || (await contextFor(sr, [albumId]));
  const ids = [albumId];
  for (let i = 0; i < ids.length && ids.length < 500; i += 1) {
    for (const album of shared.albumsById.values()) {
      if (album.parent_album_id === ids[i] && !ids.includes(album.id)) ids.push(album.id);
    }
  }
  // The subtree is known now, so its own grants are read before anything is written.
  return syncAlbums(sr, ids, null);
}

/** Every album shared with a group, after its membership changed. */
export async function syncGroup(sr, groupId, ctx) {
  const grants = await listAll(sr.entities.AlbumGrant, { principal_type: "group", principal_id: groupId });
  const albumIds = [...new Set(grants.map((grant) => grant.album_id))];
  if (!albumIds.length) return { albums: 0, users: 0 };
  return syncAlbums(sr, albumIds, ctx);
}

// Roles that may put a photo into an album. A viewer is deliberately absent: being able
// to open an album is not permission to write into it.
const UPLOAD_ROLES = new Set(["owner", "admin", "contributor"]);

/**
 * Rebuilds User.album_ids and User.upload_album_ids from AlbumAccess, which is the source
 * of truth for both reads and writes.
 */
export async function syncUsers(sr, userIds) {
  const ids = [...new Set(userIds)].filter(Boolean);
  if (!ids.length) return 0;
  let changed = 0;
  for (const part of chunked(ids, 200)) {
    const rows = await listAll(sr.entities.AlbumAccess, { user_id: { $in: part } });
    const byUser = new Map();
    const uploadByUser = new Map();
    for (const row of rows) {
      if (!byUser.has(row.user_id)) byUser.set(row.user_id, []);
      byUser.get(row.user_id).push(row.album_id);
      if (!UPLOAD_ROLES.has(row.role)) continue;
      if (!uploadByUser.has(row.user_id)) uploadByUser.set(row.user_id, []);
      uploadByUser.get(row.user_id).push(row.album_id);
    }
    const users = (await sr.entities.User.filter({ id: { $in: part } }, { limit: 200 })).items;
    for (const user of users) {
      const next = [...new Set(byUser.get(user.id) || [])].sort();
      const nextUpload = [...new Set(uploadByUser.get(user.id) || [])].sort();
      const current = [...(user.album_ids || [])].sort();
      const currentUpload = [...(user.upload_album_ids || [])].sort();
      if (next.join() === current.join() && nextUpload.join() === currentUpload.join()) continue;
      await sr.entities.User.update(user.id, { album_ids: next, upload_album_ids: nextUpload });
      changed += 1;
    }
  }
  return changed;
}

/** An album that was deleted takes its grants and access rows with it. */
export async function dropAlbum(sr, albumId) {
  const rows = await listAll(sr.entities.AlbumAccess, { album_id: albumId });
  await sr.entities.AlbumAccess.deleteMany({ album_id: albumId });
  await sr.entities.AlbumGrant.deleteMany({ album_id: albumId });
  await syncUsers(sr, rows.map((row) => row.user_id));
  return rows.length;
}

/** A person who left the app takes every row that named them. */
export async function dropUser(sr, userId) {
  await sr.entities.AlbumAccess.deleteMany({ user_id: userId });
  await sr.entities.AlbumGrant.deleteMany({ principal_type: "user", principal_id: userId });
  await sr.entities.GroupMember.deleteMany({ user_id: userId });
  await sr.entities.UserBlock.deleteMany({ blocker_id: userId });
  await sr.entities.UserBlock.deleteMany({ blocked_id: userId });
  return true;
}

/** Recomputes everything from grants and memberships, resumable, and reports what it did. */
export async function rebuild(sr) {
  const job = await sr.entities.AccessJob.create({ kind: "rebuild", state: "running", cursor: "" });
  try {
    const shared = await contextFor(sr, []);
    const albums = [...shared.albumsById.values()].sort((a, b) => (a.id < b.id ? -1 : 1));
    const touched = new Set();
    let done = 0;
    for (const album of albums) {
      const result = await syncAlbum(sr, album.id, shared);
      for (const userId of result.users) touched.add(userId);
      done += 1;
      if (done % 25 === 0) await sr.entities.AccessJob.update(job.id, { cursor: album.id });
    }
    const users = await syncUsers(sr, [...touched]);
    await sr.entities.AccessJob.update(job.id, { state: "done", cursor: "", note: `albums:${done} users:${users}` });
    return { albums: done, users };
  } catch (error) {
    await sr.entities.AccessJob.update(job.id, { state: "failed", note: String(error?.message || error).slice(0, 300) });
    throw error;
  }
}

/** Compares the computed truth with the stored rows. Read-only. */
export async function report(sr) {
  const shared = await contextFor(sr, []);
  const stored = await listAll(sr.entities.AlbumAccess, {});
  const byAlbum = new Map();
  for (const row of stored) {
    if (!byAlbum.has(row.album_id)) byAlbum.set(row.album_id, new Map());
    byAlbum.get(row.album_id).set(row.user_id, row.role);
  }
  const deviations = [];
  let checked = 0;
  for (const album of shared.albumsById.values()) {
    const { roles } = rolesForAlbum(album, shared);
    const rows = byAlbum.get(album.id) || new Map();
    checked += 1;
    for (const [userId, role] of roles) {
      if (!rows.has(userId)) deviations.push({ album: album.id, user: userId, issue: "missing", expected: role });
      else if (rows.get(userId) !== role) deviations.push({ album: album.id, user: userId, issue: "role", expected: role, found: rows.get(userId) });
    }
    for (const userId of rows.keys()) {
      if (!roles.has(userId)) deviations.push({ album: album.id, user: userId, issue: "extra", found: rows.get(userId) });
    }
    const viewers = [...roles.keys()].sort().join();
    if (viewers !== [...(album.viewer_ids || [])].sort().join()) {
      deviations.push({ album: album.id, issue: "viewer_ids" });
    }
  }
  return { albums: checked, rows: stored.length, deviations: deviations.slice(0, 50), total: deviations.length };
}