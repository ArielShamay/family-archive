import { createFileRoute } from "@tanstack/react-router";
import { requireUserRoute } from "@/lib/auth-middleware";

const APP_URL = "https://poetic-our-family-vault.base44.app";

// Weekly digest: what was added to the archive in the last seven days.
export const Route = createFileRoute("/api/weekly-digest")({
  server: {
    middleware: [requireUserRoute],
    handlers: {
      POST: async ({ context }) => {
        if (context.user.role !== "admin") return Response.json({ error: "forbidden" }, { status: 403 });
        const sr = context.getBase44().asServiceRole;

        const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
        const media = (await sr.entities.MediaItem.filter({ deleted_at: null, created_date: { $gte: since } }, { limit: 1000 })).items;
        if (!media.length) return Response.json({ sent: 0, photos: 0, reason: "quiet_week" });

        const albums = await sr.entities.Album.list({ limit: 500 });
        const names = new Map(albums.items.map((a) => [a.id, a.name]));
        const perAlbum = {};
        for (const m of media) perAlbum[m.album_id] = (perAlbum[m.album_id] || 0) + 1;
        const top = Object.entries(perAlbum)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 3)
          .map(([id, count]) => `${names.get(id) || "אלבום"} (${count})`);

        const users = (await sr.entities.User.list()).filter((u) => u.digest_opt_in && u.email);
        let sent = 0;
        for (const u of users) {
          try {
            await sr.integrations.Core.SendEmail({
              to: u.email,
              template_name: "WeeklyDigest",
              variables: {
                first_name: u.display_name || u.full_name || "בן משפחה",
                headline: "השבוע בארכיון",
                photo_count: media.length,
                album_count: Object.keys(perAlbum).length,
                albums_list: top.join(" · "),
                cta_url: APP_URL,
              },
            });
            sent += 1;
          } catch {
            /* one bad address must not stop the digest */
          }
        }
        return Response.json({ sent, photos: media.length, albums: Object.keys(perAlbum).length });
      },
    },
  },
});