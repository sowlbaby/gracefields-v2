import { BRANCH_IDS } from '../settings/branches';
import { BranchId } from '../settings/types';
import { addDays, addMonths, DATA_START, daysBetween, fmtDay, fmtShortDay, monthEnd, TODAY, weekday } from './time';
import { ServiceType } from './types';

export type PeriodId =
  | 'last-week'
  | 'last-4-weeks'
  | 'last-12-weeks'
  | 'this-month'
  | 'last-month'
  | 'this-quarter'
  | 'this-year'
  | 'last-52-weeks'
  | 'all-history'
  | 'custom';

export type CompareId = 'previous' | 'last-year' | 'target' | 'none';
export type PersonStatus = 'Active' | 'At risk' | 'Inactive';

export interface Filters {
  period: PeriodId;
  from?: string;
  to?: string;
  branch: 'all' | BranchId;
  compare: CompareId;
  service: 'all' | ServiceType;
  group: 'all' | 'Homecell' | 'Department' | 'Prayer';
  category: 'all' | 'member' | 'visitor';
  status: 'all' | PersonStatus;
  gender: 'all' | 'M' | 'F';
  age: 'all' | 'child' | 'teen' | 'youth' | 'young-adult' | 'adult' | 'senior';
}

export const DEFAULT_FILTERS: Filters = {
  period: 'last-12-weeks',
  branch: 'all',
  compare: 'previous',
  service: 'all',
  group: 'all',
  category: 'all',
  status: 'all',
  gender: 'all',
  age: 'all',
};

export const PERIOD_OPTIONS: { id: PeriodId; label: string }[] = [
  { id: 'last-week', label: 'Last week' },
  { id: 'last-4-weeks', label: 'Last 4 weeks' },
  { id: 'last-12-weeks', label: 'Last 12 weeks' },
  { id: 'this-month', label: 'This month' },
  { id: 'last-month', label: 'Last month' },
  { id: 'this-quarter', label: 'This quarter' },
  { id: 'this-year', label: 'This year' },
  { id: 'last-52-weeks', label: 'Last 52 weeks' },
  { id: 'all-history', label: 'All 18 months' },
  { id: 'custom', label: 'Custom dates' },
];

export const COMPARE_OPTIONS: { id: CompareId; label: string }[] = [
  { id: 'previous', label: 'Previous period' },
  { id: 'last-year', label: 'Same period last year' },
  { id: 'target', label: 'Target' },
  { id: 'none', label: 'No comparison' },
];

export const AGE_OPTIONS: { id: Filters['age']; label: string; min: number; max: number }[] = [
  { id: 'child', label: 'Children (0 to 12)', min: 0, max: 12 },
  { id: 'teen', label: 'Teens (13 to 17)', min: 13, max: 17 },
  { id: 'youth', label: 'Youth (18 to 24)', min: 18, max: 24 },
  { id: 'young-adult', label: 'Young adults (25 to 34)', min: 25, max: 34 },
  { id: 'adult', label: 'Adults (35 to 59)', min: 35, max: 59 },
  { id: 'senior', label: 'Seniors (60 and over)', min: 60, max: 200 },
];

const KEYS: (keyof Filters)[] = ['period', 'from', 'to', 'branch', 'compare', 'service', 'group', 'category', 'status', 'gender', 'age'];
const ISO = /^\d{4}-\d{2}-\d{2}$/;

const ALLOWED: Partial<Record<keyof Filters, readonly string[]>> = {
  period: PERIOD_OPTIONS.map((p) => p.id),
  branch: ['all', ...BRANCH_IDS],
  compare: COMPARE_OPTIONS.map((c) => c.id),
  service: ['all', 'sunday', 'bible-study', 'midweek', 'special'],
  group: ['all', 'Homecell', 'Department', 'Prayer'],
  category: ['all', 'member', 'visitor'],
  status: ['all', 'Active', 'At risk', 'Inactive'],
  gender: ['all', 'M', 'F'],
  age: ['all', ...AGE_OPTIONS.map((a) => a.id)],
};

/** Filters live in the page address, so they survive tab changes, reloads and shared links. Unknown values fall back to the default. */
export function parseFilters(search: string | URLSearchParams): Filters {
  const q = typeof search === 'string' ? new URLSearchParams(search) : search;
  const f: Filters = { ...DEFAULT_FILTERS };
  for (const k of KEYS) {
    const v = q.get(k);
    if (v === null) continue;
    if (k === 'from' || k === 'to') {
      if (ISO.test(v)) f[k] = v;
    } else if (ALLOWED[k]?.includes(v)) (f as unknown as Record<string, string>)[k] = v;
  }
  if (f.period === 'custom' && !(f.from && f.to && f.from <= f.to)) f.period = DEFAULT_FILTERS.period;
  return f;
}

export function filtersToSearch(f: Filters): string {
  const q = new URLSearchParams();
  for (const k of KEYS) {
    const v = f[k];
    if (v === undefined || ((k === 'from' || k === 'to') && f.period !== 'custom')) continue;
    if (v !== DEFAULT_FILTERS[k]) q.set(k, String(v));
  }
  const s = q.toString();
  return s ? `?${s}` : '';
}

export interface Period {
  from: string;
  to: string;
  label: string;
  /** The period has not finished: figures are "so far". */
  soFar: boolean;
  /** Week-aligned periods compare by whole weeks. */
  weeks: number | null;
}

const lastSunday = (today: string) => addDays(today, -weekday(today));

function span(from: string, to: string, today: string, weeks: number | null, label?: string): Period {
  const soFar = to > today;
  const end = soFar ? today : to;
  return { from, to: end, soFar, weeks, label: label ?? `${fmtShortDay(from)} to ${fmtDay(end)}${soFar ? ' (so far)' : ''}` };
}

export function resolvePeriod(f: Pick<Filters, 'period' | 'from' | 'to'>, today = TODAY): Period {
  const sun = lastSunday(today);
  const month = today.slice(0, 7);
  switch (f.period) {
    case 'last-week':
      return span(addDays(sun, -6), sun, today, 1);
    case 'last-4-weeks':
      return span(addDays(sun, -27), sun, today, 4);
    case 'last-12-weeks':
      return span(addDays(sun, -83), sun, today, 12);
    case 'last-52-weeks':
      return span(addDays(sun, -363), sun, today, 52);
    case 'this-month':
      return span(`${month}-01`, monthEnd(month), today, null);
    case 'last-month': {
      const m = addMonths(month, -1);
      return span(`${m}-01`, monthEnd(m), today, null);
    }
    case 'this-quarter': {
      const q = addMonths(`${today.slice(0, 4)}-01`, Math.floor((+today.slice(5, 7) - 1) / 3) * 3);
      return span(`${q}-01`, monthEnd(addMonths(q, 2)), today, null);
    }
    case 'this-year':
      return span(`${today.slice(0, 4)}-01-01`, `${today.slice(0, 4)}-12-31`, today, null);
    case 'all-history':
      return span(DATA_START, today, today, null);
    case 'custom':
      return span(f.from!, f.to!, today, null);
  }
}

/**
 * The period to compare with, like for like. Week periods shift by whole weeks so Sundays line
 * up with Sundays; month periods use the same days of the earlier month; an unfinished period
 * is compared with the same number of days.
 */
export function comparePeriod(p: Period, compare: CompareId): Period | null {
  if (compare === 'none' || compare === 'target') return null;
  const days = daysBetween(p.from, p.to) + 1;
  if (compare === 'last-year') {
    // 52 weeks back keeps the weekday: the first Sunday lines up with the first Sunday.
    const from = addDays(p.from, -364);
    const to = addDays(p.to, -364);
    return { from, to, soFar: false, weeks: p.weeks, label: `${fmtShortDay(from)} to ${fmtDay(to)}` };
  }
  if (p.weeks) {
    const from = addDays(p.from, -7 * p.weeks);
    const to = addDays(p.from, -1);
    return { from, to, soFar: false, weeks: p.weeks, label: `${fmtShortDay(from)} to ${fmtDay(to)}` };
  }
  // Month based: the matching days of the month(s) before.
  const months = Math.max(1, Math.round(days / 30));
  const startMonth = addMonths(p.from.slice(0, 7), -months);
  const from = `${startMonth}-${p.from.slice(8, 10)}`;
  const to = addDays(from, days - 1);
  return { from, to, soFar: false, weeks: null, label: `${fmtShortDay(from)} to ${fmtDay(to)}` };
}

/** True when a period starts before the sample data does. */
export const beforeData = (p: Period) => p.from < DATA_START;
