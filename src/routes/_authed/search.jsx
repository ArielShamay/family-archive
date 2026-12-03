import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { SearchX, Sparkles } from "lucide-react";
import { searchArchive } from "@/lib/search-fns";
import SearchBox from "@/components/search/SearchBox";
import SearchFilters from "@/components/search/SearchFilters";
import SearchResults from "@/components/search/SearchResults";
import RecentSearches, { saveRecent } from "@/components/search/RecentSearches";
import PhotoViewer from "@/components/viewer/PhotoViewer";

export const Route = createFileRoute("/_authed/search")({
  component: SearchPage,
  head: () => ({ meta: [{ title: "חיפוש · הארכיון המשפחתי" }] }),
});

const EMPTY = { from: undefined, to: undefined, place: undefined, personId: undefined, albumId: undefined, uploader: undefined, type: undefined };

function SearchPage() {
  const [q, setQ] = useState("");
  const [debounced, setDebounced] = useState("");
  const [filters, setFilters] = useState(EMPTY);
  const [viewer, setViewer] = useState(null);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(q), 350);
    return () => clearTimeout(t);
  }, [q]);

  const active = Object.values(filters).some((v) => v !== undefined);
  const query = debounced.trim();
  const enabled = query.length >= 2 || active;

  const { data, isFetching } = useQuery({
    queryKey: ["search", query, filters],
    queryFn: () => searchArchive({ data: { q: query, ...filters } }),
    enabled,
    staleTime: 60 * 1000,
  });

  const items = data?.items || [];
  const albums = useMemo(() => data?.albums || {}, [data]);

  const neighbor = (item, dir) => {
    const i = items.findIndex((m) => m.id === item.id);
    return items[i + (dir === "next" ? 1 : -1)] || null;
  };

  function pick(text) {
    setQ(text);
    setDebounced(text);
    saveRecent(text);
  }

  return (
    <div className="py-5 pb-10">
      <h1 className="mb-3 pt-2 text-[34px] font-bold leading-[1.1] tracking-[-0.02em] md:text-[40px]">חיפוש</h1>
      <SearchBox
        value={q}
        onChange={setQ}
        busy={isFetching}
        onSubmit={() => {
          setDebounced(q);
          saveRecent(q);
        }}
      />
      <SearchFilters filters={filters} onChange={setFilters} />

      {!enabled ? (
        <RecentSearches onPick={pick} />
      ) : isFetching && !items.length ? (
        <div className="grid grid-cols-3 gap-1 pt-6 md:grid-cols-4 lg:grid-cols-6">
          {Array.from({ length: 12 }).map((_, i) => <div key={i} className="aspect-square animate-pulse rounded-sm bg-secondary" />)}
        </div>
      ) : items.length ? (
        <>
          <p className="pt-4 text-[15px] text-muted-foreground">
            {data.total} תוצאות{data.usedAi ? " · החיפוש פוענח עם AI" : ""}
          </p>
          <SearchResults items={items} albums={albums} onOpen={(item, rect) => setViewer({ item, rect })} />
        </>
      ) : (
        <div className="pt-10 text-center">
          <SearchX className="mx-auto h-10 w-10 text-muted-foreground" />
          <p className="mt-3 font-heading text-[19px] font-bold">לא נמצאו תמונות מתאימות</p>
          <p className="mx-auto mt-1 max-w-sm text-[15px] leading-relaxed text-muted-foreground">
            נסו מילה אחת פחות, שנה אחרת, או הפעילו ניתוח AI על האלבום כדי שהחיפוש יוכל להשתמש בתיאורים.
          </p>
          <p className="mt-3 inline-flex items-center gap-1.5 text-sm text-muted-foreground">
            <Sparkles className="h-4 w-4" />
            אפשר לחפש גם לפי תיאור AI שאושר
          </p>
        </div>
      )}

      {viewer && (
        <PhotoViewer
          start={viewer}
          neighbor={neighbor}
          canEditItem={() => false}
          canSetCover={false}
          onClose={() => setViewer(null)}
          onAction={() => {}}
        />
      )}
    </div>
  );
}