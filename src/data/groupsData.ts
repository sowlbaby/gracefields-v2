import { BRANCH_REGISTRY } from '../settings/branches';
// Groups module sample data. "Today" is Wed 23 Dec 2026.

/** Offered types come from Settings > Groups > Group types; a group keeps its type if the type is later archived. */
export type GroupType = string;
export type GroupStatus = 'Active' | 'Paused' | 'Closed';
export type Frequency = 'Weekly' | 'Fortnightly' | 'Monthly';
/** Offered titles come from Settings > Groups > Leader roles. */
export type LeaderRole = string;
export type GroupMemberRole = LeaderRole | 'Member';

export const GROUP_TYPES: GroupType[] = ['Homecell', 'Department', 'Ministry', 'Prayer', 'Committee', 'Class', 'Bible study'];
export const LEADER_ROLES: LeaderRole[] = ['Leader', 'Assistant', 'Treasurer', 'Secretary'];
export const MEETING_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
export type MeetingDay = (typeof MEETING_DAYS)[number];

/** Church wide totals (the list below is a sample of these). */
export const GROUP_TOTALS = {
  total: 86,
  byType: { Homecell: 32, Department: 18, Ministry: 14, Prayer: 8, Committee: 7, Class: 7, 'Bible study': 0 } as Record<GroupType, number>,
  membersInGroupPct: 71,
};

export interface GroupMember {
  id: string;
  name: string;
  initials: string;
  phone: string;
  role: GroupMemberRole;
  joined: string;
  attendance: number;
  lastAttended: string;
}

export interface LeaderAppointment {
  id: string;
  role: LeaderRole;
  memberId: string;
  name: string;
  initials: string;
  start: string;
  end?: string;
}

export interface GroupMeetingRecord {
  id: string;
  date: string;
  present: number;
  absent: number;
  excused: number;
  /** Member ids marked absent, for the group absentee list. */
  absentIds: string[];
  excusedIds?: string[];
  recordedBy?: string;
}

export type RequestKind = 'Join' | 'Leave' | 'Transfer';
export interface GroupRequest {
  id: string;
  kind: RequestKind;
  name: string;
  initials: string;
  phone: string;
  note: string;
  requestedAt: string;
  /** Transfer target or origin. */
  otherGroup?: string;
  status: 'Pending' | 'Approved' | 'Declined';
  decidedBy?: string;
}

export interface RosterSlot {
  id: string;
  service: string;
  date: string;
  duty: string;
  assigned: string[];
  needed: number;
}

export interface GroupHistoryEntry {
  id: string;
  date: string;
  text: string;
  by: string;
}

export interface Group {
  id: string;
  name: string;
  type: GroupType;
  branch: string;
  description: string;
  day: MeetingDay;
  time: string;
  frequency: Frequency;
  locality: string;
  onlineLink?: string;
  /** Map pin [lat, lng]; falls back to the locality centre. */
  pin?: [number, number];
  /** Custom cover colour and icon key picked in the wizard; defaults come from the type. */
  accent?: string;
  icon?: string;
  status: GroupStatus;
  capacity: number;
  attendanceRequired: boolean;
  /** Displayed member count (the sample roster lists up to 24). */
  memberCount: number;
  avgAttendance: number;
  lastMeeting: string;
  newThisQuarter: number;
  members: GroupMember[];
  leaders: LeaderAppointment[];
  meetings: GroupMeetingRecord[];
  requests: GroupRequest[];
  roster: RosterSlot[];
  history: GroupHistoryEntry[];
}

/* ---------------- generators ---------------- */

const NAMES = [
  'Ama Owusu', 'Kwame Asare', 'Gifty Amponsah', 'Emmanuel Kusi', 'Comfort Ansah', 'Isaac Owusu Ansah', 'Priscilla Adjei',
  'Richard Tetteh', 'Linda Nyarko', 'Esi Ampofo', 'Kofi Boateng', 'Akosua Frimpong', 'Samuel Osei', 'Efua Mensah',
  'Yaw Owusu', 'Adwoa Mensah', 'Kofi Ofori', 'Efua Kyei', 'Nana Ama Serwaa', 'Daniel Appiah', 'Grace Antwi',
  'Samuel Nkrumah', 'Beatrice Osei', 'Michael Darko', 'Abigail Asante', 'Isaac Boakye', 'Patience Amoah',
  'Emmanuel Tetteh', 'Rita Asantewaa', 'Kwabena Frimpong', 'Eric Mensah', 'Lydia Nyarko', 'Francis Amoako',
  'Gloria Ankomah', 'Peter Ansah', 'Mavis Acheampong', 'Stephen Kusi', 'Joyce Badu', 'Prince Asamoah',
  'Vivian Addo', 'Felix Owusu', 'Sandra Opoku', 'Benjamin Kwarteng', 'Joseph Agyei', 'Akua Boatemaa',
  'Hannah Sarpong', 'Collins Danso', 'Dorcas Adomako', 'Ebenezer Ofosu', 'Theresa Gyamfi', 'Nii Armah',
  'Rebecca Asiedu', 'Godfred Bekoe', 'Juliana Owusu', 'Augustine Manu', 'Esther Ntim', 'Bernard Kyeremeh',
  'Mercy Agyeman', 'Philip Yeboah', 'Cynthia Frempong',
];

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

export const initialsOf = (name: string) =>
  name
    .split(' ')
    .filter((w) => !w.endsWith('.'))
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

const JOIN_DATES = ['Mar 2019', 'Jan 2021', 'Sep 2022', 'Feb 2023', 'Jun 2023', 'Jan 2024', 'Oct 2024', 'Apr 2025', 'Sep 2025', 'Nov 2026'];
const LAST_SEEN = ['20 Dec 2026', '16 Dec 2026', '13 Dec 2026', '09 Dec 2026', '29 Nov 2026'];
const MEETING_DATES = ['16 Dec', '09 Dec', '02 Dec', '25 Nov', '18 Nov', '11 Nov', '04 Nov', '28 Oct'];

interface Seed {
  id: string;
  name: string;
  type: GroupType;
  branch: string;
  description: string;
  day: MeetingDay;
  time: string;
  frequency?: Frequency;
  locality: string;
  status?: GroupStatus;
  memberCount: number;
  avg: number;
  leader: string;
  assistant?: string;
  onlineLink?: string;
}

function build(s: Seed): Group {
  const rand = seeded(s.id);
  const shown = Math.min(s.memberCount, 24);
  const pool = [s.leader, ...(s.assistant ? [s.assistant] : []), ...NAMES.filter((n) => n !== s.leader && n !== s.assistant)];
  // Deterministic shuffle of everyone but the leaders.
  const rest = pool.slice(s.assistant ? 2 : 1);
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [rest[i], rest[j]] = [rest[j], rest[i]];
  }
  const names = [pool[0], ...(s.assistant ? [pool[1]] : []), ...rest].slice(0, shown);
  const members: GroupMember[] = names.map((name, i) => {
    const role: GroupMemberRole = i === 0 ? 'Leader' : s.assistant && i === 1 ? 'Assistant' : i === 2 ? 'Secretary' : i === 3 ? 'Treasurer' : 'Member';
    const att = Math.max(18, Math.min(100, Math.round(s.avg + (rand() - 0.5) * 50)));
    return {
      id: `${s.id}-m${i}`,
      name,
      initials: initialsOf(name),
      phone: `0${['24', '20', '55', '54'][i % 4]} ${String(100 + Math.floor(rand() * 900))} ${String(1000 + Math.floor(rand() * 9000))}`,
      role,
      joined: i < 2 ? JOIN_DATES[Math.floor(rand() * 4)] : JOIN_DATES[Math.floor(rand() * JOIN_DATES.length)],
      attendance: att,
      lastAttended: att > 70 ? LAST_SEEN[0] : LAST_SEEN[1 + Math.floor(rand() * 4)],
    };
  });
  const leaders: LeaderAppointment[] = members
    .filter((m) => m.role !== 'Member')
    .map((m, i) => ({
      id: `${s.id}-l${i}`,
      role: m.role as LeaderRole,
      memberId: m.id,
      name: m.name,
      initials: m.initials,
      start: ['Jan 2023', 'Jan 2024', 'Jul 2024', 'Jan 2025'][i % 4],
    }));
  const history: GroupHistoryEntry[] = [
    { id: `${s.id}-h1`, date: 'Jan 2022', text: `${pool[(rand() * 20) | 0]} ended as Leader`, by: 'Rev. Kwabena Asante' },
    { id: `${s.id}-h2`, date: leaders[0]?.start ?? 'Jan 2023', text: `${s.leader} appointed Leader`, by: 'Rev. Kwabena Asante' },
  ];
  const meetings: GroupMeetingRecord[] =
    s.status === 'Paused'
      ? []
      : MEETING_DATES.slice(0, s.frequency === 'Monthly' ? 3 : 8).map((d, i) => {
          const rate = Math.max(0.3, Math.min(1, s.avg / 100 + (rand() - 0.5) * 0.16));
          const present = Math.round(s.memberCount * rate);
          const excused = Math.min(s.memberCount - present, Math.round(rand() * 2));
          const absentCount = s.memberCount - present - excused;
          const absentIds = members
            .slice()
            .sort((a, b) => a.attendance - b.attendance)
            .slice(0, Math.min(absentCount, 4))
            .map((m) => m.id);
          return { id: `${s.id}-mt${i}`, date: `${d} 2026`, present, absent: absentCount, excused, absentIds };
        });
  return {
    id: s.id,
    name: s.name,
    type: s.type,
    branch: s.branch,
    description: s.description,
    day: s.day,
    time: s.time,
    frequency: s.frequency ?? 'Weekly',
    locality: s.locality,
    onlineLink: s.onlineLink,
    status: s.status ?? 'Active',
    capacity: Math.max(s.memberCount + 6, Math.ceil(s.memberCount * 1.3)),
    attendanceRequired: s.type !== 'Committee',
    memberCount: s.memberCount,
    avgAttendance: s.avg,
    lastMeeting: s.status === 'Paused' ? '—' : meetings[0]?.date.replace(' 2026', '') ?? '—',
    newThisQuarter: Math.floor(rand() * 5),
    members,
    leaders,
    meetings,
    requests: [],
    roster: [],
    history,
  };
}

const SEEDS: Seed[] = [
  { id: 'grp-ahodwo-a', name: 'Ahodwo Homecell A', type: 'Homecell', branch: 'Ahodwo (Main)', description: 'Bible study, prayer and fellowship for families around Ahodwo roundabout.', day: 'Wed', time: '18:30', locality: 'Ahodwo', memberCount: 18, avg: 86, leader: 'Eunice Asamoah', assistant: 'Joseph Agyei' },
  { id: 'grp-santasi', name: 'Santasi Homecell', type: 'Homecell', branch: 'Ahodwo (Main)', description: 'Weekly homecell for members living in Santasi and Apire.', day: 'Thu', time: '18:00', locality: 'Santasi', memberCount: 12, avg: 79, leader: 'Patrick Agyei' },
  { id: 'grp-nhyiaeso-3', name: 'Nhyiaeso Cell 3', type: 'Homecell', branch: 'Ahodwo (Main)', description: 'Young families homecell meeting at the Adjei residence.', day: 'Wed', time: '18:30', locality: 'Nhyiaeso', memberCount: 16, avg: 88, leader: 'Yaw Adjei', assistant: 'Ama Owusu' },
  { id: 'grp-asokwa-1', name: 'Asokwa Cell 1', type: 'Homecell', branch: 'Branch 2', description: 'Homecell for Asokwa and Atonsu Agogo.', day: 'Tue', time: '18:30', locality: 'Asokwa', memberCount: 14, avg: 72, leader: 'Daniel Ofori' },
  { id: 'grp-bantama', name: 'Bantama Cell', type: 'Homecell', branch: 'Branch 6', description: 'Homecell meeting near Komfo Anokye hospital.', day: 'Fri', time: '18:00', locality: 'Bantama', memberCount: 11, avg: 64, leader: 'Grace Twum' },
  { id: 'grp-ayeduase', name: 'Ayeduase Campus', type: 'Homecell', branch: 'Branch 3', description: 'Students homecell for KNUST and Ayeduase.', day: 'Thu', time: '19:00', locality: 'Ayeduase', memberCount: 22, avg: 81, leader: 'Kofi Agyemang' },
  { id: 'grp-atonsu', name: 'Atonsu Cell', type: 'Homecell', branch: 'Branch 7', description: 'Homecell for Atonsu and Kaase.', day: 'Wed', time: '18:30', locality: 'Atonsu', memberCount: 9, avg: 58, leader: 'Benjamin Kwarteng', status: 'Paused' },
  { id: 'grp-daban', name: 'Daban Cell', type: 'Homecell', branch: 'Branch 4', description: 'Homecell for Daban and Atasomanso families.', day: 'Thu', time: '18:30', locality: 'Daban', memberCount: 10, avg: 70, leader: 'Comfort Owusu' },
  { id: 'grp-kwadaso', name: 'Kwadaso Cell', type: 'Homecell', branch: 'Branch 5', description: 'Homecell for Kwadaso Estate and Agric.', day: 'Tue', time: '18:00', locality: 'Kwadaso', memberCount: 13, avg: 77, leader: 'Vivian Addo' },
  { id: 'grp-praise', name: 'Praise & Worship', type: 'Department', branch: 'Ahodwo (Main)', description: 'Leads worship at every service; rehearsals on Saturdays.', day: 'Sat', time: '16:00', locality: 'Ahodwo', memberCount: 34, avg: 94, leader: 'Francis Boateng', assistant: 'Efua Mensah' },
  { id: 'grp-ushers', name: 'Ushers', type: 'Department', branch: 'Ahodwo (Main)', description: 'Welcome, seating, offering and the usher desk at every service.', day: 'Sat', time: '10:00', frequency: 'Fortnightly', locality: 'Ahodwo', memberCount: 42, avg: 88, leader: 'Grace Twum', assistant: 'Emmanuel Kusi' },
  { id: 'grp-media', name: 'Media Team', type: 'Department', branch: 'Ahodwo (Main)', description: 'Sound, projection, livestream and photography.', day: 'Sat', time: '14:00', locality: 'Ahodwo', memberCount: 23, avg: 83, leader: 'Samuel Osei', assistant: 'Isaac Owusu Ansah' },
  { id: 'grp-protocol', name: 'Protocol', type: 'Department', branch: 'Ahodwo (Main)', description: 'Guest reception, pulpit and VIP care.', day: 'Sun', time: '07:00', frequency: 'Monthly', locality: 'Ahodwo', memberCount: 19, avg: 76, leader: 'Rev. Isaac Boateng' },
  { id: 'grp-children-dept', name: "Children's Church", type: 'Department', branch: 'Ahodwo (Main)', description: 'Teachers and helpers for the four children rooms.', day: 'Sat', time: '15:00', frequency: 'Fortnightly', locality: 'Ahodwo', memberCount: 27, avg: 85, leader: 'Hannah Sarpong' },
  { id: 'grp-youth', name: 'Youth Ministry', type: 'Ministry', branch: 'Ahodwo (Main)', description: 'Ages 18 to 35: fellowship, mentoring and outreach.', day: 'Fri', time: '18:30', locality: 'Ahodwo', memberCount: 118, avg: 72, leader: 'Samuel Osei', assistant: 'Linda Nyarko' },
  { id: 'grp-women', name: "Women's Fellowship", type: 'Ministry', branch: 'Ahodwo (Main)', description: 'Monthly fellowship, welfare and prayer for women.', day: 'Sat', time: '09:00', frequency: 'Monthly', locality: 'Ahodwo', memberCount: 146, avg: 77, leader: 'Comfort Ansah', assistant: 'Akosua Frimpong' },
  { id: 'grp-men', name: "Men's Fellowship", type: 'Ministry', branch: 'Ahodwo (Main)', description: 'Monthly breakfast meeting and mentoring for men.', day: 'Sat', time: '07:30', frequency: 'Monthly', locality: 'Ahodwo', memberCount: 97, avg: 69, leader: 'Richard Tetteh' },
  { id: 'grp-akwaaba', name: 'Akwaaba Team', type: 'Ministry', branch: 'Ahodwo (Main)', description: 'Welcomes first time visitors and runs the Akwaaba desk.', day: 'Sun', time: '08:00', locality: 'Ahodwo', memberCount: 21, avg: 90, leader: 'Efua Mensah' },
  { id: 'grp-prayer-warriors', name: 'Prayer Warriors', type: 'Prayer', branch: 'Branch 1', description: 'Intercession for the church every Tuesday morning.', day: 'Tue', time: '05:30', locality: 'Adum', memberCount: 38, avg: 81, leader: 'Eunice Asamoah' },
  { id: 'grp-gem', name: 'GEM Online Prayer', type: 'Prayer', branch: 'Church wide', description: 'Early morning prayer on Zoom for all locations.', day: 'Fri', time: '05:00', locality: 'Online', memberCount: 64, avg: 62, leader: 'Rev. Kwabena Asante', onlineLink: 'https://zoom.us/j/gem-prayer' },
  { id: 'grp-finance-comm', name: 'Finance Committee', type: 'Committee', branch: 'Church wide', description: 'Budget, audits and financial oversight.', day: 'Mon', time: '19:00', frequency: 'Monthly', locality: 'Ahodwo', memberCount: 7, avg: 92, leader: 'Godfred Bekoe' },
  { id: 'grp-building', name: 'Building Committee', type: 'Committee', branch: 'Church wide', description: 'Oversees the new auditorium project.', day: 'Thu', time: '19:00', frequency: 'Fortnightly', locality: 'Ahodwo', memberCount: 9, avg: 74, leader: 'Bernard Kyeremeh' },
  { id: 'grp-foundation', name: 'Foundation Class', type: 'Class', branch: 'Ahodwo (Main)', description: 'Eight week class for new members before membership.', day: 'Sun', time: '13:00', locality: 'Ahodwo', memberCount: 24, avg: 87, leader: 'Rev. Isaac Boateng' },
  { id: 'grp-baptism', name: 'Baptism Class', type: 'Class', branch: 'Ahodwo (Main)', description: 'Preparation class ahead of the next baptism service.', day: 'Sat', time: '11:00', locality: 'Ahodwo', memberCount: 16, avg: 91, leader: 'Rebecca Asiedu' },
  { id: 'grp-marriage', name: 'Marriage Class', type: 'Class', branch: 'Branch 4', description: 'Premarital counselling for engaged couples.', day: 'Sun', time: '14:00', frequency: 'Fortnightly', locality: 'Tafo', memberCount: 12, avg: 83, leader: 'Philip Yeboah', status: 'Closed' },
];

const PENDING: Record<string, Omit<GroupRequest, 'id' | 'initials' | 'status'>[]> = {
  'grp-ahodwo-a': [
    { kind: 'Join', name: 'Hannah Sarpong', phone: '024 330 4411', note: 'Moved to Ahodwo last month.', requestedAt: '21 Dec 2026' },
    { kind: 'Transfer', name: 'Collins Danso', phone: '020 551 7802', note: 'Closer to home.', requestedAt: '19 Dec 2026', otherGroup: 'Santasi Homecell' },
    { kind: 'Leave', name: 'Dorcas Adomako', phone: '055 902 1133', note: 'Relocating to Accra in January.', requestedAt: '18 Dec 2026' },
  ],
  'grp-praise': [{ kind: 'Join', name: 'Theresa Gyamfi', phone: '024 772 9015', note: 'Alto, sang with Asokwa choir.', requestedAt: '20 Dec 2026' }],
  'grp-youth': [
    { kind: 'Join', name: 'Nii Armah', phone: '020 118 6640', note: '', requestedAt: '22 Dec 2026' },
    { kind: 'Join', name: 'Juliana Owusu', phone: '054 330 2291', note: 'Invited by Linda.', requestedAt: '22 Dec 2026' },
  ],
  'grp-ushers': [{ kind: 'Join', name: 'Augustine Manu', phone: '024 661 2208', note: 'Available first service only.', requestedAt: '17 Dec 2026' }],
};

const ROSTER_DUTIES: Record<string, string[]> = {
  'grp-praise': ['Lead vocal', 'Backup vocals', 'Keys', 'Drums'],
  'grp-ushers': ['Main door', 'Aisle seating', 'Offering', 'Usher desk'],
  'grp-media': ['Sound desk', 'Projection', 'Livestream', 'Photography'],
  'grp-protocol': ['Pulpit', 'Guest reception'],
  'grp-children-dept': ['Nursery', 'Beginners', 'Juniors', 'Pre teens'],
};
const ROSTER_SERVICES = [
  { service: 'Sunday First Service', date: '27 Dec' },
  { service: 'Sunday Second Service', date: '27 Dec' },
  { service: 'Watch Night Service', date: '31 Dec' },
];

export const INITIAL_GROUPS: Group[] = SEEDS.map((seed) => {
  const g = build(seed);
  g.requests = (PENDING[g.id] ?? []).map((r, i) => ({ ...r, id: `${g.id}-r${i}`, initials: initialsOf(r.name), status: 'Pending' }));
  const duties = ROSTER_DUTIES[g.id];
  if (duties) {
    const rand = seeded(`${g.id}-roster`);
    g.roster = ROSTER_SERVICES.flatMap((svc, si) =>
      duties.map((duty, di) => {
        const needed = duty.includes('vocals') || duty.includes('seating') ? 3 : duty === 'Offering' ? 2 : 1;
        // Leave a few gaps so the roster has something to fill.
        const filled = rand() < 0.22 ? Math.max(0, needed - 1 - Math.floor(rand() * needed)) : needed;
        const assigned = Array.from({ length: filled }, (_, k) => g.members[(si * 5 + di * 2 + k + 1) % g.members.length].name);
        return { id: `${g.id}-rs${si}-${di}`, service: svc.service, date: svc.date, duty, assigned, needed };
      }),
    );
  }
  return g;
});

export const BRANCH_OPTIONS = ['Church wide', ...BRANCH_REGISTRY.map((b) => b.name)];

/** Trend of average present per meeting, oldest first, for the Overview chart. */
export function meetingTrend(g: Group) {
  return [...g.meetings].reverse().map((m) => ({
    date: m.date.replace(' 2026', ''),
    present: m.present,
    rate: Math.round((m.present / Math.max(1, m.present + m.absent + m.excused)) * 100),
  }));
}

const DAY_INDEX: Record<MeetingDay, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

/** Next few meeting dates from Wed 23 Dec 2026. */
export function upcomingMeetings(g: Group, count = 3) {
  if (g.status !== 'Active') return [];
  const step = g.frequency === 'Weekly' ? 7 : g.frequency === 'Fortnightly' ? 14 : 28;
  const start = new Date(2026, 11, 23);
  const diff = (DAY_INDEX[g.day] - start.getDay() + 7) % 7;
  start.setDate(start.getDate() + diff);
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i * step);
    return {
      label: d.toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short' }),
      isToday: i === 0 && diff === 0,
    };
  });
}

/* ---------------- Homecell geography (Kumasi) ---------------- */

export const ZONES = ['Ahodwo zone', 'Asokwa zone', 'Bantama zone'] as const;
export type Zone = (typeof ZONES)[number];

export const LOCALITIES: Record<string, { coords: [number, number]; zone: Zone }> = {
  Ahodwo: { coords: [6.6655, -1.6175], zone: 'Ahodwo zone' },
  Nhyiaeso: { coords: [6.6735, -1.6335], zone: 'Ahodwo zone' },
  Santasi: { coords: [6.6812, -1.6505], zone: 'Ahodwo zone' },
  Asokwa: { coords: [6.6625, -1.5975], zone: 'Asokwa zone' },
  Atonsu: { coords: [6.6445, -1.5948], zone: 'Asokwa zone' },
  Ayeduase: { coords: [6.6735, -1.5605], zone: 'Asokwa zone' },
  Kwadaso: { coords: [6.6935, -1.6648], zone: 'Bantama zone' },
  Bantama: { coords: [6.7055, -1.6305], zone: 'Bantama zone' },
  Adum: { coords: [6.6905, -1.6232], zone: 'Bantama zone' },
};

export const LOCALITY_NAMES = Object.keys(LOCALITIES);
export const KUMASI_CENTRE: [number, number] = [6.6795, -1.6215];

export const groupPin = (g: Pick<Group, 'pin' | 'locality'>): [number, number] => g.pin ?? LOCALITIES[g.locality]?.coords ?? KUMASI_CENTRE;
export const zoneOf = (locality: string): Zone | 'Other' => LOCALITIES[locality]?.zone ?? 'Other';

export interface UnplacedMember {
  id: string;
  name: string;
  initials: string;
  phone: string;
  locality: string;
  since: string;
}

/** Members with no Homecell yet; suggestions are matched by locality. */
export const UNPLACED_MEMBERS: UnplacedMember[] = [
  ['Kwesi Annan', '024 551 2087', 'Santasi', 'Nov 2026'],
  ['Adjoa Pokuaa', '020 318 7744', 'Nhyiaeso', 'Dec 2026'],
  ['Elvis Owusu', '055 901 2236', 'Asokwa', 'Oct 2026'],
  ['Naomi Takyi', '054 227 9015', 'Bantama', 'Dec 2026'],
  ['Prince Opoku', '024 776 4410', 'Ahodwo', 'Sep 2026'],
  ['Sarah Amankwah', '020 664 1183', 'Kwadaso', 'Nov 2026'],
  ['Desmond Tawiah', '055 230 8871', 'Adum', 'Dec 2026'],
  ['Felicia Konadu', '054 812 3390', 'Ayeduase', 'Nov 2026'],
].map(([name, phone, locality, since], i) => ({ id: `unp-${i}`, name, initials: initialsOf(name), phone, locality, since }));
