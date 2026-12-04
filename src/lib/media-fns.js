import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import { assertCan } from "@/lib/access-check.server";

// The upload path: permission first, then the record, created as the caller so
// created_by_id stays the real uploader.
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
  visibility: z.enum(["inherit", "family", "selected", "private"]).optional(),
  extra_album_ids: z.array(z.string().max(64)).max(20).optional(),
});

export const createMedia = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(mediaInput)
  .handler(async ({ data, context }) => {
    const { albumId, ...fields } = data;
    await assertCan(context.getBase44(), context.user, albumId, "upload");
    const clean = Object.fromEntries(
      Object.entries({ ...fields, album_id: albumId, deleted_at: null }).filter(([, value]) => value !== undefined),
    );
    // As the caller, never as the service role: the uploader must stay the real person.
    return context.getBase44().entities.MediaItem.create(clean);
  });