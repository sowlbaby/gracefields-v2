/**
 * Daily Word Phase 7, M8: insights from totals only.
 * Every figure under 5 people is hidden, by branch and by group too. No names, no "not reading" list, no export of individuals.
 * This file never reads a member's own reading data; the totals come from counted, nameless events.
 */

export const MIN_PEOPLE = 5;

/** A figure as it may be shown: a number, or hidden because fewer than 5 people are behind it. */
export type Shown = number | null;
export const hide = (n: number): Shown => (n < MIN_PEOPLE ? null : n);

/** A percentage, hidden when its base is under 5 people. */
export const pct = (part: number, base: number): Shown => (base < MIN_PEOPLE ? null : Math.round((part / base) * 100));

/** Nameless daily totals for one branch or group. SERVER: counted by a job, never from per-person rows. */
export interface DayTotals {
  date: string;
  branchId: string;
  groupId?: string;
  opened: number;
  finished: number;
  listened: number;
  saved: number;
  shared: number;
  /** People who opened, by hour of the day (0 to 23). */
  byHour: number[];
  language: { en: number; tw: number };
  /** The devotional's length that day, and how many finished it. */
  words: number;
}

export interface PlanTotals {
  planId: string;
  name: string;
  starts: number;
  active: number;
  /** How many stopped in each part of the plan. */
  stoppedAt: { label: string; n: number }[];
}

export interface Scope {
  branchId?: string;
  groupId?: string;
}

export interface Insights {
  opened: Shown;
  finished: Shown;
  finishRate: Shown;
  listened: Shown;
  saved: Shown;
  shared: Shown;
  activeReaders: Shown;
  bestHour: number | null;
  byHour: Shown[];
  language: { en: Shown; tw: Shown };
  planStarts: { name: string; starts: Shown; active: Shown }[];
  whereStop: { plan: string; label: string; n: Shown }[];
  /** Finish rate for short and long devotionals. */
  length: { short: Shown; long: Shown };
}

const EMPTY_INSIGHTS: Insights = {
  opened: null, finished: null, finishRate: null, listened: null, saved: null, shared: null, activeReaders: null, bestHour: null,
  byHour: Array.from({ length: 24 }, () => null), language: { en: null, tw: null }, planStarts: [], whereStop: [], length: { short: null, long: null },
};

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

export function insightsFor(days: DayTotals[], plans: PlanTotals[], scope: Scope): Insights {
  const rows = days.filter((d) => (!scope.branchId || d.branchId === scope.branchId) && (scope.groupId ? d.groupId === scope.groupId : !d.groupId));
  const opened = sum(rows.map((d) => d.opened));
  const finished = sum(rows.map((d) => d.finished));
  const byHourRaw = Array.from({ length: 24 }, (_, h) => sum(rows.map((d) => d.byHour[h] ?? 0)));
  const peak = Math.max(...byHourRaw);
  const short = rows.filter((d) => d.words < 300);
  const long = rows.filter((d) => d.words > 400);
  // A reader is someone who opened on any day; the busiest day stands in for that without counting people twice.
  const active = Math.max(0, ...rows.map((d) => d.opened));
  const planRows = scope.groupId ? [] : plans;
  // The rule is about people, not clicks: 3 people opening for 14 days must not show as 42. Too few people hides everything.
  if (active < MIN_PEOPLE) return EMPTY_INSIGHTS;
  return {
    opened: hide(opened),
    finished: hide(finished),
    finishRate: pct(finished, opened),
    listened: hide(sum(rows.map((d) => d.listened))),
    saved: hide(sum(rows.map((d) => d.saved))),
    shared: hide(sum(rows.map((d) => d.shared))),
    activeReaders: hide(active),
    bestHour: peak >= MIN_PEOPLE ? byHourRaw.indexOf(peak) : null,
    byHour: byHourRaw.map(hide),
    language: { en: hide(sum(rows.map((d) => d.language.en))), tw: hide(sum(rows.map((d) => d.language.tw))) },
    planStarts: planRows.map((p) => ({ name: p.name, starts: hide(p.starts), active: hide(p.active) })),
    whereStop: planRows.flatMap((p) => p.stoppedAt.map((s) => ({ plan: p.name, label: s.label, n: hide(s.n) }))),
    length: { short: pct(sum(short.map((d) => d.finished)), sum(short.map((d) => d.opened))), long: pct(sum(long.map((d) => d.finished)), sum(long.map((d) => d.opened))) },
  };
}

const hourLabel = (h: number) => `${((h + 11) % 12) + 1} ${h < 12 ? 'AM' : 'PM'}`;

/** Plain sentences about the content, never about people. */
export function explain(i: Insights): string[] {
  const out: string[] = [];
  if (i.length.short !== null && i.length.long !== null) {
    out.push(i.length.short > i.length.long
      ? `Readers finish short devotionals more often. Under 300 words: ${i.length.short}%. Over 400 words: ${i.length.long}%.`
      : `Length makes little difference to finishing. Under 300 words: ${i.length.short}%. Over 400 words: ${i.length.long}%.`);
  }
  if (i.bestHour !== null) out.push(`Most people open Today's Word around ${hourLabel(i.bestHour)}. Publishing at 4:00 AM keeps it ready before then.`);
  const stop = i.whereStop.filter((w) => w.n !== null).sort((a, b) => (b.n ?? 0) - (a.n ?? 0))[0];
  if (stop) out.push(`In ${stop.plan}, most readers who stop do so in ${stop.label}. A short note or an easier passage there may help.`);
  if (!out.length) out.push('Not enough readers yet to say anything without risking someone being recognised.');
  return out;
}

const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 11);

/** SAMPLE totals for the last 14 days: a busy branch, a quieter one, and a small group whose figures stay hidden. */
export function sampleTotals(today: string): { days: DayTotals[]; plans: PlanTotals[] } {
  const days: DayTotals[] = [];
  const base = new Date(`${today}T12:00:00Z`).getTime();
  const units: { branchId: string; groupId?: string; size: number }[] = [
    { branchId: 'ahodwo', size: 180 },
    { branchId: 'branch-1', size: 40 },
    { branchId: 'ahodwo', groupId: 'grp-ayeduase', size: 3 },
    { branchId: 'ahodwo', groupId: 'grp-youth', size: 14 },
  ];
  for (let i = 13; i >= 0; i--) {
    const date = new Date(base - i * 864e5).toISOString().slice(0, 10);
    // Short, middle and long devotionals in turn, so length can be compared.
    const words = [260, 350, 450][i % 3];
    for (const u of units) {
      const r = hash(`${date}|${u.branchId}|${u.groupId ?? ''}`);
      const opened = Math.round(u.size * (0.55 + (r % 30) / 100));
      const finishShare = words < 300 ? 0.71 : words > 400 ? 0.48 : 0.6;
      const finished = Math.round(opened * finishShare);
      const byHour = Array.from({ length: 24 }, (_, h) => {
        const w = h === 5 ? 0.32 : h === 6 ? 0.22 : h === 12 ? 0.12 : h === 20 ? 0.18 : h === 21 ? 0.08 : h >= 7 && h <= 22 ? 0.0063 : 0;
        return Math.round(opened * w);
      });
      days.push({ date, branchId: u.branchId, groupId: u.groupId, opened, finished, listened: 0, saved: Math.round(opened * 0.08), shared: Math.round(opened * 0.05), byHour, language: { en: opened, tw: 0 }, words });
    }
  }
  const plans: PlanTotals[] = [
    { planId: 'plan-year', name: 'Whole Bible in a year', starts: 64, active: 41, stoppedAt: [{ label: 'the first week', n: 6 }, { label: 'Leviticus', n: 11 }, { label: 'Numbers', n: 4 }] },
    { planId: 'plan-nt', name: 'New Testament', starts: 38, active: 30, stoppedAt: [{ label: 'the first week', n: 3 }, { label: 'Romans', n: 5 }] },
    { planId: 'plan-gospels', name: 'The Gospels', starts: 22, active: 19, stoppedAt: [{ label: 'Mark', n: 2 }] },
    { planId: 'plan-wisdom', name: 'Psalms and Proverbs', starts: 4, active: 3, stoppedAt: [] },
  ];
  return { days, plans };
}
