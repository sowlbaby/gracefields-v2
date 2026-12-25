import { FEATURE_MAP } from './features';
import { SETTING_MAP } from './registry';
import { accessOf, roleActions, WithAccess } from './access';
import {
  Action,
  BranchId,
  DemoUser,
  Module,
  ResolvedSetting,
  RoleAssignment,
  ScopeId,
  SensitiveGrant,
  SensitiveResource,
  SettingDef,
  SettingValue,
  Snapshot,
} from './types';

/**
 * The one resolver every module uses. Pure functions over a state snapshot, so the same
 * logic can run on the server later. Interface checks are display only: the server must
 * enforce the same rules (see `serverEnforced` in the registry).
 */

const DEMO_TODAY = '2026-12-24';

/** Can this setting hold a value at this scope at all? HQ Central is for finance settings only. */
export function scopeAllowed(def: SettingDef, scope: ScopeId): boolean {
  if (scope === 'church') return def.scopes.includes('church');
  if (scope === 'hq') return def.scopes.includes('hq');
  return def.scopes.includes('branch');
}

/** HQ's "Allow branches to change" toggle, with the always locked settings forced shut. */
export function isOpenToBranches(state: Snapshot, def: SettingDef): boolean {
  if (def.alwaysLocked) return false;
  return state.open[def.key] ?? def.openToBranches;
}

/**
 * getSetting(key, branchId): the effective value and where it came from.
 * Church default > branch override > effective value.
 */
export function getSetting(state: Snapshot, key: string, scope: ScopeId = 'church'): ResolvedSetting {
  const def = SETTING_MAP[key];
  if (!def) throw new Error(`Unknown setting: ${key}`);
  const churchValue: SettingValue = key in state.church ? state.church[key] : def.default;
  if (scope === 'church') return { value: churchValue, source: 'church', churchValue };
  // HQ Central holds its own finance values; otherwise it follows the church default.
  if (scope === 'hq') {
    const own = state.branch.hq?.[key];
    if (scopeAllowed(def, 'hq') && own !== undefined) return { value: own, source: 'customised', churchValue };
    return { value: churchValue, source: 'inherited', churchValue };
  }
  if (!scopeAllowed(def, scope) || !isOpenToBranches(state, def)) {
    return { value: churchValue, source: 'locked', churchValue };
  }
  const own = state.branch[scope]?.[key];
  if (own !== undefined) return { value: own, source: 'customised', churchValue };
  return { value: churchValue, source: 'inherited', churchValue };
}

/** isFeatureOn(feature, branchId). A sub feature also needs its parent; unbuilt features are always off. */
export function isFeatureOn(state: Snapshot, featureId: string, scope: ScopeId = 'church'): boolean {
  const feat = FEATURE_MAP[featureId];
  if (!feat) return false;
  if (feat.alwaysOn) return true;
  if (feat.release !== 'now') return false;
  if (feat.parent && !isFeatureOn(state, feat.parent, scope)) return false;
  // HQ Central is not a branch; it runs on the church defaults.
  const effective = scope === 'hq' ? 'church' : scope;
  return getSetting(state, `feature.${featureId}`, effective).value === true;
}

/** Features a feature cannot run without, that are off at this scope. */
export function missingRequirements(state: Snapshot, featureId: string, scope: ScopeId): string[] {
  const feat = FEATURE_MAP[featureId];
  if (!feat) return [];
  const needs = [...(feat.requires ?? []), ...(feat.parent ? [feat.parent] : [])];
  return needs.filter((id) => !isFeatureOn(state, id, scope));
}

/** Features that would break if this one were turned off at this scope. */
export function dependents(state: Snapshot, featureId: string, scope: ScopeId): string[] {
  return Object.values(FEATURE_MAP)
    .filter((x) => (x.requires ?? []).includes(featureId) && isFeatureOn(state, x.id, scope))
    .map((x) => x.id);
}

/** Sidebar items a scope does not show because the feature behind them is off. */
export function hiddenNavIds(state: Snapshot, scope: ScopeId): Set<string> {
  const hidden = new Set<string>();
  Object.values(FEATURE_MAP).forEach((f) => {
    if (f.navIds && !isFeatureOn(state, f.id, scope)) f.navIds.forEach((id) => hidden.add(id));
  });
  return hidden;
}

/* ---------------- permissions ---------------- */

/** Resource is "module" or "module.something"; sensitive ones need a named grant. */
export type Resource = Module | `${Module}.${string}` | SensitiveResource;

const SENSITIVE: SensitiveResource[] = ['prayer.private', 'care.cases', 'finance.individual', 'people.addresses', 'children.records', 'people.medical'];

/** Which feature must be on for a resource to exist in a branch. */
const RESOURCE_FEATURE: Partial<Record<string, string>> = {
  visitors: 'visitors',
  assimilation: 'assimilation',
  attendance: 'attendance',
  groups: 'groups',
  'groups.homecells': 'groups.homecells',
  services: 'services',
  events: 'events',
  prayer: 'prayer',
  'prayer.private': 'prayer.private',
  care: 'care',
  'care.cases': 'care',
  finance: 'finance',
  'finance.individual': 'finance',
  communication: 'communication',
  portal: 'portal',
  'children.records': 'children',
};

export interface RecordContext {
  /** Who created or submitted the record; blocks approving your own work. */
  createdBy?: string;
  submittedBy?: string;
  /** Second person on a two person task (for example the other counter). */
  counterparts?: string[];
  locked?: boolean;
  groupId?: string;
  assignedTo?: string;
  personId?: string;
}

export type Denial = 'unknown-user' | 'feature-off' | 'no-permission' | 'out-of-scope' | 'needs-grant' | 'own-work' | 'locked' | 'suspended';

export interface AccessDecision {
  allowed: boolean;
  reason?: Denial;
  /** "Why can this person see this?" */
  via?: { roleId: string; scope: RoleAssignment['scope']; grantId?: string };
}

const isActive = (a: { start: string; end?: string }, today = DEMO_TODAY) => a.start <= today && (!a.end || a.end >= today);

/** Does an assignment's scope reach this branch (or the church wide view, or HQ Central)? */
export function assignmentCovers(a: RoleAssignment, scope: ScopeId, rec?: RecordContext, user?: DemoUser): boolean {
  if (a.scope === 'all') return true;
  if (scope === 'church') return false; // the consolidated view needs church wide scope
  if (a.scope === 'selected') return (a.branches ?? []).includes(scope as BranchId | 'hq');
  if (a.branchId !== scope) return false;
  if (a.scope === 'own-branch') return true;
  // Narrow scopes also need the record to belong to the person (without a record, they may open the list).
  if (!rec) return true;
  if (a.scope === 'own-groups') return !!rec.groupId && (a.groupIds ?? []).includes(rec.groupId);
  if (a.scope === 'assigned') return !!user && rec.assignedTo === user.id;
  if (a.scope === 'own-record') return !!user && !!user.personId && rec.personId === user.personId;
  return false;
}

function grantFor(grants: SensitiveGrant[], user: DemoUser, res: SensitiveResource, scope: ScopeId): SensitiveGrant | undefined {
  return grants.find((g) => g.userId === user.id && g.resource === res && isActive(g) && (g.scope === 'all' || g.scope === scope));
}

/**
 * can(user, action, resource, branchId). Order: feature on > permission > scope >
 * sensitive grant > record state. Deny by default.
 */
export function can(
  state: WithAccess,
  user: DemoUser | undefined,
  action: Action,
  resource: Resource,
  scope: ScopeId,
  opts: { grants?: SensitiveGrant[]; record?: RecordContext } = {},
): AccessDecision {
  if (!user) return { allowed: false, reason: 'unknown-user' };
  if (user.status === 'Suspended') return { allowed: false, reason: 'suspended' };
  const module = resource.split('.')[0] as Module;

  // 1. Feature on
  const feature = RESOURCE_FEATURE[resource] ?? RESOURCE_FEATURE[module];
  if (feature && scope !== 'church' && !isFeatureOn(state, feature, scope)) return { allowed: false, reason: 'feature-off' };

  // 2. Permission: normal permissions add together across roles. A branch may have narrowed a role.
  const permitted = user.assignments.filter((a) => isActive(a) && roleActions(state, a.roleId, module, scope).includes(action));
  if (permitted.length === 0) return { allowed: false, reason: 'no-permission' };

  // 3. Scope
  const covering = permitted.find((a) => assignmentCovers(a, scope, opts.record, user));
  if (!covering) return { allowed: false, reason: 'out-of-scope' };

  // 4. Sensitive grant: never from a role, and grants do not add together across branches.
  let grantId: string | undefined;
  if ((SENSITIVE as string[]).includes(resource)) {
    const g = grantFor(opts.grants ?? accessOf(state).grants, user, resource as SensitiveResource, scope);
    if (!g) return { allowed: false, reason: 'needs-grant' };
    grantId = g.id;
  }

  // 5. Record state
  const rec = opts.record;
  if (rec) {
    if (action === 'approve' && (rec.createdBy === user.id || rec.submittedBy === user.id || (rec.counterparts ?? []).includes(user.id))) {
      return { allowed: false, reason: 'own-work' };
    }
    if (rec.locked && (action === 'edit' || action === 'archive')) return { allowed: false, reason: 'locked' };
  }

  return { allowed: true, via: { roleId: covering.roleId, scope: covering.scope, grantId } };
}

export const DENIAL_TEXT: Record<Denial, string> = {
  'unknown-user': 'Not signed in.',
  'feature-off': 'This feature is switched off for the branch.',
  'no-permission': 'None of their roles includes this action.',
  'out-of-scope': 'Their roles do not reach this branch or record.',
  'needs-grant': 'Sensitive information needs a named grant. Roles never include it.',
  'own-work': 'Nobody can approve their own work.',
  locked: 'The record is locked.',
  suspended: 'The account is suspended.',
};

/** Scopes a user's assignments reach, for the scope switcher. */
export function reachableScopes(user: DemoUser | undefined, all: ScopeId[]): ScopeId[] {
  if (!user) return [];
  const live = user.assignments.filter((a) => isActive(a));
  if (live.some((a) => a.scope === 'all')) return all;
  const set = new Set<ScopeId>();
  live.forEach((a) => {
    if (a.scope === 'selected') (a.branches ?? []).forEach((b) => set.add(b));
    else if (a.branchId) set.add(a.branchId);
  });
  return all.filter((s) => set.has(s));
}
