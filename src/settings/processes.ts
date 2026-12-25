import { ASSIM_STAGES, AssimPersonCard, AssimStageConfig, AssimStageId } from '../data/assimilationData';
import type { FollowUpTask } from '../data/followUpData';
import type { ActivityStatus, PersonRecord } from '../data/peopleData';
import { BRANCH_REGISTRY, branchIdFromName } from './branches';
import { getSetting } from './resolver';
import { BranchId, ScopeId, SettingValue, Snapshot } from './types';

/**
 * Pathway, follow up and activity status (ST8 to ST10). Numbers live in the settings
 * registry (so branches can inherit or customise time limits); the stage details and the
 * outcome and exemption lists live here. The server must apply the same rules.
 */

/* ---------------- state ---------------- */

export interface StageDetail {
  owner: string;
  /** Plain words for stages whose rule is not a number setting. */
  rule: string;
  /** Message sent when someone enters the stage. Empty sends nothing. */
  message: string;
  /** Next action shown on the card after a move. */
  nextAction: string;
}

export interface OutcomeDef {
  name: string;
  /** Logging this outcome lets the task close. */
  closes: boolean;
  /** Counts toward the unreachable attempts limit. */
  unreachable: boolean;
  archived?: boolean;
}

export interface ProcessesState {
  stages: Record<AssimStageId, StageDetail>;
  outcomes: OutcomeDef[];
  exemptions: { name: string; archived?: boolean }[];
}

const NEXT_ACTIONS: Record<AssimStageId, string> = {
  first: 'Contact within the follow up window',
  regular: 'Offer NMC',
  nmc: 'Lesson reminder',
  encounter: 'Book Encounter session',
  passout: 'Approval pending',
  member: 'Place in dept',
  dept: 'Threshingfield ready',
  threshing: 'Celebrate completion',
};

const MESSAGES: Partial<Record<AssimStageId, string>> = {
  first: 'Welcome SMS',
  regular: 'NMC invitation SMS',
  nmc: 'Lesson reminder SMS',
  passout: 'Passing out date SMS',
  member: 'Membership number SMS',
};

/** The visits rule finishes the first stage; a regular visitor finishes by joining a class. */
const RULES: Partial<Record<AssimStageId, string>> = { regular: 'Enrolled in an NMC cohort' };

export const SEED_PROCESSES: ProcessesState = {
  stages: Object.fromEntries(
    ASSIM_STAGES.map((s) => [s.id, { owner: s.owner, rule: RULES[s.id] ?? s.completionRule, message: MESSAGES[s.id] ?? '', nextAction: NEXT_ACTIONS[s.id] }]),
  ) as Record<AssimStageId, StageDetail>,
  outcomes: [
    { name: 'Reached', closes: false, unreachable: false },
    { name: 'Not reachable', closes: false, unreachable: true },
    { name: 'Wrong number', closes: false, unreachable: true },
    { name: 'Prayer needed', closes: false, unreachable: false },
    { name: 'Interested in membership', closes: false, unreachable: false },
    { name: 'Attends another church', closes: true, unreachable: false },
    { name: 'Not interested', closes: true, unreachable: false },
    { name: 'Enrolled', closes: true, unreachable: false },
  ],
  exemptions: [{ name: 'Travelling' }, { name: 'Ill' }, { name: 'Studying abroad' }, { name: 'Other' }],
};

type WithProcesses = { processes?: ProcessesState };
export const processesOf = (s: WithProcesses): ProcessesState => s.processes ?? SEED_PROCESSES;

/** Passing out is the gate to membership: it cannot be renamed, skipped or given a new rule. */
export const LOCKED_STAGE: AssimStageId = 'passout';

/** Stages whose completion rule comes from number settings. */
export const RULE_SETTINGS: Partial<Record<AssimStageId, string[]>> = {
  first: ['pathway.regularVisits', 'pathway.regularWeeks'],
  nmc: ['pathway.nmcPass', 'pathway.makeUp'],
  threshing: ['pathway.threshingPass', 'pathway.makeUp'],
};

export const STALL_KEYS: Record<AssimStageId, string> = {
  first: 'pathway.stallFirst',
  regular: 'pathway.stallRegular',
  nmc: 'pathway.stallNmc',
  encounter: 'pathway.stallEncounter',
  passout: 'pathway.stallPassing',
  member: 'pathway.stallMember',
  dept: 'pathway.stallDept',
  threshing: 'pathway.stallThreshing',
};

/* ---------------- helpers ---------------- */

const num = (s: Snapshot, key: string, scope: ScopeId = 'church') => Number(getSetting(s, key, scope).value);
const str = (s: Snapshot, key: string, scope: ScopeId = 'church') => String(getSetting(s, key, scope).value);
const bool = (s: Snapshot, key: string, scope: ScopeId = 'church') => getSetting(s, key, scope).value === true;

/** Older modules name branches ('Branch 3'); settings use ids. Unknown names read the church value. */
export function scopeOfName(name: string | undefined): ScopeId {
  if (!name || name === 'All branches') return 'church';
  return branchIdFromName(name) ?? 'church';
}

/* ---------------- pathway (ST8) ---------------- */

export function completionRuleText(s: Snapshot, id: AssimStageId): string {
  if (id === 'first') return `${num(s, 'pathway.regularVisits')} visits in ${num(s, 'pathway.regularWeeks')} weeks`;
  if (id === 'nmc') return `${num(s, 'pathway.nmcPass')} of 7 weekly lessons${bool(s, 'pathway.makeUp') ? ', make up allowed' : ''}`;
  if (id === 'threshing') return `${num(s, 'pathway.threshingPass')} of 6 weekly lessons${bool(s, 'pathway.makeUp') ? ', make up allowed' : ''}`;
  return processesOf(s as WithProcesses).stages[id].rule;
}

/** The stage chain with the owner, rule and time limit in force for a branch (or the church). */
export function pathwayStages(s: Snapshot, scope: ScopeId = 'church'): AssimStageConfig[] {
  const details = processesOf(s as WithProcesses).stages;
  return ASSIM_STAGES.map((st) => ({
    ...st,
    owner: details[st.id].owner,
    completionRule: completionRuleText(s, st.id),
    stallLimitDays: num(s, STALL_KEYS[st.id], scope),
  }));
}

export const stallLimit = (s: Snapshot, stage: AssimStageId, branchName?: string) => num(s, STALL_KEYS[stage], scopeOfName(branchName));

const lessonCheck = (done: number, total: number, pass: number, daysInStage: number, makeUp: boolean, name: string) => {
  if (done >= pass) return undefined;
  const held = Math.min(total, Math.max(done, Math.floor(daysInStage / 7)));
  const missed = held - done;
  if (!makeUp && missed > total - pass) return `Cannot reach ${pass} of ${total} ${name} lessons; repeat in the next cohort`;
  return `${pass - done} more ${name} ${pass - done === 1 ? 'lesson' : 'lessons'} required (${done}/${total})${missed > 0 && makeUp ? ', make up allowed' : ''}`;
};

/** Recalculate a card's progress and what is missing from the church's completion rules. */
export function applyPathwayRules(s: Snapshot, p: AssimPersonCard): AssimPersonCard {
  const stall = stallLimit(s, p.stage, p.branch);
  if (p.stage === 'first') {
    const need = num(s, 'pathway.regularVisits');
    const weeks = num(s, 'pathway.regularWeeks');
    const done = Math.min(p.progressDone, need);
    const left = need - p.progressDone;
    return { ...p, stallLimit: stall, progressDone: done, progressTotal: need, progressLabel: `${done}/${need} visits`, missingRequirement: left > 0 ? `Needs ${left} more ${left === 1 ? 'visit' : 'visits'} within ${weeks} weeks` : undefined };
  }
  if (p.stage === 'nmc') return { ...p, stallLimit: stall, missingRequirement: lessonCheck(p.progressDone, 7, num(s, 'pathway.nmcPass'), p.daysInStage, bool(s, 'pathway.makeUp'), 'NMC') };
  if (p.stage === 'threshing') return { ...p, stallLimit: stall, missingRequirement: lessonCheck(p.progressDone, 6, num(s, 'pathway.threshingPass'), p.daysInStage, bool(s, 'pathway.makeUp'), 'Threshingfield') };
  return { ...p, stallLimit: stall };
}

export const isStalled = (p: AssimPersonCard) => p.daysInStage > (p.stallLimit ?? 0);

/* ---------------- follow up (ST9) ---------------- */

export interface FollowUpRules {
  firstContactHours: number;
  attempts: number;
  attemptWeeks: number;
  escalateTo: string;
  escalateThen: string;
  escalateAfterHours: number;
  assignment: string;
  closing: string[];
  unreachable: string[];
}

export function followUpRules(s: Snapshot, scope: ScopeId = 'church'): FollowUpRules {
  const outcomes = processesOf(s as WithProcesses).outcomes;
  return {
    firstContactHours: num(s, 'followUp.firstContactHours', scope),
    attempts: num(s, 'followUp.attempts', scope),
    attemptWeeks: num(s, 'followUp.attemptWeeks', scope),
    escalateTo: str(s, 'followUp.escalateTo', scope),
    escalateThen: str(s, 'followUp.escalateThen', scope),
    escalateAfterHours: num(s, 'followUp.escalateAfterHours', scope),
    assignment: str(s, 'followUp.assignment', scope),
    closing: outcomes.filter((o) => o.closes).map((o) => o.name),
    unreachable: outcomes.filter((o) => o.unreachable).map((o) => o.name),
  };
}

/** Fixed demo clock so sample tasks keep the same ages. */
export const DEMO_NOW = Date.parse('2026-12-24T12:00:00Z');
const HOUR = 3_600_000;

/** Hours after opening by which attempt `k` (1 based) must be made. Attempts spread over the window. */
export function attemptDueHours(r: FollowUpRules, k: number): number {
  const window = Math.max(r.firstContactHours, r.attemptWeeks * 7 * 24);
  if (k <= 1 || r.attempts <= 1) return k <= 1 ? r.firstContactHours : window;
  return Math.round(r.firstContactHours + ((Math.min(k, r.attempts) - 1) * (window - r.firstContactHours)) / (r.attempts - 1));
}

const span = (h: number) => (h >= 48 ? `${Math.floor(h / 24)}d` : `${Math.max(1, Math.round(h))}h`);

/** Due label, overdue flag and escalation for an open task, from the rules in force for its branch. */
export function followUpTiming(t: FollowUpTask, r: FollowUpRules, now = DEMO_NOW): Pick<FollowUpTask, 'dueLabel' | 'isOverdue' | 'escalation' | 'escalationLabel' | 'column'> {
  if (t.column === 'closed' || !t.openedAt) return { dueLabel: t.dueLabel, isOverdue: t.column !== 'closed' && t.isOverdue, escalation: t.escalation, escalationLabel: t.escalationLabel, column: t.column };
  const age = (now - Date.parse(t.openedAt)) / HOUR;
  const made = t.attempts.length;
  const dueAt = attemptDueHours(r, made + 1);
  const left = dueAt - age;
  const base = t.column === 'overdue' ? (made ? 'in-progress' : 'new') : t.column;
  if (left >= 0) {
    const label = made >= r.attempts ? `Close in ${span(left)}` : `Due in ${span(left)}`;
    return { dueLabel: label, isOverdue: false, escalation: 'assignee', escalationLabel: undefined, column: base };
  }
  const late = -left;
  const second = late >= r.escalateAfterHours;
  return {
    dueLabel: `Overdue ${span(late)}`,
    isOverdue: true,
    escalation: second ? 'resident-pastor' : 'team-lead',
    escalationLabel: second ? r.escalateThen : r.escalateTo,
    column: 'overdue',
  };
}

/** Close rule: a closing outcome was logged, or the unreachable attempts limit was reached. */
export function closeCheck(t: FollowUpTask, r: FollowUpRules): { allowed: boolean; reason: string } {
  const hit = t.attempts.find((a) => r.closing.includes(a.outcome));
  if (hit) return { allowed: true, reason: `${hit.outcome} logged` };
  const unreachable = t.attempts.filter((a) => r.unreachable.includes(a.outcome)).length;
  if (unreachable >= r.attempts) return { allowed: true, reason: `Unreachable after ${r.attempts} ${r.attempts === 1 ? 'attempt' : 'attempts'}` };
  return { allowed: false, reason: `Needs ${r.closing.join(', ') || 'a closing outcome'}, or ${r.attempts} unreachable attempts` };
}

/* ---------------- activity status (ST10) ---------------- */

export interface ActivityRule {
  minTrue: number;
  attendancePct: number;
  useTithe: boolean;
  useDepartment: boolean;
  statusMonths: number;
}

export const ACTIVITY_KEYS: (keyof ActivityRule)[] = ['minTrue', 'attendancePct', 'useTithe', 'useDepartment', 'statusMonths'];
export const activityKey = (k: keyof ActivityRule) => `activity.${k}`;

export function activityRule(s: Snapshot): ActivityRule {
  return {
    minTrue: num(s, 'activity.minTrue'),
    attendancePct: num(s, 'activity.attendancePct'),
    useTithe: bool(s, 'activity.useTithe'),
    useDepartment: bool(s, 'activity.useDepartment'),
    statusMonths: num(s, 'activity.statusMonths'),
  };
}

/** The rule with any unpublished drafts applied: what publishing would put in force. */
export function draftedActivityRule(s: Snapshot & { drafts: { key: string; scope: ScopeId; to?: SettingValue }[] }): ActivityRule {
  const r = activityRule(s);
  s.drafts.filter((d) => d.scope === 'church' && d.key.startsWith('activity.')).forEach((d) => {
    const k = d.key.slice('activity.'.length) as keyof ActivityRule;
    if (!ACTIVITY_KEYS.includes(k) || d.to === undefined) return;
    (r as unknown as Record<string, SettingValue>)[k] = d.to;
  });
  return r;
}

export const conditionCount = (r: ActivityRule) => 1 + (r.useTithe ? 1 : 0) + (r.useDepartment ? 1 : 0);
export const neededCount = (r: ActivityRule) => Math.min(r.minTrue, conditionCount(r));

export function activityRuleText(r: ActivityRule): string {
  const parts = [`attendance at least ${r.attendancePct}%`, r.useTithe && 'tithe paid in the period', r.useDepartment && 'belongs to a department'].filter(Boolean);
  return `Active when at least ${neededCount(r)} of ${conditionCount(r)} are true: ${parts.join(', ')}. Looks at the last ${r.statusMonths} months.`;
}

/**
 * Attendance over the status period. The weekly register covers the last 12 weeks; for
 * longer periods it is blended with the person's longer-run rate.
 */
export function periodAttendance(p: Pick<PersonRecord, 'attendanceRate' | 'last12Weeks'>, months: number): number {
  const weeks = Math.max(1, Math.round((months * 52) / 12));
  const dots = p.last12Weeks.filter((d) => d.status !== 'Excused');
  const recent = dots.slice(-Math.min(weeks, 12));
  const recentPct = recent.length ? (recent.filter((d) => d.status === 'Present').length / recent.length) * 100 : p.attendanceRate;
  if (weeks <= 12 || !dots.length) return Math.round(recentPct);
  return Math.round((recentPct * 12 + p.attendanceRate * (weeks - 12)) / weeks);
}

interface Facts {
  attendance: number;
  tithe: boolean;
  department: boolean;
}

export function statusFromFacts(f: Facts, r: ActivityRule): Exclude<ActivityStatus, 'Exempt'> {
  const met = (f.attendance >= r.attendancePct ? 1 : 0) + (r.useTithe && f.tithe ? 1 : 0) + (r.useDepartment && f.department ? 1 : 0);
  const need = neededCount(r);
  if (met >= need) return 'Active';
  return met === need - 1 ? 'At risk' : 'Inactive';
}

/** A person's status under a rule. Exempt people stay exempt until their exemption ends. */
export function activityStatusOf(p: PersonRecord, r: ActivityRule): ActivityStatus {
  if (p.status === 'Exempt') return 'Exempt';
  return statusFromFacts({ attendance: periodAttendance(p, r.statusMonths), tithe: p.tithePaidThisPeriod, department: p.departments.length > 0 }, r);
}

/** Members still counted Active or At risk whose attendance over the alert period has fallen below the rule. */
export function earlyWarnings(people: PersonRecord[], r: ActivityRule, alertMonths: number) {
  return people
    .filter((p) => p.membershipStatus === 'Member' && p.status !== 'Exempt' && p.status !== 'Inactive')
    .map((p) => ({ person: p, attendance: periodAttendance(p, alertMonths) }))
    .filter((w) => w.attendance < r.attendancePct)
    .sort((a, b) => a.attendance - b.attendance);
}

/* Simulation: a modelled membership per branch, sized from the branch's member count. */

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface SimPerson {
  longRate: number;
  recentRate: number;
  tithe: boolean;
  department: boolean;
}

const POP = new Map<BranchId, SimPerson[]>();
function population(b: BranchId, members: number, index: number): SimPerson[] {
  const hit = POP.get(b);
  if (hit) return hit;
  const r = rng(1000 + index * 97);
  const list = Array.from({ length: members }, () => {
    const engaged = r();
    const longRate = Math.round(Math.min(100, Math.max(0, engaged * 100 + (r() - 0.5) * 30)));
    const recentRate = Math.round(Math.min(100, Math.max(0, longRate + (r() - 0.5) * 40)));
    return { longRate, recentRate, tithe: r() < 0.25 + engaged * 0.6, department: r() < 0.15 + engaged * 0.55 };
  });
  POP.set(b, list);
  return list;
}

const simAttendance = (p: SimPerson, months: number) => {
  const weeks = Math.max(1, Math.round((months * 52) / 12));
  if (weeks <= 12) return p.recentRate;
  return Math.round((p.recentRate * 12 + p.longRate * (weeks - 12)) / weeks);
};

export interface SimCounts {
  Active: number;
  'At risk': number;
  Inactive: number;
}

export interface SimRow {
  branchId: BranchId;
  branch: string;
  now: SimCounts;
  next: SimCounts;
  changed: number;
}

/** Active, At risk and Inactive by branch under the rule in force and under the proposed rule. */
export function simulateActivity(current: ActivityRule, proposed: ActivityRule): SimRow[] {
  return BRANCH_REGISTRY.filter((b) => b.status === 'Active').map((b, i) => {
    const now: SimCounts = { Active: 0, 'At risk': 0, Inactive: 0 };
    const next: SimCounts = { Active: 0, 'At risk': 0, Inactive: 0 };
    let changed = 0;
    population(b.id, b.members, i).forEach((p) => {
      const a = statusFromFacts({ attendance: simAttendance(p, current.statusMonths), tithe: p.tithe, department: p.department }, current);
      const c = statusFromFacts({ attendance: simAttendance(p, proposed.statusMonths), tithe: p.tithe, department: p.department }, proposed);
      now[a] += 1;
      next[c] += 1;
      if (a !== c) changed += 1;
    });
    return { branchId: b.id, branch: b.name, now, next, changed };
  });
}

export const sameRule = (a: ActivityRule, b: ActivityRule) => ACTIVITY_KEYS.every((k) => a[k] === b[k]);
