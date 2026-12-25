import { FinanceEntry, Reconciliation, Transfer, WeeklyReport } from '../data/financeData';
import { WithAccess } from '../settings/access';
import { ActivityRule } from '../settings/processes';
import { BranchId } from '../settings/types';
import { Viewer } from './access';
import { AGE_OPTIONS, Filters } from './filters';
import { branchOn, memberOn } from './generate';
import { Completeness, MetricState, STATE_TEXT, fmtCount } from './rules';
import { activityOn, ageOn, Index } from './summaries';
import { APerson, ASession } from './types';

/** What every calculation receives: data, the viewer's access, the filters and Settings. */

export interface AnalyticsSettings {
  /** Target values keyed by Settings key, as entered (percent targets are 0 to 100). */
  targets: Record<string, number | undefined>;
  activity: ActivityRule;
  /** Settings > People: pairs scoring at least this are possible duplicates. */
  duplicateThreshold?: number;
  /** Missed Sundays in a row before a member is an absentee (Settings > Attendance). */
  absentWorship: number;
  /** Days in a pathway stage before someone counts as stalled (Settings > Pathway), keyed by stage. */
  stall: Record<string, number>;
}

export interface FinanceInput {
  entries: FinanceEntry[];
  reports: WeeklyReport[];
  /** Optional so older callers keep working; the seed data is used when left out. */
  transfers?: Transfer[];
  reconciliations?: Record<string, Reconciliation>;
}

export interface Ctx {
  idx: Index;
  state: WithAccess;
  viewer: Viewer;
  filters: Filters;
  settings: AnalyticsSettings;
  finance?: FinanceInput;
}

export interface Raw {
  state: MetricState;
  value: number | null;
  num?: number;
  den?: number;
  display: string;
  note?: string;
  completeness?: Completeness;
}

export const none = (state: MetricState, note?: string): Raw => ({ state, value: null, display: STATE_TEXT[state as Exclude<MetricState, 'ok'>] ?? '', note });
export const count = (n: number, unitWord = ''): Raw => ({ state: 'ok', value: n, display: `${fmtCount(n)}${unitWord ? ` ${unitWord}` : ''}` });

/** Gender, age and category filters, using the person's facts on that date. */
export function personMatches(p: APerson, f: Filters, date: string): boolean {
  if (f.gender !== 'all' && p.gender !== f.gender) return false;
  if (f.age !== 'all') {
    const band = AGE_OPTIONS.find((a) => a.id === f.age)!;
    const age = ageOn(p.dob, date);
    if (age < band.min || age > band.max) return false;
  }
  if (f.category === 'member' && !memberOn(p, date)) return false;
  if (f.category === 'visitor' && memberOn(p, date)) return false;
  return true;
}

export const peopleFiltered = (f: Filters) => f.gender !== 'all' || f.age !== 'all' || f.category !== 'all';

/** People checked in by name at a session, after the person filters. */
export function namedPresent(ctx: Ctx, s: ASession): number[] {
  const list = Array.from(s.present);
  return peopleFiltered(ctx.filters) ? list.filter((i) => personMatches(ctx.idx.ds.people[i], ctx.filters, s.date)) : list;
}

/** One session's attendance: people by name, or the headcount. Never both. Headcounts drop out under person filters. */
export const attendanceOf = (ctx: Ctx, s: ASession) => (s.mode === 'headcount' ? (peopleFiltered(ctx.filters) ? 0 : s.headcount) : namedPresent(ctx, s).length);

/** Members on a day in these branches, after the people filters and the status filter. */
export function membersOn(ctx: Ctx, date: string, branches: BranchId[]) {
  const set = new Set(branches);
  const statusFilter = ctx.filters.status;
  const status = statusFilter !== 'all' ? activityOn(ctx.idx, date, ctx.settings.activity) : null;
  return ctx.idx.ds.people.filter((p) => memberOn(p, date) && set.has(branchOn(p, date)) && personMatches(p, ctx.filters, date) && (!status || status.get(p.i) === statusFilter));
}
