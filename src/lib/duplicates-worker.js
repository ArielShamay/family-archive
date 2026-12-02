import { groupItems } from "./duplicates";

// Grouping runs off the main thread so a 10,000 photo scan never freezes the app.
self.onmessage = (e) => {
  const { type, items } = e.data || {};
  if (type !== "scan") return;
  try {
    const groups = groupItems(items || [], (done, total) => self.postMessage({ type: "progress", done, total }));
    self.postMessage({ type: "done", groups });
  } catch (err) {
    self.postMessage({ type: "error", message: String(err?.message || err) });
  }
};