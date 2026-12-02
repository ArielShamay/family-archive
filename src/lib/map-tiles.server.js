import { secrets } from "base44:runtime";

const encoder = new TextEncoder();
const hmacKey = (key) => crypto.subtle.importKey("raw", encoder.encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
const message = (expires) => encoder.encode(`family-archive-map:${expires}`);
const hex = (bytes) => Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("");

export async function createMapTileSession() {
  const key = secrets.get("CARTO_BASEMAPS_KEY");
  if (!key) return { configured: false };
  const expires = Math.floor(Date.now() / 1000) + 3600;
  const token = hex(await crypto.subtle.sign("HMAC", await hmacKey(key), message(expires)));
  return { configured: true, url: `/api/map-tiles/{z}/{x}/{y}?expires=${expires}&token=${token}` };
}

export async function serveMapTile(request, params) {
  const headers = { "Cache-Control": "no-store" };
  const key = secrets.get("CARTO_BASEMAPS_KEY");
  if (!key) return new Response("Map configuration required", { status: 503, headers });
  const { searchParams } = new URL(request.url);
  const expires = Number(searchParams.get("expires"));
  const token = searchParams.get("token") || "";
  const now = Math.floor(Date.now() / 1000);
  if (!Number.isInteger(expires) || expires < now || expires > now + 3660 || !/^[a-f0-9]{64}$/.test(token)) {
    return new Response("Expired map session", { status: 403, headers });
  }
  const bytes = Uint8Array.from(token.match(/../g), (pair) => parseInt(pair, 16));
  if (!await crypto.subtle.verify("HMAC", await hmacKey(key), bytes, message(expires))) {
    return new Response("Invalid map session", { status: 403, headers });
  }
  if (![params.z, params.x, params.y].every((v) => /^\d{1,6}$/.test(v))) return new Response(null, { status: 400 });
  const [z, x, y] = [params.z, params.x, params.y].map(Number);
  if (z < 2 || z > 17 || x >= 2 ** z || y >= 2 ** z) return new Response(null, { status: 400 });
  // Voyager: blue water, warm land, light roads — the palette the family map is tinted from.
  const upstream = await fetch(`https://basemaps.cartocdn.com/rastertiles/voyager/${z}/${x}/${y}.png?key=${encodeURIComponent(key)}`, {
    signal: AbortSignal.timeout(8000),
  });
  if (!upstream.ok || !upstream.headers.get("content-type")?.startsWith("image/")) {
    return new Response("Map provider unavailable", { status: 502, headers });
  }
  return new Response(upstream.body, { headers: {
    "Content-Type": upstream.headers.get("content-type"),
    "Cache-Control": "public, max-age=86400",
  } });
}