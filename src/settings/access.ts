import { BRANCH_IDS, scopeName } from './branches';
import { WithOrg } from './org';
import { DEMO_USERS, SENSITIVE_GRANTS } from './people';
import { MODULE_LABELS, MODULES, ROLE_CATALOGUE } from './roles';
import { Action, BranchId, DemoUser, Module, RoleAssignment, RoleDef, ScopeId, ScopeKind, SensitiveGrant, SensitiveResource } from './types';

/**
 * Roles, users, sensitive grants and access reviews as admins edit them (ST6, ST6B).
 * Kept beside the settings values; maps to roles, role_permissions, user_roles and
 * access_grants tables later. States saved before Phase 3 fall back to the seed.
 */

export const DEMO_TODAY = '2026-12-24';

export interface AccessReview {
  decision: 'kept' | 'removed';
  by: string;
  at: string;
}

export interface AccessState {
  /** The whole catalogue, including roles admins created. */
  roles: RoleDef[];
  /** Actions a branch has taken away from a role, keyed `${branchId}|${roleId}`. Branches can only narrow. */
  narrow: Record<string, Partial<Record<Module, Action[]>>>;
  users: DemoUser[];
  grants: SensitiveGrant[];
  /** Keyed `${quarter}|${userId}|${branchId}`. */
  reviews: Record<string, AccessReview>;
}

export type WithAccess = WithOrg & { access?: AccessState };

export const SEED_ACCESS: AccessState = { roles: ROLE_CATALOGUE, narrow: {}, users: DEMO_USERS, grants: SENSITIVE_GRANTS, reviews: {} };

export const accessOf = (s: WithAccess): AccessState => s.access ?? SEED_ACCESS;
export const roleOf = (s: WithAccess, id: string): RoleDef | undefined => accessOf(s).roles.find((r) => r.id === id);
export const userOf = (s: WithAccess, id: string): DemoUser | undefined => accessOf(s).users.find((u) => u.id === id);
export const narrowKey = (b: ScopeId, roleId: string) => `${b}|${roleId}`;

export const isLive = (a: { start: string; end?: string }, today = DEMO_TODAY) => a.start <= today && (!a.end || a.end >= today);

/* ---------------- what a role can do ---------------- */

export const ALL_ACTIONS: Action[] = ['view', 'create', 'edit', 'submit', 'approve', 'archive', 'export'];

export const ACTION_LABELS: Record<Action, string> = { view: 'View', create: 'Create', edit: 'Edit', submit: 'Submit', approve: 'Approve', archive: 'Archive', export: 'Export' };

/** Only the actions that mean something for each module are shown. */
export const MODULE_ACTIONS: Record<Module, Action[]> = {
  people: ALL_ACTIONS,
  visitors: ['view', 'create', 'edit', 'submit', 'archive', 'export'],
  assimilation: ['view', 'create', 'edit', 'submit', 'approve', 'export'],
  attendance: ['view', 'create', 'edit', 'submit', 'approve', 'export'],
  groups: ['view', 'create', 'edit', 'submit', 'archive', 'export'],
  services: ['view', 'create', 'edit', 'approve', 'archive'],
  events: ['view', 'create', 'edit', 'submit', 'approve', 'archive'],
  prayer: ['view', 'create', 'edit', 'archive'],
  care: ['view', 'create', 'edit', 'archive'],
  finance: ALL_ACTIONS,
  communication: ['view', 'create', 'edit', 'submit', 'approve'],
  reports: ['view', 'export'],
  settings: ['view', 'edit', 'approve'],
  portal: ['view', 'create', 'edit'],
};

/** Finer actions inside a module. Each comes with the base action it needs. */
export const FINE_ACTIONS: Partial<Record<Module, { id: string; label: string; needs: Action }[]>> = {
  people: [
    { id: 'people.number', label: 'Issue membership number', needs: 'create' },
    { id: 'people.merge', label: 'Merge duplicate records', needs: 'edit' },
    { id: 'people.transfer', label: 'Transfer to another branch', needs: 'edit' },
  ],
  visitors: [{ id: 'visitors.reassign', label: 'Reassign follow up tasks', needs: 'edit' }],
  assimilation: [{ id: 'assimilation.passout', label: 'Pass people out', needs: 'approve' }],
  attendance: [{ id: 'attendance.late', label: 'Correct attendance after the deadline', needs: 'edit' }],
  finance: [
    { id: 'finance.reverse', label: 'Reverse an entry', needs: 'approve' },
    { id: 'finance.lock', label: 'Lock a month', needs: 'approve' },
    { id: 'finance.statements', label: 'Issue giving statements', needs: 'export' },
  ],
  communication: [{ id: 'communication.bulk', label: 'Send bulk SMS', needs: 'create' }],
  settings: [{ id: 'settings.publish', label: 'Publish changes', needs: 'approve' }],
};

export const fineModule = (fineId: string) => fineId.split('.')[0] as Module;

/** A fine action is on when the role lists it, or (for roles nobody has tuned) when it has the base action. */
export function fineAllowed(role: RoleDef, fineId: string): boolean {
  const m = fineModule(fineId);
  const def = FINE_ACTIONS[m]?.find((f) => f.id === fineId);
  if (!def || !(role.permissions[m] ?? []).includes(def.needs)) return false;
  return role.fine ? role.fine.includes(fineId) : true;
}

/** Actions a role gives at a scope, after the branch's narrowing. */
export function roleActions(s: WithAccess, roleId: string, module: Module, scope: ScopeId): Action[] {
  const base = roleOf(s, roleId)?.permissions[module] ?? [];
  if (scope === 'church' || scope === 'hq') return base;
  const removed = accessOf(s).narrow[narrowKey(scope, roleId)]?.[module] ?? [];
  return base.filter((a) => !removed.includes(a));
}

export const SCOPE_LABELS: Record<ScopeKind, string> = {
  all: 'All branches',
  selected: 'Selected branches',
  'own-branch': 'Own branch',
  'own-groups': 'Own groups',
  assigned: 'Assigned records',
  'own-record': 'Own record',
};

const SCOPE_PHRASE: Record<ScopeKind, string> = {
  all: 'in every branch',
  selected: 'in selected branches',
  'own-branch': 'for own branch',
  'own-groups': 'for own groups',
  assigned: 'for records assigned to them',
  'own-record': 'for their own record',
};

const list = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
const lower = (m: Module) => MODULE_LABELS[m].toLowerCase();

/** The role in plain words, for example "Can record and edit finance for own branch. Cannot approve finance." */
export function plainSummary(role: Pick<RoleDef, 'permissions' | 'defaultScope'>): string {
  const mods = MODULES.filter((m) => (role.permissions[m] ?? []).length);
  if (!mods.length) return 'Cannot do anything yet. Tick at least one action.';
  const has = (m: Module, a: Action) => (role.permissions[m] ?? []).includes(a);
  const approve = mods.filter((m) => has(m, 'approve'));
  const record = mods.filter((m) => !approve.includes(m) && (has(m, 'create') || has(m, 'edit')));
  const see = mods.filter((m) => !approve.includes(m) && !record.includes(m) && has(m, 'view'));
  const parts: string[] = [];
  if (approve.length) parts.push(`approve ${list(approve.map(lower))}`);
  if (record.length) parts.push(`record and edit ${list(record.map(lower))}`);
  if (see.length) parts.push(`see ${list(see.map(lower))}`);
  const sentences = [`Can ${list(parts)} ${SCOPE_PHRASE[role.defaultScope]}.`];
  const submitOnly = record.filter((m) => has(m, 'submit') && MODULE_ACTIONS[m].includes('approve'));
  if (submitOnly.length) sentences.push(`Cannot approve ${list(submitOnly.map(lower))}.`);
  if (mods.some((m) => has(m, 'export'))) sentences.push('Can export, so two factor is required.');
  return sentences.join(' ');
}

/** Branches an assignment reaches (church wide roles reach every branch). */
export function assignmentBranches(a: RoleAssignment): BranchId[] {
  if (a.scope === 'all') return [...BRANCH_IDS];
  if (a.scope === 'selected') return (a.branches ?? []).filter((b): b is BranchId => b !== 'hq');
  return a.branchId && a.branchId !== 'hq' ? [a.branchId] : [];
}

export const assignmentWhere = (a: RoleAssignment) =>
  a.scope === 'all' ? 'All branches' : a.scope === 'selected' ? (a.branches ?? []).map((b) => scopeName(b)).join(', ') : a.branchId ? scopeName(a.branchId) : '—';

export const holdersOf = (s: WithAccess, roleId: string) => accessOf(s).users.filter((u) => u.assignments.some((a) => a.roleId === roleId && isLive(a)));

/** Every action a user has in a branch, across all their live roles (normal permissions add together). */
export function actionsIn(s: WithAccess, user: DemoUser, scope: ScopeId): Partial<Record<Module, Action[]>> {
  const out: Partial<Record<Module, Action[]>> = {};
  user.assignments.filter((a) => isLive(a) && (a.scope === 'all' || (scope !== 'church' && assignmentBranches(a).includes(scope as BranchId)) || a.branchId === scope)).forEach((a) => {
    MODULES.forEach((m) => {
      const acts = roleActions(s, a.roleId, m, scope);
      if (acts.length) out[m] = [...new Set([...(out[m] ?? []), ...acts])];
    });
  });
  return out;
}

/* ---------------- rules ---------------- */

/** Conflicting duties. These are warnings here; approving your own record is blocked where it happens. */
export function dutyConflicts(s: WithAccess, user: DemoUser): string[] {
  const out: string[] = [];
  const scopes = new Set<ScopeId>();
  user.assignments.filter((a) => isLive(a)).forEach((a) => (a.scope === 'all' ? scopes.add('church') : assignmentBranches(a).forEach((b) => scopes.add(b))));
  scopes.forEach((sc) => {
    const acts = sc === 'church' ? actionsIn(s, user, BRANCH_IDS[0]) : actionsIn(s, user, sc);
    const f = acts.finance ?? [];
    const where = sc === 'church' ? 'every branch' : scopeName(sc);
    if (f.includes('create') && f.includes('approve')) out.push(`Can record and approve finance entries in ${where}. Approving an entry they recorded is blocked.`);
    if (f.includes('submit') && f.includes('approve')) out.push(`Can submit and approve finance reports in ${where}. Approving a report they submitted is blocked.`);
    const counter = user.assignments.some((a) => isLive(a) && a.roleId === 'counter' && (a.branchId === sc || sc === 'church'));
    if (counter && f.includes('approve')) out.push(`Counts collections and can approve them in ${where}. They cannot be both counters on one sheet or approve a sheet they counted.`);
  });
  return [...new Set(out)];
}

export function superAdmins(s: WithAccess, exceptUser?: string): DemoUser[] {
  return accessOf(s).users.filter((u) => u.id !== exceptUser && u.status === 'Active' && u.assignments.some((a) => a.roleId === 'super-admin' && isLive(a)));
}

/** Settings edit across every branch: needed to change roles for the whole church. */
export const managesAll = (s: WithAccess, u: DemoUser) => u.assignments.some((a) => isLive(a) && a.scope === 'all' && (roleOf(s, a.roleId)?.permissions.settings ?? []).includes('edit'));

const reaches = (a: RoleAssignment, target: { scope: ScopeKind; branchId?: BranchId | 'hq'; branches?: (BranchId | 'hq')[] }) => {
  if (a.scope === 'all') return true;
  if (target.scope === 'all' || target.scope === 'selected') return false;
  return a.branchId === target.branchId;
};

/**
 * Can this person give a role? Nobody can give access they do not have: they need Settings edit
 * where the role reaches, and they cannot hand out Settings powers or approvals they lack.
 */
export function assignProblems(s: WithAccess, actor: DemoUser | undefined, target: DemoUser | null, roleId: string, a: Pick<RoleAssignment, 'scope' | 'branchId' | 'branches'>): string[] {
  const role = roleOf(s, roleId);
  if (!role) return ['Choose a role.'];
  if (!actor) return [];
  const problems: string[] = [];
  if (target && target.id === actor.id) problems.push('Nobody can change their own roles.');
  const live = actor.assignments.filter((x) => isLive(x));
  const managing = live.filter((x) => reaches(x, a) && (roleOf(s, x.roleId)?.permissions.settings ?? []).includes('edit'));
  if (!managing.length) problems.push(a.scope === 'all' || a.scope === 'selected' ? 'Only someone who manages every branch can give a role across branches.' : `You cannot manage roles in ${a.branchId ? scopeName(a.branchId) : 'that branch'}.`);
  const mine = (m: Module) => [...new Set(live.flatMap((x) => roleOf(s, x.roleId)?.permissions[m] ?? []))];
  const missingSettings = (role.permissions.settings ?? []).filter((x) => !mine('settings').includes(x));
  if (missingSettings.length) problems.push(`You cannot give Settings: ${missingSettings.map((x) => ACTION_LABELS[x].toLowerCase()).join(', ')}, because you do not have it.`);
  const approvals = MODULES.filter((m) => m !== 'settings' && (role.permissions[m] ?? []).includes('approve') && !mine(m).includes('approve'));
  if (approvals.length) problems.push(`You cannot give approval of ${list(approvals.map((m) => MODULE_LABELS[m]))}, because you cannot approve it yourself.`);
  return problems;
}

/** Can this person grant sensitive access? They must hold it themselves where it applies. */
export function grantProblems(s: WithAccess, actor: DemoUser | undefined, g: Pick<SensitiveGrant, 'userId' | 'resource' | 'scope' | 'reason' | 'approvedBy'>): string[] {
  const problems: string[] = [];
  if (!g.userId) problems.push('Choose a person.');
  if (!g.reason.trim()) problems.push('A reason is required.');
  if (!g.approvedBy) problems.push('Choose who approved it.');
  const grantee = userOf(s, g.userId);
  if (grantee && g.approvedBy === grantee.name) problems.push('Nobody can approve their own access.');
  if (actor) {
    if (actor.id === g.userId) problems.push('Nobody can grant access to themselves.');
    const held = accessOf(s).grants.some((x) => x.userId === actor.id && x.resource === g.resource && isLive(x) && (x.scope === 'all' || x.scope === g.scope));
    if (!held) problems.push(`You cannot grant ${SENSITIVE_LABELS[g.resource].toLowerCase()} because you do not have it${g.scope === 'all' ? ' for every branch' : ` for ${scopeName(g.scope)}`}.`);
  }
  return problems;
}

export const SENSITIVE_LABELS: Record<SensitiveResource, string> = {
  'prayer.private': 'Private prayer requests',
  'care.cases': 'Pastoral cases',
  'finance.individual': 'Individual giving',
  'people.addresses': 'Home addresses',
  'children.records': "Children's records",
  'people.medical': 'Medical details',
};

/* ---------------- quarterly access review ---------------- */

export function quarterOf(day = DEMO_TODAY): string {
  const [y, m] = day.split('-').map(Number);
  return `${y}-Q${Math.ceil(m / 3)}`;
}

/** The branch lead (Resident Pastor) reviews their branch; anyone who manages settings there can too. */
export function canReviewAccess(s: WithAccess, u: DemoUser, b: BranchId): boolean {
  return u.assignments.some((a) => isLive(a) && ((a.roleId === 'resident-pastor' && a.branchId === b) || ((roleOf(s, a.roleId)?.permissions.settings ?? []).includes('edit') && (a.scope === 'all' || a.branchId === b))));
}

export const reviewKey = (q: string, userId: string, b: BranchId) => `${q}|${userId}|${b}`;

/** People with access in a branch this quarter. Church wide roles are reviewed by HQ, not the branch. */
export function reviewRows(s: WithAccess, b: BranchId, q = quarterOf()) {
  const reviews = accessOf(s).reviews;
  return accessOf(s).users
    .filter((u) => u.assignments.some((a) => isLive(a) && a.scope !== 'all' && assignmentBranches(a).includes(b)))
    .map((u) => ({ user: u, roles: u.assignments.filter((a) => isLive(a) && a.scope !== 'all' && assignmentBranches(a).includes(b)), review: reviews[reviewKey(q, u.id, b)] }));
}
