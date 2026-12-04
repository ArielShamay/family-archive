import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import { can, uploaderOf } from "@/lib/access";
import { albumRoleOf, assertCan } from "@/lib/access-check.server";
import { syncAlbumTree } from "@/lib/access-fanout.server";

// The upload path: permission first, then the record. The record is written by the
// server, which stamps uploader_id itself: the browser never names the uploader and
// never picks the albums the photo also appears in.
const mediaInput = z.object({
  albumId: z.string().max(64),
  file_uri_original: z.string().max(500),
  file_uri_display: z.string().max(500).optional(),
  file_uri_thumb: z.string().max(500).optional(),
  thumbhash: z.string().max(200).optional(),
  width: z.number().optional(),
  height: z.number().optional(),
  mime_type: z.string().max(120).optional(),
  size_bytes: z.number().optional(),
  is_video: z.boolean().optional(),
  original_name: z.string().max(300).optional(),
  sha256: z.string().max(80).optional(),
  dhash: z.string().max(80).optional(),
  taken_at: z.string().max(40).optional(),
  taken_at_source: z.enum(["exif", "manual", "ai", "upload"]).optional(),
  gps_lat: z.number().optional(),
  gps_lng: z.number().optional(),
  lat: z.number().optional(),
  lng: z.number().optional(),
  locationAccuracy: z.number().optional(),
  locationSource: z.enum(["gps", "exif", "manual", "album"]).optional(),
  placeName: z.string().max(200).optional(),
});

export const createMedia = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(mediaInput)
  .handler(async ({ data, context }) => {
    const { albumId, ...fields } = data;
    await assertCan(context.getBase44(), context.user, albumId, "upload");
    const sr = context.getBase44().asServiceRole;
    const clean = Object.fromEntries(
      Object.entries({
        ...fields,
        album_id: albumId,
        uploader_id: context.user.id,
        deleted_at: null,
      }).filter(([, value]) => value !== undefined),
    );
    const created = await sr.entities.MediaItem.create(clean);
    // The uploader's own access row must exist before the album can be written to.
    await syncAlbumTree(sr, albumId).catch(() => {});
    return created;
  });

// ---------- Writes ----------
// Photos are never changed straight from the browser: every field that can move a photo
// between albums, hide it or trash it passes through here, where the role is checked.

const mediaPatch = z.object({
  id: z.string().max(64),
  caption: z.string().max(2000).optional(),
  album_id: z.string().max(64).optional(),
  extra_album_ids: z.array(z.string().max(64)).max(50).optional(),
  deleted_at: z.string().max(40).nullable().optional(),
  taken_at: z.string().max(40).nullable().optional(),
  taken_at_source: z.enum(["exif", "manual", "ai", "upload"]).optional(),
  lat: z.number().nullable().optional(),
  lng: z.number().nullable().optional(),
  placeName: z.string().max(200).nullable().optional(),
  locationSource: z.enum(["gps", "exif", "manual", "album"]).optional(),
});

/** May this person change this photo? An editor changes any, a contributor only their own. */
async function mayWrite(sr, user, item) {
  const { role } = await albumRoleOf(sr, user.id, item.album_id);
  if (can(role, "editAnyMedia")) return role;
  const mine = uploaderOf(item) === user.id;
  return mine && can(role, "editOwnMedia", { isUploader: true }) ? role : null;
}

export const updateMediaMany = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ items: z.array(mediaPatch).min(1).max(200) }))
  .handler(async ({ data, context }) => {
    const base = context.getBase44();
    const sr = base.asServiceRole;
    // Read as the caller, so a photo this person may not open is simply not touched.
    const page = await base.entities.MediaItem.filter({ id: { $in: data.items.map((row) => row.id) } }, { limit: 200 });
    const byId = new Map(page.items.map((item) => [item.id, item]));

    const rows = [];
    for (const patch of data.items) {
      const item = byId.get(patch.id);
      if (!item) continue;
      if (!(await mayWrite(sr, context.user, item))) continue;
      // Moving a photo into another album needs the right to upload there too.
      if (patch.album_id && patch.album_id !== item.album_id) {
        const target = await albumRoleOf(sr, context.user.id, patch.album_id);
        if (!can(target.role, "upload")) continue;
      }
      // Every extra album is an album this photo will appear in: it needs the same right.
      if (patch.extra_album_ids?.length) {
        let allowed = true;
        for (const albumId of patch.extra_album_ids) {
          if (albumId === (patch.album_id || item.album_id)) continue;
          const extra = await albumRoleOf(sr, context.user.id, albumId);
          if (!can(extra.role, "upload")) {
            allowed = false;
            break;
          }
        }
        if (!allowed) continue;
      }
      const { id, ...rest } = patch;
      const clean = Object.fromEntries(Object.entries(rest).filter(([, value]) => value !== undefined));
      if (!Object.keys(clean).length) continue;
      rows.push({ id, ...clean });
    }

    for (let i = 0; i < rows.length; i += 500) await sr.entities.MediaItem.bulkUpdate(rows.slice(i, i + 500));
    return { updated: rows.length, refused: data.items.length - rows.length };
  });

/** Empties photos from the trash for good. */
export const deleteMediaForever = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ ids: z.array(z.string().max(64)).min(1).max(200) }))
  .handler(async ({ data, context }) => {
    const base = context.getBase44();
    const sr = base.asServiceRole;
    const page = await base.entities.MediaItem.filter({ id: { $in: data.ids } }, { limit: 200 });
    let deleted = 0;
    for (const item of page.items) {
      if (!(await mayWrite(sr, context.user, item))) continue;
      await sr.entities.MediaItem.delete(item.id);
      deleted += 1;
    }
    return { deleted, refused: data.ids.length - deleted };
  });