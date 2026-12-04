import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import { displayName, notify } from "@/lib/notify.server";
import { assertCan } from "@/lib/access-check.server";

const forbidden = () => Object.assign(new Error("Forbidden"), { status: 403 });
const isAdmin = (u) => u.role === "admin";
// The storyteller is whoever the server stamped on it; older stories fall back to creator.
export const authorOf = (rec) => rec?.author_id || rec?.created_by_id || null;
const canEdit = (u, rec) => !!rec && (authorOf(rec) === u.id || isAdmin(u));
const ids = z.array(z.string().max(64)).max(20);

const storyInput = z.object({
  title: z.string().trim().min(1).max(140),
  text: z.string().max(20000).optional(),
  audio_file_uri: z.string().max(600).optional(),
  audio_size_bytes: z.number().int().min(0).optional(),
  duration_seconds: z.number().int().min(0).max(3600).optional(),
  transcript: z.string().max(20000).optional(),
  narrator_person_id: z.string().max(64).optional(),
  related_media_ids: ids.optional(),
  related_person_ids: ids.optional(),
  album_id: z.string().max(64).optional(),
});

// A story can never be seen by more people than the photo it tells about.
async function visibilityFor(base, mediaIds) {
  if (!mediaIds?.length) return { visibility: "family", allowed_emails: [], effective_visibility: "family", effective_viewers: [] };
  const media = (await base.entities.MediaItem.filter({ id: { $in: mediaIds } }, { limit: 20 })).items;
  let level = "family";
  const viewers = new Set();
  for (const m of media) {
    const v = m.effective_visibility || "family";
    if (v === "private") level = "private";
    else if (v === "selected" && level !== "private") level = "selected";
    for (const e of m.effective_viewers || []) viewers.add(String(e).toLowerCase());
  }
  return {
    visibility: level,
    allowed_emails: [...viewers],
    effective_visibility: level,
    effective_viewers: [...viewers],
  };
}

export const createStory = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(storyInput)
  .handler(async ({ data, context }) => {
    const base = context.getBase44();
    const sr = base.asServiceRole;
    // A story on an album is only possible for someone who may open that album.
    if (data.album_id) await assertCan(sr, context.user, data.album_id, "view");
    // A story can never point at photos this person may not see.
    if (data.related_media_ids?.length) {
      const readable = await base.entities.MediaItem.filter({ id: { $in: data.related_media_ids } }, { limit: 20 });
      if (readable.items.length !== data.related_media_ids.length) throw forbidden();
    }
    const story = await sr.entities.Story.create({
      ...data,
      author_id: context.user.id,
      related_media_ids: data.related_media_ids || [],
      related_person_ids: data.related_person_ids || [],
    });

    // Tell whoever uploaded the photos that a story was added to them.
    if (data.related_media_ids?.length) {
      try {
        const sr = base.asServiceRole;
        const media = (await sr.entities.MediaItem.filter({ id: { $in: data.related_media_ids } }, { limit: 20 })).items;
        const emails = new Map((await sr.entities.User.list()).map((u) => [u.id, (u.email || "").toLowerCase()]));
        const me = (context.user.email || "").toLowerCase();
        const targets = [...new Set(media.map((m) => emails.get(m.uploader_id || m.created_by_id)).filter((e) => e && e !== me))];
        for (const email of targets) {
          await notify(sr, {
            email,
            actor: displayName(context.user),
            type: "story_added",
            message: `${displayName(context.user)} הוסיף/ה סיפור לתמונה שלך: "${data.title}"`,
            itemId: data.related_media_ids[0],
            storyId: story.id,
          });
        }
      } catch {
        /* a notification must never fail saving a story */
      }
    }
    return { story };
  });

export const listStories = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(
    z.object({
      mediaId: z.string().max(64).optional(),
      personId: z.string().max(64).optional(),
      albumId: z.string().max(64).optional(),
      limit: z.number().int().min(1).max(60).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const base = context.getBase44();
    const and = [];
    if (data.mediaId) and.push({ related_media_ids: data.mediaId });
    if (data.albumId) and.push({ album_id: data.albumId });
    if (data.personId) and.push({ $or: [{ related_person_ids: data.personId }, { narrator_person_id: data.personId }] });
    const query = and.length ? { $and: and } : {};
    const page = await base.entities.Story.filter(query, { sort: "-created_date", limit: data.limit || 30 });
    const persons = (await base.entities.Person.list({ limit: 1000 })).items;
    const names = new Map(persons.map((p) => [p.id, `${p.first_name} ${p.last_name || ""}`.trim()]));
    return {
      stories: page.items.map((s) => ({
        ...s,
        narrator_name: s.narrator_person_id ? names.get(s.narrator_person_id) || "" : "",
        canEdit: canEdit(context.user, s),
      })),
    };
  });

export const updateStory = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(
    z.object({
      id: z.string().max(64),
      title: z.string().trim().min(1).max(140).optional(),
      text: z.string().max(20000).optional(),
      transcript: z.string().max(20000).optional(),
      narrator_person_id: z.string().max(64).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const base = context.getBase44();
    const story = await base.entities.Story.get(data.id).catch(() => null);
    if (!story || !canEdit(context.user, story)) throw forbidden();
    const { id, ...patch } = data;
    const updated = await base.asServiceRole.entities.Story.update(id, patch);
    return { story: updated };
  });

export const deleteStory = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ id: z.string().max(64) }))
  .handler(async ({ data, context }) => {
    const base = context.getBase44();
    const story = await base.entities.Story.get(data.id).catch(() => null);
    if (!story || !canEdit(context.user, story)) throw forbidden();
    await base.asServiceRole.entities.Story.delete(story.id);
    return { ok: true };
  });

// A fresh signed link, then Whisper. Audio over 25MB cannot be transcribed.
export const transcribeStory = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ id: z.string().max(64), force: z.boolean().optional() }))
  .handler(async ({ data, context }) => {
    const base = context.getBase44();
    const sr = base.asServiceRole;
    const story = await base.entities.Story.get(data.id).catch(() => null);
    if (!story || !canEdit(context.user, story)) throw forbidden();
    if (!story.audio_file_uri) return { error: "no_audio" };
    if (story.audio_size_bytes && story.audio_size_bytes > 25 * 1024 * 1024) return { error: "too_large" };
    if (story.transcript && !data.force) return { transcript: story.transcript, skipped: true };

    const { signed_url } = await sr.integrations.Core.CreateFileSignedUrl({ file_uri: story.audio_file_uri, expires_in: 900 });
    const transcript = await sr.integrations.Core.TranscribeAudio({ audio_url: signed_url });
    const text = typeof transcript === "string" ? transcript.slice(0, 20000) : "";
    await sr.entities.Story.update(story.id, { transcript: text });
    return { transcript: text };
  });