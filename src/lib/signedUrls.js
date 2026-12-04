import { useEffect, useState } from "react";
import { getSignedUrls } from "@/lib/server-fns";

// A link lives 15 minutes on the server. The browser throws its copy away after 12 and
// asks for a new one in the background, so a picture that stays on screen never breaks.
const TTL = 12 * 60 * 1000;
const RENEW_AHEAD = 60 * 1000;

const cache = new Map();
const inflight = new Map();
let queue = [];
let timer = null;

const keyOf = (id, variant) => `${variant}:${id}`;

/** The cached link, unless it is close enough to its end to be replaced now. */
function fresh(key) {
  const hit = cache.get(key);
  return hit && hit.exp - Date.now() > RENEW_AHEAD ? hit.url : null;
}

export function peekSignedUrl(id, variant = "thumb") {
  return id ? fresh(keyOf(id, variant)) : null;
}

export function getSignedUrl(id, variant = "thumb") {
  if (!id) return Promise.resolve(null);
  const key = keyOf(id, variant);
  const hit = fresh(key);
  if (hit) return Promise.resolve(hit);
  if (!inflight.has(key)) {
    inflight.set(key, new Promise((resolve) => queue.push({ id, variant, key, resolve })));
    if (!timer) timer = setTimeout(flush, 30);
  }
  return inflight.get(key);
}

function flush() {
  timer = null;
  const batch = queue;
  queue = [];
  const groups = {};
  for (const r of batch) (groups[r.variant] ||= []).push(r);
  for (const [variant, list] of Object.entries(groups)) {
    for (let i = 0; i < list.length; i += 100) {
      const chunk = list.slice(i, i + 100);
      getSignedUrls({ data: { ids: [...new Set(chunk.map((r) => r.id))], variant } })
        .then(({ urls }) => {
          for (const r of chunk) {
            if (urls[r.id]) cache.set(r.key, { url: urls[r.id], exp: Date.now() + TTL });
            inflight.delete(r.key);
            r.resolve(urls[r.id] || null);
          }
        })
        .catch(() => chunk.forEach((r) => (inflight.delete(r.key), r.resolve(null))));
    }
  }
}

export function useSignedUrl(id, variant = "thumb") {
  const [url, setUrl] = useState(() => (id ? peekSignedUrl(id, variant) : null));
  useEffect(() => {
    if (!id) {
      setUrl(null);
      return undefined;
    }
    let alive = true;
    // A stale link is replaced only once the new one has arrived, so nothing flickers.
    const load = () => {
      const hit = peekSignedUrl(id, variant);
      if (hit) return setUrl(hit);
      getSignedUrl(id, variant).then((next) => {
        if (alive && next) setUrl(next);
      });
    };
    load();
    const tick = setInterval(load, TTL);
    // A phone that slept through the renewal gets a fresh link the moment it wakes.
    const onVisible = () => {
      if (!document.hidden) load();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      alive = false;
      clearInterval(tick);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [id, variant]);
  return url;
}