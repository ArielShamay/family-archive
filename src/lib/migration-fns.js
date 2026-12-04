import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import { forbidden } from "@/lib/access-check.server";
import { listAll, rebuild, report, syncAlbums } from "@/lib/access-fanout.server";

const ALL_FAMILY = "כל המשפחה";
const VIEWERS = "צופים";

const plain = (value) =>
  String(value || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0591-\u05C7]/g, "")
    .replace(/\s+/g, " ")
    .trim();

/** Reads the archive and says exactly what the migration would change. Writes nothing. */
async function plan(sr) {
  const users = await listAll(sr.entities.User, {});
  const albums = await listAll(sr.entities.Album, {}, "name");
  const profiles = await listAll(sr.entities.UserProfile, {});
  const groups = await listAll(sr.entities.Group, {});
  const grants = await listAll(sr.entities.AlbumGrant, {});
  const members = await listAll(sr.entities.GroupMember, {});

  const admin = users.find((u) => u.role === "admin") || users[0] || null;
  const profileIds = new Set(profiles.map((p) => p.user_id));
  const groupByName = new Map(groups.map((g) => [g.name, g]));
  const grantedAlbums = new Set(grants.map((g) => g.album_id));
  const emailToId = new Map(users.map((u) => [(u.email || "").toLowerCase(), u.id]));
  const memberIds = new Set(members.map((m) => m.user_id));

  const familyGroup = groupByName.get(ALL_FAMILY) || null;
  const viewersGroup = groupByName.get(VIEWERS) || null;

  const needs = {
    owner: albums.filter((a) => !a.owner_id),
    profiles: users.filter((u) => !profileIds.has(u.id)),
    familyGroup: familyGroup ? [] : [ALL_FAMILY],
    viewersGroup: viewersGroup ? [] : users.some((u) => u.family_role === "viewer") ? [VIEWERS] : [],
    members: familyGroup ? [] : users.filter((u) => u.family_role !== "viewer" && !memberIds.has(u.id)),
    viewerMembers: viewersGroup ? [] : users.filter((u) => u.family_role === "viewer" && !memberIds.has(u.id)),
    grants: [],
    privateAlbums: 0,
  };

  for (const album of albums) {
    if (grantedAlbums.has(album.id)) continue;
    const owner = album.owner_id || album.created_by_id || admin?.id;
    if (album.visibility === "private") {
      needs.privateAlbums += 1;
      continue;
    }
    if (album.visibility === "selected") {
      const emails = [...new Set((album.allowed_emails || []).map((e) => String(e).toLowerCase()))];
      const userIds = emails.map((e) => emailToId.get(e)).filter(Boolean).filter((id) => id !== owner);
      for (const userId of userIds) needs.grants.push({ albumId: album.id, principalType: "user", principalId: userId, role: "viewer" });
      continue;
    }
    // "family" today meant everyone signed in, so it becomes the two family groups.
    needs.grants.push({ albumId: album.id, principalType: "group", principalId: ALL_FAMILY, role: "contributor" });
    if (users.some((u) => u.family_role === "viewer")) {
      needs.grants.push({ albumId: album.id, principalType: "group", principalId: VIEWERS, role: "viewer" });
    }
  }

  return { users, albums, admin, familyGroup, viewersGroup, needs };
}

export const migrationDryRun = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    if (context.user.role !== "admin") throw forbidden();
    const sr = context.getBase44().asServiceRole;
    const { users, albums, admin, needs } = await plan(sr);
    return {
      users: users.length,
      albums: albums.length,
      ownerToSet: needs.owner.length,
      profilesToCreate: needs.profiles.length,
      groupsToCreate: needs.familyGroup.length + needs.viewersGroup.length,
      membersToAdd: needs.members.length + needs.viewerMembers.length,
      grantsToCreate: needs.grants.length,
      privateAlbums: needs.privateAlbums,
      adminId: admin?.id || null,
      sampleAlbums: needs.owner.slice(0, 5).map((a) => ({ id: a.id, name: a.name })),
    };
  });

/**
 * Brings the existing archive onto the new model without changing what anyone sees:
 * the admin owns today's albums, "כל המשפחה" holds the current members, and each album
 * gets the grant that matches its old visibility. Safe to run twice.
 */
export const runMigration = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ confirm: z.literal(true) }))
  .handler(async ({ context }) => {
    if (context.user.role !== "admin") throw forbidden();
    const sr = context.getBase44().asServiceRole;
    const { users, albums, admin, familyGroup: existingFamily, viewersGroup: existingViewers, needs } = await plan(sr);
    if (!admin) return { ok: false, reason: "no admin" };

    // 1. Profiles, so people can be found.
    for (const user of needs.profiles) {
      const name = user.display_name || user.full_name || "";
      await sr.entities.UserProfile.create({
        user_id: user.id,
        display_name: name,
        search_name: plain(name),
        discoverable: true,
      });
    }

    // 2. The family groups: one for people who may add, one for people who may only look.
    const familyGroup =
      existingFamily || (await sr.entities.Group.create({ name: ALL_FAMILY, owner_id: admin.id, member_count: 0 }));
    const wantsViewers = users.some((u) => u.family_role === "viewer");
    const viewerGroup = wantsViewers
      ? existingViewers || (await sr.entities.Group.create({ name: VIEWERS, owner_id: admin.id, member_count: 0 }))
      : null;

    // 3. Membership, once per person. The admin founds both groups.
    const existingRows = await listAll(sr.entities.GroupMember, {});
    const existingMembers = new Set(existingRows.map((m) => `${m.group_id}|${m.user_id}`));
    const rows = [];
    for (const user of users) {
      const target = user.family_role === "viewer" ? viewerGroup?.id : familyGroup.id;
      if (!target) continue;
      if (existingMembers.has(`${target}|${user.id}`)) continue;
      rows.push({
        group_id: target,
        user_id: user.id,
        user_email: (user.email || "").toLowerCase(),
        role: user.id === admin.id ? "owner" : "member",
      });
    }
    if (rows.length) await sr.entities.GroupMember.bulkCreate(rows);

    // 4. member_ids and roles on every row, so the group's read rules work from the first minute.
    for (const groupId of [familyGroup.id, viewerGroup?.id].filter(Boolean)) {
      const fresh = await listAll(sr.entities.GroupMember, { group_id: groupId });
      const memberIds = [...new Set(fresh.map((row) => row.user_id))].sort();
      const patch = fresh
        .filter((row) => (row.member_ids || []).join() !== memberIds.join() || !row.role)
        .map((row) => ({
          id: row.id,
          member_ids: memberIds,
          role: row.role || (row.user_id === admin.id ? "owner" : "member"),
        }));
      if (patch.length) await sr.entities.GroupMember.bulkUpdate(patch);
      await sr.entities.Group.update(groupId, { member_ids: memberIds, member_count: memberIds.length });
    }

    // 5. Owners on today's albums.
    const touched = [];
    for (const album of needs.owner) {
      await sr.entities.Album.update(album.id, { owner_id: album.created_by_id || admin.id });
      touched.push(album.id);
    }

    // 6. Grants that keep the old visibility exactly as it was.
    const existingGrants = new Set(
      (await listAll(sr.entities.AlbumGrant, {})).map((g) => `${g.album_id}|${g.principal_type}|${g.principal_id}`),
    );
    const grantRows = [];
    for (const grant of needs.grants) {
      const principalId =
        grant.principalId === ALL_FAMILY ? familyGroup.id : grant.principalId === VIEWERS ? viewerGroup?.id : grant.principalId;
      if (!principalId) continue;
      const key = `${grant.albumId}|${grant.principalType}|${principalId}`;
      if (existingGrants.has(key)) continue;
      existingGrants.add(key);
      grantRows.push({
        album_id: grant.albumId,
        principal_type: grant.principalType,
        principal_id: principalId,
        role: grant.role,
        granted_by: admin.id,
        album_owner_id: admin.id,
      });
    }
    for (let i = 0; i < grantRows.length; i += 500) await sr.entities.AlbumGrant.bulkCreate(grantRows.slice(i, i + 500));

    // 7. Compute the access tables from what was just written.
    await rebuild(sr);
    const check = await report(sr);
    return {
      ok: true,
      albums: albums.length,
      ownersSet: touched.length,
      profiles: needs.profiles.length,
      grants: grantRows.length,
      deviations: check.total,
    };
  });