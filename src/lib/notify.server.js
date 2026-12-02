// Server-only notification helpers, shared by uploads, stories and AI runs.
export async function notify(sr, { email, actor, type, message, itemId, itemIds, albumId, storyId }) {
  if (!email) return null;
  return sr.entities.Notification.create({
    user_email: String(email).toLowerCase(),
    actor_name: actor || "",
    type,
    message,
    related_item_id: itemId || "",
    related_item_ids: itemIds || [],
    related_album_id: albumId || "",
    related_story_id: storyId || "",
    read: false,
    status: "pending",
  });
}

export const displayName = (u) => u?.display_name || u?.full_name || u?.email || "בן משפחה";

export async function emailsById(sr) {
  const users = await sr.entities.User.list();
  return new Map(users.map((u) => [u.id, (u.email || "").toLowerCase()]));
}

// One unread notice per album keeps a burst of uploads from spamming the bell.
export async function hasUnread(sr, query) {
  const page = await sr.entities.Notification.filter({ ...query, read: false }, { limit: 1 });
  return page.items.length > 0;
}