// Pure visibility helpers, shared by the browser and the server.
// A setting can only narrow who sees something, never widen it.

export const PRIVATE = { v: "private", emails: [] };
export const FAMILY = { v: "family", emails: [] };

export const normEmails = (emails) =>
  [...new Set((emails || []).map((e) => String(e).trim().toLowerCase()).filter(Boolean))];

export function combine(a, b) {
  if (a.v === "private" || b.v === "private") return PRIVATE;
  if (a.v === "family") return b;
  if (b.v === "family") return a;
  const set = new Set(b.emails);
  return { v: "selected", emails: a.emails.filter((e) => set.has(e)) };
}

// The record's own setting; "inherit" means it follows its album.
export function settingOf(rec) {
  const v = rec?.visibility && rec.visibility !== "inherit" ? rec.visibility : "family";
  if (v === "private") return PRIVATE;
  if (v === "selected") return { v, emails: normEmails(rec.allowed_emails) };
  return FAMILY;
}

export const sameSetting = (a, b) => a.v === b.v && normEmails(a.emails).join() === normEmails(b.emails).join();

export const VIS_TITLE = {
  inherit: "כמו האלבום",
  family: "כל המשפחה",
  selected: "אנשים נבחרים",
  private: "רק אני",
};

// "אמא, אבא, נועה ועוד 2" from emails plus the family list.
export function namesSentence(emails, family, max = 3) {
  const byEmail = new Map((family || []).map((m) => [String(m.email).toLowerCase(), m.name]));
  const names = normEmails(emails).map((e) => byEmail.get(e) || e);
  if (!names.length) return "אף אחד";
  const head = names.slice(0, max).join(", ");
  return names.length > max ? `${head} ועוד ${names.length - max}` : head;
}

// The one sentence the whole app uses to describe a level.
export function describeVisibility(setting, family) {
  if (setting.v === "private") return "רק אני";
  if (setting.v === "family") return `כל המשפחה (${(family || []).length} אנשים)`;
  return namesSentence(setting.emails, family);
}