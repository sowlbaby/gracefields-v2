import { BRANCH_IDS } from '../settings/branches';
import { BranchId } from '../settings/types';
import { branchOn, memberOn } from './generate';
import { rng, Rng } from './rng';
import { addDays, DATA_START, eachDay, TODAY, weekday } from './time';
import { ADuplicate, ADuty, AEvent, AGroup, APerson, ARegistration, ASchedule, AVisitor, DutyOutcome } from './types';

/**
 * Rosters, schedule approvals, events and possible duplicates. A separate seed, so adding these
 * leaves every earlier figure in the sample data exactly as it was.
 *
 * Stories: Branch 5 often approves its schedule late; a few people in each choir and usher team
 * serve almost every Sunday (overload); Gospel 360 brought visitors into the pathway; the Youth
 * Camp and Leadership Retreat each have a previous edition to compare with.
 */

/** Slots per Sunday for each department. */
const TEAM_SIZE: Record<string, number> = { Choir: 8, Ushering: 6, Protocol: 3, Media: 3, 'Children ministry': 4, Youth: 2, Welfare: 2, Evangelism: 2 };

function rosters(r: Rng, groups: AGroup[]): ADuty[] {
  const out: ADuty[] = [];
  const firstSunday = addDays(DATA_START, (7 - weekday(DATA_START)) % 7);
  const lastSunday = addDays(TODAY, 14);
  for (const g of groups) {
    if (g.kind !== 'Department' || !g.members.length) continue;
    const size = TEAM_SIZE[g.name] ?? 2;
    // A few people carry the team: they are picked far more often.
    const core = g.members.slice(0, Math.max(1, Math.round(g.members.length * 0.15)));
    for (const date of eachDay(firstSunday, lastSunday, 7)) {
      const taken = new Set<number>();
      const pick = () => {
        for (let t = 0; t < 6; t++) {
          const i = r.chance(0.42) ? r.pick(core) : r.pick(g.members);
          if (!taken.has(i)) {
            taken.add(i);
            return i;
          }
        }
        return null;
      };
      const future = date > TODAY;
      for (let k = 0; k < size; k++) {
        const person = pick();
        if (person === null) {
          out.push({ date, branchId: g.branchId, team: g.name, person: null, outcome: 'Unfilled' });
          continue;
        }
        if (future) {
          const x = r.next();
          out.push({ date, branchId: g.branchId, team: g.name, person, outcome: x < 0.74 ? 'Confirmed' : x < 0.9 ? 'Awaiting reply' : 'Declined' });
          continue;
        }
        const x = r.next();
        const outcome: DutyOutcome = x < 0.06 ? 'Declined' : x < 0.1 ? 'Missed' : 'Served';
        out.push({ date, branchId: g.branchId, team: g.name, person, outcome });
        // Most declined duties are passed to someone else.
        if (outcome === 'Declined') {
          const cover = r.chance(0.6) ? pick() : null;
          out.push({ date, branchId: g.branchId, team: g.name, person: cover, outcome: cover === null ? 'Unfilled' : 'Served' });
        }
      }
    }
  }
  return out;
}

function schedules(r: Rng): ASchedule[] {
  const out: ASchedule[] = [];
  const firstSunday = addDays(DATA_START, (7 - weekday(DATA_START)) % 7);
  for (const b of BRANCH_IDS as BranchId[]) {
    const lateChance = b === 'branch-5' ? 0.42 : b === 'branch-6' ? 0.2 : 0.08;
    for (const service of eachDay(firstSunday, addDays(TODAY, 7), 7)) {
      const due = addDays(service, -3);
      const late = r.chance(lateChance);
      const approvedAt = late ? addDays(due, r.int(1, 3)) : addDays(due, -r.int(0, 3));
      out.push({ branchId: b, service, due, approvedAt: approvedAt <= TODAY ? approvedAt : undefined });
    }
  }
  return out;
}

interface EventPlan {
  id: string;
  name: string;
  series: string;
  scope: 'church' | BranchId;
  start: string;
  end: string;
  sessions: string[];
  capacity: number;
  /** GHS per person. */
  fee: number;
  /** GHS spent. */
  cost: number;
  /** Share of the people in scope who register. */
  reach: number;
  /** Share of first visits around the event that came through it. */
  visitors?: number;
}

const EVENTS: EventPlan[] = [
  { id: 'ae-youth-camp-2025', name: 'Youth Camp 2025', series: 'youth-camp', scope: 'church', start: '2025-08-10', end: '2025-08-16', sessions: ['Opening night', 'Day 2', 'Day 3', 'Day 4', 'Day 5', 'Day 6', 'Closing'], capacity: 320, fee: 150, cost: 41000, reach: 0.11 },
  { id: 'ae-retreat-2025', name: 'Youth Leadership Retreat 2025', series: 'leadership-retreat', scope: 'church', start: '2025-11-21', end: '2025-11-23', sessions: ['Friday evening', 'Saturday', 'Sunday'], capacity: 90, fee: 200, cost: 17500, reach: 0.028 },
  { id: 'ae-watch-night-2025', name: 'Charis Watch Night 2025', series: 'watch-night', scope: 'church', start: '2025-12-31', end: '2025-12-31', sessions: ['Watch Night'], capacity: 2500, fee: 0, cost: 6000, reach: 0.52 },
  { id: 'ae-koinonia-camp-2026', name: 'Koinonia Camp 2026', series: 'koinonia-camp', scope: 'church', start: '2026-01-29', end: '2026-01-31', sessions: ['Thursday evening', 'Friday', 'Saturday'], capacity: 400, fee: 150, cost: 52000, reach: 0.13 },
  { id: 'ae-gospel-360-2026', name: 'Gospel 360: Ejisu', series: 'gospel-360', scope: 'church', start: '2026-02-13', end: '2026-02-15', sessions: ['Friday crusade', 'Saturday outreach', 'Sunday service'], capacity: 600, fee: 0, cost: 23000, reach: 0.09, visitors: 0.55 },
  { id: 'ae-charis-fire-2026', name: 'Charis Fire Convention 2026', series: 'charis-fire', scope: 'church', start: '2026-03-27', end: '2026-03-29', sessions: ['Friday night', 'Saturday', 'Sunday'], capacity: 1800, fee: 50, cost: 64000, reach: 0.34 },
  { id: 'ae-youth-camp-2026', name: 'Youth Camp 2026', series: 'youth-camp', scope: 'church', start: '2026-08-09', end: '2026-08-15', sessions: ['Opening night', 'Day 2', 'Day 3', 'Day 4', 'Day 5', 'Day 6', 'Closing'], capacity: 320, fee: 160, cost: 46000, reach: 0.125 },
  { id: 'ae-carols-ahodwo-2026', name: 'Carols Night, Ahodwo', series: 'carols-ahodwo', scope: 'ahodwo', start: '2026-12-18', end: '2026-12-18', sessions: ['Carols Night'], capacity: 900, fee: 0, cost: 9000, reach: 0.6, visitors: 0.35 },
  { id: 'ae-retreat-2026', name: 'Youth Leadership Retreat 2026', series: 'leadership-retreat', scope: 'church', start: '2026-11-20', end: '2026-11-22', sessions: ['Friday evening', 'Saturday', 'Sunday'], capacity: 90, fee: 200, cost: 18800, reach: 0.032 },
];

function programmes(r: Rng, people: APerson[], visitors: AVisitor[]): AEvent[] {
  return EVENTS.map((e) => {
    const inScope = (b: BranchId) => e.scope === 'church' || e.scope === b;
    const pool = people.filter((p) => memberOn(p, e.start) && inScope(branchOn(p, e.start)));
    const fee = e.fee * 100;
    const open = addDays(e.start, -42);
    const registrations: ARegistration[] = [];
    const cap = e.capacity;
    for (const p of pool) {
      if (registrations.length >= cap || !r.chance(e.reach)) continue;
      // Most people register in the last two weeks.
      const on = addDays(e.start, -Math.min(42, Math.round(Math.abs(r.lognormal(7, 0.9)))));
      const x = r.next();
      const paid = fee === 0 ? 0 : x < 0.8 ? fee : x < 0.92 ? Math.round(fee * (0.3 + r.next() * 0.5)) : 0;
      const attended = r.chance(paid === fee ? 0.9 : 0.62);
      const sessions = e.sessions.map((_, k) => attended && r.chance(k === 0 || k === e.sessions.length - 1 ? 0.92 : 0.78));
      if (attended && !sessions.some(Boolean)) sessions[0] = true;
      registrations.push({ person: p.i, on: on < open ? open : on, due: fee, paid, attended, sessions, feedback: attended && r.chance(0.4) ? (r.chance(0.55) ? 5 : r.chance(0.7) ? 4 : 3) : undefined });
    }
    // Visitors whose first visit came through the event (they register at the door).
    if (e.visitors) {
      for (const v of visitors) {
        if (!inScope(v.branchId) || v.firstVisit < e.start || v.firstVisit > addDays(e.end, 3) || !r.chance(e.visitors)) continue;
        registrations.push({ person: v.person, on: v.firstVisit, due: 0, paid: 0, attended: true, sessions: e.sessions.map((_, k) => k === e.sessions.length - 1 || r.chance(0.5)), firstVisit: true });
      }
    }
    return { id: e.id, name: e.name, series: e.series, scope: e.scope, start: e.start, end: e.end, sessions: e.sessions.map((name, k) => ({ name, date: addDays(e.start, Math.min(k, Math.round((Date.parse(e.end) - Date.parse(e.start)) / 864e5))) })), capacity: e.capacity, fee, cost: e.cost * 100, registrations };
  });
}

/** Pairs of records in the same branch that look alike: about 1% of records. */
function duplicates(r: Rng, people: APerson[]): ADuplicate[] {
  const out: ADuplicate[] = [];
  const byBranch = new Map<BranchId, APerson[]>();
  for (const p of people) {
    const b = p.branches[p.branches.length - 1].branchId;
    byBranch.set(b, [...(byBranch.get(b) ?? []), p]);
  }
  for (const list of byBranch.values())
    for (let k = 0; k + 1 < list.length; k++) {
      const rate = list[k].branches[0].branchId === 'branch-6' ? 0.016 : 0.006;
      if (r.chance(rate)) out.push({ a: list[k].i, b: list[k + 1].i, strength: r.int(30, 95) });
    }
  return out;
}

/** Paused between parts so the dataset can be built in slices; the parts run in the same order either way. */
export function* extrasSteps(people: APerson[], groups: AGroup[], visitors: AVisitor[]) {
  const r = rng(20261224);
  const duties = rosters(r, groups);
  yield;
  const sched = schedules(r);
  yield;
  const progs = programmes(r, people, visitors);
  yield;
  return { duties, schedules: sched, programmes: progs, duplicates: duplicates(r, people) };
}

/* ---------------- profile facts ---------------- */

function hash(key: string, person: number): number {
  let h = 2166136261 ^ person;
  for (let k = 0; k < key.length; k++) h = Math.imul(h ^ key.charCodeAt(k), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

export type Marital = 'Single' | 'Married' | 'Widowed' | 'Divorced or separated' | 'Not recorded';
export const MARITAL: Marital[] = ['Single', 'Married', 'Widowed', 'Divorced or separated', 'Not recorded'];

/** Stable per person; under 22s are single. */
export function maritalOf(p: APerson, age: number): Marital {
  const x = hash('marital', p.i);
  if (x < 0.03) return 'Not recorded';
  if (age < 22) return 'Single';
  if (age >= 60 && x < 0.2) return 'Widowed';
  return x < 0.62 ? 'Married' : x < 0.94 ? 'Single' : x < 0.97 ? 'Divorced or separated' : 'Widowed';
}

export type ProfileGap = 'Phone' | 'Date of birth' | 'Locality' | 'Marital status';

/** What is missing from a record. Branch 6 keeps poorer records. */
export function profileGaps(p: APerson): ProfileGap[] {
  const weak = p.branches[0].branchId === 'branch-6' ? 2.4 : 1;
  const gaps: ProfileGap[] = [];
  if (hash('phone', p.i) < 0.06 * weak) gaps.push('Phone');
  if (hash('dob', p.i) < 0.04 * weak) gaps.push('Date of birth');
  if (hash('locality', p.i) < 0.02 * weak) gaps.push('Locality');
  if (hash('marital', p.i) < 0.03) gaps.push('Marital status');
  return gaps;
}

/** Wedding date for a married person whose People record has none: a stable sample date. */
export function sampleWedding(p: APerson, age: number): string | null {
  if (maritalOf(p, age) !== 'Married') return null;
  const years = 1 + Math.floor(hash('wed-years', p.i) * Math.max(1, age - 22));
  return addDays(`${Number(TODAY.slice(0, 4)) - years}-01-01`, Math.floor(hash('wed-day', p.i) * 365));
}

/** Bible study classes. A person's class follows their stage and age, so the sample stays the same. */
export const BIBLE_CLASSES = ['New believers', 'Youth', 'Young adults', 'Adults'] as const;
export type BibleClass = (typeof BIBLE_CLASSES)[number];

/** The teacher of a class: one of the branch's group leaders, the same every time. */
export function classTeacher(leaders: number[], cls: BibleClass): number | null {
  if (!leaders.length) return null;
  return leaders[Math.floor(hash(`teacher-${cls}`, leaders.length) * leaders.length)];
}
