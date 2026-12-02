// Web Worker: all heavy per-photo work happens here so the screen never freezes.
import exifr from "exifr";
import { rgbaToThumbHash } from "thumbhash";

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
const wallClock = (d) =>
  new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds())).toISOString();

async function sha256(file) {
  return hex(await crypto.subtle.digest("SHA-256", await file.arrayBuffer()));
}

function scaled(bitmap, max) {
  const s = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * s));
  const h = Math.max(1, Math.round(bitmap.height * s));
  const c = new OffscreenCanvas(w, h);
  const ctx = c.getContext("2d");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, 0, 0, w, h);
  return c;
}

// WebP when the browser can encode it (Safari can't, so it falls back to JPEG).
async function encode(canvas, quality) {
  let blob = await canvas.convertToBlob({ type: "image/webp", quality });
  if (blob.type !== "image/webp") blob = await canvas.convertToBlob({ type: "image/jpeg", quality: 0.85 });
  return blob;
}

function thumbhash(bitmap) {
  const c = scaled(bitmap, 100);
  const d = c.getContext("2d").getImageData(0, 0, c.width, c.height);
  return btoa(String.fromCharCode(...rgbaToThumbHash(c.width, c.height, d.data)));
}

// 64-bit difference hash from a 9x8 grayscale downscale, as 16 hex chars.
function dhash(bitmap) {
  const c = new OffscreenCanvas(9, 8);
  const ctx = c.getContext("2d");
  ctx.drawImage(bitmap, 0, 0, 9, 8);
  const d = ctx.getImageData(0, 0, 9, 8).data;
  const g = (i) => d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114;
  let out = "";
  let nib = 0;
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      nib = (nib << 1) | (g(y * 9 + x) > g(y * 9 + x + 1) ? 1 : 0);
      if (x % 4 === 3) {
        out += nib.toString(16);
        nib = 0;
      }
    }
  }
  return out;
}

async function decode(file) {
  try {
    return await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return createImageBitmap(file);
  }
}

async function processImage(file) {
  const exif = await exifr.parse(file, { gps: true }).catch(() => null);
  const date = exif?.DateTimeOriginal || exif?.CreateDate;
  const bitmap = await decode(file);
  const displayCanvas = scaled(bitmap, 1600);
  const result = {
    display: await encode(displayCanvas, 0.82),
    thumb: await encode(scaled(bitmap, 480), 0.75),
    width: displayCanvas.width,
    height: displayCanvas.height,
    thumbhash: thumbhash(bitmap),
    dhash: dhash(bitmap),
    taken_at: date instanceof Date && !isNaN(date) ? wallClock(date) : null,
    gps_lat: Number.isFinite(exif?.latitude) ? exif.latitude : null,
    gps_lng: Number.isFinite(exif?.longitude) ? exif.longitude : null,
  };
  bitmap.close?.();
  return result;
}

self.onmessage = async (e) => {
  const { id, type, file } = e.data;
  try {
    const result = type === "hash" ? await sha256(file) : await processImage(file);
    self.postMessage({ id, result });
  } catch (err) {
    self.postMessage({ id, error: String(err?.message || err) });
  }
};