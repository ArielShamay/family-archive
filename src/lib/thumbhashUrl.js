import { thumbHashToDataURL } from "thumbhash";

const cache = new Map();

export function hashToDataUrl(hash) {
  if (!hash) return null;
  if (!cache.has(hash)) {
    try {
      const bin = Uint8Array.from(atob(hash), (c) => c.charCodeAt(0));
      cache.set(hash, thumbHashToDataURL(bin));
    } catch {
      cache.set(hash, null);
    }
  }
  return cache.get(hash);
}