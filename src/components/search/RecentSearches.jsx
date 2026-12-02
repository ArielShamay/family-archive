import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Clock, MapPin, Search, Users } from "lucide-react";
import { searchSuggestions } from "@/lib/search-fns";

const KEY = "archive:recent-searches";

export const readRecent = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "[]").slice(0, 8);
  } catch {
    return [];
  }
};

export const saveRecent = (q) => {
  const text = q.trim();
  if (text.length < 2) return;
  const next = [text, ...readRecent().filter((x) => x !== text)].slice(0, 8);
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* a full storage just means no history */
  }
};

export default function RecentSearches({ onPick }) {
  const [recent, setRecent] = useState([]);
  const { data } = useQuery({ queryKey: ["search", "suggestions"], queryFn: () => searchSuggestions(), staleTime: 10 * 60 * 1000 });

  useEffect(() => setRecent(readRecent()), []);

  const chip = "inline-flex items-center gap-1.5 rounded-full border bg-card px-3 h-10 text-[15px] hover:bg-secondary";

  return (
    <div className="space-y-6 pt-5">
      {recent.length > 0 && (
        <section>
          <h2 className="mb-2 flex items-center gap-2 font-heading text-[17px] font-bold"><Clock className="h-4 w-4 text-primary" />חיפושים אחרונים</h2>
          <div className="flex flex-wrap gap-2">
            {recent.map((q) => (
              <button key={q} type="button" className={chip} onClick={() => onPick(q)}>
                <Search className="h-4 w-4 text-muted-foreground" />
                {q}
              </button>
            ))}
          </div>
        </section>
      )}

      {!!data?.places?.length && (
        <section>
          <h2 className="mb-2 flex items-center gap-2 font-heading text-[17px] font-bold"><MapPin className="h-4 w-4 text-primary" />מקומות מובילים</h2>
          <div className="flex flex-wrap gap-2">
            {data.places.map((p) => (
              <button key={p.name} type="button" className={chip} onClick={() => onPick(p.name)}>
                {p.name}
                <span className="text-sm text-muted-foreground">{p.count}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {!!data?.people?.length && (
        <section>
          <h2 className="mb-2 flex items-center gap-2 font-heading text-[17px] font-bold"><Users className="h-4 w-4 text-primary" />אנשים מתויגים</h2>
          <div className="flex flex-wrap gap-2">
            {data.people.map((p) => (
              <button key={p.id} type="button" className={chip} onClick={() => onPick(p.name)}>
                {p.name}
                <span className="text-sm text-muted-foreground">{p.count}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {!recent.length && !data?.places?.length && !data?.people?.length && (
        <p className="rounded-lg border border-dashed p-4 text-[15px] leading-relaxed text-muted-foreground">
          אפשר לחפש בשפה חופשית: שם של סבתא, מקום, שנה או סוג אירוע. החיפוש מציג רק תמונות שמותר לכם לראות.
        </p>
      )}
    </div>
  );
}