export type DateRangeId = 'week' | '30d' | '12w' | 'quarter' | 'ytd';

export interface DateRangeOption {
  id: DateRangeId;
  label: string;
  multiplier: number;
  weeksShown: number;
}

export const DATE_RANGE_OPTIONS: DateRangeOption[] = [
  { id: 'week', label: 'This week', multiplier: 0.24, weeksShown: 7 },
  { id: '30d', label: '30 days', multiplier: 1, weeksShown: 4 },
  { id: '12w', label: '12 weeks', multiplier: 1, weeksShown: 12 },
  { id: 'quarter', label: 'Quarter', multiplier: 1.08, weeksShown: 12 },
  { id: 'ytd', label: 'Year', multiplier: 3.8, weeksShown: 12 },
];

export interface BranchPerformanceRow {
  id: string;
  code: string;
  name: string;
  location: string;
  residentPastor: string;
  members: number;
  activeRate: number;
  avgSunday: number;
  firstTimeVisitors: number;
  newMembers: number;
  overdueFollowUps: number;
  followUpCompletion: number;
  monthlyIncomeGhs: number;
  monthlyExpensesGhs: number;
  reportStatus: 'Submitted' | 'Pending' | 'Overdue';
  reportUpdated: string;
}

export const BRANCH_PERFORMANCE: BranchPerformanceRow[] = [
  {
    id: 'ahodwo',
    code: 'AH',
    name: 'Ahodwo (Main)',
    location: 'Nhyiaeso, Kumasi',
    residentPastor: 'Rev. Daniel Mensah',
    members: 920,
    activeRate: 79,
    avgSunday: 678,
    firstTimeVisitors: 64,
    newMembers: 22,
    overdueFollowUps: 5,
    followUpCompletion: 92,
    monthlyIncomeGhs: 68400,
    monthlyExpensesGhs: 44100,
    reportStatus: 'Submitted',
    reportUpdated: 'Mon, 21 Dec',
  },
  {
    id: 'branch-1',
    code: 'B1',
    name: 'Branch 1',
    location: 'Santasi',
    residentPastor: 'Rev. Samuel Ofori',
    members: 310,
    activeRate: 76,
    avgSunday: 224,
    firstTimeVisitors: 26,
    newMembers: 9,
    overdueFollowUps: 2,
    followUpCompletion: 88,
    monthlyIncomeGhs: 21500,
    monthlyExpensesGhs: 14200,
    reportStatus: 'Submitted',
    reportUpdated: 'Mon, 21 Dec',
  },
  {
    id: 'branch-2',
    code: 'B2',
    name: 'Branch 2',
    location: 'Ayeduase',
    residentPastor: 'Rev. Isaac Boateng',
    members: 295,
    activeRate: 72,
    avgSunday: 205,
    firstTimeVisitors: 31,
    newMembers: 7,
    overdueFollowUps: 6,
    followUpCompletion: 74,
    monthlyIncomeGhs: 18950,
    monthlyExpensesGhs: 13600,
    reportStatus: 'Pending',
    reportUpdated: 'Due Tue 22 Dec',
  },
  {
    id: 'branch-3',
    code: 'B3',
    name: 'Branch 3',
    location: 'Asokwa',
    residentPastor: 'Rev. Eunice Darko',
    members: 268,
    activeRate: 70,
    avgSunday: 184,
    firstTimeVisitors: 19,
    newMembers: 6,
    overdueFollowUps: 3,
    followUpCompletion: 83,
    monthlyIncomeGhs: 16800,
    monthlyExpensesGhs: 12100,
    reportStatus: 'Submitted',
    reportUpdated: 'Mon, 21 Dec',
  },
  {
    id: 'branch-4',
    code: 'B4',
    name: 'Branch 4',
    location: 'Daban',
    residentPastor: 'Rev. Joseph Appiah',
    members: 234,
    activeRate: 68,
    avgSunday: 152,
    firstTimeVisitors: 16,
    newMembers: 5,
    overdueFollowUps: 7,
    followUpCompletion: 67,
    monthlyIncomeGhs: 13400,
    monthlyExpensesGhs: 10900,
    reportStatus: 'Overdue',
    reportUpdated: 'Last wk missing',
  },
  {
    id: 'branch-5',
    code: 'B5',
    name: 'Branch 5',
    location: 'Suame',
    residentPastor: 'Rev. Grace Twumasi',
    members: 220,
    activeRate: 71,
    avgSunday: 149,
    firstTimeVisitors: 15,
    newMembers: 4,
    overdueFollowUps: 2,
    followUpCompletion: 85,
    monthlyIncomeGhs: 12650,
    monthlyExpensesGhs: 9800,
    reportStatus: 'Submitted',
    reportUpdated: 'Tue, 22 Dec',
  },
  {
    id: 'branch-6',
    code: 'B6',
    name: 'Branch 6',
    location: 'Tafo',
    residentPastor: 'Rev. Ebenezer Frimpong',
    members: 215,
    activeRate: 66,
    avgSunday: 136,
    firstTimeVisitors: 14,
    newMembers: 3,
    overdueFollowUps: 4,
    followUpCompletion: 71,
    monthlyIncomeGhs: 11200,
    monthlyExpensesGhs: 8950,
    reportStatus: 'Pending',
    reportUpdated: 'Due Tue 22 Dec',
  },
  {
    id: 'branch-7',
    code: 'B7',
    name: 'Branch 7',
    location: 'Ejisu',
    residentPastor: 'Rev. Emmanuel Sarpong',
    members: 198,
    activeRate: 75,
    avgSunday: 129,
    firstTimeVisitors: 18,
    newMembers: 6,
    overdueFollowUps: 1,
    followUpCompletion: 91,
    monthlyIncomeGhs: 11950,
    monthlyExpensesGhs: 8400,
    reportStatus: 'Submitted',
    reportUpdated: 'Mon, 21 Dec',
  },
  {
    id: 'branch-8',
    code: 'B8',
    name: 'Branch 8',
    location: 'Obuasi Road',
    residentPastor: 'Rev. Priscilla Amoah',
    members: 180,
    activeRate: 69,
    avgSunday: 108,
    firstTimeVisitors: 12,
    newMembers: 3,
    overdueFollowUps: 3,
    followUpCompletion: 79,
    monthlyIncomeGhs: 9800,
    monthlyExpensesGhs: 7650,
    reportStatus: 'Submitted',
    reportUpdated: 'Mon, 21 Dec',
  },
];

export type AttendanceSegment = 'all' | 'men' | 'women' | 'youth' | 'children';

export const ATTENDANCE_SEGMENTS: {
  id: AttendanceSegment;
  label: string;
  worshipShare: number;
  groupsShare: number;
}[] = [
  { id: 'all', label: 'All', worshipShare: 1, groupsShare: 1 },
  { id: 'men', label: 'Men', worshipShare: 0.29, groupsShare: 0.31 },
  { id: 'women', label: 'Women', worshipShare: 0.42, groupsShare: 0.44 },
  { id: 'youth', label: 'Youth', worshipShare: 0.16, groupsShare: 0.17 },
  { id: 'children', label: 'Children', worshipShare: 0.13, groupsShare: 0.08 },
];

export interface AttendanceTrendPoint {
  week: string;
  worship: number;
  smallGroups: number;
}

const BASE_WEEK_DAILY_TREND: AttendanceTrendPoint[] = [
  { week: 'Mon', worship: 0, smallGroups: 245 },
  { week: 'Tue', worship: 0, smallGroups: 190 },
  { week: 'Wed', worship: 640, smallGroups: 315 },
  { week: 'Thu', worship: 0, smallGroups: 278 },
  { week: 'Fri', worship: 495, smallGroups: 360 },
  { week: 'Sat', worship: 210, smallGroups: 145 },
  { week: 'Sun', worship: 2065, smallGroups: 1028 },
];

const BASE_ATTENDANCE_TREND: AttendanceTrendPoint[] = [
  { week: 'Oct 4', worship: 1790, smallGroups: 840 },
  { week: 'Oct 11', worship: 1835, smallGroups: 875 },
  { week: 'Oct 18', worship: 1810, smallGroups: 860 },
  { week: 'Oct 25', worship: 1890, smallGroups: 910 },
  { week: 'Nov 1', worship: 2045, smallGroups: 940 }, // Koinonia Sunday boost
  { week: 'Nov 8', worship: 1915, smallGroups: 925 },
  { week: 'Nov 15', worship: 1930, smallGroups: 950 },
  { week: 'Nov 22', worship: 1968, smallGroups: 965 },
  { week: 'Nov 29', worship: 1985, smallGroups: 945 },
  { week: 'Dec 6', worship: 2130, smallGroups: 1010 }, // Koinonia Sunday boost
  { week: 'Dec 13', worship: 2010, smallGroups: 990 },
  { week: 'Dec 20', worship: 2065, smallGroups: 1028 },
];

export function getAttendanceTrend(
  branchId: string,
  range: DateRangeOption,
  segment: AttendanceSegment = 'all',
): AttendanceTrendPoint[] {
  const totalSunday = BRANCH_PERFORMANCE.reduce((s, b) => s + b.avgSunday, 0);
  const ratio =
    branchId === 'all'
      ? 1
      : (BRANCH_PERFORMANCE.find((b) => b.id === branchId)?.avgSunday ?? totalSunday) /
        totalSunday;

  const segMeta =
    ATTENDANCE_SEGMENTS.find((s) => s.id === segment) ?? ATTENDANCE_SEGMENTS[0];
  const source =
    range.id === 'week'
      ? BASE_WEEK_DAILY_TREND
      : BASE_ATTENDANCE_TREND.slice(-range.weeksShown);

  return source.map((point) => ({
    week: point.week,
    worship: Math.round(point.worship * ratio * segMeta.worshipShare),
    smallGroups: Math.round(point.smallGroups * ratio * segMeta.groupsShare),
  }));
}

export interface FunnelStage {
  stage: string;
  count: number;
  stalled: number;
  rate: number;
}

const BASE_FUNNEL: Omit<FunnelStage, 'rate'>[] = [
  { stage: 'First-time visitor', count: 215, stalled: 18 },
  { stage: 'Regular visitor', count: 148, stalled: 11 },
  { stage: 'New Members Class (7 wks)', count: 102, stalled: 8 },
  { stage: 'Encounter session', count: 79, stalled: 4 },
  { stage: 'Passed out (Member)', count: 65, stalled: 0 },
  { stage: 'Placed in department', count: 52, stalled: 6 },
  { stage: 'Threshingfield (6 wks)', count: 38, stalled: 3 },
];

export function getAssimilationFunnel(
  branchId: string,
  range: DateRangeOption,
): FunnelStage[] {
  const totalVisitors = BRANCH_PERFORMANCE.reduce(
    (s, b) => s + b.firstTimeVisitors,
    0,
  );
  const ratio =
    branchId === 'all'
      ? 1
      : (BRANCH_PERFORMANCE.find((b) => b.id === branchId)?.firstTimeVisitors ??
          totalVisitors) / totalVisitors;
  const scale = ratio * (range.id === 'ytd' ? 3.2 : range.id === '30d' ? 0.55 : range.id === 'quarter' ? 1.1 : 1);

  const scaled = BASE_FUNNEL.map((item) => ({
    stage: item.stage,
    count: Math.max(1, Math.round(item.count * scale)),
    stalled: Math.round(item.stalled * scale),
  }));

  const topCount = scaled[0]?.count || 1;
  return scaled.map((item) => ({
    ...item,
    rate: Math.round((item.count / topCount) * 100),
  }));
}

export interface FinanceTrendPoint {
  period: string;
  income: number;
  expenses: number;
}

const BASE_FINANCE_SERIES: FinanceTrendPoint[] = [
  { period: 'Jul', income: 162400, expenses: 118500 },
  { period: 'Aug', income: 171200, expenses: 121900 },
  { period: 'Sep', income: 168900, expenses: 125400 },
  { period: 'Oct', income: 175600, expenses: 122800 },
  { period: 'Nov', income: 181300, expenses: 126300 },
  { period: 'Dec', income: 184650, expenses: 129700 },
];

export function getFinanceSeries(
  branchId: string,
  range: DateRangeOption,
): FinanceTrendPoint[] {
  const totalIncome = BRANCH_PERFORMANCE.reduce(
    (s, b) => s + b.monthlyIncomeGhs,
    0,
  );
  const ratio =
    branchId === 'all'
      ? 1
      : (BRANCH_PERFORMANCE.find((b) => b.id === branchId)?.monthlyIncomeGhs ??
          totalIncome) / totalIncome;

  const sliced =
    range.id === '30d'
      ? [
          { period: 'Wk 1', income: 42800, expenses: 29400 },
          { period: 'Wk 2', income: 46150, expenses: 31800 },
          { period: 'Wk 3', income: 45200, expenses: 33200 },
          { period: 'Wk 4', income: 50500, expenses: 35300 },
        ]
      : range.id === 'quarter'
        ? BASE_FINANCE_SERIES.slice(-3)
        : BASE_FINANCE_SERIES;

  return sliced.map((item) => ({
    period: item.period,
    income: Math.round(item.income * ratio),
    expenses: Math.round(item.expenses * ratio),
  }));
}

export interface ApprovalItem {
  id: string;
  title: string;
  meta: string;
  branchId: string;
  category: 'Schedule' | 'Finance' | 'Membership' | 'Follow up' | 'SMS';
  urgency: 'High' | 'Normal';
  submittedBy: string;
  details: string;
  status: 'pending' | 'approved' | 'returned';
  targetPath: string;
}

export const INITIAL_APPROVALS: ApprovalItem[] = [
  {
    id: 'ap-1',
    title: 'Weekly order of service — Sun 27 Dec',
    meta: 'Ahodwo (Main) · Multiplied Grace Service',
    branchId: 'ahodwo',
    category: 'Schedule',
    urgency: 'High',
    submittedBy: 'Abena Osei (Secretary)',
    details: '8:30–11:30 AM slot allocations reviewed by Resident Pastor. Final GO approval needed before duty SMS alerts are sent.',
    status: 'pending',
    targetPath: '/services',
  },
  {
    id: 'ap-2',
    title: 'Weekly branch finance report overdue',
    meta: 'Branch 4 (Daban) · Week ending 20 Dec',
    branchId: 'branch-4',
    category: 'Finance',
    urgency: 'High',
    submittedBy: 'Rev. Joseph Appiah',
    details: 'Cash count sheet signed by two counters awaiting Treasurer upload. Follow up reminder queued for 4:00 PM.',
    status: 'pending',
    targetPath: '/finance',
  },
  {
    id: 'ap-3',
    title: 'Membership exception request',
    meta: 'Branch 1 (Santasi) · Kojo Boateng',
    branchId: 'branch-1',
    category: 'Membership',
    urgency: 'Normal',
    submittedBy: 'Rev. Samuel Ofori',
    details: 'Transferred member returning after 14 months; completed 4 of 7 New Members lessons. GO discretion required.',
    status: 'pending',
    targetPath: '/assimilation',
  },
  {
    id: 'ap-4',
    title: 'Bulk SMS campaign (620 recipients)',
    meta: 'All branches · Watch Night reminder',
    branchId: 'all',
    category: 'SMS',
    urgency: 'Normal',
    submittedBy: 'Abena Osei (Head of Admin)',
    details: 'Above 500-recipient approval threshold. Estimated Mnotify cost: GHS 248.00.',
    status: 'pending',
    targetPath: '/communication',
  },
  {
    id: 'ap-5',
    title: 'Passing out cohort list (14 candidates)',
    meta: 'Ahodwo (Main) · Sherfields batch 2026-Q4',
    branchId: 'ahodwo',
    category: 'Membership',
    urgency: 'Normal',
    submittedBy: 'Efua Mensah (Sherfields)',
    details: 'All 14 candidates completed New Members Class and Encounter session; ready for membership numbers.',
    status: 'pending',
    targetPath: '/assimilation',
  },
];

export interface GivingBreakdownSlice {
  name: string;
  value: number;
  color: string;
}

const BASE_GIVING_BREAKDOWN: GivingBreakdownSlice[] = [
  { name: 'Tithes', value: 78500, color: '#A6CE39' },
  { name: 'General offerings', value: 52400, color: '#FFFFFF' },
  { name: 'Thanksgiving', value: 21300, color: '#6E8DC4' },
  { name: 'Missions & outreach', value: 14850, color: '#C6E07B' },
  { name: 'Pledges & welfare', value: 17600, color: '#94A9CE' },
];

export function getGivingBreakdown(branchId: string): GivingBreakdownSlice[] {
  const totalIncome = BRANCH_PERFORMANCE.reduce(
    (s, b) => s + b.monthlyIncomeGhs,
    0,
  );
  const ratio =
    branchId === 'all'
      ? 1
      : (BRANCH_PERFORMANCE.find((b) => b.id === branchId)?.monthlyIncomeGhs ??
          totalIncome) / totalIncome;

  return BASE_GIVING_BREAKDOWN.map((slice) => ({
    ...slice,
    value: Math.round(slice.value * ratio),
  }));
}

export interface SparkPoint {
  i: number;
  v: number;
}

export const MEMBER_SPARKLINE: SparkPoint[] = [
  { i: 1, v: 2620 },
  { i: 2, v: 2655 },
  { i: 3, v: 2648 },
  { i: 4, v: 2690 },
  { i: 5, v: 2725 },
  { i: 6, v: 2740 },
  { i: 7, v: 2788 },
  { i: 8, v: 2812 },
  { i: 9, v: 2840 },
];

export const ATTENDANCE_SPARKLINE: SparkPoint[] = [
  { i: 1, v: 1790 },
  { i: 2, v: 1835 },
  { i: 3, v: 1810 },
  { i: 4, v: 1890 },
  { i: 5, v: 2045 },
  { i: 6, v: 1930 },
  { i: 7, v: 1968 },
  { i: 8, v: 2130 },
  { i: 9, v: 2065 },
];

export const VISITORS_SPARKLINE: SparkPoint[] = [
  { i: 1, v: 18 },
  { i: 2, v: 22 },
  { i: 3, v: 19 },
  { i: 4, v: 25 },
  { i: 5, v: 27 },
  { i: 6, v: 23 },
  { i: 7, v: 26 },
  { i: 8, v: 29 },
  { i: 9, v: 26 },
];

export const INCOME_SPARKLINE: SparkPoint[] = [
  { i: 1, v: 158000 },
  { i: 2, v: 162400 },
  { i: 3, v: 171200 },
  { i: 4, v: 168900 },
  { i: 5, v: 175600 },
  { i: 6, v: 174100 },
  { i: 7, v: 181300 },
  { i: 8, v: 179400 },
  { i: 9, v: 184650 },
];

export interface NeedsAttentionEntry {
  id: string;
  title: string;
  meta: string;
  actionLabel: string;
  kind: 'schedule' | 'finance' | 'followup' | 'membership' | 'pastoral';
  tone: 'navy' | 'warning' | 'danger' | 'accent';
  approvalId?: string;
  targetPath: string;
}

export const NEEDS_ATTENTION_ITEMS: NeedsAttentionEntry[] = [
  {
    id: 'na-1',
    title: 'Order of service',
    meta: 'To approve',
    actionLabel: 'Approve',
    kind: 'schedule',
    tone: 'navy',
    approvalId: 'ap-1',
    targetPath: '/services',
  },
  {
    id: 'na-2',
    title: '3 finance reports',
    meta: 'Late',
    actionLabel: 'Remind',
    kind: 'finance',
    tone: 'warning',
    approvalId: 'ap-2',
    targetPath: '/finance',
  },
  {
    id: 'na-3',
    title: '33 overdue follow ups',
    meta: 'Past 72h SLA',
    actionLabel: 'Open',
    kind: 'followup',
    tone: 'danger',
    targetPath: '/visitors',
  },
  {
    id: 'na-4',
    title: '2 membership approvals',
    meta: 'GO review',
    actionLabel: 'Review',
    kind: 'membership',
    tone: 'accent',
    approvalId: 'ap-3',
    targetPath: '/assimilation',
  },
  {
    id: 'na-5',
    title: '1 pastoral escalated',
    meta: 'Confidential',
    actionLabel: 'Open',
    kind: 'pastoral',
    tone: 'danger',
    targetPath: '/prayer',
  },
];

export interface CalendarScheduleItem {
  id: string;
  day: number;
  timeRange: string;
  title: string;
  subtitle: string;
  tone: 'navy' | 'blue' | 'accent';
}

export const DECEMBER_CALENDAR_EVENTS: CalendarScheduleItem[] = [
  {
    id: 'ev-6',
    day: 6,
    timeRange: '08:30 AM – 11:30 AM',
    title: 'Koinonia Service',
    subtitle: 'First Sunday · All 9 locations',
    tone: 'navy',
  },
  {
    id: 'ev-20a',
    day: 20,
    timeRange: '08:30 AM – 11:30 AM',
    title: 'Multiplied Grace Service',
    subtitle: 'Ahodwo (Main) · 678 checked in',
    tone: 'navy',
  },
  {
    id: 'ev-22a',
    day: 22,
    timeRange: '09:00 AM – 10:00 AM',
    title: 'Pastors Review Meeting',
    subtitle: 'Weekly absentee & follow up check',
    tone: 'blue',
  },
  {
    id: 'ev-22b',
    day: 22,
    timeRange: '11:30 AM – 12:30 PM',
    title: 'Branch Finance Submission',
    subtitle: 'Branches 2, 4 & 6 due today',
    tone: 'accent',
  },
  {
    id: 'ev-22c',
    day: 22,
    timeRange: '04:00 PM – 05:00 PM',
    title: 'Service Schedule Sign-Off',
    subtitle: 'Sun 27 Dec order of service',
    tone: 'navy',
  },
  {
    id: 'ev-27a',
    day: 27,
    timeRange: '08:30 AM – 11:30 AM',
    title: 'Multiplied Grace Service',
    subtitle: 'Ahodwo (Main) · Pending GO approval',
    tone: 'accent',
  },
  {
    id: 'ev-27b',
    day: 27,
    timeRange: '01:00 PM – 02:30 PM',
    title: 'Sherfields New Members',
    subtitle: 'Cohort 2026-Q4 · Passing out prep',
    tone: 'blue',
  },
  {
    id: 'ev-29a',
    day: 29,
    timeRange: '06:00 PM – 08:00 PM',
    title: 'Special Prayer Requests',
    subtitle: 'Last Tuesday · Pastors batch',
    tone: 'navy',
  },
  {
    id: 'ev-31a',
    day: 31,
    timeRange: '08:00 PM – 12:30 AM',
    title: 'Charis Watch Night',
    subtitle: 'Cross-over service · All branches',
    tone: 'accent',
  },
];

