import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import { assertCan, forbidden, notFound } from "@/lib/access-check.server";
import { dropAlbum, syncAlbumTree } from "@/lib/access-fanout.server";

// Albums are created, changed and deleted by the server only. The browser never sends
// owner_id, viewer_ids, left_ids or the legacy effective_* fields, so it cannot grant
// itself an album, an audience, or a place in someone else's album.

const albumInput = z.object({
  name: z.string().trim().min(1).max(120),
  parent_album_id: z.string().max(64).nullable().optional(),
  description: z.string().max(4000).nullable().optional(),
  type: z.enum(["place", "event", "period", "person", "other"]).optional(),
  place_name: z.string().max(200).nullable().optional(),
  lat: z.number().nullable().optional(),
  lng: z.number().nullable().optional(),
  location_inherited: z.boolean().optional(),
  date_start: z.string().max(40).nullable().optional(),
  date_end: z.string().max(40).nullable().optional(),
  dates_manual: z.boolean().optional(),
  ai_enabled: z.boolean().optional(),
  cover_media_id: z.string().max(64).nullable().optional(),
  cover_thumbhash: z.string().max(200).nullable().optional(),
});

const clean = (patch) => Object.fromEntries(Object.entries(patch).filter(([, value]) => value !== undefined));

export const createAlbum = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(albumInput)
  .handler(async ({ data, context }) => {
    const sr = context.getBase44().asServiceRole;
    const parentId = data.parent_album_id || null;
    // A sub-album may only be created inside an album the person can write to.
    if (parentId) await assertCan(sr, context.user, parentId, "upload");

    const album = await sr.entities.Album.create({
      ...clean(data),
      parent_album_id: parentId,
      owner_id: context.user.id,
      viewer_ids: [context.user.id],
      left_ids: [],
      photo_count: 0,
    });
    // The owner's row and album list exist before the first photo arrives.
    await syncAlbumTree(sr, album.id);
    return album;
  });

export const updateAlbum = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(albumInput.partial().extend({ id: z.string().max(64) }))
  .handler(async ({ data, context }) => {
    const { id, ...patch } = data;
    const sr = context.getBase44().asServiceRole;
    await assertCan(sr, context.user, id, "editAlbum");
    // Moving an album under a new parent needs the right to write there as well.
    if (patch.parent_album_id) await assertCan(sr, context.user, patch.parent_album_id, "upload");
    const updated = await sr.entities.Album.update(id, clean(patch));
    // A new parent changes who inherits the album, so the subtree is recomputed.
    if (patch.parent_album_id !== undefined) await syncAlbumTree(sr, id);
    return updated;
  });

export const deleteAlbum = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ id: z.string().max(64) }))
  .handler(async ({ data, context }) => {
    const sr = context.getBase44().asServiceRole;
    const { album } = await assertCan(sr, context.user, data.id, "deleteAlbum");
    if (!album) throw notFound();
    await sr.entities.MediaItem.deleteMany({ album_id: album.id });
    await dropAlbum(sr, album.id);
    await sr.entities.Album.delete(album.id);
    return { ok: true };
  });

// Leaving the album is the one album write a plain member may make, so it is here too.
export const assertCanLeave = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .inputValidator(z.object({ id: z.string().max(64) }))
  .handler(async ({ data, context }) => {
    const { role } = await assertCan(context.getBase44(), context.user, data.id, "view");
    if (role === "owner") throw forbidden("המייסד לא יכול לעזוב אלבום");
    return { ok: true };
  });