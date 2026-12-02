import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import { refreshStats } from "@/lib/archive.server";

const forbidden = () => Object.assign(new Error("Forbidden"), { status: 403 });
const isAdmin = (u) => u.role === "admin";

export const weeklyRecipients = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    if (!isAdmin(context.user)) throw forbidden();
    const users = await context.getBase44().asServiceRole.entities.User.list();
    return {
      members: users.map((u) => ({
        id: u.id,
        name: u.display_name || u.full_name || u.email,
        email: u.email,
        weekly_question: !!u.weekly_question,
      })),
    };
  });

export const setWeeklyRecipient = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ userId: z.string().max(64), on: z.boolean() }))
  .handler(async ({ data, context }) => {
    if (!isAdmin(context.user)) throw forbidden();
    await context.getBase44().asServiceRole.entities.User.update(data.userId, { weekly_question: data.on });
    return { ok: true };
  });

export const listNotifications = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ cursor: z.string().max(400).nullable().optional() }))
  .handler(async ({ data, context }) => {
    const base = context.getBase44();
    const email = (context.user.email || "").toLowerCase();
    const [page, unread] = await Promise.all([
      base.entities.Notification.filter(
        { user_email: email },
        { sort: "-created_date", limit: 30, ...(data.cursor ? { cursor: data.cursor } : {}) },
      ),
      base.entities.Notification.count({ user_email: email, read: false }),
    ]);
    return { items: page.items, has_more: !!page.has_more, next_cursor: page.next_cursor || null, unread };
  });

export const markNotifications = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ ids: z.array(z.string().max(64)).max(100).optional(), read: z.boolean() }))
  .handler(async ({ data, context }) => {
    const base = context.getBase44();
    const email = (context.user.email || "").toLowerCase();
    await base.entities.Notification.updateMany(
      { user_email: email, ...(data.ids?.length ? { id: { $in: data.ids } } : {}) },
      { $set: { read: data.read } },
    );
    return { ok: true };
  });

export const clearNotification = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ id: z.string().max(64) }))
  .handler(async ({ data, context }) => {
    const base = context.getBase44();
    const note = await base.entities.Notification.get(data.id).catch(() => null);
    if (!note || (note.user_email || "").toLowerCase() !== (context.user.email || "").toLowerCase()) throw forbidden();
    await base.entities.Notification.delete(note.id);
    return { ok: true };
  });

// Approving a duplicate request moves the copies to the 30-day trash, merging caption and albums first.
export const resolveDuplicate = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ id: z.string().max(64), approve: z.boolean() }))
  .handler(async ({ data, context }) => {
    const base = context.getBase44();
    const sr = base.asServiceRole;
    const note = await base.entities.Notification.get(data.id).catch(() => null);
    if (!note || (note.user_email || "").toLowerCase() !== (context.user.email || "").toLowerCase()) throw forbidden();

    let trashed = 0;
    if (data.approve && note.type === "duplicate_request") {
      const keep = note.related_item_id ? await base.entities.MediaItem.get(note.related_item_id).catch(() => null) : null;
      const removeIds = (note.related_item_ids || []).slice(0, 100);
      const page = removeIds.length ? await base.entities.MediaItem.filter({ id: { $in: removeIds } }, { limit: 100 }) : { items: [] };
      const removable = page.items.filter((m) => m.created_by_id === context.user.id || isAdmin(context.user));
      if (removable.length) {
        if (keep && (keep.created_by_id === context.user.id || isAdmin(context.user))) {
          let caption = keep.caption || "";
          const extras = new Set(keep.extra_album_ids || []);
          for (const m of removable) {
            const text = (m.caption || "").trim();
            if (text && !caption.includes(text)) caption = caption ? `${caption}\n${text}` : text;
            if (m.album_id && m.album_id !== keep.album_id) extras.add(m.album_id);
          }
          const patch = { extra_album_ids: [...extras].slice(0, 50) };
          if (caption !== (keep.caption || "")) patch.caption = caption;
          await sr.entities.MediaItem.update(keep.id, patch);
        }
        const now = new Date().toISOString();
        await sr.entities.MediaItem.bulkUpdate(removable.map((m) => ({ id: m.id, deleted_at: now })));
        await refreshStats(sr, [...new Set([keep?.album_id, ...removable.map((m) => m.album_id)].filter(Boolean))]);
        trashed = removable.length;
      }
    }

    await base.entities.Notification.update(note.id, { status: "done", read: true });
    return { trashed, approved: data.approve };
  });