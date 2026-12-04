import { toast } from "sonner";
import { base44 } from "@/api/base44Client";
import { checkDuplicates, finalizeMedia } from "@/lib/server-fns";
import { createMedia } from "@/lib/media-fns";
import { hashFile, processImage, videoPoster } from "@/lib/mediaProcessor";
import { wallClockISO } from "@/lib/format";

// A module-level upload queue: it keeps running while the user moves around the app.
const MAX_IMAGE = 50 * 1024 * 1024;
const MAX_VIDEO = 100 * 1024 * 1024;
const PENDING_KEY = "family-archive-pending-uploads";
const ACTIVE = ["waiting", "hashing", "ready", "processing", "uploading"];

let state = { tasks: [], paused: false, active: false, minimized: false };
const listeners = new Set();
const committedListeners = new Set();
const files = new Map();
const prepared = new Map();
const sessionHashes = new Set();
let seq = 0;
let running = 0;
let hashing = false;
let finishing = false;
let committed = [];
let finalizeChain = Promise.resolve();
let wakeLock = null;
let visibilityHooked = false;

const set = (patch) => {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
};
const updateTask = (id, patch) => set({ tasks: state.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)) });
const getTask = (id) => state.tasks.find((t) => t.id === id);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export const uploadStore = {
  subscribe: (l) => (listeners.add(l), () => listeners.delete(l)),
  get: () => state,
};
export const onUploadsCommitted = (fn) => (committedListeners.add(fn), () => committedListeners.delete(fn));

export function readPending() {
  try {
    return JSON.parse(localStorage.getItem(PENDING_KEY) || "null");
  } catch {
    return null;
  }
}
export const clearPending = () => localStorage.removeItem(PENDING_KEY);
function savePending() {
  const left = state.tasks.filter((t) => ACTIVE.includes(t.status));
  if (!left.length) return clearPending();
  localStorage.setItem(PENDING_KEY, JSON.stringify({ albumId: left[0].albumId, privateOnly: left[0].privateOnly, files: left.map((t) => t.name) }));
}

async function acquireWakeLock() {
  try {
    if ("wakeLock" in navigator && !wakeLock) {
      wakeLock = await navigator.wakeLock.request("screen");
      wakeLock.addEventListener("release", () => (wakeLock = null));
    }
  } catch {
    /* not supported or not allowed: uploads continue anyway */
  }
}

export function addFiles(fileList, { albumId, privateOnly, geo = null }) {
  const fresh = !state.active;
  if (fresh) sessionHashes.clear();
  const tasks = [...fileList].map((f) => {
    const id = ++seq;
    files.set(id, f);
    const isVideo = f.type.startsWith("video/");
    const tooLarge = f.size > (isVideo ? MAX_VIDEO : MAX_IMAGE);
    return {
      id, name: f.name, size: f.size, isVideo, albumId, privateOnly, geo, tries: 0,
      status: tooLarge ? "too_large" : "waiting",
      error: tooLarge ? (isVideo ? "הסרטון גדול מ-100MB, המגבלה של המערכת" : "התמונה גדולה מ-50MB, המגבלה של המערכת") : null,
    };
  });
  set({ tasks: fresh ? tasks : [...state.tasks, ...tasks], active: true, minimized: false, paused: false });
  if (!visibilityHooked) {
    visibilityHooked = true;
    document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && state.active && acquireWakeLock());
    window.addEventListener("beforeunload", (e) => state.active && e.preventDefault());
  }
  acquireWakeLock();
  savePending();
  hashLoop();
}

async function hashLoop() {
  if (hashing) return;
  hashing = true;
  try {
    for (;;) {
      const batch = state.tasks.filter((t) => t.status === "waiting").slice(0, 50);
      if (!batch.length) break;
      batch.forEach((t) => updateTask(t.id, { status: "hashing" }));
      const hashed = [];
      for (const t of batch) {
        try {
          hashed.push({ t, sha: await hashFile(files.get(t.id)) });
        } catch {
          updateTask(t.id, { status: "failed", error: "לא ניתן לקרוא את הקובץ" });
        }
      }
      let existing = new Set();
      try {
        const res = await checkDuplicates({ data: { hashes: [...new Set(hashed.map((h) => h.sha))] } });
        existing = new Set(res.existing);
      } catch {
        /* if the check fails we upload anyway */
      }
      for (const { t, sha } of hashed) {
        if (existing.has(sha) || sessionHashes.has(sha)) updateTask(t.id, { status: "duplicate", sha });
        else {
          sessionHashes.add(sha);
          updateTask(t.id, { status: "ready", sha });
        }
      }
      pump();
    }
  } finally {
    hashing = false;
    maybeFinish();
  }
}

function pump() {
  while (!state.paused && running < 3) {
    const t = state.tasks.find((x) => x.status === "ready");
    if (!t) break;
    running++;
    updateTask(t.id, { status: "processing" });
    runTask(t.id).finally(() => {
      running--;
      pump();
      maybeFinish();
    });
  }
}

async function prepare(file, t) {
  if (prepared.has(t.id)) return prepared.get(t.id);
  const fallbackDate = wallClockISO(new Date(file.lastModified || Date.now()));
  let meta;
  if (t.isVideo) {
    const p = await videoPoster(file);
    meta = { display: null, thumb: p?.blob || null, width: p?.width, height: p?.height, thumbhash: p?.thumbhash };
  } else {
    // A format the browser can't decode (e.g. HEIC on some devices) is still uploaded as the original.
    meta = await processImage(file).catch(() => ({}));
  }
  meta = { ...meta, taken_at_source: meta.taken_at ? "exif" : "upload", taken_at: meta.taken_at || fallbackDate };
  prepared.set(t.id, meta);
  return meta;
}

// A photo carries one place: the camera's own EXIF position when it has one, otherwise the
// place the person confirmed in the "צלם כאן" sheet.
function locationFields(meta, geo) {
  if (meta.gps_lat != null && meta.gps_lng != null) {
    return { lat: meta.gps_lat, lng: meta.gps_lng, locationAccuracy: null, locationSource: "exif", placeName: null };
  }
  if (geo?.lat != null && geo?.lng != null) {
    return {
      lat: geo.lat,
      lng: geo.lng,
      locationAccuracy: Number.isFinite(geo.accuracy) ? Math.round(geo.accuracy) : null,
      locationSource: "gps",
      placeName: geo.placeName || null,
    };
  }
  return { lat: null, lng: null, locationAccuracy: null, locationSource: null, placeName: null };
}

const upload = (blob, name) =>
  base44.integrations.Core.UploadPrivateFile({ file: blob instanceof File ? blob : new File([blob], name, { type: blob.type }) }).then((r) => r.file_uri);

async function runTask(id) {
  const file = files.get(id);
  for (let attempt = getTask(id).tries; attempt < 3; attempt++) {
    const t = getTask(id);
    try {
      updateTask(id, { status: "processing", tries: attempt, error: null });
      const meta = await prepare(file, t);
      updateTask(id, { status: "uploading" });
      const ext = meta.display?.type === "image/webp" ? "webp" : "jpg";
      const original = await upload(file);
      const display = meta.display ? await upload(meta.display, `display.${ext}`) : original;
      const thumb = meta.thumb ? await upload(meta.thumb, `thumb.${ext}`) : null;
      // Through the server: it checks that this person may add to the album, then creates
      // the record as them, so the uploader stays the real uploader.
      const rec = await createMedia({
        data: {
          albumId: t.albumId,
          file_uri_original: original,
          file_uri_display: display,
          file_uri_thumb: thumb || undefined,
          thumbhash: meta.thumbhash || undefined,
          width: meta.width || undefined,
          height: meta.height || undefined,
          mime_type: file.type || "application/octet-stream",
          size_bytes: file.size,
          is_video: t.isVideo,
          original_name: file.name,
          sha256: t.sha,
          dhash: meta.dhash || undefined,
          taken_at: meta.taken_at,
          taken_at_source: meta.taken_at_source,
          gps_lat: meta.gps_lat ?? undefined,
          gps_lng: meta.gps_lng ?? undefined,
          // Where the photo was taken: EXIF wins, because it is the place the camera stood.
          ...locationFields(meta, t.geo),
          visibility: t.privateOnly ? "private" : "inherit",
        },
      });
      updateTask(id, { status: "done" });
      files.delete(id);
      prepared.delete(id);
      committed.push(rec.id);
      if (committed.length >= 20) flushCommitted();
      savePending();
      return;
    } catch (e) {
      if (attempt >= 2) {
        updateTask(id, { status: "failed", tries: 3, error: e?.status === 403 ? "אין לך הרשאה להעלות" : "ההעלאה נכשלה" });
        return;
      }
      await sleep(1000 * 2 ** (attempt + 1));
    }
  }
}

function flushCommitted() {
  const ids = committed.splice(0);
  if (!ids.length) return finalizeChain;
  finalizeChain = finalizeChain.then(async () => {
    for (let i = 0; i < ids.length; i += 200) await finalizeMedia({ data: { ids: ids.slice(i, i + 200) } }).catch(() => {});
    committedListeners.forEach((fn) => fn());
  });
  return finalizeChain;
}

async function maybeFinish() {
  if (finishing || !state.active || hashing || running > 0 || state.paused) return;
  if (state.tasks.some((t) => ACTIVE.includes(t.status))) return;
  finishing = true;
  await flushCommitted();
  finishing = false;
  set({ active: false });
  savePending();
  wakeLock?.release().catch(() => {});
  const count = (s) => state.tasks.filter((t) => t.status === s).length;
  const failed = count("failed") + count("too_large");
  const parts = [`הועלו ${count("done")} תמונות`];
  if (count("duplicate")) parts.push(`${count("duplicate")} כפולות דולגו`);
  if (failed) parts.push(`${failed} נכשלו`);
  toast(parts.join(" · "));
}

export function pauseUploads() {
  set({ paused: true });
}
export function resumeUploads() {
  set({ paused: false });
  pump();
  maybeFinish();
}
export function retryTask(id) {
  if (!files.has(id)) return;
  updateTask(id, { status: "ready", tries: 0, error: null });
  set({ active: true });
  acquireWakeLock();
  pump();
}
export const retryAllFailed = () => state.tasks.filter((t) => t.status === "failed").forEach((t) => retryTask(t.id));
export const setMinimized = (minimized) => set({ minimized });
export const dismissUploads = () => !state.active && set({ tasks: [] });