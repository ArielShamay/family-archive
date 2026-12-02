import { createFileRoute } from "@tanstack/react-router";
import { requireUserRoute } from "@/lib/auth-middleware";

// Tool for the WhatsApp agent: counts and a few items, always scoped to the caller.
export const Route = createFileRoute("/api/agent/search")({
  server: {
    middleware: [requireUserRoute],
    handlers: {
      POST: async ({ request, context }) => {
        const base = context.getBase44();
        const body = await request.json().catch(() => ({}));
        const query = String(body.query || "").slice(0, 120);
        const albumName = String(body.album_name || "").slice(0, 80);

        const albums = (await base.entities.Album.list({ limit: 200 })).items;
        const album = albumName
          ? albums.find((a) => a.name.toLowerCase().includes(albumName.toLowerCase()))
          : null;

        const yearMatch = query.match(/\b(1[89]\d{2}|20\d{2})\b/);
        const year = yearMatch ? Number(yearMatch[1]) : null;

        if (album) {
          const page = await base.entities.MediaItem.filter(
            { album_id: album.id, deleted_at: null },
            { sort: "-taken_at", limit: 8 },
          );
          const count = await base.entities.MediaItem.count({ album_id: album.id, deleted_at: null });
          return Response.json({
            matched: count,
            album: { id: album.id, name: album.name, place: album.place_name || "", date_start: album.date_start || "" },
            items: page.items.map((m) => ({
              id: m.id,
              date: m.taken_at ? String(m.taken_at).slice(0, 10) : "",
              caption: m.caption || m.ai_title || "",
            })),
          });
        }

        if (year) {
          const start = `${year}-01-01T00:00:00.000Z`;
          const end = `${year + 1}-01-01T00:00:00.000Z`;
          const range = { deleted_at: null, taken_at: { $gte: start, $lt: end } };
          const [count, page] = await Promise.all([
            base.entities.MediaItem.count(range),
            base.entities.MediaItem.filter(range, { sort: "-taken_at", limit: 8 }),
          ]);
          return Response.json({
            matched: count,
            year,
            items: page.items.map((m) => ({
              id: m.id,
              date: m.taken_at ? String(m.taken_at).slice(0, 10) : "",
              caption: m.caption || m.ai_title || "",
            })),
          });
        }

        // Free text: a bounded scan of what the caller may see.
        const page = await base.entities.MediaItem.filter({ deleted_at: null }, { sort: "-taken_at", limit: 400 });
        const words = query.toLowerCase().split(/\s+/).filter((w) => w.length > 1);
        const hits = page.items.filter((m) => {
          const hay = `${m.caption || ""} ${m.ai_title || ""} ${m.ai_description || ""} ${m.ai_place || ""} ${(m.ai_tags || []).join(" ")}`.toLowerCase();
          return words.every((w) => hay.includes(w));
        });
        return Response.json({
          matched: hits.length,
          items: hits.slice(0, 8).map((m) => ({
            id: m.id,
            date: m.taken_at ? String(m.taken_at).slice(0, 10) : "",
            caption: m.caption || m.ai_title || "",
          })),
        });
      },
    },
  },
});