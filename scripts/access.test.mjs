import test from "node:test";
import assert from "node:assert/strict";
import {
  can,
  canGrant,
  canGroup,
  canGroupGrant,
  canManageTarget,
  effectiveRole,
  groupRoleOf,
  highestRole,
  isGroupRole,
  GROUP_ROLE_LABEL,
  roleOnAlbum,
} from "../src/lib/access.js";

const G = (principal_type, principal_id, role) => ({ principal_type, principal_id, role });

test("viewer may look, and nothing else", () => {
  assert.equal(can("viewer", "view"), true);
  assert.equal(can("viewer", "download"), true);
  assert.equal(can("viewer", "upload"), false);
  assert.equal(can("viewer", "editAlbum"), false);
  assert.equal(can("viewer", "deleteAlbum"), false);
});

test("contributor uploads and edits only what they uploaded", () => {
  assert.equal(can("contributor", "upload"), true);
  assert.equal(can("contributor", "deleteOwnMedia", { isUploader: true }), true);
  assert.equal(can("contributor", "deleteOwnMedia", { isUploader: false }), false);
  assert.equal(can("contributor", "deleteAnyMedia"), false);
  assert.equal(can("contributor", "editAlbum"), false);
  assert.equal(can("contributor", "manageSharing"), false);
});

test("admin manages people and photos, never admins or the album itself", () => {
  assert.equal(can("admin", "deleteAnyMedia"), true);
  assert.equal(can("admin", "editAlbum"), true);
  assert.equal(can("admin", "manageSharing"), true);
  assert.equal(can("admin", "manageAdmins"), false);
  assert.equal(can("admin", "deleteAlbum"), false);
  assert.equal(can("admin", "transferOwnership"), false);
  assert.equal(canGrant("admin", "admin"), false);
  assert.equal(canGrant("admin", "contributor"), true);
});

test("owner may do everything, except leave", () => {
  for (const action of ["view", "upload", "deleteAnyMedia", "editAlbum", "manageSharing", "manageAdmins", "deleteAlbum", "transferOwnership"]) {
    assert.equal(can("owner", action), true, action);
  }
  assert.equal(can("owner", "leaveAlbum"), false);
  assert.equal(canGrant("owner", "admin"), true);
  assert.equal(canGrant("owner", "owner"), false);
});

test("no role, or a blocked person, may do nothing", () => {
  assert.equal(can(null, "view"), false);
  assert.equal(can("owner", "view", { blocked: true }), false);
  assert.equal(can("admin", "upload", { blocked: true }), false);
});

test("the strongest role wins between a direct grant and a group", () => {
  assert.equal(effectiveRole({ direct: "viewer", groups: ["admin"] }), "admin");
  assert.equal(effectiveRole({ direct: "admin", groups: ["viewer"] }), "admin");
  assert.equal(effectiveRole({}), null);
  assert.equal(highestRole(["viewer", "nonsense"]), "viewer");
});

test("a sub-album never grants less than its parent", () => {
  assert.equal(effectiveRole({ direct: "viewer", inherited: ["contributor"] }), "contributor");
  assert.equal(effectiveRole({ inherited: ["viewer"] }), "viewer");
});

test("left a group but kept a direct grant", () => {
  const grants = [G("user", "u1", "viewer"), G("group", "g1", "admin")];
  assert.equal(roleOnAlbum({ userId: "u1", ownerId: "own", grants, groupMembers: { g1: [] } }), "viewer");
  assert.equal(roleOnAlbum({ userId: "u1", ownerId: "own", grants, groupMembers: { g1: ["u1"] } }), "admin");
});

test("joining a group hands over every album shared with it, leaving takes it away", () => {
  const grants = [G("group", "g1", "contributor")];
  assert.equal(roleOnAlbum({ userId: "u9", ownerId: "own", grants, groupMembers: { g1: ["u9"] } }), "contributor");
  assert.equal(roleOnAlbum({ userId: "u9", ownerId: "own", grants, groupMembers: { g1: [] } }), null);
});

test("the owner is always the owner, and cannot be demoted by a grant", () => {
  const grants = [G("user", "own", "viewer")];
  assert.equal(roleOnAlbum({ userId: "own", ownerId: "own", grants }), "owner");
});

test("transferring ownership moves every right", () => {
  const grants = [G("user", "new", "admin")];
  assert.equal(roleOnAlbum({ userId: "new", ownerId: "own", grants }), "admin");
  assert.equal(roleOnAlbum({ userId: "new", ownerId: "new", grants }), "owner");
  // The former owner keeps whatever a grant gives, and nothing more.
  assert.equal(roleOnAlbum({ userId: "old", ownerId: "new", grants: [] }), null);
});

test("someone who blocked, or was blocked, sees nothing", () => {
  assert.equal(roleOnAlbum({ userId: "u1", ownerId: "own", grants: [G("user", "u1", "admin")], blocked: true }), null);
});

test("a contributor who left cannot delete their own photo any more", () => {
  // Leaving removes the grant, so there is no role, so no action.
  assert.equal(roleOnAlbum({ userId: "u1", ownerId: "own", grants: [] }), null);
  assert.equal(can(roleOnAlbum({ userId: "u1", ownerId: "own", grants: [] }), "deleteOwnMedia", { isUploader: true }), false);
});

test("an unknown action is refused", () => {
  assert.equal(can("owner", "fly"), false);
});

// ---------- Groups ----------

test("the founder owns the group, a membership row carries the rest", () => {
  const group = { owner_id: "me", created_by_id: "me" };
  assert.equal(groupRoleOf({ group, memberships: [], userId: "me" }), "owner");
  assert.equal(groupRoleOf({ group, memberships: [{ user_id: "b", role: "admin" }], userId: "b" }), "admin");
  assert.equal(groupRoleOf({ group, memberships: [{ user_id: "c" }], userId: "c" }), "member");
  assert.equal(groupRoleOf({ group, memberships: [], userId: "x" }), null);
  assert.equal(groupRoleOf({ group, memberships: [], userId: null }), null);
});

test("a plain member sees the group and may leave, and changes nothing", () => {
  assert.equal(canGroup("member", "view"), true);
  assert.equal(canGroup("member", "leaveGroup"), true);
  assert.equal(canGroup("member", "addMember"), false);
  assert.equal(canGroup("member", "editGroup"), false);
  assert.equal(canGroup("member", "removeMember", { targetRole: "member" }), false);
  assert.equal(canGroup("member", "deleteGroup"), false);
  assert.equal(canGroup("member", "shareWithGroup"), false);
});

test("a group admin edits the group and adds members, but never ranks or removes an admin", () => {
  assert.equal(canGroup("admin", "editGroup"), true);
  assert.equal(canGroup("admin", "addMember"), true);
  assert.equal(canGroup("admin", "shareWithGroup"), true);
  assert.equal(canGroup("admin", "leaveGroup"), true);
  assert.equal(canGroup("admin", "removeMember", { targetRole: "member" }), true);
  assert.equal(canGroup("admin", "removeMember", { targetRole: "admin" }), false);
  assert.equal(canGroup("admin", "removeMember", { targetRole: "owner" }), false);
  assert.equal(canGroup("admin", "setMemberRole", { targetRole: "member" }), false);
  assert.equal(canGroup("admin", "deleteGroup"), false);
});

test("the founder ranks people, removes anyone, and never leaves", () => {
  assert.equal(canGroup("owner", "setMemberRole", { targetRole: "member" }), true);
  assert.equal(canGroup("owner", "setMemberRole", { targetRole: "admin" }), true);
  assert.equal(canGroup("owner", "removeMember", { targetRole: "admin" }), true);
  assert.equal(canGroup("owner", "removeMember", { targetRole: "owner" }), false);
  assert.equal(canGroup("owner", "setMemberRole", { targetRole: "owner" }), false);
  assert.equal(canGroup("owner", "deleteGroup"), true);
  assert.equal(canGroup("owner", "leaveGroup"), false);
});

test("no group role, or an unknown action, does nothing", () => {
  assert.equal(canGroup(null, "view"), false);
  assert.equal(canGroup("owner", "fly"), false);
  assert.equal(isGroupRole("member"), true);
  assert.equal(isGroupRole("contributor"), false);
  assert.equal(GROUP_ROLE_LABEL.member, "חבר");
});

test("only the founder or an admin of the group may give it an album", () => {
  assert.equal(canGroupGrant("owner"), true);
  assert.equal(canGroupGrant("admin"), true);
  assert.equal(canGroupGrant("member"), false);
  assert.equal(canGroupGrant(null), false);
});

test("an admin never touches another admin, and only the owner touches one", () => {
  // The new role and the target's current role both have to be within reach.
  assert.equal(canManageTarget("admin", "contributor", "viewer"), true);
  assert.equal(canManageTarget("admin", "contributor", "admin"), false);
  assert.equal(canManageTarget("admin", "admin", "viewer"), false);
  assert.equal(canManageTarget("admin", "viewer", "contributor"), true);
  assert.equal(canManageTarget("owner", "admin", "contributor"), true);
  assert.equal(canManageTarget("owner", "owner", "admin"), false);
  assert.equal(canManageTarget("contributor", "viewer", "viewer"), false);
});