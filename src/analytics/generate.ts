import { HOW_HEARD_OPTIONS, INVITING_MEMBERS, OUTREACH_ASSIGNEE_POOL } from '../data/akwaabaData';
import { INITIAL_PEOPLE } from '../data/peopleData';
import { BRANCH_IDS } from '../settings/branches';
import { residentPastorOf } from '../settings/org';
import { SEED_STATE } from '../settings/seed';
import { BranchId } from '../settings/types';
import { extrasSteps } from './generateExtras';
import { rng, Rng } from './rng';
import { CHRISTMAS_SUNDAYS } from './specialDays';
import { addDays, DATA_START, dayNumber, eachDay, firstSunday, NOW, sundaysBetween, TODAY, weekday } from './time';
import { ACareItem, AGroup, AMeeting, APerson, ASession, AVisitor, Dataset, ExitKind, GroupKind, MembershipEvent, ServiceType, StageId } from './types';

/**
 * Sample data for analytics: 18 months of records for the 9 branches, built in memory from a
 * fixed seed so every load gives the same numbers. Nothing here is saved in the browser.
 *
 * Stories the spec asks for, so the analysis has something real to find:
 * - Easter and Christmas rises, Koinonia Sundays a little higher, a dip in August.
 * - Branch 3: about a quarter of its regulars stop coming from mid November 2026 (fewer people, same frequency).
 * - Branch 6: 5 of the last 12 Sundays and most midweek services have no attendance recorded.
 * - Branch 8: a small branch with under 20 first time visitors a quarter.
 * - The December 2026 Encounter was postponed, so people wait longer before Encounter.
 * - Branch 4 used a headcount on 20 Dec 2026 (check in tablets offline).
 */

interface Plan {
  members: number;
  visitorsPerWeek: number;
  /** Chance a visitor is contacted inside 72 hours. */
  contactInTime: number;
  localities: string[];
}

const PLAN: Record<BranchId, Plan> = {
  ahodwo: { members: 920, visitorsPerWeek: 12, contactInTime: 0.91, localities: ['Nhyiaeso', 'Ahodwo', 'Atonsu', 'Adum'] },
  'branch-1': { members: 310, visitorsPerWeek: 5, contactInTime: 0.88, localities: ['Santasi', 'Kwadaso'] },
  'branch-2': { members: 295, visitorsPerWeek: 5.5, contactInTime: 0.72, localities: ['Ayeduase', 'Kotei'] },
  'branch-3': { members: 268, visitorsPerWeek: 4, contactInTime: 0.85, localities: ['Asokwa', 'Atonsu'] },
  'branch-4': { members: 234, visitorsPerWeek: 3.6, contactInTime: 0.7, localities: ['Daban', 'Kaase'] },
  'branch-5': { members: 220, visitorsPerWeek: 3.4, contactInTime: 0.86, localities: ['Suame', 'Bantama'] },
  'branch-6': { members: 215, visitorsPerWeek: 3, contactInTime: 0.68, localities: ['Tafo', 'Pankrono'] },
  'branch-7': { members: 198, visitorsPerWeek: 3.8, contactInTime: 0.9, localities: ['Ejisu', 'Fumesua'] },
  'branch-8': { members: 180, visitorsPerWeek: 1.1, contactInTime: 0.82, localities: ['Trede', 'Esreso'] },
};

/** Encounter sessions. December 2026 was postponed. */
export const ENCOUNTER_DATES = ['2025-03-15', '2025-06-14', '2025-09-20', '2025-12-13', '2026-03-14', '2026-06-13', '2026-09-12'];
const BRANCH3_FALL_FROM = '2026-11-15';
const VISITORS_FROM = '2025-01-05';

const FIRST_M = ['Kwame', 'Kofi', 'Kwabena', 'Yaw', 'Kojo', 'Kwaku', 'Kwasi', 'Emmanuel', 'Samuel', 'Daniel', 'Isaac', 'Prince', 'Joseph', 'Francis', 'Michael', 'Richard', 'Eric', 'Stephen', 'Collins', 'Ebenezer', 'Nana', 'Fiifi', 'Gideon', 'Bernard', 'Patrick'];
const FIRST_F = ['Ama', 'Akosua', 'Abena', 'Akua', 'Yaa', 'Afia', 'Adwoa', 'Efua', 'Esi', 'Grace', 'Comfort', 'Gifty', 'Mercy', 'Joyce', 'Patience', 'Linda', 'Beatrice', 'Eunice', 'Priscilla', 'Rita', 'Doris', 'Vida', 'Agnes', 'Felicia', 'Sandra'];
const SURNAMES = ['Mensah', 'Owusu', 'Asante', 'Boateng', 'Osei', 'Agyei', 'Appiah', 'Frimpong', 'Darko', 'Badu', 'Nyarko', 'Kusi', 'Amoah', 'Opoku', 'Sarpong', 'Addo', 'Antwi', 'Bonsu', 'Ofori', 'Acheampong', 'Adjei', 'Asamoah', 'Boakye', 'Danso', 'Gyamfi', 'Kyei', 'Ansah', 'Tetteh', 'Yeboah', 'Wiredu', 'Poku', 'Manu', 'Twum', 'Amponsah', 'Nkansah'];
const DEPARTMENTS = ['Choir', 'Ushering', 'Protocol', 'Media', 'Children ministry', 'Youth', 'Welfare', 'Evangelism'];
const PRAYER_TYPES = ['Health', 'Family', 'Finance', 'Career', 'Spiritual growth', 'Other'];
const CASE_TYPES = ['Hospital visit', 'Bereavement', 'Counselling', 'Marriage support', 'Welfare'];
const SOURCE_RETURN: Record<string, number> = { Invited: 0.55, 'Walk-in': 0.33, Social: 0.3, Outreach: 0.4, 'Radio / TV': 0.25, Event: 0.36 };
const SOURCE_WEIGHT: [string, number][] = [['Invited', 0.38], ['Walk-in', 0.2], ['Social', 0.15], ['Outreach', 0.12], ['Radio / TV', 0.05], ['Event', 0.1]];
const AGE_MIX: [number, number, number][] = [[0, 12, 0.12], [13, 17, 0.08], [18, 24, 0.15], [25, 34, 0.2], [35, 59, 0.35], [60, 85, 0.1]];

const weighted = <T,>(r: Rng, list: [T, number][]): T => {
  let x = r.next() * list.reduce((a, [, w]) => a + w, 0);
  for (const [v, w] of list) if ((x -= w) <= 0) return v;
  return list[0][0];
};

export const parseLongDate = (s: string) => {
  const d = new Date(`${s} 12:00 UTC`);
  return Number.isNaN(d.getTime()) ? '2018-01-01' : d.toISOString().slice(0, 10);
};

export function memberOn(p: APerson, date: string): boolean {
  for (const s of p.member) if (s.from <= date && (!s.to || date <= s.to)) return true;
  return false;
}

export function branchOn(p: APerson, date: string): BranchId {
  let b = p.branches[0].branchId;
  for (const s of p.branches) if (s.from <= date) b = s.branchId;
  return b;
}

/**
 * The generator, paused at each `yield` so it can be run in slices (loadDataset) or all at once
 * (generateDataset). Pausing never changes the numbers: the steps run in the same order either way.
 */
function* datasetSteps(): Generator<void, Dataset, void> {
  const r = rng(20261223);
  const people: APerson[] = [];
  const events: MembershipEvent[] = [];
  /** Chance of attending a Sunday service in a normal week. */
  const prop: number[] = [];
  /** Chance of also coming to Bible study. */
  const bibleStudy: number[] = [];
  const lapsed = new Set<number>();
  const lastSunday = sundaysBetween(addDays(TODAY, -6), TODAY)[0] ?? addDays(TODAY, -weekday(TODAY));
  const windowDays = dayNumber(lastSunday) - dayNumber(DATA_START);

  const drawProp = (newMember = false) => {
    const x = r.next();
    // New members: most settle in, about a quarter drift away during their first year.
    if (newMember) return x < 0.5 ? 0.62 + r.next() * 0.3 : x < 0.76 ? 0.32 + r.next() * 0.25 : 0.04 + r.next() * 0.14;
    if (x < 0.42) return 0.7 + r.next() * 0.25;
    if (x < 0.67) return 0.4 + r.next() * 0.3;
    if (x < 0.82) return 0.15 + r.next() * 0.25;
    return 0.02 + r.next() * 0.13;
  };
  const drawDob = (minAge?: number, maxAge?: number) => {
    const [lo, hi] = minAge !== undefined && maxAge !== undefined ? [minAge, maxAge] : weighted(r, AGE_MIX.map(([a, b, w]) => [[a, b] as [number, number], w]));
    const age = r.int(lo, hi);
    return addDays(TODAY, -Math.round(age * 365.25) - r.int(0, 364));
  };
  const add = (p: Omit<APerson, 'i' | 'id'>, attend: number) => {
    const i = people.length;
    people.push({ ...p, i, id: `ap-${i + 1}` });
    prop.push(attend);
    bibleStudy.push(r.chance(0.3) ? 0.6 + r.next() * 0.25 : 0.02);
    return i;
  };
  const name = (g: 'M' | 'F') => `${r.pick(g === 'M' ? FIRST_M : FIRST_F)} ${r.pick(SURNAMES)}`;

  /* 1. The 20 hand-written People records that are members (or left during the window). */
  const exits: Record<string, [ExitKind, string]> = { 'PER-1014': ['deceased', '2026-05-10'], 'PER-1015': ['relocated', '2026-02-15'] };
  for (const rec of INITIAL_PEOPLE) {
    const exit = exits[rec.id];
    if (rec.membershipStatus !== 'Member' && !exit) continue;
    // Kofi (p-5) moved to Ahodwo (Main) after this sample was drawn; he stays where he was so the generated numbers do not shift.
    const branchId = (rec.id === 'p-5' ? 'branch-2' : rec.branchId) as BranchId;
    const from = parseLongDate(rec.joinedDate);
    const i = add(
      {
        name: rec.fullName,
        gender: rec.gender === 'Female' ? 'F' : 'M',
        dob: parseLongDate(rec.dob),
        locality: rec.locality,
        branches: [{ from: '2000-01-01', branchId }],
        member: [{ from, ...(exit ? { to: exit[1] } : {}) }],
        exit: exit?.[0],
        inDepartment: rec.departments.length > 0,
        tithes: rec.tithePaidThisPeriod,
        exempt: rec.status === 'Exempt',
        recordId: rec.id,
      },
      rec.attendanceRate / 100,
    );
    events.push({ person: i, date: from, kind: 'joined', branchId });
    if (exit) events.push({ person: i, date: exit[1], kind: exit[0], branchId });
  }

  /* 2. Members already in each branch when the window starts. */
  for (const b of BRANCH_IDS) {
    const plan = PLAN[b];
    // Enough at the start that joins minus exits lands near today's size.
    const start = Math.round(plan.members - plan.visitorsPerWeek * 77 * 0.135 + plan.members * 0.05) - people.filter((p) => p.branches[0].branchId === b).length;
    for (let k = 0; k < start; k++) {
      const gender = r.chance(0.53) ? 'F' : 'M';
      const from = addDays(DATA_START, -r.int(30, 365 * 20));
      const i = add(
        {
          name: name(gender),
          gender,
          dob: drawDob(),
          locality: r.pick(plan.localities),
          branches: [{ from: '2000-01-01', branchId: b }],
          member: [{ from }],
          inDepartment: false,
          tithes: false,
          exempt: r.chance(0.01),
        },
        drawProp(),
      );
      events.push({ person: i, date: from, kind: 'joined', branchId: b });
      // About 5% leave during the 18 months; some come back, some move branch.
      if (r.chance(0.05)) {
        const date = addDays(DATA_START, r.int(14, windowDays - 7));
        const kind = weighted<ExitKind | 'transfer'>(r, [['left', 0.45], ['relocated', 0.3], ['deceased', 0.1], ['transfer', 0.15]]);
        const p = people[i];
        if (kind === 'transfer') {
          const to = r.pick(BRANCH_IDS.filter((x) => x !== b));
          p.branches.push({ from: date, branchId: to });
          events.push({ person: i, date, kind: 'transfer-out', branchId: b }, { person: i, date, kind: 'transfer-in', branchId: to });
        } else {
          p.member[0].to = date;
          p.exit = kind;
          events.push({ person: i, date, kind, branchId: b });
          const back = addDays(date, r.int(70, 280));
          if (kind === 'left' && r.chance(0.12) && back <= TODAY) {
            p.member.push({ from: back });
            p.exit = undefined;
            events.push({ person: i, date: back, kind: 'returned', branchId: b });
          }
        }
      }
    }
  }
  yield;
  // Branch 3: about a quarter of the regulars stop coming from mid November 2026.
  people.forEach((p, i) => {
    if (p.branches[0].branchId === 'branch-3' && !p.recordId && prop[i] >= 0.45 && r.chance(0.4)) lapsed.add(i);
  });

  /* 3. Visitors and the pathway. */
  const visitors: AVisitor[] = [];
  const visitsAt = new Map<string, number[]>();
  const noteVisit = (b: BranchId, date: string, person: number) => {
    const key = `${b}|${date}`;
    const list = visitsAt.get(key);
    if (list) list.push(person);
    else visitsAt.set(key, [person]);
  };
  const boost = (date: string) =>
    date === '2026-04-05' ? 2.2 : CHRISTMAS_SUNDAYS.includes(date) ? 1.8 : date === firstSunday(date.slice(0, 7)) ? 1.25 : date.slice(5, 7) === '08' ? 0.8 : 1;
  const nextSundayAfter = (date: string, minDays: number, maxDays: number) => {
    const d = addDays(date, r.int(minDays, maxDays));
    return addDays(d, (7 - weekday(d)) % 7);
  };

  for (const sunday of sundaysBetween(VISITORS_FROM, lastSunday)) {
    yield;
    for (const b of BRANCH_IDS) {
      const plan = PLAN[b];
      const n = r.poisson(plan.visitorsPerWeek * boost(sunday));
      for (let k = 0; k < n; k++) {
        const gender = r.chance(0.55) ? 'F' : 'M';
        const source = weighted(r, SOURCE_WEIGHT);
        const person = add(
          { name: name(gender), gender, dob: drawDob(16, 48), locality: r.pick(plan.localities), branches: [{ from: sunday, branchId: b }], member: [], inDepartment: false, tithes: false, exempt: false, visitor: visitors.length },
          0,
        );
        // First contact by the Outreach team.
        let hours: number | undefined;
        if (r.chance(plan.contactInTime)) hours = Math.min(71, Math.max(1, r.lognormal(14, 0.7)));
        else if (r.chance(0.7)) hours = 72 + r.lognormal(40, 0.5);
        const contactAt = hours !== undefined ? new Date(Date.parse(`${sunday}T12:00:00Z`) + hours * 3600000).toISOString() : undefined;
        const contacted = contactAt && contactAt <= NOW ? contactAt : undefined;
        const v: AVisitor = {
          i: visitors.length,
          person,
          branchId: b,
          firstVisit: sunday,
          visits: [sunday],
          source,
          invitedBy: source === 'Invited' ? r.pick(INVITING_MEMBERS) : undefined,
          firstContactAt: contacted,
          attempts: contacted ? r.int(1, 2) : r.int(0, 3),
          owner: r.chance(0.93) ? r.pick(OUTREACH_ASSIGNEE_POOL).name : undefined,
          stages: {},
        };
        visitors.push(v);

        // Return visits: quick contact is linked with more returns.
        const speedBonus = hours === undefined ? -0.18 : hours <= 24 ? 0.1 : hours <= 72 ? 0.03 : -0.08;
        let last = sunday;
        const visit = (date: string) => {
          if (date > lastSunday) return false;
          v.visits.push(date);
          last = date;
          return true;
        };
        if (r.chance(SOURCE_RETURN[source] + speedBonus) && visit(nextSundayAfter(sunday, 1, 36))) {
          if (r.chance(0.6) && visit(nextSundayAfter(last, 1, 24))) {
            v.stages.regular = last;
            const stage = (id: StageId, date: string) => {
              if (date > TODAY) return false;
              v.stages[id] = date;
              return true;
            };
            let until = addDays(last, 112);
            if (r.chance(0.65) && stage('nmc-enrolled', nextSundayAfter(last, 7, 21))) {
              until = addDays(v.stages['nmc-enrolled']!, 49 + 180);
              if (r.chance(0.8) && stage('nmc-completed', addDays(v.stages['nmc-enrolled']!, 49))) {
                const enc = ENCOUNTER_DATES.find((d) => d >= addDays(v.stages['nmc-completed']!, 7));
                if (enc && r.chance(0.88) && stage('encounter', enc)) {
                  const out = nextSundayAfter(enc, 8, 14);
                  if (r.chance(0.95) && stage('passed-out', out)) {
                    until = out;
                    const p = people[person];
                    p.member.push({ from: out });
                    prop[person] = drawProp(true);
                    events.push({ person, date: out, kind: 'joined', branchId: b });
                    if (r.chance(0.62) && stage('department', addDays(out, r.int(28, 70)))) {
                      p.inDepartment = true;
                      if (r.chance(0.55)) stage('threshingfield', addDays(v.stages.department!, 42));
                    }
                  }
                }
              }
            }
            // Keeps coming most weeks until passing out or drifting away.
            for (let d = addDays(last, 7); d < until && d <= lastSunday; d = addDays(d, 7)) if (r.chance(0.6)) visit(d);
          }
        }
        v.visits.forEach((d) => d >= DATA_START && noteVisit(b, d, person));
      }
    }
  }

  // Tithe and department facts for the activity rule.
  people.forEach((p, i) => {
    if (p.recordId) return;
    if (p.member.length) {
      p.tithes = p.tithes || r.chance(Math.min(0.93, 0.4 + prop[i] * 0.6));
      p.inDepartment = p.inDepartment || r.chance(0.42 * (0.5 + prop[i]));
    }
  });

  /* 4. Services and attendance. */
  const sessions: ASession[] = [];
  const special: Record<string, string> = { '2025-12-25': 'Christmas', '2025-12-31': 'Watch Night', '2026-04-03': 'Good Friday' };
  const lastSundays = sundaysBetween(addDays(lastSunday, -77), lastSunday);
  const b6Missing = new Set([0, 2, 5, 7, 10].map((k) => lastSundays[lastSundays.length - 1 - k]));

  /** How a day shifts everyone's chance of coming: [pull towards 1, multiplier]. Worked out once per day. */
  const dayEffect = (date: string, type: ServiceType): [number, number] => {
    if (type === 'midweek') return [0, 0.38];
    if (type === 'special') return [0, 0.6];
    if (type !== 'sunday') return [0, 1];
    const pull = date === '2026-04-05' ? 0.45 : CHRISTMAS_SUNDAYS.includes(date) ? 0.3 : date === firstSunday(date.slice(0, 7)) ? 0.08 : 0;
    return [pull, date.slice(5, 7) === '08' ? 0.93 : 1];
  };

  for (const b of BRANCH_IDS) {
    const pool = people.filter((p) => p.branches.some((s) => s.branchId === b) && p.member.length).map((p) => p.i);
    const days = eachDay(DATA_START, TODAY).filter((d) => weekday(d) === 0 || weekday(d) === 3 || special[d]);
    for (const date of days) {
      yield;
      const types: ServiceType[] = special[date] ? ['special'] : weekday(date) === 0 ? ['sunday', 'bible-study'] : ['midweek'];
      let mainPresent: Set<number> | null = null;
      // Members of this branch on the day, shared by the Sunday service and Bible study.
      const here = pool.filter((i) => memberOn(people[i], date) && branchOn(people[i], date) === b);
      const fallen = date >= BRANCH3_FALL_FROM;
      for (const type of types) {
        const present: number[] = [];
        const [pull, mult] = dayEffect(date, type);
        for (const i of here) {
          if (type === 'bible-study') {
            const came = mainPresent!.has(i);
            if (r.chance(came ? bibleStudy[i] : bibleStudy[i] * 0.05)) present.push(i);
          } else {
            const p = fallen && lapsed.has(i) ? 0.02 : prop[i];
            if (r.chance((p + (1 - p) * pull) * mult)) present.push(i);
          }
        }
        let firstTimers = 0;
        if (type === 'sunday') {
          for (const v of visitsAt.get(`${b}|${date}`) ?? []) {
            if (!memberOn(people[v], date)) present.push(v);
            if (visitors[people[v].visitor!]?.firstVisit === date) firstTimers++;
          }
          mainPresent = new Set(present);
        }
        let recorded = true;
        let mode: ASession['mode'] = 'individual';
        if (b === 'branch-6' && (type === 'sunday' || type === 'bible-study') && b6Missing.has(date)) recorded = false;
        if (type === 'midweek' && (b === 'branch-6' ? !r.chance(0.45) : r.chance(0.03))) recorded = false;
        if (type === 'sunday' && ((b === 'branch-4' && date === '2026-12-20') || ((b === 'branch-7' || b === 'branch-8') && r.chance(0.12)))) mode = 'headcount';
        sessions.push({
          id: `as-${b}-${date}-${type}`,
          branchId: b,
          date,
          type,
          recorded,
          mode,
          present: recorded && mode === 'individual' ? Int32Array.from(present) : new Int32Array(0),
          headcount: recorded && mode === 'headcount' ? present.length : 0,
          firstTimers: recorded ? firstTimers : 0,
        });
      }
    }
  }

  /* 5. Groups and meetings. */
  const groups: AGroup[] = [];
  const meetings: AMeeting[] = [];
  const meetingDay = (kind: GroupKind) => (kind === 'Homecell' ? 3 : kind === 'Department' ? 6 : 2);
  for (const b of BRANCH_IDS) {
    yield;
    const plan = PLAN[b];
    const members = people.filter((p) => memberOn(p, TODAY) && branchOn(p, TODAY) === b);
    const cells: AGroup[] = [];
    const cellCount = Math.max(2, Math.round(plan.members / 30));
    for (let k = 0; k < cellCount; k++) {
      const locality = plan.localities[k % plan.localities.length];
      cells.push({ id: `ag-${b}-hc-${k + 1}`, name: `${locality} Homecell ${String.fromCharCode(65 + Math.floor(k / plan.localities.length))}`, kind: 'Homecell', branchId: b, locality, members: [], leaders: [], stoppedAfter: r.chance(0.07) ? '2026-11-15' : undefined });
    }
    const depts: AGroup[] = DEPARTMENTS.slice(0, plan.members > 250 ? 8 : 5).map((d) => ({ id: `ag-${b}-${d.toLowerCase().replace(/\s+/g, '-')}`, name: d, kind: 'Department' as const, branchId: b, locality: plan.localities[0], members: [], leaders: [] }));
    const prayer: AGroup = { id: `ag-${b}-prayer`, name: 'Intercessory prayer', kind: 'Prayer', branchId: b, locality: plan.localities[0], members: [], leaders: [] };
    for (const p of members) {
      if (r.chance(0.58)) {
        const local = cells.filter((c) => c.locality === p.locality);
        r.pick(local.length ? local : cells).members.push(p.i);
      }
      if (p.inDepartment) r.pick(depts).members.push(p.i);
      if (r.chance(0.08)) prayer.members.push(p.i);
    }
    for (const g of [...cells, ...depts, prayer]) {
      g.leaders = g.members.slice(0, g.members.length > 12 ? 2 : 1);
      groups.push(g);
      const rate = 0.45 + r.next() * 0.4;
      const firstDay = addDays(DATA_START, (meetingDay(g.kind) - weekday(DATA_START) + 7) % 7);
      for (const date of eachDay(firstDay, TODAY, 7)) {
        if (g.stoppedAfter && date > g.stoppedAfter) break;
        let present = 0;
        for (let k = 0; k < g.members.length; k++) if (r.chance(rate)) present++;
        meetings.push({ group: g.id, date, present, expected: g.members.length });
      }
    }
  }

  /* 6. Prayer requests and pastoral cases (counts only leave this module). */
  const care: ACareItem[] = [];
  const sizeWeights: [BranchId, number][] = BRANCH_IDS.map((b) => [b, PLAN[b].members]);
  for (const monday of eachDay(addDays(DATA_START, (8 - weekday(DATA_START)) % 7), TODAY, 7)) {
    yield;
    const items: ['prayer' | 'case', number][] = [['prayer', r.poisson(5.5)], ['case', r.poisson(1.3)]];
    for (const [kind, n] of items) {
      for (let k = 0; k < n; k++) {
        const branchId = weighted(r, sizeWeights);
        const openedAt = addDays(monday, r.int(0, 6));
        if (openedAt > TODAY) continue;
        const slow = branchId === 'branch-2' ? 2.5 : 1;
        const respond = r.chance(0.94) ? Math.round(r.lognormal(1.2, 0.9) * slow) : undefined;
        const firstResponseAt = respond !== undefined && addDays(openedAt, respond) <= TODAY ? addDays(openedAt, respond) : undefined;
        const close = firstResponseAt && r.chance(0.85) ? addDays(firstResponseAt, Math.round(r.lognormal(6, 0.8))) : undefined;
        care.push({
          id: `ac-${care.length + 1}`,
          kind,
          type: r.pick(kind === 'prayer' ? PRAYER_TYPES : CASE_TYPES),
          branchId,
          openedAt,
          firstResponseAt,
          closedAt: close && close <= TODAY ? close : undefined,
          anonymous: kind === 'prayer' && r.chance(0.15),
          carer: residentPastorOf(SEED_STATE, branchId) ?? 'Resident Pastor',
        });
      }
    }
  }

  yield;
  events.sort((a, b) => a.date.localeCompare(b.date));
  yield;
  const extras = yield* extrasSteps(people, groups, visitors);
  return { start: DATA_START, today: TODAY, people, events, sessions, visitors, groups, meetings, care, ...extras };
}

export function generateDataset(): Dataset {
  const steps = datasetSteps();
  for (;;) {
    const s = steps.next();
    if (s.done) return s.value;
  }
}

let cached: Dataset | null = null;
let building: Promise<Dataset> | null = null;
/** The sample dataset, built once on first use. */
export function getDataset(): Dataset {
  if (!cached) cached = generateDataset();
  return cached;
}

/**
 * The same dataset, built in slices of about 40ms with a break between each, so opening a page never
 * freezes it while the figures are made. If something needs it at once meanwhile, getDataset wins.
 */
export function loadDataset(): Promise<Dataset> {
  if (cached) return Promise.resolve(cached);
  building ??= new Promise<Dataset>((resolve, reject) => {
    const steps = datasetSteps();
    const slice = () => {
      try {
        const until = performance.now() + 40;
        while (!cached) {
          const s = steps.next();
          if (s.done) cached = s.value;
          else if (performance.now() > until) return void setTimeout(slice, 0);
        }
        resolve(cached);
      } catch (e) {
        building = null;
        reject(e);
      }
    };
    setTimeout(slice, 0);
  });
  return building;
}

/* ---------------- facts worked out per check in ---------------- */

/** Stable 0..1 number for a session and person, so a check in always has the same method. */
function unit(session: string, person: number): number {
  let h = 2166136261 ^ person;
  for (let k = 0; k < session.length; k++) h = Math.imul(h ^ session.charCodeAt(k), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

export type CheckInMethod = 'Self check in' | 'Usher' | 'Roll call' | 'Import';
export const CHECK_IN_METHODS: CheckInMethod[] = ['Self check in', 'Usher', 'Roll call', 'Import'];

/** How a person was checked in to a session (people checked in by name only). */
export function checkInMethod(s: ASession, person: number): CheckInMethod {
  const u = unit(s.id, person);
  const self = s.branchId === 'ahodwo' ? 0.52 : 0.3;
  return u < self ? 'Self check in' : u < self + 0.4 ? 'Usher' : u < 0.95 ? 'Roll call' : 'Import';
}

/** Checked in after the service started. */
export const arrivedLate = (s: ASession, person: number) => unit(`${s.id}|late`, person) < (s.type === 'sunday' ? 0.16 : 0.1);

export type FollowUpOutcome = 'Came back' | 'Reached, not back yet' | 'No answer' | 'Not tried yet';
export const FOLLOW_UP_OUTCOMES: FollowUpOutcome[] = ['Came back', 'Reached, not back yet', 'No answer', 'Not tried yet'];

export function followUpOutcome(v: AVisitor): FollowUpOutcome {
  if (v.visits.length > 1) return 'Came back';
  if (v.firstContactAt) return 'Reached, not back yet';
  return v.attempts > 0 ? 'No answer' : 'Not tried yet';
}
