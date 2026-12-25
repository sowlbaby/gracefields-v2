import { BranchId } from '../settings/types';
import { scopeName } from '../settings/branches';
import { isFeatureOn } from '../settings/resolver';
import { accessOf } from '../settings/access';
import {
  ACCOUNTS,
  BRANCH_LEDGERS,
  EXPENSE_CATEGORIES,
  expectedRemittance,
  FinanceEntry,
  INCOME_CATEGORIES,
  INDIVIDUAL_CATEGORIES,
  INITIAL_RECONCILIATIONS,
  INITIAL_TRANSFERS,
  iso,
  LedgerId,
  METHODS,
  OPENING_BALANCE,
  remittanceDue,
  reportDue,
  weekEnded,
  weekOf,
  weekStart,
  WeeklyReport,
} from '../data/financeData';
import { attendanceOf, count, Ctx, none, Raw } from './context';
import { median, visitorsIn } from './explore';
import { statusMovement } from './explore4';
import { Period } from './filters';
import { countGuard, fmtCount, fmtGhs, fmtPct, isSuppressed, rate } from './rules';
import { sessionsIn } from './summaries';
import { addDays, addMonths, daysBetween, monthEnd, monthOf } from './time';
import { ACareItem } from './types';

/**
 * Finance (A7), Care (A8), Branches (A9) and Data quality (A10). Finance gives totals only:
 * giver figures are counts, never a list or a ranking by amount.
 */

export interface Part {
  key: string;
  label: string;
  value: number;
}

/* ================= FINANCE ================= */

/** Ledgers in view: HQ Central joins only when a church-wide viewer looks at all branches. */
export const ledgersFor = (ctx: Ctx, branches: BranchId[]): LedgerId[] => (ctx.filters.branch === 'all' && ctx.viewer.churchWide ? [...branches, 'hq'] : [...branches]) as LedgerId[];

const entries = (ctx: Ctx) => ctx.finance?.entries ?? [];
const transfers = (ctx: Ctx) => ctx.finance?.transfers ?? INITIAL_TRANSFERS;
const reconciliations = (ctx: Ctx) => ctx.finance?.reconciliations ?? INITIAL_RECONCILIATIONS;
export const BROUGHT_FORWARD = 'Brought forward from the books';

/** Posted income or expenses in the period. Reversals are negative entries, so they reduce the total. */
export function posted(ctx: Ctx, p: Period, branches: BranchId[], type: 'Income' | 'Expense'): FinanceEntry[] {
  const set = new Set<string>(ledgersFor(ctx, branches));
  return entries(ctx).filter((e) => e.type === type && e.status === 'Posted' && set.has(e.ledgerId) && e.date >= p.from && e.date <= p.to);
}

const sum = (xs: FinanceEntry[]) => xs.reduce((n, e) => n + e.amount, 0);

const SERVICE_LABEL = (s?: string) => (!s ? 'Not linked to a service' : s.startsWith('Sunday') ? 'Sunday services' : s.startsWith('Midweek') ? 'Midweek service' : s);

export function incomeParts(ctx: Ctx, p: Period, branches: BranchId[], by: 'category' | 'method' | 'branch' | 'service'): Part[] {
  const list = posted(ctx, p, branches, 'Income');
  const key = (e: FinanceEntry) => (by === 'category' ? e.category : by === 'method' ? e.method : by === 'branch' ? e.ledgerId : SERVICE_LABEL(e.service));
  const totals = new Map<string, number>();
  for (const e of list) totals.set(key(e), (totals.get(key(e)) ?? 0) + e.amount);
  const order: string[] = by === 'category' ? [...INCOME_CATEGORIES] : by === 'method' ? [...METHODS] : by === 'branch' ? ledgersFor(ctx, branches) : [...totals.keys()];
  const extra = [...totals.keys()].filter((k) => !order.includes(k));
  const label = (k: string) => (by === 'branch' ? (k === 'hq' ? 'HQ Central' : scopeName(k as BranchId)) : k);
  return [...order, ...extra].filter((k) => totals.has(k)).map((k) => ({ key: k, label: label(k), value: totals.get(k)! })).sort((a, b) => (by === 'category' || by === 'method' ? 0 : b.value - a.value));
}

/** All 14 expense categories, with zero where nothing was spent. */
export function expenseParts(ctx: Ctx, p: Period, branches: BranchId[]): Part[] {
  const list = posted(ctx, p, branches, 'Expense');
  const out = EXPENSE_CATEGORIES.map((c) => ({ key: c, label: c, value: sum(list.filter((e) => e.category === c)) }));
  const other = sum(list.filter((e) => !(EXPENSE_CATEGORIES as readonly string[]).includes(e.category)));
  return other ? [...out, { key: 'other', label: 'Other categories', value: other }] : out;
}

/** Income and expenses for each month that overlaps the range. */
export function monthlyMoney(ctx: Ctx, branches: BranchId[], from: string, to: string) {
  const months: string[] = [];
  for (let m = monthOf(from); m <= monthOf(to); m = addMonths(m, 1)) months.push(m);
  return months.map((m) => {
    const p: Period = { from: `${m}-01` < from ? from : `${m}-01`, to: monthEnd(m) > to ? to : monthEnd(m), label: m, soFar: false, weeks: null };
    return { month: m, income: sum(posted(ctx, p, branches, 'Income')), expense: sum(posted(ctx, p, branches, 'Expense')), partial: monthEnd(m) > to };
  });
}

/** Each category this period against the same length of time before. */
export function categoryChange(ctx: Ctx, p: Period, prev: Period, branches: BranchId[], type: 'Income' | 'Expense') {
  const now = posted(ctx, p, branches, type);
  const before = posted(ctx, prev, branches, type);
  const cats = type === 'Income' ? [...INCOME_CATEGORIES] : [...EXPENSE_CATEGORIES];
  return cats.map((c) => ({ key: c, label: c, now: sum(now.filter((e) => e.category === c)), before: sum(before.filter((e) => e.category === c)) })).filter((r) => r.now || r.before);
}

/** Sunday service income ÷ attendance at the same Sundays, counting only Sundays with both recorded. */
export function perAttendanceParts(ctx: Ctx, p: Period, branches: BranchId[]) {
  const income = new Map<string, number>();
  for (const e of posted(ctx, p, branches, 'Income')) if (e.service?.startsWith('Sunday') && e.ledgerId !== 'hq') income.set(`${e.ledgerId}|${e.date}`, (income.get(`${e.ledgerId}|${e.date}`) ?? 0) + e.amount);
  const att = new Map<string, number>();
  for (const s of sessionsIn(ctx.idx, branches, p.from, p.to, 'sunday')) if (s.recorded) att.set(`${s.branchId}|${s.date}`, (att.get(`${s.branchId}|${s.date}`) ?? 0) + attendanceOf(ctx, s));
  const both = [...income.keys()].filter((k) => att.get(k));
  return { services: both.length, income: both.reduce((n, k) => n + income.get(k)!, 0), attendance: both.reduce((n, k) => n + att.get(k)!, 0), byBranch: branches.map((b) => { const ks = both.filter((k) => k.startsWith(`${b}|`)); const a = ks.reduce((n, k) => n + att.get(k)!, 0); return { key: b, label: scopeName(b), value: a ? ks.reduce((n, k) => n + income.get(k)!, 0) / a : 0, services: ks.length }; }) };
}

export function perAttendance(ctx: Ctx, p: Period, branches: BranchId[]): Raw {
  if (!ctx.finance) return none('no-data');
  const r = perAttendanceParts(ctx, p, branches);
  if (r.services < 4) return none('too-few', 'Fewer than 4 Sundays have both income and attendance recorded.');
  const v = r.income / r.attendance;
  return { state: 'ok', value: v, display: fmtGhs(v), note: `Sunday income for ${fmtCount(r.services)} services with attendance recorded.` };
}

/** Counts of named givers. No names or amounts ever leave this function. */
export function giverCounts(ctx: Ctx, p: Period, branches: BranchId[]) {
  const set = new Set<string>(ledgersFor(ctx, branches));
  const named = entries(ctx).filter((e) => e.type === 'Income' && e.status === 'Posted' && e.giverId && set.has(e.ledgerId) && INDIVIDUAL_CATEGORIES.includes(e.category));
  const inRange = (from: string, to: string) => new Set(named.filter((e) => e.date >= from && e.date <= to).map((e) => e.giverId!));
  const now = inRange(p.from, p.to);
  const first = new Map<string, string>();
  for (const e of named) if (!first.has(e.giverId!) || e.date < first.get(e.giverId!)!) first.set(e.giverId!, e.date);
  // Regular: gave in at least 2 of the 3 months ending with the period.
  const months = [0, 1, 2].map((k) => addMonths(monthOf(p.to), -k));
  const monthsGiven = (g: string) => months.filter((m) => named.some((e) => e.giverId === g && monthOf(e.date) === m)).length;
  const before = inRange(addDays(p.from, -90), addDays(p.from, -1));
  return {
    named: now.size,
    regular: [...now].filter((g) => monthsGiven(g) >= 2).length,
    new: [...now].filter((g) => first.get(g)! >= p.from).length,
    lapsed: [...before].filter((g) => !now.has(g)).length,
    total: sum(named.filter((e) => e.date >= p.from && e.date <= p.to)),
    perGiver: [...now].map((g) => sum(named.filter((e) => e.giverId === g && e.date >= p.from && e.date <= p.to))),
  };
}

export function givers(ctx: Ctx, p: Period, branches: BranchId[]): Raw {
  if (!ctx.finance) return none('no-data');
  const g = giverCounts(ctx, p, branches);
  if (!g.named) return none('no-data');
  if (isSuppressed(g.named)) return none('suppressed');
  return { ...count(g.named, 'named givers'), note: `${fmtCount(g.regular)} regular, ${fmtCount(g.new)} new, ${fmtCount(g.lapsed)} lapsed.` };
}

export const TOP_SHARE_MIN = 50;

export function topShare(ctx: Ctx, p: Period, branches: BranchId[]): Raw {
  if (!ctx.finance) return none('no-data');
  const g = giverCounts(ctx, p, branches);
  if (g.named < TOP_SHARE_MIN) return { state: 'too-few', value: null, display: `${fmtCount(g.named)} givers`, note: `Needs at least ${TOP_SHARE_MIN} named givers to mean anything.` };
  const sorted = [...g.perGiver].sort((a, b) => b - a);
  const top = sorted.slice(0, Math.ceil(sorted.length / 10)).reduce((a, b) => a + b, 0);
  return { state: 'ok', value: top / g.total, display: fmtPct(top / g.total) };
}

/** Balances are recorded from the start of week 41 (Monday 5 Oct 2026). */
export const BALANCE_FROM = iso(weekStart(41));

export function cashOnHand(ctx: Ctx, date: string, branches: BranchId[]) {
  const set = new Set<string>(ledgersFor(ctx, branches));
  let bal = [...set].reduce((n, l) => n + (OPENING_BALANCE[l as LedgerId] ?? 0), 0);
  for (const e of entries(ctx)) {
    if (e.status !== 'Posted' || !set.has(e.ledgerId) || e.date < BALANCE_FROM || e.date > date) continue;
    if (e.type === 'Income') bal += e.amount;
    else if (e.type === 'Expense') bal -= e.amount;
    else bal += e.direction === 'in' ? e.amount : -e.amount;
  }
  return bal;
}

export function cashCover(ctx: Ctx, p: Period, branches: BranchId[]): Raw {
  if (!ctx.finance) return none('no-data');
  if (p.to < BALANCE_FROM) return none('not-recorded', 'Cash balances are recorded from 5 Oct 2026.');
  const cash = cashOnHand(ctx, p.to, branches);
  const spent = sum(posted(ctx, { from: addDays(p.to, -89), to: p.to, label: '', soFar: false, weeks: null }, branches, 'Expense'));
  if (!spent) return none('no-data');
  const monthly = (spent / 90) * 30.44;
  const v = cash / monthly;
  return { state: 'ok', value: v, display: `${v.toFixed(1)} months`, note: `${fmtGhs(cash)} on hand; usual spending ${fmtGhs(monthly)} a month (last 90 days).` };
}

export interface RemittanceRow {
  ledgerId: LedgerId;
  month: string;
  due: string;
  expected: number;
  sent: number;
  confirmed: number;
  status: 'Confirmed' | 'Awaiting confirmation' | 'Not sent' | 'Amount differs';
}

/** Remittances that fell due in the period: expected under the basis in Settings, sent and confirmed. */
export function remittanceRows(ctx: Ctx, p: Period, branches: BranchId[]): RemittanceRow[] {
  const out: RemittanceRow[] = [];
  for (let m = addMonths(monthOf(p.from), -1); m <= monthOf(p.to); m = addMonths(m, 1)) {
    const due = remittanceDue(m);
    // Remittances are recorded from October 2026.
    if (m < monthOf(BALANCE_FROM) || due < p.from || due > p.to || due > ctx.idx.ds.today) continue;
    for (const b of branches) {
      const l = b as LedgerId;
      const t = transfers(ctx).filter((x) => x.type === 'Remittance' && x.from === l && x.period === m);
      const expected = expectedRemittance(l, m, entries(ctx));
      const sent = t.reduce((n, x) => n + x.amount, 0);
      const confirmed = t.reduce((n, x) => n + (x.status === 'Confirmed' ? x.confirmedAmount ?? 0 : 0), 0);
      const status = !t.length ? 'Not sent' : t.some((x) => x.status === 'Pending') ? 'Awaiting confirmation' : confirmed !== sent ? 'Amount differs' : 'Confirmed';
      if (expected || t.length) out.push({ ledgerId: l, month: m, due, expected, sent, confirmed, status });
    }
  }
  return out;
}

export function remittance(ctx: Ctx, p: Period, branches: BranchId[]): Raw {
  if (!ctx.finance) return none('no-data');
  const rows = remittanceRows(ctx, p, branches);
  if (!rows.length) return none('too-early', 'No remittance fell due in this period.');
  const expected = rows.reduce((n, r) => n + r.expected, 0);
  const confirmed = rows.reduce((n, r) => n + r.confirmed, 0);
  const waiting = rows.filter((r) => r.status !== 'Confirmed').length;
  return { state: 'ok', value: confirmed, display: fmtGhs(confirmed), note: `Of ${fmtGhs(expected)} expected.${waiting ? ` ${waiting} still to settle.` : ''}` };
}

/** Accounts reconciled for each month that ended in the period. Cash is counted, not reconciled. */
export function reconciliationRows(ctx: Ctx, p: Period, branches: BranchId[]) {
  const set = new Set<string>(ledgersFor(ctx, branches));
  const recs = reconciliations(ctx);
  const months: string[] = [];
  for (let m = monthOf(p.from); m <= monthOf(p.to); m = addMonths(m, 1)) if (monthEnd(m) <= p.to && monthEnd(m) < ctx.idx.ds.today && m >= monthOf(BALANCE_FROM)) months.push(m);
  return months.map((m) => {
    const accounts = ACCOUNTS.filter((a) => set.has(a.ledgerId));
    const done = accounts.filter((a) => recs[`${a.id}|${m}`]?.status === 'Reconciled');
    return { month: m, accounts: accounts.length, reconciled: done.length, open: accounts.filter((a) => !done.includes(a)).map((a) => `${a.ledgerId === 'hq' ? 'HQ Central' : scopeName(a.ledgerId as BranchId)} ${a.kind}`) };
  });
}

export function reconciliation(ctx: Ctx, p: Period, branches: BranchId[]): Raw {
  if (!ctx.finance) return none('no-data');
  const rows = reconciliationRows(ctx, p, branches);
  if (!rows.length) return none('not-recorded', 'Reconciliations are kept from October 2026, for months that have ended.');
  return rate(rows.reduce((n, r) => n + r.reconciled, 0), rows.reduce((n, r) => n + r.accounts, 0), false);
}

const SUBMITTED: WeeklyReport['status'][] = ['Submitted', 'Checked', 'Approved', 'Locked'];

export interface ReportRow {
  ledgerId: LedgerId;
  onTime: number;
  late: number;
  missing: number;
  returned: number;
  due: number;
}

/** Weekly reports by branch for weeks in the period that have ended. */
export function reportRows(ctx: Ctx, p: Period, branches: BranchId[]): ReportRow[] {
  const set = new Set<string>(branches);
  return BRANCH_LEDGERS.filter((l) => set.has(l.id)).map((l) => {
    const row: ReportRow = { ledgerId: l.id, onTime: 0, late: 0, missing: 0, returned: 0, due: 0 };
    for (let w = weekOf(p.from); w <= weekOf(p.to); w++) {
      if (!weekEnded(w)) continue;
      const r = ctx.finance?.reports.find((x) => x.ledgerId === l.id && x.week === w);
      if (!r) continue;
      const deadline = iso(reportDue(w, l.id));
      if (deadline > ctx.idx.ds.today && !SUBMITTED.includes(r.status)) continue;
      row.due++;
      if (r.status === 'Returned' || r.comments.length) row.returned++;
      if (!SUBMITTED.includes(r.status) && !r.submittedAt) row.missing++;
      else if (r.submittedAt ? r.submittedAt.slice(0, 10) <= deadline : true) row.onTime++;
      else row.late++;
    }
    return row;
  });
}

export function controlCounts(ctx: Ctx, p: Period, branches: BranchId[]) {
  const set = new Set<string>(ledgersFor(ctx, branches));
  const inApp = (e: FinanceEntry) => e.note !== BROUGHT_FORWARD;
  const all = entries(ctx).filter((e) => set.has(e.ledgerId) && e.date >= p.from && e.date <= p.to);
  return {
    returned: reportRows(ctx, p, branches).reduce((n, r) => n + r.returned, 0),
    missingReceipts: all.filter((e) => e.type === 'Expense' && e.status === 'Posted' && inApp(e) && !e.attachment && e.amount > 0).length,
    reversals: all.filter((e) => e.reversalOf).length,
    checked: all.filter((e) => e.type === 'Expense' && e.status === 'Posted' && inApp(e)).length,
  };
}

export function controls(ctx: Ctx, p: Period, branches: BranchId[]): Raw {
  if (!ctx.finance) return none('no-data');
  const c = controlCounts(ctx, p, branches);
  return { ...count(c.returned + c.missingReceipts + c.reversals, 'items'), note: `${fmtCount(c.returned)} reports returned, ${fmtCount(c.missingReceipts)} expenses without a receipt, ${fmtCount(c.reversals)} reversals. Entries brought forward from the books are not checked for receipts.` };
}

export function byCategory(ctx: Ctx, p: Period, branches: BranchId[]): Raw {
  if (!ctx.finance) return none('no-data');
  const parts = incomeParts(ctx, p, branches, 'category');
  if (!parts.length) return none('no-data');
  const top = [...parts].sort((a, b) => b.value - a.value)[0];
  const total = parts.reduce((n, x) => n + x.value, 0);
  return { state: 'ok', value: total, display: fmtGhs(total), note: `${top.label} is the largest income category (${fmtPct(top.value / total)}).` };
}

/* ================= CARE ================= */

/** Prayer requests where Prayer is on; pastoral cases only where Pastoral care is switched on. */
export function careIn(ctx: Ctx, branches: BranchId[]): ACareItem[] {
  const prayer = new Set<string>(branches.filter((b) => isFeatureOn(ctx.state, 'prayer', b)));
  const cases = new Set<string>(branches.filter((b) => isFeatureOn(ctx.state, 'care', b)));
  return ctx.idx.ds.care.filter((c) => (c.kind === 'prayer' ? prayer : cases).has(c.branchId));
}

export const casesOn = (ctx: Ctx, branches: BranchId[]) => branches.some((b) => isFeatureOn(ctx.state, 'care', b));

const openOn = (c: ACareItem, date: string) => c.openedAt <= date && (!c.closedAt || c.closedAt > date);

export function careSummary(ctx: Ctx, p: Period, branches: BranchId[]) {
  const all = careIn(ctx, branches);
  const open = all.filter((c) => openOn(c, p.to));
  const opened = all.filter((c) => c.openedAt >= p.from && c.openedAt <= p.to);
  const responded = opened.filter((c) => c.firstResponseAt && c.firstResponseAt <= p.to);
  return {
    open,
    opened,
    closed: all.filter((c) => c.closedAt && c.closedAt >= p.from && c.closedAt <= p.to),
    responseDays: responded.map((c) => daysBetween(c.openedAt, c.firstResponseAt!)),
    waiting: open.filter((c) => (!c.firstResponseAt || c.firstResponseAt > p.to) && daysBetween(c.openedAt, p.to) > 7),
    anonymous: opened.filter((c) => c.anonymous).length,
  };
}

/**
 * Care counts for reports, guarded the same way as the Care page: hidden (null) under 5, or when
 * the chosen branches include one that must stay hidden so it cannot be worked out.
 */
export function careCounts(ctx: Ctx, p: Period, branches: BranchId[]) {
  const all = careSummary(ctx, p, ctx.viewer.branches);
  const one = (items: ACareItem[]) => countGuard(ctx.viewer.branches, (b) => items.filter((c) => c.branchId === b).length).total(branches);
  return { open: one(all.open), opened: one(all.opened), closed: one(all.closed), waiting: one(all.waiting), anonymous: isSuppressed(careSummary(ctx, p, branches).anonymous) ? null : careSummary(ctx, p, branches).anonymous };
}

export function careTypeParts(items: ACareItem[]): (Part & { kind: ACareItem['kind'] })[] {
  const m = new Map<string, { kind: ACareItem['kind']; n: number }>();
  for (const c of items) m.set(c.type, { kind: c.kind, n: (m.get(c.type)?.n ?? 0) + 1 });
  return [...m].map(([type, v]) => ({ key: type, label: type, value: v.n, kind: v.kind })).sort((a, b) => b.value - a.value);
}

/**
 * Care types for the chosen branches with small counts hidden, both within the view and across
 * branches (a type at all branches minus the others), so no type count under 5 can be worked out.
 * `pick` chooses the list: open on the last day, or came in during the period.
 */
export function careTypesGuarded(ctx: Ctx, p: Period, branches: BranchId[], pick: 'open' | 'opened') {
  const mine = careSummary(ctx, p, branches)[pick];
  const every = careSummary(ctx, p, ctx.viewer.branches)[pick];
  const out = careTypeParts(mine).map((t) => ({
    ...t,
    people: t.value,
    hidden: isSuppressed(t.value) || countGuard(ctx.viewer.branches, (b) => every.filter((c) => c.type === t.key && c.branchId === b).length).total(branches) === null,
  }));
  if (out.filter((t) => t.hidden).length === 1) {
    const next = out.filter((t) => !t.hidden).sort((a, b) => a.value - b.value)[0];
    if (next) next.hidden = true;
  }
  return out;
}

export function careOpen(ctx: Ctx, p: Period, branches: BranchId[]): Raw {
  const s = careSummary(ctx, p, branches);
  const cases = s.open.filter((c) => c.kind === 'case').length;
  const what = casesOn(ctx, branches) ? `${fmtCount(s.open.length - cases)} prayer requests and ${fmtCount(cases)} pastoral cases.` : 'Prayer requests; pastoral care is not switched on yet.';
  return { ...count(s.open.length, 'open'), note: `${what} ${fmtCount(s.opened.length)} new and ${fmtCount(s.closed.length)} closed in the period.` };
}

export function careResponse(ctx: Ctx, p: Period, branches: BranchId[]): Raw {
  const s = careSummary(ctx, p, branches);
  if (s.responseDays.length < 5) return none('too-few', 'Fewer than 5 requests or cases had a first response in the period.');
  const m = median(s.responseDays)!;
  return { state: 'ok', value: m, display: `${m.toFixed(m < 10 && m % 1 ? 1 : 0)} days`, note: `${fmtCount(s.waiting.length)} waiting more than 7 days for a first response.` };
}

/** Open pastoral cases for each carer. Only church-wide leaders see it (Settings: General Overseer, Head of Administration). */
export function careLoadParts(ctx: Ctx, p: Period, branches: BranchId[]): Part[] {
  const m = new Map<string, number>();
  for (const c of careSummary(ctx, p, branches).open) if (c.kind === 'case') m.set(c.carer, (m.get(c.carer) ?? 0) + 1);
  return [...m].map(([carer, n]) => ({ key: carer, label: carer, value: n })).sort((a, b) => b.value - a.value);
}

export function careLoad(ctx: Ctx, p: Period, branches: BranchId[]): Raw {
  if (!ctx.viewer.churchWide) return none('no-access');
  const parts = careLoadParts(ctx, p, branches);
  const cases = parts.reduce((n, x) => n + x.value, 0);
  if (cases < 5) return none('too-few', 'Fewer than 5 open cases.');
  const v = cases / parts.length;
  return { state: 'ok', value: v, display: `${v.toFixed(1)} cases`, note: `${fmtCount(cases)} open cases across ${parts.length} carers; most with one carer: ${parts[0].value}.` };
}

/** At risk at the start of the period and Active at the end. */
export function reengagedPeople(ctx: Ctx, p: Period, branches: BranchId[]): number[] {
  return statusMovement(ctx, p, branches).filter((m) => m.from === 'At risk' && m.to === 'Active').flatMap((m) => m.people);
}

export function reengaged(ctx: Ctx, p: Period, branches: BranchId[]): Raw {
  if (daysBetween(p.from, p.to) < 27) return none('too-early', 'Needs at least 4 weeks between the two dates.');
  const back = reengagedPeople(ctx, p, branches).length;
  const atRisk = statusMovement(ctx, p, branches).filter((m) => m.from === 'At risk').reduce((n, m) => n + m.people.length, 0);
  return { ...count(back, 'members'), note: `Of ${fmtCount(atRisk)} who were At risk at the start. Contacts with absentees are not recorded yet.` };
}

/* ================= BRANCHES ================= */

export type SizeGroup = 'Large' | 'Medium' | 'Small';
export const sizeGroup = (members: number): SizeGroup => (members >= 600 ? 'Large' : members >= 250 ? 'Medium' : 'Small');
export const SIZE_HINT: Record<SizeGroup, string> = { Large: '600 members or more', Medium: '250 to 599 members', Small: 'Under 250 members' };

/** The measures each branch is compared on, always against its own past. */
export const BRANCH_MEASURES: { key: string; label: string; support: string; idea: string }[] = [
  { key: 'attendance.avgSunday', label: 'Sunday attendance', support: 'Visit a Sunday service and meet the ushers and Homecell leaders about who has stopped coming.', idea: 'Ask them to share how they are growing Sunday attendance.' },
  { key: 'attendance.servicesRecorded', label: 'Services recorded', support: 'Check that someone is trained and rostered to record attendance at every service.', idea: 'Their attendance recording routine could help other branches.' },
  { key: 'visitors.contacted72h', label: 'Visitors contacted in 72 hours', support: 'Agree who calls new visitors and when; assign an owner to every visitor.', idea: 'Their follow up team reaches visitors quickly: worth sharing how.' },
  { key: 'people.active', label: 'Members Active', support: 'Use the early warning list for care visits.', idea: 'More of their members are Active than before: ask what changed.' },
  { key: 'people.completeProfiles', label: 'Complete records', support: 'Set aside time with the branch administrator to fill missing phone numbers and dates of birth.', idea: 'Their records are well kept.' },
  { key: 'finance.reportsOnTime', label: 'Finance reports on time', support: 'Agree a weekly time for the treasurer to submit the report.', idea: 'Their treasurer submits on time every week.' },
];

/** Two or more concerns, or a measure that fell against the branch's own past. */
export const needsSupport = (r: BranchRow) => r.concerns.length >= 2 || r.concerns.some((k) => r.values[k].fell);

export interface BranchRow {
  branchId: BranchId;
  members: number;
  group: SizeGroup;
  values: Record<string, { display: string; value: number | null; change: number | null; state: string; better: boolean | null; belowTarget: boolean; fell: boolean; rate: boolean }>;
  strengths: string[];
  concerns: string[];
}

type Compute = (key: string, branch: BranchId) => { state: string; value: number | null; display: string; compare?: { state: string; change: { abs: number; pct: number | null } | null } | undefined; target?: { met: boolean | null; display: string } | undefined; def: { good: string; unit: string } };

/**
 * One row per branch from the same calculations as every other page. A strength or concern is
 * a change against the branch's own past of at least the change threshold in Settings; a rate
 * below its target is also a concern.
 */
export function branchRows(ctx: Ctx, branches: BranchId[], compute: Compute): BranchRow[] {
  const pct = (ctx.settings.targets['insights.changePct'] ?? 10) / 100;
  const rows = branches.map((b) => {
    const members = compute('people.members', b).value ?? 0;
    const values: BranchRow['values'] = {};
    const strengths: string[] = [];
    const concerns: string[] = [];
    for (const m of BRANCH_MEASURES) {
      const r = compute(m.key, b);
      const c = r.compare?.state === 'ok' ? r.compare.change : null;
      const isRate = r.def.unit === 'percent';
      // Rates move in points: 5 points counts as a real change; counts move in percent.
      const size = c ? (isRate ? c.abs : c.pct ?? 0) : 0;
      const limit = isRate ? 0.05 : pct;
      const moved = c && Math.abs(size) >= limit ? (size > 0) === (r.def.good === 'up') : null;
      // Below its target (Settings > Targets) is a concern even when steady.
      const better = moved === null && r.state === 'ok' && r.target?.met === false ? false : moved;
      values[m.key] = { display: r.display, value: r.state === 'ok' ? r.value : null, change: c ? size : null, state: r.state, better, belowTarget: r.state === 'ok' && r.target?.met === false, fell: moved === false, rate: isRate };
      if (better === true) strengths.push(m.key);
      if (better === false) concerns.push(m.key);
    }
    return { branchId: b, members, group: sizeGroup(members), values, strengths, concerns };
  });
  // Below target in most branches is a church-wide matter, not a concern for one branch.
  for (const k of churchWideGaps(rows)) for (const r of rows) if (!r.values[k].fell) r.concerns = r.concerns.filter((c) => c !== k);
  return rows;
}

/** Measures below target in more than half of the branches. */
export function churchWideGaps(rows: BranchRow[]): string[] {
  return BRANCH_MEASURES.map((m) => m.key).filter((k) => rows.length > 1 && rows.filter((r) => r.values[k]?.belowTarget).length > rows.length / 2);
}

/* ================= DATA QUALITY ================= */

export interface QualityCheck {
  key: string;
  label: string;
  metric: string;
  owner: string;
  fix: string;
  link: string;
}

/** The PRD data quality measures. Targets are Proposed until the church approves them in Settings. */
export const QUALITY_CHECKS: QualityCheck[] = [
  { key: 'profiles', label: 'Complete profiles', metric: 'people.completeProfiles', owner: 'Branch administrator', fix: 'Fill missing phone numbers, dates of birth and localities.', link: '/people' },
  { key: 'duplicates', label: 'Possible duplicates', metric: 'people.duplicates', owner: 'Head of Administration', fix: 'Review and merge pairs on the Duplicates page.', link: '/people/duplicates' },
  { key: 'services', label: 'Services with attendance', metric: 'attendance.servicesRecorded', owner: 'Attendance team', fix: 'Record attendance for services that were held.', link: '/attendance' },
  { key: 'contacted', label: 'Visitors contacted in 72 hours', metric: 'visitors.contacted72h', owner: 'Follow up team', fix: 'Call or message visitors waiting for contact.', link: '/visitors/tasks' },
  { key: 'owners', label: 'Visitors with an owner', metric: 'visitors.withOwner', owner: 'Follow up coordinator', fix: 'Assign every visitor to someone.', link: '/visitors' },
  { key: 'reports', label: 'Finance reports on time', metric: 'finance.reportsOnTime', owner: 'Branch treasurer', fix: 'Submit the weekly report by the due day.', link: '/finance' },
  { key: 'users', label: 'Assigned users active weekly', metric: 'system.activeUsers', owner: 'Head of Administration', fix: 'Help users who have not signed in.', link: '/settings/users' },
];

/** First time visitors in the period who have someone assigned to follow them up. */
export function withOwner(ctx: Ctx, p: Period, branches: BranchId[]): Raw {
  const list = visitorsIn(ctx, p, branches);
  if (!list.length) return none('no-data');
  return rate(list.filter((v) => v.owner).length, list.length, false);
}

export function visitorsWithoutOwner(ctx: Ctx, p: Period, branches: BranchId[]) {
  return visitorsIn(ctx, p, branches).filter((v) => !v.owner);
}

/** Users with a role who were active in the 7 days to today. Only the latest sign in is kept. */
export function activeUserRows(ctx: Ctx) {
  const today = ctx.idx.ds.today;
  return accessOf(ctx.state)
    .users.filter((u) => u.status === 'Active' && u.assignments.length)
    .map((u) => ({ id: u.id, name: u.name, title: u.title, lastActive: u.lastActive?.slice(0, 10) ?? null, active: !!u.lastActive && u.lastActive.slice(0, 10) > addDays(today, -7) }));
}

export function activeUsers(ctx: Ctx, p: Period): Raw {
  if (p.to < addDays(ctx.idx.ds.today, -7)) return none('not-recorded', 'Only each user’s latest sign in is kept, so earlier weeks cannot be checked.');
  const rows = activeUserRows(ctx);
  if (!rows.length) return none('no-data');
  return { ...rate(rows.filter((r) => r.active).length, rows.length, false), note: 'In the 7 days to today.' };
}

/** Services held but not recorded, newest first. */
export function unrecordedServices(ctx: Ctx, p: Period, branches: BranchId[]) {
  return sessionsIn(ctx.idx, branches, p.from, p.to).filter((s) => !s.recorded).sort((a, b) => b.date.localeCompare(a.date));
}

export function branchesComparison(ctx: Ctx, _p: Period, branches: BranchId[]): Raw {
  return count(branches.length, branches.length === 1 ? 'branch' : 'branches');
}
