import { BranchId } from '../settings/types';
import { attendanceOf, count, Ctx, namedPresent, none, peopleFiltered, personMatches, Raw } from './context';
import { Period } from './filters';
import { arrivedLate, branchOn, CHECK_IN_METHODS, checkInMethod, FOLLOW_UP_OUTCOMES, followUpOutcome, memberOn } from './generate';
import { completeness, fmtCount, fmtPct, rate } from './rules';
import { sessionsIn } from './summaries';
import { addDays, daysBetween, monthOf } from './time';
import { ASession, AVisitor, ServiceType, STAGES, StageId } from './types';

/**
 * Person-level calculations for Attendance (A3) and Visitors and pathway (A4).
 * Only check ins by name are used here: a headcount cannot say who came.
 */

export interface Part {
  key: string;
  label: string;
  value: number;
  /** Optional second figure, e.g. a return rate for a source. */
  rate?: ReturnType<typeof rate>;
  /** People behind the part, for "See people". */
  people?: number[];
}

/* ---------------- shared ---------------- */

/** Sunday services recorded by name, per branch, in a window. */
function namedSundays(ctx: Ctx, branches: BranchId[], from: string, to: string) {
  return sessionsIn(ctx.idx, branches, from, to, 'sunday').filter((s) => s.recorded && s.mode === 'individual');
}

/** Each person's Sunday attendances by name in a window, and the recorded Sundays at each branch. */
function sundayAttendance(ctx: Ctx, branches: BranchId[], from: string, to: string) {
  const sessions = namedSundays(ctx, branches, from, to);
  const perBranch = new Map<BranchId, number>();
  const byPerson = new Map<number, { n: number; branch: BranchId; dates: string[] }>();
  for (const s of sessions) {
    perBranch.set(s.branchId, (perBranch.get(s.branchId) ?? 0) + 1);
    for (const i of namedPresent(ctx, s)) {
      const e = byPerson.get(i);
      if (e) {
        e.n++;
        e.dates.push(s.date);
        e.branch = s.branchId;
      } else byPerson.set(i, { n: 1, branch: s.branchId, dates: [s.date] });
    }
  }
  return { sessions, perBranch, byPerson };
}

const weeksIn = (p: Period) => Math.round((daysBetween(p.from, p.to) + 1) / 7);

/* ---------------- attendance rate, regular, frequency ---------------- */

/** Present ÷ expected at Sundays recorded by name. Expected = members of that branch on the day. */
export function attendanceRate(ctx: Ctx, p: Period, branches: BranchId[]): Raw {
  const sessions = namedSundays(ctx, branches, p.from, p.to);
  if (!sessions.length) return none('not-recorded');
  const people = ctx.idx.ds.people;
  let present = 0;
  let expected = 0;
  for (const s of sessions) {
    const members = people.filter((x) => memberOn(x, s.date) && branchOn(x, s.date) === s.branchId && personMatches(x, ctx.filters, s.date));
    expected += members.length;
    const set = new Set(s.present);
    present += members.filter((m) => set.has(m.i)).length;
  }
  const r = rate(present, expected, false);
  return { ...r, note: 'No absences are marked excused in the records yet, so none are left out.' };
}

/** People at half or more of the recorded Sundays at their branch, in the 12 weeks to the period end. */
export function regularPeople(ctx: Ctx, p: Period, branches: BranchId[]): number[] {
  const { perBranch, byPerson } = sundayAttendance(ctx, branches, addDays(p.to, -83), p.to);
  return [...byPerson].filter(([, e]) => e.n >= (perBranch.get(e.branch) ?? 1) * 0.5).map(([i]) => i);
}

export function regular(ctx: Ctx, p: Period, branches: BranchId[]): Raw {
  if (!namedSundays(ctx, branches, addDays(p.to, -83), p.to).length) return none('not-recorded');
  return { ...count(regularPeople(ctx, p, branches).length, 'people'), note: 'Judged over the 12 weeks to the end of the period.' };
}

export const FREQUENCY_BANDS = [
  { key: 'weekly', label: 'Every week', min: 3.5 },
  { key: 'twice', label: '2 to 3 times a month', min: 2 },
  { key: 'monthly', label: 'About monthly', min: 1 },
  { key: 'less', label: 'Less often', min: 0 },
];

/** Different people by how often they came: attendances per 4 recorded Sundays. */
export function frequencyParts(ctx: Ctx, p: Period, branches: BranchId[]): Part[] | null {
  if (weeksIn(p) < 4) return null;
  const { perBranch, byPerson } = sundayAttendance(ctx, branches, p.from, p.to);
  const parts = FREQUENCY_BANDS.map((b) => ({ key: b.key, label: b.label, value: 0, people: [] as number[] }));
  for (const [i, e] of byPerson) {
    const per4 = (e.n / Math.max(1, perBranch.get(e.branch) ?? 1)) * 4;
    const k = FREQUENCY_BANDS.findIndex((b) => per4 >= b.min);
    parts[k].value++;
    parts[k].people.push(i);
  }
  return parts;
}

export function frequency(ctx: Ctx, p: Period, branches: BranchId[]): Raw {
  const parts = frequencyParts(ctx, p, branches);
  if (!parts) return none('too-early', 'Frequency needs at least 4 weeks.');
  const total = parts.reduce((n, x) => n + x.value, 0);
  if (!total) return none('not-recorded');
  return { state: 'ok', value: parts[0].value, num: parts[0].value, den: total, display: `${fmtCount(parts[0].value)} every week`, note: `${fmtPct(parts[0].value / total)} of ${fmtCount(total)} different people came every week.` };
}

/* ---------------- lapsed and returned ---------------- */

export const LAPSE_DAYS = 56;

/** First time, returning, returned after a lapse of 8 weeks, and lapsed (none in the last 8 weeks). */
export function lapsedParts(ctx: Ctx, p: Period, branches: BranchId[]): Part[] {
  // Look back 26 weeks before the period so returns and lapses can be seen.
  const { byPerson } = sundayAttendance(ctx, branches, addDays(p.from, -182), p.to);
  const parts: Part[] = [
    { key: 'first', label: 'First time', value: 0, people: [] },
    { key: 'returning', label: 'Returning', value: 0, people: [] },
    { key: 'returned', label: 'Back after 8 weeks away', value: 0, people: [] },
    { key: 'lapsed', label: 'Lapsed: none in 8 weeks', value: 0, people: [] },
  ];
  const add = (k: number, i: number) => {
    parts[k].value++;
    parts[k].people!.push(i);
  };
  const visitors = ctx.idx.ds.visitors;
  const people = ctx.idx.ds.people;
  for (const [i, e] of byPerson) {
    const inPeriod = e.dates.filter((d) => d >= p.from);
    const before = e.dates.filter((d) => d < p.from);
    if (inPeriod.length) {
      const v = people[i].visitor;
      if (v !== undefined && visitors[v].firstVisit >= p.from) add(0, i);
      else if (before.length && daysBetween(before[before.length - 1], inPeriod[0]) > LAPSE_DAYS) add(2, i);
      else add(1, i);
    } else if (before.length && daysBetween(before[before.length - 1], p.to) > LAPSE_DAYS) add(3, i);
  }
  return parts;
}

export function lapsed(ctx: Ctx, p: Period, branches: BranchId[]): Raw {
  if (!namedSundays(ctx, branches, p.from, p.to).length) return none('not-recorded');
  const parts = lapsedParts(ctx, p, branches);
  return { ...count(parts[3].value, 'lapsed'), note: `${fmtCount(parts[2].value)} came back after 8 weeks or more away.` };
}

/* ---------------- Bible study and main service ---------------- */

/** Person-days on Sundays: main service only, Bible study only, or both (counted once that day). */
export function overlapParts(ctx: Ctx, p: Period, branches: BranchId[]): Part[] | null {
  const sessions = sessionsIn(ctx.idx, branches, p.from, p.to).filter((s) => (s.type === 'sunday' || s.type === 'bible-study') && s.recorded && s.mode === 'individual');
  if (!sessions.length) return null;
  const byDay = new Map<string, { main?: ASession; bible?: ASession }>();
  for (const s of sessions) {
    const k = `${s.date}|${s.branchId}`;
    const e = byDay.get(k) ?? {};
    if (s.type === 'sunday') e.main = s;
    else e.bible = s;
    byDay.set(k, e);
  }
  let main = 0;
  let bible = 0;
  let both = 0;
  for (const { main: m, bible: b } of byDay.values()) {
    // Only days where both sessions were recorded by name can show the overlap.
    if (!m || !b) continue;
    const ms = new Set(namedPresent(ctx, m));
    const bs = namedPresent(ctx, b);
    const inBoth = bs.filter((i) => ms.has(i)).length;
    both += inBoth;
    bible += bs.length - inBoth;
    main += ms.size - inBoth;
  }
  return [
    { key: 'main', label: 'Main service only', value: main },
    { key: 'both', label: 'Both on the same day', value: both },
    { key: 'bible', label: 'Bible study only', value: bible },
  ];
}

export function overlap(ctx: Ctx, p: Period, branches: BranchId[]): Raw {
  const parts = overlapParts(ctx, p, branches);
  if (!parts) return none('not-recorded');
  const total = parts.reduce((n, x) => n + x.value, 0);
  return { state: 'ok', value: parts[1].value, num: parts[1].value, den: total, display: `${fmtCount(parts[1].value)} at both`, note: 'Someone at both counts once in different people for that day.' };
}

/* ---------------- consecutive absentees ---------------- */

export interface Absentee {
  person: number;
  branchId: BranchId;
  missed: number;
  lastSeen: string;
}

export const ABSENCE_BANDS = [
  { key: '2', label: '2 Sundays', min: 2, max: 2 },
  { key: '3', label: '3 Sundays', min: 3, max: 3 },
  { key: '4-7', label: '4 to 7 Sundays', min: 4, max: 7 },
  { key: '8+', label: '8 Sundays or more', min: 8, max: Infinity },
];

/**
 * Members who missed the last N Sundays recorded by name at their branch, where N is the limit in
 * Settings, and who came at least once in the 26 weeks before. Unrecorded Sundays are skipped,
 * never counted as missed.
 */
export function absentees(ctx: Ctx, p: Period, branches: BranchId[]): Absentee[] {
  const from = addDays(p.to, -181);
  const sessions = namedSundays(ctx, branches, from, p.to);
  const byBranch = new Map<BranchId, ASession[]>();
  for (const s of sessions) (byBranch.get(s.branchId) ?? byBranch.set(s.branchId, []).get(s.branchId)!).push(s);
  const out: Absentee[] = [];
  const limit = Math.max(1, ctx.settings.absentWorship);
  for (const [b, list] of byBranch) {
    list.sort((x, y) => y.date.localeCompare(x.date));
    const members = ctx.idx.ds.people.filter((x) => memberOn(x, p.to) && branchOn(x, p.to) === b && !x.exempt && personMatches(x, ctx.filters, p.to));
    const sets = list.map((s) => new Set(s.present));
    for (const m of members) {
      let missed = 0;
      while (missed < sets.length && !sets[missed].has(m.i)) missed++;
      if (missed < limit || missed === sets.length) continue;
      // Sundays before they became a member do not count.
      const since = m.member[m.member.length - 1].from;
      if (list[missed - 1].date < since) continue;
      out.push({ person: m.i, branchId: b, missed, lastSeen: list[missed].date });
    }
  }
  return out.sort((x, y) => y.missed - x.missed);
}

export function absenteeCount(ctx: Ctx, p: Period, branches: BranchId[]): Raw {
  if (!namedSundays(ctx, branches, addDays(p.to, -55), p.to).length) return none('not-recorded');
  const list = absentees(ctx, p, branches);
  return { ...count(list.length, 'members'), note: `Missed at least ${ctx.settings.absentWorship} recorded Sundays in a row, the limit in Settings.` };
}

export function absenceParts(list: Absentee[]): Part[] {
  return ABSENCE_BANDS.map((b) => {
    const people = list.filter((a) => a.missed >= b.min && a.missed <= b.max).map((a) => a.person);
    return { key: b.key, label: b.label, value: people.length, people };
  });
}

/* ---------------- check in method ---------------- */

export function methodParts(ctx: Ctx, p: Period, branches: BranchId[], type: ServiceType | 'all'): { parts: Part[]; late: number; named: number } {
  const sessions = sessionsIn(ctx.idx, branches, p.from, p.to, type).filter((s) => s.recorded);
  const counts = new Map<string, number>(CHECK_IN_METHODS.map((m) => [m, 0]));
  let headcount = 0;
  let late = 0;
  let named = 0;
  for (const s of sessions) {
    if (s.mode === 'headcount') {
      headcount += attendanceOf(ctx, s);
      continue;
    }
    for (const i of namedPresent(ctx, s)) {
      named++;
      counts.set(checkInMethod(s, i), counts.get(checkInMethod(s, i))! + 1);
      if (arrivedLate(s, i)) late++;
    }
  }
  const parts: Part[] = [...counts].map(([k, v]) => ({ key: k, label: k, value: v }));
  if (!peopleFiltered(ctx.filters)) parts.push({ key: 'Headcount', label: 'Headcount', value: headcount });
  return { parts, late, named };
}

export function methodMix(ctx: Ctx, p: Period, branches: BranchId[]): Raw {
  const { parts, late, named } = methodParts(ctx, p, branches, ctx.filters.service);
  const total = parts.reduce((n, x) => n + x.value, 0);
  if (!total) return none('not-recorded');
  const self = parts[0].value;
  return { ...rate(self, total, false), display: `${fmtPct(self / total)} self check in`, note: named ? `${fmtPct(late / named)} of people checked in by name arrived after the start.` : undefined };
}

/* ---------------- visitors ---------------- */

export function visitorsIn(ctx: Ctx, p: Period, branches: BranchId[]): AVisitor[] {
  const set = new Set(branches);
  return ctx.idx.ds.visitors.filter((v) => v.firstVisit >= p.from && v.firstVisit <= p.to && set.has(v.branchId) && personMatches(ctx.idx.ds.people[v.person], { ...ctx.filters, category: 'all' }, v.firstVisit));
}

const NOON = (date: string) => Date.parse(`${date}T12:00:00Z`);
export const hoursToContact = (v: AVisitor) => (v.firstContactAt ? (Date.parse(v.firstContactAt) - NOON(v.firstVisit)) / 3600000 : null);

/** Return within a window, judged only for visitors whose window has fully passed. */
export function returnRate(ctx: Ctx, list: AVisitor[], nth: 1 | 2, days: number) {
  const judged = list.filter((v) => addDays(v.firstVisit, days) <= ctx.idx.ds.today);
  const back = judged.filter((v) => v.visits[nth] && v.visits[nth] <= addDays(v.firstVisit, days));
  return { judged, back, waiting: list.length - judged.length };
}

export function thirdVisit(ctx: Ctx, p: Period, branches: BranchId[]): Raw {
  const all = visitorsIn(ctx, p, branches);
  const { judged, back, waiting } = returnRate(ctx, all, 2, 70);
  if (!judged.length) return all.length ? none('too-early', 'Visitors in this period have not had 10 full weeks yet.') : none('no-data');
  const r = rate(back.length, judged.length);
  return waiting ? { ...r, note: `${fmtCount(waiting)} newer visitors are not counted yet.` } : r;
}

export const median = (xs: number[]) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

export function timeToContact(ctx: Ctx, p: Period, branches: BranchId[]): Raw {
  const hours = visitorsIn(ctx, p, branches).map(hoursToContact).filter((h): h is number => h !== null);
  if (!hours.length) return none('no-data');
  if (hours.length < 20) return { state: 'too-few', value: null, display: `${fmtCount(hours.length)} contacted`, note: 'Fewer than 20 contacted visitors: too few for a typical time.' };
  const m = median(hours)!;
  return { state: 'ok', value: m, display: m < 48 ? `${Math.round(m)} hours` : `${(m / 24).toFixed(1)} days`, note: `Typical (median) time for ${fmtCount(hours.length)} contacted visitors.` };
}

/** Visitors by source, with each source's second visit rate. */
export function sourceParts(ctx: Ctx, p: Period, branches: BranchId[]): Part[] {
  const all = visitorsIn(ctx, p, branches);
  const by = new Map<string, AVisitor[]>();
  for (const v of all) (by.get(v.source) ?? by.set(v.source, []).get(v.source)!).push(v);
  return [...by]
    .map(([source, list]) => {
      const { judged, back } = returnRate(ctx, list, 1, 42);
      return { key: source, label: source, value: list.length, rate: rate(back.length, judged.length), people: list.map((v) => v.person) };
    })
    .sort((a, b) => b.value - a.value);
}

export function bySource(ctx: Ctx, p: Period, branches: BranchId[]): Raw {
  const parts = sourceParts(ctx, p, branches);
  const total = parts.reduce((n, x) => n + x.value, 0);
  if (!total) return none('no-data');
  return { state: 'ok', value: total, display: `${parts[0].label} ${fmtPct(parts[0].value / total)}`, note: `${parts[0].label} is the largest of ${parts.length} sources.` };
}

/** Return rate by how fast the first contact was. Linked, not proven cause. */
export const CONTACT_BANDS = [
  { key: '24', label: 'Within 24 hours', max: 24 },
  { key: '72', label: '24 to 72 hours', max: 72 },
  { key: 'late', label: 'After 72 hours', max: Infinity },
  { key: 'none', label: 'Not contacted', max: -1 },
];

export function contactSpeedParts(ctx: Ctx, p: Period, branches: BranchId[]): Part[] {
  const all = visitorsIn(ctx, p, branches);
  return CONTACT_BANDS.map((b, k) => {
    const list = all.filter((v) => {
      const h = hoursToContact(v);
      if (b.max < 0) return h === null;
      return h !== null && h <= b.max && (k === 0 || h > CONTACT_BANDS[k - 1].max);
    });
    const { judged, back } = returnRate(ctx, list, 1, 42);
    return { key: b.key, label: b.label, value: list.length, rate: rate(back.length, judged.length), people: list.map((v) => v.person) };
  });
}

export function outcomeParts(ctx: Ctx, p: Period, branches: BranchId[]): Part[] {
  const due = visitorsIn(ctx, p, branches).filter((v) => NOON(v.firstVisit) + 72 * 3600000 <= Date.parse(`${ctx.idx.ds.today}T12:00:00Z`));
  return FOLLOW_UP_OUTCOMES.map((o) => {
    const list = due.filter((v) => followUpOutcome(v) === o);
    return { key: o, label: o, value: list.length, people: list.map((v) => v.person) };
  });
}

export function followUpOutcomes(ctx: Ctx, p: Period, branches: BranchId[]): Raw {
  const all = visitorsIn(ctx, p, branches);
  if (!all.length) return none('no-data');
  const avg = all.reduce((n, v) => n + v.attempts, 0) / all.length;
  return { state: 'ok', value: avg, display: `${avg.toFixed(1)} attempts`, note: 'Average follow up attempts per visitor.' };
}

/* ---------------- pathway ---------------- */

export type PathStage = 'first' | StageId;
export const PATH_STAGES: { id: PathStage; label: string }[] = [{ id: 'first', label: 'First time visitor' }, ...STAGES];

export const stageDate = (v: AVisitor, s: PathStage) => (s === 'first' ? v.firstVisit : v.stages[s]);

/** The same visitors followed through each stage. */
export function funnelParts(list: AVisitor[]): Part[] {
  return PATH_STAGES.map((s) => {
    const reached = list.filter((v) => stageDate(v, s.id));
    return { key: s.id, label: s.label, value: reached.length, people: reached.map((v) => v.person) };
  });
}

export function funnel(ctx: Ctx, p: Period, branches: BranchId[]): Raw {
  const list = visitorsIn(ctx, p, branches);
  if (!list.length) return none('no-data');
  const regularCount = list.filter((v) => v.stages.regular).length;
  if (addDays(p.to, 90) > ctx.idx.ds.today) return { ...rate(regularCount, list.length), state: list.length < 20 ? 'too-few' : 'ok', note: 'Visitors from the last 3 months are still moving through the stages, so these figures will rise.' };
  return rate(regularCount, list.length);
}

/** Visitors by the month of their first visit, followed through the stages. */
export function cohorts(ctx: Ctx, branches: BranchId[], months: number) {
  const set = new Set(branches);
  const end = monthOf(ctx.idx.ds.today);
  const out: { month: string; visitors: AVisitor[]; parts: Part[]; early: boolean }[] = [];
  for (let k = months - 1; k >= 0; k--) {
    const d = new Date(`${end}-15T12:00:00Z`);
    d.setUTCMonth(d.getUTCMonth() - k);
    const month = d.toISOString().slice(0, 7);
    const visitors = ctx.idx.ds.visitors.filter((v) => set.has(v.branchId) && v.firstVisit.startsWith(month) && personMatches(ctx.idx.ds.people[v.person], { ...ctx.filters, category: 'all' }, v.firstVisit));
    out.push({ month, visitors, parts: funnelParts(visitors), early: k < 3 });
  }
  return out;
}

export interface StageTime {
  stage: PathStage;
  label: string;
  median: number | null;
  people: number;
}

/** Typical days from each stage to the next, for moves that finished in the period. */
export function stageTimes(ctx: Ctx, p: Period, branches: BranchId[]): StageTime[] {
  const set = new Set(branches);
  const vs = ctx.idx.ds.visitors.filter((v) => set.has(v.branchId));
  return PATH_STAGES.slice(0, -1).map((s, k) => {
    const next = PATH_STAGES[k + 1].id;
    const days: number[] = [];
    for (const v of vs) {
      const a = stageDate(v, s.id);
      const b = stageDate(v, next);
      if (a && b && b >= p.from && b <= p.to) days.push(daysBetween(a, b));
    }
    return { stage: s.id, label: `${s.label} to ${PATH_STAGES[k + 1].label.toLowerCase()}`, median: days.length >= 5 ? median(days) : null, people: days.length };
  });
}

export function stageDays(ctx: Ctx, p: Period, branches: BranchId[]): Raw {
  const stalled = stalledPeople(ctx, branches);
  const times = stageTimes(ctx, p, branches).filter((t) => t.median !== null);
  if (!times.length && !stalled.length) return none('no-data');
  const worst = [...stalled.reduce((m, s) => m.set(s.stage, (m.get(s.stage) ?? 0) + 1), new Map<PathStage, number>())].sort((a, b) => b[1] - a[1])[0];
  return { ...count(stalled.length, 'stalled'), note: worst ? `Most are waiting at ${PATH_STAGES.find((s) => s.id === worst[0])!.label} (${fmtCount(worst[1])}).` : undefined };
}

export interface Stalled {
  person: number;
  visitor: number;
  branchId: BranchId;
  stage: PathStage;
  since: string;
  days: number;
  limit: number;
  owner?: string;
}

/**
 * People still engaged (a visit in the last 8 weeks, or a member) who have been in their stage
 * longer than the limit in Settings. One-time visitors who never came back are not "stalled".
 */
export function stalledPeople(ctx: Ctx, branches: BranchId[]): Stalled[] {
  const set = new Set(branches);
  const today = ctx.idx.ds.today;
  const out: Stalled[] = [];
  for (const v of ctx.idx.ds.visitors) {
    if (!set.has(v.branchId)) continue;
    const reached = PATH_STAGES.filter((s) => stageDate(v, s.id));
    const current = reached[reached.length - 1];
    if (current.id === 'threshingfield') continue;
    const person = ctx.idx.ds.people[v.person];
    const isMember = memberOn(person, today);
    if (current.id === 'first' && v.visits.length < 2) continue;
    const engaged = isMember || daysBetween(v.visits[v.visits.length - 1], today) <= LAPSE_DAYS;
    if (!engaged || !personMatches(person, { ...ctx.filters, category: 'all' }, today)) continue;
    const since = stageDate(v, current.id)!;
    const limit = ctx.settings.stall[current.id] ?? 30;
    const days = daysBetween(since, today);
    if (days > limit) out.push({ person: v.person, visitor: v.i, branchId: v.branchId, stage: current.id, since, days, limit, owner: v.owner });
  }
  return out.sort((a, b) => b.days - a.days);
}

/** Visitors whose 72 hours have passed with no contact, from the last 4 weeks. */
export function notContacted(ctx: Ctx, branches: BranchId[]): AVisitor[] {
  const set = new Set(branches);
  const now = Date.parse(`${ctx.idx.ds.today}T12:00:00Z`);
  const from = addDays(ctx.idx.ds.today, -28);
  return ctx.idx.ds.visitors
    .filter((v) => set.has(v.branchId) && v.firstVisit >= from && !v.firstContactAt && NOON(v.firstVisit) + 72 * 3600000 <= now && personMatches(ctx.idx.ds.people[v.person], { ...ctx.filters, category: 'all' }, v.firstVisit))
    .sort((a, b) => a.firstVisit.localeCompare(b.firstVisit));
}

/* ---------------- groups (for the scorecard) ---------------- */

export function membersInGroup(ctx: Ctx, p: Period, branches: BranchId[]): Raw {
  const set = new Set(branches);
  const inGroup = new Set<number>();
  for (const g of ctx.idx.ds.groups) if (set.has(g.branchId)) g.members.forEach((i) => inGroup.add(i));
  const members = ctx.idx.ds.people.filter((x) => memberOn(x, p.to) && set.has(branchOn(x, p.to)) && personMatches(x, ctx.filters, p.to));
  if (!members.length) return none('no-data');
  const r = rate(members.filter((m) => inGroup.has(m.i)).length, members.length);
  return p.to < addDays(ctx.idx.ds.today, -31) ? { ...r, note: 'Group lists are kept as they are today, so earlier periods use today’s lists.' } : r;
}

/* ---------------- time series ---------------- */

export interface SeriesPoint {
  date: string;
  /** null = not recorded at any branch: a gap in the line. */
  value: number | null;
  /** Branches with a service scheduled that day but nothing recorded. */
  missing: BranchId[];
}

/** Attendance per service date for one service type. Missing branches are listed, never counted as zero. */
export function attendanceSeries(ctx: Ctx, branches: BranchId[], from: string, to: string, type: ServiceType): SeriesPoint[] {
  const byDate = new Map<string, SeriesPoint>();
  for (const s of sessionsIn(ctx.idx, branches, from, to, type)) {
    const pt = byDate.get(s.date) ?? { date: s.date, value: null, missing: [] };
    if (s.recorded) pt.value = (pt.value ?? 0) + attendanceOf(ctx, s);
    else pt.missing.push(s.branchId);
    byDate.set(s.date, pt);
  }
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
}

/** First time visitors per Sunday week. */
export function visitorSeries(ctx: Ctx, branches: BranchId[], from: string, to: string): SeriesPoint[] {
  const counts = new Map<string, number>();
  for (const v of visitorsIn(ctx, { from, to, label: '', soFar: false, weeks: null }, branches)) counts.set(v.firstVisit, (counts.get(v.firstVisit) ?? 0) + 1);
  const out: SeriesPoint[] = [];
  for (let d = from; d <= to; d = addDays(d, 7)) out.push({ date: d, value: counts.get(d) ?? 0, missing: [] });
  return out;
}

/** Average attendance per branch and service type over the period (recorded services only). */
export function serviceGrid(ctx: Ctx, p: Period, branches: BranchId[]) {
  const types: ServiceType[] = ['sunday', 'bible-study', 'midweek'];
  return branches.map((b) => ({
    branchId: b,
    cells: types.map((t) => {
      const all = sessionsIn(ctx.idx, [b], p.from, p.to, t);
      const rec = all.filter((s) => s.recorded);
      return { type: t, avg: rec.length ? Math.round(rec.reduce((n, s) => n + attendanceOf(ctx, s), 0) / rec.length) : null, completeness: completeness(rec.length, all.length) };
    }),
  }));
}

/** Change in Sunday attendance split into different people and how often each came. */
export function peopleTimesFrequency(ctx: Ctx, p: Period, prev: Period, branches: BranchId[]) {
  const side = (q: Period) => {
    const sessions = namedSundays(ctx, branches, q.from, q.to);
    const people = new Set<number>();
    let attendances = 0;
    for (const s of sessions) {
      const list = namedPresent(ctx, s);
      attendances += list.length;
      list.forEach((i) => people.add(i));
    }
    return { people: people.size, attendances, perPerson: people.size ? attendances / people.size : 0 };
  };
  return { now: side(p), before: side(prev) };
}
