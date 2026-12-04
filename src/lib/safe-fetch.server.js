// Server-side fetches only ever go to the storage this app itself uses.
// Anything else is refused, so a caller cannot point the server at an internal address.

const ALLOWED_HOSTS = new Set([
  "media.base44.com",
  "static.wixstatic.com",
  "poetic-our-family-vault.base44.app",
]);

export function assertAllowedUrl(value) {
  let url;
  try {
    url = new URL(String(value));
  } catch {
    throw Object.assign(new Error("Invalid url"), { status: 400 });
  }
  if (url.protocol !== "https:") throw Object.assign(new Error("Only https is allowed"), { status: 400 });
  if (!ALLOWED_HOSTS.has(url.hostname)) throw Object.assign(new Error("Host not allowed"), { status: 400 });
  return url.toString();
}

export async function safeFetch(value, init = {}) {
  const url = assertAllowedUrl(value);
  return fetch(url, { ...init, redirect: "error" });
}