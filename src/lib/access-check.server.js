// Shared server-side guards. Every server function that touches an album starts here.
import { can, canGroup, rankOf } from "@/lib/access";
import { listAll, syncAlbums } from "@/lib/access-fanout.server";

// An album the caller may not open is "not found", never "forbidden": its existence is a secret.
export const notFound = () => Object.assign(new Error("Not found"), { status: 404 });
export const forbidden = (message = "Forbidden") => Object.assign(new Error(message), { status: 403 });
export const isAdmin = (user) => user?.role === "admin";

/** The caller's role on one album, read from the computed table. */
export async function albumRoleOf(sr, userId, albumId) {
  const album = await sr.entities.Album.get(albumId).catch(() => null);
  if (!album) return { album: null, role: null };
  const owner = album.owner_id || album.created_by_id;
  if (owner === userId) return { album, role: "owner" };
  if ((album.left_ids || []).includes(userId)) return { album, role: null };
  const rows = await sr.entities.AlbumAccess.filter({ album_id: albumId, user_id: userId }, { limit: 1 });
  return { album, role: rows.items[0]?.role || null };
}

/** Everything a server function needs before touching an album. 404 without a role. */
export async function assertCan(sr, user, albumId, action, ctx = {}) {
  const { album, role } = await albumRoleOf(sr, user.id, albumId);
  if (!album || !role) throw notFound();
  if (!can(role, action, ctx)) throw forbidden();
  return { album, role };
}

/** The caller's role in one group, from its membership row. The founder is always the owner. */
export async function groupRoleIn(sr, userId, groupId) {
  const group = await sr.entities.Group.get(groupId).catch(() => null);
  if (!group) return { group: null, role: null };
  if ((group.owner_id || group.created_by_id) === userId) return { group, role: "owner" };
  const row = await sr.entities.GroupMember.filter({ group_id: groupId, user_id: userId }, { limit: 1 });
  const found = row.items[0];
  if (found) return { group, role: found.role || "member" };
  // A membership written before roles existed still lets its person in.
  return { group, role: (group.member_ids || []).includes(userId) ? "member" : null };
}

/** Everything a server function needs before changing a group. 404 without a role. */
export async function assertGroupCan(sr, user, groupId, action, ctx = {}) {
  const { group, role } = await groupRoleIn(sr, user.id, groupId);
  if (!group || !role) throw notFound();
  if (!canGroup(role, action, ctx)) throw forbidden();
  return { group, role };
}

/** Ids this person blocked, and ids that blocked them. Both directions close the door. */
export async function blockedIds(sr, userId) {
  const rows = await listAll(sr.entities.UserBlock, {});
  const out = new Set();
  for (const row of rows) {
    if (row.blocker_id === userId) out.add(row.blocked_id);
    if (row.blocked_id === userId) out.add(row.blocker_id);
  }
  return out;
}

/** Turns every waiting share for this address into a real grant. Called on sign-in. */
export async function claimPendingShares(sr, user) {
  const email = (user?.email || "").toLowerCase();
  if (!email) return 0;
  const pending = await listAll(sr.entities.PendingShare, { email, status: "pending" });
  if (!pending.length) return 0;
  const albums = [];
  for (const row of pending) {
    const album = await sr.entities.Album.get(row.album_id).catch(() => null);
    if (!album) {
      await sr.entities.PendingShare.update(row.id, { status: "cancelled" });
      continue;
    }
    const existing = await sr.entities.AlbumGrant.filter(
      { album_id: row.album_id, principal_type: "user", principal_id: user.id },
      { limit: 1 },
    );
    const payload = {
      album_id: row.album_id,
      principal_type: "user",
      principal_id: user.id,
      role: row.role,
      granted_by: row.invited_by,
      album_owner_id: album.owner_id || album.created_by_id,
    };
    // A waiting share never lowers a permission the person already holds: it can only
    // add one, or keep the stronger of the two.
    const current = existing.items[0];
    if (current) {
      const keep = rankOf(current.role) >= rankOf(row.role) ? current.role : row.role;
      await sr.entities.AlbumGrant.update(current.id, { role: keep });
    } else {
      await sr.entities.AlbumGrant.create(payload);
    }
    await sr.entities.PendingShare.update(row.id, { status: "claimed" });
    albums.push(row.album_id);
  }
  if (albums.length) await syncAlbums(sr, albums);
  return albums.length;
}