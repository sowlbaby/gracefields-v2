import * as E8 from './explore8';
import { BRANCH_LEDGERS, REPORT_WEEK, reportDue, WeeklyReport, weekEnded, weekOf, iso } from '../data/financeData';
import { attendanceOf, count, Ctx, membersOn, namedPresent, none, peopleFiltered, personMatches, Raw } from './context';
import * as X from './explore';
import * as Y from './explore4';
import * as Z from './explore5';
import { BranchId } from '../settings/types';
import { branchesFor, branchesUsing, metricAccess, Viewer } from './access';
import { beforeData, comparePeriod, Filters, AGE_OPTIONS, Period, resolvePeriod } from './filters';
import { branchOn, memberOn } from './generate';
import { isReleased, METRIC_MAP, MetricDef } from './registry';
import { change, Change, completeness, Completeness, fmtChange, fmtCount, fmtGhs, fmtPct, fmtRatio, isSuppressed, leavesOutTooFew, MetricState, rate, STATE_TEXT, suppressParts } from './rules';
import { activityOn, ActivityStatus, ageOn, Index, sessionsIn } from './summaries';
import { addDays, DATA_START, daysBetween, NOW } from './time';
import { APerson, ASession } from './types';

export type { AnalyticsSettings, Ctx, FinanceInput } from './context';

/**
 * The analytics service: every figure on the dashboard, analytics pages, reports and exports
 * is calculated here, from the metric registry's definition. Components never calculate.
 */

export interface CompareResult {
  label: string;
  state: MetricState;
  value: number | null;
  display: string;
  change: Change | null;
  changeDisplay: string;
}

export interface TargetResult {
  value: number;
  display: string;
  met: boolean | null;
  proposed: boolean;
}

export interface MetricResult extends Raw {
  key: string;
  def: MetricDef;
  period: Period;
  branches: BranchId[];
  compare?: CompareResult;
  target?: TargetResult;
}

/* ---------------- attendance ---------------- */

function attendanceSessions(ctx: Ctx, p: Period, branches: BranchId[], type: Filters['service']) {
  const all = sessionsIn(ctx.idx, branches, p.from, p.to, type);
  return { all, recorded: all.filter((s) => s.recorded), comp: completeness(all.filter((s) => s.recorded).length, all.length) };
}

function avgSunday(ctx: Ctx, p: Period, branches: BranchId[]): Raw {
  const { all, comp } = attendanceSessions(ctx, p, branches, 'sunday');
  if (!all.length) return none('no-data');
  let total = 0;
  let any = false;
  for (const b of branches) {
    const rec = all.filter((s) => s.branchId === b && s.recorded);
    if (!rec.length) continue;
    any = true;
    total += rec.reduce((n, s) => n + attendanceOf(ctx, s), 0) / rec.length;
  }
  if (!any) return { ...none('not-recorded'), completeness: comp };
  return { ...count(Math.round(total), 'people'), value: Math.round(total), completeness: comp, note: peopleFiltered(ctx.filters) ? 'Headcounts are left out when filtering by person.' : undefined };
}

function totalAttendance(ctx: Ctx, p: Period, branches: BranchId[]): Raw {
  const { all, recorded, comp } = attendanceSessions(ctx, p, branches, ctx.filters.service);
  if (!all.length) return none('no-data');
  if (!recorded.length) return { ...none('not-recorded'), completeness: comp };
  const filtered = peopleFiltered(ctx.filters);
  const n = recorded.reduce((a, s) => a + attendanceOf(ctx, s), 0);
  return { ...count(n, 'attendances'), completeness: comp };
}

function uniquePeople(ctx: Ctx, p: Period, branches: BranchId[]): Raw & { attendances?: number } {
  const { all, recorded, comp } = attendanceSessions(ctx, p, branches, ctx.filters.service);
  if (!all.length) return none('no-data');
  const named = recorded.filter((s) => s.mode === 'individual');
  if (!named.length) return { ...none('not-recorded'), completeness: comp };
  const people = new Set<number>();
  let attendances = 0;
  for (const s of named) {
    const list = namedPresent(ctx, s);
    attendances += list.length;
    list.forEach((i) => people.add(i));
  }
  return { ...count(people.size, 'people'), completeness: comp, attendances, note: named.length < recorded.length ? 'Services counted by headcount are left out: a headcount cannot say who came.' : undefined };
}

function visitsPerPerson(ctx: Ctx, p: Period, branches: BranchId[]): Raw {
  const u = uniquePeople(ctx, p, branches);
  if (u.state !== 'ok' || !u.value) return u;
  const v = (u.attendances ?? 0) / u.value;
  return { state: 'ok', value: v, display: `${fmtRatio(v)} visits`, completeness: u.completeness, note: u.note };
}

function servicesRecorded(ctx: Ctx, p: Period, branches: BranchId[]): Raw {
  const { all, recorded, comp } = attendanceSessions(ctx, p, branches, ctx.filters.service);
  return { ...rate(recorded.length, all.length, false), completeness: comp };
}

function checkInRate(ctx: Ctx, p: Period, branches: BranchId[]): Raw {
  const { recorded, comp } = attendanceSessions(ctx, p, branches, 'sunday');
  if (!recorded.length) return { ...none('not-recorded'), completeness: comp };
  const named = recorded.reduce((a, s) => a + s.present.length, 0);
  const counted = recorded.reduce((a, s) => a + s.headcount, 0);
  const r = rate(named, named + counted, false);
  return { ...r, display: r.value === null ? r.display : `${fmtPct(r.value)} by name`, completeness: comp };
}

/* ---------------- people ---------------- */


function members(ctx: Ctx, p: Period, branches: BranchId[]): Raw {
  if (p.to < DATA_START) return none('no-data');
  return count(membersOn(ctx, p.to, branches).length, 'members');
}

function activityCounts(ctx: Ctx, date: string, branches: BranchId[]) {
  const status = activityOn(ctx.idx, date, ctx.settings.activity);
  const counts: Record<ActivityStatus, number> = { Active: 0, 'At risk': 0, Inactive: 0, Exempt: 0 };
  for (const p of membersOn(ctx, date, branches)) counts[status.get(p.i)!]++;
  return counts;
}

function activeRate(ctx: Ctx, p: Period, branches: BranchId[]): Raw {
  if (p.to < DATA_START) return none('no-data');
  const c = activityCounts(ctx, p.to, branches);
  return rate(c.Active, c.Active + c['At risk'] + c.Inactive);
}

/* ---------------- visitors ---------------- */

function visitorsIn(ctx: Ctx, p: Period, branches: BranchId[]) {
  const set = new Set(branches);
  return ctx.idx.ds.visitors.filter((v) => v.firstVisit >= p.from && v.firstVisit <= p.to && set.has(v.branchId) && personMatches(ctx.idx.ds.people[v.person], { ...ctx.filters, category: 'all' }, v.firstVisit));
}

function firstTime(ctx: Ctx, p: Period, branches: BranchId[]): Raw {
  if (p.from < '2025-01-05') return none('no-data');
  return count(visitorsIn(ctx, p, branches).length, 'visitors');
}

const NOON = (date: string) => Date.parse(`${date}T12:00:00Z`);

function contacted72h(ctx: Ctx, p: Period, branches: BranchId[]): Raw {
  const now = Date.parse(NOW);
  // Only visitors whose 72 hours have passed can be judged.
  const due = visitorsIn(ctx, p, branches).filter((v) => NOON(v.firstVisit) + 72 * 3600000 <= now);
  if (!due.length && visitorsIn(ctx, p, branches).length) return none('too-early', 'Visitors in this period are still inside their first 72 hours.');
  const inTime = due.filter((v) => v.firstContactAt && Date.parse(v.firstContactAt) - NOON(v.firstVisit) <= 72 * 3600000).length;
  return rate(inTime, due.length);
}

function secondVisit(ctx: Ctx, p: Period, branches: BranchId[]): Raw {
  const all = visitorsIn(ctx, p, branches);
  // A visitor from the last 6 weeks cannot count as "did not return" yet.
  const judged = all.filter((v) => addDays(v.firstVisit, 42) <= ctx.idx.ds.today);
  if (!judged.length) return all.length ? none('too-early', 'Visitors in this period have not had 6 full weeks yet.') : none('no-data');
  const back = judged.filter((v) => v.visits[1] && v.visits[1] <= addDays(v.firstVisit, 42)).length;
  const r = rate(back, judged.length);
  return judged.length < all.length ? { ...r, note: `${fmtCount(all.length - judged.length)} newer visitors are not counted yet.` } : r;
}

/* ---------------- finance ---------------- */

const LEDGERS_FOR = (viewer: Viewer, branches: BranchId[], branchFilter: Filters['branch']) =>
  branchFilter === 'all' && viewer.churchWide ? [...branches, 'hq'] : [...branches];

function moneyIn(ctx: Ctx, p: Period, branches: BranchId[], type: 'Income' | 'Expense') {
  const ledgers = new Set<string>(LEDGERS_FOR(ctx.viewer, branches, ctx.filters.branch));
  const list = (ctx.finance?.entries ?? []).filter((e) => e.type === type && ledgers.has(e.ledgerId) && e.date >= p.from && e.date <= p.to);
  // Reversals are posted as negative entries, so summing posted entries reduces the original.
  const posted = list.filter((e) => e.status === 'Posted');
  const pending = list.filter((e) => e.status === 'Pending approval');
  return { total: posted.reduce((a, e) => a + e.amount, 0), pending: pending.reduce((a, e) => a + e.amount, 0), posted };
}

function money(ctx: Ctx, p: Period, branches: BranchId[], type: 'Income' | 'Expense'): Raw {
  if (!ctx.finance) return none('no-data');
  const { total, pending, posted } = moneyIn(ctx, p, branches, type);
  if (!posted.length) return none('no-data');
  // Small-number rule: a figure made only of named gifts from fewer than 5 people is hidden.
  const named = posted.every((e) => e.giverId || e.anonymous);
  if (named && isSuppressed(new Set(posted.map((e) => e.giverId ?? e.id)).size)) return none('suppressed');
  return { state: 'ok', value: total, display: fmtGhs(total), note: pending ? `${fmtGhs(pending)} not approved yet is left out.` : undefined };
}

function net(ctx: Ctx, p: Period, branches: BranchId[]): Raw {
  const i = money(ctx, p, branches, 'Income');
  const e = money(ctx, p, branches, 'Expense');
  if (i.state !== 'ok' || e.state !== 'ok') return i.state !== 'ok' ? i : e;
  const v = (i.value ?? 0) - (e.value ?? 0);
  return { state: 'ok', value: v, display: `${v < 0 ? '−' : ''}${fmtGhs(Math.abs(v))}` };
}

const SUBMITTED: WeeklyReport['status'][] = ['Submitted', 'Checked', 'Approved', 'Locked'];

function reportsSubmitted(ctx: Ctx, _p: Period, branches: BranchId[]): Raw {
  if (!ctx.finance) return none('no-data');
  const set = new Set<string>(branches);
  const ledgers = BRANCH_LEDGERS.filter((l) => set.has(l.id));
  const done = ledgers.filter((l) => ctx.finance!.reports.some((r) => r.ledgerId === l.id && r.week === REPORT_WEEK && SUBMITTED.includes(r.status))).length;
  return { ...rate(done, ledgers.length, false), note: `For week ${REPORT_WEEK}, the last week that has ended.` };
}

function reportsOnTime(ctx: Ctx, p: Period, branches: BranchId[]): Raw {
  if (!ctx.finance) return none('no-data');
  const set = new Set<string>(branches);
  const ledgers = BRANCH_LEDGERS.filter((l) => set.has(l.id));
  let due = 0;
  let onTime = 0;
  for (let w = weekOf(p.from); w <= weekOf(p.to); w++) {
    if (!weekEnded(w)) continue;
    for (const l of ledgers) {
      const r = ctx.finance.reports.find((x) => x.ledgerId === l.id && x.week === w);
      if (!r) continue;
      const deadline = iso(reportDue(w, l.id));
      if (deadline > ctx.idx.ds.today && !SUBMITTED.includes(r.status)) continue;
      due++;
      const submitted = r.submittedAt ? r.submittedAt.slice(0, 10) <= deadline : SUBMITTED.includes(r.status);
      if (submitted) onTime++;
    }
  }
  return rate(onTime, due, false);
}

/* ---------------- dispatch ---------------- */

type Calc = (ctx: Ctx, p: Period, branches: BranchId[]) => Raw;

const CALC: Record<string, Calc> = {
  'people.members': members,
  'people.active': activeRate,
  'people.activityMix': members,
  'attendance.avgSunday': avgSunday,
  'attendance.total': totalAttendance,
  'attendance.uniquePeople': uniquePeople,
  'attendance.visitsPerPerson': visitsPerPerson,
  'attendance.servicesRecorded': servicesRecorded,
  'attendance.checkInRate': checkInRate,
  'visitors.firstTime': firstTime,
  'visitors.contacted72h': contacted72h,
  'visitors.secondVisit': secondVisit,
  'finance.income': (c, p, b) => money(c, p, b, 'Income'),
  'finance.expenses': (c, p, b) => money(c, p, b, 'Expense'),
  'finance.net': net,
  'finance.reportsSubmitted': reportsSubmitted,
  'finance.reportsOnTime': reportsOnTime,
  'attendance.rate': X.attendanceRate,
  'attendance.regular': X.regular,
  'attendance.frequency': X.frequency,
  'attendance.lapsed': X.lapsed,
  'attendance.overlap': X.overlap,
  'attendance.absentees': X.absenteeCount,
  'attendance.methodMix': X.methodMix,
  'visitors.thirdVisit': X.thirdVisit,
  'visitors.timeToContact': X.timeToContact,
  'visitors.bySource': X.bySource,
  'visitors.funnel': X.funnel,
  'visitors.stageDays': X.stageDays,
  'visitors.followUpOutcomes': X.followUpOutcomes,
  'groups.membersInGroup': X.membersInGroup,
  'people.serving': Y.serving,
  'people.netGrowth': Y.netGrowth,
  'people.statusMovement': Y.statusMoves,
  'people.retention': Y.retention,
  'people.notInGroup': Y.notInGroup,
  'people.completeProfiles': Y.completeProfiles,
  'people.duplicates': Y.duplicates,
  'groups.attendance': Y.groupAttendance,
  'groups.inactive': Y.inactiveGroups,
  'groups.coverage': Y.coverage,
  'groups.perLeader': Y.perLeader,
  'groups.serving': Y.servingCounts,
  'groups.overload': Y.overload,
  'groups.vacancies': Y.vacancies,
  'services.schedulesOnTime': Y.schedulesOnTime,
  'services.rosterFilled': Y.rosterFilled,
  'services.onTime': E8.onTime,
  'events.registration': Y.eventRegistration,
  'events.fees': Y.eventFees,
  'events.toPathway': Y.eventToPathway,
  'finance.byCategory': Z.byCategory,
  'finance.perAttendance': Z.perAttendance,
  'finance.givers': Z.givers,
  'finance.topShare': Z.topShare,
  'finance.cashCover': Z.cashCover,
  'finance.remittance': Z.remittance,
  'finance.reconciliation': Z.reconciliation,
  'finance.controls': Z.controls,
  'care.open': Z.careOpen,
  'care.response': Z.careResponse,
  'care.load': Z.careLoad,
  'care.reengaged': Z.reengaged,
  'branches.comparison': Z.branchesComparison,
  'system.activeUsers': Z.activeUsers,
  'visitors.withOwner': Z.withOwner,
  'summary.scorecard': (c, p) => {
    const rows = scorecard(c, p);
    const judged = rows.filter((r) => r.met !== null);
    if (!judged.length) return none('no-data');
    const met = judged.filter((r) => r.met).length;
    return { state: 'ok', value: met, num: met, den: judged.length, display: `${met} of ${judged.length} on target`, note: rows.length > judged.length ? `${rows.length - judged.length} goals cannot be judged yet.` : undefined };
  },
};

const isRate = (d: MetricDef) => d.unit === 'percent';

/**
 * A sensitive count of people under 5 is hidden, and so is one that could be worked out by
 * switching filters: all branches minus the others, or everyone minus a gender, age or status.
 * SERVER: the API applies the same check before it answers any filtered request.
 */
function protectSmall(def: MetricDef, ctx: Ctx, period: Period, branches: BranchId[], raw: Raw): Raw {
  if (!def.sensitive || (def.unit !== 'count' && def.unit !== 'people') || raw.state !== 'ok' || raw.value === null) return raw;
  if (isSuppressed(raw.value)) return none('suppressed');
  const all = branchesUsing(ctx.state, def, ctx.viewer.branches);
  if (branches.length < all.length) {
    const parts = suppressParts(all.map((b) => {
      const r = CALC[def.key](ctx, period, [b]);
      // Already hidden on its own: it must stay hidden here too.
      const n = r.state === 'suppressed' ? 1 : r.state === 'ok' && r.value !== null ? r.value : 0;
      return { key: b, value: n, people: n };
    }));
    if (parts.some((x) => x.hidden && branches.includes(x.key as BranchId))) return none('suppressed');
  }
  const f = ctx.filters;
  if (f.gender !== 'all' || f.age !== 'all' || f.status !== 'all' || f.category !== 'all') {
    const everyone = CALC[def.key]({ ...ctx, filters: { ...f, gender: 'all', age: 'all', status: 'all', category: 'all' } }, period, branches);
    if (everyone.state === 'ok' && everyone.value !== null && leavesOutTooFew(raw.value, everyone.value)) return none('suppressed');
  }
  return raw;
}

function compareWith(def: MetricDef, ctx: Ctx, period: Period, branches: BranchId[], current: Raw): CompareResult | undefined {
  const cp = comparePeriod(period, ctx.filters.compare);
  if (!cp) return undefined;
  if (beforeData(cp) || (def.key.startsWith('finance.') && cp.from < DATA_START)) {
    return { label: cp.label, state: 'no-data', value: null, display: 'Not enough history', change: null, changeDisplay: '' };
  }
  const prev = protectSmall(def, ctx, cp, branches, CALC[def.key](ctx, cp, branches));
  const c = current.value !== null && prev.value !== null ? change(current.value, prev.value) : null;
  return {
    label: cp.label,
    state: prev.state,
    value: prev.value,
    display: prev.display,
    change: c,
    changeDisplay: c ? fmtChange(def.net ? { abs: c.abs, pct: null } : c, isRate(def) ? 'pp' : def.unit === 'ghs' ? 'ghs' : 'count') : '',
  };
}

function targetFor(def: MetricDef, ctx: Ctx, current: Raw): TargetResult | undefined {
  if (!def.target) return undefined;
  const t = ctx.settings.targets[def.target];
  if (t === undefined) return undefined;
  const v = isRate(def) ? t / 100 : t;
  const met = current.value === null ? null : def.good === 'down' ? current.value <= v : current.value >= v;
  return { value: v, display: isRate(def) ? `${t}%` : fmtCount(t), met, proposed: !!def.proposedTarget };
}

/** Calculate one metric for the current filters and viewer. */
export function computeMetric(key: string, ctx: Ctx, opts: { period?: Period; branch?: Filters['branch'] } = {}): MetricResult {
  const def = METRIC_MAP[key];
  if (!def) throw new Error(`Unknown metric ${key}`);
  const period = opts.period ?? resolvePeriod(ctx.filters);
  const selected = branchesFor(ctx.viewer, opts.branch ?? ctx.filters.branch);
  const base = { key, def, period, branches: selected };
  if (!isReleased(def) || !CALC[key]) return { ...base, ...none('not-available') };
  const access = metricAccess(ctx.state, ctx.viewer, def, selected);
  if (!access.ok) return { ...base, ...none(access.reason) };
  if (!selected.length) return { ...base, ...none('no-access') };
  // Branches where the feature is off are left out, not counted as zero.
  const branches = branchesUsing(ctx.state, def, selected);
  const raw = protectSmall(def, ctx, period, branches, CALC[key](ctx, period, branches));
  const skipped = selected.length - branches.length;
  const note = [raw.note, skipped ? `${skipped} ${skipped === 1 ? 'branch does' : 'branches do'} not use this and ${skipped === 1 ? 'is' : 'are'} left out.` : ''].filter(Boolean).join(' ') || undefined;
  return { ...base, ...raw, note, branches, compare: compareWith(def, ctx, period, branches, raw), target: targetFor(def, ctx, raw) };
}

export interface BreakdownPart {
  key: string;
  label: string;
  value: number;
}

/** Members by activity status: Active, At risk, Inactive and Exempt. */
export function activityBreakdown(ctx: Ctx, opts: { period?: Period } = {}): { result: MetricResult; parts: BreakdownPart[] } {
  const result = computeMetric('people.activityMix', ctx, opts);
  if (result.state !== 'ok') return { result, parts: [] };
  const c = activityCounts(ctx, result.period.to, result.branches);
  return { result, parts: (['Active', 'At risk', 'Inactive', 'Exempt'] as ActivityStatus[]).map((s) => ({ key: s, label: s, value: c[s] })) };
}

/** Completeness for the whole page: services recorded under the current filters. */
export function pageCompleteness(ctx: Ctx): Completeness {
  const period = resolvePeriod(ctx.filters);
  const branches = branchesFor(ctx.viewer, ctx.filters.branch);
  const all = sessionsIn(ctx.idx, branches, period.from, period.to, ctx.filters.service);
  return completeness(all.filter((s) => s.recorded).length, all.length);
}

/* ---------------- Summary: scorecard, good news and concerns ---------------- */

export type GoalId = 'reach' | 'connect' | 'grow' | 'serve' | 'give' | 'care';

export interface ScoreRow {
  goal: GoalId;
  label: string;
  measure: string;
  result: MetricResult | null;
  display: string;
  target: string;
  met: boolean | null;
  direction: string;
  completeness: string;
  note?: string;
}

const GOALS: { goal: GoalId; label: string; metric: string | null; measure: string }[] = [
  { goal: 'reach', label: 'Reach', metric: 'visitors.firstTime', measure: 'First time visitors a month' },
  { goal: 'connect', label: 'Connect', metric: 'groups.membersInGroup', measure: 'Members in a group' },
  { goal: 'grow', label: 'Grow', metric: 'visitors.secondVisit', measure: 'Visitors who came back within 6 weeks' },
  { goal: 'serve', label: 'Serve', metric: 'people.serving', measure: 'Members serving' },
  { goal: 'give', label: 'Give', metric: null, measure: 'Income against budget' },
  { goal: 'care', label: 'Care', metric: null, measure: 'Care answered within 7 days' },
];

/** One row per goal. There is no single overall church health score. */
export function scorecard(ctx: Ctx, period?: Period): ScoreRow[] {
  const p = period ?? resolvePeriod(ctx.filters);
  return GOALS.map((g) => {
    const targetValue = ctx.settings.targets[`targets.${g.goal}`];
    const base = { goal: g.goal, label: g.label, measure: g.measure, target: targetValue === undefined ? '' : g.goal === 'reach' ? `${fmtCount(targetValue)} a month (proposed)` : `${targetValue}% (proposed)` };
    if (g.goal === 'give') return { ...base, result: null, display: STATE_TEXT['not-recorded'], met: null, direction: '', completeness: 'No budget recorded', note: 'No budget has been set yet, so income cannot be compared with it.' };
    if (!g.metric) return { ...base, result: null, display: STATE_TEXT['not-available'], met: null, direction: '', completeness: '', note: 'Arrives with Care analytics.' };
    const r = computeMetric(g.metric, { ...ctx, filters: { ...ctx.filters, compare: 'previous' } }, { period: p });
    let value = r.value;
    let display = r.display;
    if (g.goal === 'reach' && r.state === 'ok' && value !== null) {
      value = (value * 30.44) / (daysBetween(p.from, p.to) + 1);
      display = `${fmtCount(Math.round(value))} a month`;
    }
    const t = targetValue === undefined ? null : g.goal === 'reach' ? targetValue : targetValue / 100;
    const met = r.state !== 'ok' || value === null || t === null ? null : value >= t;
    const c = r.compare?.change;
    const direction = !c ? '' : c.abs === 0 ? 'No change' : c.abs > 0 ? `Up ${r.compare!.changeDisplay.replace(/^[+]/, '')}` : `Down ${r.compare!.changeDisplay.replace(/^[−]/, '')}`;
    return { ...base, result: r, display, met, direction, completeness: r.completeness ? r.completeness.label : r.state === 'ok' ? 'Complete' : '', note: r.note };
  });
}

export interface NewsItem {
  key: string;
  text: string;
  people: number;
  good: boolean;
}

const NEWS_METRICS = ['attendance.avgSunday', 'attendance.uniquePeople', 'visitors.firstTime', 'visitors.contacted72h', 'visitors.secondVisit', 'people.active', 'attendance.absentees'];

/**
 * Facts only: the biggest changes against the previous period that pass the thresholds in
 * Settings (at least 10% and at least 20 people by default). Explanations come from the analysis.
 */
export function goodNewsAndConcerns(ctx: Ctx): { good: NewsItem[]; concerns: NewsItem[]; quiet: boolean } {
  const pct = (ctx.settings.targets['insights.changePct'] ?? 10) / 100;
  const minPeople = ctx.settings.targets['insights.minPeople'] ?? 20;
  const items: NewsItem[] = [];
  const c = { ...ctx, filters: { ...ctx.filters, compare: 'previous' as const } };
  for (const key of NEWS_METRICS) {
    const r = computeMetric(key, c);
    const ch = r.compare?.change;
    if (r.state !== 'ok' || !ch || r.compare!.state !== 'ok' || r.value === null || r.compare!.value === null || r.def.good === 'neutral') continue;
    const isRate = r.def.unit === 'percent';
    const people = isRate ? Math.round(Math.abs(ch.abs) * (r.den ?? 0)) : Math.abs(ch.abs);
    const size = isRate ? Math.abs(ch.abs) : Math.abs(ch.pct ?? 0);
    if (size < pct || people < minPeople) continue;
    const up = ch.abs > 0;
    const from = isRate ? fmtPct(r.compare!.value) : fmtCount(Math.round(r.compare!.value));
    const to = isRate ? fmtPct(r.value) : fmtCount(Math.round(r.value));
    items.push({ key, people, good: up === (r.def.good === 'up'), text: `${r.def.name} ${up ? 'rose' : 'fell'} ${r.compare!.changeDisplay.replace(/^[+−]/, '')} compared with ${r.compare!.label} (${from} to ${to}).` });
  }
  items.sort((a, b) => b.people - a.people);
  const good = items.filter((i) => i.good).slice(0, 3);
  const concerns = items.filter((i) => !i.good).slice(0, 3);
  return { good, concerns, quiet: !items.length };
}
