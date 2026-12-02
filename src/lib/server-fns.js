import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import { applyMediaVisibility, listAll, recomputeTree, refreshStats } from "@/lib/archive.server";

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