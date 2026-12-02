import { rgbaToThumbHash } from "thumbhash";

// One worker keeps memory low on phones (large photos decode to hundreds of MB).
let worker = null;
let seq = 0;
const jobs = new Map();

function getWorker() {
  if (!worker) {
    worker = new Worker(new URL("./media-worker.js", import.meta.url), { type: "module" });
    worker.onmessage = (e) => {
      const job = jobs.get(e.data.id);
      jobs.delete(e.data.id);
      if (!job) return;
      if (e.data.error) job.reject(new Error(e.data.error));
      else job.resolve(e.data.result);
    };
  }
  return worker;
}

function run(type, file) {
  return new Promise((resolve, reject) => {
    const id = ++seq;
    jobs.set(id, { resolve, reject });
    getWorker().postMessage({ id, type, file });
  });
}

export const hashFile = (file) => run("hash", file);
export const processImage = (file) => run("process", file);

// A poster frame for videos (no transcoding: the original is uploaded as is).
export function videoPoster(file) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const v = document.createElement("video");
    const done = (r) => {
      clearTimeout(timeout);
      URL.revokeObjectURL(url);
      resolve(r);
    };
    const timeout = setTimeout(() => done(null), 10000);
    v.muted = true;
    v.playsInline = true;
    v.preload = "auto";
    v.onloadeddata = () => (v.currentTime = Math.min(0.5, (v.duration || 1) / 2));
    v.onerror = () => done(null);
    v.onseeked = () => {
      const w = v.videoWidth;
      const h = v.videoHeight;
      if (!w || !h) return done(null);
      const s = Math.min(1, 480 / Math.max(w, h));
      const c = document.createElement("canvas");
      c.width = Math.round(w * s);
      c.height = Math.round(h * s);
      c.getContext("2d").drawImage(v, 0, 0, c.width, c.height);
      const t = document.createElement("canvas");
      const ts = Math.min(1, 100 / Math.max(w, h));
      t.width = Math.max(1, Math.round(w * ts));
      t.height = Math.max(1, Math.round(h * ts));
      const tctx = t.getContext("2d");
      tctx.drawImage(v, 0, 0, t.width, t.height);
      const hash = btoa(String.fromCharCode(...rgbaToThumbHash(t.width, t.height, tctx.getImageData(0, 0, t.width, t.height).data)));
      c.toBlob((blob) => done(blob ? { blob, width: w, height: h, thumbhash: hash } : null), "image/jpeg", 0.8);
    };
    v.src = url;
  });
}