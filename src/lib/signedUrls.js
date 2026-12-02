import { useEffect, useState } from "react";
import { getSignedUrls } from "@/lib/server-fns";

// Batches every signed-link request made in the same moment into one server call,
// and keeps links for 55 minutes (they are valid for 60).
const TTL = 55 * 60 * 1000;
const cache = new Map();
const inflight = new Map();
let queue = [];
let timer = null;

const keyOf = (id, variant) => `${variant}:${id}`;

export function peekSignedUrl(id, variant = "thumb") {
  const hit = cache.get(keyOf(id, variant));
  return hit && hit.exp > Date.now() ? hit.url : null;
}

export function getSignedUrl(id, variant = "thumb") {
  if (!id) return Promise.resolve(null);
  const hit = peekSignedUrl(id, variant);
  if (hit) return Promise.resolve(hit);
  const key = keyOf(id, variant);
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
    if (!id) return setUrl(null);
    let alive = true;
    const hit = peekSignedUrl(id, variant);
    if (hit) setUrl(hit);
    else getSignedUrl(id, variant).then((u) => alive && setUrl(u));
    return () => {
      alive = false;
    };
  }, [id, variant]);
  return url;
}