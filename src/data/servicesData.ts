/* Services, events and planning: service types, generated instances, sessions, rosters, approvals and events. */

export const SVC_TODAY = '2026-12-23';

export const BRANCHES = ['Ahodwo (Main)', 'Branch 1', 'Branch 2', 'Branch 3', 'Branch 4', 'Branch 5', 'Branch 6', 'Branch 7', 'Branch 8'] as const;
export type Branch = (typeof BRANCHES)[number];
/** Church wide items (online prayer, HQ events) are not tied to one branch. */
export type Scope = Branch | 'Church wide';

/* ---------------- dates ---------------- */

const d = (iso: string) => new Date(`${iso}T12:00:00Z`);
export const addDays = (iso: string, n: number) => {
  const x = d(iso);
  x.setUTCDate(x.getUTCDate() + n);
  return x.toISOString().slice(0, 10);
};
export const weekday = (iso: string) => d(iso).getUTCDay(); // 0 = Sunday
export const daysBetween = (a: string, b: string) => Math.round((d(b).getTime() - d(a).getTime()) / 864e5);
/** Monday of the week containing iso. */
export const weekStart = (iso: string) => addDays(iso, -((weekday(iso) + 6) % 7));
export const fmtDay = (iso: string, opts: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' }) => d(iso).toLocaleDateString('en-GB', { ...opts, timeZone: 'UTC' });
export const fmtLong = (iso: string) => fmtDay(iso, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
export const toMin = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
export const fromMin = (m: number) => `${String(Math.floor((m % 1440) / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
export const fmtTime = (hhmm: string) => {
  const m = toMin(hhmm);
  const h = Math.floor(m / 60) % 24;
  return `${h % 12 || 12}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};

/* ---------------- service types ---------------- */

export type ServiceCategory = 'Worship service' | 'Small group meeting';
export type SubType = 'Sunday' | 'Midweek' | 'Special' | 'Prayer' | 'Bible study' | 'Homecell' | 'Department' | 'Camp/Convention';
export type SessionType = 'Main service' | 'Bible study' | 'Children church' | 'Breakout' | 'Workshop' | 'Prayer' | 'Meal' | 'Other';
export type AttendanceMethod = 'Roll call' | 'Self check in' | 'Usher desk' | 'Headcount';
export type Recurrence =
  | { kind: 'weekly'; days: number[] }
  | { kind: 'nth'; nth: number; day: number } // nth = -1 for last
  | { kind: 'nthRun'; nth: number; day: number; days: number } // run of consecutive days from the nth weekday
  | { kind: 'dates'; dates: string[] }
  | { kind: 'annual'; month: number; day: number } // month 1 to 12
  | { kind: 'adhoc' };

export interface SessionTemplate {
  name: string;
  type: SessionType;
  /** Minutes from the service start (negative = before). */
  offset: number;
  duration: number;
  venue?: string;
  classes?: ClassTemplate[];
  method: AttendanceMethod;
  audience?: Audience;
  capacity?: number;
  countsAbsentee?: boolean;
}
export interface ClassTemplate {
  name: string;
  teacher: string;
  room: string;
  members?: string[];
  group?: string;
}
export const AUDIENCES = ['Everyone', 'A group', 'A class', 'Registered attendees', 'Leaders only'] as const;
export type Audience = (typeof AUDIENCES)[number];

export const SEGMENT_NAMES = ['Bible study', 'Call to worship', 'Praise & worship', 'Prayer', 'Scripture reading', 'Announcements', 'Offering', 'Sermon', 'Altar call', 'Benediction', 'Opening prayer', 'Lesson', 'Discussion', 'Testimonies', 'Communion'];
export interface SegmentTemplate {
  name: string;
  minutes: number;
  /** Index into the type's sessions. */
  session: number;
}

export interface ServiceType {
  id: string;
  name: string;
  category: ServiceCategory;
  subType: SubType;
  color: string;
  icon: string;
  recurrence: Recurrence;
  start: string;
  duration: number;
  venue: string;
  online?: string;
  branches: Scope[];
  sessions: SessionTemplate[];
  methods: AttendanceMethod[];
  /** Weekly schedule needs the RP > Head of Admin > GO chain. Small group meetings default to off. */
  approval: boolean;
  /** Rules out a date when another type takes the slot (e.g. Koinonia on first Sundays). */
  skip?: (iso: string, branch: Scope) => boolean;
  status: 'Active' | 'Paused';
  room?: string;
  /** Check in opens this many minutes before the start and closes this many after. */
  checkIn: { before: number; after: number };
  /** Absence from this type counts towards absentee follow up. */
  countsAbsentee: boolean;
  order: SegmentTemplate[];
  rosterRoles: [string, number][];
}
type RawType = Omit<ServiceType, 'status' | 'checkIn' | 'countsAbsentee' | 'order' | 'rosterRoles'> & Partial<Pick<ServiceType, 'rosterRoles' | 'checkIn'>>;

const FIRST = ['Kwame', 'Ama', 'Kofi', 'Akosua', 'Yaw', 'Abena', 'Kwabena', 'Adwoa', 'Kwesi', 'Efua', 'Kojo', 'Esi', 'Fiifi', 'Afua', 'Nana', 'Akua', 'Yoofi', 'Araba', 'Kweku', 'Adjoa', 'Selorm', 'Elikem', 'Dzifa', 'Mawuli', 'Gifty', 'Comfort', 'Prince', 'Mercy', 'Samuel', 'Grace'];
const LAST = ['Mensah', 'Owusu', 'Boateng', 'Asante', 'Osei', 'Agyemang', 'Darko', 'Appiah', 'Frimpong', 'Antwi', 'Amponsah', 'Ofori', 'Nkansah', 'Sarpong', 'Yeboah', 'Opoku', 'Acheampong', 'Badu', 'Quaye', 'Tetteh', 'Ankrah', 'Boakye', 'Amoako', 'Kusi', 'Nyarko'];
const CHILD_FIRST = ['Nhyira', 'Ewurabena', 'Kekeli', 'Nana Yaw', 'Ohemaa', 'Kobby', 'Aseda', 'Jedidiah', 'Adom', 'Maame', 'Kuukua', 'Paa Kwesi', 'Serwaa', 'Elorm', 'Afia', 'Kwadwo'];
/** Deterministic class rolls: offset keeps classes from sharing names. */
const people = (n: number, offset: number, first = FIRST) => Array.from({ length: n }, (_, i) => `${first[(i * 7 + offset) % first.length]} ${LAST[(i * 11 + offset * 3) % LAST.length]}${i >= first.length * 2 ? ` ${String.fromCharCode(65 + (i % 26))}.` : ''}`);
export const BIBLE_STUDY_CLASSES: ClassTemplate[] = [
  { name: 'Adults A', teacher: 'Elder Samuel Boateng', room: 'Hall 1', members: people(130, 1), group: "Men's Fellowship" },
  { name: 'Adults B', teacher: 'Deaconess Comfort Ansah', room: 'Hall 2', members: people(120, 5), group: "Women's Fellowship" },
  { name: 'Youth', teacher: 'Bro. Kwesi Appiah', room: 'Youth hall', members: people(90, 9), group: 'Youth Ministry' },
  { name: 'New converts', teacher: 'Mrs. Gifty Amponsah', room: 'Room 4', members: people(30, 13) },
  { name: 'Children 6 to 12', teacher: 'Sis. Akua Darko', room: "Children's block", members: people(100, 3, CHILD_FIRST), group: "Children's Ministry" },
];
const SUNDAY_SESSIONS: SessionTemplate[] = [
  { name: 'Bible Study', type: 'Bible study', offset: -60, duration: 50, venue: 'Classrooms', classes: BIBLE_STUDY_CLASSES, method: 'Roll call' },
  { name: 'Main Service', type: 'Main service', offset: 0, duration: 180, venue: 'Main Auditorium', method: 'Usher desk' },
];
const main = (duration: number, method: AttendanceMethod = 'Self check in', venue?: string): SessionTemplate[] => [{ name: 'Main Service', type: 'Main service', offset: 0, duration, venue, method }];
const isFirst = (iso: string, day: number) => weekday(iso) === day && Number(iso.slice(8)) <= 7;

const RAW_TYPES: RawType[] = [
  {
    id: 'mgs', name: 'Multiplied Grace Service', category: 'Worship service', subType: 'Sunday', color: '#2B4373', icon: 'Church',
    recurrence: { kind: 'weekly', days: [0] }, start: '08:30', duration: 180, venue: 'Main Auditorium', branches: [...BRANCHES],
    sessions: SUNDAY_SESSIONS, methods: ['Usher desk', 'Self check in', 'Roll call'], approval: true,
    skip: (iso, b) => b === 'Ahodwo (Main)' && isFirst(iso, 0),
  },
  {
    id: 'koinonia', name: 'Koinonia Service', category: 'Worship service', subType: 'Special', color: '#6A5FC8', icon: 'Users',
    recurrence: { kind: 'nth', nth: 1, day: 0 }, start: '08:30', duration: 180, venue: 'Main Auditorium', branches: ['Ahodwo (Main)'],
    sessions: SUNDAY_SESSIONS, methods: ['Usher desk', 'Self check in', 'Roll call'], approval: true,
  },
  {
    id: 'sabbath', name: 'Sabbath Delight', category: 'Worship service', subType: 'Special', color: '#1F8A80', icon: 'Sunrise',
    recurrence: { kind: 'nth', nth: 1, day: 6 }, start: '07:00', duration: 120, venue: 'Main Auditorium', branches: ['Ahodwo (Main)'],
    sessions: main(120), methods: ['Self check in', 'Usher desk'], approval: true,
  },
  {
    id: 'midweek', name: 'Midweek Service', category: 'Worship service', subType: 'Midweek', color: '#5B6B8C', icon: 'BookOpen',
    recurrence: { kind: 'weekly', days: [3] }, start: '16:00', duration: 120, venue: 'Main Auditorium', branches: [...BRANCHES],
    sessions: main(120), methods: ['Self check in', 'Usher desk', 'Roll call'], approval: true,
  },
  {
    id: 'gem-online', name: 'GEM Online Prayer', category: 'Worship service', subType: 'Prayer', color: '#B5471B', icon: 'Video',
    recurrence: { kind: 'weekly', days: [1, 5] }, start: '04:30', duration: 90, venue: 'Online', online: 'Zoom 845 220 1931', branches: ['Church wide'],
    sessions: main(90, 'Self check in', 'Zoom'), methods: ['Self check in'], approval: false,
  },
  {
    id: 'three-day', name: 'Three Day Prayer & Fasting', category: 'Worship service', subType: 'Prayer', color: '#A3245A', icon: 'Flame',
    recurrence: { kind: 'nthRun', nth: 2, day: 3, days: 3 }, start: '18:00', duration: 120, venue: 'Main Auditorium', branches: ['Ahodwo (Main)'],
    sessions: main(120), methods: ['Self check in', 'Headcount'], approval: true,
  },
  {
    id: 'all-night', name: 'All Night Prayer', category: 'Worship service', subType: 'Prayer', color: '#1B2A4E', icon: 'Moon',
    recurrence: { kind: 'nth', nth: -1, day: 5 }, start: '22:00', duration: 360, venue: 'Main Auditorium', branches: ['Ahodwo (Main)'],
    sessions: main(360, 'Headcount'), methods: ['Headcount', 'Self check in'], approval: true,
  },
  {
    id: 'gem-fast', name: 'GEM Prayer & Fasting', category: 'Worship service', subType: 'Prayer', color: '#B5471B', icon: 'Flame',
    recurrence: { kind: 'dates', dates: ['2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07', '2027-01-08', '2027-07-05', '2027-07-06', '2027-07-07', '2027-07-08', '2027-07-09'] },
    start: '12:00', duration: 90, venue: 'Online', online: 'Zoom 845 220 1931', branches: ['Church wide'], sessions: main(90, 'Self check in', 'Zoom'), methods: ['Self check in'], approval: false,
  },
  {
    id: 'special-prayer', name: 'Special prayer requests', category: 'Worship service', subType: 'Prayer', color: '#8A5A12', icon: 'HeartHandshake',
    recurrence: { kind: 'nth', nth: -1, day: 2 }, start: '10:00', duration: 120, venue: 'Pastors\' conference room', branches: ['Ahodwo (Main)'],
    sessions: [{ name: 'Pastors\' prayer', type: 'Prayer', offset: 0, duration: 120, method: 'Roll call' }], methods: ['Roll call'], approval: false,
  },
  {
    id: 'homecell', name: 'Homecell meetings', category: 'Small group meeting', subType: 'Homecell', color: '#4A6114', icon: 'Home',
    recurrence: { kind: 'weekly', days: [4] }, start: '18:30', duration: 90, venue: 'Members\' homes', branches: ['Ahodwo (Main)'],
    sessions: main(90, 'Roll call'), methods: ['Roll call'], approval: false,
  },
  {
    id: 'dept', name: 'Department meetings', category: 'Small group meeting', subType: 'Department', color: '#1F6FB2', icon: 'Briefcase',
    recurrence: { kind: 'weekly', days: [6] }, start: '16:00', duration: 120, venue: 'Department rooms', branches: ['Ahodwo (Main)'],
    sessions: main(120, 'Roll call'), methods: ['Roll call'], approval: false,
  },
];

export function recurrenceLabel(t: ServiceType) {
  const day = (n: number) => ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][n];
  const r = t.recurrence;
  const at = fmtTime(t.start);
  if (r.kind === 'weekly') return `Every ${r.days.map((x) => day(x)).join(' and ')} ${at}`;
  if (r.kind === 'nth') return `${r.nth === -1 ? 'Last' : ['First', 'Second', 'Third', 'Fourth'][r.nth - 1]} ${day(r.day)} monthly ${at}`;
  if (r.kind === 'nthRun') return `Monthly, ${r.days} days from the ${['first', 'second', 'third'][r.nth - 1]} ${day(r.day)}`;
  if (r.kind === 'dates') return 'Start of year and Q3';
  if (r.kind === 'annual') return `Every ${r.day} ${fmtDay(`2027-${String(r.month).padStart(2, '0')}-01`, { month: 'long' })} ${at}`;
  return 'Ad hoc';
}

export function occurs(r: Recurrence, iso: string): boolean {
  const wd = weekday(iso);
  const dom = Number(iso.slice(8));
  const last = new Date(Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)), 0)).getUTCDate(); // days in the month
  if (r.kind === 'weekly') return r.days.includes(wd);
  if (r.kind === 'nth') return wd === r.day && (r.nth === -1 ? dom > last - 7 : Math.ceil(dom / 7) === r.nth);
  if (r.kind === 'nthRun') {
    for (let k = 0; k < r.days; k++) {
      const s = addDays(iso, -k);
      if (s.slice(0, 7) === iso.slice(0, 7) && weekday(s) === r.day && Math.ceil(Number(s.slice(8)) / 7) === r.nth) return true;
    }
    return false;
  }
  if (r.kind === 'dates') return r.dates.includes(iso);
  if (r.kind === 'annual') return Number(iso.slice(5, 7)) === r.month && dom === r.day;
  return false;
}

/* ---------------- people ---------------- */

const POOL = [
  'Ama Owusu', 'Kwame Asare', 'Gifty Amponsah', 'Emmanuel Kusi', 'Comfort Ansah', 'Priscilla Adjei', 'Richard Tetteh', 'Esi Ampofo', 'Kofi Boateng', 'Akosua Frimpong',
  'Samuel Osei', 'Efua Mensah', 'Yaw Owusu', 'Adwoa Mensah', 'Nana Ama Serwaa', 'Daniel Appiah', 'Grace Antwi', 'Beatrice Osei', 'Michael Darko', 'Abigail Asante',
  'Patience Amoah', 'Kwabena Frimpong', 'Joyce Agyeman', 'Isaac Boakye', 'Felicia Nkansah', 'Prince Kusi', 'Vida Ofori', 'Eric Mensah', 'Linda Asamoah', 'Francis Amoako',
  'Mercy Owusu', 'George Ankrah', 'Rita Asantewaa', 'Bernard Sarpong', 'Hannah Opoku', 'Collins Agyei', 'Lydia Quaye', 'Stephen Yeboah', 'Doris Acheampong', 'Ebenezer Nyarko',
];
export const PREACHERS = ['Rev. Kwabena Asante', 'Rev. Daniel Mensah', 'Pastor Kwesi Osei', 'Rev. Mrs. Agnes Mensah', 'Pastor Samuel Ofori', 'Rev. Isaac Owusu-Ansah'];
export const initialsOf = (n: string) =>
  n.replace(/^((Rev|Mrs|Mr|Bro|Sis|Dr)\.|Pastor|Elder|Deaconess|Deacon)\s+/g, '').replace(/^Mrs\.\s+/, '').split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

function seeded(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}

/* ---------------- rosters ---------------- */

export type DutyStatus = 'Pending' | 'Confirmed' | 'Declined' | 'Swapped';
export interface Duty {
  id: string;
  role: string;
  person: string | null;
  status: DutyStatus;
  reason?: string;
  swap?: { with: string; reason: string; status: 'Requested' | 'Approved' | 'Rejected'; by: string };
}

/** Which department fills each roster role. */
export const ROLE_DEPARTMENT: Record<string, string> = {
  Preacher: 'Pastoral', MC: 'Worship', 'Prayer leader': 'Worship', 'P&W leader': 'Music', Singers: 'Music', Instrumentalists: 'Music', 'Bible study teachers': 'Teaching',
  Ushers: 'Ushering', Protocol: 'Protocol', Media: 'Media', Sound: 'Media', 'Children teachers': "Children's ministry", Counters: 'Finance', Hospitality: 'Hospitality', Security: 'Security',
};
export const DEPARTMENT_MEMBERS: Record<string, string[]> = {
  Pastoral: ['Rev. Kwabena Asante', 'Rev. Daniel Mensah', 'Pastor Kwesi Osei', 'Rev. Mrs. Agnes Mensah', 'Pastor Samuel Ofori', 'Rev. Isaac Owusu-Ansah'],
  Worship: ['Kwame Asare', 'Nana Ama Serwaa', 'Samuel Osei', 'Comfort Ansah', 'Eric Mensah', 'Patience Amoah', 'Bernard Sarpong'],
  Music: ['Stephen Yeboah', 'Abigail Asante', 'Akosua Frimpong', 'Michael Darko', 'Lydia Quaye', 'Prince Kusi', 'Rita Asantewaa', 'George Ankrah', 'Vida Ofori', 'Hannah Opoku'],
  Teaching: ['Elder Samuel Boateng', 'Deaconess Comfort Ansah', 'Bro. Kwesi Appiah', 'Mrs. Gifty Amponsah', 'Sis. Akua Darko', 'Doris Acheampong'],
  Ushering: ['Kofi Agyemang', 'Ama Owusu', 'Yaw Owusu', 'Adwoa Mensah', 'Grace Antwi', 'Beatrice Osei', 'Felicia Nkansah', 'Mercy Owusu', 'Linda Asamoah', 'Francis Amoako'],
  Protocol: ['Daniel Appiah', 'Kwabena Frimpong', 'Joyce Agyeman', 'Ebenezer Nyarko'],
  Media: ['Richard Tetteh', 'Collins Agyei', 'Emmanuel Kusi', 'Isaac Boakye', 'Stephen Yeboah'],
  "Children's ministry": ['Esi Ampofo', 'Priscilla Adjei', 'Hannah Opoku', 'Efua Mensah'],
  Finance: ['Kofi Agyemang', 'Kofi Boateng', 'Gifty Amponsah', 'Bernard Sarpong', 'Linda Asamoah'],
  Hospitality: ['Efua Mensah', 'Patience Amoah', 'Joyce Agyeman', 'Rita Asantewaa'],
  Security: ['Collins Agyei', 'George Ankrah', 'Ebenezer Nyarko', 'Kwabena Frimpong'],
};
export const departmentOf = (role: string) => ROLE_DEPARTMENT[role] ?? 'Other';
const AHODWO_PEOPLE = new Set(Object.values(DEPARTMENT_MEMBERS).flat());
const BRANCH_POOLS = new Map<string, string[]>();
/** Branches run one smaller team of their own, so nobody is double booked across branches. */
export const branchPool = (branch: Scope) => {
  if (!BRANCH_POOLS.has(branch)) BRANCH_POOLS.set(branch, people(40, 40 + BRANCHES.indexOf(branch as Branch) * 17).filter((n) => !AHODWO_PEOPLE.has(n)).slice(0, 24));
  return BRANCH_POOLS.get(branch)!;
};
const isMain = (b?: Scope) => !b || b === 'Ahodwo (Main)' || b === 'Church wide';
export const membersFor = (role: string, branch?: Scope) => (isMain(branch) ? DEPARTMENT_MEMBERS[departmentOf(role)] ?? POOL : branchPool(branch!));
/** People who should not be rostered right now. */
export const UNAVAILABLE: Record<string, string> = { 'Grace Antwi': 'On leave until 31 Jan', 'Isaac Boakye': 'Exempt (medical)' };
const SUNDAY_ROLES: [string, number][] = [
  ['Preacher', 1], ['MC', 1], ['Prayer leader', 1], ['P&W leader', 1], ['Singers', 4], ['Instrumentalists', 3], ['Bible study teachers', 5],
  ['Ushers', 6], ['Protocol', 2], ['Media', 2], ['Sound', 1], ['Children teachers', 2], ['Counters', 2], ['Hospitality', 2], ['Security', 2],
];
const SMALL_ROLES: [string, number][] = [['Preacher', 1], ['MC', 1], ['Prayer leader', 1], ['P&W leader', 1], ['Ushers', 2], ['Counters', 2]];
export const ROSTER_ROLES = SUNDAY_ROLES.map(([r]) => r);

/* ---------------- type defaults and registry ---------------- */

const MAIN_180: [string, number][] = [['Call to worship', 10], ['Praise & worship', 30], ['Prayer', 15], ['Scripture reading', 10], ['Announcements', 15], ['Offering', 15], ['Sermon', 60], ['Altar call', 15], ['Benediction', 10]];
function defaultOrder(t: RawType): SegmentTemplate[] {
  return t.sessions.flatMap((ses, i): SegmentTemplate[] => {
    const seg = (list: [string, number][]) => list.map(([name, minutes]) => ({ name, minutes, session: i }));
    // Bible study runs in classes at once, so it is one item on the order of service and is timed as one.
    if (ses.type === 'Bible study') return seg([['Bible study', ses.duration]]);
    if (ses.duration >= 180) return seg(MAIN_180);
    if (t.subType === 'Prayer' || ses.type === 'Prayer') return seg([['Call to worship', 10], ['Praise & worship', 20], ['Prayer', ses.duration - 40], ['Benediction', 10]]);
    if (ses.duration < 100) return seg([['Opening prayer', 10], ['Lesson', ses.duration - 30], ['Discussion', 15], ['Benediction', 5]]);
    return seg([['Call to worship', 5], ['Praise & worship', 25], ['Prayer', 15], ['Announcements', 10], ['Offering', 10], ['Sermon', ses.duration - 75], ['Benediction', 10]]);
  });
}
function defaultRoles(t: RawType): [string, number][] {
  if (t.category === 'Small group meeting' || t.branches.includes('Church wide') || t.id === 'special-prayer') return [];
  return t.subType === 'Sunday' || t.id === 'koinonia' ? SUNDAY_ROLES : SMALL_ROLES;
}
export const SERVICE_TYPES: ServiceType[] = RAW_TYPES.map((t) => ({
  status: 'Active',
  checkIn: t.checkIn ?? { before: 30, after: 60 },
  countsAbsentee: t.category === 'Worship service' && t.subType !== 'Prayer',
  order: defaultOrder(t),
  rosterRoles: t.rosterRoles ?? defaultRoles(t),
  ...t,
  sessions: t.sessions.map((x) => ({ audience: x.classes ? 'A class' : 'Everyone', ...x })),
}));
export { defaultOrder, defaultRoles };

/** Live lookup so types saved in the wizard resolve everywhere. ServicesContext keeps it in step with its state. */
const TYPE_REGISTRY = new Map(SERVICE_TYPES.map((t) => [t.id, t]));
export const registerType = (t: ServiceType) => TYPE_REGISTRY.set(t.id, t);
export const typeById = (id: string) => TYPE_REGISTRY.get(id)!;

/* ---------------- approvals ---------------- */

export const APPROVAL_STEPS = ['Resident Pastor', 'Head of Administration', 'General Overseer'] as const;
export type ApprovalStatus = 'Draft' | 'In review' | 'Returned' | 'Approved' | 'Not needed';
export interface ApprovalEvent {
  at: string;
  by: string;
  action: 'Submitted' | 'Approved' | 'Returned' | 'Comment';
  step?: string;
  comment?: string;
}
export interface Approval {
  status: ApprovalStatus;
  /** Index into the chain of the step now waiting (In review), or that returned it. */
  step: number;
  history: ApprovalEvent[];
  due?: string;
}

/* ---------------- instances ---------------- */

export interface ServiceClass {
  name: string;
  teacher: string;
  room: string;
  /** Class list; shared with the type until edited. */
  members: string[];
  group?: string;
  /** Names marked present at roll call. */
  roll?: string[];
  present?: number;
}
export interface Session {
  id: string;
  name: string;
  type: SessionType;
  start: string;
  end: string;
  venue: string;
  facilitators: string[];
  method: AttendanceMethod;
  classes?: ServiceClass[];
  /** Present count once attendance is taken. */
  present?: number;
  audience: Audience;
  capacity?: number;
  online?: string;
  /** Missing this session counts towards absentee rules. Unset on Bible study follows Settings > Services. */
  countsAbsentee?: boolean;
}

/** Whether missing a session counts for absentees, with Bible study following the church setting unless the session says otherwise. */
export const countsForAbsentee = (s: Session, bibleStudyCounts: boolean) => s.countsAbsentee ?? (s.type === 'Bible study' ? bibleStudyCounts : true);

export interface ServiceOccurrence {
  id: string;
  typeId: string;
  name: string;
  date: string;
  start: string;
  end: string;
  /** End date for services that run past midnight (All Night Prayer). */
  endDate: string;
  branch: Scope;
  venue: string;
  online?: string;
  sessions: Session[];
  roster: Duty[];
  approval: Approval;
  expected: number;
  present?: number;
  visitors?: number;
  /** Live attendance page in the Attendance module, when one exists. */
  attendanceId?: string;
  notes?: string;
  order: Segment[];
  version: number;
  /** Roster sent to the people on it. */
  rosterPublished?: boolean;
}

export interface Segment {
  id: string;
  name: string;
  person: string | null;
  minutes: number;
  notes?: string;
  /** Session the segment belongs to. */
  session: string;
}
/** Who leads a segment by default, from the roster. */
const SEGMENT_ROLE: Record<string, string> = { Sermon: 'Preacher', 'Call to worship': 'MC', Announcements: 'MC', 'Praise & worship': 'P&W leader', Prayer: 'Prayer leader', Benediction: 'Preacher', 'Altar call': 'Preacher' };
export const segmentTotals = (s: Pick<ServiceOccurrence, 'sessions' | 'order'>) =>
  s.sessions.map((ses) => {
    const planned = s.order.filter((o) => o.session === ses.id).reduce((n, o) => n + o.minutes, 0);
    return { session: ses, planned, slot: toMin(ses.end) - toMin(ses.start) + (toMin(ses.end) < toMin(ses.start) ? 1440 : 0) };
  });
/** Start time of each segment, running from its session's start. */
export function segmentStarts(s: Pick<ServiceOccurrence, 'sessions' | 'order'>) {
  const clock = new Map(s.sessions.map((x) => [x.id, toMin(x.start)]));
  return s.order.map((o) => {
    const at = clock.get(o.session) ?? 0;
    clock.set(o.session, at + o.minutes);
    return fromMin(at);
  });
}
/** An approval step counts as done when approved since the latest submission. */
export function stepDone(a: Approval, step: string) {
  let last = -1;
  a.history.forEach((h, i) => h.action === 'Submitted' && (last = i));
  return a.history.some((h, i) => i > last && h.action === 'Approved' && h.step === step);
}

const EXPECTED: Record<string, number> = { mgs: 2200, koinonia: 2600, sabbath: 640, midweek: 720, 'gem-online': 260, 'three-day': 480, 'all-night': 900, 'gem-fast': 340, 'special-prayer': 24, homecell: 1150, dept: 380 };
const branchFactor = (b: Scope) => (b === 'Ahodwo (Main)' || b === 'Church wide' ? 1 : 0.08 + (BRANCHES.indexOf(b as Branch) % 4) * 0.05);

function buildRoster(t: ServiceType, id: string, date: string, branch: Scope): Duty[] {
  if (!t.rosterRoles.length) return [];
  const rand = seeded(`roster-${id}`);
  // Branches run leaner teams than Ahodwo.
  const roles = branch === 'Ahodwo (Main)' || t.rosterRoles !== SUNDAY_ROLES ? t.rosterRoles : SMALL_ROLES;
  const past = date < SVC_TODAY;
  const days = daysBetween(SVC_TODAY, date);
  const out: Duty[] = [];
  roles.forEach(([role, n]) => {
    for (let i = 0; i < n; i++) {
      // Pick from the department, avoiding people already on this service and anyone unavailable.
      // The demo member's duties are seeded by hand.
      const pool = membersFor(role, branch).filter((m) => !UNAVAILABLE[m] && m !== 'Kofi Agyemang' && !out.some((d) => d.person === m));
      const person = role === 'Bible study teachers' && BIBLE_STUDY_CLASSES[i] && isMain(branch) ? BIBLE_STUDY_CLASSES[i].teacher : pool.length ? pool[Math.floor(rand() * pool.length)] : POOL[Math.floor(rand() * POOL.length)];
      // Further out, more duties are still unassigned or waiting for a reply.
      const unfilled = !past && rand() < (days > 14 ? 0.35 : days > 7 ? 0.12 : 0.04) && role !== 'Preacher';
      const status: DutyStatus = past ? 'Confirmed' : rand() < (days > 7 ? 0.35 : 0.75) ? 'Confirmed' : 'Pending';
      out.push({ id: `${id}-d${out.length}`, role, person: unfilled ? null : person, status: unfilled ? 'Pending' : status });
    }
  });
  return out;
}

function buildApproval(t: ServiceType, date: string, branch: Scope): Approval {
  if (!t.approval) return { status: 'Not needed', step: 0, history: [] };
  const sat = addDays(date, -((weekday(date) + 1) % 7) - 1); // the week before
  // Everything up to Friday is signed off; the coming Sunday is still moving through the chain.
  if (date <= addDays(SVC_TODAY, 2)) {
    return {
      status: 'Approved', step: 3, history: [
        { at: `${addDays(date, -6)}T10:00:00Z`, by: 'Abena Osei', action: 'Submitted' },
        { at: `${addDays(date, -5)}T09:00:00Z`, by: 'Rev. Daniel Mensah', action: 'Approved', step: APPROVAL_STEPS[0] },
        { at: `${addDays(date, -4)}T11:00:00Z`, by: 'Mrs. Joyce Badu', action: 'Approved', step: APPROVAL_STEPS[1] },
        { at: `${addDays(date, -3)}T16:00:00Z`, by: 'Rev. Kwabena Asante', action: 'Approved', step: APPROVAL_STEPS[2] },
      ],
    };
  }
  const days = daysBetween(SVC_TODAY, date);
  const drafter = branch === 'Ahodwo (Main)' ? 'Abena Osei' : `${branch} secretary`;
  const pastor = branch === 'Ahodwo (Main)' ? 'Rev. Daniel Mensah' : `${branch} pastor`;
  if (days > 7) return { status: 'Draft', step: 0, history: [], due: sat };
  const sub = { at: `${addDays(SVC_TODAY, -2)}T10:00:00Z`, by: drafter, action: 'Submitted' as const };
  const rp = { at: `${addDays(SVC_TODAY, -1)}T09:30:00Z`, by: pastor, action: 'Approved' as const, step: APPROVAL_STEPS[0] };
  const idx = BRANCHES.indexOf(branch as Branch);
  if (idx % 3 === 0) return { status: 'In review', step: 1, history: [sub, rp], due: sat };
  if (idx % 3 === 1) return { status: 'In review', step: 0, history: [sub], due: sat };
  return { status: 'In review', step: 2, history: [sub, rp, { at: `${SVC_TODAY}T08:15:00Z`, by: 'Mrs. Joyce Badu', action: 'Approved', step: APPROVAL_STEPS[1] }], due: sat };
}

/** Attendance module pages that line up with an instance. */
const ATTENDANCE_LINKS: Record<string, string> = { 'midweek-ahodwo-main-2026-12-23': 'svc-mid-2312' };
const key = (b: Scope) => b.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, '');

export function makeInstance(t: ServiceType, date: string, branch: Scope, start = t.start): ServiceOccurrence {
  const id = `${t.id}-${key(branch)}-${date}`;
  const rand = seeded(id);
  const startMin = toMin(start);
  const sessions: Session[] = t.sessions.map((s, i) => ({
    id: `${id}-s${i}`,
    name: s.name,
    type: s.type,
    start: fromMin(startMin + s.offset),
    end: fromMin(startMin + s.offset + s.duration),
    venue: s.venue ?? t.venue,
    facilitators: s.classes ? s.classes.map((c) => c.teacher) : [],
    method: s.method,
    // Branches run smaller classes than Ahodwo.
    classes: s.classes?.map((c) => ({ ...c, members: branch === 'Ahodwo (Main)' || !c.members ? c.members ?? [] : c.members.slice(0, Math.max(6, Math.round(c.members.length * branchFactor(branch)))) })),
    audience: s.audience ?? (s.classes ? 'A class' : 'Everyone'),
    capacity: s.capacity,
    online: t.online,
    countsAbsentee: s.countsAbsentee ?? (s.type === 'Main service' ? t.countsAbsentee : s.type === 'Bible study' ? undefined : t.countsAbsentee),
  }));
  const endMin = Math.max(...t.sessions.map((s) => startMin + s.offset + s.duration));
  const expected = Math.round((EXPECTED[t.id] ?? 300) * branchFactor(branch) * (0.92 + rand() * 0.16));
  const past = date < SVC_TODAY;
  const roster = buildRoster(t, id, date, branch);
  const preacher = roster.find((r) => r.role === 'Preacher')?.person;
  if (preacher && sessions[sessions.length - 1].type === 'Main service') sessions[sessions.length - 1].facilitators = [preacher];
  const order: Segment[] = t.order.map((o, i) => ({
    id: `${id}-o${i}`,
    name: o.name,
    minutes: o.minutes,
    session: sessions[o.session]?.id ?? sessions[0].id,
    person: (SEGMENT_ROLE[o.name] && roster.find((r) => r.role === SEGMENT_ROLE[o.name] && r.status !== 'Declined')?.person) || null,
  }));
  if (past) {
    sessions.forEach((s) => {
      if (s.classes?.length) {
        s.classes.forEach((c) => (c.present = Math.round(c.members.length * (0.74 + rand() * 0.18))));
        s.present = s.classes.reduce((n, c) => n + (c.present ?? 0), 0);
      } else s.present = Math.round(expected * (s.type === 'Bible study' ? 0.2 : 0.88 + rand() * 0.1));
    });
  }
  return {
    id, typeId: t.id, name: t.name, date, start: fromMin(startMin + Math.min(0, ...t.sessions.map((s) => s.offset))), end: fromMin(endMin),
    endDate: endMin >= 1440 ? addDays(date, 1) : date, branch, venue: t.venue, online: t.online, sessions, roster,
    approval: buildApproval(t, date, branch), expected,
    present: past ? sessions[sessions.length - 1].present : undefined,
    visitors: past ? Math.round(expected * 0.02) : undefined,
    attendanceId: ATTENDANCE_LINKS[id],
    order,
    version: 1,
    rosterPublished: date < '2027-01-04' && roster.length > 0,
  };
}

/** Instances from 30 Nov 2026 to 7 Mar 2027 (weekly types) and all of 2027 (monthly and dated types, for the almanac). */
function generate(): ServiceOccurrence[] {
  const out: ServiceOccurrence[] = [];
  for (const t of SERVICE_TYPES) out.push(...instancesFor(t, '2026-11-30', t.recurrence.kind === 'weekly' ? '2027-02-28' : '2027-12-31'));
  return out;
}
export function instancesFor(t: ServiceType, from: string, to: string) {
  const out: ServiceOccurrence[] = [];
  for (let iso = from; iso <= to; iso = addDays(iso, 1)) {
    if (!occurs(t.recurrence, iso)) continue;
    for (const b of t.branches) if (!t.skip?.(iso, b)) out.push(makeInstance(t, iso, b));
  }
  return out;
}

export const INITIAL_INSTANCES: ServiceOccurrence[] = (() => {
  const list = generate();
  const find = (id: string) => list.find((x) => x.id === id)!;

  // Branch 3's Sunday schedule was returned by its pastor.
  const b3 = find('mgs-branch-3-2026-12-27');
  b3.approval = {
    status: 'Returned', step: 0, due: '2026-12-26', history: [
      { at: '2026-12-21T10:00:00Z', by: 'Branch 3 secretary', action: 'Submitted' },
      { at: '2026-12-22T14:20:00Z', by: 'Pastor Kwesi Osei', action: 'Returned', step: APPROVAL_STEPS[0], comment: 'Sermon slot runs 20 minutes over. Trim announcements and add the Akwaaba welcome.' },
    ],
  };
  b3.order = b3.order.map((o) => (o.name === 'Sermon' ? { ...o, minutes: 80 } : o));
  // Two declined duties in the next fortnight.
  const sun27 = find('mgs-ahodwo-main-2026-12-27');
  const mc = sun27.roster.find((r) => r.role === 'MC')!;
  Object.assign(mc, { person: 'Kwame Asare', status: 'Declined', reason: 'Travelling to Accra' });
  const jan3 = find('koinonia-ahodwo-main-2027-01-03');
  const sound = jan3.roster.find((r) => r.role === 'Sound')!;
  Object.assign(sound, { person: 'Collins Agyei', status: 'Declined', reason: 'Working that day' });
  jan3.approval = { status: 'In review', step: 0, due: '2026-12-30', history: [{ at: '2026-12-22T16:00:00Z', by: 'Abena Osei', action: 'Submitted' }] };
  jan3.notes = 'Koinonia: all departments sit together. Communion after the sermon.';

  // Kofi Agyemang (the member persona) ushers and counts at Ahodwo.
  const give = (id: string, role: string, status: DutyStatus) => {
    const inst = find(id);
    const slot = inst.roster.find((r) => r.role === role && r.person !== 'Kofi Agyemang' && r.status !== 'Declined');
    if (!slot) return;
    inst.roster.forEach((r) => r.person === 'Kofi Agyemang' && r !== slot && (r.person = 'Francis Amoako'));
    Object.assign(slot, { person: 'Kofi Agyemang', status });
  };
  give('mgs-ahodwo-main-2026-12-13', 'Ushers', 'Confirmed');
  give('mgs-ahodwo-main-2026-12-20', 'Counters', 'Confirmed');
  give('mgs-ahodwo-main-2026-12-27', 'Ushers', 'Pending');
  give('koinonia-ahodwo-main-2027-01-03', 'Counters', 'Confirmed');
  give('mgs-ahodwo-main-2027-01-10', 'Ushers', 'Pending');
  // A swap waiting on the pastor.
  const jan10 = find('mgs-ahodwo-main-2027-01-10');
  const pw = jan10.roster.find((r) => r.role === 'P&W leader')!;
  Object.assign(pw, { person: 'Stephen Yeboah', status: 'Confirmed', swap: { with: 'Abigail Asante', reason: 'Choir rehearsal clash in Accra', status: 'Requested', by: 'Stephen Yeboah' } });
  // Someone on leave is still on a January roster, so the planner warns.
  const jan17 = find('mgs-ahodwo-main-2027-01-17');
  const usher = jan17.roster.find((r) => r.role === 'Ushers')!;
  Object.assign(usher, { person: 'Grace Antwi', status: 'Pending' });
  return list.sort((a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start));
})();

export const rosterStats = (s: ServiceOccurrence) => {
  const filled = s.roster.filter((r) => r.person && r.status !== 'Declined').length;
  return {
    total: s.roster.length,
    filled,
    confirmed: s.roster.filter((r) => r.person && r.status === 'Confirmed').length,
    declined: s.roster.filter((r) => r.status === 'Declined').length,
    open: s.roster.filter((r) => !r.person).length,
    pct: s.roster.length ? Math.round((filled / s.roster.length) * 100) : 100,
  };
};

/* ---------------- planning approvals (calendar, almanac, events) ---------------- */

export type PlanKind = 'Monthly calendar' | 'Almanac' | 'Event';
export interface PlanApproval {
  id: string;
  kind: PlanKind;
  title: string;
  scope: Scope;
  submittedBy: string;
  steps: string[];
  approval: Approval;
  refId?: string;
  /** 'YYYY-MM' for a monthly calendar, 'YYYY' for an almanac. */
  period?: string;
  version?: number;
  /** Services generated when the monthly calendar was approved. */
  generated?: number;
}
export const planId = (kind: 'cal' | 'almanac', period: string, scope?: Scope) => (kind === 'almanac' ? `plan-almanac-${period}` : `plan-cal-${period}-${(scope ?? 'Ahodwo (Main)').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, '')}`);
export const INITIAL_PLAN_APPROVALS: PlanApproval[] = [
  { id: 'plan-cal-2026-12-ahodwo-main', kind: 'Monthly calendar', title: 'December 2026 calendar', scope: 'Ahodwo (Main)', period: '2026-12', submittedBy: 'Abena Osei', steps: ['General Overseer'], approval: { status: 'Approved', step: 1, history: [{ at: '2026-11-20T10:00:00Z', by: 'Abena Osei', action: 'Submitted' }, { at: '2026-11-24T15:00:00Z', by: 'Rev. Kwabena Asante', action: 'Approved', step: 'General Overseer' }] } },
  { id: 'plan-cal-2027-01-ahodwo-main', kind: 'Monthly calendar', title: 'January 2027 calendar', scope: 'Ahodwo (Main)', period: '2027-01', submittedBy: 'Abena Osei', steps: ['General Overseer'], approval: { status: 'In review', step: 0, due: '2026-12-28', history: [{ at: '2026-12-18T11:00:00Z', by: 'Abena Osei', action: 'Submitted' }] } },
  { id: 'plan-cal-2027-01-branch-2', kind: 'Monthly calendar', title: 'January 2027 calendar', scope: 'Branch 2', period: '2027-01', submittedBy: 'Branch 2 secretary', steps: ['General Overseer'], approval: { status: 'In review', step: 0, due: '2026-12-28', history: [{ at: '2026-12-19T09:00:00Z', by: 'Branch 2 secretary', action: 'Submitted' }] } },
  { id: 'plan-cal-2027-02-ahodwo-main', kind: 'Monthly calendar', title: 'February 2027 calendar', scope: 'Ahodwo (Main)', period: '2027-02', submittedBy: 'Abena Osei', steps: ['General Overseer'], approval: { status: 'Approved', step: 1, history: [{ at: '2026-12-10T10:00:00Z', by: 'Abena Osei', action: 'Submitted' }, { at: '2026-12-12T08:00:00Z', by: 'Rev. Kwabena Asante', action: 'Approved', step: 'General Overseer' }] } },
  { id: 'plan-almanac-2027', kind: 'Almanac', title: '2027 annual almanac', scope: 'Church wide', period: '2027', version: 2, submittedBy: 'Mrs. Joyce Badu', steps: ['General Overseer'], approval: { status: 'In review', step: 0, due: '2026-12-31', history: [
    { at: '2026-11-28T09:00:00Z', by: 'Mrs. Joyce Badu', action: 'Submitted' },
    { at: '2026-12-04T17:30:00Z', by: 'Rev. Kwabena Asante', action: 'Returned', step: 'General Overseer', comment: 'Add the Gospel 360 dates and move the anniversary to 14 March.' },
    { at: '2026-12-15T09:00:00Z', by: 'Mrs. Joyce Badu', action: 'Submitted', comment: 'Version 2: Gospel 360 added, anniversary moved.' },
  ] } },
  { id: 'plan-event-charis-fire', kind: 'Event', title: 'Charis Fire Convention 2027', scope: 'Church wide', submittedBy: 'Deacon Francis Amoako', steps: ['Head of Administration', 'General Overseer'], refId: 'ev-charis-fire', approval: { status: 'In review', step: 1, due: '2027-01-15', history: [{ at: '2026-12-19T10:00:00Z', by: 'Deacon Francis Amoako', action: 'Submitted' }, { at: '2026-12-21T12:00:00Z', by: 'Mrs. Joyce Badu', action: 'Approved', step: 'Head of Administration' }] } },
];

/* ---------------- events ---------------- */

export type EventType = 'Camp' | 'Convention' | 'Conference' | 'Prayer' | 'Outreach' | 'Anniversary' | 'Retreat';
export type EventStatus = 'Draft' | 'Scheduled' | 'Registration open' | 'Full' | 'Closed' | 'Ongoing' | 'Completed';
export interface ChurchEvent {
  id: string;
  name: string;
  type: EventType;
  start: string;
  end: string;
  startTime: string;
  endTime: string;
  venue: string;
  scope: Scope;
  color: string;
  status: EventStatus;
  coordinator: string;
  registration?: { capacity: number; registered: number; waitlist: number; opens: string; closes: string; fee: string; unpaid?: number };
  blurb: string;
  /** Full wizard configuration; older seeds get one from eventSetup(). */
  setup?: EventSetup;
  /** Uploaded banner as a data URL; falls back to the event colour. */
  banner?: string;
}

/* ---------------- event setup (S12) and registration form (S13) ---------------- */

export type Visibility = 'Public' | 'Members only' | 'Group only' | 'Invite only';
export type PayMethod = 'Cash' | 'MoMo' | 'Bank' | 'Payment link';
export type WhoCanRegister = 'Anyone' | 'Members only' | 'Specific groups' | 'Age range';
export type FieldKind = 'text' | 'number' | 'date' | 'dropdown' | 'multi' | 'yesno' | 'file' | 'tshirt' | 'emergency' | 'medical' | 'guardian' | 'consent';
export const FIELD_KINDS: { kind: FieldKind; label: string; hint: string }[] = [
  { kind: 'text', label: 'Text', hint: 'Short answer' },
  { kind: 'number', label: 'Number', hint: 'Whole number' },
  { kind: 'date', label: 'Date', hint: 'Date picker' },
  { kind: 'dropdown', label: 'Dropdown', hint: 'Pick one' },
  { kind: 'multi', label: 'Multi choice', hint: 'Pick any' },
  { kind: 'yesno', label: 'Yes / no', hint: 'Two buttons' },
  { kind: 'file', label: 'File upload', hint: 'Photo or PDF' },
  { kind: 'tshirt', label: 'T shirt size', hint: 'XS to XXL' },
  { kind: 'emergency', label: 'Emergency contact', hint: 'Name and phone' },
  { kind: 'medical', label: 'Medical / dietary', hint: 'Conditions, allergies' },
  { kind: 'guardian', label: 'Guardian details', hint: 'Only shown under 18' },
  { kind: 'consent', label: 'Consent', hint: 'Checkbox with terms' },
];
export const TSHIRT_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
export interface FormField {
  id: string;
  kind: FieldKind;
  label: string;
  required: boolean;
  visibleTo: 'Registrant' | 'Coordinator only';
  options?: string[];
  /** Consent text, shown behind a tooltip. */
  help?: string;
  showIf?: { field: string; equals: string };
  /** Default fields: prefilled from the person record for known members. */
  prefill?: keyof typeof PREFILL_FROM;
}
export const PREFILL_FROM = { name: 'Kofi Agyemang', phone: '024 412 0412', branch: 'Ahodwo (Main)', gender: 'Male', age: '34' } as const;
export const DEFAULT_FIELDS: FormField[] = [
  { id: 'f-name', kind: 'text', label: 'Full name', required: true, visibleTo: 'Registrant', prefill: 'name' },
  { id: 'f-phone', kind: 'text', label: 'Phone', required: true, visibleTo: 'Registrant', prefill: 'phone' },
  { id: 'f-branch', kind: 'dropdown', label: 'Branch', required: true, visibleTo: 'Registrant', prefill: 'branch' },
  { id: 'f-gender', kind: 'dropdown', label: 'Gender', required: true, visibleTo: 'Registrant', options: ['Male', 'Female'], prefill: 'gender' },
  { id: 'f-age', kind: 'number', label: 'Age', required: true, visibleTo: 'Registrant', prefill: 'age' },
];
export interface Ticket {
  id: string;
  name: string;
  price: number;
  /** Early bird price ends on this date. */
  until?: string;
}
export interface ProgrammeSession {
  id: string;
  day: string;
  name: string;
  start: string;
  end: string;
  room: string;
  speaker: string;
  method: AttendanceMethod;
}
export interface EventSetup {
  description: string;
  coordinators: string[];
  visibility: Visibility;
  visibleGroups: string[];
  multiDay: boolean;
  online?: string;
  address: string;
  rooms: string[];
  programme: ProgrammeSession[];
  reg: { required: boolean; opens: string; closes: string; capacity: number; waitlist: boolean; approval: boolean; who: WhoCanRegister; groups: string[]; ageMin: number; ageMax: number; others: boolean };
  paid: boolean;
  tickets: Ticket[];
  methods: PayMethod[];
  partial: boolean;
  waivers: boolean;
  incomeCategory: string;
  logistics: {
    accommodation: { on: boolean; rooms: { name: string; capacity: number; gender: 'Male' | 'Female' | 'Mixed' }[] };
    teams: { on: boolean; names: string[] };
    transport: { on: boolean; points: string[] };
    meals: { on: boolean; sessions: string[] };
    tshirt: boolean;
    medical: boolean;
    guardian: boolean;
    volunteers: [string, number][];
  };
  comms: { confirmation: string; reminders: string[]; payment: string; waitlist: string };
  form: FormField[];
}
export const INCOME_CATEGORIES = ['Church programmes', 'Camp and convention fees', 'Missions', 'Special offerings'];
export const REMINDERS = ['7 days before', '1 day before', 'Morning of'];
export const DEFAULT_COMMS: EventSetup['comms'] = {
  confirmation: 'Hi {first_name}, you are registered for {event}. Reg no {reg_no}. Show this QR at check in: {qr_link}',
  reminders: ['7 days before', '1 day before'],
  payment: 'Hi {first_name}, your balance for {event} is GHS {balance}. Pay at church, by MoMo or bank and send the reference.',
  waitlist: 'Good news {first_name}! A place opened at {event}. Your registration {reg_no} is now confirmed.',
};
const money = (n: number) => `GHS ${n.toLocaleString()}`;
export const feeLabel = (x: EventSetup) => (!x.paid || !x.tickets.length ? 'Free' : x.tickets.length === 1 ? money(x.tickets[0].price) : `From ${money(Math.min(...x.tickets.map((t) => t.price)))}`);
export const INITIAL_EVENTS: ChurchEvent[] = [
  { id: 'ev-youth-retreat', name: 'Youth Leadership Retreat', type: 'Retreat', start: '2026-11-20', end: '2026-11-22', startTime: '16:00', endTime: '14:00', venue: 'Royal Lamerta Hotel, Kumasi', scope: 'Church wide', color: '#1F8A80', status: 'Completed', coordinator: 'Bro. Kwesi Appiah', registration: { capacity: 120, registered: 112, waitlist: 0, opens: '2026-10-01', closes: '2026-11-10', fee: 'GHS 80' }, blurb: 'Three days of leadership training for youth leaders.' },
  { id: 'ev-watch-night', name: 'Charis Watch Night', type: 'Prayer', start: '2026-12-31', end: '2027-01-01', startTime: '22:00', endTime: '01:00', venue: 'Main Auditorium, Ahodwo', scope: 'Church wide', color: '#A3245A', status: 'Scheduled', coordinator: 'Mrs. Joyce Badu', blurb: 'Crossing over into 2027 together. All 9 locations.' },
  { id: 'ev-koinonia-camp', name: 'Koinonia Camp 2027', type: 'Camp', start: '2027-01-28', end: '2027-01-30', startTime: '16:00', endTime: '13:00', venue: 'Gracefields Camp Grounds, Ejisu', scope: 'Church wide', color: '#6A5FC8', status: 'Full', coordinator: 'Deaconess Comfort Ansah', registration: { capacity: 300, registered: 300, waitlist: 14, opens: '2026-11-15', closes: '2027-01-20', fee: 'From GHS 50', unpaid: 37 }, blurb: 'Annual camp with 4 teams and 12 dorm rooms.' },
  { id: 'ev-gospel-360', name: 'Gospel 360: Tamale', type: 'Outreach', start: '2027-02-12', end: '2027-02-14', startTime: '08:00', endTime: '17:00', venue: 'Tamale, Northern Region', scope: 'Church wide', color: '#B5471B', status: 'Registration open', coordinator: 'Pastor Samuel Ofori', registration: { capacity: 80, registered: 46, waitlist: 0, opens: '2026-12-01', closes: '2027-02-01', fee: 'GHS 200' }, blurb: 'Missions outreach: crusade, medical screening and church plant.' },
  { id: 'ev-anniversary', name: '40th Church Anniversary', type: 'Anniversary', start: '2027-03-14', end: '2027-03-14', startTime: '08:30', endTime: '13:00', venue: 'Main Auditorium, Ahodwo', scope: 'Church wide', color: '#A6CE39', status: 'Scheduled', coordinator: 'Mrs. Joyce Badu', blurb: 'Thanksgiving service for 40 years of Gracefields.' },
  { id: 'ev-charis-fire', name: 'Charis Fire Convention 2027', type: 'Convention', start: '2027-03-26', end: '2027-03-28', startTime: '18:00', endTime: '13:00', venue: 'Main Auditorium, Ahodwo', scope: 'Church wide', color: '#E5534B', status: 'Draft', coordinator: 'Deacon Francis Amoako', registration: { capacity: 1500, registered: 0, waitlist: 0, opens: '2027-02-01', closes: '2027-03-20', fee: 'Free' }, blurb: 'Easter convention. Registration opens 1 Feb after approval.' },
];
export const eventDays = (e: ChurchEvent) => daysBetween(e.start, e.end) + 1;

const CAMP_SETUP: Partial<EventSetup> = {
  tickets: [
    { id: 't-adult', name: 'Adult', price: 150 },
    { id: 't-student', name: 'Student', price: 100 },
    { id: 't-child', name: 'Child', price: 50 },
    { id: 't-day', name: 'Day pass', price: 40 },
    { id: 't-early', name: 'Early bird adult', price: 120, until: '2026-12-15' },
  ],
  partial: true,
  waivers: true,
  incomeCategory: 'Camp and convention fees',
  rooms: ['Main hall', 'Chapel', 'Dining hall', 'Field'],
  logistics: {
    accommodation: { on: true, rooms: [{ name: 'Dorm A', capacity: 30, gender: 'Male' }, { name: 'Dorm B', capacity: 30, gender: 'Female' }, { name: 'Dorm C', capacity: 24, gender: 'Male' }, { name: 'Dorm D', capacity: 24, gender: 'Female' }] },
    teams: { on: true, names: ['Red', 'Blue', 'Green', 'Gold'] },
    transport: { on: true, points: ['Ahodwo church', 'Adum, Kejetia', 'Tafo junction'] },
    meals: { on: true, sessions: ['Fri supper', 'Sat breakfast', 'Sat lunch', 'Sat supper', 'Sun breakfast'] },
    tshirt: true,
    medical: true,
    guardian: true,
    volunteers: [['Ushers', 10], ['Kitchen', 8], ['First aid', 3], ['Security', 4]],
  },
  form: [
    ...DEFAULT_FIELDS,
    { id: 'f-tshirt', kind: 'tshirt', label: 'T shirt size', required: true, visibleTo: 'Registrant' },
    { id: 'f-medical', kind: 'medical', label: 'Medical or dietary needs', required: false, visibleTo: 'Registrant' },
    { id: 'f-first', kind: 'yesno', label: 'First time at camp?', required: false, visibleTo: 'Registrant' },
    { id: 'f-team', kind: 'dropdown', label: 'Preferred team', required: false, visibleTo: 'Coordinator only', options: ['Red', 'Blue', 'Green', 'Gold'] },
    { id: 'f-guardian', kind: 'guardian', label: 'Parent or guardian', required: true, visibleTo: 'Registrant' },
    { id: 'f-emergency', kind: 'emergency', label: 'Emergency contact', required: true, visibleTo: 'Registrant' },
    { id: 'f-consent', kind: 'consent', label: 'I agree to the camp rules', required: true, visibleTo: 'Registrant', help: 'No phones during sessions; lights out at 10 PM; campers stay on the grounds unless signed out by a guardian.' },
  ],
};
const PROGRAMME_SPEAKERS = ['Rev. Kwabena Asante', 'Rev. Daniel Mensah', 'Pastor Kwesi Osei', 'Rev. Mrs. Agnes Mensah'];
/** The event's setup, or one derived from its summary fields for older records. */
export function eventSetup(e: ChurchEvent): EventSetup {
  if (e.setup) return e.setup;
  const r = e.registration;
  const fee = r?.fee.match(/\d+/)?.[0];
  const days = Array.from({ length: Math.min(eventDays(e), 3) }, (_, i) => addDays(e.start, i));
  const base: EventSetup = {
    description: e.blurb,
    coordinators: [e.coordinator],
    visibility: 'Public',
    visibleGroups: [],
    multiDay: e.end !== e.start,
    address: e.venue,
    rooms: ['Main hall'],
    programme: days.flatMap((d, i) => [
      { id: `${e.id}-p${i}a`, day: d, name: i === 0 ? 'Opening session' : `Day ${i + 1} morning`, start: i === 0 ? e.startTime : '09:00', end: i === 0 ? fromMin(Math.min(toMin(e.startTime) + 120, 1439)) : '12:00', room: 'Main hall', speaker: PROGRAMME_SPEAKERS[i % 4], method: 'Self check in' as AttendanceMethod },
      ...(eventDays(e) > 1 && i < days.length - 1 ? [{ id: `${e.id}-p${i}b`, day: d, name: `Day ${i + 1} evening`, start: '18:30', end: '21:00', room: 'Main hall', speaker: PROGRAMME_SPEAKERS[(i + 1) % 4], method: 'Self check in' as AttendanceMethod }] : []),
    ]),
    reg: { required: !!r, opens: r?.opens ?? addDays(e.start, -30), closes: r?.closes ?? addDays(e.start, -3), capacity: r?.capacity ?? 200, waitlist: !!r?.waitlist || e.type === 'Camp', approval: e.type === 'Outreach', who: 'Anyone', groups: [], ageMin: 0, ageMax: 99, others: true },
    paid: !!fee,
    tickets: fee ? [{ id: 't-std', name: 'Standard', price: Number(fee) }] : [],
    methods: ['Cash', 'MoMo', 'Bank'],
    partial: false,
    waivers: false,
    incomeCategory: e.type === 'Outreach' ? 'Missions' : 'Church programmes',
    logistics: { accommodation: { on: false, rooms: [] }, teams: { on: false, names: [] }, transport: { on: false, points: [] }, meals: { on: false, sessions: [] }, tshirt: false, medical: false, guardian: false, volunteers: [['Ushers', 6]] },
    comms: DEFAULT_COMMS,
    form: DEFAULT_FIELDS,
  };
  return e.type === 'Camp' ? { ...base, ...CAMP_SETUP, reg: { ...base.reg, ageMin: 8 } } : base;
}
/** Status from the setup and today's date, for publishing and approval. */
export function publishedStatus(e: ChurchEvent): EventStatus {
  const x = eventSetup(e);
  if (e.end < SVC_TODAY) return 'Completed';
  if (e.start <= SVC_TODAY) return 'Ongoing';
  if (!x.reg.required) return 'Scheduled';
  if (x.reg.closes < SVC_TODAY) return 'Closed';
  if ((e.registration?.registered ?? 0) >= x.reg.capacity) return 'Full';
  return x.reg.opens <= SVC_TODAY ? 'Registration open' : 'Scheduled';
}

/* ---------------- roster conflicts ---------------- */

const spanOf = (s: ServiceOccurrence) => [toMin(s.start), s.endDate !== s.date ? 1440 : toMin(s.end)] as const;
/** Warnings for putting a person on a duty: double booking, overlapping services, availability and department. */
export function dutyConflicts(all: ServiceOccurrence[], s: ServiceOccurrence, person: string, role: string, dutyId?: string): string[] {
  const out: string[] = [];
  const same = s.roster.find((r) => r.id !== dutyId && r.person === person && r.status !== 'Declined');
  if (same) out.push(`Already on this service as ${same.role}`);
  const [a0, a1] = spanOf(s);
  const other = all.find((o) => o.id !== s.id && o.date === s.date && o.roster.some((r) => r.person === person && r.status !== 'Declined') && (() => {
    const [b0, b1] = spanOf(o);
    return a0 < b1 && b0 < a1;
  })());
  if (other) out.push(`Also on ${other.name} at ${other.branch} at the same time`);
  if (UNAVAILABLE[person]) out.push(UNAVAILABLE[person]);
  const dept = departmentOf(role);
  if (isMain(s.branch) ? DEPARTMENT_MEMBERS[dept] && !DEPARTMENT_MEMBERS[dept].includes(person) : !branchPool(s.branch).includes(person)) out.push(isMain(s.branch) ? `Not in ${dept}` : `Not on the ${s.branch} team`);
  return out;
}
