import { duplicateCandidates } from "@/lib/server-fns";

// Loads the metadata of every photo this person may see in scope, page by page.
export async function scanDuplicates({ albumId, includeSubs, onProgress }) {
  const items = [];
  let cursor = null;
  let total = 0;
  for (;;) {
    const page = await duplicateCandidates({ data: { albumId: albumId || null, includeSubs: !!includeSubs, cursor } });
    items.push(...page.items);
    total = page.total;
    onProgress?.({ loaded: items.length, total });
    if (!page.has_more || !page.next_cursor) break;
    cursor = page.next_cursor;
  }
  return { items, total };
}

// Grouping runs in a worker: a 10,000 photo archive never freezes the screen.
export function groupInWorker(items, onProgress) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./duplicates-worker.js", import.meta.url), { type: "module" });
    worker.onmessage = (e) => {
      if (e.data?.type === "progress") onProgress?.(e.data);
      if (e.data?.type === "done") {
        worker.terminate();
        resolve(e.data.groups || []);
      }
      if (e.data?.type === "error") {
        worker.terminate();
        reject(new Error(e.data.message));
      }
    };
    worker.onerror = (err) => {
      worker.terminate();
      reject(err);
    };
    worker.postMessage({ type: "scan", items });
  });
}