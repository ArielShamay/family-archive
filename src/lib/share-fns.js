import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import { can, canGrant, canGroupGrant, canManageTarget, ROLE_LABEL } from "@/lib/access";
import { albumRoleOf, assertCan, blockedIds, forbidden, groupRoleIn, notFound } from "@/lib/access-check.server";
import { listAll, syncAlbumTree } from "@/lib/access-fanout.server";
import { displayName, emailsById, notify } from "@/lib/notify.server";

const roleEnum = z.enum(["admin", "contributor", "viewer"]);
const principalEnum = z.enum(["user", "group"]);

async function upsertGrant(sr, { albumId, principalType, principalId, role, ownerId, actorId }) {
  const existing = await sr.entities.AlbumGrant.filter(
    { album_id: albumId, principal_type: principalType, principal_id: principalId },
    { limit: 1 },
  );
  const row = existing.items[0];
  if (row) {
    await sr.entities.AlbumGrant.update(row.id, { role, album_owner_id: ownerId });
    return row.id;
  }
  const created = await sr.entities.AlbumGrant.create({
    album_id: albumId,
    principal_type: principalType,
    principal_id: principalId,
    role,
    granted_by: actorId,
    album_owner_id: ownerId,
  });
  return created.id;
}

async function labelOf(sr, viewerId, grant, cache) {
  if (grant.principal_type === "user") {
    const profiles = await listAll(sr.entities.UserProfile, { user_id: grant.principal_id });
    return {
      kind: "user",
      id: grant.principal_id,
      name: profiles[0]?.display_name || "בן משפחה",
      handle: profiles[0]?.handle || "",
    };
  }
  if (!cache.has(grant.principal_id)) {
    const group = await sr.entities.Group.get(grant.principal_id).catch(() => null);
    const rows = group ? await listAll(sr.entities.GroupMember, { group_id: group.id }) : [];
    // A member sees the group's name and who is in it; anyone else sees only its size.
    const mine = rows.some((row) => row.user_id === viewerId);
    cache.set(grant.principal_id, { group, count: rows.length, mine });
  }
  const { group, count, mine } = cache.get(grant.principal_id);
  if (mine) {
    const rows = await listAll(sr.entities.GroupMember, { group_id: group.id });
    const profiles = await listAll(sr.entities.UserProfile, { user_id: { $in: rows.map((r) => r.user_id) } });
    const nameOf = new Map(profiles.map((p) => [p.user_id, p.display_name || ""]));
    return {
      kind: "group",
      id: grant.principal_id,
      name: group.name,
      count,
      mine,
      members: rows.map((row) => nameOf.get(row.user_id) || "").filter(Boolean),
    };
  }
  return { kind: "group", id: grant.principal_id, name: "קבוצה משותפת", count, mine };
}

/**
 * Called right after an album is created (or its parent changes): names the creator the
 * owner and computes its access rows, so the album can be uploaded to at once.
 */
export const ensureAlbumAccess = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ albumId: z.string().max(64) }))
  .handler(async ({ data, context }) => {
    const sr = context.getBase44().asServiceRole;
    const album = await sr.entities.Album.get(data.albumId).catch(() => null);
    if (!album) throw notFound();
    if ((album.owner_id || album.created_by_id) !== context.user.id && context.user.role !== "admin") throw forbidden();
    if (!album.owner_id) await sr.entities.Album.update(album.id, { owner_id: album.created_by_id });
    await syncAlbumTree(sr, album.id);
    return { ok: true };
  });

export const listShares = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ albumId: z.string().max(64) }))
  .handler(async ({ data, context }) => {
    const sr = context.getBase44().asServiceRole;
    const { album, role } = await assertCan(sr, context.user, data.albumId, "manageSharing");
    const grants = await listAll(sr.entities.AlbumGrant, { album_id: album.id });
    const cache = new Map();
    const shares = [];
    for (const grant of grants) {
      shares.push({
        principalType: grant.principal_type,
        principalId: grant.principal_id,
        role: grant.role,
        ...(await labelOf(sr, context.user.id, grant, cache)),
      });
    }
    // Everyone the album reaches, with where their permission comes from: a direct share
    // or a group. This is the list the sheet shows, so nobody wonders why they are in it.
    const access = await listAll(sr.entities.AlbumAccess, { album_id: album.id });
    const direct = new Map(grants.filter((g) => g.principal_type === "user").map((g) => [g.principal_id, g.role]));
    const viaGroup = new Map();
    for (const grant of grants.filter((g) => g.principal_type === "group")) {
      const rows = await listAll(sr.entities.GroupMember, { group_id: grant.principal_id });
      const group = await sr.entities.Group.get(grant.principal_id).catch(() => null);
      for (const row of rows) if (!viaGroup.has(row.user_id)) viaGroup.set(row.user_id, group?.name || "קבוצה");
    }
    const peopleProfiles = access.length
      ? await listAll(sr.entities.UserProfile, { user_id: { $in: access.map((row) => row.user_id) } })
      : [];
    const profileOf = new Map(peopleProfiles.map((p) => [p.user_id, p]));
    const people = access
      .map((row) => ({
        id: row.user_id,
        role: row.role,
        name: profileOf.get(row.user_id)?.display_name || "",
        source: direct.has(row.user_id) ? "direct" : viaGroup.get(row.user_id) || "",
      }))
      .sort((a, b) => (a.role === "owner" ? -1 : b.role === "owner" ? 1 : a.name.localeCompare(b.name, "he")));

    const pending = await listAll(sr.entities.PendingShare, { album_id: album.id, status: "pending" });
    const ownerId = album.owner_id || album.created_by_id;
    const ownerProfiles = await listAll(sr.entities.UserProfile, { user_id: ownerId });
    return {
      album: { id: album.id, name: album.name },
      myRole: role,
      owner: { id: ownerId, name: ownerProfiles[0]?.display_name || "" },
      shares,
      people,
      pending: pending.map((row) => ({ id: row.id, email: row.email, role: row.role })),
    };
  });

export const setShare = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(
    z.object({ albumId: z.string().max(64), principalType: principalEnum, principalId: z.string().max(64), role: roleEnum }),
  )
  .handler(async ({ data, context }) => {
    const sr = context.getBase44().asServiceRole;
    const { album, role } = await assertCan(sr, context.user, data.albumId, "manageSharing");
    if (!canGrant(role, data.role)) throw forbidden("אין לך הרשאה לתת את התפקיד הזה");

    let sharedGroup = null;
    if (data.principalType === "group") {
      // Two keys turn at once: a say in the album, and a say in the group.
      const { group, role: groupRole } = await groupRoleIn(sr, context.user.id, data.principalId);
      if (!group) throw notFound();
      if (!canGroupGrant(groupRole)) throw forbidden("רק מייסד או מנהל הקבוצה יכול לשתף אותה");
      sharedGroup = group;
    } else {
      if (data.principalId === context.user.id) throw forbidden();
      if ((await blockedIds(sr, context.user.id)).has(data.principalId)) throw forbidden("חסמת את המשתמש הזה");
      // The target's current role matters as much as the new one: an admin never
      // demotes another admin, and nobody re-ranks the owner.
      const target = await albumRoleOf(sr, data.principalId, album.id);
      if (target.role && !canManageTarget(role, target.role, data.role)) {
        throw forbidden("רק המייסד יכול לשנות הרשאה של מנהל");
      }
    }

    const ownerId = album.owner_id || album.created_by_id;
    await upsertGrant(sr, {
      albumId: album.id,
      principalType: data.principalType,
      principalId: data.principalId,
      role: data.role,
      ownerId,
      actorId: context.user.id,
    });

    // A fresh share lifts an earlier "left the album".
    if (data.principalType === "user" && (album.left_ids || []).includes(data.principalId)) {
      await sr.entities.Album.update(album.id, {
        left_ids: (album.left_ids || []).filter((id) => id !== data.principalId),
      });
    }

    await syncAlbumTree(sr, album.id);

    const actor = displayName(context.user);
    if (data.principalType === "user") {
      const users = await sr.entities.User.filter({ id: data.principalId }, "-created_date", 1, 0);
      const email = (users[0]?.email || "").toLowerCase();
      if (email) {
        await notify(sr, {
          email,
          actor,
          type: "album_shared",
          message: `שיתפו איתך את האלבום "${album.name}" בתפקיד ${ROLE_LABEL[data.role]}`,
          albumId: album.id,
        }).catch(() => {});
      }
    } else if (sharedGroup) {
      // A group share names the group, so each member knows why the album appeared.
      const members = (await listAll(sr.entities.GroupMember, { group_id: sharedGroup.id })).slice(0, 100);
      const emailOf = await emailsById(sr);
      const me = (context.user.email || "").toLowerCase();
      for (const row of members) {
        const email = emailOf.get(row.user_id);
        if (!email || email === me) continue;
        await notify(sr, {
          email,
          actor,
          type: "album_shared",
          message: `האלבום "${album.name}" שותף עם "${sharedGroup.name}" בתפקיד ${ROLE_LABEL[data.role]}`,
          albumId: album.id,
        }).catch(() => {});
      }
    }
    return { ok: true };
  });

export const removeShare = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ albumId: z.string().max(64), principalType: principalEnum, principalId: z.string().max(64) }))
  .handler(async ({ data, context }) => {
    const sr = context.getBase44().asServiceRole;
    const { album, role } = await assertCan(sr, context.user, data.albumId, "manageSharing");
    const existing = await sr.entities.AlbumGrant.filter(
      { album_id: album.id, principal_type: data.principalType, principal_id: data.principalId },
      { limit: 1 },
    );
    const row = existing.items[0];
    if (!row) return { ok: true };
    // Removing an admin is the owner's call alone.
    if (data.principalType === "group" ? !canGrant(role, row.role) : !canManageTarget(role, row.role)) {
      throw forbidden("רק המייסד יכול להסיר מנהל");
    }
    await sr.entities.AlbumGrant.delete(row.id);
    await syncAlbumTree(sr, album.id);
    return { ok: true };
  });

export const leaveAlbum = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ albumId: z.string().max(64) }))
  .handler(async ({ data, context }) => {
    const sr = context.getBase44().asServiceRole;
    const { album, role } = await albumRoleOf(sr, context.user.id, data.albumId);
    if (!album || !role) throw notFound();
    if (!can(role, "leaveAlbum")) throw forbidden("המייסד לא יכול לעזוב אלבום");

    const mine = await listAll(sr.entities.AlbumGrant, {
      album_id: album.id,
      principal_type: "user",
      principal_id: context.user.id,
    });
    for (const grant of mine) await sr.entities.AlbumGrant.delete(grant.id);
    // Recorded, so a group grant does not quietly pull the person back in.
    await sr.entities.Album.update(album.id, {
      left_ids: [...new Set([...(album.left_ids || []), context.user.id])],
    });
    await syncAlbumTree(sr, album.id);
    return { ok: true };
  });

export const transferOwnership = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ albumId: z.string().max(64), userId: z.string().max(64) }))
  .handler(async ({ data, context }) => {
    const sr = context.getBase44().asServiceRole;
    const { album } = await assertCan(sr, context.user, data.albumId, "transferOwnership");
    const target = await albumRoleOf(sr, data.userId, album.id);
    if (!target.role) throw forbidden("אפשר להעביר בעלות רק למי שכבר שותף באלבום");

    // The person handing the album over keeps working rights, as an admin.
    await upsertGrant(sr, {
      albumId: album.id,
      principalType: "user",
      principalId: context.user.id,
      role: "admin",
      ownerId: data.userId,
      actorId: context.user.id,
    });
    await sr.entities.Album.update(album.id, {
      owner_id: data.userId,
      left_ids: (album.left_ids || []).filter((id) => id !== data.userId),
    });
    // Every grant carries the new owner, so the fan-out never has to read the album.
    const grants = await listAll(sr.entities.AlbumGrant, { album_id: album.id });
    for (const grant of grants) await sr.entities.AlbumGrant.update(grant.id, { album_owner_id: data.userId });
    await syncAlbumTree(sr, album.id);
    return { ok: true };
  });

// ---------- Sharing with an address that has no account yet ----------

export const inviteByEmail = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ albumId: z.string().max(64), email: z.string().email().max(200), role: roleEnum }))
  .handler(async ({ data, context }) => {
    const sr = context.getBase44().asServiceRole;
    const { album, role } = await assertCan(sr, context.user, data.albumId, "manageSharing");
    if (!canGrant(role, data.role)) throw forbidden("אין לך הרשאה לתת את התפקיד הזה");
    const email = data.email.trim().toLowerCase();

    const users = await sr.entities.User.filter({ email }, "-created_date", 1, 0);
    const user = users[0];
    if (user) {
      if (user.id === context.user.id) throw forbidden();
      if ((await blockedIds(sr, context.user.id)).has(user.id)) throw forbidden("חסמת את המשתמש הזה");
      const target = await albumRoleOf(sr, user.id, album.id);
      if (target.role && !canManageTarget(role, target.role, data.role)) {
        throw forbidden("רק המייסד יכול לשנות הרשאה של מנהל");
      }
      await upsertGrant(sr, {
        albumId: album.id,
        principalType: "user",
        principalId: user.id,
        role: data.role,
        ownerId: album.owner_id || album.created_by_id,
        actorId: context.user.id,
      });
      await sr.entities.Album.update(album.id, {
        left_ids: (album.left_ids || []).filter((id) => id !== user.id),
      });
      await syncAlbumTree(sr, album.id);
      // No id and no "registered" flag in the answer: the caller learns nothing about
      // whether the address already had an account.
      return { invited: true };
    }

    const existing = await sr.entities.PendingShare.filter(
      { album_id: album.id, email, status: "pending" },
      { limit: 1 },
    );
    if (existing.items[0]) await sr.entities.PendingShare.update(existing.items[0].id, { role: data.role });
    else {
      await sr.entities.PendingShare.create({
        album_id: album.id,
        email,
        role: data.role,
        invited_by: context.user.id,
        status: "pending",
      });
    }
    return { invited: true };
  });

export const cancelPendingShare = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ id: z.string().max(64) }))
  .handler(async ({ data, context }) => {
    const sr = context.getBase44().asServiceRole;
    const row = await sr.entities.PendingShare.get(data.id).catch(() => null);
    if (!row) throw notFound();
    await assertCan(sr, context.user, row.album_id, "manageSharing");
    await sr.entities.PendingShare.delete(data.id);
    return { ok: true };
  });