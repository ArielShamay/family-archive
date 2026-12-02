import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import { AI_CREDITS_PER_PHOTO, AI_MODEL, AI_SCHEMA, analysisPrompt, monthStart, normalizeAi } from "@/lib/enrich.server";
import { displayName, emailsById, hasUnread, notify } from "@/lib/notify.server";

const forbidden = () => Object.assign(new Error("Forbidden"), { status: 403 });
const isAdmin = (u) => u.role === "admin";
const canEdit = (u, m) => !!m && (m.created_by_id === u.id || isAdmin(u));
const albumId = z.string().max(64);

async function settings(sr) {
  const page = await sr.entities.FamilySettings.list({ limit: 1 });
  return page.items[0] || null;
}

async function capState(sr) {
  const s = await settings(sr);
  const cap = typeof s?.ai_monthly_cap === "number" ? s.ai_monthly_cap : 200;
  const used = await sr.entities.MediaItem.count({ ai_analyzed_at: { $gte: monthStart() } });
  return { cap, used, left: Math.max(0, cap - used) };
}

// What the album's AI card shows before spending anything.
export const aiAlbumState = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ albumId }))
  .handler(async ({ data, context }) => {
    const base = context.getBase44();
    const album = await base.entities.Album.get(data.albumId).catch(() => null);
    if (!album) throw forbidden();
    const [pending, total] = await Promise.all([
      base.entities.MediaItem.count({ album_id: album.id, deleted_at: null, ai_analyzed_at: { $exists: false }, is_video: { $ne: true } }),
      base.entities.MediaItem.count({ album_id: album.id, deleted_at: null }),
    ]);
    const cap = await capState(base.asServiceRole);
    return {
      enabled: !!album.ai_enabled,
      pending,
      total,
      canManage: canEdit(context.user, album),
      ...cap,
      creditsPerPhoto: AI_CREDITS_PER_PHOTO,
    };
  });

export const aiSetEnabled = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ albumId, enabled: z.boolean() }))
  .handler(async ({ data, context }) => {
    const base = context.getBase44();
    const album = await base.entities.Album.get(data.albumId).catch(() => null);
    if (!album || !canEdit(context.user, album)) throw forbidden();
    await base.entities.Album.update(album.id, { ai_enabled: data.enabled });
    return { ok: true };
  });

// Analyzes a small batch; the client calls it again while photos remain.
export const aiAnalyzeBatch = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ albumId, limit: z.number().int().min(1).max(3).optional() }))
  .handler(async ({ data, context }) => {
    const base = context.getBase44();
    const sr = base.asServiceRole;
    const album = await base.entities.Album.get(data.albumId).catch(() => null);
    if (!album || !canEdit(context.user, album)) throw forbidden();
    if (!album.ai_enabled) return { error: "disabled" };

    const cap = await capState(sr);
    if (cap.left <= 0) return { analyzed: [], remaining: 0, capped: true, ...cap };

    // Read as the caller: a photo they may not see is never sent to the model.
    const page = await base.entities.MediaItem.filter(
      { album_id: album.id, deleted_at: null, ai_analyzed_at: { $exists: false } },
      { sort: "created_date", limit: Math.min(data.limit || 2, cap.left) },
    );
    const items = page.items.filter((m) => !m.is_video);
    if (!items.length) {
      return { analyzed: [], remaining: await base.entities.MediaItem.count({ album_id: album.id, deleted_at: null, ai_analyzed_at: { $exists: false }, is_video: { $ne: true } }), ...cap };
    }

    const analyzed = [];
    await Promise.all(
      items.map(async (m) => {
        const uri = m.file_uri_display || m.file_uri_thumb || m.file_uri_original;
        if (!uri) return;
        try {
          const { signed_url } = await sr.integrations.Core.CreateFileSignedUrl({ file_uri: uri, expires_in: 900 });
          const out = await sr.integrations.Core.InvokeLLM({
            prompt: analysisPrompt(m),
            file_urls: [signed_url],
            response_json_schema: AI_SCHEMA,
          });
          const patch = normalizeAi(out);
          await sr.entities.MediaItem.update(m.id, {
            ...patch,
            ai_status: "pending",
            ai_analyzed_at: new Date().toISOString(),
            ai_model: AI_MODEL,
          });
          analyzed.push(m.id);
        } catch {
          // Marked so the queue moves on instead of retrying the same photo forever.
          await sr.entities.MediaItem.update(m.id, {
            ai_status: "skipped",
            ai_analyzed_at: new Date().toISOString(),
            ai_model: "error",
          });
        }
      }),
    );

    const [remaining, after] = await Promise.all([
      base.entities.MediaItem.count({ album_id: album.id, deleted_at: null, ai_analyzed_at: { $exists: false }, is_video: { $ne: true } }),
      capState(sr),
    ]);

    // Once the album finishes, the person who started it gets one "suggestions ready" notice.
    if (!remaining && analyzed.length) {
      try {
        const email = (await emailsById(sr)).get(album.created_by_id);
        const me = (context.user.email || "").toLowerCase();
        if (email && email !== me && !(await hasUnread(sr, { user_email: email, type: "ai_ready", related_album_id: album.id }))) {
          await notify(sr, {
            email,
            actor: displayName(context.user),
            type: "ai_ready",
            message: `הצעות AI מוכנות לאלבום "${album.name}"`,
            albumId: album.id,
          });
        }
      } catch {
        /* never fail an analysis run over a notification */
      }
    }
    return { analyzed, remaining, capped: after.left <= 0, ...after };
  });

// Copies an approved suggestion into the real fields, never over a real date.
export const aiApprove = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(
    z.object({
      mediaId: z.string().max(64),
      caption: z.string().max(2000).optional(),
      taken_at: z.string().max(40).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const base = context.getBase44();
    const sr = base.asServiceRole;
    const m = await base.entities.MediaItem.get(data.mediaId).catch(() => null);
    if (!m || !canEdit(context.user, m)) throw forbidden();

    const patch = { ai_status: "approved" };
    // A caption a person wrote is never replaced by a suggestion.
    if (data.caption != null) patch.caption = data.caption.trim();
    else if (!m.caption) {
      const composed = [m.ai_title, m.ai_description].filter(Boolean).join(". ");
      if (composed) patch.caption = composed;
    }

    const realDate = m.taken_at_source === "exif" || m.taken_at_source === "manual";
    if (data.taken_at) {
      patch.taken_at = new Date(data.taken_at).toISOString();
      patch.taken_at_source = "manual";
    } else if (!realDate && m.ai_year_from) {
      const mid = Math.round((m.ai_year_from + (m.ai_year_to || m.ai_year_from)) / 2);
      patch.taken_at = new Date(Date.UTC(mid, 6, 1, 12, 0, 0)).toISOString();
      patch.taken_at_source = "ai";
    }
    const updated = await sr.entities.MediaItem.update(m.id, patch);
    return { item: updated };
  });

export const aiSkip = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ mediaId: z.string().max(64) }))
  .handler(async ({ data, context }) => {
    const base = context.getBase44();
    const m = await base.entities.MediaItem.get(data.mediaId).catch(() => null);
    if (!m || !canEdit(context.user, m)) throw forbidden();
    await base.asServiceRole.entities.MediaItem.update(m.id, { ai_status: "skipped" });
    return { ok: true };
  });

// The review queue: suggestions the caller is allowed to see and approve.
export const aiPending = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ albumId: albumId.optional() }))
  .handler(async ({ data, context }) => {
    const base = context.getBase44();
    const query = { deleted_at: null, ai_status: "pending", ...(data.albumId ? { album_id: data.albumId } : {}) };
    const page = await base.entities.MediaItem.filter(query, { sort: "-ai_analyzed_at", limit: 100 });
    const albums = (await base.entities.Album.list({ limit: 500 })).items;
    const names = Object.fromEntries(albums.map((a) => [a.id, a.name]));
    return {
      items: page.items.map((m) => ({ ...m, album_name: names[m.album_id] || "" })),
      has_more: !!page.has_more,
    };
  });

// Full transcription plus a Hebrew translation, for old documents and letters.
export const aiTranscribe = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ mediaId: z.string().max(64) }))
  .handler(async ({ data, context }) => {
    const base = context.getBase44();
    const sr = base.asServiceRole;
    const m = await base.entities.MediaItem.get(data.mediaId).catch(() => null);
    if (!m || !canEdit(context.user, m)) throw forbidden();
    const uri = m.file_uri_display || m.file_uri_original;
    if (!uri) throw forbidden();

    const { signed_url } = await sr.integrations.Core.CreateFileSignedUrl({ file_uri: uri, expires_in: 900 });
    const out = await sr.integrations.Core.InvokeLLM({
      prompt: `תמלל במדויק את כל הטקסט הגלוי בתמונה (מכתב, תעודה, גב תמונה וכו').
אם הטקסט אינו בעברית, תרגם אותו לעברית. שמור על שורות ופסקאות.
החזר JSON עם השדות: original (הטקסט בשפת המקור, מדויק), hebrew (התרגום לעברית, או אותו טקסט אם כבר עברית), language (שם השפה בעברית).`,
      file_urls: [signed_url],
      response_json_schema: {
        type: "object",
        properties: {
          original: { type: "string" },
          hebrew: { type: "string" },
          language: { type: "string" },
        },
        required: ["original", "hebrew", "language"],
      },
    });
    const original = typeof out?.original === "string" ? out.original.slice(0, 8000) : "";
    const hebrew = typeof out?.hebrew === "string" ? out.hebrew.slice(0, 8000) : "";
    const language = typeof out?.language === "string" ? out.language.slice(0, 40) : "";
    const updated = await sr.entities.MediaItem.update(m.id, {
      ai_visible_text: original || m.ai_visible_text,
      ai_transcript_he: hebrew,
      ai_text_language: language || m.ai_text_language,
    });
    return { item: updated };
  });

export const aiUsage = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const base = context.getBase44();
    const cap = await capState(base.asServiceRole);
    const s = await settings(base.entities);
    return { ...cap, creditsPerPhoto: AI_CREDITS_PER_PHOTO, hasRecord: !!s };
  });

export const aiSetCap = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ cap: z.number().int().min(0).max(100000) }))
  .handler(async ({ data, context }) => {
    if (!isAdmin(context.user)) throw forbidden();
    const base = context.getBase44();
    const existing = await settings(base.entities);
    if (existing) await base.entities.FamilySettings.update(existing.id, { ai_monthly_cap: data.cap });
    else await base.entities.FamilySettings.create({ ai_monthly_cap: data.cap });
    return { ok: true, ...(await capState(base.asServiceRole)) };
  });

// The UI checks ai_title / ai_description directly to decide what to show.