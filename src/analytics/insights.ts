import { scopeName } from '../settings/branches';
import { BranchId } from '../settings/types';
import { branchesFor } from './access';
import { attendanceOf, Ctx, namedPresent, personMatches } from './context';
import { median, notContacted, PATH_STAGES, PathStage, stageDate, stalledPeople } from './explore';
import { overloadPeople, quietGroups, RETENTION_STEPS, retentionGrid, scheduleParts } from './explore4';
import { careSummary, remittanceRows, reportRows } from './explore5';
import { resolvePeriod } from './filters';
import { branchOn, memberOn } from './generate';
import { fmtCount, fmtGhs, fmtPct } from './rules';
import { specialBetween, specialOn } from './specialDays';
import { sessionsIn } from './summaries';
import { addDays, addMonths, daysBetween, fmtDay, fmtMonth, monthEnd, monthOf } from './time';
import { ASession, AVisitor, ServiceType, SERVICE_TYPE_LABEL } from './types';

/**
 * The analysis engine behind "What this means". Every insight comes from a written rule in this
 * file; no member data leaves the app. Each card keeps fact, possible explanation and suggestion
 * apart, and says "may" or "linked with" where the data cannot prove a cause.
 */

export type InsightPage = 'summary' | 'attendance' | 'visitors' | 'people' | 'groups' | 'services' | 'finance' | 'care' | 'branches' | 'quality';
export type RuleId = 'change' | 'unusual' | 'early-warning' | 'data' | 'cohort' | 'bottleneck' | 'follow-up' | 'retention' | 'quiet-groups' | 'overload' | 'late-schedules' | 'care-waiting' | 'finance-reports' | 'remittance';
export type Confidence = 'High' | 'Medium' | 'Low';

export interface Insight {
  /** Stable across days and filters, so a dismissal sticks: rule plus scope. */
  id: string;
  rule: RuleId;
  tone: 'concern' | 'good' | 'data';
  pages: InsightPage[];
  /** What happened, with numbers. Fact only. */
  finding: string;
  where?: string;
  /** What the data shows behind it. Facts, or "linked with". */
  why?: string;
  confidence: { level: Confidence; reason: string };
  action?: string;
  people?: { kind: 'people' | 'visitors'; ids: number[]; title: string; detail: Record<number, string> };
  /** People behind the finding; used for ranking and to tell when a dismissed insight got worse. */
  affected: number;
  urgency: 1 | 2 | 3;
  method: { name: string; steps: string[]; parts?: { label: string; value: string }[]; total?: string };
  /** Branch the insight is about, if one; assignment offers people who can see it. */
  branch?: BranchId;
}

export const MAX_INSIGHTS = 5;

export const RULE_PAGES: Record<RuleId, InsightPage[]> = {
  change: ['summary', 'attendance', 'branches'],
  unusual: ['summary', 'attendance'],
  'early-warning': ['summary', 'attendance', 'people'],
  data: ['summary', 'attendance', 'branches', 'quality'],
  cohort: ['summary', 'visitors'],
  bottleneck: ['summary', 'visitors'],
  'follow-up': ['summary', 'visitors', 'quality'],
  retention: ['summary', 'people'],
  'quiet-groups': ['groups'],
  overload: ['groups', 'services'],
  'late-schedules': ['services', 'branches'],
  'care-waiting': ['care', 'summary'],
  'finance-reports': ['finance', 'quality'],
  remittance: ['finance'],
};

const CONFIDENCE_WEIGHT: Record<Confidence, number> = { High: 1, Medium: 0.7, Low: 0.4 };

interface Thresholds {
  /** Fraction, e.g. 0.1 for 10%. */
  pct: number;
  people: number;
}

export const thresholds = (ctx: Ctx): Thresholds => ({ pct: (ctx.settings.targets['insights.changePct'] ?? 10) / 100, people: ctx.settings.targets['insights.minPeople'] ?? 20 });

/** "Last 4 weeks" and "the 12 before", ending on the last day of the selected period. */
export function windows(ctx: Ctx) {
  const end = resolvePeriod(ctx.filters).to;
  const nowFrom = addDays(end, -27);
  return { now: { from: nowFrom, to: end }, before: { from: addDays(nowFrom, -84), to: addDays(nowFrom, -1) } };
}

const sum = (xs: number[]) => xs.reduce((n, x) => n + x, 0);
const signed = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${fmtCount(Math.abs(n))}`;
const pctText = (x: number) => `${Math.abs(Math.round(x * 100))}%`;
const listNames = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
/** No special day at all: for judging one service against its usual range. */
const isOrdinary = (s: ASession) => specialOn(s.date).length === 0;
/** Koinonia falls once in every 4 weeks, so it stays in when comparing 4-week periods. */
const isComparable = (s: ASession) => specialOn(s.date).every((d) => d.kind === 'koinonia');

/* ---------------- shared: comparable Sundays per branch ---------------- */

interface BranchWindow {
  scheduled: number;
  recorded: number;
  avg: number | null;
  sessions: ASession[];
}

/** Sundays that are not special days, so Easter or Christmas never look like growth. */
function comparableSundays(ctx: Ctx, b: BranchId, from: string, to: string): BranchWindow {
  const all = sessionsIn(ctx.idx, [b], from, to, 'sunday').filter(isComparable);
  const sessions = all.filter((s) => s.recorded);
  return { scheduled: all.length, recorded: sessions.length, avg: sessions.length ? sum(sessions.map((s) => attendanceOf(ctx, s))) / sessions.length : null, sessions };
}

const goodData = (w: BranchWindow) => w.scheduled > 0 && w.recorded / w.scheduled >= 0.8;

/** Average per Sunday = different people × share of Sundays each came. Named check ins only. */
function drivers(ctx: Ctx, sessions: ASession[]) {
  const named = sessions.filter((s) => s.mode === 'individual');
  if (!named.length || named.length < sessions.length * 0.8) return null;
  const perBranch = new Map<BranchId, number>();
  named.forEach((s) => perBranch.set(s.branchId, (perBranch.get(s.branchId) ?? 0) + 1));
  const seen = new Map<number, BranchId>();
  let attendances = 0;
  for (const s of named)
    for (const i of namedPresent(ctx, s)) {
      attendances++;
      seen.set(i, s.branchId);
    }
  // Share of their branch's recorded Sundays the average person came to.
  const possible = sum([...seen.values()].map((b) => perBranch.get(b)!));
  return { people: seen.size, share: possible ? attendances / possible : 0 };
}

/** The previous 12 weeks in three 4-week blocks, so "different people" compares like with like. */
function blocks(from: string) {
  return [0, 1, 2].map((k) => ({ from: addDays(from, k * 28), to: addDays(from, k * 28 + 27) }));
}

/* ---------------- 1, 3, 4: change, contribution, drivers ---------------- */

export interface ChangeResult {
  scope: 'church' | BranchId;
  now: number;
  before: number;
  abs: number;
  pct: number;
  flagged: boolean;
  parts: { branch: BranchId; abs: number }[];
  left: BranchId[];
}

/** Last 4 weeks against the previous 12, per branch and in total. Branch parts add up to the total. */
export function sundayChange(ctx: Ctx, branches: BranchId[]): { total: ChangeResult; byBranch: ChangeResult[]; weak: { branch: BranchId; recorded: number; scheduled: number }[] } {
  const t = thresholds(ctx);
  const w = windows(ctx);
  const flag = (abs: number, pct: number) => Math.abs(pct) >= t.pct && Math.abs(abs) >= t.people;
  const byBranch: ChangeResult[] = [];
  const weak: { branch: BranchId; recorded: number; scheduled: number }[] = [];
  for (const b of branches) {
    const now = comparableSundays(ctx, b, w.now.from, w.now.to);
    const before = comparableSundays(ctx, b, w.before.from, w.before.to);
    if (!goodData(now) || !goodData(before) || now.avg === null || before.avg === null) {
      if (now.scheduled) weak.push({ branch: b, recorded: now.recorded, scheduled: now.scheduled });
      continue;
    }
    const abs = now.avg - before.avg;
    const pct = before.avg ? abs / before.avg : 0;
    byBranch.push({ scope: b, now: now.avg, before: before.avg, abs, pct, flagged: flag(abs, pct), parts: [{ branch: b, abs }], left: [] });
  }
  const now = sum(byBranch.map((r) => r.now));
  const before = sum(byBranch.map((r) => r.before));
  const abs = now - before;
  const pct = before ? abs / before : 0;
  return {
    total: { scope: 'church', now, before, abs, pct, flagged: flag(abs, pct), parts: byBranch.map((r) => ({ branch: r.scope as BranchId, abs: r.abs })), left: weak.map((x) => x.branch) },
    byBranch,
    weak,
  };
}

function changeInsight(ctx: Ctx, r: ChangeResult, scopeBranches: BranchId[], weakCount: number, rest?: { abs: number; pct: number }): Insight {
  const w = windows(ctx);
  const t = thresholds(ctx);
  const fell = r.abs < 0;
  const name = r.scope === 'church' ? (scopeBranches.length > 1 ? 'Sunday attendance' : `Sunday attendance at ${scopeName(scopeBranches[0])}`) : `Sunday attendance at ${scopeName(r.scope)}`;
  const finding = `${name} ${fell ? 'fell' : 'rose'} ${pctText(r.pct)} in the last 4 weeks (${fmtCount(r.before)} to ${fmtCount(r.now)} a Sunday, on average).`;

  // Where: the branches moving the same way, largest first, until they explain most of the change.
  let where: string | undefined;
  const contributing = r.parts.filter((p) => Math.sign(p.abs) === Math.sign(r.abs)).sort((a, b) => Math.abs(b.abs) - Math.abs(a.abs));
  const lead: BranchId[] = [];
  if (r.scope === 'church' && r.parts.length > 1) {
    let covered = 0;
    for (const p of contributing) {
      lead.push(p.branch);
      covered += p.abs;
      if (covered / r.abs >= 0.6 || lead.length === 3) break;
    }
    where = `${listNames(lead.map(scopeName))} account${lead.length === 1 ? 's' : ''} for ${pctText(covered / r.abs)} of the ${fell ? 'fall' : 'rise'}.`;
  }
  if (rest) where = `The other branches together ${Math.abs(rest.pct) < t.pct ? 'held steady' : rest.abs < 0 ? 'fell' : 'rose'} (${rest.abs < 0 ? '−' : '+'}${pctText(rest.pct)}).`;
  const focus = r.scope === 'church' ? (lead.length ? lead : scopeBranches) : [r.scope];

  // Why: people × frequency, in the last 4 weeks against the average 4-week block before.
  const nowSessions = focus.flatMap((b) => comparableSundays(ctx, b, w.now.from, w.now.to).sessions);
  const dNow = drivers(ctx, nowSessions);
  const dBefore = blocks(w.before.from).map((k) => drivers(ctx, focus.flatMap((b) => comparableSundays(ctx, b, k.from, k.to).sessions)));
  let why: string | undefined;
  let driverNote = 'Only services counted by headcount, so the change cannot be split into people and frequency.';
  // Change a Sunday = (people now − before) × share before + people now × (share now − share before).
  let split: { label: string; value: string }[] | undefined;
  if (dNow && dBefore.every(Boolean)) {
    const people = sum(dBefore.map((d) => d!.people)) / 3;
    const share = sum(dBefore.map((d) => d!.share)) / 3;
    const pc = (dNow.people - people) / people;
    const sc = (dNow.share - share) / share;
    const peoplePart = Math.abs(pc) < t.pct ? 'About as many different people came' : `${pc < 0 ? 'Fewer' : 'More'} different people came (${fmtCount(dNow.people)} in 4 weeks, against ${fmtCount(people)} before)`;
    const freqPart = Math.abs(sc) < t.pct ? 'those who came attended as often as before' : `those who came attended ${sc < 0 ? 'less' : 'more'} often (${fmtPct(dNow.share)} of Sundays, against ${fmtPct(share)})`;
    why = `${peoplePart}, and ${freqPart}.`;
    const total = Math.round(r.abs);
    const peopleAbs = Math.round((dNow.people - people) * share);
    const shareAbs = Math.round(dNow.people * (dNow.share - share));
    // Whatever people × frequency does not cover (headcount services, averaging) is shown, not dropped.
    const rest = total - peopleAbs - shareAbs;
    split = [
      { label: `${dNow.people < people ? 'Fewer' : 'More'} different people`, value: signed(peopleAbs) },
      { label: `Coming ${dNow.share < share ? 'less' : 'more'} often`, value: signed(shareAbs) },
      ...(rest ? [{ label: 'Services counted by headcount, and rounding', value: signed(rest) }] : []),
    ];
    driverNote = `Different people in 4 weeks: ${fmtCount(dNow.people)} against an average of ${fmtCount(people)} in each 4 weeks before. Share of Sundays attended: ${fmtPct(dNow.share)} against ${fmtPct(share)}.`;
  }

  // Suggested action: the people behind a fall, or the new faces behind a rise.
  const before = new Map<number, number>();
  const nowSeen = new Set<number>();
  for (const b of focus) {
    comparableSundays(ctx, b, w.before.from, w.before.to).sessions.forEach((s) => namedPresent(ctx, s).forEach((i) => before.set(i, (before.get(i) ?? 0) + 1)));
    sessionsIn(ctx.idx, [b], w.now.from, w.now.to, 'sunday').filter((s) => s.recorded).forEach((s) => namedPresent(ctx, s).forEach((i) => nowSeen.add(i)));
  }
  const ids = fell ? [...before].filter(([i, n]) => n >= 2 && !nowSeen.has(i)).map(([i]) => i) : [...nowSeen].filter((i) => !before.has(i));
  const detail: Record<number, string> = {};
  ids.forEach((i) => (detail[i] = fell ? `Came ${before.get(i)} Sundays before, none in the last 4 weeks` : 'New in the last 4 weeks'));

  const recordedNow = nowSessions.length / Math.max(1, focus.length);
  const confidence: Insight['confidence'] =
    recordedNow < 3
      ? { level: 'Low', reason: `Only ${Math.round(recordedNow)} comparable Sundays in the last 4 weeks.` }
      : !dNow
        ? { level: 'Medium', reason: 'Attendance was counted by headcount, so we cannot see who changed.' }
        : weakCount && r.scope === 'church'
          ? { level: 'Medium', reason: `${fmtCount(weakCount)} branch${weakCount === 1 ? ' is' : 'es are'} left out because under 80% of services were recorded.` }
          : { level: 'High', reason: 'Every included Sunday was recorded by name, and special days are left out of both periods.' };

  return {
    id: `change:${r.scope}`,
    rule: 'change',
    tone: fell ? 'concern' : 'good',
    pages: RULE_PAGES.change,
    finding,
    where,
    why,
    confidence,
    action: ids.length ? (fell ? `Contact the ${fmtCount(ids.length)} people who came at least twice in the previous 12 weeks but not in the last 4.` : `Make sure the ${fmtCount(ids.length)} new faces from the last 4 weeks are welcomed and followed up.`) : undefined,
    people: ids.length ? { kind: 'people', ids, title: fell ? 'Came before, not in the last 4 weeks' : 'New in the last 4 weeks', detail } : undefined,
    affected: Math.max(Math.round(Math.abs(r.abs)), ids.length),
    urgency: fell ? 3 : 1,
    branch: r.scope === 'church' ? (lead.length === 1 ? lead[0] : undefined) : r.scope,
    method: {
      name: 'Change, split by branch and into people × frequency',
      steps: [
        `Average attendance per Sunday from ${fmtDay(w.now.from)} to ${fmtDay(w.now.to)}, against ${fmtDay(w.before.from)} to ${fmtDay(w.before.to)}.`,
        'Easter, Camp, Christmas and Watch Night are left out of both periods, so like is compared with like. Koinonia Sundays stay in: there is one in every 4 weeks.',
        `Shown only when the change is at least ${Math.round(t.pct * 100)}% and at least ${fmtCount(t.people)} people. Both are set in Settings > Targets.`,
        driverNote,
      ],
      parts: r.parts.length > 1 ? r.parts.map((p) => ({ label: scopeName(p.branch), value: signed(Math.round(p.abs)) })) : split,
      total: r.parts.length > 1 ? `The branch parts add up to the total: ${signed(Math.round(r.abs))} a Sunday${r.left.length ? `. Left out for incomplete records: ${listNames(r.left.map(scopeName))}` : ''}.` : split ? `The parts add up to the change: ${signed(Math.round(r.abs))} a Sunday.` : undefined,
    },
  };
}

/* ---------------- data warning ---------------- */

function dataInsight(ctx: Ctx, weak: { branch: BranchId; recorded: number; scheduled: number }): Insight {
  const w = windows(ctx);
  const usual = comparableSundays(ctx, weak.branch, w.before.from, w.before.to).avg ?? 0;
  return {
    id: `data:${weak.branch}`,
    rule: 'data',
    tone: 'data',
    pages: RULE_PAGES.data,
    finding: `${scopeName(weak.branch)} recorded attendance for ${weak.recorded} of ${weak.scheduled} comparable Sundays in the last 4 weeks.`,
    why: 'Under 80% of its services were recorded, so its figures are left out of these findings rather than read as a fall.',
    confidence: { level: 'High', reason: 'Counted from the services scheduled and the services recorded.' },
    action: `Ask ${scopeName(weak.branch)} to record attendance for the missing services.`,
    affected: Math.round(usual),
    urgency: 2,
    branch: weak.branch,
    method: { name: 'Data check', steps: ['Services scheduled for the branch, against services with attendance recorded.', 'Findings need at least 80% of services recorded.'] },
  };
}

/* ---------------- 2: unusual result ---------------- */

const UNUSUAL_TYPES: ServiceType[] = ['sunday', 'bible-study', 'midweek'];

export function unusualResults(ctx: Ctx, branches: BranchId[]): Insight[] {
  const t = thresholds(ctx);
  const end = resolvePeriod(ctx.filters).to;
  const out: Insight[] = [];
  for (const b of branches)
    for (const type of UNUSUAL_TYPES) {
      const recent = sessionsIn(ctx.idx, [b], addDays(end, -13), end, type);
      const latest = recent[recent.length - 1];
      // Missing records are a data question, not an unusual result.
      if (!latest || !latest.recorded) continue;
      // A special day nearby explains a high or low result.
      if (specialBetween(addDays(latest.date, -3), addDays(latest.date, 3)).length) continue;
      const history = sessionsIn(ctx.idx, [b], addDays(latest.date, -200), addDays(latest.date, -1), type).filter((s) => s.recorded && isOrdinary(s)).slice(-12);
      if (history.length < 8) continue;
      const values = history.map((s) => attendanceOf(ctx, s));
      const v = attendanceOf(ctx, latest);
      const lo = Math.min(...values);
      const hi = Math.max(...values);
      const m = median(values)!;
      if ((v >= lo && v <= hi) || Math.abs(v - m) < t.people || Math.abs(v - m) / m < t.pct) continue;
      const low = v < lo;
      out.push({
        id: `unusual:${b}:${type}`,
        rule: 'unusual',
        tone: low ? 'concern' : 'good',
        pages: RULE_PAGES.unusual,
        finding: `${SERVICE_TYPE_LABEL[type]} at ${scopeName(b)} on ${fmtDay(latest.date)} had ${fmtCount(v)} people, ${low ? 'below' : 'above'} its usual range of ${fmtCount(lo)} to ${fmtCount(hi)}.`,
        why: `No special day fell that week and the service was recorded, so neither explains it. Typical attendance is ${fmtCount(m)}.`,
        confidence: { level: 'Medium', reason: 'One service can be unusual by chance; watch whether the next one is too.' },
        action: low ? `Ask the ${scopeName(b)} team what was different that day (weather, a clash, a change of time).` : `Ask the ${scopeName(b)} team what drew more people, so it can be repeated.`,
        affected: Math.round(Math.abs(v - m)),
        urgency: low ? 2 : 1,
        branch: b,
        method: { name: 'Unusual result', steps: [`The latest ${SERVICE_TYPE_LABEL[type].toLowerCase()} against the last ${history.length} comparable ones (special days left out).`, `Shown only when it is outside their range, and at least ${Math.round(t.pct * 100)}% and ${fmtCount(t.people)} people away from the typical value.`] },
      });
    }
  return out;
}

/* ---------------- 7: early warning (care, not discipline) ---------------- */

export interface Warning {
  person: number;
  branch: BranchId;
  before: number;
  of: number;
  recent: number;
}

/**
 * Members who came to at least half the Sundays in the previous 12 weeks and none of the last 4,
 * at a branch that recorded at least 3 Sundays by name. Reasons are shown, never a score.
 * Giving is never used.
 */
export function earlyWarnings(ctx: Ctx, branches: BranchId[]): Warning[] {
  const w = windows(ctx);
  const today = w.now.to;
  const out: Warning[] = [];
  for (const b of branches) {
    const recent = sessionsIn(ctx.idx, [b], w.now.from, w.now.to, 'sunday').filter((s) => s.recorded && s.mode === 'individual');
    const earlier = sessionsIn(ctx.idx, [b], w.before.from, w.before.to, 'sunday').filter((s) => s.recorded && s.mode === 'individual' && isComparable(s));
    if (recent.length < 3 || earlier.length < 6) continue;
    const seenRecent = new Set(recent.flatMap((s) => namedPresent(ctx, s)));
    const counts = new Map<number, number>();
    earlier.forEach((s) => namedPresent(ctx, s).forEach((i) => counts.set(i, (counts.get(i) ?? 0) + 1)));
    for (const [i, n] of counts) {
      if (n < earlier.length / 2 || seenRecent.has(i)) continue;
      const p = ctx.idx.ds.people[i];
      if (!memberOn(p, today) || branchOn(p, today) !== b || !personMatches(p, ctx.filters, today)) continue;
      out.push({ person: i, branch: b, before: n, of: earlier.length, recent: recent.length });
    }
  }
  return out.sort((a, b) => b.before / b.of - a.before / a.of);
}

function earlyWarningInsight(ctx: Ctx, list: Warning[]): Insight {
  const byBranch = new Map<BranchId, number>();
  list.forEach((x) => byBranch.set(x.branch, (byBranch.get(x.branch) ?? 0) + 1));
  const top = [...byBranch].sort((a, b) => b[1] - a[1]);
  const detail: Record<number, string> = {};
  list.forEach((x) => (detail[x.person] = `Came ${x.before} of ${x.of} Sundays before; none of the last ${x.recent}`));
  return {
    id: 'early-warning',
    rule: 'early-warning',
    tone: 'concern',
    pages: RULE_PAGES['early-warning'],
    finding: `${fmtCount(list.length)} member${list.length === 1 ? '' : 's'} who came regularly ${list.length === 1 ? 'has' : 'have'} not been to a Sunday service in the last 4 weeks.`,
    where: top.length > 1 ? `Most are at ${listNames(top.slice(0, 2).map(([b, n]) => `${scopeName(b)} (${fmtCount(n)})`))}.` : top.length ? `All at ${scopeName(top[0][0])}.` : undefined,
    why: 'Each came to at least half the Sundays in the previous 12 weeks and none of the recorded Sundays since. Group meetings are not recorded by name yet, so they are not checked.',
    confidence: { level: 'High', reason: 'Every Sunday used was recorded by name at the member’s own branch.' },
    action: 'Ask their pastors or homecell leaders to check on them. This list is for care, not discipline.',
    people: { kind: 'people', ids: list.map((x) => x.person), title: 'Regulars missing for 4 weeks', detail },
    affected: list.length,
    urgency: 3,
    branch: top.length === 1 ? top[0][0] : undefined,
    method: {
      name: 'Early warning',
      steps: [
        'Members who came to at least half of the comparable Sundays recorded by name in the previous 12 weeks.',
        'And none of the Sundays recorded at their branch in the last 4 weeks (at least 3 recorded).',
        'The reasons are shown for each person. There is no hidden score, and giving is never used.',
      ],
    },
  };
}

/* ---------------- 5: cohorts ---------------- */

/** Came back within 4 weeks of their first visit. */
const cameBack = (v: AVisitor) => v.visits.length > 1 && daysBetween(v.firstVisit, v.visits[1]) <= 28;

export function cohortInsight(ctx: Ctx, branches: BranchId[]): Insight | null {
  const t = thresholds(ctx);
  const set = new Set(branches);
  const end = resolvePeriod(ctx.filters).to;
  // The latest month whose visitors have all had 4 weeks to come back.
  let month = monthOf(end);
  while (addDays(monthEnd(month), 28) > end) month = addMonths(month, -1);
  const of = (m: string) => ctx.idx.ds.visitors.filter((v) => set.has(v.branchId) && monthOf(v.firstVisit) === m && personMatches(ctx.idx.ds.people[v.person], { ...ctx.filters, category: 'all' }, v.firstVisit));
  const latest = of(month);
  const earlier = [1, 2, 3, 4, 5, 6].map((k) => of(addMonths(month, -k))).flat();
  if (latest.length < t.people || earlier.length < t.people * 3) return null;
  const rNow = latest.filter(cameBack).length / latest.length;
  const rBefore = earlier.filter(cameBack).length / earlier.length;
  const rel = rBefore ? (rNow - rBefore) / rBefore : 0;
  if (Math.abs(rel) < t.pct) return null;
  const fell = rNow < rBefore;
  const quick = (list: AVisitor[]) => list.filter((v) => v.firstContactAt && Date.parse(v.firstContactAt) - Date.parse(`${v.firstVisit}T12:00:00Z`) <= 72 * 3600000).length / list.length;
  const notBack = latest.filter((v) => !cameBack(v));
  const detail: Record<number, string> = {};
  notBack.forEach((v) => (detail[v.person] = `First came ${fmtDay(v.firstVisit)}${v.firstContactAt ? '' : ', not contacted'}`));
  return {
    id: 'cohort:second-visit',
    rule: 'cohort',
    tone: fell ? 'concern' : 'good',
    pages: RULE_PAGES.cohort,
    finding: `Of ${fmtCount(latest.length)} people who first visited in ${fmtMonth(month)}, ${fmtCount(latest.filter(cameBack).length)} (${fmtPct(rNow)}) came back within 4 weeks, against ${fmtPct(rBefore)} for the 6 months before.`,
    why:
      fell && quick(latest) >= quick(earlier) - 0.05
        ? `Contact speed held up (${fmtPct(quick(latest))} contacted within 72 hours, against ${fmtPct(quick(earlier))} before), so it does not explain the fall.`
        : `${fmtPct(quick(latest))} of them were contacted within 72 hours, against ${fmtPct(quick(earlier))} before. Contact speed is linked with returning, not proven to cause it.`,
    confidence: latest.length >= t.people * 2 ? { level: 'High', reason: `${fmtCount(latest.length)} visitors in the month, each with a full 4 weeks to return.` } : { level: 'Medium', reason: `Only ${fmtCount(latest.length)} visitors in the month, so one month can vary.` },
    action: fell ? `Contact the ${fmtCount(notBack.length)} ${fmtMonth(month)} visitors who have not come back.` : undefined,
    people: fell && notBack.length ? { kind: 'visitors', ids: notBack.map((v) => v.person), title: `${fmtMonth(month)} visitors who have not come back`, detail } : undefined,
    affected: fell ? notBack.length : latest.length,
    urgency: fell ? 2 : 1,
    method: { name: 'Cohort', steps: [`Visitors grouped by the month of their first visit. ${fmtMonth(month)} is the latest month where everyone has had 4 weeks to return.`, `Compared with the 6 months before it (${fmtCount(earlier.length)} visitors).`, `Shown when the return rate moves by at least ${Math.round(t.pct * 100)}% and the month has at least ${fmtCount(t.people)} visitors.`] },
  };
}

/* ---------------- 6: bottleneck ---------------- */

export interface StepFlow {
  stage: PathStage;
  next: PathStage;
  /** People who finished this step in the last 6 months, and in the 6 months before. */
  recent: number;
  past: number;
  stalled: number;
}

/** How many people got through each step, against the same step's own past. */
export function stepFlows(ctx: Ctx, branches: BranchId[]): StepFlow[] {
  const set = new Set(branches);
  const end = resolvePeriod(ctx.filters).to;
  const stalled = stalledPeople(ctx, branches);
  const vs = ctx.idx.ds.visitors.filter((v) => set.has(v.branchId));
  return PATH_STAGES.slice(0, -1).map((s, k) => {
    const next = PATH_STAGES[k + 1].id;
    const moved = (from: string, to: string) => vs.filter((v) => stageDate(v, s.id) && (stageDate(v, next) ?? '') >= from && (stageDate(v, next) ?? '') <= to).length;
    return { stage: s.id, next, recent: moved(addDays(end, -181), end), past: moved(addDays(end, -363), addDays(end, -182)), stalled: stalled.filter((x) => x.stage === s.id).length };
  });
}

/**
 * The step with the biggest loss against its own past: far fewer people getting through it than
 * before, with people waiting there. Needs the change and the number waiting to pass the thresholds.
 */
export function bottleneckInsight(ctx: Ctx, branches: BranchId[]): Insight | null {
  const t = thresholds(ctx);
  const flows = stepFlows(ctx, branches);
  const drop = (f: StepFlow) => (f.past ? (f.recent - f.past) / f.past : 0);
  const worst = flows.filter((f) => f.past >= t.people && f.stalled >= t.people && -drop(f) >= t.pct).sort((a, b) => drop(a) - drop(b))[0];
  if (!worst) return null;
  const k = PATH_STAGES.findIndex((s) => s.id === worst.stage);
  const label = PATH_STAGES[k].label;
  const nextLabel = PATH_STAGES[k + 1].label;
  const list = stalledPeople(ctx, branches).filter((s) => s.stage === worst.stage);
  const others = flows.filter((f) => f !== worst && f.past >= t.people);
  const othersSteady = others.length > 0 && others.every((f) => Math.abs(drop(f)) < t.pct * 2);
  const byBranch = new Map<BranchId, number>();
  list.forEach((s) => byBranch.set(s.branchId, (byBranch.get(s.branchId) ?? 0) + 1));
  const top = [...byBranch].sort((a, b) => b[1] - a[1]).slice(0, 2);
  const detail: Record<number, string> = {};
  list.forEach((s) => (detail[s.person] = `Waiting ${s.days} days`));
  const limit = ctx.settings.stall[worst.stage] ?? 30;
  return {
    id: `bottleneck:${worst.stage}`,
    rule: 'bottleneck',
    tone: 'concern',
    pages: RULE_PAGES.bottleneck,
    finding: `${fmtCount(worst.recent)} people moved from ${label} to ${nextLabel} in the last 6 months, against ${fmtCount(worst.past)} in the 6 months before (${pctText(drop(worst))} fewer). ${fmtCount(list.length)} are waiting longer than ${limit} days.`,
    where: top.length ? `Most of those waiting are at ${listNames(top.map(([b, n]) => `${scopeName(b)} (${fmtCount(n)})`))}.` : undefined,
    why: `${othersSteady ? 'The other steps moved about as many people as before, so the hold up is at this step. ' : ''}This may be linked with how often ${nextLabel} has been held.`,
    confidence: { level: 'High', reason: 'Each person’s stage dates are recorded, so moves are counted, not estimated.' },
    action: `Plan the next ${nextLabel} and invite the ${fmtCount(list.length)} people waiting.`,
    people: { kind: 'visitors', ids: list.map((s) => s.person), title: `Waiting at ${label}`, detail },
    affected: list.length,
    urgency: 2,
    branch: top.length === 1 ? top[0][0] : undefined,
    method: {
      name: 'Bottleneck',
      steps: [
        'For each step of the pathway, the people who finished it in the last 6 months against the 6 months before.',
        `The step with the biggest drop is shown, if the drop is at least ${Math.round(t.pct * 100)}% and at least ${fmtCount(t.people)} people are waiting longer than the limit in Settings > Pathway.`,
        'People waiting: still coming (a visit in the last 8 weeks, or members). One-time visitors are not counted.',
      ],
      parts: flows.map((f) => ({ label: `${PATH_STAGES.find((s) => s.id === f.stage)!.label} to ${PATH_STAGES.find((s) => s.id === f.next)!.label.toLowerCase()}`, value: `${fmtCount(f.past)} → ${fmtCount(f.recent)}` })),
    },
  };
}

/* ---------------- follow up ---------------- */

function followUpInsight(ctx: Ctx, branches: BranchId[]): Insight | null {
  const list = notContacted(ctx, branches);
  if (!list.length) return null;
  const detail: Record<number, string> = {};
  list.forEach((v) => (detail[v.person] = `First came ${fmtDay(v.firstVisit)}`));
  return {
    id: 'follow-up:72h',
    rule: 'follow-up',
    tone: 'concern',
    pages: RULE_PAGES['follow-up'],
    finding: `${fmtCount(list.length)} visitor${list.length === 1 ? '' : 's'} from the last 4 weeks ${list.length === 1 ? 'was' : 'were'} not contacted within 72 hours and still ${list.length === 1 ? 'has' : 'have'} no contact.`,
    why: 'Visitors contacted quickly are linked with coming back more often (see contact speed on the Visitors page).',
    confidence: { level: 'High', reason: 'Every first visit and contact is recorded with a date.' },
    action: `Create follow up tasks for the ${fmtCount(list.length)} visitors.`,
    people: { kind: 'visitors', ids: list.map((v) => v.person), title: 'Not contacted after 72 hours', detail },
    affected: list.length,
    urgency: 3,
    method: { name: 'Follow up check', steps: ['First time visitors in the last 4 weeks.', 'Whose 72 hours have passed with no contact recorded.'] },
  };
}

/* ---------------- people, groups and services ---------------- */

/** New members still Active at 6 months: the latest month against the 3 before it. */
function retentionInsight(ctx: Ctx, branches: BranchId[]): Insight | null {
  const t = thresholds(ctx);
  const k = RETENTION_STEPS.indexOf(6);
  const rows = retentionGrid(ctx, branches).filter((r) => r.at[k] !== null && r.admitted - r.excluded >= 10);
  if (rows.length < 4) return null;
  const last = rows[rows.length - 1];
  const prior = rows.slice(-4, -1);
  const before = sum(prior.map((r) => r.at[k]! * (r.admitted - r.excluded))) / sum(prior.map((r) => r.admitted - r.excluded));
  const now = last.at[k]!;
  const drifted = Math.round((1 - now) * (last.admitted - last.excluded));
  if (before - now < t.pct || drifted < Math.min(t.people, 10)) return null;
  return {
    id: `retention:${last.month}`,
    rule: 'retention',
    tone: 'concern',
    pages: RULE_PAGES.retention,
    finding: `Of members admitted in ${fmtMonth(last.month)}, ${fmtPct(now)} are Active after 6 months, against ${fmtPct(before)} for the 3 months before.`,
    why: 'New members drift most in their first months; fewer in a Homecell is linked with drifting (see the People pages).',
    confidence: { level: last.admitted >= 30 ? 'Medium' : 'Low', reason: `${fmtCount(last.admitted)} members in that month's group.` },
    action: `Check on the ${fmtCount(drifted)} who are no longer Active and connect them with a Homecell.`,
    people: { kind: 'people', ids: last.people, title: `Admitted in ${fmtMonth(last.month)}`, detail: {} },
    affected: drifted,
    urgency: 2,
    method: { name: 'Retention after 6 months', steps: ['Members admitted each month.', 'Leave out those who relocated or died.', 'Share Active 6 months later, latest month against the 3 before.'] },
  };
}

function quietGroupsInsight(ctx: Ctx, branches: BranchId[]): Insight | null {
  const period = resolvePeriod(ctx.filters);
  const quiet = quietGroups(ctx, period, branches);
  if (quiet.length < 3) return null;
  const members = sum(quiet.map((q) => q.group.members.length));
  return {
    id: `quiet-groups:${quiet.length}`,
    rule: 'quiet-groups',
    tone: 'concern',
    pages: RULE_PAGES['quiet-groups'],
    finding: `${fmtCount(quiet.length)} groups with ${fmtCount(members)} members have not met in the last 4 weeks.`,
    where: [...new Set(quiet.map((q) => scopeName(q.group.branchId)))].join(', '),
    why: 'A group may have stopped meeting or may not be recording its meetings.',
    confidence: { level: 'Medium', reason: 'Meetings are only known when a leader records them.' },
    action: 'Call the leaders to find out whether the groups still meet.',
    people: { kind: 'people', ids: quiet.flatMap((q) => q.group.leaders), title: 'Leaders of groups not meeting', detail: Object.fromEntries(quiet.flatMap((q) => q.group.leaders.map((l) => [l, q.group.name]))) },
    affected: members,
    urgency: 2,
    method: { name: 'Group meetings', steps: ['Groups in view.', 'Last recorded meeting before the end of the period.', 'Flag groups with none in the last 28 days.'] },
  };
}

function overloadInsight(ctx: Ctx, branches: BranchId[]): Insight | null {
  const t = thresholds(ctx);
  const period = resolvePeriod(ctx.filters);
  const list = overloadPeople(ctx, period, branches);
  if (list.length < Math.min(t.people, 10)) return null;
  return {
    id: 'overload',
    rule: 'overload',
    tone: 'concern',
    pages: RULE_PAGES.overload,
    finding: `${fmtCount(list.length)} people served 4 or more times in one month.`,
    why: 'A few people in each team are picked for most duties.',
    confidence: { level: 'High', reason: 'Every duty is on the roster with a name.' },
    action: 'Share their duties with newer servers in the same team.',
    people: { kind: 'people', ids: list.map((o) => o.person), title: 'Serving 4 or more times a month', detail: Object.fromEntries(list.map((o) => [o.person, `${o.most} duties in their busiest month`])) },
    affected: list.length,
    urgency: 1,
    method: { name: 'Serving load', steps: ['Duties served or missed in the period.', 'Count per person per calendar month.', 'Flag 4 or more in any month.'] },
  };
}

function lateSchedulesInsight(ctx: Ctx, branches: BranchId[]): Insight | null {
  const period = resolvePeriod(ctx.filters);
  const rows = scheduleParts(ctx, period, branches, scopeName).filter((r) => r.total >= 4 && r.value < 0.8);
  if (!rows.length) return null;
  const worst = rows.sort((a, b) => a.value - b.value)[0];
  return {
    id: `late-schedules:${worst.key}`,
    rule: 'late-schedules',
    tone: 'concern',
    pages: RULE_PAGES['late-schedules'],
    finding: `${worst.label} approved ${fmtPct(worst.value)} of its service schedules on time (${worst.onTime} of ${worst.total}).`,
    where: rows.length > 1 ? rows.map((r) => r.label).join(', ') : undefined,
    why: 'Late approval leaves less time to brief the people on the roster.',
    confidence: { level: 'High', reason: 'Every approval is recorded with a date.' },
    action: `Agree a weekly approval time with ${worst.label}.`,
    affected: worst.total - worst.onTime,
    urgency: 1,
    method: { name: 'Schedule approvals', steps: ['Schedules due in the period.', 'Approved on or before the deadline, 3 days before the service.'] },
    branch: worst.key as BranchId,
  };
}

/* ---------------- finance and care ---------------- */

function careWaitingInsight(ctx: Ctx, branches: BranchId[]): Insight | null {
  if (!ctx.viewer.tabs.care) return null;
  const s = careSummary(ctx, resolvePeriod(ctx.filters), branches);
  if (s.waiting.length < 5) return null;
  const by = new Map<BranchId, number>();
  s.waiting.forEach((c) => by.set(c.branchId, (by.get(c.branchId) ?? 0) + 1));
  const top = [...by].sort((a, b) => b[1] - a[1]);
  return {
    id: 'care-waiting',
    rule: 'care-waiting',
    tone: 'concern',
    pages: RULE_PAGES['care-waiting'],
    finding: `${fmtCount(s.waiting.length)} prayer requests or cases have waited more than 7 days for a first response.`,
    where: top.slice(0, 3).map(([b, n]) => `${scopeName(b)} (${n < 5 ? 'fewer than 5' : n})`).join(', '),
    why: top[0][1] / s.waiting.length >= 0.4 ? `Most are at ${scopeName(top[0][0])}, which may need help with follow up.` : 'They are spread across branches.',
    confidence: { level: 'High', reason: 'Each request is recorded with the date it came in and the first response.' },
    action: 'Ask the pastors involved to make a first contact this week.',
    affected: s.waiting.length,
    urgency: 3,
    method: { name: 'Care response', steps: ['Open requests and cases on the last day of the period.', 'No first response after 7 days.', 'Counts only: no names or content.'] },
    branch: top.length === 1 ? top[0][0] : undefined,
  };
}

function financeReportsInsight(ctx: Ctx, branches: BranchId[]): Insight | null {
  if (!ctx.viewer.tabs.finance || !ctx.finance) return null;
  const rows = reportRows(ctx, resolvePeriod(ctx.filters), branches).filter((r) => r.missing || r.returned || r.late);
  if (!rows.length) return null;
  const name = (l: string) => scopeName(l as BranchId);
  return {
    id: `finance-reports:${rows.map((r) => r.ledgerId).join(',')}`,
    rule: 'finance-reports',
    tone: 'concern',
    pages: RULE_PAGES['finance-reports'],
    finding: `${rows.length} branch${rows.length === 1 ? '' : 'es'} had a weekly finance report not submitted, late or returned.`,
    where: rows.map((r) => `${name(r.ledgerId)}: ${[r.missing ? `${r.missing} not submitted` : '', r.late ? `${r.late} late` : '', r.returned ? `${r.returned} returned` : ''].filter(Boolean).join(', ')}`).join('; '),
    confidence: { level: 'High', reason: 'Every weekly report is recorded with its status and dates.' },
    action: 'Check in with the treasurers to agree a submission time and fix returned reports.',
    affected: rows.reduce((n, r) => n + r.missing + r.late + r.returned, 0),
    urgency: 2,
    method: { name: 'Weekly reports', steps: ['Weeks in the period that have ended.', 'Reports not submitted, submitted after the due day, or returned for correction.'] },
  };
}

function remittanceInsight(ctx: Ctx, branches: BranchId[]): Insight | null {
  if (!ctx.viewer.tabs.finance || !ctx.finance) return null;
  const rows = remittanceRows(ctx, resolvePeriod(ctx.filters), branches).filter((r) => r.status !== 'Confirmed');
  if (!rows.length) return null;
  const name = (l: string) => scopeName(l as BranchId);
  return {
    id: `remittance:${rows.map((r) => `${r.ledgerId}-${r.month}`).join(',')}`,
    rule: 'remittance',
    tone: 'concern',
    pages: RULE_PAGES.remittance,
    finding: `${rows.length} remittance${rows.length === 1 ? ' is' : 's are'} not settled: ${fmtGhs(rows.reduce((n, r) => n + r.sent - r.confirmed, 0))} sent but not confirmed.`,
    where: rows.map((r) => `${name(r.ledgerId)} (${r.status.toLowerCase()})`).join(', '),
    confidence: { level: 'High', reason: 'Transfers are recorded when sent and when confirmed.' },
    action: 'HQ Central confirms what has arrived; the branch rechecks any amount that differs.',
    affected: rows.length,
    urgency: 1,
    method: { name: 'Remittances', steps: ['Remittances that fell due in the period.', 'Not yet confirmed, or confirmed for a different amount.'] },
  };
}

/* ---------------- the engine ---------------- */

/** Every insight for the selected branches, highest priority first. */
export function analyse(ctx: Ctx): Insight[] {
  const branches = branchesFor(ctx.viewer, ctx.filters.branch);
  if (!branches.length) return [];
  const out: Insight[] = [];
  const ch = sundayChange(ctx, branches);
  ch.weak.forEach((w) => out.push(dataInsight(ctx, w)));
  if (branches.length > 1 && ch.total.flagged) out.push(changeInsight(ctx, ch.total, branches, ch.weak.length));
  const covered = new Set(out.filter((i) => i.rule === 'change').flatMap((i) => (i.where ? ch.total.parts.filter((p) => i.where!.includes(scopeName(p.branch))).map((p) => p.branch) : [])));
  for (const r of ch.byBranch) {
    if (!r.flagged || covered.has(r.scope as BranchId)) continue;
    if (branches.length === 1) {
      out.push(changeInsight(ctx, { ...r, scope: 'church' }, branches, 0));
      continue;
    }
    const others = ch.byBranch.filter((x) => x !== r);
    const before = sum(others.map((x) => x.before));
    const abs = sum(others.map((x) => x.now)) - before;
    out.push(changeInsight(ctx, r, [r.scope as BranchId], 0, others.length ? { abs, pct: before ? abs / before : 0 } : undefined));
  }
  out.push(...unusualResults(ctx, branches));
  const warnings = earlyWarnings(ctx, branches);
  if (warnings.length) out.push(earlyWarningInsight(ctx, warnings));
  const cohort = cohortInsight(ctx, branches);
  if (cohort) out.push(cohort);
  const neck = bottleneckInsight(ctx, branches);
  if (neck) out.push(neck);
  const fu = followUpInsight(ctx, branches);
  if (fu) out.push(fu);
  for (const f of [retentionInsight, quietGroupsInsight, overloadInsight, lateSchedulesInsight, careWaitingInsight, financeReportsInsight, remittanceInsight]) {
    const i = f(ctx, branches);
    if (i) out.push(i);
  }
  return rank(out);
}

export const score = (i: Insight) => Math.max(1, i.affected) * i.urgency * CONFIDENCE_WEIGHT[i.confidence.level];
export const rank = (xs: Insight[]) => [...xs].sort((a, b) => score(b) - score(a));

export interface Dismissal {
  reason: string;
  affected: number;
  at: string;
  by: string;
}

/** A dismissed insight comes back only when it gets worse by the change threshold. */
export function isHidden(i: Insight, d: Dismissal | undefined, ctx: Ctx): boolean {
  if (!d) return false;
  const t = thresholds(ctx);
  return !(i.affected > d.affected && (i.affected - d.affected) / Math.max(1, d.affected) >= t.pct);
}

/** At most 5 per page, after dismissals. */
export function forPage(all: Insight[], page: InsightPage, dismissed: Record<string, Dismissal>, ctx: Ctx) {
  const mine = all.filter((i) => i.pages.includes(page));
  const shown = mine.filter((i) => !isHidden(i, dismissed[i.id], ctx));
  return { shown: shown.slice(0, MAX_INSIGHTS), more: Math.max(0, shown.length - MAX_INSIGHTS), hidden: mine.filter((i) => isHidden(i, dismissed[i.id], ctx)) };
}

/* ---------------- what happened afterwards ---------------- */

export interface TrackedAction {
  kind: 'tasks';
  at: string;
  people: number[];
  created: number;
}

/** Four weeks after tasks were created: how many of those people came to a Sunday since. */
export function actionResult(ctx: Ctx, a: TrackedAction): { due: string } | { cameBack: number; of: number } {
  const due = addDays(a.at, 28);
  if (due > ctx.idx.ds.today) return { due };
  const want = new Set(a.people);
  const back = new Set<number>();
  const branches = [...new Set(a.people.map((i) => branchOn(ctx.idx.ds.people[i], a.at)))];
  for (const s of sessionsIn(ctx.idx, branches, addDays(a.at, 1), due, 'sunday')) if (s.recorded) namedPresent(ctx, s).forEach((i) => want.has(i) && back.add(i));
  return { cameBack: back.size, of: a.people.length };
}

