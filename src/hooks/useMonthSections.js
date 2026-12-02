import { useCallback, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { monthRange } from "@/lib/format";

// Loads an album's photos month by month: first the counts per month, then each
// month's items when it nears the viewport.
export function useMonthSections(albumIds, order) {
  const key = albumIds.join(",");
  const base = useMemo(
    () => [{ $or: [{ album_id: { $in: albumIds } }, { extra_album_ids: { $in: albumIds } }] }, { deleted_at: null }],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key],
  );
  const counts = useQuery({
    queryKey: ["media", "months", key],
    queryFn: () => base44.entities.MediaItem.aggregate({ query: { $and: base }, dateBucket: { field: "taken_at", unit: "month" } }),
    enabled: albumIds.length > 0,
  });
  const [store, setStore] = useState({ key: "", map: {} });
  const loaded = useRef(new Map());
  const stamp = `${key}|${counts.dataUpdatedAt}`;
  const stampRef = useRef(stamp);
  stampRef.current = stamp;

  const ensure = useCallback(
    async (month) => {
      const s = stampRef.current;
      if (loaded.current.get(month) === s) return;
      loaded.current.set(month, s);
      const { start, end } = monthRange(month);
      const query = { $and: [...base, { taken_at: { $gte: start, $lt: end } }] };
      const all = [];
      let cursor;
      do {
        const page = await base44.entities.MediaItem.filter(query, { sort: "taken_at", limit: 500, ...(cursor ? { cursor } : {}) });
        all.push(...page.items);
        cursor = page.has_more ? page.next_cursor : null;
      } while (cursor);
      if (stampRef.current !== s) return;
      setStore((prev) => ({ key, map: { ...(prev.key === key ? prev.map : {}), [month]: all } }));
    },
    [base, key],
  );

  const map = store.key === key ? store.map : {};
  const sections = useMemo(() => {
    const rows = [...(counts.data?.rows || [])].filter((r) => r.taken_at && r.count > 0).sort((a, b) => (a.taken_at < b.taken_at ? -1 : 1));
    if (order === "desc") rows.reverse();
    return rows.map((r) => {
      const items = map[r.taken_at];
      return { key: r.taken_at, count: r.count, items: items ? (order === "desc" ? [...items].reverse() : items) : null };
    });
  }, [counts.data, map, order]);

  const neighbor = useCallback(
    (item, dir) => {
      const si = sections.findIndex((s) => s.key === item.taken_at?.slice(0, 7));
      if (si < 0) return null;
      const list = sections[si].items || [];
      const step = dir === "next" ? 1 : -1;
      const i = list.findIndex((x) => x.id === item.id);
      if (i >= 0 && list[i + step]) return list[i + step];
      const ns = sections[si + step];
      if (!ns) return null;
      if (!ns.items) {
        ensure(ns.key);
        return "loading";
      }
      return (dir === "next" ? ns.items[0] : ns.items.at(-1)) || null;
    },
    [sections, ensure],
  );

  const editMap = (fn) => setStore((prev) => ({ ...prev, map: Object.fromEntries(Object.entries(prev.map).map(([k, v]) => [k, fn(v)])) }));
  const removeLocal = (ids) => editMap((list) => list.filter((m) => !ids.includes(m.id)));
  const patchLocal = (id, patch) => editMap((list) => list.map((m) => (m.id === id ? { ...m, ...patch } : m)));

  return {
    sections, ensure, neighbor, removeLocal, patchLocal,
    isLoading: counts.isPending && albumIds.length > 0,
    total: sections.reduce((s, x) => s + x.count, 0),
    refresh: () => counts.refetch(),
  };
}