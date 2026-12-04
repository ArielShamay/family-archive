import { toast } from "sonner";
import { base44 } from "@/api/base44Client";
import { finalizeMedia, refreshAlbums } from "@/lib/server-fns";
import { updateMediaMany } from "@/lib/media-fns";

const albumsOf = (items) => [...new Set(items.map((m) => m.album_id).filter(Boolean))].slice(0, 20);

// Photos are written only through the server, which checks the role on each one.
async function bulk(updates) {
  for (let i = 0; i < updates.length; i += 200) await updateMediaMany({ data: { items: updates.slice(i, i + 200) } });
}

async function finalize(ids, alsoRefresh) {
  for (let i = 0; i < ids.length; i += 200) await finalizeMedia({ data: { ids: ids.slice(i, i + 200), alsoRefresh } });
}

const label = (n) => (n === 1 ? "התמונה" : `${n} תמונות`);

export async function softDelete(items, { onUndone } = {}) {
  const now = new Date().toISOString();
  await bulk(items.map((m) => ({ id: m.id, deleted_at: now })));
  refreshAlbums({ data: { albumIds: albumsOf(items) } }).catch(() => {});
  toast(`${label(items.length)} ${items.length === 1 ? "הועברה" : "הועברו"} לסל המחזור`, {
    duration: 8000,
    action: {
      label: "ביטול",
      onClick: async () => {
        await restore(items);
        onUndone?.();
        toast("המחיקה בוטלה");
      },
    },
  });
}

export async function restore(items) {
  await bulk(items.map((m) => ({ id: m.id, deleted_at: null })));
  await refreshAlbums({ data: { albumIds: albumsOf(items) } });
}

export async function moveToAlbum(items, albumId) {
  const old = albumsOf(items);
  await bulk(items.map((m) => ({ id: m.id, album_id: albumId })));
  await finalize(items.map((m) => m.id), old);
}

export async function addToAlbum(items, albumId) {
  await bulk(items.map((m) => ({ id: m.id, extra_album_ids: [...new Set([...(m.extra_album_ids || []), albumId])] })));
}

export async function setPrivacy(items, { visibility, allowed_emails, allowed_circle_ids }) {
  const selected = visibility === "selected";
  await bulk(
    items.map((m) => ({
      id: m.id,
      visibility,
      allowed_emails: selected ? allowed_emails : [],
      allowed_circle_ids: selected ? allowed_circle_ids || [] : [],
    })),
  );
  await finalize(items.map((m) => m.id));
}

export async function downloadOriginal(url, name) {
  const a = document.createElement("a");
  a.href = url;
  a.download = name || "photo";
  a.target = "_blank";
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
}