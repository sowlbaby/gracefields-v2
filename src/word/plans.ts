import { CANON, chapterIdOf, parseStandardRef } from './canon';
import { addDaysIso, ApprovalDecisionRecord, hasExternalApproval, WordMgmtState } from './management';

/**
 * Bible reading plans (Daily Word Phase 4). Pure functions so the Part 8 checks can run in tests:
 * every chapter exactly once, rest days, 29 February, missed days without a backlog, offline sync.
 */

/** everyday: a reading every day. rest: 6 days a week and 1 catch up day. weekdays: Monday to Friday. */
export type PlanForm = 'everyday' | 'rest' | 'weekdays';

export const FORM_LABEL: Record<PlanForm, string> = {
  everyday: 'Every day',
  rest: 'With rest days',
  weekdays: 'Weekdays',
};

export type BuiltinPlan = 'year' | 'two-years' | 'nt' | 'gospels' | 'psalms-proverbs';

export interface ReadingPlan {
  id: string;
  name: string;
  purpose: string;
  /** Written and approved by the church. */
  intro: string;
  /** Honest reading time shown to members. */
  readingTime: string;
  /** Forms the member may choose from. The first is the default. */
  forms: PlanForm[];
  builtin?: BuiltinPlan;
  /** Church plans keep their own days: each day is a list of standard chapter codes. */
  days?: string[][];
  /** Shared dates for "With the church". */
  churchStart: string;
  createdBy: string;
  status: 'Draft' | 'Needs approval' | 'Published';
  approvals: ApprovalDecisionRecord[];
  /** Publishing locks a version. Existing readers keep the days they started with. */
  version: number;
}

/* ---------------- Chapters and balance ---------------- */

export function allChapters(filter: (code: string) => boolean = () => true): string[] {
  return CANON.filter((b) => filter(b.code)).flatMap((b) => Array.from({ length: b.chapters }, (_, i) => chapterIdOf(b.code, i + 1)));
}

const GOSPELS = ['MAT', 'MRK', 'LUK', 'JHN'];
const WISDOM = ['PSA', 'PRO'];
const NT_CODES = new Set(CANON.filter((b) => b.testament === 'NT').map((b) => b.code));
const bookOf = (chapterId: string) => chapterId.split('.')[0];

/** Words per chapter. Uses the imported Bible text when it is there; until then every chapter counts the same. */
export type Weigh = (chapterId: string) => number;
export const evenWeight: Weigh = () => 1;

/**
 * Splits chapters, in order, into `n` days with sums as even as possible. Chapters stay in order,
 * so a book is read straight through. With fewer chapters than days, they are spread evenly.
 */
export function splitInOrder(chapters: string[], n: number, weigh: Weigh = evenWeight): string[][] {
  const out: string[][] = Array.from({ length: n }, () => []);
  if (chapters.length <= n) {
    chapters.forEach((c, i) => out[Math.floor((i * n) / chapters.length)].push(c));
    return out;
  }
  let remaining = chapters.reduce((s, c) => s + weigh(c), 0);
  let i = 0;
  for (let day = 0; day < n; day++) {
    const daysLeft = n - day;
    const target = remaining / daysLeft;
    let sum = 0;
    // Each day takes at least one chapter, and leaves at least one for each day after it.
    while (i < chapters.length && chapters.length - i > daysLeft - 1) {
      const w = weigh(chapters[i]);
      if (out[day].length && sum + w / 2 > target) break;
      out[day].push(chapters[i]);
      sum += w;
      i++;
    }
    remaining -= sum;
  }
  while (i < chapters.length) out[n - 1].push(chapters[i++]);
  return out;
}

/** Reading days in a plan of this form: 365 every day, 312 with rest days (52 weeks of 6). */
export function readingDaysFor(form: PlanForm, weeks = 52): number {
  return form === 'everyday' ? 365 : form === 'rest' ? weeks * 6 : weeks * 5;
}

/** Old Testament, New Testament, and Psalms or Proverbs each day, so nobody gets stuck in one difficult book. */
export function wholeBibleYear(form: PlanForm, weigh: Weigh = evenWeight): string[][] {
  const n = readingDaysFor(form);
  const ot = splitInOrder(allChapters((c) => !NT_CODES.has(c) && !WISDOM.includes(c)), n, weigh);
  const nt = splitInOrder(allChapters((c) => NT_CODES.has(c)), n, weigh);
  const wis = splitInOrder(allChapters((c) => WISDOM.includes(c)), n, weigh);
  return ot.map((d, i) => [...d, ...nt[i], ...wis[i]]);
}

export function daysOfBuiltin(kind: BuiltinPlan, form: PlanForm, weigh: Weigh = evenWeight): string[][] {
  switch (kind) {
    case 'year':
      return wholeBibleYear(form, weigh);
    case 'two-years':
      return splitInOrder(allChapters(), form === 'everyday' ? 730 : 624, weigh);
    case 'nt':
      return allChapters((c) => NT_CODES.has(c)).map((c) => [c]);
    case 'gospels':
      return allChapters((c) => GOSPELS.includes(c)).map((c) => [c]);
    case 'psalms-proverbs':
      return allChapters((c) => WISDOM.includes(c)).map((c) => [c]);
  }
}

export function planDays(plan: ReadingPlan, form: PlanForm, weigh: Weigh = evenWeight): string[][] {
  return plan.builtin ? daysOfBuiltin(plan.builtin, form, weigh) : (plan.days ?? []);
}

/* ---------------- M6 automatic checks ---------------- */

export interface PlanCheck {
  missing: string[];
  repeated: string[];
  wrongRefs: string[];
  emptyDays: number[];
  longDays: number[];
  ok: boolean;
}

/** `whole`: the plan claims to cover the whole Bible, so every chapter must appear. */
export function checkPlan(days: string[][], whole: boolean, maxChaptersPerDay = 6): PlanCheck {
  const seen = new Map<string, number>();
  const wrongRefs: string[] = [];
  const emptyDays: number[] = [];
  const longDays: number[] = [];
  days.forEach((d, i) => {
    if (!d.length) emptyDays.push(i + 1);
    if (d.length > maxChaptersPerDay) longDays.push(i + 1);
    for (const c of d) {
      const p = parseStandardRef(c);
      if (!p || p.verse !== undefined) wrongRefs.push(c);
      else seen.set(c, (seen.get(c) ?? 0) + 1);
    }
  });
  const repeated = [...seen].filter(([, n]) => n > 1).map(([c]) => c);
  const missing = whole ? allChapters().filter((c) => !seen.has(c)) : [];
  return { missing, repeated, wrongRefs, emptyDays, longDays, ok: !missing.length && !repeated.length && !wrongRefs.length && !emptyDays.length && !longDays.length };
}

export function coversWholeBible(plan: ReadingPlan): boolean {
  return plan.builtin === 'year' || plan.builtin === 'two-years';
}

/** Members only see plans published after a second person approved the order. */
export function isPlanLive(plan: ReadingPlan): boolean {
  return plan.status === 'Published' && hasExternalApproval({ authorId: plan.createdBy, approvals: plan.approvals });
}

/** A simple church plan: chapters from a run of books, a set number a day. */
export function sequentialDays(fromBook: string, toBook: string, perDay: number): string[][] {
  const a = CANON.findIndex((b) => b.code === fromBook);
  const z = CANON.findIndex((b) => b.code === toBook);
  if (a < 0 || z < a || perDay < 1) return [];
  const codes = new Set(CANON.slice(a, z + 1).map((b) => b.code));
  const ch = allChapters((c) => codes.has(c));
  const out: string[][] = [];
  for (let i = 0; i < ch.length; i += perDay) out.push(ch.slice(i, i + perDay));
  return out;
}

/* ---------------- Calendar ---------------- */

const isLeapDay = (iso: string) => iso.endsWith('-02-29');
const weekday = (iso: string) => new Date(`${iso}T12:00:00Z`).getUTCDay();
const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86_400_000);

/** 29 February is always a rest day. With rest days, every seventh day from the start is the catch up day. */
export function isReadingDate(date: string, start: string, form: PlanForm): boolean {
  if (date < start || isLeapDay(date)) return false;
  if (form === 'rest') return daysBetween(start, date) % 7 !== 6;
  if (form === 'weekdays') return weekday(date) >= 1 && weekday(date) <= 5;
  return true;
}

/** Reading days from `start` up to and including `date`. */
export function readingDaysUpTo(start: string, date: string, form: PlanForm): number {
  let n = 0;
  for (let d = start; d <= date; d = addDaysIso(d, 1)) if (isReadingDate(d, start, form)) n++;
  return n;
}

/** The calendar date of reading day `index` (0 based). */
export function dateOfReading(start: string, index: number, form: PlanForm): string {
  let n = -1;
  let d = start;
  for (let guard = 0; guard < 4000; guard++, d = addDaysIso(d, 1)) {
    if (isReadingDate(d, start, form) && ++n === index) return d;
  }
  return d;
}

/* ---------------- A member's plan (private) ---------------- */

export interface UserPlan {
  id: string;
  planId: string;
  name: string;
  planVersion: number;
  form: PlanForm;
  mode: 'church' | 'own';
  start: string;
  /** Reading days the plan has been moved forward by, after a pause or "Move my plan forward". */
  offset: number;
  pausedAt?: string;
  /** The days as they were when the member started, so a later plan version never changes them. */
  days: string[][];
  /** Day index -> chapters ticked. Only ever grows. */
  done: Record<number, string[]>;
  /** The day the member last answered "Welcome back", so it asks once. */
  welcomedOn?: string;
  stopped?: boolean;
  updatedAt: string;
}

export const MAX_ACTIVE_PLANS = 2;
export const activePlans = (plans: UserPlan[]) => plans.filter((p) => !p.stopped);

export function startPlan(plan: ReadingPlan, form: PlanForm, mode: 'church' | 'own', today: string, now: string, weigh: Weigh = evenWeight): UserPlan {
  return {
    id: `${plan.id}-${now}`,
    planId: plan.id,
    name: plan.name,
    planVersion: plan.version,
    form,
    mode,
    start: mode === 'church' ? plan.churchStart : today,
    offset: 0,
    days: planDays(plan, form, weigh),
    done: {},
    updatedAt: now,
  };
}

export const isDayDone = (p: UserPlan, i: number) => (p.days[i] ?? []).every((c) => p.done[i]?.includes(c));

/** "142 of 365 readings": days finished, never days missed. */
export function progressOf(p: UserPlan): { done: number; total: number } {
  return { done: p.days.filter((_, i) => isDayDone(p, i)).length, total: p.days.length };
}

export function firstUnfinished(p: UserPlan): number {
  const i = p.days.findIndex((_, k) => !isDayDone(p, k));
  return i < 0 ? p.days.length : i;
}

/** The reading day the plan has reached today, or -1 before it starts. A paused plan stays where it was paused. */
export function todayIndex(p: UserPlan, today: string): number {
  const upTo = p.pausedAt && p.pausedAt < today ? p.pausedAt : today;
  const n = readingDaysUpTo(p.start, upTo, p.form) - 1 - p.offset;
  return Math.min(n, p.days.length - 1);
}

/** Readings between where the member stopped and today. */
export function readingsBehind(p: UserPlan, today: string): number {
  return Math.max(0, todayIndex(p, today) - firstUnfinished(p));
}

/**
 * 1 or 2 missed: say nothing and open today's reading. 3 or more: one kind question, once a day,
 * with three choices. Never a list of missed days.
 */
export function needsWelcomeBack(p: UserPlan, today: string): boolean {
  return !p.stopped && !p.pausedAt && p.welcomedOn !== today && readingsBehind(p, today) >= 3;
}

export type WelcomeChoice = 'today' | 'stopped' | 'forward';
export const WELCOME_CHOICES: { id: WelcomeChoice; label: string }[] = [
  { id: 'today', label: "Today's reading" },
  { id: 'stopped', label: 'Where I stopped' },
  { id: 'forward', label: 'Move my plan forward' },
];

/** The day to open after the member's choice. Moving forward makes today the day they stopped at. */
export function chooseWelcome(p: UserPlan, choice: WelcomeChoice, today: string, now: string): { plan: UserPlan; open: number } {
  const stopped = firstUnfinished(p);
  if (choice === 'forward') {
    const moved = { ...p, offset: p.offset + (todayIndex(p, today) - stopped), mode: 'own' as const, welcomedOn: today, updatedAt: now };
    return { plan: moved, open: stopped };
  }
  return { plan: { ...p, welcomedOn: today, updatedAt: now }, open: choice === 'today' ? Math.max(0, todayIndex(p, today)) : stopped };
}

export function pausePlan(p: UserPlan, today: string, now: string): UserPlan {
  return { ...p, pausedAt: today, updatedAt: now };
}

/** Days away while paused do not count. */
export function resumePlan(p: UserPlan, today: string, now: string): UserPlan {
  if (!p.pausedAt) return p;
  const away = readingDaysUpTo(p.start, today, p.form) - readingDaysUpTo(p.start, p.pausedAt, p.form);
  return { ...p, pausedAt: undefined, offset: p.offset + Math.max(0, away), mode: 'own', updatedAt: now };
}

export function restartPlan(p: UserPlan, today: string, now: string): UserPlan {
  return { ...p, start: today, offset: 0, pausedAt: undefined, done: {}, mode: 'own', welcomedOn: undefined, updatedAt: now };
}

/** Ticking a chapter only adds. */
export function tickChapter(p: UserPlan, day: number, chapterId: string, now: string): UserPlan {
  const cur = p.done[day] ?? [];
  if (cur.includes(chapterId)) return p;
  return { ...p, done: { ...p.done, [day]: [...cur, chapterId] }, updatedAt: now };
}

export function tickDay(p: UserPlan, day: number, now: string): UserPlan {
  return (p.days[day] ?? []).reduce((acc, c) => tickChapter(acc, day, c, now), p);
}

/**
 * Two devices, or a phone back online: ticks from both are kept and counted once, so progress never
 * moves backwards. Settings (start, offset, pause) come from whichever changed last.
 */
export function mergeUserPlan(a: UserPlan, b: UserPlan): UserPlan {
  const newer = a.updatedAt >= b.updatedAt ? a : b;
  const done: Record<number, string[]> = {};
  for (const src of [a.done, b.done]) {
    for (const [k, v] of Object.entries(src)) done[Number(k)] = [...new Set([...(done[Number(k)] ?? []), ...v])];
  }
  return { ...newer, done };
}

export function mergeUserPlans(a: UserPlan[], b: UserPlan[]): UserPlan[] {
  const byId = new Map(a.map((p) => [p.id, p]));
  for (const p of b) byId.set(p.id, byId.has(p.id) ? mergeUserPlan(byId.get(p.id)!, p) : p);
  return [...byId.values()];
}

/** Chapters for today and the next `ahead` reading days, to keep on the phone for offline reading. */
export function chaptersAhead(p: UserPlan, today: string, ahead = 7): string[] {
  const from = Math.max(0, todayIndex(p, today));
  return p.days.slice(from, from + ahead + 1).flat();
}


/* ---------------- Sample plans ---------------- */

const approvedBy = (at: string): ApprovalDecisionRecord[] => [{ byId: 'u-mensah', byName: 'Rev. Daniel Mensah', at, decision: 'Approved' }];

/** The built in plans and one church plan waiting for approval. Plans saved by management replace these. */
export function samplePlans(at = '2026-12-01T09:00:00Z'): ReadingPlan[] {
  const base = { createdBy: 'u-badu', version: 1, approvals: approvedBy(at), status: 'Published' as const };
  return [
    { ...base, id: 'plan-year', builtin: 'year', name: 'Whole Bible in a year', purpose: 'Read the whole Bible in a year.', intro: 'Each day has a passage from the Old Testament, the New Testament, and Psalms or Proverbs.', readingTime: 'About 3 to 4 chapters a day, 15 to 20 minutes', forms: ['rest', 'everyday'], churchStart: '2027-01-01' },
    { ...base, id: 'plan-nt', builtin: 'nt', name: 'New Testament', purpose: 'The New Testament in a year.', intro: 'One chapter a day, Monday to Friday.', readingTime: '1 chapter a day, 5 days a week, 52 weeks', forms: ['weekdays'], churchStart: '2026-12-01' },
    { ...base, id: 'plan-gospels', builtin: 'gospels', name: 'The Gospels', purpose: 'The life of Jesus in Matthew, Mark, Luke and John.', intro: 'One chapter a day.', readingTime: '89 chapters in 90 days', forms: ['everyday'], churchStart: '2026-12-01' },
    { ...base, id: 'plan-wisdom', builtin: 'psalms-proverbs', name: 'Psalms and Proverbs', purpose: 'Prayer and wisdom for every day.', intro: 'One psalm or proverb a day.', readingTime: '1 chapter a day, 181 days', forms: ['everyday'], churchStart: '2026-12-01' },
    { ...base, id: 'plan-two-years', builtin: 'two-years', name: 'Whole Bible in 2 years', purpose: 'The whole Bible at a gentle pace.', intro: 'Genesis to Revelation in order.', readingTime: '1 to 2 chapters a day', forms: ['rest', 'everyday'], churchStart: '2027-01-01' },
    { ...base, id: 'plan-nmc', name: 'New Members: Life in Christ', purpose: 'Reading for the New Members Class. Opening it never counts as attendance.', intro: 'John, then Acts, one chapter a day.', readingTime: '1 chapter a day, 49 days', forms: ['everyday'], churchStart: '2027-01-04', days: sequentialDays('JHN', 'ACT', 1), status: 'Needs approval', approvals: [] },
  ];
}

export function plansOf(state: WordMgmtState): ReadingPlan[] {
  return state.plans ?? samplePlans();
}

/** Today's reading from the member's first running plan, for the Today page. Null when no plan is running. */
export function planReadingToday(plans: UserPlan[], today: string): { plan: UserPlan; index: number; passages: string[] } | null {
  for (const p of activePlans(plans)) {
    const index = todayIndex(p, today);
    if (p.pausedAt || index < 0) continue;
    return { plan: p, index, passages: p.days[index] ?? [] };
  }
  return null;
}

/** M6: a second person approves the order, which publishes and locks this version. The creator cannot approve. */
export function approvePlan(plan: ReadingPlan, byId: string, byName: string, now: string): { ok: true; plan: ReadingPlan } | { ok: false; error: string } {
  if (byId === plan.createdBy) return { ok: false, error: 'You created this plan, so someone else must approve it.' };
  if (plan.status !== 'Needs approval') return { ok: false, error: 'Only a plan waiting for approval can be approved.' };
  const days = plan.days ?? [];
  if (!plan.builtin && !checkPlan(days, false).ok) return { ok: false, error: 'Fix the problems the checks found first.' };
  return { ok: true, plan: { ...plan, status: 'Published', approvals: [...plan.approvals, { byId, byName, at: now, decision: 'Approved' }] } };
}
