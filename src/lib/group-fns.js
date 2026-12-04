import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import { assertCan, blockedIds, forbidden, notFound } from "@/lib/access-check.server";
import { listAll, syncAlbums, syncGroup } from "@/lib/access-fanout.server";

const ids = z.array(z.string().max(64)).max(200);

const groupCard = async (sr, group) => {
  const members = await listAll(sr.entities.GroupMember, { group_id: group.id });
  const profiles = await listAll(sr.entities.UserProfile, { user_id: { $in: members.map((m) => m.user_id) } });
  return {
    id: group.id,
    name: group.name,
    emoji: group.emoji || "",
    color: group.color || "",
    member_count: members.length,
    members: profiles.map((p) => ({ id: p.user_id, name: p.display_name || "" })),
  };
};

export const listGroups = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const sr = context.getBase44().asServiceRole;
    const groups = await listAll(sr.entities.Group, { created_by_id: context.user.id }, "name");
    return { groups: await Promise.all(groups.map((group) => groupCard(sr, group))) };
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
    if (!data.id) {
      const created = await sr.entities.Group.create({ ...payload, owner_id: context.user.id, member_count: 0 });
      return { group: await groupCard(sr, created) };
    }
    const group = await sr.entities.Group.get(data.id).catch(() => null);
    if (!group || group.created_by_id !== context.user.id) throw forbidden();
    return { group: await groupCard(sr, await sr.entities.Group.update(data.id, payload)) };
  });

export const deleteGroup = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ id: z.string().max(64) }))
  .handler(async ({ data, context }) => {
    const sr = context.getBase44().asServiceRole;
    const group = await sr.entities.Group.get(data.id).catch(() => null);
    if (!group || group.created_by_id !== context.user.id) throw forbidden();
    // Every album this group was shared with loses that share first, then the list goes.
    const grants = await listAll(sr.entities.AlbumGrant, { principal_type: "group", principal_id: data.id });
    const albumIds = [...new Set(grants.map((grant) => grant.album_id))];
    await sr.entities.AlbumGrant.deleteMany({ principal_type: "group", principal_id: data.id });
    await sr.entities.GroupMember.deleteMany({ group_id: data.id });
    await sr.entities.Group.delete(data.id);
    if (albumIds.length) await syncAlbums(sr, albumIds);
    return { ok: true };
  });

export const setGroupMembers = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ groupId: z.string().max(64), userIds: ids }))
  .handler(async ({ data, context }) => {
    const sr = context.getBase44().asServiceRole;
    const group = await sr.entities.Group.get(data.groupId).catch(() => null);
    if (!group || group.created_by_id !== context.user.id) throw forbidden();

    const blocked = await blockedIds(sr, context.user.id);
    const wanted = [...new Set(data.userIds)].filter((userId) => !blocked.has(userId));
    const current = await listAll(sr.entities.GroupMember, { group_id: data.groupId });
    const currentIds = new Set(current.map((row) => row.user_id));
    const toAdd = wanted.filter((userId) => !currentIds.has(userId));
    const toRemove = current.filter((row) => !wanted.includes(row.user_id));

    // Removal first: nobody keeps access they are losing while the rest is applied.
    if (toRemove.length) await sr.entities.GroupMember.deleteMany({ id: { $in: toRemove.map((row) => row.id) } });
    if (toAdd.length) {
      const users = await sr.entities.User.filter({ id: { $in: toAdd } }, "-created_date", 200, 0);
      const emailOf = new Map(users.map((u) => [u.id, (u.email || "").toLowerCase()]));
      for (let i = 0; i < toAdd.length; i += 200) {
        await sr.entities.GroupMember.bulkCreate(
          toAdd
            .slice(i, i + 200)
            .map((userId) => ({ group_id: data.groupId, user_id: userId, user_email: emailOf.get(userId) || "" })),
        );
      }
    }
    await sr.entities.Group.update(data.groupId, { member_count: wanted.length });
    await syncGroup(sr, data.groupId);
    return { group: await groupCard(sr, { ...group, member_count: wanted.length }) };
  });

/** The albums this group is shared with, so a person knows what leaving it costs. */
export const groupUsage = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ id: z.string().max(64) }))
  .handler(async ({ data, context }) => {
    const sr = context.getBase44().asServiceRole;
    const group = await sr.entities.Group.get(data.id).catch(() => null);
    if (!group || group.created_by_id !== context.user.id) throw notFound();
    const grants = await listAll(sr.entities.AlbumGrant, { principal_type: "group", principal_id: data.id });
    return { albums: grants.length };
  });