export type UpcomingTabId = 'events' | 'services' | 'classes';

export interface UpcomingItem {
  id: string;
  tab: UpcomingTabId;
  dayNum: string;
  month: string;
  weekdayIndex: number; // 0 = Mon .. 6 = Sun
  title: string;
  time: string;
  venue: string;
  branchId: string;
  branchLabel: string;
  attendees: string[]; // initials
  extraCount: number;
  accent?: boolean;
}

export const WEEK_STRIP_DAYS: {
  day: string;
  date: number;
  busy: boolean;
  isToday?: boolean;
}[] = [
  { day: 'Mon', date: 21, busy: true },
  { day: 'Tue', date: 22, busy: true },
  { day: 'Wed', date: 23, busy: true, isToday: true },
  { day: 'Thu', date: 24, busy: false },
  { day: 'Fri', date: 25, busy: true },
  { day: 'Sat', date: 26, busy: true },
  { day: 'Sun', date: 27, busy: true },
];

export const UPCOMING_ITEMS: UpcomingItem[] = [
  // Events
  {
    id: 'up-e1',
    tab: 'events',
    dayNum: '31',
    month: 'DEC',
    weekdayIndex: 3,
    title: 'Watch Night Service',
    time: '8:00 PM',
    venue: 'Main Auditorium',
    branchId: 'all',
    branchLabel: 'All 9 locations',
    attendees: ['KA', 'DM', 'AO', 'EF'],
    extraCount: 420,
    accent: true,
  },
  {
    id: 'up-e2',
    tab: 'events',
    dayNum: '25',
    month: 'DEC',
    weekdayIndex: 4,
    title: 'Youth Fellowship',
    time: '3:00 PM',
    venue: 'Ahodwo Hall',
    branchId: 'ahodwo',
    branchLabel: 'Ahodwo (Main)',
    attendees: ['YA', 'KB', 'AF'],
    extraCount: 64,
  },
  {
    id: 'up-e3',
    tab: 'events',
    dayNum: '26',
    month: 'DEC',
    weekdayIndex: 5,
    title: 'Choir rehearsal',
    time: '5:30 PM',
    venue: 'Sanctuary',
    branchId: 'ahodwo',
    branchLabel: 'Ahodwo (Main)',
    attendees: ['EO', 'AM', 'PS'],
    extraCount: 28,
  },
  {
    id: 'up-e4',
    tab: 'events',
    dayNum: '22',
    month: 'DEC',
    weekdayIndex: 1,
    title: "Leaders' meeting",
    time: '6:00 PM',
    venue: 'Conference Room',
    branchId: 'branch-1',
    branchLabel: 'Branch 1',
    attendees: ['SO', 'KA', 'ED'],
    extraCount: 18,
  },
  {
    id: 'up-e5',
    tab: 'events',
    dayNum: '23',
    month: 'DEC',
    weekdayIndex: 2,
    title: 'Homecell night',
    time: '6:30 PM',
    venue: 'Nhyiaeso Cells',
    branchId: 'ahodwo',
    branchLabel: 'Ahodwo (Main)',
    attendees: ['YA', 'OB', 'EM'],
    extraCount: 95,
  },
  // Services
  {
    id: 'up-s1',
    tab: 'services',
    dayNum: '25',
    month: 'DEC',
    weekdayIndex: 4,
    title: 'Christmas Service',
    time: '8:30 AM',
    venue: 'Main Auditorium',
    branchId: 'all',
    branchLabel: 'All 9 locations',
    attendees: ['KA', 'DM', 'AO', 'OB'],
    extraCount: 612,
    accent: true,
  },
  {
    id: 'up-s2',
    tab: 'services',
    dayNum: '27',
    month: 'DEC',
    weekdayIndex: 6,
    title: 'Multiplied Grace',
    time: '8:30 AM',
    venue: 'Ahodwo Main',
    branchId: 'ahodwo',
    branchLabel: 'Ahodwo (Main)',
    attendees: ['DM', 'EM', 'KB'],
    extraCount: 480,
  },
  {
    id: 'up-s3',
    tab: 'services',
    dayNum: '27',
    month: 'DEC',
    weekdayIndex: 6,
    title: 'Sunday Worship',
    time: '9:00 AM',
    venue: 'Ayeduase Chapel',
    branchId: 'branch-2',
    branchLabel: 'Branch 2',
    attendees: ['IB', 'AF', 'KO'],
    extraCount: 185,
  },
  {
    id: 'up-s4',
    tab: 'services',
    dayNum: '01',
    month: 'JAN',
    weekdayIndex: 4,
    title: 'New Year Service',
    time: '9:00 AM',
    venue: 'All Branches',
    branchId: 'all',
    branchLabel: 'All 9 locations',
    attendees: ['KA', 'ED', 'JA'],
    extraCount: 540,
    accent: true,
  },
  {
    id: 'up-s5',
    tab: 'services',
    dayNum: '21',
    month: 'DEC',
    weekdayIndex: 0,
    title: 'GEM Online Prayer',
    time: '4:30 AM',
    venue: 'Zoom Live',
    branchId: 'all',
    branchLabel: 'All 9 locations',
    attendees: ['KA', 'GT', 'EF'],
    extraCount: 210,
  },
  // Classes
  {
    id: 'up-c1',
    tab: 'classes',
    dayNum: '27',
    month: 'DEC',
    weekdayIndex: 6,
    title: 'NMC Lesson 3',
    time: '1:00 PM',
    venue: 'Sherfields Room',
    branchId: 'ahodwo',
    branchLabel: 'Ahodwo (Main)',
    attendees: ['EM', 'AO', 'KM'],
    extraCount: 24,
  },
  {
    id: 'up-c2',
    tab: 'classes',
    dayNum: '26',
    month: 'DEC',
    weekdayIndex: 5,
    title: 'Threshingfield Wk 4',
    time: '10:00 AM',
    venue: 'Protons Hall',
    branchId: 'branch-1',
    branchLabel: 'Branch 1',
    attendees: ['SO', 'YB', 'AS'],
    extraCount: 19,
  },
  {
    id: 'up-c3',
    tab: 'classes',
    dayNum: '23',
    month: 'DEC',
    weekdayIndex: 2,
    title: 'Bible Foundations',
    time: '6:00 PM',
    venue: 'Asokwa Annex',
    branchId: 'branch-3',
    branchLabel: 'Branch 3',
    attendees: ['ED', 'MA', 'KB'],
    extraCount: 14,
  },
  {
    id: 'up-c4',
    tab: 'classes',
    dayNum: '27',
    month: 'DEC',
    weekdayIndex: 6,
    title: 'Encounter Prep',
    time: '2:15 PM',
    venue: 'Room B2',
    branchId: 'ahodwo',
    branchLabel: 'Ahodwo (Main)',
    attendees: ['DM', 'EF', 'OA'],
    extraCount: 11,
  },
];

export type CelebrationTabId = 'birthdays' | 'anniversaries';

export interface CelebrationItem {
  id: string;
  type: CelebrationTabId;
  name: string;
  initials: string;
  branchId: string;
  branchLabel: string;
  dateChip: string;
  isToday?: boolean;
  yearsLabel?: string;
}

export const CELEBRATION_ITEMS: CelebrationItem[] = [
  {
    id: 'cel-1',
    type: 'birthdays',
    name: 'Ama Owusu',
    initials: 'AO',
    branchId: 'ahodwo',
    branchLabel: 'Ahodwo (Main)',
    dateChip: 'Today',
    isToday: true,
  },
  {
    id: 'cel-2',
    type: 'birthdays',
    name: 'Kofi Boateng',
    initials: 'KB',
    branchId: 'branch-1',
    branchLabel: 'Branch 1',
    dateChip: 'Today',
    isToday: true,
  },
  {
    id: 'cel-3',
    type: 'birthdays',
    name: 'Efua Mensah',
    initials: 'EM',
    branchId: 'ahodwo',
    branchLabel: 'Ahodwo (Main)',
    dateChip: 'Tomorrow',
  },
  {
    id: 'cel-4',
    type: 'birthdays',
    name: 'Akosua Frimpong',
    initials: 'AF',
    branchId: 'branch-2',
    branchLabel: 'Branch 2',
    dateChip: 'Fri 25 Dec',
  },
  {
    id: 'cel-5',
    type: 'birthdays',
    name: 'Kwabena Darko',
    initials: 'KD',
    branchId: 'branch-3',
    branchLabel: 'Branch 3',
    dateChip: 'Sun 27 Dec',
  },
  {
    id: 'cel-6',
    type: 'anniversaries',
    name: 'Kwabena & Abena Asante',
    initials: 'KA',
    branchId: 'ahodwo',
    branchLabel: 'Ahodwo (Main)',
    dateChip: 'Today',
    isToday: true,
    yearsLabel: '18 yrs',
  },
  {
    id: 'cel-7',
    type: 'anniversaries',
    name: 'Samuel & Grace Ofori',
    initials: 'SO',
    branchId: 'branch-1',
    branchLabel: 'Branch 1',
    dateChip: 'Sat 26 Dec',
    yearsLabel: '11 yrs',
  },
  {
    id: 'cel-8',
    type: 'anniversaries',
    name: 'Isaac & Yaa Boateng',
    initials: 'IB',
    branchId: 'branch-2',
    branchLabel: 'Branch 2',
    dateChip: 'Sun 27 Dec',
    yearsLabel: '7 yrs',
  },
];

export interface WeeklyServiceRow {
  id: string;
  name: string;
  schedule: string;
  branchId: string;
  branchLabel: string;
  preacher: string;
  preacherInitials: string;
  status: 'Draft' | 'Awaiting approval' | 'Approved';
  rosterFilled: number;
  rosterTotal: number;
}

export const SERVICES_THIS_WEEK: WeeklyServiceRow[] = [
  {
    id: 'srv-1',
    name: 'GEM Online Prayer',
    schedule: 'Fri 25 Dec · 4:30 AM',
    branchId: 'all',
    branchLabel: 'All branches',
    preacher: 'Rev. Grace Twumasi',
    preacherInitials: 'GT',
    status: 'Approved',
    rosterFilled: 6,
    rosterTotal: 6,
  },
  {
    id: 'srv-2',
    name: 'Christmas Service',
    schedule: 'Fri 25 Dec · 8:30 AM',
    branchId: 'ahodwo',
    branchLabel: 'Ahodwo (Main)',
    preacher: 'Rev. Kwabena Asante',
    preacherInitials: 'KA',
    status: 'Approved',
    rosterFilled: 20,
    rosterTotal: 20,
  },
  {
    id: 'srv-3',
    name: 'Multiplied Grace',
    schedule: 'Sun 27 Dec · 8:30 AM',
    branchId: 'ahodwo',
    branchLabel: 'Ahodwo (Main)',
    preacher: 'Rev. Daniel Mensah',
    preacherInitials: 'DM',
    status: 'Awaiting approval',
    rosterFilled: 18,
    rosterTotal: 20,
  },
  {
    id: 'srv-4',
    name: 'Ayeduase Worship',
    schedule: 'Sun 27 Dec · 9:00 AM',
    branchId: 'branch-2',
    branchLabel: 'Branch 2',
    preacher: 'Rev. Isaac Boateng',
    preacherInitials: 'IB',
    status: 'Draft',
    rosterFilled: 11,
    rosterTotal: 16,
  },
  {
    id: 'srv-5',
    name: 'Watch Night Service',
    schedule: 'Thu 31 Dec · 8:00 PM',
    branchId: 'all',
    branchLabel: 'All branches',
    preacher: 'Rev. Kwabena Asante',
    preacherInitials: 'KA',
    status: 'Awaiting approval',
    rosterFilled: 22,
    rosterTotal: 26,
  },
];

// December 2026 starts on Tuesday (offset = 1 when Mon = 0)
export const DECEMBER_EVENT_DAYS = new Set([6, 13, 20, 21, 22, 23, 25, 26, 27, 29, 31]);
export const DECEMBER_TODAY = 23;
