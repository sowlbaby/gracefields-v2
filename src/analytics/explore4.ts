import { BranchId } from '../settings/types';
import { count, Ctx, membersOn, none, Raw } from './context';
import { stageDate } from './explore';
import { AGE_OPTIONS, Period } from './filters';
import { branchOn, memberOn } from './generate';
import { maritalOf, MARITAL, profileGaps, ProfileGap } from './generateExtras';
import { fmtCount, fmtGhs, fmtPct, fmtRatio, rate } from './rules';
import { activityOn, ActivityStatus, ageOn } from './summaries';
import { addDays, addMonths, daysBetween, monthEnd, monthOf } from './time';
import { ADuty, AEvent, AGroup, APerson, MembershipEventKind } from './types';

/**
 * People (A2), Groups and serving (A5), Services and events (A6). Like explore.ts: typed
 * functions over the records, never inside components.
 */

export interface Part {
  key: string;
  label: string;
  value: number;
  people?: number[];
}

const setOf = (branches: BranchId[]) => new Set<string>(branches);
const byKey = <T,>(xs: T[], key: (x: T) => string) => xs.reduce((m, x) => m.set(key(x), [...(m.get(key(x)) ?? []), x]), new Map<string, T[]>());

/* ================= PEOPLE ================= */

export type Breakdown = 'branch' | 'gender' | 'age' | 'marital';

/** Members on the last day of the period, split one way. */
export function memberParts(ctx: Ctx, p: Period, branches: BranchId[], by: Breakdown, branchName: (b: BranchId) => string): Part[] {
  const list = membersOn(ctx, p.to, branches);
  const groups = new Map<string, number[]>();
  const add = (k: string, i: number) => groups.set(k, [...(groups.get(k) ?? []), i]);
  for (const m of list) {
    const age = ageOn(m.dob, p.to);
    if (by === 'branch') add(branchOn(m, p.to), m.i);
    else if (by === 'gender') add(m.gender, m.i);
    else if (by === 'age') add(AGE_OPTIONS.find((a) => age >= a.min && age <= a.max)?.id ?? 'adult', m.i);
    else add(maritalOf(m, age), m.i);
  }
  const order = by === 'branch' ? branches : by === 'age' ? AGE_OPTIONS.map((a) => a.id) : by === 'marital' ? MARITAL : [...groups.keys()].sort();
  const label = (k: string) => (by === 'branch' ? branchName(k as BranchId) : by === 'age' ? AGE_OPTIONS.find((a) => a.id === k)!.label : by === 'gender' ? (k === 'F' ? 'Women' : 'Men') : k);
  return order.filter((k) => groups.has(k)).map((k) => ({ key: k, label: label(k), value: groups.get(k)!.length, people: groups.get(k) }));
}

/** Age bands and gender in each branch, for the stacked chart. */
export function ageGenderByBranch(ctx: Ctx, p: Period, branches: BranchId[]) {
  const list = membersOn(ctx, p.to, branches);
  return branches.map((b) => {
    const mine = list.filter((m) => branchOn(m, p.to) === b);
    const band = (m: APerson) => AGE_OPTIONS.find((a) => { const age = ageOn(m.dob, p.to); return age >= a.min && age <= a.max; })?.id ?? 'adult';
    return { branchId: b, total: mine.length, bands: AGE_OPTIONS.map((a) => ({ band: a.id, label: a.label, women: mine.filter((m) => band(m) === a.id && m.gender === 'F').length, men: mine.filter((m) => band(m) === a.id && m.gender === 'M').length })) };
  });
}

export const GAINS: MembershipEventKind[] = ['joined', 'transfer-in', 'returned'];
export const LOSSES: MembershipEventKind[] = ['left', 'transfer-out', 'relocated', 'deceased'];
export const EVENT_LABEL: Record<MembershipEventKind, string> = { joined: 'Joined', 'transfer-in': 'Transferred in', returned: 'Returned', left: 'Left', 'transfer-out': 'Transferred out', relocated: 'Relocated', deceased: 'Died' };

export interface Bridge {
  start: number;
  end: number;
  gains: Part[];
  losses: Part[];
  /** Moves between two branches that are both in view: in and out cancel. */
  internal: number;
  /** Start + gains − losses − end; 0 when the records agree. */
  unexplained: number;
}

/** Start, gains, losses and end. Gains minus losses explains the change from start to end. */
export function growthBridge(ctx: Ctx, p: Period, branches: BranchId[]): Bridge {
  const set = setOf(branches);
  const startDay = addDays(p.from, -1);
  const start = membersOn(ctx, startDay, branches).length;
  const end = membersOn(ctx, p.to, branches).length;
  const events = ctx.idx.ds.events.filter((e) => e.date >= p.from && e.date <= p.to && set.has(e.branchId));
  // The people filters (gender, age) apply to events too.
  const mine = events.filter((e) => matchesFilters(ctx, e.person, e.date));
  const sum = (kinds: MembershipEventKind[]) => kinds.map((k) => { const ev = mine.filter((e) => e.kind === k); return { key: k, label: EVENT_LABEL[k], value: ev.length, people: ev.map((e) => e.person) }; });
  const gains = sum(GAINS);
  const losses = sum(LOSSES);
  const internal = Math.min(gains.find((g) => g.key === 'transfer-in')!.value, losses.find((l) => l.key === 'transfer-out')!.value);
  const total = (xs: Part[]) => xs.reduce((n, x) => n + x.value, 0);
  return { start, end, gains, losses, internal: branches.length > 1 ? internal : 0, unexplained: start + total(gains) - total(losses) - end };
}

function matchesFilters(ctx: Ctx, i: number, date: string) {
  const f = ctx.filters;
  const p = ctx.idx.ds.people[i];
  if (f.gender !== 'all' && p.gender !== f.gender) return false;
  if (f.age !== 'all') {
    const band = AGE_OPTIONS.find((a) => a.id === f.age)!;
    const age = ageOn(p.dob, date);
    if (age < band.min || age > band.max) return false;
  }
  return true;
}

export function netGrowth(ctx: Ctx, p: Period, branches: BranchId[]): Raw {
  const b = growthBridge(ctx, p, branches);
  const gains = b.gains.reduce((n, x) => n + x.value, 0);
  const losses = b.losses.reduce((n, x) => n + x.value, 0);
  const n = gains - losses;
  return { state: 'ok', value: n, display: `${n > 0 ? '+' : n < 0 ? '−' : ''}${fmtCount(Math.abs(n))} members`, note: `${fmtCount(gains)} gained, ${fmtCount(losses)} lost.` };
}

export const STATUSES: (ActivityStatus | 'New' | 'Gone')[] = ['Active', 'At risk', 'Inactive', 'Exempt'];

export interface Movement {
  from: ActivityStatus | 'Not a member';
  to: ActivityStatus | 'No longer a member';
  people: number[];
}

/** Each member's status at the start and the end of the period. */
export function statusMovement(ctx: Ctx, p: Period, branches: BranchId[]): Movement[] {
  const startDay = addDays(p.from, -1);
  const before = activityOn(ctx.idx, startDay, ctx.settings.activity);
  const after = activityOn(ctx.idx, p.to, ctx.settings.activity);
  const a = new Map(membersOn(ctx, startDay, branches).map((m) => [m.i, before.get(m.i)!] as const));
  const b = new Map(membersOn(ctx, p.to, branches).map((m) => [m.i, after.get(m.i)!] as const));
  const cells = new Map<string, Movement>();
  const add = (from: Movement['from'], to: Movement['to'], i: number) => {
    const k = `${from}|${to}`;
    const c = cells.get(k) ?? { from, to, people: [] };
    c.people.push(i);
    cells.set(k, c);
  };
  for (const [i, s] of a) add(s, b.get(i) ?? 'No longer a member', i);
  for (const [i, s] of b) if (!a.has(i)) add('Not a member', s, i);
  return [...cells.values()];
}

export function statusMoves(ctx: Ctx, p: Period, branches: BranchId[]): Raw {
  if (daysBetween(p.from, p.to) < 27) return none('too-early', 'Status moves need at least 4 weeks between the two dates.');
  const m = statusMovement(ctx, p, branches);
  const n = (f: (x: Movement) => boolean) => m.filter(f).reduce((k, x) => k + x.people.length, 0);
  const worse = n((x) => (x.from === 'Active' && (x.to === 'At risk' || x.to === 'Inactive')) || (x.from === 'At risk' && x.to === 'Inactive'));
  const better = n((x) => (x.from === 'Inactive' && (x.to === 'At risk' || x.to === 'Active')) || (x.from === 'At risk' && x.to === 'Active'));
  return { ...count(worse + better, 'moved'), note: `${fmtCount(better)} became more active, ${fmtCount(worse)} less active.` };
}

export interface RetentionRow {
  month: string;
  admitted: number;
  /** Relocated or died since joining: left out of the rate and shown here. */
  excluded: number;
  /** Share still Active after 3, 6, 9 and 12 months; null when that time has not passed yet. */
  at: (number | null)[];
  people: number[];
}

export const RETENTION_STEPS = [3, 6, 9, 12];

/** Members admitted each month, followed to see who is still Active. */
export function retentionGrid(ctx: Ctx, branches: BranchId[], months = 15): RetentionRow[] {
  const set = setOf(branches);
  const today = ctx.idx.ds.today;
  const end = monthOf(today);
  const rows: RetentionRow[] = [];
  for (let k = months; k >= 1; k--) {
    const month = addMonths(end, -k);
    const joined = ctx.idx.ds.events.filter((e) => e.kind === 'joined' && monthOf(e.date) === month && set.has(e.branchId) && matchesFilters(ctx, e.person, e.date));
    if (!joined.length) continue;
    const goneFor = (i: number, by: string) => ctx.idx.ds.events.some((e) => e.person === i && (e.kind === 'relocated' || e.kind === 'deceased') && e.date <= by);
    const at = RETENTION_STEPS.map((s) => {
      const day = monthEnd(addMonths(month, s));
      if (day > today) return null;
      const status = activityOn(ctx.idx, day, ctx.settings.activity);
      const counted = joined.filter((e) => !goneFor(e.person, day));
      if (!counted.length) return null;
      return counted.filter((e) => memberOn(ctx.idx.ds.people[e.person], day) && status.get(e.person) === 'Active').length / counted.length;
    });
    rows.push({ month, admitted: joined.length, excluded: joined.filter((e) => goneFor(e.person, today)).length, at, people: joined.map((e) => e.person) });
  }
  return rows;
}

/** Admitted 12 months before the end of the period and still Active. */
export function retention(ctx: Ctx, p: Period, branches: BranchId[]): Raw {
  const set = setOf(branches);
  const month = addMonths(monthOf(p.to), -12);
  const day = monthEnd(addMonths(month, 12)) > p.to ? p.to : monthEnd(addMonths(month, 12));
  if (month < monthOf(ctx.idx.ds.start)) return none('no-data', 'Members admitted 12 months before this period are before the records start.');
  const joined = ctx.idx.ds.events.filter((e) => e.kind === 'joined' && monthOf(e.date) === month && set.has(e.branchId) && matchesFilters(ctx, e.person, e.date));
  const gone = joined.filter((e) => ctx.idx.ds.events.some((x) => x.person === e.person && (x.kind === 'relocated' || x.kind === 'deceased') && x.date <= day));
  const counted = joined.filter((e) => !gone.includes(e));
  if (!counted.length) return none('no-data');
  const status = activityOn(ctx.idx, day, ctx.settings.activity);
  const r = rate(counted.filter((e) => memberOn(ctx.idx.ds.people[e.person], day) && status.get(e.person) === 'Active').length, counted.length);
  return { ...r, note: `Admitted in ${new Date(`${month}-15T12:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}.${gone.length ? ` ${gone.length} who relocated or died are left out.` : ''}` };
}

const groupMembers = (ctx: Ctx, branches: BranchId[], kind?: AGroup['kind']) => {
  const set = setOf(branches);
  const s = new Set<number>();
  for (const g of ctx.idx.ds.groups) if (set.has(g.branchId) && (!kind || g.kind === kind)) g.members.forEach((i) => s.add(i));
  return s;
};

export function notInGroupPeople(ctx: Ctx, p: Period, branches: BranchId[]) {
  const inGroup = groupMembers(ctx, branches);
  return membersOn(ctx, p.to, branches).filter((m) => !inGroup.has(m.i));
}

export function notInGroup(ctx: Ctx, p: Period, branches: BranchId[]): Raw {
  return { ...count(notInGroupPeople(ctx, p, branches).length, 'members'), note: 'Group lists are kept as they are today.' };
}

export function profileRows(ctx: Ctx, p: Period, branches: BranchId[]) {
  return membersOn(ctx, p.to, branches).map((m) => ({ person: m.i, branch: branchOn(m, p.to), gaps: profileGaps(m) }));
}

export function completeProfiles(ctx: Ctx, p: Period, branches: BranchId[]): Raw {
  const rows = profileRows(ctx, p, branches);
  if (!rows.length) return none('no-data');
  return rate(rows.filter((r) => !r.gaps.length).length, rows.length);
}

export function gapParts(ctx: Ctx, p: Period, branches: BranchId[]): Part[] {
  const rows = profileRows(ctx, p, branches);
  const gaps: ProfileGap[] = ['Phone', 'Date of birth', 'Locality', 'Marital status'];
  return gaps.map((g) => { const ppl = rows.filter((r) => r.gaps.includes(g)).map((r) => r.person); return { key: g, label: `No ${g.toLowerCase()}`, value: ppl.length, people: ppl }; });
}

/** Pairs at or above the match strength in Settings, where either record is in view. */
export function duplicatePairs(ctx: Ctx, branches: BranchId[]) {
  const set = setOf(branches);
  const threshold = ctx.settings.duplicateThreshold ?? 45;
  const last = (i: number) => { const b = ctx.idx.ds.people[i].branches; return b[b.length - 1].branchId; };
  return ctx.idx.ds.duplicates.filter((d) => d.strength >= threshold && (set.has(last(d.a)) || set.has(last(d.b))));
}

export function duplicates(ctx: Ctx, p: Period, branches: BranchId[]): Raw {
  const set = setOf(branches);
  const records = ctx.idx.ds.people.filter((x) => set.has(x.branches[x.branches.length - 1].branchId)).length;
  if (!records) return none('no-data');
  const flagged = new Set(duplicatePairs(ctx, branches).flatMap((d) => [d.a, d.b])).size;
  const r = rate(flagged, records, false);
  return { ...r, note: `${fmtCount(duplicatePairs(ctx, branches).length)} pairs at or above the match strength in Settings.` };
}

/* ================= GROUPS AND SERVING ================= */

export function groupsIn(ctx: Ctx, branches: BranchId[]) {
  const set = setOf(branches);
  const own = ctx.viewer.ownGroups;
  return ctx.idx.ds.groups.filter((g) => set.has(g.branchId) && (!own || own.includes(g.id)) && (ctx.filters.group === 'all' || groupKindMatches(g, ctx.filters.group)));
}

const groupKindMatches = (g: AGroup, f: string) => g.kind === f;

export interface GroupStat {
  group: AGroup;
  meetings: number;
  present: number;
  expected: number;
  rate: number | null;
  lastMeeting: string | null;
}

export function groupStats(ctx: Ctx, p: Period, branches: BranchId[]): GroupStat[] {
  const meetings = byKey(ctx.idx.ds.meetings.filter((m) => m.date <= p.to), (m) => m.group);
  return groupsIn(ctx, branches).map((g) => {
    const all = meetings.get(g.id) ?? [];
    const inPeriod = all.filter((m) => m.date >= p.from);
    const present = inPeriod.reduce((n, m) => n + m.present, 0);
    const expected = inPeriod.reduce((n, m) => n + m.expected, 0);
    return { group: g, meetings: inPeriod.length, present, expected, rate: expected ? present / expected : null, lastMeeting: all.length ? all[all.length - 1].date : null };
  });
}

export function groupAttendance(ctx: Ctx, p: Period, branches: BranchId[]): Raw {
  const stats = groupStats(ctx, p, branches).filter((s) => s.meetings);
  const present = stats.reduce((n, s) => n + s.present, 0);
  const expected = stats.reduce((n, s) => n + s.expected, 0);
  if (stats.reduce((n, s) => n + s.meetings, 0) < 4) return none('too-early', 'Fewer than 4 meetings in the period.');
  return { ...rate(present, expected, false), note: `${fmtCount(stats.reduce((n, s) => n + s.meetings, 0))} meetings of ${fmtCount(stats.length)} groups.` };
}

/** Groups that have not met in the 4 weeks to the end of the period. */
export function quietGroups(ctx: Ctx, p: Period, branches: BranchId[]) {
  const cutoff = addDays(p.to, -27);
  return groupStats(ctx, p, branches).filter((s) => !s.lastMeeting || s.lastMeeting < cutoff);
}

export function inactiveGroups(ctx: Ctx, p: Period, branches: BranchId[]): Raw {
  const all = groupsIn(ctx, branches);
  if (!all.length) return none('no-data');
  return { ...count(quietGroups(ctx, p, branches).length, 'groups'), note: `Of ${fmtCount(all.length)} groups.` };
}

export interface LocalityCoverage {
  locality: string;
  branchId: BranchId;
  members: number;
  inCell: number;
  cells: number;
}

export function coverageRows(ctx: Ctx, p: Period, branches: BranchId[]): LocalityCoverage[] {
  const inCell = groupMembers(ctx, branches, 'Homecell');
  const cells = ctx.idx.ds.groups.filter((g) => g.kind === 'Homecell' && setOf(branches).has(g.branchId));
  const rows = new Map<string, LocalityCoverage>();
  for (const m of membersOn(ctx, p.to, branches)) {
    const b = branchOn(m, p.to);
    const key = `${b}|${m.locality}`;
    const r = rows.get(key) ?? { locality: m.locality, branchId: b, members: 0, inCell: 0, cells: cells.filter((c) => c.branchId === b && c.locality === m.locality).length };
    r.members++;
    if (inCell.has(m.i)) r.inCell++;
    rows.set(key, r);
  }
  return [...rows.values()].sort((a, b) => a.inCell / a.members - b.inCell / b.members);
}

export function coverage(ctx: Ctx, p: Period, branches: BranchId[]): Raw {
  const rows = coverageRows(ctx, p, branches);
  const members = rows.reduce((n, r) => n + r.members, 0);
  if (!members) return none('no-data');
  const low = rows.filter((r) => r.members >= 20 && r.inCell / r.members < 0.4);
  return { ...rate(rows.reduce((n, r) => n + r.inCell, 0), members), note: low.length ? `${low.length} localit${low.length === 1 ? 'y has' : 'ies have'} under 40% in a Homecell.` : undefined };
}

export function perLeader(ctx: Ctx, p: Period, branches: BranchId[]): Raw {
  const gs = groupsIn(ctx, branches);
  const leaders = new Set(gs.flatMap((g) => g.leaders));
  if (!leaders.size) return none('no-data');
  const v = gs.reduce((n, g) => n + g.members.length, 0) / leaders.size;
  return { state: 'ok', value: v, display: `${fmtRatio(v)} members`, note: `${fmtCount(leaders.size)} leaders.` };
}

/** Positions each group should have filled. */
export const REQUIRED_POSITIONS: Record<AGroup['kind'], string[]> = { Homecell: ['Leader', 'Assistant leader'], Department: ['Head', 'Assistant head'], Prayer: ['Leader'] };

export function vacancyRows(ctx: Ctx, branches: BranchId[]) {
  return groupsIn(ctx, branches)
    .map((g) => ({ group: g, missing: REQUIRED_POSITIONS[g.kind].slice(g.leaders.length) }))
    .filter((r) => r.missing.length);
}

export function vacancies(ctx: Ctx, p: Period, branches: BranchId[]): Raw {
  const rows = vacancyRows(ctx, branches);
  const required = groupsIn(ctx, branches).reduce((n, g) => n + REQUIRED_POSITIONS[g.kind].length, 0);
  return { ...count(rows.reduce((n, r) => n + r.missing.length, 0), 'positions'), note: `Of ${fmtCount(required)} required leader positions.` };
}

/** Duties in the period, in view, up to today. */
export function dutiesIn(ctx: Ctx, p: Period, branches: BranchId[], upcoming = false): ADuty[] {
  const set = setOf(branches);
  const today = ctx.idx.ds.today;
  return ctx.idx.ds.duties.filter((d) => set.has(d.branchId) && (upcoming ? d.date > today : d.date >= p.from && d.date <= p.to && d.date <= today));
}

/** Members who served at least once in the period ÷ members. */
export function serving(ctx: Ctx, p: Period, branches: BranchId[]): Raw {
  const members = membersOn(ctx, p.to, branches);
  if (!members.length) return none('no-data');
  const served = new Set(dutiesIn(ctx, p, branches).filter((d) => d.outcome === 'Served' && d.person !== null).map((d) => d.person!));
  return rate(members.filter((m) => served.has(m.i)).length, members.length);
}

export interface ServingSummary {
  people: number;
  newServers: number[];
  filled: number;
  declined: number;
  missed: number;
  unfilled: number;
  slots: number;
}

export function servingSummary(ctx: Ctx, p: Period, branches: BranchId[]): ServingSummary {
  const ds = dutiesIn(ctx, p, branches);
  const served = new Set(ds.filter((d) => d.outcome === 'Served').map((d) => d.person!));
  const earlier = new Set(ctx.idx.ds.duties.filter((d) => d.date < p.from && d.outcome === 'Served' && d.person !== null).map((d) => d.person!));
  // A declined duty is followed by its cover (or an unfilled row), so it is not a slot of its own.
  const slots = ds.filter((d) => d.outcome !== 'Declined');
  return {
    people: served.size,
    newServers: [...served].filter((i) => !earlier.has(i) && p.from > ctx.idx.ds.start),
    filled: slots.filter((d) => d.outcome === 'Served').length,
    declined: ds.filter((d) => d.outcome === 'Declined').length,
    missed: ds.filter((d) => d.outcome === 'Missed').length,
    unfilled: slots.filter((d) => d.outcome === 'Unfilled').length,
    slots: slots.length,
  };
}

export function servingCounts(ctx: Ctx, p: Period, branches: BranchId[]): Raw {
  const s = servingSummary(ctx, p, branches);
  if (!s.slots) return none('not-recorded');
  return { ...count(s.people, 'people'), note: `${fmtCount(s.newServers.length)} new. ${fmtPct(s.filled / s.slots)} of duties served, ${fmtCount(s.declined)} declined, ${fmtCount(s.missed)} missed.` };
}

/** People with 4 or more duties in one calendar month. */
export function overloadPeople(ctx: Ctx, p: Period, branches: BranchId[]) {
  const per = new Map<string, number>();
  for (const d of dutiesIn(ctx, p, branches)) if (d.person !== null && (d.outcome === 'Served' || d.outcome === 'Missed')) per.set(`${d.person}|${monthOf(d.date)}`, (per.get(`${d.person}|${monthOf(d.date)}`) ?? 0) + 1);
  const most = new Map<number, number>();
  for (const [k, n] of per) {
    const i = +k.split('|')[0];
    most.set(i, Math.max(most.get(i) ?? 0, n));
  }
  return [...most].filter(([, n]) => n >= 4).map(([person, n]) => ({ person, most: n }));
}

export function overload(ctx: Ctx, p: Period, branches: BranchId[]): Raw {
  const s = servingSummary(ctx, p, branches);
  if (!s.slots) return none('not-recorded');
  const list = overloadPeople(ctx, p, branches);
  return { ...count(list.length, 'people'), note: s.people ? `${fmtPct(list.length / s.people)} of those serving.` : undefined };
}

/** How many duties each person did in their busiest month. */
export function loadParts(ctx: Ctx, p: Period, branches: BranchId[]): Part[] {
  const per = new Map<string, number>();
  for (const d of dutiesIn(ctx, p, branches)) if (d.person !== null && (d.outcome === 'Served' || d.outcome === 'Missed')) per.set(`${d.person}|${monthOf(d.date)}`, (per.get(`${d.person}|${monthOf(d.date)}`) ?? 0) + 1);
  const most = new Map<number, number>();
  for (const [k, n] of per) most.set(+k.split('|')[0], Math.max(most.get(+k.split('|')[0]) ?? 0, n));
  const band = (n: number) => (n >= 4 ? '4+' : String(n));
  return ['1', '2', '3', '4+'].map((k) => { const ppl = [...most].filter(([, n]) => band(n) === k).map(([i]) => i); return { key: k, label: k === '4+' ? '4 or more a month' : `${k} a month`, value: ppl.length, people: ppl }; });
}

/* ================= SERVICES AND EVENTS ================= */

export function schedulesIn(ctx: Ctx, p: Period, branches: BranchId[]) {
  const set = setOf(branches);
  const today = ctx.idx.ds.today;
  return ctx.idx.ds.schedules.filter((s) => set.has(s.branchId) && s.service >= p.from && s.service <= p.to && s.due <= today);
}

export function schedulesOnTime(ctx: Ctx, p: Period, branches: BranchId[]): Raw {
  const list = schedulesIn(ctx, p, branches);
  if (!list.length) return none('no-data');
  return rate(list.filter((s) => s.approvedAt && s.approvedAt <= s.due).length, list.length, false);
}

export function scheduleParts(ctx: Ctx, p: Period, branches: BranchId[], branchName: (b: BranchId) => string) {
  const list = schedulesIn(ctx, p, branches);
  return branches.map((b) => {
    const mine = list.filter((s) => s.branchId === b);
    const onTime = mine.filter((s) => s.approvedAt && s.approvedAt <= s.due).length;
    return { key: b, label: branchName(b), value: mine.length ? onTime / mine.length : 0, onTime, total: mine.length, late: mine.filter((s) => s.approvedAt && s.approvedAt > s.due).length, missing: mine.filter((s) => !s.approvedAt).length };
  });
}

/** Slots with someone serving (past) or confirmed (coming) ÷ slots. */
export function rosterFilled(ctx: Ctx, p: Period, branches: BranchId[]): Raw {
  const s = servingSummary(ctx, p, branches);
  if (!s.slots) return none('not-recorded');
  return { ...rate(s.slots - s.unfilled, s.slots, false), note: `${fmtCount(s.unfilled)} duties had nobody.` };
}

export function upcomingRoster(ctx: Ctx, branches: BranchId[]) {
  const ds = dutiesIn(ctx, { from: '', to: '', label: '', soFar: false, weeks: null }, branches, true);
  const by = byKey(ds, (d) => d.date);
  return [...by].sort().map(([date, rows]) => ({ date, confirmed: rows.filter((d) => d.outcome === 'Confirmed').length, waiting: rows.filter((d) => d.outcome === 'Awaiting reply').length, declined: rows.filter((d) => d.outcome === 'Declined').length, unfilled: rows.filter((d) => d.outcome === 'Unfilled').length, slots: rows.length }));
}

export function teamParts(ctx: Ctx, p: Period, branches: BranchId[]) {
  const ds = dutiesIn(ctx, p, branches).filter((d) => d.outcome !== 'Declined');
  const by = byKey(ds, (d) => d.team);
  return [...by].map(([team, rows]) => ({ team, slots: rows.length, filled: rows.filter((d) => d.outcome !== 'Unfilled').length, missed: rows.filter((d) => d.outcome === 'Missed').length })).sort((a, b) => a.filled / a.slots - b.filled / b.slots);
}

export function eventsIn(ctx: Ctx, branches: BranchId[], p?: Period): AEvent[] {
  const set = setOf(branches);
  return ctx.idx.ds.programmes.filter((e) => (e.scope === 'church' ? ctx.viewer.churchWide || branches.length > 0 : set.has(e.scope)) && (!p || (e.start >= p.from && e.start <= p.to)));
}

/** Registrations from the branches in view only: a pastor sees their own people at church-wide events. */
export function registrationsIn(ctx: Ctx, e: AEvent, branches: BranchId[]) {
  const set = setOf(branches);
  return e.registrations.filter((r) => set.has(branchOn(ctx.idx.ds.people[r.person], e.start)));
}

export interface EventSummary {
  event: AEvent;
  registered: number;
  paid: number;
  attended: number;
  noShow: number;
  sessions: { name: string; date: string; present: number }[];
  collected: number;
  outstanding: number;
  costPerAttendee: number | null;
  firstVisits: number[];
  joinedPathway: number[];
  pathwayReady: boolean;
  feedback: { average: number; answers: number } | null;
}

export function eventSummary(ctx: Ctx, e: AEvent, branches: BranchId[]): EventSummary {
  const regs = registrationsIn(ctx, e, branches);
  const attended = regs.filter((r) => r.attended);
  const firstVisits = regs.filter((r) => r.firstVisit).map((r) => r.person);
  const pathwayReady = addDays(e.end, 42) <= ctx.idx.ds.today;
  const joined = firstVisits.filter((i) => {
    const vi = ctx.idx.ds.people[i].visitor;
    const v = vi !== undefined ? ctx.idx.ds.visitors[vi] : undefined;
    return v && stageDate(v, 'regular');
  });
  const fb = attended.filter((r) => r.feedback);
  const share = e.registrations.length ? regs.length / e.registrations.length : 0;
  return {
    event: e,
    registered: regs.length,
    paid: regs.filter((r) => r.due > 0 && r.paid >= r.due).length,
    attended: attended.length,
    noShow: regs.length - attended.length,
    sessions: e.sessions.map((s, k) => ({ ...s, present: regs.filter((r) => r.sessions[k]).length })),
    collected: regs.reduce((n, r) => n + r.paid, 0),
    outstanding: regs.reduce((n, r) => n + Math.max(0, r.due - r.paid), 0),
    // Cost is shared by the branches in view in proportion to their registrations.
    costPerAttendee: attended.length ? (e.cost * share) / attended.length : null,
    firstVisits,
    joinedPathway: joined,
    pathwayReady,
    feedback: fb.length >= 5 ? { average: fb.reduce((n, r) => n + r.feedback!, 0) / fb.length, answers: fb.length } : null,
  };
}

/** Registrations added up day by day from 6 weeks before, through the event (door registrations). */
export function registrationCurve(ctx: Ctx, e: AEvent, branches: BranchId[]) {
  const regs = registrationsIn(ctx, e, branches);
  const last = Math.max(0, ...regs.map((r) => daysBetween(e.start, r.on)));
  const out: { day: number; total: number }[] = [];
  for (let d = -42; d <= last; d++) out.push({ day: d, total: regs.filter((r) => daysBetween(e.start, r.on) <= d).length });
  return out;
}

export function lastEdition(ctx: Ctx, e: AEvent): AEvent | undefined {
  return ctx.idx.ds.programmes.filter((x) => x.series === e.series && x.start < e.start).sort((a, b) => b.start.localeCompare(a.start))[0];
}

export function eventRegistration(ctx: Ctx, p: Period, branches: BranchId[]): Raw {
  const list = eventsIn(ctx, branches, p).map((e) => eventSummary(ctx, e, branches));
  if (!list.length) return none('no-data', 'No events in this period.');
  const reg = list.reduce((n, s) => n + s.registered, 0);
  const att = list.reduce((n, s) => n + s.attended, 0);
  return { ...count(reg, 'registered'), note: `${fmtCount(att)} attended (${reg ? fmtPct(att / reg) : '0%'}) across ${list.length} event${list.length === 1 ? '' : 's'}.` };
}

export function eventFees(ctx: Ctx, p: Period, branches: BranchId[]): Raw {
  const list = eventsIn(ctx, branches, p).map((e) => eventSummary(ctx, e, branches)).filter((s) => s.event.fee > 0);
  if (!list.length) return none('no-data', 'No paid events in this period.');
  const collected = list.reduce((n, s) => n + s.collected, 0);
  const outstanding = list.reduce((n, s) => n + s.outstanding, 0);
  return { state: 'ok', value: collected, display: fmtGhs(collected), note: `${fmtGhs(outstanding)} still owed.` };
}

export function eventToPathway(ctx: Ctx, p: Period, branches: BranchId[]): Raw {
  const list = eventsIn(ctx, branches, p).map((e) => eventSummary(ctx, e, branches)).filter((s) => s.firstVisits.length);
  if (!list.length) return none('no-data', 'No first time visitors came through events in this period.');
  const ready = list.filter((s) => s.pathwayReady);
  if (!ready.length) return none('too-early', 'Visitors need 6 weeks after the event to show whether they came back.');
  return rate(ready.reduce((n, s) => n + s.joinedPathway.length, 0), ready.reduce((n, s) => n + s.firstVisits.length, 0));
}
