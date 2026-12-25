/**
 * The report library: the catalogue, and the fixed reports built from the same analytics service
 * as the pages. A report is plain data (ReportDoc), so the screen, the PDF and the Excel file all
 * show the same figures.
 */
import { BranchId } from '../settings/types';
import { scopeName } from '../settings/branches';
import { branchesFor } from './access';
import { activityOn, ageOn, sessionsIn } from './summaries';
import { attendanceOf, Ctx, membersOn } from './context';
import { comparePeriod, COMPARE_OPTIONS, AGE_OPTIONS, Period, resolvePeriod } from './filters';
import { computeMetric, MetricResult } from './service';
import { analyse, Insight, InsightPage, RuleId } from './insights';
import { TabId } from './registry';
import { fmtCount, fmtGhs, fmtPct } from './rules';
import { addDays, addMonths, fmtDay, fmtMonth, fmtStamp, monthEnd, monthOf, NOW } from './time';
import * as X from './explore';
import * as Y from './explore4';
import * as Z from './explore5';
import * as E8 from './explore8';
import { clock } from './serviceLog';
import { FEWER_THAN_5, suppressParts } from './rules';
import { ReportCategory } from './reportCategories';

export { REPORT_CATEGORIES } from './reportCategories';
export type { ReportCategory } from './reportCategories';

/* ---------------- catalogue ---------------- */

export type Confidentiality = 'Internal' | 'Restricted';

export interface ReportDef {
  id: string;
  title: string;
  /** The question the report answers, in plain words. */
  question: string;
  owner: string;
  frequency: string;
  category: ReportCategory;
  /** Analytics tab the viewer needs to open the report. */
  tab: TabId;
  /** January MVP reports are built; the rest are listed so leaders can see what is coming. */
  built: boolean;
  confidentiality: Confidentiality;
  /** Period the report opens with when the filters were left at their default. */
  period: 'last-week' | 'last-month' | 'last-12-weeks' | 'this-quarter' | 'this-year';
  /** Approval chain in Settings; reports with one are submitted and become a locked final copy. */
  chain?: string;
  /** Fits on one printed page: figures and one short table. */
  onePage?: boolean;
}

const r = (id: string, title: string, question: string, owner: string, frequency: string, category: ReportCategory, tab: TabId, built: boolean, period: ReportDef['period'] = 'last-12-weeks', confidentiality: Confidentiality = 'Internal'): ReportDef => ({ id, title, question, owner, frequency, category, tab, built, confidentiality, period });

export const REPORTS: ReportDef[] = [
  // January MVP
  r('membership-register', 'Membership register by branch', 'Who are our members in each branch, and how active are they?', 'Church Secretary', 'Monthly', 'people', 'people', true, 'last-month', 'Restricted'),
  r('membership-growth', 'Membership growth and status', 'Are we growing, and how many members are active?', 'Head of Administration', 'Monthly', 'people', 'people', true, 'last-month'),
  r('worship-attendance', 'Worship attendance by service and branch', 'How many people came to each service, and where?', 'Resident Pastor', 'Weekly', 'attendance', 'attendance', true, 'last-week'),
  r('group-attendance', 'Small group and ministry attendance', 'Are Homecells and ministries meeting, and are members coming?', 'Groups coordinator', 'Weekly', 'groups', 'groups', true, 'last-week'),
  r('absentees', 'Absentees, consecutive absentees and engagement', 'Who has been missing, and is engagement changing?', 'Resident Pastor', 'Weekly', 'attendance', 'attendance', true, 'last-week', 'Restricted'),
  r('visitors', 'First time and returning visitors', 'Who visited for the first time, and did they come back?', 'Outreach team', 'Weekly', 'visitors', 'visitors', true, 'last-week', 'Restricted'),
  r('follow-up', 'Follow up completion and outcomes', 'Did we contact every visitor in time, and what happened?', 'Follow up coordinator', 'Weekly', 'visitors', 'visitors', true, 'last-week', 'Restricted'),
  r('assimilation', 'Membership and assimilation progress', 'Are visitors moving along the pathway to membership?', 'Assimilation coordinator', 'Monthly', 'visitors', 'visitors', true, 'last-month'),
  r('branch-finance', 'Branch income and expenditure', 'What came in and went out at each branch?', 'Branch treasurer', 'Weekly and monthly', 'finance', 'finance', true, 'last-month', 'Restricted'),
  // Leadership packs
  { ...r('monday-summary', 'Monday branch summary', 'How did Sunday go, and who needs a call this week?', 'Resident Pastor', 'Weekly', 'leadership', 'attendance', true, 'last-week'), onePage: true },
  { ...r('monthly-branch', 'Monthly branch report', 'How did the branch do this month, and what will we do about it?', 'Church Secretary', 'Monthly', 'leadership', 'attendance', true, 'last-month'), chain: 'branch-report' },
  r('monthly-church', 'Monthly church report', 'How is the whole church doing, and what must leaders decide?', 'General Overseer', 'Monthly', 'leadership', 'branches', true, 'last-month'),
  r('quarterly-review', 'Quarterly review', 'What changed this quarter, and are we on track for our goals?', 'Head of Administration', 'Quarterly', 'leadership', 'summary', true, 'this-quarter'),
  r('annual-report', 'Annual report', 'How did the year go, and what are the plans for next year?', 'General Overseer', 'Yearly', 'leadership', 'summary', true, 'this-year'),
  r('sunday-review', 'Sunday service review', 'How did last Sunday go: who came, who was new, and was every duty covered?', 'Service coordinator', 'Weekly', 'services', 'attendance', true, 'last-week'),
  // Further standard reports
  r('church-performance', 'Church wide consolidated performance', 'How is the whole church doing this month, with every branch and HQ Central added up once?', 'General Overseer', 'Monthly', 'leadership', 'branches', true, 'last-month'),
  r('service-time', 'Service time adherence', 'Do services start and end on time, and which parts run over?', 'Service coordinator', 'Weekly', 'services', 'services', true, 'last-12-weeks'),
  r('reconciliation', 'Reconciliation status', 'Are all accounts reconciled, and have remittances been sent and confirmed?', 'Church Treasurer', 'Monthly', 'finance', 'finance', true, 'last-month', 'Restricted'),
  r('event-performance', 'Programme and event performance', 'How did each programme or event do?', 'Events coordinator', 'Per event', 'services', 'services', true, 'this-year'),
  r('care-summary', 'Pastoral follow up summary (counts only)', 'How much care was asked for and given?', 'Resident Pastor', 'Monthly', 'care', 'care', true, 'last-month'),
  // Additional
  r('birthdays', 'Birthdays and anniversaries', 'Whose birthday or anniversary is coming up?', 'Church Secretary', 'Weekly', 'people', 'people', false),
  r('transfers', 'Transfers between branches', 'Who moved between branches?', 'Church Secretary', 'Monthly', 'people', 'people', false),
  r('new-members', 'New members', 'Who became a member this month?', 'Church Secretary', 'Monthly', 'people', 'people', false),
  r('not-in-group', 'Members not in a group', 'Which members are not in any group?', 'Groups coordinator', 'Monthly', 'people', 'people', false),
  r('bible-study', 'Bible study by class and teacher', 'Who comes to each Bible study class?', 'Bible study coordinator', 'Weekly', 'attendance', 'attendance', false),
  r('missing-attendance', 'Missing attendance records', 'Which services have no attendance recorded?', 'Attendance team', 'Weekly', 'data-quality', 'attendance', false),
  r('visitor-sources', 'Visitor source and invitation', 'How do visitors hear about us?', 'Outreach team', 'Monthly', 'visitors', 'visitors', false),
  r('stalled', 'Stalled people on the pathway', 'Who has stopped moving along the pathway?', 'Assimilation coordinator', 'Weekly', 'visitors', 'visitors', false),
  r('inactive-groups', 'Inactive groups', 'Which groups have stopped meeting?', 'Groups coordinator', 'Monthly', 'groups', 'groups', false),
  r('vacancies', 'Leadership appointments and vacancies', 'Which groups are missing a leader?', 'Groups coordinator', 'Monthly', 'groups', 'groups', false),
  r('tithe-summary', 'Tithe summary (Treasury only)', 'How much was given in tithes?', 'Church Treasurer', 'Monthly', 'finance', 'finance', false, 'last-month', 'Restricted'),
  r('missing-receipts', 'Missing receipts and reversals', 'Which entries need a receipt or were reversed?', 'Branch treasurer', 'Weekly', 'finance', 'finance', false, 'last-week', 'Restricted'),
  r('remittances', 'Remittances and transfers', 'Have all remittances been sent and confirmed?', 'Church Treasurer', 'Monthly', 'finance', 'finance', false, 'last-month', 'Restricted'),
  r('data-quality', 'Data quality', 'Where do our records need fixing?', 'Head of Administration', 'Monthly', 'data-quality', 'summary', false, 'last-month'),
  r('users-access', 'Users and access', 'Who can see what?', 'Head of Administration', 'Monthly', 'data-quality', 'summary', false, 'last-month'),
];

export const REPORT_MAP: Record<string, ReportDef> = Object.fromEntries(REPORTS.map((d) => [d.id, d]));

/** Reports a viewer may open. Built or not, a report outside the viewer's access is not listed. */
export const reportsFor = (ctx: Pick<Ctx, 'viewer'>) => REPORTS.filter((d) => ctx.viewer.tabs[d.tab]);

/* ---------------- document ---------------- */

export type ColKind = 'text' | 'count' | 'money' | 'pct' | 'date' | 'days' | 'minutes';
export interface Col {
  label: string;
  kind: ColKind;
}
/** Money in pesewas, percentages as fractions, dates as ISO days. */
export type Cell = string | number | null;

export interface ReportTable {
  id: string;
  title: string;
  cols: Col[];
  rows: Cell[][];
  total?: Cell[];
  note?: string;
}

export type ReportChart = { id: string; title: string; unit: string; summary: string } & (
  | { kind: 'line'; series: { key: string; label: string; points: { date: string; value: number | null }[] }[] }
  | { kind: 'bar'; items: { key: string; label: string; value: number; display?: string }[] }
);

export interface Finding {
  text: string;
  action: string;
  owner: string;
  due: string;
  tone: Insight['tone'];
}

export interface ReportDoc {
  def: ReportDef;
  period: Period;
  prev: Period | null;
  branches: BranchId[];
  branchLabel: string;
  filtersUsed: string[];
  status: 'Draft' | 'Final';
  version: number;
  summary: string[];
  figures: MetricResult[];
  charts: ReportChart[];
  tables: ReportTable[];
  findings: Finding[];
  notes: string[];
  preparedBy: string;
  preparedAt: string;
  /** Made in the report builder: no key figures or analysis, only what was chosen. */
  custom?: boolean;
}

/* ---------------- helpers ---------------- */

const RULE_OWNER: Record<RuleId, string> = {
  change: 'Resident Pastor',
  unusual: 'Resident Pastor',
  'early-warning': 'Resident Pastor',
  data: 'Branch administrator',
  cohort: 'Assimilation coordinator',
  bottleneck: 'Assimilation coordinator',
  'follow-up': 'Follow up coordinator',
  retention: 'Resident Pastor',
  'quiet-groups': 'Groups coordinator',
  overload: 'Groups coordinator',
  'late-schedules': 'Service coordinator',
  'care-waiting': 'Resident Pastor',
  'finance-reports': 'Branch treasurer',
  remittance: 'Church Treasurer',
};

/** Days to act, by urgency (3 is the most urgent). */
const DUE_DAYS = { 1: 14, 2: 7, 3: 3 } as const;

const SERVICE_NAME: Record<string, string> = { sunday: 'Sunday service', midweek: 'Midweek service', 'bible-study': 'Bible study', special: 'Special service' };
const nameAt = (ctx: Ctx, i: number) => ctx.idx.ds.people[i].name;
const branchOn = (ctx: Ctx, i: number, date: string): BranchId | undefined => [...ctx.idx.ds.people[i].branches].reverse().find((s) => s.from <= date)?.branchId ?? ctx.idx.ds.people[i].branches[0]?.branchId;
const sumCol = (rows: Cell[][], k: number) => rows.reduce((n, row) => n + (typeof row[k] === 'number' ? (row[k] as number) : 0), 0);
const ratio = (a: number, b: number) => (b ? a / b : null);

function filtersUsed(ctx: Ctx, period: Period): string[] {
  const f = ctx.filters;
  const out = [`Period: ${periodText(period)}`];
  if (f.compare !== 'previous') out.push(`Compared with: ${COMPARE_OPTIONS.find((o) => o.id === f.compare)?.label ?? f.compare}`);
  if (f.service !== 'all') out.push(`Service: ${SERVICE_NAME[f.service] ?? f.service}`);
  if (f.group !== 'all') out.push(`Group type: ${f.group}`);
  if (f.category !== 'all') out.push(`Category: ${f.category === 'member' ? 'Members' : 'Visitors'}`);
  if (f.status !== 'all') out.push(`Status: ${f.status}`);
  if (f.gender !== 'all') out.push(`Gender: ${f.gender === 'M' ? 'Male' : 'Female'}`);
  if (f.age !== 'all') out.push(`Age: ${AGE_OPTIONS.find((o) => o.id === f.age)?.label ?? f.age}`);
  return out;
}

/** "Last 12 weeks (28 Sept to 20 Dec 2026)", or just the dates when the label already is the dates. */
export const periodText = (p: Period) => (/\d/.test(p.label) ? p.label : `${p.label} (${fmtDay(p.from)} to ${fmtDay(p.to)})`);

/** A sentence for a figure with its comparison, e.g. "Members: 2,410, up 1.2% compared with …". */
export function figureSentence(r: MetricResult): string {
  if (r.state !== 'ok') return `${r.def.name}: ${r.display.toLowerCase()}.`;
  const c = r.compare;
  const ch = c && c.state === 'ok' && c.change ? (c.change.abs === 0 ? `, no change compared with ${c.label}` : `, ${c.change.abs > 0 ? 'up' : 'down'} ${c.changeDisplay.replace(/^[+−]/, '')} compared with ${c.label}`) : '';
  const t = r.target ? ` (target ${r.target.display}${r.target.met === false ? ', not met' : r.target.met ? ', met' : ''})` : '';
  return `${r.def.name}: ${r.display}${ch}${t}.`;
}

function findingsFrom(ctx: Ctx, insights: Insight[], pages: InsightPage[], rules?: RuleId[]): Finding[] {
  const today = ctx.idx.ds.today;
  return insights
    .filter((i) => i.pages.some((p) => pages.includes(p)) && (!rules || rules.includes(i.rule)))
    .slice(0, 5)
    .map((i) => ({ text: i.finding, action: i.action ?? 'Review at the next leaders meeting.', owner: RULE_OWNER[i.rule], due: addDays(today, DUE_DAYS[i.urgency]), tone: i.tone }));
}

/** 3 to 5 sentences: the headline figures, then what the analysis engine found. */
function summaryOf(figures: MetricResult[], findings: Finding[], extra: string[] = []): string[] {
  const out = figures.filter((f) => f.state === 'ok').slice(0, 2).map(figureSentence);
  out.push(...extra);
  for (const f of findings) if (out.length < 4) out.push(f.text);
  const warn = figures.find((f) => f.completeness?.warn);
  if (warn) out.push(`${warn.completeness!.label}, under 80%, so read these figures with care.`);
  for (const f of figures.slice(2)) if (out.length < 3) out.push(figureSentence(f));
  return out.slice(0, 5);
}

function definitionNotes(figures: MetricResult[]): string[] {
  return figures.map((f) => `${f.def.name}: ${f.def.definition}${f.note ? ` ${f.note}` : ''}`);
}

const monthsTo = (to: string, n: number) => Array.from({ length: n }, (_, k) => addMonths(monthOf(to), k - n + 1));
const monthPeriod = (m: string, cap: string): Period => ({ from: `${m}-01`, to: monthEnd(m) > cap ? cap : monthEnd(m), label: fmtMonth(m), soFar: monthEnd(m) > cap, weeks: null });

/* ---------------- builders ---------------- */

interface Base {
  ctx: Ctx;
  period: Period;
  prev: Period | null;
  branches: BranchId[];
  m: (key: string) => MetricResult;
  insights: Insight[];
  /** Branches whose people may be named. */
  named: Set<BranchId>;
  visitorsNamed: Set<BranchId>;
}

type Built = Pick<ReportDoc, 'figures' | 'charts' | 'tables' | 'findings' | 'notes'> & { extra?: string[] };

function membershipRegister(b: Base): Built {
  const { ctx, period, branches, m } = b;
  const figures = ['people.members', 'people.active', 'people.completeProfiles', 'people.notInGroup'].map(m);
  const list = membersOn(ctx, period.to, branches);
  const status = activityOn(ctx.idx, period.to, ctx.settings.activity);
  const byBranch = branches.map((br) => {
    const here = list.filter((p) => branchOn(ctx, p.i, period.to) === br);
    const n = (s: string) => here.filter((p) => status.get(p.i) === s).length;
    return [scopeName(br), here.length, n('Active'), n('At risk'), n('Inactive'), n('Exempt')] as Cell[];
  });
  const tables: ReportTable[] = [
    { id: 'by-branch', title: 'Members by branch and status', cols: [{ label: 'Branch', kind: 'text' }, { label: 'Members', kind: 'count' }, { label: 'Active', kind: 'count' }, { label: 'At risk', kind: 'count' }, { label: 'Inactive', kind: 'count' }, { label: 'Exempt', kind: 'count' }], rows: byBranch, total: ['Total', ...[1, 2, 3, 4, 5].map((k) => sumCol(byBranch, k))] },
  ];
  const named = list.filter((p) => b.named.has(branchOn(ctx, p.i, period.to)!));
  if (named.length) {
    const rows = named
      .map((p) => [p.name, scopeName(branchOn(ctx, p.i, period.to)!), p.member.at(-1)?.from ?? null, status.get(p.i) ?? '', p.gender === 'M' ? 'Male' : 'Female', ageOn(p.dob, period.to), p.locality] as Cell[])
      .sort((a, c) => String(a[1]).localeCompare(String(c[1])) || String(a[0]).localeCompare(String(c[0])));
    tables.push({ id: 'register', title: 'Register', cols: [{ label: 'Name', kind: 'text' }, { label: 'Branch', kind: 'text' }, { label: 'Member since', kind: 'date' }, { label: 'Status', kind: 'text' }, { label: 'Gender', kind: 'text' }, { label: 'Age', kind: 'count' }, { label: 'Locality', kind: 'text' }], rows, total: [`${fmtCount(rows.length)} members`, null, null, null, null, null, null], note: named.length < list.length ? 'Names are shown only for branches whose people records you may open.' : undefined });
  }
  return {
    figures,
    charts: [{ id: 'members', kind: 'bar', title: 'Members by branch', unit: 'Members', summary: byBranch.map((r) => `${r[0]}: ${r[1]}`).join('; '), items: byBranch.map((r) => ({ key: String(r[0]), label: String(r[0]), value: r[1] as number })) }],
    tables,
    findings: findingsFrom(ctx, b.insights, ['people']),
    notes: [...definitionNotes(figures), `Members on ${fmtDay(period.to)}. Status uses the activity rule in Settings.`, 'Phone numbers and dates of birth are left out of this register; open a person’s record for contact details.'],
  };
}

function membershipGrowth(b: Base): Built {
  const { ctx, period, branches, m } = b;
  const figures = ['people.members', 'people.netGrowth', 'people.active', 'people.retention'].map(m);
  const months = monthsTo(period.to, 12);
  const rows = months.map((mo) => {
    const p = monthPeriod(mo, period.to);
    const br = Y.growthBridge(ctx, p, branches);
    const status = activityOn(ctx.idx, p.to, ctx.settings.activity);
    const members = membersOn(ctx, p.to, branches);
    const active = members.filter((x) => status.get(x.i) === 'Active').length;
    const joined = br.gains.reduce((n, g) => n + g.value, 0);
    const left = br.losses.reduce((n, g) => n + g.value, 0);
    return [fmtMonth(mo), br.end, joined, left, joined - left, ratio(active, members.length)] as Cell[];
  });
  const bridge = Y.growthBridge(ctx, period, branches);
  const moves = Y.statusMovement(ctx, period, branches);
  const statuses = ['Active', 'At risk', 'Inactive', 'Exempt'] as const;
  const moveRows: Cell[][] = (['Not a member', ...statuses] as const).map((from) => [from, ...[...statuses, 'No longer a member'].map((to) => moves.filter((x) => x.from === from && x.to === to).reduce((n, x) => n + x.people.length, 0))]);
  return {
    figures,
    charts: [
      { id: 'members', kind: 'line', title: 'Members at the end of each month', unit: 'Members', summary: rows.map((r) => `${r[0]}: ${r[1]}`).join('; '), series: [{ key: 'members', label: 'Members', points: months.map((mo, k) => ({ date: monthPeriod(mo, period.to).to, value: rows[k][1] as number })) }] },
      { id: 'bridge', kind: 'bar', title: `From ${fmtCount(bridge.start)} to ${fmtCount(bridge.end)} members`, unit: 'People', summary: [...bridge.gains, ...bridge.losses].map((g) => `${g.label}: ${g.value}`).join('; '), items: [...bridge.gains.map((g) => ({ key: `+${g.key}`, label: `${g.label} (joined)`, value: g.value })), ...bridge.losses.map((g) => ({ key: `-${g.key}`, label: `${g.label} (left)`, value: g.value }))] },
    ],
    tables: [
      { id: 'monthly', title: 'Month by month', cols: [{ label: 'Month', kind: 'text' }, { label: 'Members at month end', kind: 'count' }, { label: 'Joined', kind: 'count' }, { label: 'Left', kind: 'count' }, { label: 'Net', kind: 'count' }, { label: 'Active', kind: 'pct' }], rows, total: ['Total', rows.at(-1)?.[1] ?? null, sumCol(rows, 2), sumCol(rows, 3), sumCol(rows, 4), rows.at(-1)?.[5] ?? null], note: 'The total row shows members and the active share at the last month end.' },
      { id: 'movement', title: `Status at the start and end of ${period.label}`, cols: [{ label: 'From', kind: 'text' }, ...[...statuses, 'No longer a member'].map((s) => ({ label: `To ${s}`, kind: 'count' as const }))], rows: moveRows, total: ['Total', ...[1, 2, 3, 4, 5].map((k) => sumCol(moveRows, k))] },
    ],
    findings: findingsFrom(ctx, b.insights, ['people']),
    notes: [...definitionNotes(figures), bridge.unexplained ? `${fmtCount(Math.abs(bridge.unexplained))} changes could not be matched to a joining or leaving record.` : 'Every change in membership matches a joining or leaving record.', bridge.internal ? `${fmtCount(bridge.internal)} moves between branches in view cancel out and are not counted as joining or leaving.` : ''].filter(Boolean),
  };
}

function worshipAttendance(b: Base): Built {
  const { ctx, period, branches, m } = b;
  const figures = ['attendance.avgSunday', 'attendance.total', 'attendance.uniquePeople', 'attendance.servicesRecorded'].map(m);
  const type = ctx.filters.service === 'all' ? 'all' : ctx.filters.service;
  const sessions = sessionsIn(ctx.idx, branches, period.from, period.to, type).sort((a, c) => a.date.localeCompare(c.date) || a.branchId.localeCompare(c.branchId));
  const rows: Cell[][] = sessions.map((s) => [s.date, scopeName(s.branchId), SERVICE_NAME[s.type] ?? s.type, s.recorded ? attendanceOf(ctx, s) : null, s.recorded ? (s.mode === 'headcount' ? 'Headcount' : 'By name') : 'Not recorded']);
  const grid = X.serviceGrid(ctx, period, branches);
  const gridRows: Cell[][] = grid.map((g) => [scopeName(g.branchId), ...g.cells.flatMap((c) => [c.avg, c.completeness.label.replace(/^Attendance recorded for /, '')])]);
  const from = addDays(period.to, -7 * 25);
  const series = X.attendanceSeries(ctx, branches, from < period.from ? from : period.from, period.to, 'sunday');
  const missing = sessions.filter((s) => !s.recorded).length;
  return {
    figures,
    charts: [{ id: 'sundays', kind: 'line', title: 'Sunday attendance, last 26 weeks', unit: 'People', summary: series.map((p) => `${fmtDay(p.date)}: ${p.value ?? 'not recorded'}`).join('; '), series: [{ key: 'sunday', label: 'Sunday attendance', points: series.map((p) => ({ date: p.date, value: p.value })) }] }],
    tables: [
      { id: 'by-branch', title: 'Average attendance by branch and service', cols: [{ label: 'Branch', kind: 'text' }, { label: 'Sunday average', kind: 'count' }, { label: 'Sunday recorded', kind: 'text' }, { label: 'Bible study average', kind: 'count' }, { label: 'Bible study recorded', kind: 'text' }, { label: 'Midweek average', kind: 'count' }, { label: 'Midweek recorded', kind: 'text' }], rows: gridRows },
      { id: 'services', title: 'Every service', cols: [{ label: 'Date', kind: 'date' }, { label: 'Branch', kind: 'text' }, { label: 'Service', kind: 'text' }, { label: 'Attendance', kind: 'count' }, { label: 'How recorded', kind: 'text' }], rows, total: [`${fmtCount(rows.length)} services`, null, null, sumCol(rows, 3), `${fmtCount(missing)} not recorded`] },
    ],
    findings: findingsFrom(ctx, b.insights, ['attendance'], ['change', 'unusual', 'data']),
    notes: [...definitionNotes(figures), missing ? `${fmtCount(missing)} services were held without attendance recorded. They show as gaps, never as zero, and are left out of averages.` : 'Attendance was recorded for every service in the period.', 'The total adds attendances, so a person who came twice counts twice; unique people counts each person once.'],
  };
}

function groupAttendance(b: Base): Built {
  const { ctx, period, branches, m } = b;
  const figures = ['groups.attendance', 'groups.membersInGroup', 'groups.inactive', 'groups.coverage'].map(m);
  const stats = Y.groupStats(ctx, period, branches).filter((g) => ctx.filters.group === 'all' || g.group.kind === ctx.filters.group);
  const rows: Cell[][] = stats.map((g) => [g.group.name, g.group.kind, scopeName(g.group.branchId), g.group.members.length, g.meetings, g.present, g.expected, g.rate, g.lastMeeting]).sort((a, c) => String(a[2]).localeCompare(String(c[2])) || String(a[0]).localeCompare(String(c[0])));
  const kinds = ['Homecell', 'Department', 'Prayer'] as const;
  const byKind = kinds.map((k) => {
    const xs = stats.filter((g) => g.group.kind === k);
    const present = xs.reduce((n, g) => n + g.present, 0);
    const expected = xs.reduce((n, g) => n + g.expected, 0);
    return { key: k, label: `${k}s`, value: expected ? present / expected : 0, display: expected ? fmtPct(present / expected) : 'No meetings', groups: xs.length };
  }).filter((k) => k.groups);
  const present = sumCol(rows, 5);
  const expected = sumCol(rows, 6);
  const notMet = stats.filter((g) => !g.meetings).length;
  return {
    figures,
    charts: [{ id: 'by-kind', kind: 'bar', title: 'Attendance rate by type of group', unit: 'Share of members present', summary: byKind.map((k) => `${k.label}: ${k.display}`).join('; '), items: byKind }],
    tables: [{ id: 'groups', title: 'Every group', cols: [{ label: 'Group', kind: 'text' }, { label: 'Type', kind: 'text' }, { label: 'Branch', kind: 'text' }, { label: 'Members', kind: 'count' }, { label: 'Meetings', kind: 'count' }, { label: 'Present', kind: 'count' }, { label: 'Expected', kind: 'count' }, { label: 'Rate', kind: 'pct' }, { label: 'Last meeting', kind: 'date' }], rows, total: [`${fmtCount(rows.length)} groups`, null, null, sumCol(rows, 3), sumCol(rows, 4), present, expected, ratio(present, expected), null] }],
    findings: findingsFrom(ctx, b.insights, ['groups']),
    notes: [...definitionNotes(figures), notMet ? `${fmtCount(notMet)} groups recorded no meeting in the period.` : 'Every group recorded at least one meeting.', 'Rate is people present divided by members expected, over all meetings recorded.'],
  };
}

function absenteesReport(b: Base): Built {
  const { ctx, period, branches, m } = b;
  const figures = ['attendance.absentees', 'attendance.lapsed', 'attendance.regular', 'people.active'].map(m);
  const list = X.absentees(ctx, period, branches);
  const bands = X.absenceParts(list);
  const byBranch: Cell[][] = branches.map((br) => [scopeName(br), ...X.ABSENCE_BANDS.map((band) => list.filter((a) => a.branchId === br && a.missed >= band.min && a.missed <= band.max).length), list.filter((a) => a.branchId === br).length]);
  const tables: ReportTable[] = [{ id: 'by-branch', title: 'Absentees by branch and Sundays missed', cols: [{ label: 'Branch', kind: 'text' }, ...X.ABSENCE_BANDS.map((band) => ({ label: band.label, kind: 'count' as const })), { label: 'Total', kind: 'count' }], rows: byBranch, total: ['Total', ...X.ABSENCE_BANDS.map((_, k) => sumCol(byBranch, k + 1)), sumCol(byBranch, X.ABSENCE_BANDS.length + 1)] }];
  const named = list.filter((a) => b.named.has(a.branchId)).sort((a, c) => c.missed - a.missed || nameAt(ctx, a.person).localeCompare(nameAt(ctx, c.person)));
  if (named.length) tables.push({ id: 'people', title: 'People to contact', cols: [{ label: 'Name', kind: 'text' }, { label: 'Branch', kind: 'text' }, { label: 'Sundays missed in a row', kind: 'count' }, { label: 'Last seen', kind: 'date' }], rows: named.map((a) => [nameAt(ctx, a.person), scopeName(a.branchId), a.missed, a.lastSeen]), total: [`${fmtCount(named.length)} people`, null, null, null], note: named.length < list.length ? 'Names are shown only for branches whose people records you may open.' : undefined });
  const weeks = 12;
  const trend = Array.from({ length: weeks }, (_, k) => {
    const to = addDays(period.to, -7 * (weeks - 1 - k));
    return { date: to, value: X.absentees(ctx, { ...period, from: addDays(to, -6), to }, branches).length };
  });
  return {
    figures,
    charts: [
      { id: 'bands', kind: 'bar', title: 'How many Sundays in a row they have missed', unit: 'People', summary: bands.map((p) => `${p.label}: ${p.value}`).join('; '), items: bands.map((p) => ({ key: p.key, label: p.label, value: p.value })) },
      { id: 'trend', kind: 'line', title: 'Absentees at the end of each week', unit: 'People', summary: trend.map((p) => `${fmtDay(p.date)}: ${p.value}`).join('; '), series: [{ key: 'absentees', label: 'Absentees', points: trend }] },
    ],
    tables,
    findings: findingsFrom(ctx, b.insights, ['attendance'], ['early-warning', 'retention', 'change']),
    notes: [...definitionNotes(figures), 'Sundays without attendance recorded by name are skipped, so a missing record never makes someone look absent.'],
  };
}

const within72 = (v: { firstVisit: string; firstContactAt?: string }) => {
  const h = X.hoursToContact(v as never);
  return h !== null && h <= 72;
};

function visitorsReport(b: Base): Built {
  const { ctx, period, branches, m } = b;
  const figures = ['visitors.firstTime', 'visitors.secondVisit', 'visitors.thirdVisit', 'visitors.contacted72h'].map(m);
  const list = X.visitorsIn(ctx, period, branches);
  const sources = X.sourceParts(ctx, period, branches);
  const byBranch: Cell[][] = branches.map((br) => {
    const xs = list.filter((v) => v.branchId === br);
    const back = xs.filter((v) => v.visits.length > 1).length;
    return [scopeName(br), xs.length, back, ratio(back, xs.length), xs.filter(within72).length];
  });
  const tables: ReportTable[] = [{ id: 'by-branch', title: 'Visitors by branch', cols: [{ label: 'Branch', kind: 'text' }, { label: 'First time visitors', kind: 'count' }, { label: 'Came back', kind: 'count' }, { label: 'Came back (share)', kind: 'pct' }, { label: 'Contacted in 72 hours', kind: 'count' }], rows: byBranch, total: ['Total', sumCol(byBranch, 1), sumCol(byBranch, 2), ratio(sumCol(byBranch, 2), sumCol(byBranch, 1)), sumCol(byBranch, 4)], note: 'Came back counts visitors with any later visit so far; the second visit rate on the cards leaves out visitors who have not had 4 weeks yet.' }];
  const named = list.filter((v) => b.visitorsNamed.has(v.branchId)).sort((a, c) => a.firstVisit.localeCompare(c.firstVisit));
  if (named.length) tables.push({ id: 'visitors', title: 'Every first time visitor', cols: [{ label: 'Name', kind: 'text' }, { label: 'Branch', kind: 'text' }, { label: 'First visit', kind: 'date' }, { label: 'Visits so far', kind: 'count' }, { label: 'Heard through', kind: 'text' }, { label: 'Contacted in 72 hours', kind: 'text' }], rows: named.map((v) => [nameAt(ctx, v.person), scopeName(v.branchId), v.firstVisit, v.visits.length, v.source, within72(v) ? 'Yes' : 'No']), total: [`${fmtCount(named.length)} visitors`, null, null, sumCol(named.map((v) => [null, null, null, v.visits.length]), 3), null, `${fmtCount(named.filter(within72).length)} yes`] });
  const weekly = X.visitorSeries(ctx, branches, addDays(period.to, -7 * 25), period.to);
  return {
    figures,
    charts: [
      { id: 'weekly', kind: 'line', title: 'First time visitors each Sunday, last 26 weeks', unit: 'Visitors', summary: weekly.map((p) => `${fmtDay(p.date)}: ${p.value ?? 'not recorded'}`).join('; '), series: [{ key: 'visitors', label: 'First time visitors', points: weekly.map((p) => ({ date: p.date, value: p.value })) }] },
      { id: 'sources', kind: 'bar', title: 'How visitors heard about us', unit: 'Visitors', summary: sources.map((s) => `${s.label}: ${s.value}`).join('; '), items: sources.map((s) => ({ key: s.key, label: s.label, value: s.value })) },
    ],
    tables,
    findings: findingsFrom(ctx, b.insights, ['visitors'], ['change', 'unusual', 'follow-up', 'cohort']),
    notes: [...definitionNotes(figures), 'Visitors are counted at the branch where they first came.'],
  };
}

function followUpReport(b: Base): Built {
  const { ctx, period, branches, m } = b;
  const figures = ['visitors.contacted72h', 'visitors.timeToContact', 'visitors.followUpOutcomes', 'visitors.withOwner'].map(m);
  const list = X.visitorsIn(ctx, period, branches);
  const outcomes = X.outcomeParts(ctx, period, branches);
  const speed = X.contactSpeedParts(ctx, period, branches);
  const byBranch: Cell[][] = branches.map((br) => {
    const xs = list.filter((v) => v.branchId === br);
    const hrs = xs.map((v) => X.hoursToContact(v)).filter((h): h is number => h !== null);
    return [scopeName(br), xs.length, xs.filter(within72).length, ratio(xs.filter(within72).length, xs.length), hrs.length ? X.median(hrs) : null, xs.filter((v) => !v.owner).length, xs.filter((v) => !v.firstContactAt).length];
  });
  const tables: ReportTable[] = [{ id: 'by-branch', title: 'Follow up by branch', cols: [{ label: 'Branch', kind: 'text' }, { label: 'Visitors', kind: 'count' }, { label: 'Contacted in 72 hours', kind: 'count' }, { label: 'Share in 72 hours', kind: 'pct' }, { label: 'Typical hours to contact', kind: 'count' }, { label: 'No owner', kind: 'count' }, { label: 'Not contacted', kind: 'count' }], rows: byBranch, total: ['Total', sumCol(byBranch, 1), sumCol(byBranch, 2), ratio(sumCol(byBranch, 2), sumCol(byBranch, 1)), null, sumCol(byBranch, 5), sumCol(byBranch, 6)] }];
  const waiting = X.notContacted(ctx, branches).filter((v) => b.visitorsNamed.has(v.branchId));
  if (waiting.length) tables.push({ id: 'waiting', title: 'Still waiting for contact after 72 hours', cols: [{ label: 'Name', kind: 'text' }, { label: 'Branch', kind: 'text' }, { label: 'First visit', kind: 'date' }, { label: 'Attempts', kind: 'count' }, { label: 'Owner', kind: 'text' }], rows: waiting.map((v) => [nameAt(ctx, v.person), scopeName(v.branchId), v.firstVisit, v.attempts, v.owner ?? 'No owner']), total: [`${fmtCount(waiting.length)} visitors`, null, null, null, null] });
  return {
    figures,
    charts: [
      { id: 'speed', kind: 'bar', title: 'How quickly visitors were first contacted', unit: 'Visitors', summary: speed.map((s) => `${s.label}: ${s.value}`).join('; '), items: speed.map((s) => ({ key: s.key, label: s.label, value: s.value })) },
      { id: 'outcomes', kind: 'bar', title: 'What happened after follow up', unit: 'Visitors', summary: outcomes.map((s) => `${s.label}: ${s.value}`).join('; '), items: outcomes.map((s) => ({ key: s.key, label: s.label, value: s.value })) },
    ],
    tables,
    findings: findingsFrom(ctx, b.insights, ['visitors'], ['follow-up', 'data']),
    notes: [...definitionNotes(figures), 'Typical hours is the median: half of the visitors were contacted sooner. The total row leaves it blank because medians do not add up.'],
  };
}

function assimilationReport(b: Base): Built {
  const { ctx, period, branches, m } = b;
  const figures = ['visitors.funnel', 'visitors.stageDays', 'people.notInGroup', 'groups.membersInGroup'].map(m);
  const list = X.visitorsIn(ctx, { ...period, from: addDays(period.to, -364) }, branches);
  const funnel = X.funnelParts(list);
  const first = funnel[0]?.value ?? 0;
  const times = X.stageTimes(ctx, period, branches);
  const stageRows: Cell[][] = funnel.map((s, k) => [s.label, s.value, ratio(s.value, first), k ? ratio(s.value, funnel[k - 1].value) : null, k ? times[k - 1]?.median ?? null : null]);
  const cohorts = X.cohorts(ctx, branches, 6);
  const cohortRows: Cell[][] = cohorts.map((c) => [fmtMonth(c.month), ...c.parts.map((p) => p.value), c.early ? 'Still early' : '']);
  const stalled = X.stalledPeople(ctx, branches);
  return {
    figures,
    charts: [{ id: 'funnel', kind: 'bar', title: 'First time visitors in the last 12 months, followed through the pathway', unit: 'People', summary: funnel.map((s) => `${s.label}: ${s.value}`).join('; '), items: funnel.map((s) => ({ key: s.key, label: s.label, value: s.value })) }],
    tables: [
      { id: 'stages', title: 'Pathway stages', cols: [{ label: 'Stage', kind: 'text' }, { label: 'People reached', kind: 'count' }, { label: 'Of first time visitors', kind: 'pct' }, { label: 'From the stage before', kind: 'pct' }, { label: 'Typical days from the stage before', kind: 'days' }], rows: stageRows },
      { id: 'cohorts', title: 'Each month’s first time visitors, by furthest stage reached', cols: [{ label: 'First visit month', kind: 'text' }, ...X.PATH_STAGES.map((s) => ({ label: s.label, kind: 'count' as const })), { label: 'Note', kind: 'text' }], rows: cohortRows, total: ['Total', ...X.PATH_STAGES.map((_, k) => sumCol(cohortRows, k + 1)), null] },
    ],
    findings: findingsFrom(ctx, b.insights, ['visitors'], ['bottleneck', 'cohort']),
    notes: [...definitionNotes(figures), `${fmtCount(stalled.length)} people have stopped moving along the pathway; see Visitors and pathway > Time in stage.`, 'The last 3 months are still early: people from those months have not had time to reach later stages.'],
    extra: [],
  };
}

function branchFinance(b: Base): Built {
  const { ctx, period, branches, m } = b;
  const figures = ['finance.income', 'finance.expenses', 'finance.net', 'finance.reportsOnTime'].map(m);
  if (figures[0].state === 'no-access') return { figures, charts: [], tables: [], findings: [], notes: ['Finance totals are not open to your role.'] };
  const ledgers = Z.ledgersFor(ctx, branches);
  const inc = Z.posted(ctx, period, branches, 'Income');
  const exp = Z.posted(ctx, period, branches, 'Expense');
  const name = (l: string) => (l === 'hq' ? 'HQ Central' : scopeName(l as BranchId));
  const byLedger: Cell[][] = ledgers.map((l) => {
    const i = inc.filter((e) => e.ledgerId === l).reduce((n, e) => n + e.amount, 0);
    const x = exp.filter((e) => e.ledgerId === l).reduce((n, e) => n + e.amount, 0);
    return [name(l), i, x, i - x];
  });
  const cats = Z.incomeParts(ctx, period, branches, 'category');
  const expCats = Z.expenseParts(ctx, period, branches);
  const reports = Z.reportRows(ctx, period, branches);
  const months = Z.monthlyMoney(ctx, branches, addDays(monthEnd(addMonths(monthOf(period.to), -12)), 1), period.to);
  const totalIncome = sumCol(byLedger, 1);
  return {
    figures,
    charts: [
      { id: 'monthly', kind: 'line', title: 'Income and expenses each month', unit: 'GHS', summary: months.map((x) => `${fmtMonth(x.month)}: ${fmtGhs(x.income)} in, ${fmtGhs(x.expense)} out`).join('; '), series: [{ key: 'income', label: 'Income', points: months.map((x) => ({ date: monthPeriod(x.month, period.to).to, value: Math.round(x.income / 100) })) }, { key: 'expenses', label: 'Expenses', points: months.map((x) => ({ date: monthPeriod(x.month, period.to).to, value: Math.round(x.expense / 100) })) }] },
      { id: 'categories', kind: 'bar', title: 'Income by category', unit: 'GHS', summary: cats.map((c) => `${c.label}: ${fmtGhs(c.value)}`).join('; '), items: cats.map((c) => ({ key: c.key, label: c.label, value: c.value, display: `${fmtGhs(c.value)} (${fmtPct(c.value / (totalIncome || 1))})` })) },
    ],
    tables: [
      { id: 'by-branch', title: 'Income and expenses by branch', cols: [{ label: 'Branch', kind: 'text' }, { label: 'Income', kind: 'money' }, { label: 'Expenses', kind: 'money' }, { label: 'Net', kind: 'money' }], rows: byLedger, total: ['Total', totalIncome, sumCol(byLedger, 2), sumCol(byLedger, 3)] },
      { id: 'income', title: 'Income by category', cols: [{ label: 'Category', kind: 'text' }, { label: 'Amount', kind: 'money' }, { label: 'Share', kind: 'pct' }], rows: cats.map((c) => [c.label, c.value, ratio(c.value, totalIncome)]), total: ['Total', totalIncome, totalIncome ? 1 : null] },
      { id: 'expenses', title: 'Expenses by category', cols: [{ label: 'Category', kind: 'text' }, { label: 'Amount', kind: 'money' }], rows: expCats.map((c) => [c.label, c.value]), total: ['Total', expCats.reduce((n, c) => n + c.value, 0)] },
      { id: 'reports', title: 'Weekly finance reports', cols: [{ label: 'Branch', kind: 'text' }, { label: 'Due', kind: 'count' }, { label: 'On time', kind: 'count' }, { label: 'Late', kind: 'count' }, { label: 'Not submitted', kind: 'count' }, { label: 'Returned', kind: 'count' }], rows: reports.map((x) => [name(x.ledgerId), x.due, x.onTime, x.late, x.missing, x.returned]), total: ['Total', ...['due', 'onTime', 'late', 'missing', 'returned'].map((k) => reports.reduce((n, x) => n + (x as unknown as Record<string, number>)[k], 0))] },
    ],
    findings: findingsFrom(ctx, b.insights, ['finance', 'quality'], ['finance-reports', 'remittance']),
    notes: [...definitionNotes(figures), 'Posted entries only. Reversals are negative entries, so they reduce the totals. Transfers between branches and HQ Central are not income or expenses.', 'Totals only: no giver is named or ranked in this report.'],
  };
}


/* ---------------- leadership packs ---------------- */

/** Measure, this period, before, change and target, as text: a scorecard mixes units. */
function scorecard(rows: [string, MetricResult][]): ReportTable {
  return {
    id: 'scorecard',
    title: 'At a glance',
    cols: [{ label: 'Area', kind: 'text' }, { label: 'Measure', kind: 'text' }, { label: 'Now', kind: 'text' }, { label: 'Before', kind: 'text' }, { label: 'Change', kind: 'text' }, { label: 'Target', kind: 'text' }],
    rows: rows.map(([area, r]) => [area, r.def.name, r.display, r.compare?.state === 'ok' ? r.compare.display : r.compare?.display ?? '', r.compare?.state === 'ok' ? r.compare.changeDisplay || 'No change' : '', r.target ? `${r.target.display}${r.target.proposed ? ' (proposed)' : ''}${r.target.met === true ? ', met' : r.target.met === false ? ', not met' : ''}` : '']),
    note: '"Before" is the comparison chosen in the filters.',
  };
}

const AREAS: [string, string][] = [
  ['People', 'people.members'],
  ['People', 'people.active'],
  ['People', 'people.netGrowth'],
  ['Attendance', 'attendance.avgSunday'],
  ['Attendance', 'attendance.servicesRecorded'],
  ['Visitors', 'visitors.firstTime'],
  ['Visitors', 'visitors.contacted72h'],
  ['Pathway', 'visitors.funnel'],
  ['Groups', 'groups.membersInGroup'],
  ['Groups', 'groups.attendance'],
  ['Finance', 'finance.income'],
  ['Finance', 'finance.expenses'],
  ['Finance', 'finance.reportsOnTime'],
  ['Care', 'care.open'],
  ['Data', 'people.completeProfiles'],
];

/** The last Sunday in the period and the one before, per branch. */
function sundayPair(ctx: Ctx, period: Period, b: BranchId) {
  const last = sessionsIn(ctx.idx, [b], addDays(period.to, -6), period.to, 'sunday').at(-1);
  const prev = last ? sessionsIn(ctx.idx, [b], addDays(last.date, -7), addDays(last.date, -7), 'sunday')[0] : undefined;
  const n = (x?: typeof last) => (x && x.recorded ? attendanceOf(ctx, x) : null);
  return { last, now: n(last), before: n(prev) };
}

const reportStatus = (x?: Z.ReportRow) => (!x || !x.due ? 'No report due' : x.missing ? 'Not submitted' : x.returned ? 'Returned' : x.late ? 'Late' : 'On time');

function mondaySummary(b: Base): Built {
  const { ctx, period, branches, m } = b;
  const figures = ['attendance.avgSunday', 'attendance.absentees', 'visitors.contacted72h', 'finance.reportsOnTime'].map(m);
  const absent = X.absentees(ctx, period, branches);
  const waiting = X.notContacted(ctx, branches);
  const reports = Z.reportRows(ctx, period, branches);
  const rows: Cell[][] = branches.map((br) => {
    const s = sundayPair(ctx, period, br);
    return [scopeName(br), s.now, s.before, absent.filter((a) => a.branchId === br).length, waiting.filter((v) => v.branchId === br).length, ctx.viewer.tabs.finance ? reportStatus(reports.find((x) => x.ledgerId === br)) : 'Not open to your role'];
  });
  return {
    figures,
    charts: [],
    tables: [{ id: 'branches', title: 'Last Sunday and this week’s calls', cols: [{ label: 'Branch', kind: 'text' }, { label: 'Last Sunday', kind: 'count' }, { label: 'Sunday before', kind: 'count' }, { label: 'Absentees to call', kind: 'count' }, { label: 'Visitors waiting for contact', kind: 'count' }, { label: 'Weekly finance report', kind: 'text' }], rows, total: ['Total', sumCol(rows, 1), sumCol(rows, 2), sumCol(rows, 3), sumCol(rows, 4), null] }],
    findings: findingsFrom(ctx, b.insights, ['attendance', 'visitors', 'finance', 'quality']).slice(0, 3),
    notes: ['Names of absentees are on Attendance > Absentees, and visitors waiting on Visitors and pathway > Follow up. Open follow up tasks are on Visitors > Follow up tasks.', 'A Sunday without attendance recorded shows a dot, never zero.'],
  };
}

function monthlyBranch(b: Base): Built {
  const { ctx, period, branches, m } = b;
  const figures = ['people.members', 'attendance.avgSunday', 'visitors.firstTime', 'visitors.contacted72h', 'groups.membersInGroup', 'finance.income', 'finance.expenses', 'care.open'].map(m);
  const series = X.attendanceSeries(ctx, branches, addDays(period.to, -7 * 25), period.to, 'sunday');
  const care = Z.careCounts(ctx, period, branches);
  return {
    figures,
    charts: [{ id: 'sundays', kind: 'line', title: 'Sunday attendance, last 26 weeks', unit: 'People', summary: series.map((p) => `${fmtDay(p.date)}: ${p.value ?? 'not recorded'}`).join('; '), series: [{ key: 'sunday', label: 'Sunday attendance', points: series.map((p) => ({ date: p.date, value: p.value })) }] }],
    tables: [
      scorecard(AREAS.map(([a, k]) => [a, m(k)])),
      { id: 'care', title: 'Care, as counts only', cols: [{ label: 'Measure', kind: 'text' }, { label: 'Count', kind: 'count' }], rows: [['Open at the end of the month', care.open ?? FEWER_THAN_5], ['Came in', care.opened ?? FEWER_THAN_5], ['Closed', care.closed ?? FEWER_THAN_5], ['Waiting more than 7 days', care.waiting ?? FEWER_THAN_5]] },
    ],
    findings: findingsFrom(ctx, b.insights, ['summary', 'people', 'attendance', 'visitors', 'groups', 'finance', 'care', 'quality']),
    notes: [...definitionNotes(figures), 'Finance figures are totals only. Care figures are counts only, with no names.'],
  };
}

function monthlyChurch(b: Base): Built {
  const { ctx, period, branches, m } = b;
  const figures = ['people.members', 'attendance.avgSunday', 'visitors.firstTime', 'finance.income'].map(m);
  const rows = Z.branchRows(ctx, branches, (k, br) => computeMetric(k, ctx, { period, branch: br }));
  const label = (k: string) => Z.BRANCH_MEASURES.find((x) => x.key === k)?.label ?? k;
  const branchTable: Cell[][] = rows.map((r) => [scopeName(r.branchId), r.group, r.members, r.values['attendance.avgSunday']?.display ?? '', r.strengths.map(label).join(', ') || '·', r.concerns.map(label).join(', ') || '·', Z.needsSupport(r) ? 'Needs support' : r.strengths.length ? 'Ideas to share' : '']);
  const decisions = b.insights.filter((i) => i.tone === 'concern' && i.urgency >= 2).slice(0, 5);
  const series = X.attendanceSeries(ctx, branches, addDays(period.to, -7 * 25), period.to, 'sunday');
  return {
    figures,
    charts: [{ id: 'sundays', kind: 'line', title: 'Sunday attendance across the church, last 26 weeks', unit: 'People', summary: series.map((p) => `${fmtDay(p.date)}: ${p.value ?? 'not recorded'}`).join('; '), series: [{ key: 'sunday', label: 'Sunday attendance', points: series.map((p) => ({ date: p.date, value: p.value })) }] }],
    tables: [
      scorecard(AREAS.map(([a, k]) => [a, m(k)])),
      { id: 'branches', title: 'Branches against their own past', cols: [{ label: 'Branch', kind: 'text' }, { label: 'Size', kind: 'text' }, { label: 'Members', kind: 'count' }, { label: 'Sunday attendance', kind: 'text' }, { label: 'Strengths', kind: 'text' }, { label: 'Concerns', kind: 'text' }, { label: 'Next step', kind: 'text' }], rows: branchTable, total: ['Total', null, sumCol(branchTable, 2), null, null, null, null], note: 'Branches are compared with their own past, never ranked.' },
      { id: 'decisions', title: 'Decisions needed', cols: [{ label: 'What leaders need to decide', kind: 'text' }, { label: 'Proposed action', kind: 'text' }, { label: 'Owner', kind: 'text' }, { label: 'By', kind: 'date' }], rows: decisions.map((i) => [i.finding, i.action ?? 'Agree a response.', RULE_OWNER[i.rule], addDays(ctx.idx.ds.today, DUE_DAYS[i.urgency])]) },
    ],
    findings: findingsFrom(ctx, b.insights, ['summary', 'people', 'attendance', 'visitors', 'groups', 'finance', 'care', 'branches', 'quality']),
    notes: [...definitionNotes(figures), 'Decisions needed lists concerns the analysis rated urgent. Record what was decided in meeting mode.'],
  };
}

function review(b: Base, kind: 'quarter' | 'year'): Built {
  const { ctx, period, branches, m } = b;
  const figures = ['people.members', 'people.netGrowth', 'attendance.avgSunday', 'finance.income'].map(m);
  const months: string[] = [];
  for (let mo = monthOf(period.from); mo <= monthOf(period.to); mo = addMonths(mo, 1)) months.push(mo);
  const money = figures[3].state === 'ok' ? Z.monthlyMoney(ctx, branches, period.from, period.to) : [];
  const monthly: Cell[][] = months.map((mo) => {
    const p = monthPeriod(mo, period.to);
    return [fmtMonth(mo), membersOn(ctx, p.to, branches).length, computeMetric('attendance.avgSunday', ctx, { period: p }).value, X.visitorsIn(ctx, p, branches).length, money.find((x) => x.month === mo)?.income ?? null];
  });
  const goals = AREAS.map(([, k]) => m(k)).filter((r) => r.target);
  const cohorts = X.cohorts(ctx, branches, kind === 'year' ? 12 : 6);
  const pt = (k: number) => months.map((mo, i) => ({ date: monthPeriod(mo, period.to).to, value: monthly[i][k] as number | null }));
  return {
    figures,
    charts: [
      { id: 'members', kind: 'line', title: 'Members and Sunday attendance each month', unit: 'People', summary: monthly.map((r) => `${r[0]}: ${r[1]} members, ${r[2] ?? 'not recorded'} on Sundays`).join('; '), series: [{ key: 'members', label: 'Members', points: pt(1) }, { key: 'sunday', label: 'Average Sunday attendance', points: pt(2) }] },
      ...(money.length ? [{ id: 'income', kind: 'line' as const, title: 'Income each month', unit: 'GHS', summary: money.map((x) => `${fmtMonth(x.month)}: ${fmtGhs(x.income)}`).join('; '), series: [{ key: 'income', label: 'Income', points: money.map((x) => ({ date: monthPeriod(x.month, period.to).to, value: Math.round(x.income / 100) })) }] }] : []),
    ],
    tables: [
      { id: 'trends', title: 'Month by month', cols: [{ label: 'Month', kind: 'text' }, { label: 'Members at month end', kind: 'count' }, { label: 'Average Sunday attendance', kind: 'count' }, { label: 'First time visitors', kind: 'count' }, { label: 'Income', kind: 'money' }], rows: monthly, total: ['Total', monthly.at(-1)?.[1] ?? null, null, sumCol(monthly, 3), money.length ? sumCol(monthly, 4) : null], note: money.length ? undefined : 'Income is not open to your role.' },
      { id: 'goals', title: 'Goals: measures with a target', cols: [{ label: 'Measure', kind: 'text' }, { label: 'Now', kind: 'text' }, { label: 'Target', kind: 'text' }, { label: 'Met', kind: 'text' }], rows: goals.map((r) => [r.def.name, r.display, `${r.target!.display}${r.target!.proposed ? ' (proposed)' : ''}`, r.target!.met === null ? 'Not enough data' : r.target!.met ? 'Yes' : 'No']) },
      { id: 'cohorts', title: 'First time visitors by month, furthest stage reached', cols: [{ label: 'First visit month', kind: 'text' }, ...X.PATH_STAGES.map((st) => ({ label: st.label, kind: 'count' as const }))], rows: cohorts.map((c) => [fmtMonth(c.month), ...c.parts.map((x) => x.value)]) },
      { id: 'plans', title: kind === 'year' ? 'Plans for next year' : 'Plans for next quarter', cols: [{ label: 'Plan', kind: 'text' }, { label: 'Owner', kind: 'text' }, { label: 'By', kind: 'date' }], rows: b.insights.filter((i) => i.action).slice(0, 6).map((i) => [i.action!, RULE_OWNER[i.rule], addDays(ctx.idx.ds.today, kind === 'year' ? 30 : 14)]) },
    ],
    findings: findingsFrom(ctx, b.insights, ['summary', 'people', 'attendance', 'visitors', 'groups', 'finance', 'branches']),
    notes: [...definitionNotes(figures), period.soFar ? `The ${kind} is not over: figures are so far, to ${fmtDay(period.to)}.` : '', 'Plans start from what the analysis found; leaders add their own in meeting mode.'].filter(Boolean),
  };
}

function sundayReview(b: Base): Built {
  const { ctx, period, branches, m } = b;
  const figures = ['attendance.avgSunday', 'visitors.firstTime', 'services.rosterFilled', 'services.onTime'].map(m);
  const rows: Cell[][] = branches.map((br) => {
    const s = sundayPair(ctx, period, br);
    return [scopeName(br), s.last?.date ?? null, s.now, s.before, s.now !== null && s.before ? (s.now - s.before) / s.before : null, s.last?.recorded ? s.last.firstTimers : null, !s.last ? 'No service' : s.last.recorded ? (s.last.mode === 'headcount' ? 'Headcount' : 'By name') : 'Not recorded'];
  });
  const sundays = new Set(rows.map((r) => r[1]).filter(Boolean) as string[]);
  const timing = E8.timingsIn(ctx, period, branches).filter((t) => sundays.has(t.date));
  const duties = Y.dutiesIn(ctx, period, branches).filter((d) => sundays.has(d.date));
  const teams = [...new Set(duties.map((d) => d.team))].sort().map((t) => {
    const xs = duties.filter((d) => d.team === t && d.outcome !== 'Declined');
    return [t, xs.length, xs.filter((d) => d.outcome !== 'Unfilled').length, xs.filter((d) => d.outcome === 'Unfilled').length, xs.filter((d) => d.outcome === 'Missed').length] as Cell[];
  });
  return {
    figures,
    charts: [{ id: 'branches', kind: 'bar', title: 'Attendance last Sunday by branch', unit: 'People', summary: rows.map((r) => `${r[0]}: ${r[2] ?? 'not recorded'}`).join('; '), items: rows.filter((r) => r[2] !== null).map((r) => ({ key: String(r[0]), label: String(r[0]), value: r[2] as number })) }],
    tables: [
      { id: 'attendance', title: 'Last Sunday by branch', cols: [{ label: 'Branch', kind: 'text' }, { label: 'Date', kind: 'date' }, { label: 'Attendance', kind: 'count' }, { label: 'Sunday before', kind: 'count' }, { label: 'Change', kind: 'pct' }, { label: 'First timers', kind: 'count' }, { label: 'How recorded', kind: 'text' }], rows, total: ['Total', null, sumCol(rows, 2), sumCol(rows, 3), null, sumCol(rows, 5), null] },
      { id: 'times', title: 'Time planned against actual', cols: [{ label: 'Branch', kind: 'text' }, { label: 'Planned start', kind: 'text' }, { label: 'Started', kind: 'text' }, { label: 'Planned end', kind: 'text' }, { label: 'Ended', kind: 'text' }, { label: 'Sermon, planned and actual minutes', kind: 'text' }], rows: timing.map((t) => [scopeName(t.branchId), t.plannedStart, clock(t.plannedStart, t.startDelay), clock(t.plannedStart, t.plannedMinutes), clock(t.plannedStart, t.startDelay + t.actualMinutes), (() => { const x = t.segments.find((g) => g.name === 'Sermon')!; return `${x.planned} planned, ${x.actual} actual`; })()]), note: timing.length < rows.filter((r) => r[2] !== null).length ? 'A service with no entry in the service log is left out.' : undefined },
      { id: 'roster', title: 'Duties on the day', cols: [{ label: 'Team', kind: 'text' }, { label: 'Duties', kind: 'count' }, { label: 'Filled', kind: 'count' }, { label: 'Nobody found', kind: 'count' }, { label: 'Did not come', kind: 'count' }], rows: teams, total: ['Total', sumCol(teams, 1), sumCol(teams, 2), sumCol(teams, 3), sumCol(teams, 4)] },
    ],
    findings: findingsFrom(ctx, b.insights, ['attendance', 'services', 'visitors'], ['change', 'unusual', 'late-schedules', 'overload', 'data']),
    notes: [...definitionNotes(figures), 'Times come from the service log (sample data, kept from July 2026). The Service time adherence report shows every part of the service over more weeks.'],
  };
}

/* ---------------- further standard reports ---------------- */

function churchPerformance(b: Base): Built {
  const { ctx, period, branches, m } = b;
  const figures = ['people.members', 'attendance.avgSunday', 'visitors.firstTime', 'finance.income', 'finance.expenses', 'finance.net', 'finance.reconciliation', 'finance.remittance'].map(m);
  const name = (l: string) => (l === 'hq' ? 'HQ Central' : scopeName(l as BranchId));
  const money = figures[3].state === 'ok';
  const ledgers = Z.ledgersFor(ctx, branches);
  const inc = money ? Z.posted(ctx, period, branches, 'Income') : [];
  const exp = money ? Z.posted(ctx, period, branches, 'Expense') : [];
  const rows: Cell[][] = ledgers.map((l) => {
    const br = l === 'hq' ? null : (l as BranchId);
    const sun = br ? computeMetric('attendance.avgSunday', ctx, { period, branch: br }) : null;
    const i = inc.filter((e) => e.ledgerId === l).reduce((n, e) => n + e.amount, 0);
    const x = exp.filter((e) => e.ledgerId === l).reduce((n, e) => n + e.amount, 0);
    return [name(l), br ? membersOn(ctx, period.to, [br]).length : null, sun?.value ?? null, br ? X.visitorsIn(ctx, period, [br]).length : null, money ? i : null, money ? x : null, money ? i - x : null];
  });
  return {
    figures,
    charts: money ? [{ id: 'income', kind: 'bar', title: 'Income by branch and HQ Central', unit: 'GHS', summary: rows.map((r) => `${r[0]}: ${fmtGhs(r[4] as number)}`).join('; '), items: rows.map((r) => ({ key: String(r[0]), label: String(r[0]), value: r[4] as number, display: fmtGhs(r[4] as number) })) }] : [],
    tables: [
      { id: 'consolidated', title: 'Every branch and HQ Central, added up once', cols: [{ label: 'Branch', kind: 'text' }, { label: 'Members', kind: 'count' }, { label: 'Average Sunday attendance', kind: 'count' }, { label: 'First time visitors', kind: 'count' }, { label: 'Income', kind: 'money' }, { label: 'Expenses', kind: 'money' }, { label: 'Net', kind: 'money' }], rows, total: ['Church total', sumCol(rows, 1), null, sumCol(rows, 3), money ? sumCol(rows, 4) : null, money ? sumCol(rows, 5) : null, money ? sumCol(rows, 6) : null], note: 'The church average Sunday attendance is a key figure above; averages are not added up.' },
      scorecard(AREAS.map(([a, k]) => [a, m(k)])),
    ],
    findings: findingsFrom(ctx, b.insights, ['summary', 'attendance', 'visitors', 'finance', 'branches', 'quality']),
    notes: [...definitionNotes(figures), 'Branch totals plus HQ Central equal the church total. Transfers and remittances between branches and HQ Central are moves of money, not income or expenses, so nothing is counted twice.', money ? '' : 'Finance is not open to your role, so money columns are empty.'].filter(Boolean),
  };
}

function serviceTime(b: Base): Built {
  const { ctx, period, branches, m } = b;
  const figures = ['services.onTime', 'attendance.servicesRecorded', 'services.rosterFilled', 'services.schedulesOnTime'].map(m);
  const ts = E8.timingsIn(ctx, period, branches);
  const segs = E8.segmentRows(ts);
  const byBranch: Cell[][] = branches.map((br) => {
    const xs = ts.filter((t) => t.branchId === br);
    return [scopeName(br), xs.length, xs.filter(E8.startedOnTime).length, xs.length ? xs.reduce((n, t) => n + t.startDelay, 0) / xs.length : null, xs.filter(E8.endedOnTime).length, xs.length ? xs.reduce((n, t) => n + (t.actualMinutes - t.plannedMinutes), 0) / xs.length : null];
  });
  const late = [...ts].sort((a, c) => c.endDelay - a.endDelay).slice(0, 10);
  return {
    figures,
    charts: segs.length ? [{ id: 'segments', kind: 'bar', title: 'Average minutes over or under plan, by part of the service', unit: 'Minutes', summary: segs.map((x) => `${x.name}: planned ${Math.round(x.planned)}, actual ${Math.round(x.actual)}`).join('; '), items: segs.map((x) => ({ key: x.name, label: x.name, value: Math.round((x.actual - x.planned) * 10) / 10, display: `${x.actual - x.planned >= 0 ? '+' : '−'}${Math.abs(Math.round((x.actual - x.planned) * 10) / 10)} min` })) }] : [],
    tables: [
      { id: 'branches', title: 'Start and finish by branch', cols: [{ label: 'Branch', kind: 'text' }, { label: 'Services logged', kind: 'count' }, { label: 'Started on time', kind: 'count' }, { label: 'Average start against plan', kind: 'minutes' }, { label: 'Ended on time', kind: 'count' }, { label: 'Average length against plan', kind: 'minutes' }], rows: byBranch, total: ['Total', sumCol(byBranch, 1), sumCol(byBranch, 2), null, sumCol(byBranch, 4), null] },
      { id: 'segments', title: 'Planned against actual, by part of the service', cols: [{ label: 'Part', kind: 'text' }, { label: 'Services', kind: 'count' }, { label: 'Planned (average)', kind: 'minutes' }, { label: 'Actual (average)', kind: 'minutes' }, { label: 'Ran over', kind: 'count' }], rows: segs.map((x) => [x.name, x.services, x.planned, x.actual, x.over]) },
      { id: 'latest', title: 'Services that finished latest', cols: [{ label: 'Date', kind: 'date' }, { label: 'Branch', kind: 'text' }, { label: 'Planned start', kind: 'text' }, { label: 'Started', kind: 'text' }, { label: 'Planned end', kind: 'text' }, { label: 'Ended', kind: 'text' }, { label: 'Special day', kind: 'text' }], rows: late.map((t) => [t.date, scopeName(t.branchId), t.plannedStart, clock(t.plannedStart, t.startDelay), clock(t.plannedStart, t.plannedMinutes), clock(t.plannedStart, t.startDelay + t.actualMinutes), t.special ? 'Yes' : '']) },
    ],
    findings: findingsFrom(ctx, b.insights, ['services'], ['late-schedules', 'overload']),
    notes: [...definitionNotes(figures), 'A service starts on time within 5 minutes of the plan and ends on time within 10 minutes. Special services have their own longer plan.', 'Sample data: the service log is kept from July 2026 for Sunday services whose attendance was recorded; a service with no log entry is left out, never counted as on time.'],
  };
}

function reconciliationReport(b: Base): Built {
  const { ctx, period, branches, m } = b;
  const figures = ['finance.reconciliation', 'finance.remittance', 'finance.reportsOnTime', 'finance.controls'].map(m);
  if (figures[0].state === 'no-access') return { figures, charts: [], tables: [], findings: [], notes: ['Finance is not open to your role.'] };
  const recs = Z.reconciliationRows(ctx, period, branches);
  const rems = Z.remittanceRows(ctx, period, branches);
  const name = (l: string) => (l === 'hq' ? 'HQ Central' : scopeName(l as BranchId));
  return {
    figures,
    charts: [],
    tables: [
      { id: 'reconciliation', title: 'Accounts reconciled for each month that ended', cols: [{ label: 'Month', kind: 'text' }, { label: 'Accounts', kind: 'count' }, { label: 'Reconciled', kind: 'count' }, { label: 'Still open', kind: 'text' }], rows: recs.map((r) => [fmtMonth(r.month), r.accounts, r.reconciled, r.open.join(', ') || 'None']), total: ['Total', sumCol(recs.map((r) => [null, r.accounts]), 1), sumCol(recs.map((r) => [null, r.reconciled]), 1), null], note: recs.length ? undefined : 'No month in this period has ended since reconciliations began in October 2026.' },
      { id: 'remittances', title: 'Remittances due in the period', cols: [{ label: 'Branch', kind: 'text' }, { label: 'Month', kind: 'text' }, { label: 'Due', kind: 'date' }, { label: 'Expected', kind: 'money' }, { label: 'Sent', kind: 'money' }, { label: 'Confirmed', kind: 'money' }, { label: 'Status', kind: 'text' }], rows: rems.map((r) => [name(r.ledgerId), fmtMonth(r.month), r.due, r.expected, r.sent, r.confirmed, r.status]), total: ['Total', null, null, rems.reduce((n, r) => n + r.expected, 0), rems.reduce((n, r) => n + r.sent, 0), rems.reduce((n, r) => n + r.confirmed, 0), null] },
    ],
    findings: findingsFrom(ctx, b.insights, ['finance'], ['finance-reports', 'remittance']),
    notes: [...definitionNotes(figures), 'Bank and mobile money accounts are reconciled each month. Cash is counted at each service, not reconciled.', 'Totals only: no giver is named in this report.'],
  };
}

function eventPerformance(b: Base): Built {
  const { ctx, period, branches, m } = b;
  const figures = ['events.registration', 'events.fees', 'events.toPathway', 'services.rosterFilled'].map(m);
  const fees = figures[1].state !== 'no-access';
  const rows: Cell[][] = Y.eventsIn(ctx, branches, period).sort((a, c) => a.start.localeCompare(c.start)).map((e) => {
    const x = Y.eventSummary(ctx, e, branches);
    const last = Y.lastEdition(ctx, e);
    const lastAttended = last ? Y.eventSummary(ctx, last, branches).attended : null;
    return [e.name, e.start, x.registered, x.attended, x.registered ? x.attended / x.registered : null, lastAttended, x.firstVisits.length, x.pathwayReady ? x.joinedPathway.length : null, x.feedback ? Math.round(x.feedback.average * 10) / 10 : null, fees ? x.collected : null, fees ? x.outstanding : null, fees ? x.costPerAttendee : null];
  });
  return {
    figures,
    charts: rows.length ? [{ id: 'attended', kind: 'bar', title: 'Attended at each event', unit: 'People', summary: rows.map((r) => `${r[0]}: ${r[3]} attended of ${r[2]} registered`).join('; '), items: rows.map((r) => ({ key: String(r[0]), label: String(r[0]), value: r[3] as number, display: `${fmtCount(r[3] as number)} of ${fmtCount(r[2] as number)}` })) }] : [],
    tables: [
      { id: 'events', title: 'Each programme and event', cols: [{ label: 'Event', kind: 'text' }, { label: 'Start', kind: 'date' }, { label: 'Registered', kind: 'count' }, { label: 'Attended', kind: 'count' }, { label: 'Turn up', kind: 'pct' }, { label: 'Attended last edition', kind: 'count' }, { label: 'First time visitors', kind: 'count' }, { label: 'Joined the pathway', kind: 'count' }, { label: 'Feedback (1 to 5)', kind: 'text' }, { label: 'Fees collected', kind: 'money' }, { label: 'Fees outstanding', kind: 'money' }, { label: 'Cost per attendee', kind: 'money' }], rows, total: ['Total', null, sumCol(rows, 2), sumCol(rows, 3), null, null, sumCol(rows, 6), null, null, fees ? sumCol(rows, 9) : null, fees ? sumCol(rows, 10) : null, null], note: rows.length ? undefined : 'No event started in this period.' },
    ],
    findings: findingsFrom(ctx, b.insights, ['services', 'visitors'], ['change', 'unusual']),
    notes: [...definitionNotes(figures), '"Joined the pathway" is shown 6 weeks after an event ends, when it can be judged; earlier it is blank. Feedback needs 5 answers.', fees ? 'Cost per attendee shares an event’s cost by the registrations from the branches in view.' : 'Fees and costs are not open to your role.'],
  };
}

function careSummaryReport(b: Base): Built {
  const { ctx, period, branches, m } = b;
  const figures = ['care.open', 'care.response', 'care.load', 'care.reengaged'].map(m);
  const s = Z.careSummary(ctx, period, branches);
  const c = Z.careCounts(ctx, period, branches);
  const types = Z.careTypesGuarded(ctx, period, branches, 'opened');
  const byBranch = suppressParts(branches.map((br) => ({ key: br, value: s.opened.filter((c) => c.branchId === br).length, people: s.opened.filter((c) => c.branchId === br).length })));
  const hide = (x: { value: number; hidden: boolean }): Cell => (x.hidden ? 'Fewer than 5' : x.value);
  const sorted = [...s.responseDays].sort((a, c) => a - c);
  return {
    figures,
    charts: [],
    tables: [
      { id: 'flow', title: 'Care asked for and given', cols: [{ label: 'Measure', kind: 'text' }, { label: 'Count', kind: 'count' }], rows: [['Came in during the period', c.opened ?? FEWER_THAN_5], ['Closed during the period', c.closed ?? FEWER_THAN_5], ['Open at the end of the period', c.open ?? FEWER_THAN_5], ['Waiting more than 7 days for a first response', c.waiting ?? FEWER_THAN_5], ['Asked for anonymously', c.anonymous ?? FEWER_THAN_5]] },
      { id: 'types', title: 'What care was asked for', cols: [{ label: 'Type', kind: 'text' }, { label: 'Came in', kind: 'count' }], rows: types.map((x) => [x.key, hide(x)]), total: ['Total', c.opened ?? FEWER_THAN_5] },
      { id: 'branches', title: 'Came in, by branch', cols: [{ label: 'Branch', kind: 'text' }, { label: 'Came in', kind: 'count' }], rows: byBranch.map((x) => [scopeName(x.key as BranchId), hide(x)]), total: ['Total', c.opened ?? FEWER_THAN_5] },
      { id: 'response', title: 'Days to a first response', cols: [{ label: 'Measure', kind: 'text' }, { label: 'Days', kind: 'days' }], rows: sorted.length >= 5 ? [['Half answered within', sorted[Math.floor(sorted.length / 2)]], ['Nine in ten answered within', sorted[Math.floor(sorted.length * 0.9)]]] : [], note: sorted.length >= 5 ? undefined : 'Fewer than 5 first responses in the period.' },
    ],
    findings: findingsFrom(ctx, b.insights, ['care'], ['care-waiting']),
    notes: [...definitionNotes(figures), 'Counts only. No person, request or carer is named, and any count under 5 is hidden so it cannot point to someone; when one is hidden, the next smallest is hidden too.'],
  };
}

const BUILDERS: Record<string, (b: Base) => Built> = {
  'membership-register': membershipRegister,
  'membership-growth': membershipGrowth,
  'worship-attendance': worshipAttendance,
  'group-attendance': groupAttendance,
  absentees: absenteesReport,
  visitors: visitorsReport,
  'follow-up': followUpReport,
  assimilation: assimilationReport,
  'branch-finance': branchFinance,
  'monday-summary': mondaySummary,
  'monthly-branch': monthlyBranch,
  'monthly-church': monthlyChurch,
  'quarterly-review': (b) => review(b, 'quarter'),
  'annual-report': (b) => review(b, 'year'),
  'sunday-review': sundayReview,
  'church-performance': churchPerformance,
  'service-time': serviceTime,
  reconciliation: reconciliationReport,
  'event-performance': eventPerformance,
  'care-summary': careSummaryReport,
};

export const isBuilt = (id: string) => !!BUILDERS[id];

/**
 * Builds a report for this viewer. Returns null when the report does not exist, is not built,
 * or is outside the viewer's access.
 * SERVER: build reports on the server so access and small number rules hold in every export.
 */
export function buildReport(id: string, ctx: Ctx, opts: { periodChosen?: boolean } = {}): ReportDoc | null {
  const def = REPORT_MAP[id];
  if (!def || !BUILDERS[id] || !ctx.viewer.tabs[def.tab]) return null;
  const filters = opts.periodChosen ? ctx.filters : { ...ctx.filters, period: def.period, from: undefined, to: undefined };
  const rctx: Ctx = { ...ctx, filters };
  const period = resolvePeriod(filters);
  const prev = ctx.filters.compare === 'none' || ctx.filters.compare === 'target' ? null : comparePeriod(period, ctx.filters.compare === 'last-year' ? 'last-year' : 'previous');
  const branches = branchesFor(ctx.viewer, ctx.filters.branch);
  const base: Base = {
    ctx: rctx,
    period,
    prev,
    branches,
    m: (key) => computeMetric(key, rctx, { period }),
    insights: analyse(rctx),
    named: new Set(ctx.viewer.names.people),
    visitorsNamed: new Set(ctx.viewer.names.visitors),
  };
  const built = BUILDERS[id](base);
  return {
    def,
    period,
    prev,
    branches,
    branchLabel: ctx.viewer.churchWide && ctx.filters.branch === 'all' ? (def.tab === 'finance' ? 'All branches and HQ Central' : 'All branches') : branches.length === 1 ? scopeName(branches[0]) : `${branches.length} branches`,
    filtersUsed: filtersUsed(ctx, period),
    status: 'Draft',
    version: 1,
    summary: summaryOf(built.figures, built.findings, built.extra),
    figures: built.figures,
    charts: built.charts,
    tables: built.tables,
    findings: built.findings,
    notes: built.notes,
    preparedBy: ctx.viewer.name,
    preparedAt: NOW,
  };
}

/* ---------------- formatting shared by screen, PDF and Excel ---------------- */

export function fmtCell(c: Cell, kind: ColKind): string {
  if (c === null || c === undefined || c === '') return kind === 'text' ? '' : '·';
  if (typeof c === 'string') return kind === 'date' ? fmtDay(c) : c;
  if (kind === 'money') return fmtGhs(c);
  if (kind === 'pct') return fmtPct(c);
  if (kind === 'days') return `${fmtCount(c)} ${c === 1 ? 'day' : 'days'}`;
  if (kind === 'minutes') return `${(Math.round(c * 10) / 10).toLocaleString('en-GB')} min`;
  return fmtCount(c);
}

export const preparedLine = (doc: ReportDoc) => `Prepared by ${doc.preparedBy} on ${fmtStamp(doc.preparedAt)}. Version ${doc.version}, ${doc.status}. ${doc.def.confidentiality}.`;
