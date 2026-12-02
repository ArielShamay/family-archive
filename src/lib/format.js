// Dates are stored as camera wall-clock time in UTC, so always format with timeZone UTC.
const monthFmt = new Intl.DateTimeFormat("he-IL", { month: "long", year: "numeric", timeZone: "UTC" });
const fullFmt = new Intl.DateTimeFormat("he-IL", {
  day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "UTC",
});
const dayFmt = new Intl.DateTimeFormat("he-IL", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export const monthLabel = (key) => monthFmt.format(new Date(`${key}-01T00:00:00Z`));
export const fullDate = (iso) => (iso ? fullFmt.format(new Date(iso)) : "");
export const dayDate = (iso) => (iso ? dayFmt.format(new Date(iso)) : "");

export function monthRange(key) {
  const [y, m] = key.split("-").map(Number);
  return { start: new Date(Date.UTC(y, m - 1, 1)).toISOString(), end: new Date(Date.UTC(y, m, 1)).toISOString() };
}

export const wallClockISO = (d) =>
  new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds())).toISOString();

export const SOURCE_LABEL = {
  exif: "לפי נתוני המצלמה",
  manual: "הוזן ידנית",
  ai: "הוערך אוטומטית",
  upload: "לפי תאריך הקובץ",
};

export const TYPE_LABEL = { place: "מקום", event: "אירוע", period: "תקופה", person: "אדם", other: "אחר" };

export const VIS_LABEL = {
  inherit: "כמו האלבום",
  family: "כל המשפחה",
  selected: "אנשים נבחרים",
  private: "רק אני",
};