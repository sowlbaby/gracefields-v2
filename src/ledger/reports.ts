import { Campaign, FinanceEntry, LedgerId, Pledge } from '../data/financeData';
import { Ctx, ageDays, duesCollected, isLive, pledgeAmount, pledgePaid } from './rules';
import { DuesPlan, GivingState, PURPOSE_CATEGORY } from './types';

/**
 * B7: member giving reports. Money figures come from Finance's posted income, the same entries and dates the
 * weekly and monthly reports add up, so the totals always agree. Totals only: no names.
 */
const GIVING: string[] = Object.values(PURPOSE_CATEGORY);
export type Scope = 'all' | LedgerId[];
const inScope = (scope: Scope, l: LedgerId) => scope === 'all' || scope.includes(l);

/** Posted giving income (tithes, welfare, pledges) in a year, reversals included as negative amounts. */
export function givingIncome(entries: FinanceEntry[], scope: Scope, year: string): FinanceEntry[] {
  return entries.filter((e) => e.type === 'Income' && e.status === 'Posted' && GIVING.includes(e.category) && e.date.startsWith(year) && inScope(scope, e.ledgerId));
}

/** Tithes by month and branch. */
export function tithesByMonth(entries: FinanceEntry[], scope: Scope, year: string) {
  const rows = new Map<string, Map<LedgerId, number>>();
  for (const e of givingIncome(entries, scope, year).filter((x) => x.category === PURPOSE_CATEGORY.tithe)) {
    const m = e.date.slice(0, 7);
    const row = rows.get(m) ?? new Map<LedgerId, number>();
    row.set(e.ledgerId, (row.get(e.ledgerId) ?? 0) + e.amount);
    rows.set(m, row);
  }
  return [...rows.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([month, byBranch]) => ({ month, byBranch, total: [...byBranch.values()].reduce((a, x) => a + x, 0) }));
}

/** Where the money was first entered: logged by members and confirmed, or entered by treasurers. Reversals follow their original. */
export function portalVsTreasurer(entries: FinanceEntry[], scope: Scope, year: string) {
  const byId = new Map(entries.map((e) => [e.id, e]));
  const origin = (e: FinanceEntry) => (e.reversalOf ? byId.get(e.reversalOf) ?? e : e);
  const out = Object.fromEntries(GIVING.map((c) => [c, { portal: 0, treasurer: 0 }])) as Record<string, { portal: number; treasurer: number }>;
  for (const e of givingIncome(entries, scope, year)) out[e.category][origin(e).source === 'Member portal' ? 'portal' : 'treasurer'] += e.amount;
  return out;
}

export const METHOD_ORDER = ['MoMo', 'Bank transfer', 'POS', 'Payment link', 'Cash'];
/** Giving by method of payment. */
export function byMethod(entries: FinanceEntry[], scope: Scope, year: string) {
  const out: Record<string, number> = Object.fromEntries(METHOD_ORDER.map((m) => [m, 0]));
  for (const e of givingIncome(entries, scope, year)) out[e.method] = (out[e.method] ?? 0) + e.amount;
  return out;
}

/** Pledged, received and left to give, by project and branch (the pledger's branch for pledges, where money arrived for payments). */
export function pledgesByProject(s: GivingState, campaigns: Campaign[], pledges: Pledge[], scope: Scope, branchOf: Ctx['memberBranch']) {
  return campaigns.map((c) => {
    const list = pledges.filter((p) => p.campaignId === c.id && pledgeAmount(s, p) > 0);
    const branches = new Map<LedgerId, { pledged: number; received: number; left: number }>();
    const add = (b: LedgerId, k: 'pledged' | 'received' | 'left', v: number) => {
      if (!inScope(scope, b)) return;
      const row = branches.get(b) ?? { pledged: 0, received: 0, left: 0 };
      row[k] += v;
      branches.set(b, row);
    };
    for (const p of list) {
      const b = branchOf(p.personId) ?? 'hq';
      add(b, 'pledged', pledgeAmount(s, p));
      add(b, 'left', Math.max(0, pledgeAmount(s, p) - pledgePaid(s, p)));
      if (p.paidBefore) add(b, 'received', p.paidBefore);
    }
    const ids = new Set(pledges.filter((p) => p.campaignId === c.id).map((p) => p.id));
    for (const l of s.ledger.filter((x) => (x.pledgeId && ids.has(x.pledgeId)) || x.projectId === c.id)) add(l.branchId, 'received', l.amount);
    const rows = [...branches.entries()].map(([branch, v]) => ({ branch, ...v }));
    const sum = (k: 'pledged' | 'received' | 'left') => rows.reduce((a, r) => a + r[k], 0);
    return { campaign: c, rows, pledged: sum('pledged'), received: sum('received'), left: sum('left') };
  });
}

/** Welfare dues collected against expected, by branch, for the members who pay. */
export function duesByBranch(s: GivingState, plan: DuesPlan, members: { id: string; branch?: LedgerId }[], scope: Scope, year: string, today: string) {
  const branches = new Map<LedgerId, string[]>();
  for (const m of members) if (m.branch && inScope(scope, m.branch)) branches.set(m.branch, [...(branches.get(m.branch) ?? []), m.id]);
  return [...branches.entries()].map(([branch, ids]) => ({ branch, members: ids.length, ...duesCollected(s, plan, ids, year, today) }));
}

/** Payments waiting, and how long confirming took on average (from logging to confirming). */
export function waitingAndSpeed(s: GivingState, scope: Scope, today: string, flagDays: number) {
  const mine = s.submissions.filter((x) => inScope(scope, x.branchId));
  const live = mine.filter(isLive);
  const times = mine
    .filter((x) => x.status === 'Confirmed')
    .map((x) => {
      const done = x.history.find((h) => h.action === 'Confirmed');
      return done ? (Date.parse(done.at) - Date.parse(x.createdAt)) / 86400000 : null;
    })
    .filter((d): d is number => d !== null);
  return {
    waiting: live.length,
    waitingAmount: live.reduce((a, x) => a + x.total, 0),
    over: live.filter((x) => ageDays(x, today) > flagDays).length,
    confirmed: times.length,
    averageDays: times.length ? times.reduce((a, d) => a + d, 0) / times.length : null,
  };
}
