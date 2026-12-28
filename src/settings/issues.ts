import { FEATURE_MAP, FEATURES } from './features';
import { SMS_ACCOUNT } from './people';
import { branchesOf, positionsOf, WithOrg } from './org';
import { getSetting, isFeatureOn, missingRequirements } from './resolver';
import { SWITCHABLE_TOP } from './features';
import { roleOf, WithAccess } from './access';
import { approvalsOf, chainFor, chainProblems, WithApprovals } from './approvals';
import { BranchId, DemoUser, Position } from './types';

/**
 * Setup issues: real problems found in the current configuration, each with a fix.
 * Every rule reads live data, so fixing the cause clears the issue.
 */

export interface SetupIssue {
  id: string;
  severity: 'danger' | 'warning';
  branchId?: BranchId;
  title: string;
  detail: string;
  fix: { label: string; path: string };
}

export type SetupStatus = 'Ready' | 'Needs attention' | 'Not set up';

/** Roles that must sign in with two factor (locked rule), plus anyone who can export. */
const TWO_FACTOR_ROLES = ['super-admin', 'general-overseer', 'head-admin', 'resident-pastor', 'church-treasurer', 'branch-treasurer', 'hq-finance'];

export function needsTwoFactor(u: DemoUser, s: WithAccess = {} as WithAccess): boolean {
  return u.assignments.some((a) => TWO_FACTOR_ROLES.includes(a.roleId) || Object.values(roleOf(s, a.roleId)?.permissions ?? {}).some((acts) => acts?.includes('export')));
}

export function computeSetupIssues(state: WithOrg, users: DemoUser[], positions: Position[] = positionsOf(state), sms = SMS_ACCOUNT): SetupIssue[] {
  const issues: SetupIssue[] = [];
  // Inactive branches keep their data but are not checked.
  const branches = branchesOf(state).filter((b) => b.status === 'Active');
  const active = new Set(branches.map((b) => b.id));

  // Required positions with nobody in them.
  positions
    .filter((p) => p.required && !p.holder && active.has(p.branchId))
    .forEach((p) => {
      const b = branches.find((x) => x.id === p.branchId)!;
      issues.push({ id: `vacant-${p.branchId}-${p.title}`, severity: 'danger', branchId: p.branchId, title: `${b.name} has no ${p.title}`, detail: 'Approvals and reports that point to this position have nobody to go to.', fix: { label: 'Assign', path: `/settings/branches/${p.branchId}?tab=team` } });
    });

  // Finance on, but nowhere for money to go.
  branches.forEach((b) => {
    if (isFeatureOn(state, 'finance', b.id) && b.accounts.length === 0) {
      issues.push({ id: `accounts-${b.id}`, severity: 'warning', branchId: b.id, title: `${b.name} has no bank or MoMo account`, detail: 'Event fees and giving cannot show a payment number for this branch.', fix: { label: 'Add account', path: `/settings/branches/${b.id}?tab=finance` } });
    }
  });

  // Feature turned on while something it needs is off.
  branches.forEach((b) => {
    FEATURES.filter((f) => !f.alwaysOn && isFeatureOn(state, f.id, b.id)).forEach((f) => {
      const missing = missingRequirements(state, f.id, b.id).filter((m) => m !== f.parent);
      if (missing.length) {
        issues.push({ id: `dep-${b.id}-${f.id}`, severity: 'danger', branchId: b.id, title: `${b.name}: ${f.name} is on without ${missing.map((m) => FEATURE_MAP[m].name).join(' and ')}`, detail: 'The feature cannot work until what it needs is on.', fix: { label: 'Review features', path: `/settings/branches/${b.id}?tab=features` } });
      }
    });
  });

  // Two factor (locked rule).
  const missing2fa = users.filter((u) => u.status === 'Active' && needsTwoFactor(u, state) && !u.twoFactor);
  if (missing2fa.length) {
    issues.push({ id: 'two-factor', severity: 'danger', title: `${missing2fa.length} ${missing2fa.length === 1 ? 'user' : 'users'} without two factor`, detail: missing2fa.map((u) => u.name).join(', '), fix: { label: 'Review users', path: '/settings/users?filter=no-2fa' } });
  }

  // SMS credit.
  const low = getSetting(state, 'comm.lowCredit').value as number;
  if (sms.balanceCredits < low) {
    issues.push({ id: 'sms-credit', severity: 'warning', title: 'SMS credit low', detail: `${sms.balanceCredits.toLocaleString()} credits left; the alert is set below ${low.toLocaleString()}.`, fix: { label: 'Alert level', path: '/settings/communication?focus=comm.lowCredit' } });
  }

  return issues;
}

export function branchStatus(branchId: BranchId, issues: SetupIssue[], positions: Position[]): SetupStatus {
  const pastor = positions.find((p) => p.branchId === branchId && p.title === 'Resident Pastor');
  if (!pastor?.holder) return 'Not set up';
  return issues.some((i) => i.branchId === branchId) ? 'Needs attention' : 'Ready';
}

export type BranchState = SetupStatus | 'Inactive' | 'Setting up';

/** One line per branch for the Branches table and the church map. */
export function branchSummaries(state: WithOrg, users: DemoUser[]) {
  const issues = computeSetupIssues(state, users);
  const positions = positionsOf(state);
  return branchesOf(state).map((b) => ({
    b,
    on: SWITCHABLE_TOP.filter((f) => isFeatureOn(state, f.id, b.id)).length,
    customised: Object.keys(state.branch[b.id] ?? {}).length,
    pastor: positions.find((p) => p.branchId === b.id && p.title === 'Resident Pastor')?.holder ?? null,
    status: (b.status !== 'Active' ? b.status : branchStatus(b.id, issues, positions)) as BranchState,
    issues: issues.filter((i) => i.branchId === b.id),
  }));
}

/** What a new branch needs before it can go live (flow F1): a Resident Pastor, an Admin and approval chains that can run. */
export function goLiveChecks(state: WithOrg & WithApprovals, b: BranchId): { label: string; ok: boolean; detail?: string; tab: string }[] {
  const positions = positionsOf(state).filter((p) => p.branchId === b);
  const holder = (title: string) => positions.find((p) => p.title === title)?.holder ?? null;
  const broken = approvalsOf(state)
    .chains.map((c) => ({ c, problems: chainProblems(state, chainFor(state, c.id, b).chain, b) }))
    .filter((x) => x.problems.length);
  return [
    { label: 'Resident Pastor assigned', ok: !!holder('Resident Pastor'), detail: holder('Resident Pastor') ?? undefined, tab: 'team' },
    { label: 'Church Secretary (Admin) assigned', ok: !!holder('Church Secretary'), detail: holder('Church Secretary') ?? undefined, tab: 'team' },
    { label: 'Approval chains can run', ok: !broken.length, detail: broken.length ? `${broken.length} ${broken.length === 1 ? 'chain needs' : 'chains need'} someone: ${broken.slice(0, 3).map((x) => x.c.name).join(', ')}` : undefined, tab: 'approvals' },
  ];
}
