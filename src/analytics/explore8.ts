import { scopeName } from '../settings/branches';
import { LedgerId } from '../data/financeData';
import { BranchId } from '../settings/types';
import { attendanceOf, Ctx, none, Raw } from './context';
import { posted } from './explore5';
import { Period } from './filters';
import { Forecast, forecast, ForecastPoint, WeekPoint } from './forecast';
import { rate } from './rules';
import { END_GRACE, START_GRACE, Timing, timingOf } from './serviceLog';
import { specialOn } from './specialDays';
import { sessionsIn } from './summaries';
import { addDays, sundayOnOrBefore } from './time';

/* ---------------- weekly series for forecasts ---------------- */

const isSpecial = (date: string) => specialOn(date).some((d) => d.kind !== 'koinonia');

/** Sunday attendance each week for one branch. A week is good only when it was recorded. */
export function weeklyAttendance(ctx: Ctx, b: BranchId): WeekPoint[] {
  return sessionsIn(ctx.idx, [b], ctx.idx.ds.start, ctx.idx.ds.today, 'sunday')
    .map((s) => ({ date: s.date, value: s.recorded ? attendanceOf(ctx, s) : null, good: s.recorded, special: isSpecial(s.date) }))
    .sort((a, b2) => a.date.localeCompare(b2.date));
}

/** Posted income each week (Monday to Sunday, dated by the Sunday) for one ledger. */
export function weeklyIncome(ctx: Ctx, ledger: LedgerId): WeekPoint[] {
  const first = addDays(sundayOnOrBefore(ctx.idx.ds.start), 7);
  const last = sundayOnOrBefore(ctx.idx.ds.today);
  const all = posted({ ...ctx, filters: { ...ctx.filters, branch: 'all' }, viewer: { ...ctx.viewer, churchWide: true } }, { from: addDays(first, -6), to: last, label: '', soFar: false, weeks: null }, ledger === 'hq' ? [] : [ledger as BranchId], 'Income').filter((e) => e.ledgerId === ledger);
  const by = new Map<string, number>();
  for (const e of all) {
    const w = addDays(sundayOnOrBefore(e.date), e.date === sundayOnOrBefore(e.date) ? 0 : 7);
    by.set(w, (by.get(w) ?? 0) + e.amount);
  }
  const out: WeekPoint[] = [];
  for (let d = first; d <= last; d = addDays(d, 7)) out.push({ date: d, value: by.has(d) ? by.get(d)! : null, good: by.has(d), special: isSpecial(d) });
  return out;
}

export interface ForecastView {
  measure: 'attendance' | 'income';
  /** Added up over the branches that have enough history. */
  points: ForecastPoint[];
  /** Recent actual weeks, for the chart, added up over the same branches. */
  recent: { date: string; value: number | null }[];
  included: string[];
  left: { name: string; reason: string }[];
  ok: boolean;
  reason?: string;
}

/**
 * Forecast for the branches in view: each branch on its own history, then added up. A branch
 * without 52 good weeks is left out and named, never filled in.
 */
export function forecastFor(ctx: Ctx, branches: BranchId[], measure: 'attendance' | 'income'): ForecastView {
  const scopes: LedgerId[] = measure === 'income' && ctx.filters.branch === 'all' && ctx.viewer.churchWide ? [...branches, 'hq'] : branches;
  const runs = scopes.map((b) => {
    const weeks = measure === 'attendance' ? weeklyAttendance(ctx, b as BranchId) : weeklyIncome(ctx, b);
    return { b, weeks, f: forecast(weeks) as Forecast };
  });
  const ok = runs.filter((r) => r.f.ok);
  const name = (b: LedgerId) => (b === 'hq' ? 'HQ Central' : scopeName(b as BranchId));
  const left = runs.filter((r) => !r.f.ok).map((r) => ({ name: name(r.b), reason: r.f.ok ? '' : r.f.reason }));
  if (!ok.length) return { measure, points: [], recent: [], included: [], left, ok: false, reason: runs.length === 1 && !runs[0].f.ok ? runs[0].f.reason : 'Not enough history in any branch in view.' };
  const points = new Map<string, ForecastPoint>();
  for (const r of ok)
    if (r.f.ok)
      for (const p of r.f.points) {
        const t = points.get(p.date) ?? { date: p.date, low: 0, mid: 0, high: 0 };
        points.set(p.date, { date: p.date, low: t.low + p.low, mid: t.mid + p.mid, high: t.high + p.high });
      }
  const recent = new Map<string, number | null>();
  const from = addDays(ctx.idx.ds.today, -7 * 26);
  for (const r of ok)
    for (const w of r.weeks.filter((x) => x.date >= from)) {
      const had = recent.get(w.date);
      // A week missing in any included branch is a gap in the line, never a smaller number.
      recent.set(w.date, w.value === null || had === null ? null : (had ?? 0) + w.value);
    }
  const pts = [...points.values()].sort((a, b) => a.date.localeCompare(b.date));
  return { measure, points: pts, recent: [...recent].map(([date, value]) => ({ date, value })).sort((a, b) => a.date.localeCompare(b.date)), included: ok.map((r) => name(r.b)), left, ok: pts.length > 0 };
}

/* ---------------- service times ---------------- */

export function timingsIn(ctx: Ctx, p: Period, branches: BranchId[]): Timing[] {
  return sessionsIn(ctx.idx, branches, p.from, p.to, 'sunday')
    .map(timingOf)
    .filter((t): t is Timing => !!t);
}

export const startedOnTime = (t: Timing) => t.startDelay <= START_GRACE;
export const endedOnTime = (t: Timing) => t.endDelay <= END_GRACE;

/** Sunday services that started within 5 minutes of the planned time. Special services are judged too: they have their own plan. */
export function onTime(ctx: Ctx, p: Period, branches: BranchId[]): Raw {
  const ts = timingsIn(ctx, p, branches);
  if (!ts.length) return none('not-recorded', 'The service log is kept from July 2026 for Sunday services.');
  const r = rate(ts.filter(startedOnTime).length, ts.length, false);
  return { state: r.state, value: r.value, num: r.num, den: r.den, display: r.display, note: `${ts.filter(endedOnTime).length} of ${ts.length} ended within ${END_GRACE} minutes of the planned end.` };
}

export interface SegmentRow {
  name: string;
  services: number;
  planned: number;
  actual: number;
  over: number;
}

/** Average planned and actual minutes for each part of the service. */
export function segmentRows(ts: Timing[]): SegmentRow[] {
  const names = [...new Set(ts.flatMap((t) => t.segments.map((s) => s.name)))];
  return names.map((name) => {
    const xs = ts.flatMap((t) => t.segments.filter((s) => s.name === name));
    const planned = xs.reduce((n, s) => n + s.planned, 0) / xs.length;
    const actual = xs.reduce((n, s) => n + s.actual, 0) / xs.length;
    return { name, services: xs.length, planned, actual, over: xs.filter((s) => s.actual > s.planned).length };
  });
}
