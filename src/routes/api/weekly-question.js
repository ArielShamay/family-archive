import { createFileRoute } from "@tanstack/react-router";
import { requireUserRoute } from "@/lib/auth-middleware";

const APP_URL = "https://poetic-our-family-vault.base44.app";

// Weekly automation: ask each person about a photo from an album they can open.
// Nothing here reads across albums: a recipient only ever sees their own archive.
export const Route = createFileRoute("/api/weekly-question")({
  server: {
    middleware: [requireUserRoute],
    handlers: {
      POST: async ({ context }) => {
        if (context.user.role !== "admin") return Response.json({ error: "forbidden" }, { status: 403 });
        const sr = context.getBase44().asServiceRole;

        const users = await sr.entities.User.list();
        const recipients = users.filter((u) => u.weekly_question && u.email);
        const week = Math.floor(Date.now() / (7 * 24 * 60 * 60 * 1000));

        let sent = 0;
        for (const u of recipients) {
          const albumIds = (u.album_ids || []).slice(0, 200);
          if (!albumIds.length) continue;
          try {
            // Only this person's albums, so the question never leaks someone else's photo.
            const pool = (await sr.entities.MediaItem.filter(
              { album_id: { $in: albumIds }, deleted_at: null, is_video: { $ne: true } },
              { sort: "-created_date", limit: 60 },
            )).items.filter((m) => (m.ai_questions || []).length || !m.caption);
            if (!pool.length) continue;

            const media = pool[week % pool.length];
            const question = (media.ai_questions || [])[0] || "מי האנשים בתמונה, ואיפה ומתי היא צולמה?";
            const album = await sr.entities.Album.get(media.album_id).catch(() => null);

            await sr.integrations.Core.SendEmail({
              to: u.email,
              template_name: "WeeklyQuestion",
              variables: {
                first_name: u.display_name || u.full_name || "בן משפחה",
                headline: "שאלת השבוע",
                question,
                // A link to the app, never a signed file: the person signs in and their
                // own permissions decide what they see.
                photo_url: "",
                album_name: album?.name || "הארכיון המשפחתי",
                cta_url: album ? `${APP_URL}/albums/${album.id}` : APP_URL,
              },
            });
            sent += 1;
          } catch {
            /* one bad address must not stop the rest */
          }
        }
        return Response.json({ sent, recipients: recipients.length });
      },
    },
  },
});