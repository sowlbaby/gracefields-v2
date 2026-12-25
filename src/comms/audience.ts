import { BRANCH_IDS, scopeName } from '../settings/branches';
import { isLive } from '../settings/access';
import { BranchId, DemoUser } from '../settings/types';
import { Directory, groupIdOf } from './directory';
import { Audience, AudienceFilter, Recipient } from './types';

/**
 * Audience limits (comms spec Part 2.2). Checked by the service on every send, from the sender's
 * live roles, never from what the screen asked for. SERVER: the same check runs in the API.
 */

const CHURCH = ['general-overseer', 'head-admin'];
const BRANCH = ['branch-admin', 'resident-pastor', 'associate-pastor'];
const GROUPS = ['hod', 'assistant-hod', 'homecell-leader', 'bible-teacher'];
const ASSIGNED = ['outreach-member', 'sherfields-coordinator', 'protons-coordinator'];
const BRANCH_VISITORS = ['outreach-lead', 'akwaaba'];
export const FINANCE_ROLES = ['church-treasurer', 'hq-finance', 'branch-treasurer', 'finance-officer', 'counter'];

export interface Scope {
  church: boolean;
  branches: BranchId[];
  groups: string[];
  /** Finance team: all of it, or own branch plus HQ treasury. */
  finance: 'all' | BranchId[] | null;
  /** Visitors assigned to this person, or every visitor in these branches. */
  assigned: boolean;
  visitorBranches: BranchId[];
  /** Members reach the groups they belong to, in the app only. */
  member: boolean;
}

export function scopeOf(user: DemoUser, dir: Directory): Scope {
  const s: Scope = { church: false, branches: [], groups: [], finance: null, assigned: false, visitorBranches: [], member: false };
  for (const a of user.assignments.filter((x) => isLive(x))) {
    const br = a.branchId && a.branchId !== 'hq' ? (a.branchId as BranchId) : null;
    if (CHURCH.includes(a.roleId)) s.church = true;
    else if (BRANCH.includes(a.roleId) && br) s.branches.push(br);
    else if (GROUPS.includes(a.roleId)) s.groups.push(...(a.groupIds ?? []).map(groupIdOf));
    else if (a.roleId === 'church-treasurer') s.finance = 'all';
    else if (a.roleId === 'branch-treasurer' && br && s.finance !== 'all') s.finance = [...(s.finance ?? []), br];
    else if (ASSIGNED.includes(a.roleId)) s.assigned = true;
    else if (BRANCH_VISITORS.includes(a.roleId) && br) s.visitorBranches.push(br);
    else if (a.roleId === 'member') {
      s.member = true;
      const me = dir.byKey.get(dir.personOfUser[user.id] ?? '');
      s.groups.push(...(me?.groups ?? []));
    }
  }
  return s;
}

const isFinanceStaff = (r: Recipient, users: Record<string, DemoUser>, branches: 'all' | BranchId[]) => {
  const u = r.userId ? users[r.userId] : undefined;
  if (!u) return false;
  return u.assignments.some((a) => isLive(a) && FINANCE_ROLES.includes(a.roleId) && (branches === 'all' || a.branchId === 'hq' || a.scope === 'all' || branches.includes(a.branchId as BranchId)));
};

/** Everyone this sender may reach. */
export function reachable(user: DemoUser, dir: Directory, users: Record<string, DemoUser>): Set<string> {
  const s = scopeOf(user, dir);
  const out = new Set<string>();
  const add = (r: Recipient) => out.add(r.key);
  for (const r of dir.all) {
    if (r.key === `u:${user.id}`) continue;
    if (s.church || s.branches.includes(r.branchId as BranchId)) add(r);
    else if (r.groups.some((g) => s.groups.includes(g))) add(r);
    else if (s.finance && isFinanceStaff(r, users, s.finance)) add(r);
    else if (r.kind === 'visitor' && (s.visitorBranches.includes(r.branchId as BranchId) || (s.assigned && r.owner === user.name))) add(r);
  }
  return out;
}

/** Plain words for what this person may reach, for the screen. */
export function scopeLabel(user: DemoUser, dir: Directory): string {
  const s = scopeOf(user, dir);
  if (s.church) return 'The whole church';
  const parts: string[] = [];
  if (s.branches.length) parts.push(s.branches.map(scopeName).join(', '));
  const named = s.groups.map((g) => dir.groups.find((x) => x.id === g)?.name).filter(Boolean);
  if (named.length) parts.push(s.member ? `Your groups: ${named.join(', ')}` : named.join(', '));
  if (s.finance) parts.push(s.finance === 'all' ? 'Finance teams' : 'Your finance team and HQ treasury');
  if (s.visitorBranches.length) parts.push(`Visitors in ${s.visitorBranches.map(scopeName).join(', ')}`);
  if (s.assigned) parts.push('People assigned to you');
  return parts.join(' · ') || 'Nobody';
}

/** Audience choices this sender may use. */
export function audienceOptions(user: DemoUser, dir: Directory): { audience: Audience; label: string }[] {
  const s = scopeOf(user, dir);
  const out: { audience: Audience; label: string }[] = [];
  if (s.church) out.push({ audience: { kind: 'church' }, label: 'The whole church' });
  for (const b of s.church ? BRANCH_IDS : s.branches) out.push({ audience: { kind: 'branch', branchId: b }, label: scopeName(b) });
  const groups = s.church ? [] : s.branches.length ? dir.groups.filter((g) => s.branches.includes(g.branchId)).map((g) => g.id) : s.groups;
  for (const g of [...new Set(groups)]) {
    const def = dir.groups.find((x) => x.id === g);
    if (def) out.push({ audience: { kind: 'group', groupId: g }, label: s.branches.length > 1 ? `${def.name} · ${scopeName(def.branchId)}` : def.name });
  }
  if (s.finance) out.push({ audience: { kind: 'finance-team' }, label: s.finance === 'all' ? 'Finance teams' : 'Finance team and HQ treasury' });
  if (s.assigned || s.visitorBranches.length) out.push({ audience: { kind: 'assigned' }, label: s.assigned ? 'People assigned to me' : 'Visitors in my branch' });
  return out;
}

export function audienceLabel(a: Audience, dir: Directory): string {
  switch (a.kind) {
    case 'church':
      return 'The whole church';
    case 'branch':
      return scopeName(a.branchId);
    case 'group': {
      const g = dir.groups.find((x) => x.id === a.groupId);
      return g ? `${g.name} · ${scopeName(g.branchId)}` : 'A group';
    }
    case 'finance-team':
      return 'Finance team';
    case 'assigned':
      return 'Assigned people';
    case 'people':
      return `${a.keys.length} chosen ${a.keys.length === 1 ? 'person' : 'people'}`;
    case 'filter':
      return filterLabel(a.filter, dir);
    case 'saved':
      return a.name;
  }
}

const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);

/** Does this person match a list's conditions today? */
export function matchesFilter(r: Recipient, f: AudienceFilter, today: string): boolean {
  if (f.branch && r.branchId !== f.branch) return false;
  if (f.groupId && !r.groups.includes(f.groupId)) return false;
  if (f.category && r.kind !== f.category) return false;
  if (f.stage && r.stage !== f.stage) return false;
  if (f.status && r.status !== f.status) return false;
  if (f.birthday) {
    if (!r.birthday) return false;
    const days = f.birthday === 'today' ? [today] : [0, 1, 2, 3, 4, 5, 6].map((n) => addDays(today, n));
    if (!days.some((d) => d.slice(5) === r.birthday)) return false;
  }
  return true;
}

export function filterLabel(f: AudienceFilter, dir: Directory): string {
  const parts: string[] = [];
  if (f.category) parts.push(f.category === 'member' ? 'Members' : 'Visitors');
  if (f.status) parts.push(f.status);
  if (f.stage) parts.push(`at ${f.stage}`);
  if (f.birthday) parts.push(f.birthday === 'today' ? 'with a birthday today' : 'with a birthday this week');
  if (f.groupId) parts.push(`in ${dir.groups.find((g) => g.id === f.groupId)?.name ?? 'a group'}`);
  if (f.branch) parts.push(`in ${scopeName(f.branch)}`);
  return parts.length ? parts.join(' ').replace(/^./, (c) => c.toUpperCase()) : 'Everyone you can reach';
}

/**
 * The people an audience names, checked against the sender's limits. Any request that names
 * someone outside them is refused whole, so changing the request cannot widen it.
 */
export function resolveAudience(a: Audience, user: DemoUser, dir: Directory, users: Record<string, DemoUser>): { ok: true; recipients: Recipient[] } | { ok: false; error: string } {
  const allowed = reachable(user, dir, users);
  const s = scopeOf(user, dir);
  let keys: string[];
  switch (a.kind) {
    case 'church':
      if (!s.church) return { ok: false, error: 'Only the General Overseer and Head of Administration can send to the whole church.' };
      keys = dir.all.filter((r) => r.kind !== 'staff' || r.userId).map((r) => r.key);
      break;
    case 'branch':
      if (!s.church && !s.branches.includes(a.branchId)) return { ok: false, error: `You cannot send to ${scopeName(a.branchId)}.` };
      keys = dir.all.filter((r) => r.branchId === a.branchId).map((r) => r.key);
      break;
    case 'group': {
      const g = dir.groups.find((x) => x.id === a.groupId);
      if (!g) return { ok: false, error: 'That group does not exist.' };
      keys = [...new Set([...g.members, ...g.leaders])];
      break;
    }
    case 'finance-team':
      if (!s.finance) return { ok: false, error: 'Only treasurers can send to finance teams.' };
      keys = dir.all.filter((r) => isFinanceStaff(r, users, s.finance!)).map((r) => r.key);
      break;
    case 'assigned':
      keys = dir.all.filter((r) => r.kind === 'visitor' && allowed.has(r.key)).map((r) => r.key);
      break;
    case 'people':
      keys = [...new Set(a.keys)];
      break;
    case 'filter':
    case 'saved': {
      const f = a.filter;
      if (f.branch && !s.church && !s.branches.includes(f.branch) && !dir.all.some((r) => r.branchId === f.branch && allowed.has(r.key))) return { ok: false, error: `You cannot send to ${scopeName(f.branch)}.` };
      if (f.groupId && !dir.groups.some((g) => g.id === f.groupId)) return { ok: false, error: 'That group does not exist.' };
      // A list only ever narrows what this sender can already reach.
      keys = dir.all.filter((r) => allowed.has(r.key) && matchesFilter(r, f, dir.today)).map((r) => r.key);
      break;
    }
  }
  keys = keys.filter((k) => k !== `u:${user.id}`);
  const outside = keys.filter((k) => !allowed.has(k));
  if (outside.length) return { ok: false, error: `${outside.length.toLocaleString('en-GH')} ${outside.length === 1 ? 'person is' : 'people are'} outside who you can message. Nothing was sent.` };
  return { ok: true, recipients: keys.map((k) => dir.byKey.get(k)).filter((r): r is Recipient => !!r) };
}
