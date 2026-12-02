import { useCallback, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { monthRange } from "@/lib/format";

// Every photo the signed-in family member may see, month by month.
// Counts first, then each month's items when its section nears the viewport.
export function useArchiveTimeline(order) {
  const counts = useQuery({
    queryKey: ["media", "archive-months"],
    queryFn: () =>
      base44.entities.MediaItem.aggregate({ query: { deleted_at: null }, dateBucket: { field: "taken_at", unit: "month" } }),
  });
  const [store, setStore] = useState({ stamp: "", map: {} });
  const loaded = useRef(new Map());
  const stamp = String(counts.dataUpdatedAt);
  const stampRef = useRef(stamp);
  stampRef.current = stamp;

  const ensure = useCallback(async (month) => {
    const s = stampRef.current;
    if (loaded.current.get(month) === s) return;
    loaded.current.set(month, s);
    const { start, end } = monthRange(month);
    const all = [];
    let cursor;
    do {
      const page = await base44.entities.MediaItem.filter(
        { deleted_at: null, taken_at: { $gte: start, $lt: end } },
        { sort: "taken_at", limit: 500, ...(cursor ? { cursor } : {}) },
      );
      all.push(...page.items);
      cursor = page.has_more ? page.next_cursor : null;
    } while (cursor);
    if (stampRef.current !== s) return;
    setStore((prev) => ({ stamp: s, map: { ...(prev.stamp === s ? prev.map : {}), [month]: all } }));
  }, []);

  const map = store.stamp === stamp ? store.map : {};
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

  const patchLocal = (id, patch) =>
    setStore((prev) => ({
      ...prev,
      map: Object.fromEntries(Object.entries(prev.map).map(([k, v]) => [k, v.map((m) => (m.id === id ? { ...m, ...patch } : m))])),
    }));

  return {
    sections,
    ensure,
    neighbor,
    patchLocal,
    isLoading: counts.isPending,
    total: sections.reduce((s, x) => s + x.count, 0),
    refresh: () => counts.refetch(),
  };
}