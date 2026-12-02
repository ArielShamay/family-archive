// Pure query parsing for the archive search. No server code, so it can be unit tested.
export const STOP = new Set([
  "של", "את", "על", "עם", "אל", "מן", "גם", "כל", "יש", "לא", "כן", "היה", "היתה", "אני", "אנחנו",
  "תמונה", "תמונות", "תמונת", "שנת", "בשנת", "שנות", "איזה", "איפה", "מי", "מה", "או", "אבל", "עוד",
]);

export const EVENT_WORDS = [
  ["חתונ", "wedding"], ["חג", "holiday"], ["צבא", "army"], ["מילואים", "army"], ["טיול", "trip"],
  ["טיולים", "trip"], ["יום הולדת", "birthday"], ["אזכרה", "memorial"], ["לוויה", "memorial"], ["שבעה", "memorial"],
];

export const EVENT_LABEL = {
  wedding: "חתונה", holiday: "חג", army: "צבא", trip: "טיול", birthday: "יום הולדת",
  memorial: "אזכרה", everyday: "יום יום", other: "אחר",
};

export const clean = (s) =>
  (s || "").toLowerCase().replace(/[.,!?"'״׳:;()\-–]/g, " ").replace(/\s+/g, " ").trim();

export function tokenize(q) {
  return clean(q).split(" ").filter((t) => t.length > 1 && !STOP.has(t) && !/^\d{4}$/.test(t));
}

// "שנות ה-80", "בשנות ה80", "1975", "1975-1980"
export function yearsFromQuery(q) {
  const text = clean(q);
  const out = {};
  const range = text.match(/(1[89]\d{2}|20\d{2})\s*(\d{4})?\s*(?:-|עד|ל)\s*(1[89]\d{2}|20\d{2})/);
  if (range) {
    out.from = Number(range[1]);
    out.to = Number(range[3]);
    return out;
  }
  const decade = text.match(/שנות ה?[\s-]?(\d{2})/);
  if (decade) {
    const d = Number(decade[1]);
    const start = d >= 40 ? 1900 + d : 2000 + d;
    out.from = start;
    out.to = start + 9;
    return out;
  }
  const year = text.match(/(1[89]\d{2}|20\d{2})/);
  if (year) {
    out.from = Number(year[1]);
    out.to = Number(year[1]);
  }
  return out;
}

export function eventFromQuery(q) {
  const text = clean(q);
  const hit = EVENT_WORDS.find(([word]) => text.includes(word));
  return hit ? hit[1] : null;
}

// "חתונות" is already handled by the event filter, so it must not also have to
// appear literally in a caption.
export function dropEventTokens(tokens, event) {
  if (!event) return tokens;
  const words = EVENT_WORDS.filter(([, e]) => e === event).map(([w]) => w);
  return tokens.filter((t) => !words.some((w) => t.includes(w) || w.includes(t)));
}

export const yearOf = (m) => {
  const y = m.taken_at ? Number(String(m.taken_at).slice(0, 4)) : null;
  if (y) return { from: y, to: y };
  if (m.ai_year_from) return { from: m.ai_year_from, to: m.ai_year_to || m.ai_year_from };
  return null;
};

export const inYears = (m, from, to) => {
  if (from == null && to == null) return true;
  const y = yearOf(m);
  if (!y) return false;
  return y.to >= (from ?? 0) && y.from <= (to ?? 9999);
};

export function haystack(m, extra) {
  return clean(
    [
      m.caption, m.ai_title, m.ai_description, m.ai_place, m.original_name,
      (m.ai_tags || []).join(" "), (m.ai_people || []).join(" "), EVENT_LABEL[m.ai_event_type] || "",
      extra.albumName, extra.albumPlace, extra.people.join(" "), m.taken_at ? String(m.taken_at).slice(0, 4) : "",
    ]
      .filter(Boolean)
      .join(" "),
  );
}