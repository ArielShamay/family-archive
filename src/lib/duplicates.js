// Near-duplicate grouping for the browser. No AI, no credits: a 64-bit dHash
// compared by Hamming distance, with an 8-band index so 10,000+ photos stay fast.

export const HAMMING_LIMIT = 6; // <= 3 = duplicate, 4-6 = similar
export const EXACT_LIMIT = 3;

const POP = new Uint8Array(256);
for (let i = 1; i < 256; i++) POP[i] = POP[i >> 1] + (i & 1);

// dHash is stored as 16 hex chars (8 bytes, one byte per row).
export function toBytes(hex) {
  if (typeof hex !== "string" || hex.length !== 16) return null;
  const out = new Uint8Array(8);
  for (let i = 0; i < 8; i++) {
    const byte = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    if (Number.isNaN(byte)) return null;
    out[i] = byte;
  }
  return out;
}

export function distance(a, b) {
  let d = 0;
  for (let i = 0; i < 8; i++) d += POP[a[i] ^ b[i]];
  return d;
}

const groupKey = (ids) => [...ids].sort().join("|");
export { groupKey };

// Which copy to keep: highest resolution, then the one with more caption text,
// then the oldest upload.
export function suggestKeep(items) {
  return [...items].sort(
    (a, b) =>
      (b.width || 0) * (b.height || 0) - (a.width || 0) * (a.height || 0) ||
      String(b.caption || "").length - String(a.caption || "").length ||
      new Date(a.created_date || 0) - new Date(b.created_date || 0),
  )[0]?.id;
}

/**
 * items: [{ id, dhash, sha256, ... }]
 * Returns [{ ids, kind: "exact"|"similar", distance, key }]
 */
export function groupItems(items, onProgress) {
  const n = items.length;
  const parent = new Int32Array(n).map((_, i) => i);
  const find = (x) => {
    let r = x;
    while (parent[r] !== r) r = parent[r];
    while (parent[x] !== r) {
      const next = parent[x];
      parent[x] = r;
      x = next;
    }
    return r;
  };
  const union = (a, b) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent[rb] = ra;
  };

  // 1. Identical files: the same sha256 is always the same photo.
  const bySha = new Map();
  items.forEach((item, i) => {
    if (!item.sha256) return;
    const seen = bySha.get(item.sha256);
    if (seen === undefined) bySha.set(item.sha256, i);
    else union(seen, i);
  });

  // 2. Visual near-duplicates through the band index.
  const bytes = items.map((item) => toBytes(item.dhash));
  const bands = Array.from({ length: 8 }, () => new Map());
  bytes.forEach((b, i) => {
    if (!b) return;
    for (let band = 0; band < 8; band++) {
      const key = band * 256 + b[band];
      const list = bands[band].get(key);
      if (list) list.push(i);
      else bands[band].set(key, [i]);
    }
  });

  const pairs = new Map(); // "i:j" -> distance
  const MAX_COMPARE = 600;
  for (let i = 0; i < n; i++) {
    const b = bytes[i];
    if (b) {
      const seen = new Set();
      let compared = 0;
      for (let band = 0; band < 8 && compared < MAX_COMPARE; band++) {
        const list = bands[band].get(band * 256 + b[band]);
        if (!list || list.length < 2) continue;
        for (const j of list) {
          if (j <= i || seen.has(j)) continue;
          seen.add(j);
          compared += 1;
          const d = distance(b, bytes[j]);
          if (d <= HAMMING_LIMIT) {
            union(i, j);
            pairs.set(`${i}:${j}`, d);
          }
          if (compared >= MAX_COMPARE) break;
        }
      }
    }
    if (onProgress && (i % 250 === 0 || i === n - 1)) onProgress(i + 1, n);
  }

  // 3. Collect the components.
  const buckets = new Map();
  for (let i = 0; i < n; i++) {
    const root = find(i);
    const list = buckets.get(root);
    if (list) list.push(i);
    else buckets.set(root, [i]);
  }

  const groups = [];
  for (const idx of buckets.values()) {
    if (idx.length < 2) continue;
    let min = Infinity;
    let allExact = true;
    for (let a = 0; a < idx.length; a++) {
      for (let b = a + 1; b < idx.length; b++) {
        const left = items[idx[a]];
        const right = items[idx[b]];
        if (left.sha256 && left.sha256 === right.sha256) {
          min = 0;
          continue;
        }
        const d = pairs.get(`${Math.min(idx[a], idx[b])}:${Math.max(idx[a], idx[b])}`);
        if (d !== undefined && d <= EXACT_LIMIT) {
          min = Math.min(min, d);
          continue;
        }
        // One pair that is merely similar (or not comparable) keeps the whole group as "similar".
        allExact = false;
        if (d !== undefined) min = Math.min(min, d);
      }
    }
    const ids = idx.map((i) => items[i].id);
    groups.push({
      ids,
      key: groupKey(ids),
      distance: Number.isFinite(min) ? min : null,
      kind: allExact ? "exact" : "similar",
    });
  }
  // Biggest and most identical groups first.
  return groups.sort((a, b) => b.ids.length - a.ids.length || (a.distance ?? 9) - (b.distance ?? 9));
}