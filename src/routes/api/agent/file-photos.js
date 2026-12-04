import { createFileRoute } from "@tanstack/react-router";
import { requireUserRoute } from "@/lib/auth-middleware";
import { applyMediaVisibility, recomputeTree, refreshStats } from "@/lib/archive.server";
import { safeFetch } from "@/lib/safe-fetch.server";

const isAdmin = (u) => u.role === "admin";

// Tool for the WhatsApp agent: files photos the user sent into an album they named.
export const Route = createFileRoute("/api/agent/file-photos")({
  server: {
    middleware: [requireUserRoute],
    handlers: {
      POST: async ({ request, context }) => {
        const user = context.user;
        if (!isAdmin(user) && user.family_role !== "contributor") {
          return Response.json({ error: "forbidden", message: "רק חברי משפחה עם הרשאת הוספה יכולים להעלות" }, { status: 403 });
        }
        const base = context.getBase44();
        const sr = base.asServiceRole;
        const body = await request.json().catch(() => ({}));
        const albumName = String(body.album_name || "").trim().slice(0, 80);
        const urls = Array.isArray(body.file_urls) ? body.file_urls.slice(0, 10).map(String) : [];
        if (!albumName) {
          const albums = (await base.entities.Album.list({ sort: "name", limit: 50 })).items;
          return Response.json({ need_album: true, albums: albums.map((a) => a.name) });
        }
        if (!urls.length) return Response.json({ error: "no_files", message: "לא הגיעו קבצים" }, { status: 400 });

        const albums = (await base.entities.Album.list({ limit: 200 })).items;
        let album = albums.find((a) => a.name.toLowerCase() === albumName.toLowerCase())
          || albums.find((a) => a.name.toLowerCase().includes(albumName.toLowerCase()));

        if (!album) {
          if (!body.create_if_missing) {
            return Response.json({
              need_confirm_create: true,
              album_name: albumName,
              message: `אין אלבום בשם "${albumName}". ליצור אותו?`,
              albums: albums.map((a) => a.name),
            });
          }
          album = await base.entities.Album.create({ name: albumName, type: "other", visibility: "family" });
          await recomputeTree(sr, album.id);
        }

        const created = [];
        const skipped = [];
        for (const url of urls) {
          try {
            // Only our own storage is fetched: a caller cannot aim the server at an internal host.
            const res = await safeFetch(url);
            if (!res.ok) {
              skipped.push(url);
              continue;
            }
            const type = res.headers.get("content-type") || "image/jpeg";
            const buf = await res.arrayBuffer();
            if (buf.byteLength > 25 * 1024 * 1024) {
              skipped.push(url);
              continue;
            }
            const name = `whatsapp-${Date.now()}-${created.length}.${(type.split("/")[1] || "jpg").split(";")[0]}`;
            const uploaded = await sr.integrations.Core.UploadPrivateFile({ file: new File([buf], name, { type }) });
            const item = await base.entities.MediaItem.create({
              album_id: album.id,
              file_uri_original: uploaded.file_uri,
              file_uri_display: uploaded.file_uri,
              file_uri_thumb: uploaded.file_uri,
              mime_type: type,
              size_bytes: buf.byteLength,
              is_video: type.startsWith("video"),
              original_name: name,
              taken_at: new Date().toISOString(),
              taken_at_source: "upload",
              width: 1200,
              height: 900,
              visibility: "inherit",
            });
            created.push(item);
          } catch {
            skipped.push(url);
          }
        }

        if (created.length) {
          const albumIds = await applyMediaVisibility(sr, created);
          await refreshStats(sr, [...new Set([...albumIds, album.id])]);
        }

        return Response.json({
          album: { id: album.id, name: album.name },
          added: created.length,
          skipped: skipped.length,
          message: created.length
            ? `העליתי ${created.length} תמונות לאלבום "${album.name}"`
            : "לא הצלחתי לקלוט את הקבצים, אפשר לנסות שוב",
        });
      },
    },
  },
});