export type FollowUpBucket = 'overdue' | 'today' | 'done';
export type PrayerVisibility = 'Private' | 'Pastoral only' | 'Anonymous' | 'Public';

export interface AbsenteeRow {
  id: string;
  personId?: string;
  name: string;
  initials: string;
  phone: string;
  homecell: string;
  missedCount: number;
  serviceType: 'Sunday' | 'Small group';
  followUpStatus: 'Unassigned' | 'In progress' | 'Contacted' | 'Overdue';
  owner: string;
}

export interface PastorFollowUpTask {
  id: string;
  name: string;
  reason: string;
  channel: 'Call' | 'WhatsApp' | 'Visit';
  dueLabel: string;
  bucket: FollowUpBucket;
}

export interface PrayerRequestItem {
  id: string;
  requester: string;
  category: 'Health' | 'Family' | 'Finance' | 'Career' | 'Spiritual';
  visibility: PrayerVisibility;
  summary: string;
  date: string;
  status: 'Open' | 'Prayed' | 'Answered';
  note?: string;
}

export interface ScheduleSlot {
  time: string;
  segment: string;
  owner: string;
  duration: string;
}

export const INITIAL_ABSENTEES: AbsenteeRow[] = [
  {
    id: 'abs-1',
    personId: 'p-4',
    name: 'Akosua Darko',
    initials: 'AD',
    phone: '054 671 2290',
    homecell: 'Daban West',
    missedCount: 3,
    serviceType: 'Sunday',
    followUpStatus: 'Overdue',
    owner: 'Rev. Daniel Mensah',
  },
  {
    id: 'abs-2',
    personId: 'p-8',
    name: 'Prince Kusi',
    initials: 'PK',
    phone: '050 441 7821',
    homecell: 'Tafo East',
    missedCount: 4,
    serviceType: 'Sunday',
    followUpStatus: 'In progress',
    owner: 'Yaw Adjei',
  },
  {
    id: 'abs-3',
    name: 'Beatrice Amponsah',
    initials: 'BA',
    phone: '024 781 3340',
    homecell: 'Nhyiaeso Cell 3',
    missedCount: 2,
    serviceType: 'Sunday',
    followUpStatus: 'Unassigned',
    owner: 'Unassigned',
  },
  {
    id: 'abs-4',
    name: 'Isaac Tetteh',
    initials: 'IT',
    phone: '055 910 2214',
    homecell: 'Ahodwo Central 1',
    missedCount: 3,
    serviceType: 'Small group',
    followUpStatus: 'Contacted',
    owner: 'Deacon Kwabena',
  },
  {
    id: 'abs-5',
    name: 'Comfort Osei',
    initials: 'CO',
    phone: '020 339 8104',
    homecell: 'Nhyiaeso Cell 3',
    missedCount: 2,
    serviceType: 'Sunday',
    followUpStatus: 'In progress',
    owner: 'Rev. Daniel Mensah',
  },
];

export const INITIAL_PASTOR_FOLLOWUPS: PastorFollowUpTask[] = [
  {
    id: 'pf-1',
    name: 'Akosua Darko',
    reason: 'Missed 3 Sundays',
    channel: 'Call',
    dueLabel: '2 days overdue',
    bucket: 'overdue',
  },
  {
    id: 'pf-2',
    name: 'Kwame Mensah',
    reason: 'First-time visitor',
    channel: 'WhatsApp',
    dueLabel: '1 day overdue',
    bucket: 'overdue',
  },
  {
    id: 'pf-3',
    name: 'Comfort Osei',
    reason: 'Health check-in',
    channel: 'Call',
    dueLabel: 'Today · 3:00 PM',
    bucket: 'today',
  },
  {
    id: 'pf-4',
    name: 'Beatrice Amponsah',
    reason: 'Missed 2 Sundays',
    channel: 'WhatsApp',
    dueLabel: 'Today · 5:00 PM',
    bucket: 'today',
  },
  {
    id: 'pf-5',
    name: 'Ama Owusu',
    reason: 'Sabbath Delight thanks',
    channel: 'WhatsApp',
    dueLabel: 'Completed Mon',
    bucket: 'done',
  },
];

export const INITIAL_PRAYER_REQUESTS: PrayerRequestItem[] = [
  {
    id: 'pr-1',
    requester: 'Anonymous',
    category: 'Health',
    visibility: 'Anonymous',
    summary: 'Healing and strength ahead of scheduled hospital review.',
    date: '21 Dec',
    status: 'Open',
  },
  {
    id: 'pr-2',
    requester: 'Grace Addo',
    category: 'Family',
    visibility: 'Private',
    summary: 'Peace and reconciliation within extended family.',
    date: '20 Dec',
    status: 'Open',
  },
  {
    id: 'pr-3',
    requester: 'Samuel Owusu',
    category: 'Career',
    visibility: 'Pastoral only',
    summary: 'Guidance on job transition in Kumasi.',
    date: '19 Dec',
    status: 'Open',
  },
  {
    id: 'pr-4',
    requester: 'Rebecca Boateng',
    category: 'Spiritual',
    visibility: 'Public',
    summary: 'Thanksgiving for completed university exams.',
    date: '18 Dec',
    status: 'Prayed',
  },
];

export const PENDING_SCHEDULE_SLOTS: ScheduleSlot[] = [
  { time: '08:30', segment: 'Opening prayer & praise', owner: 'Ama Owusu', duration: '35m' },
  { time: '09:05', segment: 'Testimonies & welcome', owner: 'Efua Mensah', duration: '15m' },
  { time: '09:20', segment: 'The Word', owner: 'Rev. Daniel Mensah', duration: '55m' },
  { time: '10:15', segment: 'Tithes & offerings', owner: 'Deacon Kwabena', duration: '20m' },
  { time: '10:35', segment: 'Announcements & grace', owner: 'Abena Osei', duration: '15m' },
];
