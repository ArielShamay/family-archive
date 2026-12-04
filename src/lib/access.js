// The one place that decides who may do what on an album.
// Pure functions only: no SDK, no network, no Date.now — so every combination is testable.

export const ROLES = ["owner", "admin", "contributor", "viewer"];

const RANK = { owner: 4, admin: 3, contributor: 2, viewer: 1 };

export const rankOf = (role) => RANK[role] || 0;

/**
 * The person behind a photo. New photos carry uploader_id, written by the server;
 * older ones fall back to created_by_id, which the uploader set themselves.
 */
export const uploaderOf = (item) => item?.uploader_id || item?.created_by_id || null;
export const isRole = (role) => !!RANK[role];

// Every action on an album, and the weakest role that may take it.
export const ACTION_ROLE = {
  view: "viewer",
  download: "viewer",
  upload: "contributor",
  editOwnMedia: "contributor",
  deleteOwnMedia: "contributor",
  editAnyMedia: "admin",
  deleteAnyMedia: "admin",
  editAlbum: "admin",
  manageSharing: "admin", // add, change and remove contributors and viewers
  manageAdmins: "owner",
  deleteAlbum: "owner",
  transferOwnership: "owner",
  leaveAlbum: "viewer", // the owner can never leave
};

export const ACTIONS = Object.keys(ACTION_ROLE);

/** The strongest role in a list, or null when there is none. */
export function highestRole(roles = []) {
  let best = null;
  for (const role of roles) {
    if (!isRole(role)) continue;
    if (best === null || rankOf(role) > rankOf(best)) best = role;
  }
  return best;
}

/**
 * The effective role: the strongest of the direct grant, the groups the person
 * belongs to, and what the parent albums grant. A blocked person has none.
 */
export function effectiveRole({ direct, groups = [], inherited = [] } = {}) {
  return highestRole([direct, ...groups, ...inherited]);
}

/**
 * The role a person holds on one album.
 * grants / ancestorGrants are AlbumGrant rows; groupMembers maps groupId → [userId].
 */
export function roleOnAlbum({
  userId,
  ownerId,
  grants = [],
  ancestorGrants = [],
  groupMembers = {},
  blocked = false,
  left = false,
}) {
  if (!userId || blocked) return null;
  if (ownerId && userId === ownerId) return "owner";
  // Someone who left the album stays out, even when a group would let them back in.
  if (left) return null;
  const rolesOf = (list) =>
    list
      .filter((grant) => {
        if (grant.principal_type === "group") {
          return (groupMembers[grant.principal_id] || []).includes(userId);
        }
        return grant.principal_id === userId;
      })
      .map((grant) => grant.role);
  return effectiveRole({ groups: rolesOf(grants), inherited: rolesOf(ancestorGrants) });
}

/**
 * May this role take this action? `ctx.isUploader` matters only for the
 * own-media actions; `ctx.blocked` closes everything.
 */
export function can(role, action, ctx = {}) {
  if (!role || !isRole(role) || ctx.blocked) return false;
  if (action === "leaveAlbum") return role !== "owner";
  if (action === "editOwnMedia" || action === "deleteOwnMedia") {
    return rankOf(role) >= rankOf("contributor") && ctx.isUploader === true;
  }
  const needed = ACTION_ROLE[action];
  if (!needed) return false;
  return rankOf(role) >= rankOf(needed);
}

/** The roles this person may hand out: an owner names admins, an admin names the rest. */
export function canGrant(actorRole, role) {
  if (!isRole(role)) return false;
  if (actorRole === "owner") return role !== "owner";
  if (actorRole === "admin") return role === "contributor" || role === "viewer";
  return false;
}

/**
 * May the actor change or remove this target's share? Both the new role and the
 * target's current role have to be within reach: an admin never demotes another
 * admin, and only the owner ever touches an admin.
 */
export function canManageTarget(actorRole, targetRole, nextRole) {
  if (!isRole(targetRole) || targetRole === "owner") return false;
  if (!canGrant(actorRole, targetRole)) return false;
  if (nextRole !== undefined && !canGrant(actorRole, nextRole)) return false;
  return true;
}

/** A short Hebrew label, used by the screens and by the notifications. */
export const ROLE_LABEL = {
  owner: "מייסד",
  admin: "מנהל",
  contributor: "משתתף",
  viewer: "צופה",
};

// ---------- Groups ----------
// A group is shared, not private: every member sees its name and its whole member list.
// Its roles decide who may change it, never who may see it.

export const GROUP_ROLES = ["owner", "admin", "member"];

const GROUP_RANK = { owner: 3, admin: 2, member: 1 };

export const groupRankOf = (role) => GROUP_RANK[role] || 0;
export const isGroupRole = (role) => !!GROUP_RANK[role];

// The weakest group role that may take each action.
export const GROUP_ACTION_ROLE = {
  view: "member",
  addMember: "admin",
  removeMember: "admin", // an admin removes plain members; an owner removes admins too
  editGroup: "admin", // name, emoji, icon
  setMemberRole: "owner",
  deleteGroup: "owner",
  shareWithGroup: "admin", // hand the group an album
  leaveGroup: "member", // the founder can never leave
};

export const GROUP_ACTIONS = Object.keys(GROUP_ACTION_ROLE);

/**
 * The role a person holds in one group: the founder is always the owner,
 * everyone else holds what their membership row says.
 */
export function groupRoleOf({ group, memberships = [], userId } = {}) {
  if (!userId || !group) return null;
  if ((group.owner_id || group.created_by_id) === userId) return "owner";
  const row = memberships.find((m) => m.user_id === userId);
  return row ? row.role || "member" : null;
}

/**
 * May this group role take this action? `ctx.targetRole` is the role of the person
 * being removed or re-ranked: an admin never touches another admin, and nobody
 * touches the founder.
 */
export function canGroup(role, action, ctx = {}) {
  if (!role || !isGroupRole(role)) return false;
  if (action === "leaveGroup") return role !== "owner";
  if (action === "removeMember" || action === "setMemberRole") {
    if (action === "setMemberRole" && role !== "owner") return false;
    const target = ctx.targetRole;
    if (!isGroupRole(target) || target === "owner") return false;
    return role === "owner" || groupRankOf(role) > groupRankOf(target);
  }
  const needed = GROUP_ACTION_ROLE[action];
  if (!needed) return false;
  return groupRankOf(role) >= groupRankOf(needed);
}

/** Only the founder or an admin of a group may give that group an album. */
export const canGroupGrant = (groupRole) => groupRole === "owner" || groupRole === "admin";

export const GROUP_ROLE_LABEL = {
  owner: "מייסד",
  admin: "מנהל",
  member: "חבר",
};