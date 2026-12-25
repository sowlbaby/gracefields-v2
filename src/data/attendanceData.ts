// Attendance module sample data. "Today" is Wed 23 Dec 2026.

export type CheckInMethod = 'Self check in' | 'Usher desk' | 'Roll call' | 'Headcount' | 'Import';
export type ServiceStatus = 'Upcoming' | 'Open' | 'Closed';
export type AttendanceStatus = 'Present' | 'Absent' | 'Excused' | 'Late';
/** Names come from Settings > Attendance > Excuse reasons; past records keep the name they were given. */
export type ExcuseReason = string;

export const EXCUSE_REASONS: ExcuseReason[] = ['Travel', 'Illness', 'Duty at another service', 'Other'];

/** Days a closed record can still be edited directly (configurable in Settings). */
export const CORRECTION_WINDOW_DAYS = 7;

export interface ServiceInstance {
  id: string;
  name: string;
  date: string;
  dayLabel: string;
  startTime: string;
  windowOpens: string;
  windowCloses: string;
  branch: string;
  status: ServiceStatus;
  methods: CheckInMethod[];
  expected: number;
  /** Optional anti abuse: the projected QR changes every QR_ROTATE_SECONDS. */
  rotatingQr?: boolean;
  /** Optional anti abuse: self check in must be near the venue. */
  locationCheck?: boolean;
}

export const SERVICE_INSTANCES: ServiceInstance[] = [
  {
    id: 'svc-mid-2312',
    name: 'Midweek Service',
    date: '23 Dec 2026',
    dayLabel: 'Today',
    startTime: '16:00',
    windowOpens: '15:30',
    windowCloses: '17:00',
    branch: 'Ahodwo (Main)',
    status: 'Open',
    methods: ['Self check in', 'Usher desk', 'Roll call'],
    expected: 720,
    rotatingQr: true,
    locationCheck: true,
  },
  {
    id: 'svc-gem-2312',
    name: 'GEM Online Prayer',
    date: '23 Dec 2026',
    dayLabel: 'Today',
    startTime: '05:00',
    windowOpens: '04:30',
    windowCloses: '06:00',
    branch: 'Online',
    status: 'Closed',
    methods: ['Self check in', 'Import'],
    expected: 260,
  },
  {
    id: 'svc-gem-2412',
    name: 'GEM Online Prayer',
    date: '24 Dec 2026',
    dayLabel: 'Thu',
    startTime: '05:00',
    windowOpens: '04:30',
    windowCloses: '06:00',
    branch: 'Online',
    status: 'Upcoming',
    methods: ['Self check in', 'Import'],
    expected: 260,
  },
  {
    id: 'svc-sun1-2712',
    name: 'Sunday First Service',
    date: '27 Dec 2026',
    dayLabel: 'Sun',
    startTime: '07:00',
    windowOpens: '06:30',
    windowCloses: '08:00',
    branch: 'Ahodwo (Main)',
    status: 'Upcoming',
    methods: ['Self check in', 'Usher desk'],
    expected: 980,
  },
  {
    id: 'svc-sun2-2712',
    name: 'Sunday Second Service',
    date: '27 Dec 2026',
    dayLabel: 'Sun',
    startTime: '09:30',
    windowOpens: '09:00',
    windowCloses: '10:30',
    branch: 'Ahodwo (Main)',
    status: 'Upcoming',
    methods: ['Self check in', 'Usher desk'],
    expected: 1240,
  },
  {
    id: 'svc-wn-3112',
    name: 'Watch Night',
    date: '31 Dec 2026',
    dayLabel: 'Thu',
    startTime: '22:00',
    windowOpens: '21:30',
    windowCloses: '23:00',
    branch: 'All 9 locations',
    status: 'Upcoming',
    methods: ['Self check in', 'Usher desk', 'Headcount'],
    expected: 2840,
  },
];

export interface AttendanceKpi {
  id: string;
  label: string;
  value: string;
  trend: string;
  trendGood: boolean;
}

export const ATTENDANCE_KPIS: AttendanceKpi[] = [
  { id: 'last-sunday', label: 'Last Sunday', value: '1,965', trend: '+5.8%', trendGood: true },
  { id: 'avg-quarter', label: 'Average this quarter', value: '1,884', trend: '+3.1%', trendGood: true },
  { id: 'checkin-rate', label: 'Check in rate', value: '92%', trend: '+2 pts', trendGood: true },
  { id: 'absentees', label: 'Absentees flagged', value: '48', trend: '−6', trendGood: true },
];

export type TrendSeries = 'Worship' | 'Small groups' | 'Combined';
export type TrendBreakdown = 'All' | 'Men' | 'Women' | 'Youth' | 'Children' | 'Visitors';

export const TREND_BREAKDOWNS: TrendBreakdown[] = ['All', 'Men', 'Women', 'Youth', 'Children', 'Visitors'];

/** Share of each demographic in a typical service; used to split the totals. */
const BREAKDOWN_SHARE: Record<Exclude<TrendBreakdown, 'All'>, number> = {
  Men: 0.29,
  Women: 0.41,
  Youth: 0.16,
  Children: 0.1,
  Visitors: 0.04,
};

export interface AttendanceWeek {
  week: string;
  worship: number;
  smallGroups: number;
}

export const ATTENDANCE_WEEKS: AttendanceWeek[] = [
  { week: '06 Oct', worship: 1812, smallGroups: 1104 },
  { week: '13 Oct', worship: 1846, smallGroups: 1121 },
  { week: '20 Oct', worship: 1790, smallGroups: 1088 },
  { week: '27 Oct', worship: 1874, smallGroups: 1140 },
  { week: '03 Nov', worship: 1902, smallGroups: 1162 },
  { week: '10 Nov', worship: 1868, smallGroups: 1149 },
  { week: '17 Nov', worship: 1921, smallGroups: 1171 },
  { week: '24 Nov', worship: 1885, smallGroups: 1133 },
  { week: '01 Dec', worship: 1944, smallGroups: 1186 },
  { week: '08 Dec', worship: 1897, smallGroups: 1158 },
  { week: '15 Dec', worship: 1857, smallGroups: 1102 },
  { week: '20 Dec', worship: 1965, smallGroups: 1194 },
];

export function trendValue(week: AttendanceWeek, series: TrendSeries, breakdown: TrendBreakdown) {
  const total =
    series === 'Worship'
      ? week.worship
      : series === 'Small groups'
        ? week.smallGroups
        : week.worship + week.smallGroups;
  return breakdown === 'All' ? total : Math.round(total * BREAKDOWN_SHARE[breakdown]);
}

export interface MethodMix {
  self: number;
  usher: number;
  roll: number;
  headcount: number;
  import: number;
}

export interface RecentService {
  id: string;
  name: string;
  date: string;
  branch: string;
  present: number;
  visitors: number;
  expected: number;
  mix: MethodMix;
}

export const RECENT_SERVICES: RecentService[] = [
  {
    id: 'svc-sun2-2012',
    name: 'Sunday Second Service',
    date: '20 Dec 2026',
    branch: 'Ahodwo (Main)',
    present: 1102,
    visitors: 38,
    expected: 1180,
    mix: { self: 64, usher: 33, roll: 3, headcount: 0, import: 0 },
  },
  {
    id: 'svc-sun1-2012',
    name: 'Sunday First Service',
    date: '20 Dec 2026',
    branch: 'Ahodwo (Main)',
    present: 863,
    visitors: 21,
    expected: 940,
    mix: { self: 58, usher: 40, roll: 2, headcount: 0, import: 0 },
  },
  {
    id: 'svc-b1-2012',
    name: 'Sunday Service',
    date: '20 Dec 2026',
    branch: 'Branch 1',
    present: 224,
    visitors: 9,
    expected: 250,
    mix: { self: 71, usher: 29, roll: 0, headcount: 0, import: 0 },
  },
  {
    id: 'svc-b4-2012',
    name: 'Sunday Service',
    date: '20 Dec 2026',
    branch: 'Branch 4',
    present: 186,
    visitors: 6,
    expected: 210,
    mix: { self: 0, usher: 0, roll: 0, headcount: 100, import: 0 },
  },
  {
    id: 'svc-gem-1812',
    name: 'GEM Online Prayer',
    date: '18 Dec 2026',
    branch: 'Online',
    present: 214,
    visitors: 4,
    expected: 260,
    mix: { self: 22, usher: 0, roll: 0, headcount: 0, import: 78 },
  },
  {
    id: 'svc-mid-1612',
    name: 'Midweek Service',
    date: '16 Dec 2026',
    branch: 'Ahodwo (Main)',
    present: 452,
    visitors: 11,
    expected: 700,
    mix: { self: 55, usher: 35, roll: 10, headcount: 0, import: 0 },
  },
];

export const METHOD_MIX_COLORS: Record<keyof MethodMix, { label: CheckInMethod; color: string }> = {
  self: { label: 'Self check in', color: '#A6CE39' },
  usher: { label: 'Usher desk', color: '#1B2A4E' },
  roll: { label: 'Roll call', color: '#5B84D6' },
  headcount: { label: 'Headcount', color: '#F0A23B' },
  import: { label: 'Import', color: '#7A6FD6' },
};

export interface AbsenteeSummary {
  id: string;
  name: string;
  initials: string;
  weeksMissed: number;
  type: 'Worship' | 'Small group';
  leader: string;
  branch: string;
}

export const ABSENTEES_FLAGGED = 48;

export const TOP_ABSENTEES: AbsenteeSummary[] = [
  { id: 'ab1', name: 'Kwame Asare', initials: 'KA', weeksMissed: 5, type: 'Worship', leader: 'Eunice Asamoah', branch: 'Ahodwo (Main)' },
  { id: 'ab2', name: 'Abena Owusu', initials: 'AO', weeksMissed: 4, type: 'Small group', leader: 'Patrick Agyei', branch: 'Branch 2' },
  { id: 'ab3', name: 'Yaw Mensah', initials: 'YM', weeksMissed: 3, type: 'Worship', leader: 'Francis Boateng', branch: 'Ahodwo (Main)' },
  { id: 'ab4', name: 'Esi Ampofo', initials: 'EA', weeksMissed: 3, type: 'Small group', leader: 'Eunice Asamoah', branch: 'Branch 1' },
  { id: 'ab5', name: 'Kojo Antwi', initials: 'KA', weeksMissed: 2, type: 'Worship', leader: 'Rev. Isaac Boateng', branch: 'Branch 3' },
];

/* ---------------- Live service session (A2) ---------------- */

export interface SessionCheckIn {
  id: string;
  name: string;
  initials: string;
  group: string;
  phone?: string;
  method: CheckInMethod;
  time: string;
  recordedBy: string;
}

export interface ExpectedMember {
  id: string;
  name: string;
  initials: string;
  group: string;
  phone: string;
  lastAttended: string;
}

export interface SessionVisitor {
  id: string;
  name: string;
  initials: string;
  visitNumber: number;
  invitedBy: string;
  time: string;
}

export interface AttendanceEdit {
  id: string;
  who: string;
  person: string;
  field: string;
  oldValue: string;
  newValue: string;
  time: string;
  approvedBy: string;
}

export interface ServiceSession {
  serviceId: string;
  counts: { self: number; usher: number; roll: number; visitors: number };
  checkIns: SessionCheckIn[];
  notCheckedIn: ExpectedMember[];
  visitors: SessionVisitor[];
  headcount: { men: number; women: number; youth: number; children: number; visitors: number };
  edits: AttendanceEdit[];
}

export const LIVE_SESSION: ServiceSession = {
  serviceId: 'svc-mid-2312',
  counts: { self: 268, usher: 141, roll: 52, visitors: 25 },
  checkIns: [
    { id: 'ci1', name: 'Ama Owusu', initials: 'AO', group: 'Ahodwo Homecell A', phone: '024 412 8830', method: 'Self check in', time: '16:12', recordedBy: 'Self' },
    { id: 'ci2', name: 'Kwabena Asante', initials: 'KA', group: 'Ushers', phone: '024 100 0011', method: 'Usher desk', time: '16:11', recordedBy: 'Grace Twum' },
    { id: 'ci3', name: 'Efua Mensah', initials: 'EM', group: 'Choir', phone: '020 551 2290', method: 'Self check in', time: '16:10', recordedBy: 'Self' },
    { id: 'ci4', name: 'Kofi Boateng', initials: 'KB', group: 'Santasi Homecell', phone: '055 901 6642', method: 'Roll call', time: '16:09', recordedBy: 'Patrick Agyei' },
    { id: 'ci5', name: 'Akosua Frimpong', initials: 'AF', group: "Women's Fellowship", method: 'Self check in', time: '16:08', recordedBy: 'Self' },
    { id: 'ci6', name: 'Samuel Osei', initials: 'SO', group: 'Media', method: 'Usher desk', time: '16:07', recordedBy: 'Grace Twum' },
    { id: 'ci7', name: 'Abena Serwaa', initials: 'AS', group: 'Prayer Warriors', method: 'Self check in', time: '16:06', recordedBy: 'Self' },
    { id: 'ci8', name: 'Yaw Darko', initials: 'YD', group: "Men's Fellowship", method: 'Usher desk', time: '16:05', recordedBy: 'Daniel Ofori' },
    { id: 'ci9', name: 'Adwoa Pokuaa', initials: 'AP', group: 'Youth Ministry', method: 'Self check in', time: '16:04', recordedBy: 'Self' },
    { id: 'ci10', name: 'Nana Yaw Addo', initials: 'NA', group: 'Protocol', method: 'Roll call', time: '16:03', recordedBy: 'Francis Boateng' },
    { id: 'ci11', name: 'Mercy Frimpong', initials: 'MF', group: 'Choir', method: 'Self check in', time: '16:02', recordedBy: 'Self' },
    { id: 'ci12', name: 'Joseph Agyei', initials: 'JA', group: 'Ahodwo Homecell A', method: 'Usher desk', time: '16:01', recordedBy: 'Grace Twum' },
  ],
  notCheckedIn: [
    { id: 'nc1', name: 'Kwame Asare', initials: 'KA', group: 'Ahodwo Homecell A', phone: '024 555 0101', lastAttended: '29 Nov 2026' },
    { id: 'nc2', name: 'Gifty Amponsah', initials: 'GA', group: 'Choir', phone: '024 555 0102', lastAttended: '16 Dec 2026' },
    { id: 'nc3', name: 'Emmanuel Kusi', initials: 'EK', group: 'Ushers', phone: '024 555 0103', lastAttended: '20 Dec 2026' },
    { id: 'nc4', name: 'Comfort Ansah', initials: 'CA', group: "Women's Fellowship", phone: '024 555 0104', lastAttended: '20 Dec 2026' },
    { id: 'nc5', name: 'Isaac Owusu Ansah', initials: 'IO', group: 'Media', phone: '024 555 0105', lastAttended: '09 Dec 2026' },
    { id: 'nc6', name: 'Priscilla Adjei', initials: 'PA', group: 'Santasi Homecell', phone: '024 555 0106', lastAttended: '16 Dec 2026' },
    { id: 'nc7', name: 'Richard Tetteh', initials: 'RT', group: "Men's Fellowship", phone: '024 555 0107', lastAttended: '02 Dec 2026' },
    { id: 'nc8', name: 'Linda Nyarko', initials: 'LN', group: 'Youth Ministry', phone: '024 555 0108', lastAttended: '20 Dec 2026' },
    { id: 'nc9', name: 'Kofi Antwi', initials: 'KA', group: 'Protocol', phone: '024 555 0109', lastAttended: '13 Dec 2026' },
    { id: 'nc10', name: 'Esi Ampofo', initials: 'EA', group: 'Prayer Warriors', phone: '024 555 0110', lastAttended: '25 Nov 2026' },
  ],
  visitors: [
    { id: 'v1', name: 'Daniel Ofori', initials: 'DO', visitNumber: 2, invitedBy: 'Ama Owusu', time: '16:09' },
    { id: 'v2', name: 'Maame Yaa Asante', initials: 'MY', visitNumber: 3, invitedBy: 'Walk in', time: '16:05' },
    { id: 'v3', name: 'Kwesi Appiah', initials: 'KA', visitNumber: 1, invitedBy: 'Kofi Boateng', time: '15:58' },
    { id: 'v4', name: 'Adjoa Sarpong', initials: 'AS', visitNumber: 1, invitedBy: 'Social media', time: '15:51' },
  ],
  headcount: { men: 0, women: 0, youth: 0, children: 0, visitors: 0 },
  edits: [
    { id: 'e1', who: 'Grace Twum', person: 'Yaw Boakye', field: 'Status', oldValue: 'Absent', newValue: 'Excused · Travel', time: '16 Dec 2026, 19:42', approvedBy: 'Within window' },
    { id: 'e2', who: 'Patrick Agyei', person: 'Efua Mensah', field: 'Method', oldValue: 'Usher desk', newValue: 'Roll call', time: '16 Dec 2026, 18:10', approvedBy: 'Within window' },
    { id: 'e3', who: 'Daniel Ofori', person: 'Akua Osei', field: 'Status', oldValue: 'Absent', newValue: 'Present', time: '02 Dec 2026, 09:15', approvedBy: 'Rev. Kwabena Asante' },
  ],
};

/** People who "arrive" during the live demo, cycled into the feed. */
export const LIVE_ARRIVALS: Omit<SessionCheckIn, 'id' | 'time'>[] = [
  { name: 'Felicia Boadu', initials: 'FB', group: 'Choir', method: 'Self check in', recordedBy: 'Self' },
  { name: 'Prince Owusu', initials: 'PO', group: 'Ushers', method: 'Usher desk', recordedBy: 'Grace Twum' },
  { name: 'Rita Asantewaa', initials: 'RA', group: 'Santasi Homecell', method: 'Self check in', recordedBy: 'Self' },
  { name: 'Eric Manu', initials: 'EM', group: "Men's Fellowship", method: 'Usher desk', recordedBy: 'Daniel Ofori' },
  { name: 'Hannah Opoku', initials: 'HO', group: 'Youth Ministry', method: 'Self check in', recordedBy: 'Self' },
  { name: 'Stephen Amoako', initials: 'SA', group: 'Media', method: 'Roll call', recordedBy: 'Francis Boateng' },
  { name: 'Vida Acheampong', initials: 'VA', group: "Women's Fellowship", method: 'Self check in', recordedBy: 'Self' },
  { name: 'George Badu', initials: 'GB', group: 'Protocol', method: 'Usher desk', recordedBy: 'Grace Twum' },
];

export function serviceById(id: string | undefined) {
  return SERVICE_INSTANCES.find((s) => s.id === id);
}

/* ---------------- Service QR (A4, A5) ---------------- */

export const QR_ROTATE_SECONDS = 60;

/** Which rotation window a moment falls in. Both the QR display and the check in page derive tokens from the clock. */
export function qrSlot(now = Date.now(), seconds = QR_ROTATE_SECONDS) {
  return Math.floor(now / (seconds * 1000));
}

export function qrToken(serviceId: string, slot: number) {
  let h = 2166136261;
  for (const ch of `${serviceId}:${slot}`) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36).slice(0, 6);
}

/** Accepts the current code and the one just before it, so a scan right at rotation still works. */
export function isQrTokenValid(serviceId: string, token: string, now = Date.now(), seconds = QR_ROTATE_SECONDS) {
  const slot = qrSlot(now, seconds);
  return token === qrToken(serviceId, slot) || token === qrToken(serviceId, slot - 1);
}

export function checkInPath(serviceId: string, token?: string) {
  return `/check-in/${serviceId}${token ? `?t=${token}` : ''}`;
}

export function shortLink(serviceId: string) {
  return `gfc.ch/c/${serviceId.replace(/^svc-/, '')}`;
}

/* ---------------- Roll call (A6) ---------------- */

/** Consecutive misses that flag someone as an absentee (configurable in Settings). */
export const ABSENCE_THRESHOLD = { Worship: 2, 'Small group': 3 } as const;

export type RollMark = 'Present' | 'Absent' | 'Excused';

export interface RollCallMember {
  id: string;
  name: string;
  initials: string;
  phone: string;
  lastAttended: string;
  /** Consecutive small group meetings already missed before this one. */
  missedStreak: number;
}

export interface GroupMeeting {
  id: string;
  label: string;
  date: string;
  time: string;
  isToday?: boolean;
}

export interface RollCallGroup {
  id: string;
  name: string;
  leader: string;
  branch: string;
  members: RollCallMember[];
  meetings: GroupMeeting[];
}

const member = (id: string, name: string, phone: string, lastAttended: string, missedStreak = 0): RollCallMember => ({
  id,
  name,
  initials: name
    .split(' ')
    .filter((w) => !w.endsWith('.'))
    .map((w) => w[0])
    .slice(0, 2)
    .join(''),
  phone,
  lastAttended,
  missedStreak,
});

export const ROLL_CALL_GROUPS: RollCallGroup[] = [
  {
    id: 'grp-ahodwo-a',
    name: 'Ahodwo Homecell A',
    leader: 'Eunice Asamoah',
    branch: 'Ahodwo (Main)',
    meetings: [
      { id: 'mtg-aha-2312', label: 'Weekly meeting', date: 'Wed 23 Dec', time: '18:30', isToday: true },
      { id: 'mtg-aha-1612', label: 'Weekly meeting', date: 'Wed 16 Dec', time: '18:30' },
    ],
    members: [
      member('rc1', 'Ama Owusu', '024 412 8830', '16 Dec 2026'),
      member('rc2', 'Joseph Agyei', '024 300 1102', '16 Dec 2026'),
      member('rc3', 'Kwame Asare', '024 555 0101', '25 Nov 2026', 2),
      member('rc4', 'Akua Boatemaa', '020 118 4471', '16 Dec 2026'),
      member('rc5', 'Yaw Owusu', '024 776 2310', '09 Dec 2026', 1),
      member('rc6', 'Adwoa Mensah', '055 210 9087', '16 Dec 2026'),
      member('rc7', 'Kofi Ofori', '024 661 0045', '16 Dec 2026'),
      member('rc8', 'Efua Kyei', '020 993 1288', '16 Dec 2026'),
      member('rc9', 'Nana Ama Serwaa', '024 230 7716', '02 Dec 2026', 2),
      member('rc10', 'Daniel Appiah', '054 880 1234', '16 Dec 2026'),
      member('rc11', 'Grace Antwi', '024 145 6620', '16 Dec 2026'),
      member('rc12', 'Samuel Nkrumah', '020 455 7781', '09 Dec 2026', 1),
      member('rc13', 'Beatrice Osei', '024 902 3345', '16 Dec 2026'),
      member('rc14', 'Michael Darko', '055 667 2219', '16 Dec 2026'),
      member('rc15', 'Abigail Asante', '024 381 5590', '16 Dec 2026'),
      member('rc16', 'Isaac Boakye', '020 772 4401', '16 Dec 2026'),
      member('rc17', 'Patience Amoah', '024 519 8862', '16 Dec 2026'),
      member('rc18', 'Emmanuel Tetteh', '054 113 6608', '16 Dec 2026'),
    ],
  },
  {
    id: 'grp-santasi',
    name: 'Santasi Homecell',
    leader: 'Patrick Agyei',
    branch: 'Ahodwo (Main)',
    meetings: [{ id: 'mtg-san-2412', label: 'Weekly meeting', date: 'Thu 24 Dec', time: '18:00' }],
    members: [
      member('rs1', 'Kofi Boateng', '055 901 6642', '17 Dec 2026'),
      member('rs2', 'Priscilla Adjei', '024 555 0106', '17 Dec 2026'),
      member('rs3', 'Rita Asantewaa', '024 448 1190', '10 Dec 2026', 1),
      member('rs4', 'Kwabena Frimpong', '020 336 7702', '17 Dec 2026'),
      member('rs5', 'Comfort Owusu', '024 660 2281', '03 Dec 2026', 2),
      member('rs6', 'Eric Mensah', '054 227 9045', '17 Dec 2026'),
      member('rs7', 'Lydia Nyarko', '024 118 3376', '17 Dec 2026'),
      member('rs8', 'Francis Amoako', '020 905 6612', '17 Dec 2026'),
      member('rs9', 'Gloria Ankomah', '024 771 0093', '17 Dec 2026'),
      member('rs10', 'Peter Ansah', '055 384 2207', '17 Dec 2026'),
      member('rs11', 'Mavis Acheampong', '024 290 5518', '10 Dec 2026', 1),
      member('rs12', 'Stephen Kusi', '020 641 7734', '17 Dec 2026'),
    ],
  },
];

/* ---------------- Headcount (A7) ---------------- */

export interface HeadcountEntry {
  id: string;
  serviceName: string;
  date: string;
  branch: string;
  men: number;
  women: number;
  youth: number;
  children: number;
  visitors: number;
  note: string;
  recordedBy: string;
}

export const HEADCOUNT_FIELDS = [
  { key: 'men', label: 'Men' },
  { key: 'women', label: 'Women' },
  { key: 'youth', label: 'Youth' },
  { key: 'children', label: 'Children' },
  { key: 'visitors', label: 'Visitors' },
] as const;

export type HeadcountValues = Pick<HeadcountEntry, (typeof HEADCOUNT_FIELDS)[number]['key']>;

export const RECENT_HEADCOUNTS: HeadcountEntry[] = [
  { id: 'hc1', serviceName: 'Sunday Service', date: '20 Dec 2026', branch: 'Branch 4', men: 52, women: 78, youth: 31, children: 19, visitors: 6, note: 'Check in tablets offline', recordedBy: 'Daniel Ofori' },
  { id: 'hc2', serviceName: 'Sunday Service', date: '13 Dec 2026', branch: 'Branch 4', men: 49, women: 74, youth: 28, children: 22, visitors: 4, note: '', recordedBy: 'Daniel Ofori' },
  { id: 'hc3', serviceName: 'Outdoor Crusade', date: '05 Dec 2026', branch: 'All 9 locations', men: 610, women: 842, youth: 391, children: 204, visitors: 188, note: 'Estimated by section', recordedBy: 'Grace Twum' },
];

/* ---------------- Absentees (A8) ---------------- */

export type FollowUpStatus = 'New' | 'Assigned' | 'Contacted' | 'Resolved';
export const FOLLOW_UP_STATUSES: FollowUpStatus[] = ['New', 'Assigned', 'Contacted', 'Resolved'];

export interface Absentee {
  id: string;
  name: string;
  initials: string;
  phone: string;
  type: 'Worship' | 'Small group';
  group: string;
  branch: string;
  weeksMissed: number;
  lastAttended: string;
  leader: string;
  followUp: FollowUpStatus;
  /** Set when a roll call created this flag, so re-saving that roll call can recompute it. */
  sourceMeetingId?: string;
}

const absentee = (
  id: string,
  name: string,
  phone: string,
  type: Absentee['type'],
  group: string,
  branch: string,
  weeksMissed: number,
  lastAttended: string,
  leader: string,
  followUp: FollowUpStatus,
): Absentee => ({
  id,
  name,
  initials: name.split(' ').map((w) => w[0]).slice(0, 2).join(''),
  phone,
  type,
  group,
  branch,
  weeksMissed,
  lastAttended,
  leader,
  followUp,
});

export const ABSENTEES: Absentee[] = [
  absentee('ab1', 'Kwame Asare', '024 555 0101', 'Worship', 'Ahodwo Homecell A', 'Ahodwo (Main)', 5, '15 Nov 2026', 'Eunice Asamoah', 'Assigned'),
  absentee('ab2', 'Abena Owusu', '024 880 4412', 'Small group', 'Asokwa Cell 1', 'Branch 2', 4, '25 Nov 2026', 'Patrick Agyei', 'Contacted'),
  absentee('ab3', 'Yaw Mensah', '020 771 3390', 'Worship', 'Choir', 'Ahodwo (Main)', 3, '29 Nov 2026', 'Francis Boateng', 'New'),
  absentee('ab4', 'Esi Ampofo', '024 555 0110', 'Small group', 'Prayer Warriors', 'Branch 1', 3, '02 Dec 2026', 'Eunice Asamoah', 'Assigned'),
  absentee('ab5', 'Kojo Antwi', '055 402 1187', 'Worship', 'Protocol', 'Branch 3', 2, '06 Dec 2026', 'Rev. Isaac Boateng', 'New'),
  absentee('ab6', 'Gifty Amponsah', '024 555 0102', 'Worship', 'Choir', 'Ahodwo (Main)', 2, '06 Dec 2026', 'Francis Boateng', 'New'),
  absentee('ab7', 'Richard Tetteh', '024 555 0107', 'Small group', "Men's Fellowship", 'Ahodwo (Main)', 3, '02 Dec 2026', 'Daniel Ofori', 'Assigned'),
  absentee('ab8', 'Linda Nyarko', '024 555 0108', 'Worship', 'Youth Ministry', 'Ahodwo (Main)', 2, '06 Dec 2026', 'Samuel Osei', 'Contacted'),
  absentee('ab9', 'Felix Owusu', '020 115 8890', 'Small group', 'Santasi Homecell', 'Ahodwo (Main)', 4, '19 Nov 2026', 'Patrick Agyei', 'New'),
  absentee('ab10', 'Vivian Addo', '024 667 3012', 'Worship', "Women's Fellowship", 'Branch 5', 3, '29 Nov 2026', 'Rev. Isaac Boateng', 'Assigned'),
  absentee('ab11', 'Prince Asamoah', '054 920 4431', 'Small group', 'Bantama Cell', 'Branch 6', 3, '26 Nov 2026', 'Grace Twum', 'New'),
  absentee('ab12', 'Sandra Opoku', '024 330 9076', 'Worship', 'Media', 'Branch 1', 2, '06 Dec 2026', 'Samuel Osei', 'Resolved'),
  absentee('ab13', 'Benjamin Kwarteng', '020 808 2215', 'Small group', 'Atonsu Cell', 'Branch 7', 5, '12 Nov 2026', 'Grace Twum', 'Contacted'),
  absentee('ab14', 'Joyce Badu', '024 551 7783', 'Worship', 'Ushers', 'Ahodwo (Main)', 2, '06 Dec 2026', 'Eunice Asamoah', 'New'),
];

/* ---------------- Corrections (A10) ---------------- */

/** Fixed "today" for the prototype so the correction window is stable. */
export const DEMO_TODAY = new Date(2026, 11, 23);

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Days between DEMO_TODAY and a "20 Dec 2026" style date. */
export function daysAgo(date: string) {
  const [d, mon, y] = date.split(' ');
  const then = new Date(Number(y), MONTHS.indexOf(mon), Number(d));
  return Math.round((DEMO_TODAY.getTime() - then.getTime()) / 86_400_000);
}

export const isWithinCorrectionWindow = (date: string, days = CORRECTION_WINDOW_DAYS) => daysAgo(date) <= days;

export type MarkStatus = Exclude<AttendanceStatus, 'Late'>;
export const ATTENDANCE_STATUSES: MarkStatus[] = ['Present', 'Absent', 'Excused'];

export interface PastServiceRecord {
  personId: string;
  name: string;
  initials: string;
  group: string;
  status: MarkStatus;
  method: CheckInMethod | '—';
  recordedBy: string;
}

export interface PastService {
  id: string;
  name: string;
  date: string;
  branch: string;
}

export const PAST_SERVICES: PastService[] = [
  { id: 'svc-sun2-2012', name: 'Sunday Second Service', date: '20 Dec 2026', branch: 'Ahodwo (Main)' },
  { id: 'svc-mid-1612', name: 'Midweek Service', date: '16 Dec 2026', branch: 'Ahodwo (Main)' },
  { id: 'svc-sun2-1312', name: 'Sunday Second Service', date: '13 Dec 2026', branch: 'Ahodwo (Main)' },
  { id: 'svc-mid-0912', name: 'Midweek Service', date: '09 Dec 2026', branch: 'Ahodwo (Main)' },
];

const ROSTER: [string, string, string][] = [
  ['Ama Owusu', 'AO', 'Ahodwo Homecell A'],
  ['Kwame Asare', 'KA', 'Ahodwo Homecell A'],
  ['Gifty Amponsah', 'GA', 'Choir'],
  ['Emmanuel Kusi', 'EK', 'Ushers'],
  ['Comfort Ansah', 'CA', "Women's Fellowship"],
  ['Isaac Owusu Ansah', 'IO', 'Media'],
  ['Priscilla Adjei', 'PA', 'Santasi Homecell'],
  ['Richard Tetteh', 'RT', "Men's Fellowship"],
  ['Linda Nyarko', 'LN', 'Youth Ministry'],
  ['Esi Ampofo', 'EA', 'Prayer Warriors'],
];

const METHOD_CYCLE: { method: CheckInMethod; by: string }[] = [
  { method: 'Self check in', by: 'Self' },
  { method: 'Usher desk', by: 'Grace Twum' },
  { method: 'Self check in', by: 'Self' },
  { method: 'Roll call', by: 'Eunice Asamoah' },
];

/** Deterministic sample marks per past service. */
export function pastServiceRecords(serviceId: string): PastServiceRecord[] {
  const seed = serviceId.split('').reduce((a, c) => a + c.charCodeAt(0), 0);
  return ROSTER.map(([name, initials, group], i) => {
    const roll = (seed + i * 7) % 10;
    const status: MarkStatus = roll < 7 ? 'Present' : roll < 9 ? 'Absent' : 'Excused';
    const m = METHOD_CYCLE[(seed + i) % METHOD_CYCLE.length];
    // Keep the seeded requests consistent with the records they correct.
    const requested = CORRECTION_REQUESTS.find((r) => r.serviceId === serviceId && r.person === name);
    if (requested) {
      return { personId: `r-${i}`, name, initials, group, status: requested.oldValue, method: '—', recordedBy: 'System' };
    }
    return {
      personId: `r-${i}`,
      name,
      initials,
      group,
      status,
      method: status === 'Present' ? m.method : '—',
      recordedBy: status === 'Present' ? m.by : 'System',
    };
  });
}

export type RequestStatus = 'Pending' | 'Approved' | 'Declined';

export interface CorrectionRequest {
  id: string;
  serviceId: string;
  serviceLabel: string;
  person: string;
  oldValue: MarkStatus;
  newValue: MarkStatus;
  reason: string;
  requestedBy: string;
  requestedAt: string;
  status: RequestStatus;
  decidedBy?: string;
}

export const CORRECTION_REQUESTS: CorrectionRequest[] = [
  {
    id: 'cr1',
    serviceId: 'svc-mid-0912',
    serviceLabel: 'Midweek Service · 09 Dec 2026',
    person: 'Linda Nyarko',
    oldValue: 'Absent',
    newValue: 'Present',
    reason: 'Served in the children’s church; check in tablet was offline.',
    requestedBy: 'Samuel Osei',
    requestedAt: '21 Dec 2026, 10:14',
    status: 'Pending',
  },
  {
    id: 'cr2',
    serviceId: 'svc-sun2-1312',
    serviceLabel: 'Sunday Second Service · 13 Dec 2026',
    person: 'Richard Tetteh',
    oldValue: 'Absent',
    newValue: 'Excused',
    reason: 'Travelled to Accra for a funeral, informed the homecell leader beforehand.',
    requestedBy: 'Daniel Ofori',
    requestedAt: '22 Dec 2026, 18:40',
    status: 'Pending',
  },
];

export const PAST_EDITS: AttendanceEdit[] = [
  { id: 'pe1', who: 'Grace Twum', person: 'Emmanuel Kusi', field: 'Status · Sunday Second Service 20 Dec', oldValue: 'Absent', newValue: 'Present', time: '20 Dec 2026, 14:02', approvedBy: 'Within window' },
  { id: 'pe2', who: 'Eunice Asamoah', person: 'Comfort Ansah', field: 'Status · Midweek Service 16 Dec', oldValue: 'Absent', newValue: 'Excused', time: '17 Dec 2026, 08:30', approvedBy: 'Within window' },
  { id: 'pe3', who: 'Samuel Osei', person: 'Isaac Owusu Ansah', field: 'Status · Midweek Service 02 Dec', oldValue: 'Absent', newValue: 'Present', time: '12 Dec 2026, 11:05', approvedBy: 'Rev. Kwabena Asante' },
];

/* ---------------- Import (A11) ---------------- */

export type ImportSource = 'meetcount' | 'zoom';

export const IMPORT_SOURCES: { id: ImportSource; title: string; description: string; service: string; fields: string[] }[] = [
  {
    id: 'meetcount',
    title: 'MeetCount historical export',
    description: 'CSV export of past services from MeetCount.',
    service: 'Sunday Second Service',
    fields: ['Full name', 'Phone', 'Service date', 'Service', 'Status'],
  },
  {
    id: 'zoom',
    title: 'Zoom participants CSV',
    description: 'Participants report for GEM Online Prayer.',
    service: 'GEM Online Prayer',
    fields: ['Full name', 'Phone', 'Join time', 'Duration (min)'],
  },
];

export const SAMPLE_IMPORT_CSV: Record<ImportSource, string> = {
  meetcount: `Name,Mobile,Date,Service Name,Attendance
Ama Owusu,024 412 8830,29 Nov 2026,Sunday Second Service,Present
Kwame Asare,024 555 0101,29 Nov 2026,Sunday Second Service,Present
Gifty Amponsah,024 555 0102,29 Nov 2026,Sunday Second Service,Present
Emmanuel Kusi,024 555 0103,29 Nov 2026,Sunday Second Service,Absent
Comfort Ansah,024 555 0104,29 Nov 2026,Sunday Second Service,Present
Kofi Mensa,024 900 1188,29 Nov 2026,Sunday Second Service,Present
Priscilla Adjei,024 555 0106,29 Nov 2026,Sunday Second Service,Present
Abenaa Serwaa,,29 Nov 2026,Sunday Second Service,Present`,
  zoom: `Name (Original Name),User Email,Join Time,Leave Time,Duration (Minutes),Phone
Esi Ampofo,,18/12/2026 05:01,18/12/2026 06:02,61,024 555 0110
Linda Nyarko,,18/12/2026 05:04,18/12/2026 06:00,56,024 555 0108
Richard Tetteh,,18/12/2026 05:10,18/12/2026 05:58,48,024 555 0107
Mama Akos iPhone,,18/12/2026 05:12,18/12/2026 06:01,49,
Isaac Owusu Ansah,,18/12/2026 05:15,18/12/2026 05:20,5,024 555 0105
Ama Owusu,,18/12/2026 05:16,18/12/2026 06:03,47,024 412 8830`,
};

/** People the importer can match against (name and phone). */
export const IMPORT_DIRECTORY = [
  { id: 'd-ama', name: 'Ama Owusu', initials: 'AO', group: 'Ahodwo Homecell A', phone: '024 412 8830' },
  { id: 'd-kwame', name: 'Kwame Asare', initials: 'KA', group: 'Ahodwo Homecell A', phone: '024 555 0101' },
  { id: 'd-gifty', name: 'Gifty Amponsah', initials: 'GA', group: 'Choir', phone: '024 555 0102' },
  { id: 'd-emmanuel', name: 'Emmanuel Kusi', initials: 'EK', group: 'Ushers', phone: '024 555 0103' },
  { id: 'd-comfort', name: 'Comfort Ansah', initials: 'CA', group: "Women's Fellowship", phone: '024 555 0104' },
  { id: 'd-isaac', name: 'Isaac Owusu Ansah', initials: 'IO', group: 'Media', phone: '024 555 0105' },
  { id: 'd-priscilla', name: 'Priscilla Adjei', initials: 'PA', group: 'Santasi Homecell', phone: '024 555 0106' },
  { id: 'd-richard', name: 'Richard Tetteh', initials: 'RT', group: "Men's Fellowship", phone: '024 555 0107' },
  { id: 'd-linda', name: 'Linda Nyarko', initials: 'LN', group: 'Youth Ministry', phone: '024 555 0108' },
  { id: 'd-esi', name: 'Esi Ampofo', initials: 'EA', group: 'Prayer Warriors', phone: '024 555 0110' },
  { id: 'd-kofi', name: 'Kofi Mensah', initials: 'KM', group: 'Choir', phone: '024 900 1188' },
  { id: 'd-akosua', name: 'Akosua Frimpong', initials: 'AF', group: "Women's Fellowship", phone: '020 118 7741' },
  { id: 'd-abena', name: 'Abena Serwaa Boateng', initials: 'AS', group: 'Youth Ministry', phone: '055 320 4419' },
];

/* ---------------- Children check in (A13) ---------------- */

export interface ChildCheckInRecord {
  childId: string;
  childName: string;
  guardian: string;
  room: string;
  code: string;
  time: string;
  pickedUp?: string;
}

export const CHILDREN_ROOMS = ['Nursery (0 to 3)', 'Beginners (4 to 6)', 'Juniors (7 to 9)', 'Pre teens (10 to 12)'];

export interface ChildProfile {
  id: string;
  name: string;
  initials: string;
  age: number;
  allergies?: string;
  guardians: { name: string; phone: string; relation: 'Parent' | 'Guardian' | 'Pickup adult' }[];
}

/** Sample children for the check in desk (the People directory adds its own child records). */
export const SAMPLE_CHILDREN: ChildProfile[] = [
  {
    id: 'ch-1',
    name: 'Kofi Asante Jnr',
    initials: 'KA',
    age: 9,
    guardians: [
      { name: 'Kwabena Asante', phone: '024 100 0011', relation: 'Parent' },
      { name: 'Abena Nyarko', phone: '024 100 0012', relation: 'Parent' },
    ],
  },
  {
    id: 'ch-2',
    name: 'Nana Yaa Owusu',
    initials: 'NY',
    age: 6,
    allergies: 'Peanuts',
    guardians: [{ name: 'Ama Owusu', phone: '024 412 8830', relation: 'Parent' }],
  },
  {
    id: 'ch-3',
    name: 'Kwesi Owusu',
    initials: 'KO',
    age: 3,
    guardians: [
      { name: 'Ama Owusu', phone: '024 412 8830', relation: 'Parent' },
      { name: 'Akua Boatemaa', phone: '020 118 4471', relation: 'Pickup adult' },
    ],
  },
  {
    id: 'ch-4',
    name: 'Adwoa Tetteh',
    initials: 'AT',
    age: 11,
    guardians: [{ name: 'Richard Tetteh', phone: '024 555 0107', relation: 'Parent' }],
  },
  {
    id: 'ch-5',
    name: 'Yaw Tetteh',
    initials: 'YT',
    age: 7,
    allergies: 'Asthma inhaler in bag',
    guardians: [{ name: 'Richard Tetteh', phone: '024 555 0107', relation: 'Parent' }],
  },
];

export const roomForAge = (age: number) =>
  CHILDREN_ROOMS[age <= 3 ? 0 : age <= 6 ? 1 : age <= 9 ? 2 : 3];
