import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import { EVENT_LABEL, clean, dropEventTokens, eventFromQuery, haystack, inYears, tokenize, yearsFromQuery } from "@/lib/searchQuery";

async function loadIndex(base, sr) {
  const media = [];
  let cursor;
  for (let page = 0; page < 3; page += 1) {
    const res = await base.entities.MediaItem.filter(
      { deleted_at: null },
      { sort: "-taken_at", limit: 500, ...(cursor ? { cursor } : {}) },
    );
    media.push(...res.items);
    if (!res.has_more) break;
    cursor = res.next_cursor;
  }
  const [albums, persons] = await Promise.all([
    base.entities.Album.list({ limit: 500 }).then((p) => p.items),
    base.entities.Person.list({ limit: 1000 }).then((p) => p.items),
  ]);
  const albumById = new Map(albums.map((a) => [a.id, a]));
  const personName = new Map(persons.map((p) => [p.id, `${p.first_name} ${p.last_name || ""}`.trim()]));

  const tagsByMedia = {};
  const ids = media.map((m) => m.id);
  for (let i = 0; i < ids.length; i += 200) {
    const page = await sr.entities.FaceTag.filter({ media_id: { $in: ids.slice(i, i + 200) } }, { limit: 500 });
    for (const t of page.items) (tagsByMedia[t.media_id] ||= []).push(t);
  }

  return media.map((m) => {
    const tags = tagsByMedia[m.id] || [];
    const people = [...new Set(tags.map((t) => personName.get(t.person_id)).filter(Boolean))];
    const album = albumById.get(m.album_id);
    const extra = { albumName: album?.name || "", albumPlace: album?.place_name || "", people };
    return { item: m, personIds: tags.map((t) => t.person_id), people, hay: haystack(m, extra) };
  });
}

function applyFilters(rows, f) {
  return rows.filter(({ item, personIds }) => {
    if (f.from != null || f.to != null) {
      if (!inYears(item, f.from, f.to)) return false;
    }
    if (f.place && !clean(`${item.ai_place || ""}`).includes(clean(f.place))) return false;
    if (f.personId && !personIds.includes(f.personId)) return false;
    if (f.albumId && item.album_id !== f.albumId) return false;
    if (f.uploader && item.created_by_id !== f.uploader) return false;
    if (f.type === "video" && !item.is_video) return false;
    if (f.type === "photo" && item.is_video) return false;
    return true;
  });
}

const tokensMatch = (row, tokens) => tokens.every((t) => row.hay.includes(t));

export const searchArchive = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(
    z.object({
      q: z.string().trim().max(120).optional(),
      from: z.number().int().min(1850).max(2100).optional(),
      to: z.number().int().min(1850).max(2100).optional(),
      place: z.string().trim().max(60).optional(),
      personId: z.string().max(64).optional(),
      albumId: z.string().max(64).optional(),
      uploader: z.string().max(64).optional(),
      type: z.enum(["photo", "video"]).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const base = context.getBase44();
    const sr = base.asServiceRole;
    // Everything is read as the caller, so a photo they may not see is never searched.
    const rows = await loadIndex(base, sr);
    const q = data.q || "";
    const qYears = yearsFromQuery(q);
    const qEvent = eventFromQuery(q);
    const tokens = dropEventTokens(tokenize(q), qEvent);

    const filters = {
      from: data.from ?? qYears.from,
      to: data.to ?? qYears.to,
      place: data.place,
      personId: data.personId,
      albumId: data.albumId,
      uploader: data.uploader,
      type: data.type,
    };

    let matched = applyFilters(rows, filters).filter((r) => {
      if (qEvent && r.item.ai_event_type !== qEvent && !r.hay.includes(EVENT_LABEL[qEvent])) return false;
      if (!tokens.length) return true;
      return tokensMatch(r, tokens);
    });
    // A phrase like "סבתא רחל בים" rarely matches every word literally: accept most of them.
    if (!matched.length && tokens.length >= 2) {
      const need = Math.ceil(tokens.length * 0.6);
      matched = applyFilters(rows, filters).filter((r) => {
        if (qEvent && r.item.ai_event_type !== qEvent && !r.hay.includes(EVENT_LABEL[qEvent])) return false;
        return tokens.filter((t) => r.hay.includes(t)).length >= need;
      });
    }

    let usedAi = false;

    // Still nothing: let the model turn the phrase into filters.
    if (!matched.length && q.trim().length >= 4) {
      try {
        const peopleNames = [...new Set(rows.flatMap((r) => r.people))].slice(0, 60);
        const out = await sr.integrations.Core.InvokeLLM({
          prompt: `בני משפחה מחפשים תמונות בארכיון המשפחתי. השאילתה: "${q}".
אפשר להשתמש רק בשמות האנשים האלה: ${peopleNames.join(", ") || "אין"}.
החזר מסננים לחיפוש. keywords: מילים שיופיעו בכיתוב/תיאור/תגיות. years_from/years_to: טווח שנים או 0. places: שמות מקומות. people: שמות אנשים. event_types מתוך wedding, holiday, army, trip, birthday, memorial, everyday, other.`,
          response_json_schema: {
            type: "object",
            properties: {
              keywords: { type: "array", items: { type: "string" } },
              years_from: { type: "number" },
              years_to: { type: "number" },
              places: { type: "array", items: { type: "string" } },
              people: { type: "array", items: { type: "string" } },
              event_types: { type: "array", items: { type: "string" } },
            },
            required: ["keywords", "years_from", "years_to", "places", "people", "event_types"],
          },
        });
        usedAi = true;
        const words = [...(out.keywords || []), ...(out.places || []), ...(out.people || [])].map(clean).filter(Boolean);
        const evs = (out.event_types || []).filter((e) => EVENT_LABEL[e]);
        matched = applyFilters(rows, filters).filter((r) => {
          const yearOk = out.years_from && r.item.taken_at && inYears(r.item, out.years_from, out.years_to || out.years_from);
          const wordOk = words.some((w) => r.hay.includes(w));
          const evOk = evs.includes(r.item.ai_event_type);
          return yearOk || wordOk || evOk;
        });
      } catch {
        usedAi = false;
      }
    }

    matched.sort((a, b) => String(b.item.taken_at || "").localeCompare(String(a.item.taken_at || "")));
    const albums = await base.entities.Album.list({ limit: 500 }).then((p) => p.items);
    return {
      items: matched.slice(0, 300).map((r) => r.item),
      total: matched.length,
      albums: Object.fromEntries(albums.map((a) => [a.id, a.name])),
      usedAi,
      tokens,
    };
  });

export const searchSuggestions = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const base = context.getBase44();
    const [albums, persons] = await Promise.all([
      base.entities.Album.list({ limit: 500 }).then((p) => p.items),
      base.entities.Person.list({ limit: 1000 }).then((p) => p.items),
    ]);
    const places = {};
    for (const a of albums) if (a.place_name) places[a.place_name] = (places[a.place_name] || 0) + 1;
    // Count tags only on photos this viewer may see, so no hidden photo is hinted at.
    const counts = [];
    try {
      const readable = (await base.entities.MediaItem.filter({ deleted_at: null }, { sort: "-taken_at", limit: 800 })).items;
      const ids = readable.map((m) => m.id);
      const freq = {};
      for (let i = 0; i < ids.length; i += 200) {
        const page = await base.asServiceRole.entities.FaceTag.filter({ media_id: { $in: ids.slice(i, i + 200) } }, { limit: 500 });
        for (const t of page.items) freq[t.person_id] = (freq[t.person_id] || 0) + 1;
      }
      counts.push(...Object.entries(freq).map(([person_id, count]) => ({ person_id, count })));
      counts.sort((a, b) => b.count - a.count);
    } catch {
      counts.length = 0;
    }
    const nameOf = new Map(persons.map((p) => [p.id, `${p.first_name} ${p.last_name || ""}`.trim()]));
    return {
      places: Object.entries(places).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([name, count]) => ({ name, count })),
      people: counts
        .filter((r) => nameOf.get(r.person_id))
        .slice(0, 8)
        .map((r) => ({ id: r.person_id, name: nameOf.get(r.person_id), count: r.count })),
    };
  });

// Photos taken on today's date in earlier years, for the home card.
export const onThisDay = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const base = context.getBase44();
    const parts = Object.fromEntries(
      new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem", year: "numeric", month: "2-digit", day: "2-digit" })
        .formatToParts(new Date())
        .map((p) => [p.type, p.value]),
    );
    const month = parts.month;
    const day = parts.day;
    const thisYear = Number(parts.year);

    let years = [];
    try {
      const agg = await base.entities.MediaItem.aggregate({ query: { deleted_at: null }, dateBucket: { field: "taken_at", unit: "year" } });
      years = (agg.rows || []).map((r) => Number(String(r.taken_at).slice(0, 4))).filter((y) => y && y <= thisYear);
    } catch {
      years = [];
    }
    years = [...new Set(years)].sort((a, b) => b - a).slice(0, 12);

    const out = [];
    for (const y of years) {
      const start = `${y}-${month}-${day}T00:00:00.000Z`;
      const next = new Date(start);
      next.setUTCDate(next.getUTCDate() + 1);
      const page = await base.entities.MediaItem.filter(
        { deleted_at: null, taken_at: { $gte: start, $lt: next.toISOString() } },
        { sort: "taken_at", limit: 40 },
      );
      if (page.items.length) out.push({ year: y, items: page.items });
    }
    return { month, day, groups: out };
  });