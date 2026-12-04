import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import { GROUP_ROLE_LABEL } from "@/lib/access";
import { assertGroupCan, blockedIds, groupRoleIn, notFound } from "@/lib/access-check.server";
import { listAll, syncAlbums, syncGroup } from "@/lib/access-fanout.server";

const ids = z.array(z.string().max(64)).max(200);
const rankable = z.enum(["admin", "member"]);

/**
 * Rewrites member_ids on the group and on every one of its membership rows, so the read
 * rules answer "am I in this group" without a join. Server-only, after the caller passed
 * an assertGroupCan.
 */
async function writeMemberIds(sr, groupId) {
  const rows = await listAll(sr.entities.GroupMember, { group_id: groupId });
  const memberIds = [...new Set(rows.map((row) => row.user_id))].sort();
  const stale = rows.filter((row) => (row.member_ids || []).join() !== memberIds.join());
  for (let i = 0; i < stale.length; i += 500) {
    await sr.entities.GroupMember.bulkUpdate(
      stale.slice(i, i + 500).map((row) => ({ id: row.id, member_ids: memberIds })),
    );
  }
  await sr.entities.Group.update(groupId, { member_ids: memberIds, member_count: memberIds.length });
  return memberIds;
}

/** A group as its members see it: the name, and everyone in it with their role. */
async function groupCard(sr, group, viewerId) {
  const rows = await listAll(sr.entities.GroupMember, { group_id: group.id });
  const profiles = rows.length
    ? await listAll(sr.entities.UserProfile, { user_id: { $in: rows.map((row) => row.user_id) } })
    : [];
  const nameOf = new Map(profiles.map((p) => [p.user_id, p.display_name || ""]));
  const ownerId = group.owner_id || group.created_by_id;
  const members = rows.map((row) => ({
    id: row.user_id,
    name: nameOf.get(row.user_id) || "",
    role: row.user_id === ownerId ? "owner" : row.role || "member",
  }));
  const me = members.find((member) => member.id === viewerId) || null;
  return {
    id: group.id,
    name: group.name,
    emoji: group.emoji || "",
    color: group.color || "",
    ownerId,
    member_count: members.length,
    members,
    myRole: me?.role || null,
    myRoleLabel: me ? GROUP_ROLE_LABEL[me.role] : "",
  };
}

/** Every group this person belongs to. Nobody sees a group they are not in. */
export const listGroups = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const sr = context.getBase44().asServiceRole;
    const groups = await listAll(sr.entities.Group, { member_ids: context.user.id }, "name");
    return { groups: await Promise.all(groups.map((group) => groupCard(sr, group, context.user.id))) };
  });

export const getGroup = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ id: z.string().max(64) }))
  .handler(async ({ data, context }) => {
    const sr = context.getBase44().asServiceRole;
    const { group } = await assertGroupCan(sr, context.user, data.id, "view");
    return { group: await groupCard(sr, group, context.user.id) };
  });

export const saveGroup = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(
    z.object({
      id: z.string().max(64).optional(),
      name: z.string().trim().min(1).max(60),
      emoji: z.string().max(8).optional(),
      color: z.string().max(20).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const sr = context.getBase44().asServiceRole;
    const payload = { name: data.name, emoji: data.emoji || "", color: data.color || "" };

    if (data.id) {
      const { group } = await assertGroupCan(sr, context.user, data.id, "editGroup");
      const updated = await sr.entities.Group.update(group.id, payload);
      return { group: await groupCard(sr, updated, context.user.id) };
    }

    // A new group starts with its founder in it, so it is never a group nobody can open.
    const created = await sr.entities.Group.create({
      ...payload,
      owner_id: context.user.id,
      member_ids: [context.user.id],
      member_count: 1,
    });
    await sr.entities.GroupMember.create({
      group_id: created.id,
      user_id: context.user.id,
      user_email: (context.user.email || "").toLowerCase(),
      role: "owner",
      member_ids: [context.user.id],
    });
    return { group: await groupCard(sr, created, context.user.id) };
  });

export const deleteGroup = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ id: z.string().max(64) }))
  .handler(async ({ data, context }) => {
    const sr = context.getBase44().asServiceRole;
    const { group } = await assertGroupCan(sr, context.user, data.id, "deleteGroup");
    // Every album this group was shared with loses that share first, then the list goes.
    const grants = await listAll(sr.entities.AlbumGrant, { principal_type: "group", principal_id: group.id });
    const albumIds = [...new Set(grants.map((grant) => grant.album_id))];
    await sr.entities.AlbumGrant.deleteMany({ principal_type: "group", principal_id: group.id });
    await sr.entities.GroupMember.deleteMany({ group_id: group.id });
    await sr.entities.Group.delete(group.id);
    // Everyone who only had these albums through the group loses them now.
    if (albumIds.length) await syncAlbums(sr, albumIds);
    return { ok: true };
  });

export const addGroupMembers = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ groupId: z.string().max(64), userIds: ids }))
  .handler(async ({ data, context }) => {
    const sr = context.getBase44().asServiceRole;
    const { group } = await assertGroupCan(sr, context.user, data.groupId, "addMember");

    const blocked = await blockedIds(sr, context.user.id);
    const current = await listAll(sr.entities.GroupMember, { group_id: group.id });
    const currentIds = new Set(current.map((row) => row.user_id));
    const toAdd = [...new Set(data.userIds)].filter((id) => !currentIds.has(id) && !blocked.has(id));

    if (toAdd.length) {
      const users = await sr.entities.User.filter({ id: { $in: toAdd } }, "-created_date", 200, 0);
      const emailOf = new Map(users.map((u) => [u.id, (u.email || "").toLowerCase()]));
      const memberIds = [...new Set([...currentIds, ...toAdd])].sort();
      for (let i = 0; i < toAdd.length; i += 200) {
        await sr.entities.GroupMember.bulkCreate(
          toAdd.slice(i, i + 200).map((userId) => ({
            group_id: group.id,
            user_id: userId,
            user_email: emailOf.get(userId) || "",
            role: "member",
            member_ids: memberIds,
          })),
        );
      }
      await writeMemberIds(sr, group.id);
      await syncGroup(sr, group.id);
    }
    return { group: await groupCard(sr, group, context.user.id) };
  });

export const removeGroupMember = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ groupId: z.string().max(64), userId: z.string().max(64) }))
  .handler(async ({ data, context }) => {
    const sr = context.getBase44().asServiceRole;
    const target = await groupRoleIn(sr, data.userId, data.groupId);
    if (!target.group) throw notFound();
    // An admin may remove plain members; only the founder may remove an admin.
    const { group } = await assertGroupCan(sr, context.user, data.groupId, "removeMember", {
      targetRole: target.role,
    });
    await sr.entities.GroupMember.deleteMany({ group_id: group.id, user_id: data.userId });
    await writeMemberIds(sr, group.id);
    await syncGroup(sr, group.id);
    return { group: await groupCard(sr, group, context.user.id) };
  });

/** Only the founder re-ranks people, and never themselves. */
export const setGroupMemberRole = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ groupId: z.string().max(64), userId: z.string().max(64), role: rankable }))
  .handler(async ({ data, context }) => {
    const sr = context.getBase44().asServiceRole;
    const target = await groupRoleIn(sr, data.userId, data.groupId);
    if (!target.group) throw notFound();
    const { group } = await assertGroupCan(sr, context.user, data.groupId, "setMemberRole", {
      targetRole: target.role,
    });
    await sr.entities.GroupMember.updateMany(
      { group_id: group.id, user_id: data.userId },
      { $set: { role: data.role } },
    );
    return { group: await groupCard(sr, group, context.user.id) };
  });

/** Any member may leave; the founder may not. Their photos in shared albums stay. */
export const leaveGroup = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ groupId: z.string().max(64) }))
  .handler(async ({ data, context }) => {
    const sr = context.getBase44().asServiceRole;
    const { group } = await assertGroupCan(sr, context.user, data.groupId, "leaveGroup");
    await sr.entities.GroupMember.deleteMany({ group_id: group.id, user_id: context.user.id });
    await writeMemberIds(sr, group.id);
    await syncGroup(sr, group.id);
    return { ok: true };
  });

/** The albums this group is shared with, so a person knows what leaving it costs. */
export const groupUsage = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ id: z.string().max(64) }))
  .handler(async ({ data, context }) => {
    const sr = context.getBase44().asServiceRole;
    const { group } = await assertGroupCan(sr, context.user, data.id, "view");
    const grants = await listAll(sr.entities.AlbumGrant, { principal_type: "group", principal_id: group.id });
    return { albums: grants.length };
  });