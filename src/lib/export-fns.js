import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import { makeZip, toCsv } from "@/lib/zip";

const PART_FILES = 50;
const PART_BYTES = 25 * 1024 * 1024;

const safe = (s) => String(s || "").replace(/[\\/:*?"<>|]/g, "-").replace(/\s+/g, " ").trim().slice(0, 60) || "ללא-אלבום";
const extOf = (m) => {
  const fromName = (m.original_name || "").split(".").pop();
  if (fromName && fromName.length <= 5) return fromName.toLowerCase();
  const fromMime = (m.mime_type || "").split("/").pop();
  return (fromMime || "jpg").replace("jpeg", "jpg").slice(0, 5);
};
const stamp = (iso) => (iso ? String(iso).slice(0, 10) : "undated");

// Builds a ZIP of the originals this caller may see, in parts small enough for a Worker.
export const exportArchive = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ albumId: z.string().max(64).optional(), part: z.number().int().min(1).max(200).optional() }))
  .handler(async ({ data, context }) => {
    const base = context.getBase44();
    const sr = base.asServiceRole;
    const part = data.part || 1;
    const query = { deleted_at: null, ...(data.albumId ? { album_id: data.albumId } : {}) };

    // Read as the caller: only photos they may see are exported.
    const media = [];
    let cursor;
    for (let page = 0; page < 4; page += 1) {
      const res = await base.entities.MediaItem.filter(query, { sort: "taken_at", limit: 500, ...(cursor ? { cursor } : {}) });
      media.push(...res.items);
      if (!res.has_more) break;
      cursor = res.next_cursor;
    }
    const albums = (await base.entities.Album.list({ limit: 500 })).items;
    const stories = (await base.entities.Story.list({ limit: 500 })).items;
    const albumName = new Map(albums.map((a) => [a.id, a.name]));
    const persons = (await base.entities.Person.list({ limit: 1000 })).items;
    const personName = new Map(persons.map((p) => [p.id, `${p.first_name} ${p.last_name || ""}`.trim()]));

    const files = [];
    let bytes = 0;
    let used = 0;
    const start = (part - 1) * PART_FILES;
    const slice = media.slice(start, start + PART_FILES);

    for (const m of slice) {
      if (bytes > PART_BYTES) break;
      try {
        const uri = m.file_uri_original || m.file_uri_display;
        if (!uri) continue;
        const { signed_url } = await sr.integrations.Core.CreateFileSignedUrl({ file_uri: uri, expires_in: 1800 });
        const res = await fetch(signed_url);
        if (!res.ok) continue;
        const buf = new Uint8Array(await res.arrayBuffer());
        files.push({ name: `photos/${safe(albumName.get(m.album_id))}/${stamp(m.taken_at)}-${m.id}.${extOf(m)}`, bytes: buf });
        bytes += buf.length;
        used += 1;
      } catch {
        /* one unreadable file must not break the export */
      }
    }

    if (part === 1) {
      const enc = new TextEncoder();
      const meta = {
        exported_at: new Date().toISOString(),
        album: data.albumId ? albumName.get(data.albumId) || "" : "כל הארכיון",
        counts: { media: media.length, albums: albums.length, stories: stories.length },
        albums: albums.map((a) => ({
          id: a.id, name: a.name, place: a.place_name || null, lat: a.lat ?? null, lng: a.lng ?? null,
          date_start: a.date_start || null, date_end: a.date_end || null, type: a.type || null,
        })),
        media: media.map((m) => ({
          id: m.id,
          album: albumName.get(m.album_id) || "",
          file: `${stamp(m.taken_at)}-${m.id}.${extOf(m)}`,
          taken_at: m.taken_at || null,
          caption: m.caption || "",
          ai_title: m.ai_title || "",
          ai_description: m.ai_description || "",
          ai_place: m.ai_place || "",
          gps: m.gps_lat != null ? { lat: m.gps_lat, lng: m.gps_lng } : null,
          people: (m.ai_people || []).join("; "),
        })),
        stories: stories.map((s) => ({
          id: s.id, title: s.title, text: s.text || "", transcript: s.transcript || "",
          narrator: s.narrator_person_id ? personName.get(s.narrator_person_id) || "" : "",
          album: albumName.get(s.album_id) || "",
          related_media: s.related_media_ids || [],
          created_date: s.created_date,
        })),
      };
      files.unshift(
        { name: "metadata.json", bytes: enc.encode(JSON.stringify(meta, null, 2)) },
        {
          name: "metadata.csv",
          bytes: enc.encode(
            toCsv(meta.media, ["id", "album", "file", "taken_at", "caption", "ai_title", "ai_place", "people"]),
          ),
        },
        {
          name: "README.txt",
          bytes: enc.encode(
            `הארכיון המשפחתי - ייצוא\n\n` +
              `הקובץ מכיל ${media.length} פריטים בארכיון, מתוכם ${used} קבצים מקוריים בחלק ${part}.\n` +
              `metadata.json ו-metadata.csv מכילים את כל הכיתובים, התאריכים, המקומות והסיפורים.\n` +
              `התמונות מסודרות בתיקיות לפי אלבום. אין צורך באפליקציה כדי לפתוח אותן.\n`,
          ),
        },
      );
    }

    const zip = makeZip(files);
    const uploaded = await sr.integrations.Core.UploadPrivateFile({
      file: new File([zip], `family-archive-part-${part}.zip`, { type: "application/zip" }),
    });
    const { signed_url } = await sr.integrations.Core.CreateFileSignedUrl({ file_uri: uploaded.file_uri, expires_in: 3600 });

    return {
      url: signed_url,
      file_uri: uploaded.file_uri,
      part,
      files: used,
      total: media.length,
      has_more: start + slice.length < media.length,
      bytes: zip.length,
      album: data.albumId ? albumName.get(data.albumId) || "" : "כל הארכיון",
    };
  });