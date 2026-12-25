import { accessOf } from '../settings/access';
import { BRANCH_IDS } from '../settings/branches';
import { can, isFeatureOn, reachableScopes } from '../settings/resolver';
import { BranchId, DemoUser, Module, ScopeId } from '../settings/types';
import { WithAccess } from '../settings/access';
import { MetricDef, TabId } from './registry';

/**
 * Who sees what in analytics (spec Part 6). Everything goes through `can()` from Settings, so
 * roles, scopes, features and grants mean the same here as in the rest of the app.
 *
 * SERVER: every function in this file must also run on the server when the API is built. The
 * browser copy only hides things; the server copy is what keeps data from leaving.
 */

export interface Viewer {
  userId: string;
  name: string;
  /** Branches whose figures the viewer may see. */
  branches: BranchId[];
  churchWide: boolean;
  tabs: Record<TabId, boolean>;
  /** Totals only, or giver-level counts as well (Treasury, or a grant). */
  individualGiving: boolean;
  /** Group ids for HOD and Homecell leaders (own group only). */
  ownGroups: string[] | null;
  /** Branches where the viewer may open the people or visitor records behind a figure. */
  names: { people: BranchId[]; visitors: BranchId[] };
}

const TAB_MODULE: Record<TabId, Module> = {
  summary: 'reports',
  people: 'people',
  attendance: 'attendance',
  visitors: 'visitors',
  groups: 'groups',
  services: 'services',
  finance: 'finance',
  care: 'care',
  branches: 'reports',
  reports: 'reports',
};

const ALL_SCOPES: ScopeId[] = ['church', ...BRANCH_IDS];

export function buildViewer(state: WithAccess, user: DemoUser | undefined): Viewer {
  const empty: Viewer = { userId: user?.id ?? '', name: user?.name ?? '', branches: [], churchWide: false, tabs: Object.fromEntries(Object.keys(TAB_MODULE).map((t) => [t, false])) as Record<TabId, boolean>, individualGiving: false, ownGroups: null, names: { people: [], visitors: [] } };
  if (!user) return empty;
  const reach = reachableScopes(user, ALL_SCOPES);
  const sees = (module: Module, scope: ScopeId) => can(state, user, 'view', module, scope).allowed;
  const reportScopes = reach.filter((s) => sees('reports', s));
  const churchWide = reportScopes.includes('church');
  const branches = (churchWide ? BRANCH_IDS : BRANCH_IDS.filter((b) => reportScopes.includes(b))) as BranchId[];

  // HOD and Homecell leaders have no reports permission: they get their own group only.
  const groupLeader = branches.length === 0 && user.assignments.some((a) => a.scope === 'own-groups' && (a.groupIds?.length ?? 0) > 0) && reach.some((s) => sees('groups', s));
  if (groupLeader) {
    const ownGroups = user.assignments.flatMap((a) => a.groupIds ?? []);
    return { ...empty, tabs: { ...empty.tabs, groups: true }, ownGroups };
  }
  if (!branches.length) return empty;

  const scopesToCheck: ScopeId[] = churchWide ? ['church'] : branches;
  const tabs = Object.fromEntries(
    (Object.keys(TAB_MODULE) as TabId[]).map((t) => {
      if (t === 'branches') return [t, churchWide];
      // Care analytics follows the care or prayer permission.
      if (t === 'care') return [t, scopesToCheck.some((s) => sees('care', s) || sees('prayer', s))];
      return [t, scopesToCheck.some((s) => sees(TAB_MODULE[t], s))];
    }),
  ) as Record<TabId, boolean>;
  const individualGiving = scopesToCheck.some((s) => can(state, user, 'view', 'finance.individual', s, { grants: accessOf(state).grants }).allowed);
  // SERVER: drill downs must re-check record access on the server before returning names.
  const namesFor = (module: Module) => branches.filter((b) => sees(module, b) || (churchWide && sees(module, 'church')));
  return { userId: user.id, name: user.name, branches, churchWide, tabs, individualGiving, ownGroups: null, names: { people: namesFor('people'), visitors: namesFor('visitors') } };
}

export type AccessResult = { ok: true } | { ok: false; reason: 'no-access' | 'not-used' };

/** May this viewer see this metric for these branches? */
export function metricAccess(state: WithAccess, viewer: Viewer, def: MetricDef, branches: BranchId[]): AccessResult {
  if (!viewer.tabs[def.tab]) return { ok: false, reason: 'no-access' };
  if (def.resource === 'finance.individual' && !viewer.individualGiving) return { ok: false, reason: 'no-access' };
  if (def.feature && branches.length > 0 && branches.every((b) => !isFeatureOn(state, def.feature!, b))) return { ok: false, reason: 'not-used' };
  return { ok: true };
}

/** Branches a filter covers for this viewer: "All" means all the viewer may see. */
export function branchesFor(viewer: Viewer, branch: 'all' | BranchId): BranchId[] {
  if (branch === 'all') return viewer.branches;
  return viewer.branches.includes(branch) ? [branch] : [];
}

/** Branches inside a selection where the metric's feature is switched on. */
export const branchesUsing = (state: WithAccess, def: MetricDef, branches: BranchId[]) => (def.feature ? branches.filter((b) => isFeatureOn(state, def.feature!, b)) : branches);
