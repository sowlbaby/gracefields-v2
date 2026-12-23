export interface ServiceInstance {
  id: string;
  title: string;
  dateLabel: string;
  timeRange: string;
  branch: string;
  venue: string;
  version: string;
  status: 'Draft' | 'Awaiting GO' | 'Approved';
  preacher: string;
  slots: {
    id: string;
    time: string;
    segment: string;
    owner: string;
    duration: string;
    plannedMin: number;
    actualMin?: number;
  }[];
  approvals: {
    step: string;
    who: string;
    done: boolean;
  }[];
}

export const INITIAL_SERVICE_INSTANCES: ServiceInstance[] = [
  {
    id: 'svc-sun-27',
    title: 'Multiplied Grace',
    dateLabel: 'Sun 27 Dec',
    timeRange: '8:30 – 11:30 AM',
    branch: 'Ahodwo (Main)',
    venue: 'Main Auditorium',
    version: 'v1.2',
    status: 'Awaiting GO',
    preacher: 'Rev. Daniel Mensah',
    slots: [
      { id: 'sl-1', time: '08:30', segment: 'Opening prayer & worship', owner: 'Ama Owusu', duration: '35m', plannedMin: 35, actualMin: 38 },
      { id: 'sl-2', time: '09:05', segment: 'Welcome & Akwaaba', owner: 'Efua Mensah', duration: '15m', plannedMin: 15, actualMin: 14 },
      { id: 'sl-3', time: '09:20', segment: 'Tithes & offerings', owner: 'Mr. Owusu Boateng', duration: '20m', plannedMin: 20, actualMin: 24 },
      { id: 'sl-4', time: '09:40', segment: 'Word ministration', owner: 'Rev. Daniel Mensah', duration: '65m', plannedMin: 65, actualMin: 72 },
      { id: 'sl-5', time: '10:45', segment: 'Altar call & benediction', owner: 'Rev. Daniel Mensah', duration: '30m', plannedMin: 30, actualMin: 29 },
      { id: 'sl-6', time: '11:15', segment: 'Announcements & close', owner: 'Abena Osei', duration: '15m', plannedMin: 15, actualMin: 15 },
    ],
    approvals: [
      { step: '1. Resident Pastor', who: 'Rev. Daniel Mensah', done: true },
      { step: '2. Head of Admin', who: 'Abena Osei', done: true },
      { step: '3. General Overseer', who: 'Rev. Kwabena Asante', done: false },
    ],
  },
  {
    id: 'svc-xmas-25',
    title: 'Christmas Service',
    dateLabel: 'Fri 25 Dec',
    timeRange: '8:30 – 11:00 AM',
    branch: 'All 9 locations',
    venue: 'All Chapels',
    version: 'v1.0',
    status: 'Approved',
    preacher: 'Rev. Kwabena Asante',
    slots: [
      { id: 'x-1', time: '08:30', segment: 'Carols & praise', owner: 'Choir Lead', duration: '45m', plannedMin: 45 },
      { id: 'x-2', time: '09:15', segment: 'Christmas message', owner: 'Rev. Kwabena Asante', duration: '60m', plannedMin: 60 },
      { id: 'x-3', time: '10:15', segment: 'Thanksgiving offering', owner: 'Treasury Team', duration: '25m', plannedMin: 25 },
      { id: 'x-4', time: '10:40', segment: 'Prayer & close', owner: 'Rev. Daniel Mensah', duration: '20m', plannedMin: 20 },
    ],
    approvals: [
      { step: '1. Resident Pastor', who: 'Rev. Daniel Mensah', done: true },
      { step: '2. Head of Admin', who: 'Abena Osei', done: true },
      { step: '3. General Overseer', who: 'Rev. Kwabena Asante', done: true },
    ],
  },
  {
    id: 'svc-watch-31',
    title: 'Charis Watch Night',
    dateLabel: 'Thu 31 Dec',
    timeRange: '8:00 PM – 12:30 AM',
    branch: 'All 9 locations',
    venue: 'Main Auditorium',
    version: 'v0.9',
    status: 'Draft',
    preacher: 'Rev. Kwabena Asante',
    slots: [
      { id: 'w-1', time: '20:00', segment: 'Night praise & worship', owner: 'Praise & Worship', duration: '60m', plannedMin: 60 },
      { id: 'w-2', time: '21:00', segment: 'Testimonies & thanksgiving', owner: 'Abena Osei', duration: '45m', plannedMin: 45 },
      { id: 'w-3', time: '21:45', segment: 'Prophetic word', owner: 'Rev. Kwabena Asante', duration: '75m', plannedMin: 75 },
      { id: 'w-4', time: '23:00', segment: 'Crossover prayer & count', owner: 'All Pastors', duration: '90m', plannedMin: 90 },
    ],
    approvals: [
      { step: '1. Resident Pastor', who: 'Rev. Daniel Mensah', done: true },
      { step: '2. Head of Admin', who: 'Abena Osei', done: false },
      { step: '3. General Overseer', who: 'Rev. Kwabena Asante', done: false },
    ],
  },
];

export interface DutyRosterRow {
  id: string;
  role: string;
  department: string;
  person: string;
  initials: string;
  status: 'Confirmed' | 'Pending' | 'Swap requested';
}

export const INITIAL_DUTY_ROSTER: DutyRosterRow[] = [
  { id: 'r1', role: 'Praise & Worship', department: 'Choir', person: 'Ama Owusu', initials: 'AO', status: 'Confirmed' },
  { id: 'r2', role: 'Prayer Leader', department: 'Pastors', person: 'Rev. Daniel Mensah', initials: 'DM', status: 'Confirmed' },
  { id: 'r3', role: 'Akwaaba Lead', department: 'Hospitality', person: 'Efua Mensah', initials: 'EM', status: 'Pending' },
  { id: 'r4', role: 'Media Engineer', department: 'Media', person: 'Yaw Boakye', initials: 'YB', status: 'Confirmed' },
  { id: 'r5', role: 'Protocol & Ushers', department: 'Protocol', person: 'Kwabena Boateng', initials: 'KB', status: 'Swap requested' },
  { id: 'r6', role: 'Children Teacher', department: 'Kids', person: 'Adwoa Mensah', initials: 'AM', status: 'Pending' },
];

export interface AlmanacItem {
  id: string;
  date: string;
  title: string;
  schedule: string;
  branch: string;
  category: 'Worship' | 'Prayer' | 'Fellowship' | 'Convention';
  channel: 'In person' | 'Zoom';
}

export const ALMANAC_EVENTS: AlmanacItem[] = [
  { id: 'al-1', date: 'Every Sun', title: 'Multiplied Grace Service', schedule: '8:30 – 11:30 AM', branch: 'All 9 locations', category: 'Worship', channel: 'In person' },
  { id: 'al-2', date: '1st Sun', title: 'Koinonia Service', schedule: '8:30 – 11:30 AM', branch: 'All 9 locations', category: 'Fellowship', channel: 'In person' },
  { id: 'al-3', date: '1st Sat', title: 'Sabbath Delight', schedule: '7:00 – 9:00 AM', branch: 'Ahodwo (Main)', category: 'Prayer', channel: 'In person' },
  { id: 'al-4', date: 'Mon & Fri', title: 'GEM Online Prayer', schedule: '4:30 – 6:00 AM', branch: 'Church-wide', category: 'Prayer', channel: 'Zoom' },
  { id: 'al-5', date: '25 Dec', title: 'Christmas Service', schedule: '8:30 – 11:00 AM', branch: 'All 9 locations', category: 'Worship', channel: 'In person' },
  { id: 'al-6', date: '29 Dec', title: 'Special Prayer Requests', schedule: 'Last Tue · 6:00 PM', branch: 'Pastors', category: 'Prayer', channel: 'In person' },
  { id: 'al-7', date: '31 Dec', title: 'Charis Watch Night', schedule: '8:00 PM – 12:30 AM', branch: 'All 9 locations', category: 'Convention', channel: 'In person' },
  { id: 'al-8', date: '01 Jan', title: 'New Year Service', schedule: '9:00 – 11:30 AM', branch: 'All 9 locations', category: 'Worship', channel: 'In person' },
];

export interface PastoralCaseRecord {
  id: string;
  person: string;
  type: 'Hospital visit' | 'Bereavement' | 'Counselling' | 'Welfare';
  carer: string;
  visibility: 'Private' | 'Pastoral only' | 'Anonymous';
  status: 'Active' | 'Follow up' | 'Closed';
  sessions: number;
  lastVisit: string;
  welfareLinked?: boolean;
  notes: string;
}

export const INITIAL_PASTORAL_CASES: PastoralCaseRecord[] = [
  { id: 'c1', person: 'Akosua Darko', type: 'Hospital visit', carer: 'Rev. Daniel Mensah', visibility: 'Private', status: 'Active', sessions: 2, lastVisit: '21 Dec', notes: 'Visited at Komfo Anokye ward; follow up scheduled after review.' },
  { id: 'c2', person: 'Boateng Family', type: 'Bereavement', carer: 'Deacon Kwabena', visibility: 'Pastoral only', status: 'Active', sessions: 3, lastVisit: '20 Dec', welfareLinked: true, notes: 'Welfare support coordinated with church treasury team.' },
  { id: 'c3', person: 'Anonymous Member', type: 'Counselling', carer: 'Rev. Eunice Darko', visibility: 'Anonymous', status: 'Closed', sessions: 4, lastVisit: '14 Dec', notes: 'Completed 4 pastoral sessions.' },
  { id: 'c4', person: 'Kwesi Osei', type: 'Welfare', carer: 'Rev. Samuel Ofori', visibility: 'Pastoral only', status: 'Follow up', sessions: 1, lastVisit: '19 Dec', welfareLinked: true, notes: 'Pending Head of Admin approval for welfare disbursement.' },
];

export interface TestimonyRecord {
  id: string;
  requester: string;
  category: string;
  summary: string;
  date: string;
  consentGranted: boolean;
}

export const INITIAL_TESTIMONIES: TestimonyRecord[] = [
  { id: 'tm-1', requester: 'Maame Yaa Asante', category: 'Health', summary: 'Successful recovery after surgery.', date: '20 Dec', consentGranted: true },
  { id: 'tm-2', requester: 'Kofi Boateng', category: 'Career', summary: 'Confirmed permanent placement in Kumasi.', date: '15 Dec', consentGranted: true },
  { id: 'tm-3', requester: 'Adwoa Mensah', category: 'Family', summary: 'Peace restored and relocation completed.', date: '10 Dec', consentGranted: false },
];

export const PASTOR_CARERS = [
  'Rev. Daniel Mensah',
  'Rev. Eunice Darko',
  'Rev. Samuel Ofori',
  'Rev. Grace Twumasi',
  'Deacon Kwabena',
];
