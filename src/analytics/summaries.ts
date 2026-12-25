import { ActivityRule, statusFromFacts } from '../settings/processes';
import { BRANCH_IDS } from '../settings/branches';
import { BranchId } from '../settings/types';
import { branchOn, memberOn } from './generate';
import { addDays, dayNumber } from './time';
import { ASession, Dataset, ServiceType } from './types';

/**
 * Daily summary tables built once from the records, so pages do not re-scan every check in.
 * When a late entry or correction changes a day, only that day is rebuilt (`rebuildDays`).
 */

export interface TypeSummary {
  scheduled: number;
  recorded: number;
  /** People checked in by name. */
  individual: number;
  headcount: number;
  firstTimers: number;
}

export interface DaySummary {
  date: string;
  branchId: BranchId;
  byType: Partial<Record<ServiceType, TypeSummary>>;
  /** Different people that day across all services: Bible study and main service count once. */
  uniquePeople: number;
}

export interface Index {
  ds: Dataset;
  sessionsByBranch: Map<BranchId, ASession[]>;
  /** Keyed `${date}|${branchId}`. */
  days: Map<string, DaySummary>;
  /** Dates of Sunday services recorded by name, per branch, sorted. Used for the activity rule. */
  namedSundays: Map<BranchId, string[]>;
  activityCache: Map<string, Map<number, ActivityStatus>>;
}

export type ActivityStatus = 'Active' | 'At risk' | 'Inactive' | 'Exempt';

const dayKey = (date: string, b: BranchId) => `${date}|${b}`;

function summariseDay(sessions: ASession[], date: string, branchId: BranchId): DaySummary {
  const byType: DaySummary['byType'] = {};
  const people = new Set<number>();
  for (const s of sessions) {
    const t = (byType[s.type] ??= { scheduled: 0, recorded: 0, individual: 0, headcount: 0, firstTimers: 0 });
    t.scheduled++;
    if (!s.recorded) continue;
    t.recorded++;
    t.individual += s.present.length;
    t.headcount += s.headcount;
    t.firstTimers += s.firstTimers;
    s.present.forEach((i) => people.add(i));
  }
  return { date, branchId, byType, uniquePeople: people.size };
}

export function buildIndex(ds: Dataset): Index {
  const sessionsByBranch = new Map<BranchId, ASession[]>(BRANCH_IDS.map((b) => [b as BranchId, []]));
  for (const s of ds.sessions) sessionsByBranch.get(s.branchId)!.push(s);
  sessionsByBranch.forEach((list) => list.sort((a, b) => a.date.localeCompare(b.date)));
  const idx: Index = { ds, sessionsByBranch, days: new Map(), namedSundays: new Map(), activityCache: new Map() };
  rebuildDays(idx, [...new Set(ds.sessions.map((s) => dayKey(s.date, s.branchId)))]);
  sessionsByBranch.forEach((list, b) => idx.namedSundays.set(b, list.filter((s) => s.type === 'sunday' && s.recorded && s.mode === 'individual').map((s) => s.date)));
  return idx;
}

/** Rebuild the summaries for some days, after a late entry or a correction. */
export function rebuildDays(idx: Index, keys: string[]) {
  const wanted = new Set(keys);
  const byKey = new Map<string, ASession[]>();
  for (const key of wanted) {
    const b = key.split('|')[1] as BranchId;
    if (byKey.has(key)) continue;
    // One pass per branch collects every wanted day in it.
    for (const s of idx.sessionsByBranch.get(b) ?? []) {
      const k = dayKey(s.date, b);
      if (!wanted.has(k)) continue;
      const list = byKey.get(k);
      if (list) list.push(s);
      else byKey.set(k, [s]);
    }
    if (!byKey.has(key)) byKey.set(key, []);
  }
  for (const [key, sessions] of byKey) {
    const [date, b] = key.split('|') as [string, BranchId];
    if (sessions.length) idx.days.set(key, summariseDay(sessions, date, b));
    else idx.days.delete(key);
  }
  idx.activityCache.clear();
}

/** Sessions for some branches between two dates (inclusive). */
export function sessionsIn(idx: Index, branches: BranchId[], from: string, to: string, type?: ServiceType | 'all'): ASession[] {
  const out: ASession[] = [];
  for (const b of branches) for (const s of idx.sessionsByBranch.get(b) ?? []) if (s.date >= from && s.date <= to && (!type || type === 'all' || s.type === type)) out.push(s);
  return out;
}

const countBetween = (dates: string[], from: string, to: string) => {
  let n = 0;
  for (const d of dates) if (d > from && d <= to) n++;
  return n;
};

/**
 * Activity status of every member on a date, using the rule from Settings and the branch the
 * person belonged to on that date.
 */
export function activityOn(idx: Index, date: string, rule: ActivityRule): Map<number, ActivityStatus> {
  const key = `${date}|${JSON.stringify(rule)}`;
  const hit = idx.activityCache.get(key);
  if (hit) return hit;
  const from = addDays(date, -Math.round(rule.statusMonths * 30.44));
  const attended = new Map<number, number>();
  for (const [, list] of idx.sessionsByBranch) {
    for (const s of list) {
      if (s.type !== 'sunday' || !s.recorded || s.mode !== 'individual' || s.date <= from || s.date > date) continue;
      s.present.forEach((i) => attended.set(i, (attended.get(i) ?? 0) + 1));
    }
  }
  const out = new Map<number, ActivityStatus>();
  for (const p of idx.ds.people) {
    if (!memberOn(p, date)) continue;
    if (p.exempt) {
      out.set(p.i, 'Exempt');
      continue;
    }
    const b = branchOn(p, date);
    const since = p.member.find((s) => s.from <= date && (!s.to || date <= s.to))!.from;
    const start = since > from ? addDays(since, -1) : from;
    const eligible = countBetween(idx.namedSundays.get(b) ?? [], start, date);
    // Someone who joined after the last recorded Sunday has nothing to judge yet.
    const pct = eligible ? ((attended.get(p.i) ?? 0) / eligible) * 100 : 100;
    out.set(p.i, statusFromFacts({ attendance: pct, tithe: p.tithes, department: p.inDepartment }, rule));
  }
  idx.activityCache.set(key, out);
  return out;
}

/** Age in whole years on a date. */
export const ageOn = (dob: string, date: string) => Math.floor((dayNumber(date) - dayNumber(dob)) / 365.25);
