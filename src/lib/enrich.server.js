// Server-only helpers for AI enrichment. Everything here runs inside server functions.
export const AI_MODEL = "automatic";
export const AI_CREDITS_PER_PHOTO = 1;

export const AI_EVENT_TYPES = ["wedding", "holiday", "army", "trip", "birthday", "memorial", "everyday", "other"];

export const AI_SCHEMA = {
  type: "object",
  properties: {
    title_he: { type: "string", description: "כותרת קצרה בעברית, עד 8 מילים" },
    description_he: { type: "string", description: "תיאור בעברית, 1-3 משפטים" },
    estimated_year_from: { type: "number", description: "שנת התחלה מוערכת, 4 ספרות" },
    estimated_year_to: { type: "number", description: "שנת סיום מוערכת, 4 ספרות" },
    date_confidence: { type: "number", description: "ביטחון בהערכת התאריך בין 0 ל-1" },
    place_guess_he: { type: "string", description: "מקום מוערך בעברית, ריק אם לא ידוע" },
    people_count: { type: "number", description: "מספר האנשים בתמונה" },
    people_descriptions_he: { type: "array", items: { type: "string" }, description: "תיאור קצר של כל אדם" },
    visible_text: { type: "string", description: "כל טקסט קריא בתמונה, כמו שהוא" },
    text_language: { type: "string", description: "שפת הטקסט, למשל עברית, יידיש, פולנית, אנגלית" },
    tags_he: { type: "array", items: { type: "string" }, description: "עד 8 תגיות בעברית" },
    event_type: { type: "string", enum: AI_EVENT_TYPES },
    questions_for_family_he: { type: "array", items: { type: "string" }, description: "שתי שאלות למשפחה" },
  },
  required: [
    "title_he", "description_he", "estimated_year_from", "estimated_year_to", "date_confidence",
    "place_guess_he", "people_count", "people_descriptions_he", "visible_text", "text_language",
    "tags_he", "event_type", "questions_for_family_he",
  ],
};

export function analysisPrompt(item) {
  const known = [
    item.taken_at ? `תאריך מצלמה: ${item.taken_at.slice(0, 10)}` : null,
    item.caption ? `כיתוב קיים: ${item.caption}` : null,
    item.gps_lat != null ? `מיקום GPS: ${item.gps_lat.toFixed(3)}, ${item.gps_lng.toFixed(3)}` : null,
    item.original_name ? `שם קובץ: ${item.original_name}` : null,
  ].filter(Boolean).join("\n");

  return `אתה עוזר של ארכיון תמונות משפחתי פרטי. נתח את התמונה המצורפת והחזר הצעה בעברית בלבד, לפי הסכימה.

כללים:
- אל תמציא שמות של אנשים. תאר אותם רק לפי מה שנראה (למשל "אישה מבוגרת עם משקפיים").
- אם אינך מזהה מקום או שנה, החזר מחרוזת ריקה או טווח רחב, ובחר date_confidence נמוך.
- אם יש בתמונה טקסט קריא (מכתב, שלט, תעודה, גב תמונה), העתק אותו במדויק ל-visible_text וציין את השפה.
- event_type מתוך: wedding, holiday, army, trip, birthday, memorial, everyday, other.
- questions_for_family_he: שתי שאלות קצרות שיעזרו לבני המשפחה לזהות את התמונה.
${known ? `\nמידע קיים על הפריט:\n${known}` : ""}`;
}

const str = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : undefined);
const arr = (v, max, len = 60) =>
  Array.isArray(v) ? v.filter((x) => typeof x === "string" && x.trim()).map((x) => x.trim().slice(0, len)).slice(0, max) : undefined;
const num = (v, min, max) => (typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : undefined);

// Keeps only what the schema allows, so a chatty model cannot write arbitrary fields.
export function normalizeAi(parsed) {
  const p = parsed || {};
  const from = num(p.estimated_year_from, 1850, 2035);
  const to = num(p.estimated_year_to, 1850, 2035);
  const conf = typeof p.date_confidence === "number" ? Math.min(1, Math.max(0, p.date_confidence)) : undefined;
  return {
    ai_title: str(p.title_he, 140),
    ai_description: str(p.description_he, 800),
    ai_year_from: from != null && to != null ? Math.min(from, to) : from,
    ai_year_to: from != null && to != null ? Math.max(from, to) : to,
    ai_date_confidence: conf,
    ai_place: str(p.place_guess_he, 100),
    ai_people_count: num(p.people_count, 0, 200),
    ai_people: arr(p.people_descriptions_he, 12, 120),
    ai_visible_text: str(p.visible_text, 4000),
    ai_text_language: str(p.text_language, 40),
    ai_tags: arr(p.tags_he, 12, 40),
    ai_event_type: AI_EVENT_TYPES.includes(p.event_type) ? p.event_type : "other",
    ai_questions: arr(p.questions_for_family_he, 3, 160),
  };
}

export const monthStart = () => {
  const d = new Date();
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)).toISOString();
};

export const isEmpty = (v) => v == null || v === "" || (Array.isArray(v) && !v.length);