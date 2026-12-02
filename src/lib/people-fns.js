import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import { parseGedcom } from "@/lib/gedcom";

const forbidden = () => Object.assign(new Error("Forbidden"), { status: 403 });
const isAdmin = (u) => u.role === "admin";
const canEdit = (u, rec) => !!rec && (rec.created_by_id === u.id || isAdmin(u));
const canTag = (u) => isAdmin(u) || u.family_role === "contributor";
const nameOf = (p) => `${p.first_name || ""} ${p.last_name || ""}`.trim();

export const listPeople = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const page = await context.getBase44().entities.Person.list({ sort: "first_name", limit: 1000 });
    return page.items.map((p) => ({
      id: p.id,
      first_name: p.first_name,
      last_name: p.last_name || "",
      name: nameOf(p),
      birth_date: p.birth_date || null,
      death_date: p.death_date || null,
      profile_media_id: p.profile_media_id || null,
      linked_user_email: p.linked_user_email || null,
    }));
  });

// Tags for the photos the caller can see, plus the people most often tagged in the same album.
export const getMediaTags = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ mediaIds: z.array(z.string().max(64)).min(1).max(20) }))
  .handler(async ({ data, context }) => {
    const base = context.getBase44();
    const sr = base.asServiceRole;
    // Read as the caller: a photo they cannot open contributes no tags.
    const media = (await base.entities.MediaItem.filter({ id: { $in: data.mediaIds } }, { limit: 20 })).items;
    if (!media.length) return { tags: {}, suggestions: [] };

    const albumIds = [...new Set(media.map((m) => m.album_id).filter(Boolean))].slice(0, 3);
    const albumMedia = albumIds.length
      ? (await base.entities.MediaItem.filter({ album_id: { $in: albumIds }, deleted_at: null }, { limit: 300 })).items
      : media;
    const ids = albumMedia.map((m) => m.id);
    const tagRows = [];
    for (let i = 0; i < ids.length; i += 200) {
      const page = await sr.entities.FaceTag.filter({ media_id: { $in: ids.slice(i, i + 200) } }, { limit: 500 });
      tagRows.push(...page.items);
    }
    const persons = (await base.entities.Person.list({ limit: 1000 })).items;
    const byId = new Map(persons.map((p) => [p.id, p]));

    const tags = {};
    const freq = {};
    for (const t of tagRows) {
      const p = byId.get(t.person_id);
      if (!p) continue;
      if (data.mediaIds.includes(t.media_id)) {
        (tags[t.media_id] ||= []).push({
          id: t.id,
          person_id: t.person_id,
          name: nameOf(p),
          x: t.x, y: t.y, w: t.w, h: t.h,
          canDelete: canEdit(context.user, t),
        });
      }
      freq[t.person_id] = (freq[t.person_id] || 0) + 1;
    }
    return {
      tags,
      suggestions: Object.entries(freq)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
        .map(([id, count]) => ({ id, name: nameOf(byId.get(id)), count })),
    };
  });

export const addFaceTag = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(
    z.object({
      mediaId: z.string().max(64),
      personId: z.string().max(64),
      x: z.number().min(0).max(100),
      y: z.number().min(0).max(100),
      w: z.number().min(2).max(100),
      h: z.number().min(2).max(100),
    }),
  )
  .handler(async ({ data, context }) => {
    if (!canTag(context.user)) throw forbidden();
    const base = context.getBase44();
    const media = await base.entities.MediaItem.get(data.mediaId).catch(() => null);
    if (!media) throw forbidden();
    const person = await base.entities.Person.get(data.personId).catch(() => null);
    if (!person) throw forbidden();
    const tag = await base.entities.FaceTag.create({
      media_id: data.mediaId,
      person_id: data.personId,
      x: Math.max(0, Math.min(100 - data.w, data.x)),
      y: Math.max(0, Math.min(100 - data.h, data.y)),
      w: data.w,
      h: data.h,
    });
    return { tag: { ...tag, name: nameOf(person) } };
  });

export const deleteFaceTag = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ id: z.string().max(64) }))
  .handler(async ({ data, context }) => {
    const base = context.getBase44();
    const tag = await base.entities.FaceTag.get(data.id).catch(() => null);
    if (!tag || !canEdit(context.user, tag)) throw forbidden();
    await base.entities.FaceTag.delete(tag.id);
    return { ok: true };
  });

export const getPersonDetail = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ personId: z.string().max(64) }))
  .handler(async ({ data, context }) => {
    const base = context.getBase44();
    const person = await base.entities.Person.get(data.personId).catch(() => null);
    if (!person) throw forbidden();

    const [persons, relationships, albums] = await Promise.all([
      base.entities.Person.list({ limit: 1000 }).then((p) => p.items),
      base.entities.Relationship.list({ limit: 2000 }).then((p) => p.items),
      base.entities.Album.list({ limit: 500 }).then((p) => p.items),
    ]);
    const byId = new Map(persons.map((p) => [p.id, p]));

    const tags = await base.asServiceRole.entities.FaceTag.filter({ person_id: person.id }, { limit: 1000 });
    const mediaIds = [...new Set(tags.map((t) => t.media_id))].slice(0, 300);
    // Read as the caller: photos this person may not see never reach the page.
    const media = mediaIds.length
      ? (await base.entities.MediaItem.filter({ id: { $in: mediaIds }, deleted_at: null }, { sort: "-taken_at", limit: 300 })).items
      : [];
    const albumIds = new Set(media.map((m) => m.album_id));
    const relatives = relationships
      .filter((r) => r.person_a === person.id || r.person_b === person.id)
      .map((r) => {
        const otherId = r.person_a === person.id ? r.person_b : r.person_a;
        const other = byId.get(otherId);
        return other ? { id: other.id, name: nameOf(other), type: r.type, birth_date: other.birth_date || null, death_date: other.death_date || null } : null;
      })
      .filter(Boolean);

    return {
      person: { ...person, name: nameOf(person) },
      relatives,
      media,
      albums: albums.filter((a) => albumIds.has(a.id)).map((a) => ({ id: a.id, name: a.name })),
      // Only photos this viewer may see are counted.
      tagCount: media.length,
      canEdit: canEdit(context.user, person),
    };
  });

export const getTree = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const base = context.getBase44();
    const [persons, relationships] = await Promise.all([
      base.entities.Person.list({ sort: "birth_date", limit: 2000 }).then((p) => p.items),
      base.entities.Relationship.list({ limit: 4000 }).then((p) => p.items),
    ]);
    return {
      persons: persons.map((p) => ({
        id: p.id,
        name: nameOf(p),
        birth_date: p.birth_date || null,
        death_date: p.death_date || null,
        profile_media_id: p.profile_media_id || null,
        linked_user_email: p.linked_user_email || null,
      })),
      relationships,
    };
  });

export const savePerson = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(
    z.object({
      id: z.string().max(64).optional(),
      first_name: z.string().trim().min(1).max(60),
      last_name: z.string().trim().max(60).optional(),
      maiden_name: z.string().trim().max(60).optional(),
      birth_date: z.string().max(30).optional(),
      birth_place: z.string().trim().max(80).optional(),
      death_date: z.string().max(30).optional(),
      bio: z.string().max(3000).optional(),
      profile_media_id: z.string().max(64).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    if (!canTag(context.user)) throw forbidden();
    const base = context.getBase44();
    const { id, ...fields } = data;
    const payload = Object.fromEntries(Object.entries(fields).filter(([, v]) => v !== undefined));
    if (id) {
      const person = await base.entities.Person.get(id).catch(() => null);
      if (!person || !canEdit(context.user, person)) throw forbidden();
      return base.entities.Person.update(id, payload);
    }
    return base.entities.Person.create(payload);
  });

export const linkPersonToUser = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ personId: z.string().max(64).nullable().optional() }))
  .handler(async ({ data, context }) => {
    const sr = context.getBase44().asServiceRole;
    const email = (context.user.email || "").toLowerCase();
    const persons = (await sr.entities.Person.list({ limit: 2000 })).items;
    // Clear this account from whoever held it, and clear this person from any other account.
    for (const p of persons) {
      if (p.linked_user_email === email && p.id !== data.personId) {
        await sr.entities.Person.update(p.id, { linked_user_email: "" });
      }
    }
    if (data.personId) {
      const person = await sr.entities.Person.get(data.personId).catch(() => null);
      if (!person) throw forbidden();
      await sr.entities.Person.update(person.id, { linked_user_email: email });
      await sr.entities.User.update(context.user.id, { person_id: person.id });
      return { person_id: person.id };
    }
    await sr.entities.User.update(context.user.id, { person_id: "" });
    return { person_id: null };
  });

// ---------- GEDCOM import (admin) ----------



export const importGedcom = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ text: z.string().min(10).max(4_000_000) }))
  .handler(async ({ data, context }) => {
    if (!isAdmin(context.user)) throw forbidden();
    const sr = context.getBase44().asServiceRole;
    const { persons, families } = parseGedcom(data.text);
    if (persons.size > 3000) throw Object.assign(new Error("הקובץ גדול מדי"), { status: 400 });

    const existing = (await sr.entities.Person.list({ limit: 3000 })).items;
    const byGedcom = new Map(existing.filter((p) => p.gedcom_id).map((p) => [p.gedcom_id, p.id]));
    const byName = new Map(existing.map((p) => [`${p.first_name}|${p.last_name || ""}`.toLowerCase(), p.id]));

    const toCreate = [];
    for (const [gid, p] of persons) {
      if (byGedcom.has(gid)) continue;
      const parts = (p.name || "לא ידוע").split(/\s+/);
      const first_name = parts[0] || "לא ידוע";
      const last_name = parts.slice(1).join(" ");
      if (byName.has(`${first_name}|${last_name}`.toLowerCase())) {
        byGedcom.set(gid, byName.get(`${first_name}|${last_name}`.toLowerCase()));
        continue;
      }
      toCreate.push({ gid, rec: { first_name, last_name, gedcom_id: gid, birth_date: p.birth, death_date: p.death, birth_place: p.place } });
    }

    for (let i = 0; i < toCreate.length; i += 200) {
      const chunk = toCreate.slice(i, i + 200);
      await sr.entities.Person.bulkCreate(chunk.map((c) => Object.fromEntries(Object.entries(c.rec).filter(([, v]) => v !== undefined))));
    }
    // Read the ids back by gedcom id, whatever shape bulkCreate returned.
    if (toCreate.length) {
      const fresh = (await sr.entities.Person.list({ limit: 3000 })).items;
      for (const p of fresh) if (p.gedcom_id) byGedcom.set(p.gedcom_id, p.id);
    }
    const created = toCreate.length;

    const rels = [];
    const seen = new Set();
    const push = (a, b, type) => {
      if (!a || !b || a === b) return;
      const key = `${a}|${b}|${type}`;
      if (seen.has(key)) return;
      seen.add(key);
      rels.push({ person_a: a, person_b: b, type });
    };
    for (const fam of families.values()) {
      const h = byGedcom.get(fam.husb);
      const w = byGedcom.get(fam.wife);
      if (h && w) push(h, w, "spouse");
      for (const child of fam.chil) {
        const c = byGedcom.get(child);
        if (c) push(h, c, "parent");
        if (c) push(w, c, "parent");
      }
    }

    let relCreated = 0;
    if (rels.length) {
      const current = (await sr.entities.Relationship.list({ limit: 4000 })).items;
      const have = new Set(current.map((r) => `${r.person_a}|${r.person_b}|${r.type}`));
      const fresh = rels.filter((r) => !have.has(`${r.person_a}|${r.person_b}|${r.type}`));
      for (let i = 0; i < fresh.length; i += 200) {
        await sr.entities.Relationship.bulkCreate(fresh.slice(i, i + 200));
        relCreated += Math.min(200, fresh.length - i);
      }
    }
    return { persons: created, relationships: relCreated, total: persons.size };
  });