import { useEffect, useRef, useState } from "react";
import { searchAlbums, searchPlaces } from "@/lib/server-fns";
import { searchPlacesClient } from "@/lib/photon";

const EMPTY = { results: [], albums: [], unavailable: false };
const MAX_RESULTS = 5;

/**
 * Map search. Places come from Photon in the browser (each visitor from their own address,
 * which the public service does not throttle the way it throttles a shared host); albums come
 * from our own data on the server. One failing never hides the other.
 */
export default function useMapSearch({ onPickAlbum, onPickPlace, centerRef }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [found, setFound] = useState(EMPTY);
  const sequence = useRef(0);
  const timer = useRef();
  const abort = useRef(null);
  const callbacks = useRef({ onPickAlbum, onPickPlace });
  callbacks.current = { onPickAlbum, onPickPlace };

  const stop = () => {
    abort.current?.abort();
    abort.current = null;
  };

  const dismiss = () => {
    sequence.current += 1;
    clearTimeout(timer.current);
    stop();
    setOpen(false);
    setBusy(false);
  };
  const pickAlbum = (album) => { dismiss(); setQ(album.name); callbacks.current.onPickAlbum(album.id); };
  const pickPlace = (place) => { dismiss(); setQ(place.name); callbacks.current.onPickPlace(place); };

  const lookup = async (term, id, chooseFirst = false) => {
    clearTimeout(timer.current);
    stop();
    const controller = new AbortController();
    abort.current = controller;
    const bias = centerRef?.current || null;
    setBusy(true);
    setError(false);

    // Albums are our own records and stay on the server; a failure there never hides places.
    const albumsPromise = searchAlbums({ data: { q: term } })
      .then((res) => res.albums || [])
      .catch(() => []);

    let places = [];
    let unavailable = false;
    try {
      places = await searchPlacesClient(term, bias, controller.signal);
    } catch (failure) {
      if (controller.signal.aborted) return;
      // The browser call failed: the server gets one attempt before we give up.
      console.warn("Place search in the browser failed, trying the server:", failure?.message || failure);
      try {
        const res = await searchPlaces({ data: { q: term, placesOnly: true, center: bias } });
        places = res.results || [];
        unavailable = !places.length;
      } catch {
        unavailable = true;
      }
    }

    const albums = await albumsPromise;
    if (controller.signal.aborted || id !== sequence.current) return;
    const next = { results: places.slice(0, MAX_RESULTS), albums, unavailable };
    setFound(next);
    setBusy(false);
    setError(unavailable);
    if (chooseFirst && next.results[0]) pickPlace(next.results[0]);
    else if (chooseFirst && next.albums[0]) pickAlbum(next.albums[0]);
  };

  useEffect(() => {
    const id = ++sequence.current;
    const term = q.trim();
    clearTimeout(timer.current);
    setFound(EMPTY);
    setError(false);
    if (!open || term.length < 2) {
      setBusy(false);
      stop();
      return undefined;
    }
    setBusy(true);
    timer.current = setTimeout(() => lookup(term, id), 300);
    return () => {
      clearTimeout(timer.current);
      stop();
      sequence.current += 1;
    };
    // Query changes alone schedule requests; callback identity never restarts a search.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, open]);

  const submit = (event) => {
    event.preventDefault();
    if (q.trim().length < 2 || event.nativeEvent?.isComposing) return;
    clearTimeout(timer.current);
    // Enter picks the best match straight away (a city before a street).
    lookup(q.trim(), ++sequence.current, true);
  };

  const retry = () => {
    const term = q.trim();
    if (term.length < 2) return;
    lookup(term, ++sequence.current);
  };

  return { q, open, busy, error, found, pickAlbum, pickPlace, submit, dismiss, retry,
    type: (value) => { sequence.current += 1; setQ(value); setOpen(true); },
    focus: () => setOpen(true), clear: () => { dismiss(); setQ(""); setFound(EMPTY); } };
}