import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { searchPlaces } from "@/lib/server-fns";

const EMPTY = { results: [], albums: [], unavailable: false };
const MAX_RESULTS = 5;

export default function useMapSearch({ onPickAlbum, onPickPlace, centerRef }) {
  const client = useQueryClient();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [found, setFound] = useState(EMPTY);
  const sequence = useRef(0);
  const timer = useRef();
  const callbacks = useRef({ onPickAlbum, onPickPlace });
  callbacks.current = { onPickAlbum, onPickPlace };

  const dismiss = () => {
    sequence.current += 1;
    clearTimeout(timer.current);
    setOpen(false);
    setBusy(false);
  };
  const pickAlbum = (album) => { dismiss(); setQ(album.name); callbacks.current.onPickAlbum(album.id); };
  const pickPlace = (place) => { dismiss(); setQ(place.name); callbacks.current.onPickPlace(place); };

  const lookup = async (term, id, chooseFirst = false) => {
    const center = centerRef?.current || null;
    // Only a real point travels with the query: a world copy can hand back an out-of-range
    // longitude, and the request must still be valid.
    const bias =
      center && Number.isFinite(center.lat) && Number.isFinite(center.lng)
        ? { lat: center.lat, lng: center.lng }
        : undefined;
    setBusy(true);
    setError(false);
    try {
      // Results lean towards the area the map is showing, and are reused for a few minutes.
      const data = await client.fetchQuery({
        queryKey: ["map", "search", term, bias ? `${bias.lat.toFixed(1)},${bias.lng.toFixed(1)}` : "il"],
        queryFn: () => searchPlaces({ data: { q: term, includeAlbums: true, placesOnly: true, center: bias } }),
        staleTime: 10 * 60 * 1000,
        retry: false,
      });
      // A newer keystroke already started: this answer is stale and is dropped.
      if (id !== sequence.current) return;
      const next = { ...data, results: (data.results || []).slice(0, MAX_RESULTS) };
      setFound(next);
      if (chooseFirst && next.results[0]) pickPlace(next.results[0]);
      else if (chooseFirst && next.albums[0]) pickAlbum(next.albums[0]);
    } catch (failure) {
      console.error("Map search failed:", failure?.message || failure);
      if (id === sequence.current) { setError(true); setFound(EMPTY); }
    } finally { if (id === sequence.current) setBusy(false); }
  };

  useEffect(() => {
    const id = ++sequence.current;
    const term = q.trim();
    clearTimeout(timer.current);
    setFound(EMPTY);
    setError(false);
    if (!open || term.length < 2) { setBusy(false); return; }
    setBusy(true);
    timer.current = setTimeout(() => lookup(term, id), 300);
    return () => { clearTimeout(timer.current); sequence.current += 1; };
    // Query changes alone schedule requests; callback identity never restarts a search.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, open]);

  const submit = (event) => {
    event.preventDefault();
    if (q.trim().length < 2 || event.nativeEvent?.isComposing) return;
    clearTimeout(timer.current);
    // Enter picks the best match straight away (a city before a street), or waits for the
    // same in-flight request, which the cache deduplicates.
    lookup(q.trim(), ++sequence.current, true);
  };

  return { q, open, busy, error, found, pickAlbum, pickPlace, submit, dismiss,
    type: (value) => { sequence.current += 1; setQ(value); setOpen(true); },
    focus: () => setOpen(true), clear: () => { dismiss(); setQ(""); setFound(EMPTY); } };
}