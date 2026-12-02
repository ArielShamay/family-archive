import { createFileRoute } from "@tanstack/react-router";
import { requireUserRoute } from "@/lib/auth-middleware";

// Tool for the WhatsApp agent: the albums this caller may see, with their photo counts.
export const Route = createFileRoute("/api/agent/albums")({
  server: {
    middleware: [requireUserRoute],
    handlers: {
      GET: async ({ context }) => {
        const base = context.getBase44();
        const albums = (await base.entities.Album.list({ sort: "name", limit: 200 })).items;
        const counts = {};
        for (let i = 0; i < albums.length; i += 8) {
          await Promise.all(
            albums.slice(i, i + 8).map(async (a) => {
              counts[a.id] = await base.entities.MediaItem.count({ album_id: a.id, deleted_at: null });
            }),
          );
        }
        const total = await base.entities.MediaItem.count({ deleted_at: null });
        return Response.json({
          total_photos: total,
          albums: albums.map((a) => ({
            id: a.id,
            name: a.name,
            place: a.place_name || "",
            date_start: a.date_start || "",
            date_end: a.date_end || "",
            photos: counts[a.id] || 0,
          })),
        });
      },
    },
  },
});