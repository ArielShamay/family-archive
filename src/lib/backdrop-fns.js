import { createServerFn } from "@tanstack/react-start";
import { requireUser } from "@/lib/auth-middleware";

/**
 * A handful of photos from different albums this person is allowed to see,
 * used by the app's rotating backdrop. Reads run as the caller, so a photo
 * they may not open never reaches the background.
 */
export const getBackdropPhotos = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const base = context.getBase44();
    const page = await base.entities.MediaItem.filter(
      { deleted_at: null, is_video: false },
      { sort: "-created_date", limit: 150 },
    );

    // One photo per album, so the background moves between albums rather than one trip.
    const byAlbum = new Map();
    for (const item of page.items) {
      const uri = item.file_uri_display || item.file_uri_original;
      if (!uri) continue;
      const key = item.album_id || item.id;
      if (!byAlbum.has(key)) byAlbum.set(key, []);
      byAlbum.get(key).push({ id: item.id, uri });
    }
    const picks = [...byAlbum.values()]
      .sort(() => Math.random() - 0.5)
      .slice(0, 8)
      .map((list) => list[Math.floor(Math.random() * list.length)]);

    const core = base.asServiceRole.integrations.Core;
    const photos = [];
    for (const pick of picks) {
      try {
        const { signed_url } = await core.CreateFileSignedUrl({ file_uri: pick.uri, expires_in: 3600 });
        photos.push({ id: pick.id, url: signed_url });
      } catch {
        /* one unreadable file must never empty the background */
      }
    }
    return { photos };
  });