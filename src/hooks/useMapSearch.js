import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { searchPlaces } from "@/lib/server-fns";

const EMPTY = { results: [], albums: [], unavailable: false };

export default function useMapSearch({ onPickAlbum, onPickPlace }) {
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
    setBusy(true);
    setError(false);
    try {
      const data = await client.fetchQuery({ queryKey: ["map", "search", term],
        queryFn: () => searchPlaces({ data: { q: term, includeAlbums: true } }), staleTime: 5 * 60 * 1000, retry: false });
      if (id !== sequence.current) return;
      setFound(data);
      if (chooseFirst && data.results[0]) pickPlace(data.results[0]);
      else if (chooseFirst && data.albums[0]) pickAlbum(data.albums[0]);
    } catch {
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
    // The query has already opened the results; Enter selects the first city immediately
    // or waits for the same in-flight request (fetchQuery deduplicates it).
    lookup(q.trim(), ++sequence.current, true);
  };
  return { q, open, busy, error, found, pickAlbum, pickPlace, submit, dismiss,
    type: (value) => { sequence.current += 1; setQ(value); setOpen(true); },
    focus: () => setOpen(true), clear: () => { dismiss(); setQ(""); setFound(EMPTY); } };
}