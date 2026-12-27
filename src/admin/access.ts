import { isLive } from '../settings/access';
import { BranchId, DemoUser } from '../settings/types';
import { ACCESS_LEVEL_INFO } from './categories';
import { AdminTabId, VaultDocument } from './types';

/**
 * Administration & Document Vault access rules (D2 & Part 10).
 * Always filter BEFORE searching, counting, or rendering so restricted
 * titles and counts never leak to people without access.
 */

const liveRoles = (user: DemoUser | undefined) =>
  user && user.status === 'Active' ? user.assignments.filter((a) => isLive(a)) : [];

export const CHURCH_WIDE_ROLES = [
  'general-overseer',
  'head-admin',
  'super-admin',
  'church-treasurer',
  'data-steward',
];

const STAFF_AND_LEADER_ROLES = [
  ...CHURCH_WIDE_ROLES,
  'hq-finance',
  'gem-accountant',
  'resident-pastor',
  'associate-pastor',
  'branch-admin',
  'branch-treasurer',
  'minister',
  'deacon',
  'hod',
  'homecell-leader',
  'outreach-lead',
  'akwaaba',
  'usher',
  'counter',
];

const ADMIN_EDITOR_ROLES = [
  'general-overseer',
  'head-admin',
  'super-admin',
  'resident-pastor',
  'branch-admin',
  'church-treasurer',
];

export function isChurchWideUser(user: DemoUser | undefined): boolean {
  return liveRoles(user).some(
    (a) => a.scope === 'all' && CHURCH_WIDE_ROLES.includes(a.roleId),
  );
}

export function isStaffOrLeader(user: DemoUser | undefined): boolean {
  return liveRoles(user).some((a) => STAFF_AND_LEADER_ROLES.includes(a.roleId));
}

export function canUploadToVault(user: DemoUser | undefined): boolean {
  return liveRoles(user).some(
    (a) =>
      ADMIN_EDITOR_ROLES.includes(a.roleId) ||
      a.roleId === 'hod' ||
      a.roleId === 'branch-treasurer' ||
      a.roleId === 'hq-finance',
  );
}

export function canManageDoc(user: DemoUser | undefined, doc: VaultDocument): boolean {
  if (!user || user.status !== 'Active') return false;
  if (doc.ownerId === user.id) return true;
  const roles = liveRoles(user);
  if (roles.some((a) => a.scope === 'all' && ['general-overseer', 'head-admin', 'super-admin'].includes(a.roleId))) {
    return true;
  }
  if (doc.scope === 'branch' && doc.branchId) {
    return roles.some(
      (a) =>
        (a.branchId === doc.branchId || (a.branches ?? []).includes(doc.branchId!)) &&
        ['resident-pastor', 'branch-admin'].includes(a.roleId),
    );
  }
  return false;
}

export function userBranchIds(user: DemoUser | undefined): BranchId[] {
  const out = new Set<BranchId>();
  liveRoles(user).forEach((a) => {
    if (a.branchId && a.branchId !== 'hq') out.add(a.branchId);
    (a.branches ?? []).forEach((b) => {
      if (b !== 'hq') out.add(b);
    });
  });
  return [...out];
}

export function userHasHqAccess(user: DemoUser | undefined): boolean {
  return liveRoles(user).some(
    (a) =>
      a.scope === 'all' ||
      a.branchId === 'hq' ||
      (a.branches ?? []).includes('hq') ||
      ['church-treasurer', 'hq-finance', 'head-admin', 'general-overseer', 'super-admin', 'gem-accountant'].includes(a.roleId),
  );
}

export function userGroupIds(user: DemoUser | undefined): string[] {
  const out = new Set<string>();
  liveRoles(user).forEach((a) => (a.groupIds ?? []).forEach((g) => out.add(g)));
  return [...out];
}

function inScope(user: DemoUser, doc: VaultDocument): boolean {
  // Owners and explicitly shared users can always pass scope check for their own item.
  if (doc.ownerId === user.id) return true;
  if (doc.sharedWithUserIds?.includes(user.id)) return true;

  const roles = liveRoles(user);
  const hasAllScope = roles.some((a) => a.scope === 'all');

  if (doc.scope === 'church') return true;
  if (doc.scope === 'hq') return hasAllScope || userHasHqAccess(user);
  if (doc.scope === 'branch') {
    if (!doc.branchId) return false;
    if (hasAllScope && isChurchWideUser(user)) return true;
    return userBranchIds(user).includes(doc.branchId);
  }
  if (doc.scope === 'group') {
    if (hasAllScope && isChurchWideUser(user)) return true;
    if (doc.branchId && userBranchIds(user).includes(doc.branchId)) {
      const isBranchLead = roles.some(
        (a) => a.branchId === doc.branchId && ['resident-pastor', 'branch-admin'].includes(a.roleId),
      );
      if (isBranchLead) return true;
    }
    return !!doc.groupId && userGroupIds(user).includes(doc.groupId);
  }
  return false;
}

/**
 * Core deny-by-default check for every document.
 * Branch 3 can never see Branch 5 files; Restricted files require explicit named access.
 */
export function canViewDoc(user: DemoUser | undefined, doc: VaultDocument | undefined): boolean {
  if (!user || !doc || user.status !== 'Active') return false;
  if (doc.ownerId === user.id) return true;

  // Restricted: named people ONLY, regardless of role title or branch scope.
  if (doc.accessLevel === 'Restricted') {
    return (doc.allowedUserIds ?? []).includes(user.id);
  }

  // Must pass scope gate first (hard branch isolation).
  if (!inScope(user, doc)) return false;

  if (doc.accessLevel === 'Everyone') return true;
  if (doc.accessLevel === 'Internal') {
    return isStaffOrLeader(user) || (doc.sharedWithUserIds ?? []).includes(user.id);
  }
  if (doc.accessLevel === 'Confidential') {
    if ((doc.allowedUserIds ?? []).includes(user.id) || (doc.sharedWithUserIds ?? []).includes(user.id)) {
      return true;
    }
    const roleIds = new Set(liveRoles(user).map((a) => a.roleId));
    // General Overseer & Head of Admin have church-wide visibility on non-Restricted docs.
    if (roleIds.has('general-overseer') || roleIds.has('head-admin')) return true;
    return (doc.allowedRoles ?? []).some((r) => roleIds.has(r));
  }
  return false;
}

/** Filter FIRST before search, counts, KPIs, or rendering. */
export function visibleDocs(user: DemoUser | undefined, docs: VaultDocument[]): VaultDocument[] {
  return docs.filter((d) => canViewDoc(user, d));
}

/**
 * Roles allowed to open the Administration, Document Vault, and Assets module.
 * Restricts access strictly to church leadership and office administration roles.
 */
export const ADMIN_MODULE_ROLES = [
  'general-overseer',
  'head-admin',
  'super-admin',
  'resident-pastor',
  'branch-admin',
] as const;

export const ADMIN_PORTAL_ROLE_IDS = [
  'leadership',
  'head-admin',
  'admin',
  'pastor',
] as const;

export function canRoleSeeAdmin(roleId: string | undefined): boolean {
  return !!roleId && (ADMIN_PORTAL_ROLE_IDS as readonly string[]).includes(roleId);
}

export function canSeeAdminModule(user: DemoUser | undefined): boolean {
  if (!user || user.status !== 'Active') return false;
  return liveRoles(user).some((a) => (ADMIN_MODULE_ROLES as readonly string[]).includes(a.roleId));
}

export function visibleTabs(user: DemoUser | undefined): AdminTabId[] {
  if (!canSeeAdminModule(user)) return [];
  return ['overview', 'documents', 'assets', 'bookings', 'meetings', 'requests', 'records', 'compliance'];
}

export function needsWatermark(doc: VaultDocument): boolean {
  return ACCESS_LEVEL_INFO[doc.accessLevel].watermark;
}

export function watermarkText(doc: VaultDocument, user: DemoUser, nowIso: string): string {
  return `${doc.accessLevel.toUpperCase()} · ${user.name} · ${nowIso.slice(0, 10)}`;
}

/** Branches a user is allowed to filter or upload into. */
export function reachableVaultBranches(user: DemoUser | undefined): ('hq' | BranchId)[] {
  if (!user) return [];
  if (isChurchWideUser(user)) {
    return ['hq', 'ahodwo', 'branch-1', 'branch-2', 'branch-3', 'branch-4', 'branch-5', 'branch-6', 'branch-7', 'branch-8'];
  }
  const out: ('hq' | BranchId)[] = [];
  if (userHasHqAccess(user)) out.push('hq');
  userBranchIds(user).forEach((b) => out.push(b));
  return out;
}
