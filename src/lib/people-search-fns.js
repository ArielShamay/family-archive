import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import { blockedIds, forbidden, notFound } from "@/lib/access-check.server";
import { listAll, syncAlbums } from "@/lib/access-fanout.server";

const plain = (value) =>
  String(value || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0591-\u05C7]/g, "")
    .replace(/\s+/g, " ")
    .trim();

const isEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);

// Best effort per isolate: a burst of searches from one person is throttled.
const searches = new Map();
function throttle(userId) {
  const now = Date.now();
  const hits = (searches.get(userId) || []).filter((at) => now - at < 60_000);
  if (hits.length >= 30) throw Object.assign(new Error("Too many searches"), { status: 429 });
  hits.push(now);
  searches.set(userId, hits);
  if (searches.size > 500) searches.clear();
}

const cardOf = async (sr, profile) => {
  const avatar = profile.avatar_uri
    ? (await sr.integrations.Core.CreateFileSignedUrl({ file_uri: profile.avatar_uri, expires_in: 900 }).catch(() => null))
        ?.signed_url || null
    : null;
  return { id: profile.user_id, name: profile.display_name || "", handle: profile.handle || "", avatar_url: avatar };
};

/**
 * Finds a person by name, by handle, or by an exact full email.
 * An email never autocompletes: it matches one account or none.
 */
export const searchUsers = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ q: z.string().trim().min(2).max(120) }))
  .handler(async ({ data, context }) => {
    throttle(context.user.id);
    const sr = context.getBase44().asServiceRole;
    const query = data.q.trim();
    const blocked = await blockedIds(sr, context.user.id);
    const keep = (userId) => userId !== context.user.id && !blocked.has(userId);

    if (isEmail(query)) {
      const users = await sr.entities.User.filter({ email: query.toLowerCase() }, "-created_date", 5, 0);
      const found = users.filter((u) => keep(u.id));
      if (!found.length) return { results: [], exactEmail: true };
      const profiles = await listAll(sr.entities.UserProfile, { user_id: { $in: found.map((u) => u.id) } });
      const byUser = new Map(profiles.map((p) => [p.user_id, p]));
      const results = [];
      for (const user of found) {
        const profile = byUser.get(user.id) || { user_id: user.id, display_name: user.display_name || user.full_name || "" };
        results.push(await cardOf(sr, profile));
      }
      return { results, exactEmail: true };
    }

    // The typed text is a literal prefix, never a pattern: ".." must match nothing.
    const needle = plain(query).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const handle = plain(query).replace(/^@/, "");
    const [byName, byHandle] = await Promise.all([
      // Anchored at a word start, so a search matches names that begin with what was typed.
      sr.entities.UserProfile.filter(
        { search_name: { $regex: `(^| )${needle}`, $options: "i" }, discoverable: true },
        { limit: 20 },
      ),
      sr.entities.UserProfile.filter({ handle }, { limit: 5 }),
    ]);
    const seen = new Set();
    const results = [];
    for (const profile of [...byHandle.items, ...byName.items]) {
      if (seen.has(profile.user_id) || !keep(profile.user_id)) continue;
      seen.add(profile.user_id);
      results.push(await cardOf(sr, profile));
      if (results.length >= 20) break;
    }
    return { results, exactEmail: false };
  });

export const saveMyProfile = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(
    z.object({
      display_name: z.string().trim().min(1).max(60),
      handle: z.string().trim().max(30).optional(),
      discoverable: z.boolean().optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const sr = context.getBase44().asServiceRole;
    const handle = (data.handle || "").toLowerCase().replace(/[^a-z0-9._-]/g, "");
    if (handle) {
      const taken = await sr.entities.UserProfile.filter({ handle }, { limit: 1 });
      if (taken.items[0] && taken.items[0].user_id !== context.user.id) throw forbidden("הכינוי הזה תפוס");
    }
    const existing = await listAll(sr.entities.UserProfile, { user_id: context.user.id });
    const payload = {
      user_id: context.user.id,
      display_name: data.display_name,
      search_name: plain(data.display_name),
      ...(handle ? { handle } : {}),
      ...(typeof data.discoverable === "boolean" ? { discoverable: data.discoverable } : {}),
    };
    if (existing[0]) return { profile: await sr.entities.UserProfile.update(existing[0].id, payload) };
    return { profile: await sr.entities.UserProfile.create({ ...payload, discoverable: data.discoverable !== false }) };
  });

export const blockUser = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ userId: z.string().max(64) }))
  .handler(async ({ data, context }) => {
    if (data.userId === context.user.id) throw forbidden();
    const sr = context.getBase44().asServiceRole;
    const users = await sr.entities.User.filter({ id: data.userId }, "-created_date", 1, 0);
    const target = users[0];
    if (!target) throw notFound();

    const existing = await sr.entities.UserBlock.filter(
      { blocker_id: context.user.id, blocked_id: data.userId },
      { limit: 1 },
    );
    if (!existing.items[0]) {
      await sr.entities.UserBlock.create({
        blocker_id: context.user.id,
        blocked_id: data.userId,
        blocked_email: (target.email || "").toLowerCase(),
      });
    }
    // A block removes access both ways: every album either of them owns is recomputed.
    const albums = await listAll(sr.entities.Album, { owner_id: { $in: [context.user.id, data.userId] } });
    if (albums.length) await syncAlbums(sr, albums.map((album) => album.id));
    await sr.entities.PendingShare.deleteMany({ email: (target.email || "").toLowerCase(), invited_by: context.user.id });
    return { ok: true };
  });

export const unblockUser = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ userId: z.string().max(64) }))
  .handler(async ({ data, context }) => {
    const sr = context.getBase44().asServiceRole;
    await sr.entities.UserBlock.deleteMany({ blocker_id: context.user.id, blocked_id: data.userId });
    const albums = await listAll(sr.entities.Album, { owner_id: context.user.id });
    if (albums.length) await syncAlbums(sr, albums.map((album) => album.id));
    return { ok: true };
  });

export const listBlocked = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const sr = context.getBase44().asServiceRole;
    const rows = await listAll(sr.entities.UserBlock, { blocker_id: context.user.id });
    const profiles = await listAll(sr.entities.UserProfile, { user_id: { $in: rows.map((row) => row.blocked_id) } });
    const nameOf = new Map(profiles.map((p) => [p.user_id, p.display_name]));
    return {
      blocked: rows.map((row) => ({ id: row.blocked_id, name: nameOf.get(row.blocked_id) || row.blocked_email || "" })),
    };
  });