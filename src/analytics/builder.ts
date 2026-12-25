import { FinanceEntry } from '../data/financeData';
import { scopeName } from '../settings/branches';
import { BranchId } from '../settings/types';
import { branchesFor, Viewer } from './access';
import { attendanceOf, Ctx, membersOn } from './context';
import { hoursToContact, PATH_STAGES, stageDate, visitorsIn } from './explore';
import { groupsIn } from './explore4';
import { careIn, posted } from './explore5';
import { AGE_OPTIONS, Filters, Period, resolvePeriod } from './filters';
import { branchOn } from './generate';
import { TabId } from './registry';
import { fmtCount, fmtGhs, isSuppressed, leavesOutTooFew, suppressParts } from './rules';
import { activityOn, ageOn, sessionsIn } from './summaries';
import { fmtDay, fmtMonth, monthOf, sundayOnOrBefore } from './time';
import { SERVICE_TYPE_LABEL } from './types';

/**
 * Report builder (spec R4): choose topic > fields > filter > group and total > table or chart >
 * preview > save. A saved report keeps only its choices, never data, and runs again for each
 * viewer with their own access: their branches, the fields their role may see, and the small
 * number rule. SERVER: run these queries on the server with the same checks.
 */

export type TopicId = 'people' | 'attendance' | 'visitors' | 'groups' | 'income' | 'expenses' | 'care';

/** What a field needs beyond the topic's tab. */
type Need = 'names-people' | 'names-visitors' | 'individual-giving';

export interface FieldDef {
  id: string;
  label: string;
  /** Can rows be grouped and filtered by it? Names and amounts cannot. */
  groupable: boolean;
  need?: Need;
  /** Month and week fields can be drawn as a line. */
  time?: boolean;
}

export interface MeasureDef {
  id: string;
  label: string;
  kind: 'count' | 'money' | 'avg';
}

export interface TopicDef {
  id: TopicId;
  label: string;
  /** One row is one of these, and many of them. */
  row: string;
  rows: string;
  tab: TabId;
  fields: FieldDef[];
  measures: MeasureDef[];
  /** Counts of people under 5 are hidden (care, giving), and rows are never listed one by one, except giving to Treasury. */
  sensitive?: boolean;
  /** Plain words for the period this topic reads. */
  periodNote: string;
}

const BRANCH: FieldDef = { id: 'branch', label: 'Branch', groupable: true };
const MONTH: FieldDef = { id: 'month', label: 'Month', groupable: true, time: true };

export const TOPICS: TopicDef[] = [
  {
    id: 'people',
    label: 'Members',
    row: 'member',
    rows: 'members',
    tab: 'people',
    periodNote: 'Members at the end of the period.',
    fields: [{ id: 'name', label: 'Name', groupable: false, need: 'names-people' }, BRANCH, { id: 'gender', label: 'Gender', groupable: true }, { id: 'age', label: 'Age band', groupable: true }, { id: 'status', label: 'Activity status', groupable: true }, { id: 'locality', label: 'Locality', groupable: true }, { id: 'serving', label: 'In a department', groupable: true }],
    measures: [{ id: 'count', label: 'Number of members', kind: 'count' }],
  },
  {
    id: 'attendance',
    label: 'Services and attendance',
    row: 'service',
    rows: 'services',
    tab: 'attendance',
    periodNote: 'Services held in the period. A service with nothing recorded counts as held, never as zero attendance.',
    fields: [BRANCH, { id: 'type', label: 'Service type', groupable: true }, MONTH, { id: 'week', label: 'Week', groupable: true, time: true }, { id: 'recorded', label: 'How recorded', groupable: true }],
    measures: [
      { id: 'count', label: 'Services held', kind: 'count' },
      { id: 'recorded', label: 'Services recorded', kind: 'count' },
      { id: 'attendance', label: 'Attendance (added up)', kind: 'count' },
      { id: 'average', label: 'Average attendance per recorded service', kind: 'avg' },
      { id: 'firstTimers', label: 'First timers', kind: 'count' },
    ],
  },
  {
    id: 'visitors',
    label: 'First time visitors',
    row: 'visitor',
    rows: 'visitors',
    tab: 'visitors',
    periodNote: 'People whose first visit was in the period.',
    fields: [{ id: 'name', label: 'Name', groupable: false, need: 'names-visitors' }, BRANCH, MONTH, { id: 'source', label: 'How they heard', groupable: true }, { id: 'stage', label: 'Furthest stage', groupable: true }, { id: 'contact', label: 'Contacted within 72 hours', groupable: true }],
    measures: [{ id: 'count', label: 'Number of visitors', kind: 'count' }],
  },
  {
    id: 'groups',
    label: 'Groups',
    row: 'group',
    rows: 'groups',
    tab: 'groups',
    periodNote: 'Groups as they are today.',
    fields: [{ id: 'group', label: 'Group', groupable: false }, BRANCH, { id: 'kind', label: 'Kind of group', groupable: true }, { id: 'locality', label: 'Locality', groupable: true }, { id: 'meeting', label: 'Still meeting', groupable: true }],
    measures: [
      { id: 'count', label: 'Number of groups', kind: 'count' },
      { id: 'members', label: 'Members (added up)', kind: 'count' },
    ],
  },
  {
    id: 'income',
    label: 'Income',
    row: 'posted entry',
    rows: 'posted entries',
    tab: 'finance',
    sensitive: true,
    periodNote: 'Posted income in the period. Transfers are not income.',
    fields: [{ id: 'giver', label: 'Giver', groupable: true, need: 'individual-giving' }, { id: 'ledger', label: 'Branch', groupable: true }, MONTH, { id: 'category', label: 'Category', groupable: true }, { id: 'method', label: 'Method', groupable: true }, { id: 'service', label: 'Service', groupable: true }],
    measures: [
      { id: 'amount', label: 'Amount', kind: 'money' },
      { id: 'count', label: 'Number of entries', kind: 'count' },
    ],
  },
  {
    id: 'expenses',
    label: 'Expenses',
    row: 'posted entry',
    rows: 'posted entries',
    tab: 'finance',
    periodNote: 'Posted expenses in the period. Transfers are not expenses.',
    fields: [{ id: 'payee', label: 'Payee', groupable: false }, { id: 'ledger', label: 'Branch', groupable: true }, MONTH, { id: 'category', label: 'Category', groupable: true }, { id: 'method', label: 'Method', groupable: true }],
    measures: [
      { id: 'amount', label: 'Amount', kind: 'money' },
      { id: 'count', label: 'Number of entries', kind: 'count' },
    ],
  },
  {
    id: 'care',
    label: 'Care requests (counts only)',
    row: 'request or case',
    rows: 'requests and cases',
    tab: 'care',
    sensitive: true,
    periodNote: 'Requests and cases that came in during the period.',
    fields: [BRANCH, MONTH, { id: 'kind', label: 'Prayer request or case', groupable: true }, { id: 'type', label: 'Type', groupable: true }, { id: 'state', label: 'Open or closed', groupable: true }],
    measures: [{ id: 'count', label: 'Number of requests and cases', kind: 'count' }],
  },
];

export const TOPIC_MAP = Object.fromEntries(TOPICS.map((t) => [t.id, t])) as Record<TopicId, TopicDef>;

export interface ReportSpec {
  topic: TopicId;
  /** Columns when rows are listed one by one (no grouping). */
  fields: string[];
  filters: { field: string; values: string[] }[];
  period: Filters['period'];
  group: string | null;
  measure: string;
  total: boolean;
  display: 'table' | 'bar' | 'line';
}

export const blankSpec = (topic: TopicId): ReportSpec => ({ topic, fields: TOPIC_MAP[topic].fields.filter((f) => !f.need).slice(0, 3).map((f) => f.id), filters: [], period: 'last-month', group: null, measure: TOPIC_MAP[topic].measures[0].id, total: true, display: 'table' });

/** May this viewer see this field? Names need the names grant for their branches; givers need the individual giving grant. */
export function fieldAllowed(v: Viewer, f: FieldDef): boolean {
  if (f.need === 'names-people') return v.names.people.length > 0;
  if (f.need === 'names-visitors') return v.names.visitors.length > 0;
  if (f.need === 'individual-giving') return v.individualGiving;
  return true;
}

export const topicsFor = (v: Viewer) => TOPICS.filter((t) => v.tabs[t.tab]);
export const fieldsFor = (v: Viewer, t: TopicDef) => t.fields.filter((f) => fieldAllowed(v, f));

/* ---------------- rows ---------------- */

type Value = string | number | null;
interface Row {
  values: Record<string, Value>;
  /** For measures. */
  m: Record<string, number>;
  branch: BranchId | 'hq';
  /** People behind the row, for the small number rule. */
  person?: string | number;
}

const ageBand = (age: number) => AGE_OPTIONS.find((a) => age >= a.min && age <= a.max)?.label ?? 'Not recorded';
const ledgerName = (l: string) => (l === 'hq' ? 'HQ Central' : scopeName(l as BranchId));

function rowsFor(ctx: Ctx, t: TopicDef, p: Period, branches: BranchId[]): Row[] {
  const v = ctx.viewer;
  if (t.id === 'people') {
    const status = activityOn(ctx.idx, p.to, ctx.settings.activity);
    return membersOn(ctx, p.to, branches).map((person) => {
      const i = person.i;
      const b = branchOn(person, p.to);
      const age = ageOn(person.dob, p.to);
      // Children's names are never listed here; the children register keeps them.
      const name = !v.names.people.includes(b) ? null : age < 13 ? 'Child (name not shown)' : person.name;
      return { branch: b, person: i, m: { count: 1 }, values: { name, branch: scopeName(b), gender: person.gender === 'F' ? 'Female' : 'Male', age: ageBand(age), status: status.get(i) ?? 'Not recorded', locality: person.locality, serving: person.inDepartment ? 'Yes' : 'No' } };
    });
  }
  if (t.id === 'attendance')
    return sessionsIn(ctx.idx, branches, p.from, p.to).map((s) => ({
      branch: s.branchId,
      m: { count: 1, recorded: s.recorded ? 1 : 0, attendance: s.recorded ? attendanceOf(ctx, s) : 0, firstTimers: s.recorded ? s.firstTimers : 0 },
      values: { branch: scopeName(s.branchId), type: SERVICE_TYPE_LABEL[s.type], month: fmtMonth(monthOf(s.date)), week: fmtDay(sundayOnOrBefore(s.date)), recorded: !s.recorded ? 'Not recorded' : s.mode === 'headcount' ? 'Headcount' : 'By name' },
    }));
  if (t.id === 'visitors')
    return visitorsIn(ctx, p, branches).map((x) => {
      const h = hoursToContact(x);
      const stage = [...PATH_STAGES].reverse().find((st) => stageDate(x, st.id));
      return { branch: x.branchId, person: x.person, m: { count: 1 }, values: { name: v.names.visitors.includes(x.branchId) ? ctx.idx.ds.people[x.person].name : null, branch: scopeName(x.branchId), month: fmtMonth(monthOf(x.firstVisit)), source: x.source, stage: stage?.label ?? 'First time visitor', contact: h === null ? 'Not contacted' : h <= 72 ? 'Yes' : 'Later' } };
    });
  if (t.id === 'groups')
    return groupsIn(ctx, branches).map((g) => ({ branch: g.branchId, m: { count: 1, members: g.members.length }, values: { group: g.name, branch: scopeName(g.branchId), kind: g.kind, locality: g.locality, meeting: g.stoppedAfter && g.stoppedAfter < ctx.idx.ds.today ? 'No' : 'Yes' } }));
  if (t.id === 'income' || t.id === 'expenses')
    return posted(ctx, p, branches, t.id === 'income' ? 'Income' : 'Expense').map((e: FinanceEntry) => ({
      branch: e.ledgerId as BranchId | 'hq',
      person: e.giverId,
      m: { count: 1, amount: e.amount },
      values: { giver: v.individualGiving ? (e.anonymous || !e.giverName ? 'Anonymous or not named' : e.giverName) : null, payee: e.payee ?? '', ledger: ledgerName(e.ledgerId), month: fmtMonth(monthOf(e.date)), category: e.category, method: e.method, service: e.service ?? 'Not linked to a service' },
    }));
  // care
  return careIn(ctx, branches)
    .filter((c) => c.openedAt >= p.from && c.openedAt <= p.to)
    .map((c) => ({ branch: c.branchId, m: { count: 1 }, values: { branch: scopeName(c.branchId), month: fmtMonth(monthOf(c.openedAt)), kind: c.kind === 'case' ? 'Case' : 'Prayer request', type: c.type, state: c.closedAt && c.closedAt <= p.to ? 'Closed' : 'Open' } }));
}

/* ---------------- running a report ---------------- */

export interface BuiltCol {
  label: string;
  kind: 'text' | 'count' | 'money' | 'pct' | 'date' | 'days' | 'minutes';
}

export interface Output {
  topic: TopicDef;
  period: Period;
  branches: BranchId[];
  cols: BuiltCol[];
  rows: (string | number | null)[][];
  total: (string | number | null)[] | null;
  /** Group label and value, for a chart. */
  series: { label: string; value: number }[];
  chart: 'bar' | 'line' | null;
  /** Fields left out because the viewer may not see them. */
  hidden: string[];
  notes: string[];
  rowCount: number;
  /** The row count is too small to show (giving and care). */
  countHidden?: boolean;
  /** Sensitive rows that may only be shown grouped. */
  needsGroup?: boolean;
}

/** Row-by-row lists stop here; group the rows to see everything. */
export const LIST_LIMIT = 500;

const measureValue = (m: MeasureDef, rows: Row[]) => {
  if (m.id === 'average') {
    const rec = rows.reduce((n, r) => n + r.m.recorded, 0);
    return rec ? rows.reduce((n, r) => n + r.m.attendance, 0) / rec : null;
  }
  return rows.reduce((n, r) => n + (r.m[m.id] ?? 0), 0);
};

const MONTH_ORDER = (label: string) => {
  const d = Date.parse(`1 ${label}`);
  return Number.isNaN(d) ? 0 : d;
};

/** Runs a saved spec for this viewer. Returns null when the topic is not open to them. */
export function runSpec(ctx: Ctx, spec: ReportSpec, opts: { periodChosen?: boolean } = {}): Output | null {
  const t = TOPIC_MAP[spec.topic];
  if (!t || !ctx.viewer.tabs[t.tab]) return null;
  const filters = opts.periodChosen ? ctx.filters : { ...ctx.filters, period: spec.period, from: undefined, to: undefined };
  const period = resolvePeriod(filters);
  const branches = branchesFor(ctx.viewer, ctx.filters.branch);
  const allowed = new Set(fieldsFor(ctx.viewer, t).map((f) => f.id));
  const hidden = [...new Set([...spec.fields, ...(spec.group ? [spec.group] : []), ...spec.filters.map((f) => f.field)])].filter((id) => !allowed.has(id)).map((id) => t.fields.find((f) => f.id === id)?.label ?? id);
  const measure = t.measures.find((m) => m.id === spec.measure) ?? t.measures[0];
  let rows = rowsFor(ctx, t, period, branches);
  for (const f of spec.filters) if (allowed.has(f.field) && f.values.length) rows = rows.filter((r) => f.values.includes(String(r.values[f.field] ?? '')));
  const notes = [t.periodNote];
  if (hidden.length) notes.push(`Left out because your role may not see ${hidden.length === 1 ? 'it' : 'them'}: ${hidden.join(', ')}.`);
  const kind: BuiltCol['kind'] = measure.kind === 'money' ? 'money' : 'count';
  const group = spec.group && allowed.has(spec.group) ? t.fields.find((f) => f.id === spec.group)! : null;

  if (!group && t.sensitive && !(t.id === 'income' && ctx.viewer.individualGiving)) {
    notes.push(t.id === 'care' ? 'Care is shown as counts only: choose how to group the rows.' : 'Single gifts are open only to Treasury: choose how to group the rows to see totals.');
    const peopleIn = (rs: Row[]) => new Set(rs.map((r, k) => r.person ?? `row-${k}`)).size;
    const countHidden = isSuppressed(peopleIn(rows)) || leavesOutTooFew(peopleIn(rows), peopleIn(rowsFor(ctx, t, period, ctx.viewer.branches)));
    return { topic: t, period, branches, cols: [], rows: [], total: null, series: [], chart: null, hidden, notes, rowCount: rows.length, countHidden, needsGroup: true };
  }

  if (!group) {
    const fields = spec.fields.filter((id) => allowed.has(id)).map((id) => t.fields.find((f) => f.id === id)!).filter(Boolean);
    const withMeasure = measure.kind !== 'count' || t.id === 'attendance' || t.id === 'groups';
    const shown = rows.slice(0, LIST_LIMIT);
    if (rows.length > LIST_LIMIT) notes.push(`Showing the first ${fmtCount(LIST_LIMIT)} of ${fmtCount(rows.length)} rows. Group the rows to see totals for all of them.`);
    const cols: BuiltCol[] = [...fields.map((f) => ({ label: f.label, kind: 'text' as const })), ...(withMeasure ? [{ label: measure.label, kind }] : [])];
    const out = shown.map((r) => [...fields.map((f) => (r.values[f.id] === null ? 'Not open to your role' : r.values[f.id])), ...(withMeasure ? [measure.id === 'average' ? (r.m.recorded ? r.m.attendance : null) : r.m[measure.id] ?? 0] : [])]);
    // The total counts every row, not just the ones listed.
    const total = spec.total && cols.length ? [`Total: ${fmtCount(rows.length)} ${rows.length === 1 ? t.row : t.rows}`, ...cols.slice(1, withMeasure ? -1 : undefined).map(() => null), ...(withMeasure ? [measureValue(measure, rows)] : [])] : null;
    return { topic: t, period, branches, cols, rows: out, total, series: [], chart: null, hidden, notes, rowCount: rows.length };
  }

  // Grouped: one row per value, with the measure.
  const by = new Map<string, Row[]>();
  for (const r of rows) {
    const k = String(r.values[group.id] ?? 'Not recorded');
    by.set(k, [...(by.get(k) ?? []), r]);
  }
  let parts = [...by].map(([key, rs]) => ({ key, value: measureValue(measure, rs), people: t.sensitive ? new Set(rs.map((r, k) => r.person ?? `row-${k}`)).size : Number.MAX_SAFE_INTEGER }));
  parts = group.time ? parts.sort((a, b) => (group.id === 'week' ? Date.parse(a.key) - Date.parse(b.key) : MONTH_ORDER(a.key) - MONTH_ORDER(b.key))) : parts.sort((a, b) => (b.value ?? 0) - (a.value ?? 0));
  // Giving and care: a group of fewer than 5 people is hidden, and so is the next smallest if only one would be.
  // Grouping by giver is already individual giving, open only with that grant, so it is not hidden.
  const guarded = t.sensitive && group.need !== 'individual-giving';
  const safe = guarded ? suppressParts(parts.map((x) => ({ key: x.key, value: x.value ?? 0, people: x.people }))) : parts.map((x) => ({ ...x, hidden: false }));
  // Filters can subtract too: compare each group with the widest view this person has (every branch
  // open to them, no filters). A group that leaves out 1 to 4 people is hidden, and the total with it.
  let totalHidden = false;
  if (guarded) {
    const wide = rowsFor(ctx, t, period, ctx.viewer.branches);
    const peopleIn = (rs: Row[]) => new Set(rs.map((r, k) => r.person ?? `row-${k}`)).size;
    const wideBy = new Map<string, Row[]>();
    for (const r of wide) {
      const k = String(r.values[group.id] ?? 'Not recorded');
      wideBy.set(k, [...(wideBy.get(k) ?? []), r]);
    }
    safe.forEach((x) => {
      if (!x.hidden && leavesOutTooFew(x.people, peopleIn(wideBy.get(x.key) ?? []))) x.hidden = true;
    });
    if (safe.filter((x) => x.hidden).length === 1) {
      const next = safe.filter((x) => !x.hidden && x.people > 0).sort((a, b) => a.people - b.people)[0];
      if (next) next.hidden = true;
    }
    const people = peopleIn(rows);
    totalHidden = isSuppressed(people) || leavesOutTooFew(people, peopleIn(wide));
  }
  const anyHidden = safe.some((x) => x.hidden);
  if (anyHidden) notes.push('Groups with fewer than 5 people are hidden so no one can be picked out; when only one would be hidden, the next smallest is hidden too.');
  const cols: BuiltCol[] = [{ label: group.label, kind: 'text' }, { label: measure.label, kind }, ...(measure.kind !== 'avg' ? [{ label: 'Share', kind: 'pct' as const }] : [])];
  const totalValue = measureValue(measure, rows);
  const out = safe.map((x, k) => [x.key, x.hidden ? 'Fewer than 5' : parts[k].value, ...(measure.kind !== 'avg' ? [x.hidden || !totalValue || totalHidden ? null : (parts[k].value ?? 0) / (totalValue as number)] : [])]);
  const chart = spec.display === 'table' ? null : spec.display === 'line' && group.time ? 'line' : 'bar';
  return {
    topic: t,
    period,
    branches,
    cols,
    rows: out,
    total: spec.total ? ['Total', totalHidden ? 'Fewer than 5' : totalValue, ...(measure.kind !== 'avg' ? [totalValue && !totalHidden ? 1 : null] : [])] : null,
    series: safe.flatMap((x, k) => (x.hidden ? [] : [{ label: x.key, value: parts[k].value ?? 0 }])),
    chart,
    hidden,
    notes,
    rowCount: rows.length,
    countHidden: totalHidden,
  };
}

/** Distinct values of a field, for the filter step. */
export function valuesOf(ctx: Ctx, spec: ReportSpec, field: string): string[] {
  const t = TOPIC_MAP[spec.topic];
  const period = resolvePeriod({ ...ctx.filters, period: spec.period, from: undefined, to: undefined });
  const rows = rowsFor(ctx, t, period, branchesFor(ctx.viewer, ctx.filters.branch));
  return [...new Set(rows.map((r) => String(r.values[field] ?? 'Not recorded')))].sort((a, b) => a.localeCompare(b));
}

export const describeSpec = (spec: ReportSpec) => {
  const t = TOPIC_MAP[spec.topic];
  const m = t.measures.find((x) => x.id === spec.measure);
  const g = spec.group ? t.fields.find((f) => f.id === spec.group)?.label : null;
  return g ? `${m?.label ?? ''} by ${g.toLowerCase()}` : `${t.label}, one row for each ${t.row}`;
};

export const fmtMeasure = (kind: MeasureDef['kind'], v: number | null) => (v === null ? '·' : kind === 'money' ? fmtGhs(v) : kind === 'avg' ? fmtCount(Math.round(v)) : fmtCount(v));

