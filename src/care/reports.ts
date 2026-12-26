import { DEMO_USERS } from '../settings/people';
import { isLive } from '../settings/access';
import { BranchId, DemoUser } from '../settings/types';
import { canViewCare, careFor, CareCtx, isResidentPastor } from './access';
import { CONTACT_WHAT, homeBranch } from './requests';
import { recordRequestsFor } from './portal';
import { specialFor, SpecialRule } from './special';
import { visitsFor } from './visits';
import { CareCase, CareStore, CaseType, PRAYER_CATEGORIES, PrayerCategory, PrayerRequest, PrayerStatus } from './types';

/**
 * Team overview (Resident Pastor) and Reports (counts only).
 * Both are built only from records the viewer may see, so a request private to another pastor is never counted.
 */

const DAY = 86400000;
const has = (user: DemoUser, roles: string[], branch?: BranchId) => user.assignments.some((a) => isLive(a) && roles.includes(a.roleId) && (!branch || a.branchId === branch));
const isOpen = (r: PrayerRequest) => r.status !== 'Closed' && r.status !== 'Answered';
const contactWords = CONTACT_WHAT as readonly string[];

/** When the person was last contacted: a logged call, visit, message or prayer. */
export const lastContact = (r: PrayerRequest) => [...r.activity].reverse().find((a) => contactWords.some((w) => a.action.startsWith(w)))?.at;
const firstContact = (r: PrayerRequest) => r.activity.find((a) => contactWords.some((w) => a.action.startsWith(w)))?.at;

const weekOf = (now: string) => {
  const d = new Date(now.slice(0, 10) + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  const end = new Date(d.getTime() + 7 * DAY);
  return [d.toISOString(), end.toISOString()] as const;
};

/** Carers in a branch: pastors, ministers and deacons. */
export const branchCarers = (branch: BranchId) => DEMO_USERS.filter((u) => u.status === 'Active' && has(u, ['resident-pastor', 'associate-pastor', 'minister', 'deacon'], branch));

export function teamOverview(user: DemoUser, store: CareStore, ctx: CareCtx, rule: SpecialRule) {
  const branch = homeBranch(user);
  const seen = careFor(user, store, ctx);
  const requests = seen.requests.filter((r) => r.branchId === branch);
  const open = requests.filter(isOpen);
  const cases = seen.cases.filter((c) => c.branchId === branch && c.status !== 'Closed');
  const day = ctx.now.slice(0, 10);
  const since = (iso?: string) => (iso ? (new Date(ctx.now).getTime() - new Date(iso).getTime()) / DAY : Infinity);
  const [from, to] = weekOf(ctx.now);
  const visits = visitsFor(user, store, ctx).filter((v) => v.branchId === branch && v.when >= from && v.when < to);
  const special = specialFor(user, store, ctx, branch, rule);
  const workload = branchCarers(branch)
    .map((u) => ({ userId: u.id, requests: open.filter((r) => r.ownerId === u.id).length, cases: cases.filter((c) => c.leadId === u.id).length }))
    .filter((w) => w.requests + w.cases > 0)
    .sort((a, b) => b.requests + b.cases - (a.requests + a.cases));
  const overdue: ({ kind: 'request'; item: PrayerRequest } | { kind: 'case'; item: CareCase })[] = [
    ...open.filter((r) => r.nextDate && r.nextDate < day).map((item) => ({ kind: 'request' as const, item })),
    ...cases.filter((c) => c.nextDate && c.nextDate < day).map((item) => ({ kind: 'case' as const, item })),
  ];
  return {
    branch,
    kpi: {
      open: open.length,
      waiting: open.filter((r) => !r.ownerId).length,
      noContact7: open.filter((r) => since(lastContact(r) ?? r.createdAt) > 7).length,
      visitsThisWeek: visits.length,
    },
    unassigned: open.filter((r) => !r.ownerId),
    workload,
    overdue,
    special: { date: special.date, total: special.requests.length, prayed: special.requests.filter((r) => special.done.includes(r.id)).length },
    recordRequests: recordRequestsFor(user, store).filter((x) => x.status === 'With the pastor'),
  };
}

/* ---------------- Reports: counts only ---------------- */

export const MIN_SHOWN = 5;
/** Figures under 5 are hidden so nobody can be picked out. Zero is shown as it is. */
export const shown = (n: number) => (n === 0 ? '0' : n < MIN_SHOWN ? 'Fewer than 5' : n.toLocaleString('en-GB'));

export const reportsTab = (user: DemoUser, ctx: CareCtx) => isResidentPastor(user) || has(user, ['general-overseer']) || ctx.config.safeguardingLeadId === user.id;

export function careReport(user: DemoUser, store: CareStore, ctx: CareCtx, opts: { rule: SpecialRule; welfareBudget: number }) {
  const overseer = has(user, ['general-overseer']);
  const rp = isResidentPastor(user);
  const lead = ctx.config.safeguardingLeadId === user.id;
  const branch = homeBranch(user);
  const year = ctx.now.slice(0, 4);
  const month = ctx.now.slice(0, 7);
  // The General Overseer counts the whole church; a Resident Pastor counts their branch. Private records count only for the people they belong to.
  const inScope = (b: BranchId) => overseer || b === branch;
  const requests = store.requests.filter((r) => inScope(r.branchId) && (r.privacy !== 'private' || canViewCare(user, r, ctx)));
  const cases = store.cases.filter((c) => inScope(c.branchId) && (c.privacy !== 'private' || canViewCare(user, c, ctx, 'list')));
  const pastoral = overseer || rp;

  const count = <K extends string>(keys: readonly K[], of: (k: K) => number) => keys.map((k) => ({ label: k, value: of(k) }));
  const statuses: PrayerStatus[] = ['Open', 'Praying', 'Followed up', 'Answered', 'Closed'];
  const types: CaseType[] = ['Counselling', 'Hospital visit', 'Bereavement', 'Marriage and family', 'Welfare', 'Financial assistance'];
  const hours = requests.map((r) => ({ r, at: firstContact(r) })).filter((x) => x.at).map((x) => (new Date(x.at!).getTime() - new Date(x.r.createdAt).getTime()) / 3600000).sort((a, b) => a - b);
  const median = hours.length >= MIN_SHOWN ? hours[Math.floor(hours.length / 2)] : undefined;
  const special = specialFor(user, store, ctx, branch, opts.rule);
  const specialReqs = store.requests.filter((r) => inScope(r.branchId) && r.special && r.privacy !== 'private');
  const paid = store.welfare.filter((w) => inScope(w.branchId) && ['Paid', 'Received', 'Follow up', 'Closed'].includes(w.status) && (w.paidAt ?? w.approvedAt ?? w.createdAt).startsWith(year));
  const carers = (overseer ? DEMO_USERS.filter((u) => u.status === 'Active' && has(u, ['resident-pastor', 'associate-pastor', 'minister', 'deacon'])) : branchCarers(branch)).map((u) => ({
    label: u.name,
    value: requests.filter((r) => isOpen(r) && r.ownerId === u.id).length + cases.filter((c) => c.status !== 'Closed' && c.leadId === u.id).length,
  }));
  const sg = lead ? store.safeguarding : [];

  return {
    scope: overseer ? 'Whole church' : rp ? 'Your branch' : 'Safeguarding',
    pastoral,
    byCategory: count(PRAYER_CATEGORIES as readonly PrayerCategory[], (k) => requests.filter((r) => r.category === k).length),
    byStatus: count(statuses, (k) => requests.filter((r) => r.status === k).length),
    firstContactHours: median,
    firstContactSamples: hours.length,
    waiting: requests.filter((r) => isOpen(r) && (!r.ownerId || !r.acceptedAt)).length,
    visitsThisMonth: store.visits.filter((v) => inScope(v.branchId) && v.when.startsWith(month)).length,
    casesByType: count(types, (k) => cases.filter((c) => c.type === k).length),
    special: { total: specialReqs.length, prayed: special.done.length },
    welfare: { count: paid.length, total: paid.reduce((n, w) => n + w.amount, 0), budget: opts.welfareBudget },
    workload: carers.filter((c) => c.value > 0),
    // Only in the safeguarding lead's own report.
    safeguarding: lead ? { open: sg.filter((x) => x.status !== 'Closed').length, closed: sg.filter((x) => x.status === 'Closed').length, reported: sg.filter((x) => x.reports.length > 0).length } : undefined,
  };
}
