import { createFileRoute } from "@tanstack/react-router";
import { requireUserRoute } from "@/lib/auth-middleware";

const APP_URL = "https://poetic-our-family-vault.base44.app";

// Weekly automation: pick one photo that needs a family answer and ask the selected elders about it.
export const Route = createFileRoute("/api/weekly-question")({
  server: {
    middleware: [requireUserRoute],
    handlers: {
      POST: async ({ context }) => {
        if (context.user.role !== "admin") return Response.json({ error: "forbidden" }, { status: 403 });
        const sr = context.getBase44().asServiceRole;

        const users = await sr.entities.User.list();
        const recipients = users.filter((u) => u.weekly_question && u.email);

        const pool = (await sr.entities.MediaItem.filter(
          { deleted_at: null, is_video: { $ne: true } },
          { sort: "-created_date", limit: 60 },
        )).items.filter((m) => (m.ai_questions || []).length || !m.caption);
        if (!pool.length) return Response.json({ sent: 0, reason: "no_candidates" });

        const week = Math.floor(Date.now() / (7 * 24 * 60 * 60 * 1000));
        const media = pool[week % pool.length];
        const question = (media.ai_questions || [])[0] || "מי האנשים בתמונה, ואיפה ומתי היא צולמה?";
        const album = await sr.entities.Album.get(media.album_id).catch(() => null);

        let photoUrl = "";
        const uri = media.file_uri_display || media.file_uri_thumb || media.file_uri_original;
        if (uri) {
          const signed = await sr.integrations.Core.CreateFileSignedUrl({ file_uri: uri, expires_in: 60 * 60 * 24 * 7 });
          photoUrl = signed.signed_url;
        }

        let sent = 0;
        for (const u of recipients) {
          try {
            await sr.integrations.Core.SendEmail({
              to: u.email,
              template_name: "WeeklyQuestion",
              variables: {
                first_name: u.display_name || u.full_name || "בן משפחה",
                headline: "שאלת השבוע",
                question,
                photo_url: photoUrl,
                album_name: album?.name || "הארכיון המשפחתי",
                cta_url: album ? `${APP_URL}/albums/${album.id}` : APP_URL,
              },
            });
            sent += 1;
          } catch {
            /* one bad address must not stop the rest */
          }
        }
        return Response.json({ sent, media_id: media.id, question });
      },
    },
  },
});