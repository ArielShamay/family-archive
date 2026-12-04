import test from "node:test";
import assert from "node:assert/strict";
import { report, syncAlbumTree, syncGroup } from "../src/lib/access-fanout.server.js";

// A tiny in-memory stand-in for the SDK, enough for the fan-out's own queries.
function table() {
  const rows = new Map();
  let seq = 0;
  return { rows, nextId: () => `id-${(seq += 1)}` };
}

const matches = (row, query) => {
  if (!query || Object.keys(query).length === 0) return true;
  if (query.$in) return query.$in.includes(row.id);
  return Object.entries(query).every(([key, value]) => {
    if (value && typeof value === "object" && "$in" in value) return value.$in.includes(row[key]);
    if (value && typeof value === "object" && "$regex" in value) return new RegExp(value.$regex, "i").test(String(row[key] || ""));
    return row[key] === value;
  });
};

function entityApi(t) {
  const all = () => [...t.rows.values()];
  const select = (query, sort, limit, skip) => {
    let found = all().filter((row) => matches(row, query));
    if (sort === "-created_date") found = found.slice().reverse();
    const from = Number(skip) || 0;
    const size = Number(limit) || 500;
    return found.slice(from, from + size);
  };
  return {
    // Two shapes, exactly like the SDK: page options, or the positional array form.
    filter: async (query, options, sort, limit, skip) => {
      if (typeof options === "string") return select(query, options, limit, skip);
      return { items: select(query, null, options?.limit), has_more: false, next_cursor: null };
    },
    list: async () => all(),
    get: async (id) => t.rows.get(id) || null,
    create: async (data) => {
      const id = data.id || t.nextId();
      const row = { ...data, id };
      t.rows.set(id, row);
      return row;
    },
    bulkCreate: async (list) => {
      for (const data of list) {
        const id = data.id || t.nextId();
        t.rows.set(id, { ...data, id });
      }
      return list;
    },
    update: async (id, patch) => {
      const row = { ...t.rows.get(id), ...patch };
      t.rows.set(id, row);
      return row;
    },
    bulkUpdate: async (list) => {
      for (const item of list) t.rows.set(item.id, { ...t.rows.get(item.id), ...item });
      return list;
    },
    delete: async (id) => t.rows.delete(id),
    deleteMany: async (query) => {
      for (const row of all()) if (matches(row, query)) t.rows.delete(row.id);
    },
  };
}

function fakeSdk() {
  const names = ["Album", "AlbumAccess", "AlbumGrant", "Group", "GroupMember", "UserBlock", "User", "AccessJob", "UserProfile"];
  const tables = Object.fromEntries(names.map((n) => [n, table()]));
  const entities = Object.fromEntries(names.map((n) => [n, entityApi(tables[n])]));
  return { entities, tables };
}

async function seed(sdk) {
  const { entities, tables } = sdk;
  await entities.User.create({ id: "u-owner", email: "owner@x", role: "admin" });
  await entities.User.create({ id: "u-viewer", email: "viewer@x", role: "user" });
  await entities.User.create({ id: "u-group", email: "group@x", role: "user" });

  await entities.Album.create({ id: "alb-parent", name: "parent", owner_id: "u-owner", created_by_id: "u-owner" });
  await entities.Album.create({
    id: "alb-child",
    name: "child",
    parent_album_id: "alb-parent",
    owner_id: "u-owner",
    created_by_id: "u-owner",
  });
  await entities.Group.create({ id: "grp-1", name: "family", owner_id: "u-owner", created_by_id: "u-owner" });
  await entities.GroupMember.create({ group_id: "grp-1", user_id: "u-group" });
  await entities.GroupMember.create({ group_id: "grp-1", user_id: "u-owner" });
  await entities.AlbumGrant.create({
    album_id: "alb-child",
    principal_type: "group",
    principal_id: "grp-1",
    role: "contributor",
  });
  await entities.AlbumGrant.create({ album_id: "alb-parent", principal_type: "user", principal_id: "u-viewer", role: "viewer" });
  return tables;
}

test("the fan-out writes one row per person per album, owner included", async () => {
  const sdk = fakeSdk();
  await seed(sdk);
  await syncAlbumTree(sdk, "alb-parent");

  const rows = [...sdk.tables.AlbumAccess.rows.values()];
  const key = (r) => `${r.album_id}:${r.user_id}=${r.role}`;
  assert.deepEqual(rows.map(key).sort(), [
    "alb-child:u-group=contributor",
    "alb-child:u-owner=owner",
    "alb-child:u-viewer=viewer",
    "alb-parent:u-owner=owner",
    "alb-parent:u-viewer=viewer",
  ]);
  // The child's viewer comes from the parent, which is the inheritance working as intended.
  assert.equal(rows.find((r) => r.album_id === "alb-child" && r.user_id === "u-viewer").role, "viewer");
});

test("viewer_ids and the person's album list follow the computed rows", async () => {
  const sdk = fakeSdk();
  await seed(sdk);
  await syncAlbumTree(sdk, "alb-parent");

  const parent = sdk.tables.Album.rows.get("alb-parent");
  const child = sdk.tables.Album.rows.get("alb-child");
  assert.deepEqual([...parent.viewer_ids].sort(), ["u-owner", "u-viewer"]);
  assert.deepEqual([...child.viewer_ids].sort(), ["u-group", "u-owner", "u-viewer"]);

  const viewer = sdk.tables.User.rows.get("u-viewer");
  assert.deepEqual(viewer.album_ids, ["alb-child", "alb-parent"]);
});

test("a second run changes nothing", async () => {
  const sdk = fakeSdk();
  await seed(sdk);
  await syncAlbumTree(sdk, "alb-parent");
  const before = JSON.stringify([...sdk.tables.AlbumAccess.rows.values()].sort());
  const again = await syncAlbumTree(sdk, "alb-parent");
  assert.equal(again.users, 0);
  assert.equal(JSON.stringify([...sdk.tables.AlbumAccess.rows.values()].sort()), before);
});

test("a sub-album inherits its parent's grant", async () => {
  const sdk = fakeSdk();
  await seed(sdk);
  await sdk.entities.AlbumGrant.create({
    album_id: "alb-parent",
    principal_type: "user",
    principal_id: "u-viewer",
    role: "admin",
  });
  await syncAlbumTree(sdk, "alb-parent");
  const childViewer = [...sdk.tables.AlbumAccess.rows.values()].find(
    (r) => r.album_id === "alb-child" && r.user_id === "u-viewer",
  );
  assert.equal(childViewer.role, "admin");
});

test("adding a member to a group hands over every album shared with it", async () => {
  const sdk = fakeSdk();
  await seed(sdk);
  await syncAlbumTree(sdk, "alb-parent");
  await sdk.entities.GroupMember.create({ group_id: "grp-1", user_id: "u-viewer" });
  await syncGroup(sdk, "grp-1");

  const row = [...sdk.tables.AlbumAccess.rows.values()].find(
    (r) => r.album_id === "alb-child" && r.user_id === "u-viewer",
  );
  assert.equal(row.role, "contributor");
  assert.deepEqual(sdk.tables.User.rows.get("u-viewer").album_ids.sort(), ["alb-child", "alb-parent"]);
});

test("removing a member takes the albums away again, and the row disappears", async () => {
  const sdk = fakeSdk();
  await seed(sdk);
  await syncAlbumTree(sdk, "alb-parent");
  await sdk.entities.GroupMember.create({ group_id: "grp-1", user_id: "u-viewer" });
  await syncGroup(sdk, "grp-1");
  await sdk.entities.GroupMember.deleteMany({ group_id: "grp-1", user_id: "u-viewer" });
  await syncGroup(sdk, "grp-1");

  // Out of the group, the person falls back to what the parent still grants.
  const after = [...sdk.tables.AlbumAccess.rows.values()].find(
    (r) => r.album_id === "alb-child" && r.user_id === "u-viewer",
  );
  assert.equal(after.role, "viewer");

  // With the direct grant gone too, the rows and the album list go with it.
  await sdk.entities.AlbumGrant.deleteMany({ album_id: "alb-parent", principal_id: "u-viewer" });
  await syncAlbumTree(sdk, "alb-parent");
  assert.deepEqual(
    [...sdk.tables.AlbumAccess.rows.values()].filter((r) => r.user_id === "u-viewer").map((r) => r.album_id),
    [],
  );
  assert.deepEqual(sdk.tables.User.rows.get("u-viewer").album_ids, []);
});

test("a blocked person loses the album the blocker owns", async () => {
  const sdk = fakeSdk();
  await seed(sdk);
  await syncAlbumTree(sdk, "alb-parent");
  await sdk.entities.UserBlock.create({ blocker_id: "u-owner", blocked_id: "u-viewer" });
  await syncAlbumTree(sdk, "alb-parent");

  assert.equal(
    [...sdk.tables.AlbumAccess.rows.values()].some((r) => r.user_id === "u-viewer"),
    false,
  );
});

test("the consistency report finds nothing after a sync, and finds a missing row", async () => {
  const sdk = fakeSdk();
  await seed(sdk);
  await syncAlbumTree(sdk, "alb-parent");
  assert.deepEqual((await report(sdk)).deviations, []);

  const row = [...sdk.tables.AlbumAccess.rows.values()].find((r) => r.user_id === "u-viewer");
  await sdk.entities.AlbumAccess.delete(row.id);
  const check = await report(sdk);
  assert.equal(check.deviations.some((d) => d.issue === "missing" && d.user === "u-viewer"), true);
});

test("a person who left stays out, even when a group would let them back in", async () => {
  const sdk = fakeSdk();
  await seed(sdk);
  // The group member leaves the child album.
  await sdk.entities.Album.update("alb-child", { left_ids: ["u-group"] });
  await syncAlbumTree(sdk, "alb-parent");

  const rows = [...sdk.tables.AlbumAccess.rows.values()];
  assert.equal(rows.some((r) => r.album_id === "alb-child" && r.user_id === "u-group"), false);
  const child = sdk.tables.Album.rows.get("alb-child");
  assert.equal((child.viewer_ids || []).includes("u-group"), false);
});

test("a downgraded role reaches upload_album_ids", async () => {
  const sdk = fakeSdk();
  await seed(sdk);
  await syncAlbumTree(sdk, "alb-parent");
  // A contributor may upload.
  assert.deepEqual(sdk.tables.User.rows.get("u-group").upload_album_ids, ["alb-child"]);

  // Demote the group to viewer, then fan out again.
  const grant = [...sdk.tables.AlbumGrant.rows.values()].find((g) => g.principal_id === "grp-1");
  await sdk.entities.AlbumGrant.update(grant.id, { role: "viewer" });
  await syncAlbumTree(sdk, "alb-parent");

  // The person may still look, but the album is gone from their upload list.
  assert.deepEqual(sdk.tables.User.rows.get("u-group").upload_album_ids, []);
  assert.deepEqual(sdk.tables.User.rows.get("u-group").album_ids, ["alb-child"]);
});