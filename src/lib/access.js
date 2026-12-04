// The one place that decides who may do what on an album.
// Pure functions only: no SDK, no network, no Date.now — so every combination is testable.

export const ROLES = ["owner", "admin", "contributor", "viewer"];

const RANK = { owner: 4, admin: 3, contributor: 2, viewer: 1 };

export const rankOf = (role) => RANK[role] || 0;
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

/** A short Hebrew label, used by the screens and by the notifications. */
export const ROLE_LABEL = {
  owner: "מייסד",
  admin: "מנהל",
  contributor: "משתתף",
  viewer: "צופה",
};