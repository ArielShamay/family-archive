import { createFileRoute } from "@tanstack/react-router";
import { requireUserRoute } from "@/lib/auth-middleware";
import { safeFetch } from "@/lib/safe-fetch.server";

const isAdmin = (u) => u.role === "admin";

// Tool for the WhatsApp agent: saves a voice message (or typed text) as a story on a photo.
export const Route = createFileRoute("/api/agent/story")({
  server: {
    middleware: [requireUserRoute],
    handlers: {
      POST: async ({ request, context }) => {
        const user = context.user;
        if (!isAdmin(user) && user.family_role !== "contributor") {
          return Response.json({ error: "forbidden" }, { status: 403 });
        }
        const base = context.getBase44();
        const sr = base.asServiceRole;
        const body = await request.json().catch(() => ({}));
        const mediaId = body.media_id ? String(body.media_id).slice(0, 64) : null;
        const albumName = String(body.album_name || "").trim().slice(0, 80);
        const text = String(body.text || "").slice(0, 20000);
        const audioUrl = body.audio_url ? String(body.audio_url) : null;

        // Read as the caller: a photo they may not see cannot be picked.
        let media = mediaId ? await base.entities.MediaItem.get(mediaId).catch(() => null) : null;
        if (!media && albumName) {
          const albums = (await base.entities.Album.list({ limit: 200 })).items;
          const album = albums.find((a) => a.name.toLowerCase().includes(albumName.toLowerCase()));
          if (album) {
            const page = await base.entities.MediaItem.filter(
              { album_id: album.id, deleted_at: null },
              { sort: "-taken_at", limit: 1 },
            );
            media = page.items[0] || null;
          }
        }
        if (!media) {
          return Response.json({ error: "no_photo", message: "לא מצאתי את התמונה שעליה לספר" }, { status: 404 });
        }

        let audioUri;
        let audioSize;
        if (audioUrl) {
          try {
            // Only our own storage is fetched: a caller cannot aim the server at an internal host.
            const res = await safeFetch(audioUrl);
            if (res.ok) {
              const type = res.headers.get("content-type") || "audio/ogg";
              const buf = await res.arrayBuffer();
              if (buf.byteLength <= 25 * 1024 * 1024) {
                const uploaded = await sr.integrations.Core.UploadPrivateFile({
                  file: new File([buf], `story-${Date.now()}.ogg`, { type }),
                });
                audioUri = uploaded.file_uri;
                audioSize = buf.byteLength;
              }
            }
          } catch {
            audioUri = undefined;
          }
        }

        const level = media.effective_visibility || "family";
        const viewers = level === "family" ? [] : media.effective_viewers || [];
        const title = (body.title ? String(body.title) : "").slice(0, 140) || (text ? text.slice(0, 60) : "סיפור מהמשפחה");

        const story = await base.entities.Story.create({
          title,
          text: text || undefined,
          audio_file_uri: audioUri,
          audio_size_bytes: audioSize,
          transcript: text || undefined,
          related_media_ids: [media.id],
          album_id: media.album_id || undefined,
          visibility: level,
          allowed_emails: viewers,
          effective_visibility: level,
          effective_viewers: viewers,
        });

        return Response.json({
          story_id: story.id,
          media_id: media.id,
          album_id: media.album_id || "",
          message: `שמרתי את הסיפור על התמונה${audioUri ? " כולל ההקלטה" : ""}`,
        });
      },
    },
  },
});