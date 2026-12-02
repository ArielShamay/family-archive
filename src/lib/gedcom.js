// A small GEDCOM reader: individuals, families, dates. No server code, so it can be tested.
const MONTHS = { JAN: 1, FEB: 2, MAR: 3, APR: 4, MAY: 5, JUN: 6, JUL: 7, AUG: 8, SEP: 9, OCT: 10, NOV: 11, DEC: 12 };

export function gedDate(value) {
  const v = (value || "").toUpperCase();
  const y = v.match(/(1[5-9]\d{2}|20\d{2})/);
  if (!y) return undefined;
  const d = v.match(/(\d{1,2})\s+([A-Z]{3})/);
  if (d && MONTHS[d[2]]) {
    return `${y[1]}-${String(MONTHS[d[2]]).padStart(2, "0")}-${String(Number(d[1])).padStart(2, "0")}`;
  }
  return `${y[1]}-01-01`;
}

export function parseGedcom(text) {
  const persons = new Map();
  const families = new Map();
  let cur = null;
  let kind = null;
  let last = null;

  for (const raw of String(text).split(/\r?\n/).slice(0, 300000)) {
    const m = raw.trim().match(/^(\d+)\s+(?:(@[^@]+@)\s+)?([A-Za-z_]+)?\s*(.*)$/);
    if (!m) continue;
    const level = Number(m[1]);
    const xref = m[2];
    const tag = (m[3] || "").toUpperCase();
    const val = (m[4] || "").trim();

    if (level === 0) {
      cur = null;
      kind = null;
      if (tag === "INDI") {
        cur = { id: xref, name: "", birth: undefined, death: undefined, place: undefined };
        persons.set(xref, cur);
        kind = "INDI";
      } else if (tag === "FAM") {
        cur = { id: xref, husb: null, wife: null, chil: [] };
        families.set(xref, cur);
        kind = "FAM";
      }
      continue;
    }
    if (!cur) continue;

    if (kind === "INDI") {
      if (tag === "NAME") cur.name = val.replace(/\//g, " ").replace(/\s+/g, " ").trim();
      else if (tag === "BIRT" || tag === "DEAT") last = tag;
      else if (tag === "DATE") {
        if (last === "BIRT" && !cur.birth) cur.birth = gedDate(val);
        if (last === "DEAT" && !cur.death) cur.death = gedDate(val);
      } else if (tag === "PLAC" && last === "BIRT" && !cur.place) cur.place = val.slice(0, 80);
    } else {
      if (tag === "HUSB") cur.husb = val;
      else if (tag === "WIFE") cur.wife = val;
      else if (tag === "CHIL") cur.chil.push(val);
    }
  }

  return { persons, families };
}

// The records an import should create, from parsed GEDCOM data.
export function peopleFromGedcom(parsed) {
  const out = [];
  for (const [gid, p] of parsed.persons) {
    const parts = (p.name || "לא ידוע").split(/\s+/);
    out.push({
      gedcom_id: gid,
      first_name: parts[0] || "לא ידוע",
      last_name: parts.slice(1).join(" "),
      birth_date: p.birth,
      death_date: p.death,
      birth_place: p.place,
    });
  }
  return out;
}