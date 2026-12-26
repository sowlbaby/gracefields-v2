export type ActivityStatus = 'Active' | 'At risk' | 'Inactive' | 'Exempt';
/** Alias retained for existing imports */
export type MemberStatus = ActivityStatus;

export type MembershipStatus =
  | 'Contact'
  | 'First time visitor'
  | 'Regular visitor'
  | 'New Members Class'
  | 'Member'
  | 'Deceased'
  | 'Relocated'
  | 'Left church'
  | 'Transferred out';

export type PersonCategory =
  | 'Adult'
  | 'Youth/Teen'
  | 'Child'
  | 'First time visitor'
  | 'Regular visitor'
  | 'Member'
  | 'Pastor'
  | 'Minister'
  | 'Deacon'
  | 'Staff'
  | 'Volunteer/Worker'
  | 'Leader'
  | 'Other contact';

export type AgeBand = 'Child' | 'Teen' | 'Youth' | 'Young adult' | 'Adult' | 'Senior';
/** Titles come from Settings > Words and lists; older records keep the title they were saved with. */
export type PersonTitle = string;
export type BaptismStatus = 'Baptised' | 'Not baptised' | 'Unknown';
export type RecordSource =
  | 'Registration'
  | 'QR'
  | 'Paper entry'
  | 'Import'
  | 'Existing member';
export type TimelineEventType =
  | 'Registered'
  | 'Visit'
  | 'Attendance'
  | 'Stage'
  | 'Group'
  | 'Transfer'
  | 'Follow up'
  | 'Status'
  | 'Note';

export interface FamilyMemberLink {
  id: string;
  personId?: string;
  name: string;
  initials: string;
  avatarTone: 'navy' | 'blue' | 'accent' | 'tint';
  relation: 'Spouse' | 'Child' | 'Parent' | 'Guardian' | 'Sibling' | 'Relative';
  status: string;
  phone?: string;
  isHead?: boolean;
}

export interface MemberGroupLink {
  name: string;
  type: 'Homecell' | 'Department' | 'Class' | 'Ministry';
  role: string;
  joined: string;
  attendanceRate: number;
}

export interface MemberAttendanceRecord {
  date: string;
  service: string;
  method: 'Self check-in' | 'Roll call' | 'Usher desk';
  status: 'Present' | 'Absent' | 'Excused';
}

export interface WeekAttendanceDot {
  weekLabel: string;
  date: string;
  status: 'Present' | 'Absent' | 'Excused';
}

export interface MemberFollowUp {
  id?: string;
  date: string;
  type?: 'Visitor' | 'Absentee' | 'New member' | 'Prayer' | 'Pastoral';
  channel: 'Call' | 'WhatsApp' | 'Visit' | 'Home visit' | 'In church';
  owner: string;
  outcome: string;
  status?: 'Open' | 'In progress' | 'Overdue' | 'Closed';
  attempt?: string;
  dueLabel?: string;
}

export interface MemberPathwayStep {
  stage: string;
  date: string;
  done: boolean;
  current?: boolean;
}

export interface MemberGivingEntry {
  date: string;
  category: string;
  method: 'MoMo' | 'Cash' | 'POS' | 'Bank';
  amountGhs: number;
}

export interface ActivityHistoryEntry {
  id: string;
  date: string;
  from: ActivityStatus;
  to: ActivityStatus;
  reason: string;
  note?: string;
  actor: string;
  endDate?: string;
}

export interface TimelineEntry {
  id: string;
  date: string;
  type: TimelineEventType;
  title: string;
  detail: string;
  actor: string;
}

export interface GeneralNote {
  id: string;
  date: string;
  author: string;
  text: string;
}

export interface BranchHistoryEntry {
  branchName: string;
  from: string;
  to: string;
  reason?: string;
}

export interface PersonRecord {
  /** Unique immutable system ID */
  id: string;
  /** Issued only when membershipStatus is Member (format GFC/AHD/2027/0001) */
  membershipNo: string;
  title?: PersonTitle;
  firstName: string;
  middleName?: string;
  lastName: string;
  preferredName?: string;
  fullName: string;
  initials: string;
  avatarTone: 'navy' | 'blue' | 'accent' | 'tint';
  photoUrl?: string;
  gender: 'Male' | 'Female';
  dob: string;
  age: number;
  ageBand: AgeBand;
  /** Legacy short group kept for compatibility */
  ageGroup: 'Adult' | 'Youth' | 'Teen';
  roleTitle: string;
  /** Single primary category kept for compatibility */
  category: 'Member' | 'Leader' | 'Deacon' | 'Minister' | 'Youth' | 'Child' | 'Visitor';
  categories: PersonCategory[];
  /** Separate lifecycle membership status */
  membershipStatus: MembershipStatus;
  membershipDate?: string;
  memorialDate?: string;
  /** Separate nightly activity status */
  status: ActivityStatus;
  /** Set when a pastor deactivates someone by hand; the activity rule then leaves their status alone. */
  manualStatus?: boolean;
  phone: string;
  whatsapp: string;
  whatsappSameAsPhone: boolean;
  email: string;
  preferredContact: 'Call' | 'WhatsApp' | 'SMS' | 'Email';
  branchId: string;
  branchName: string;
  branchHistory: BranchHistoryEntry[];
  department: string;
  departments: string[];
  ministries: string[];
  homecell: string;
  leadershipPositions: { title: string; startDate: string }[];
  previousChurch?: string;
  joinedDate: string;
  joinedSort: number;
  lastAttended: string;
  lastAttendedSort: number;
  birthdayMonth: string;
  /** From Settings > Words and lists. */
  maritalStatus: string;
  weddingAnniversary?: string;
  employmentStatus?: string;
  occupation?: string;
  education?: string;
  /** Confidential field group */
  address: string;
  locality: string;
  ghanaPostAddress: string;
  gpsPin: string;
  houseNumber: string;
  landmark: string;
  /** Emergency contact */
  emergencyContact: string;
  emergencyName: string;
  emergencyRelation: string;
  emergencyPhone: string;
  /** Consent */
  consentSms: boolean;
  consentWhatsapp: boolean;
  consentCall: boolean;
  consentDate: string;
  /** Consent text version agreed to (Settings > Privacy and data). Missing on records made before versions. */
  consentVersion?: number;
  optOuts: string[];
  /** System & Audit */
  createdBy: string;
  createdDate: string;
  lastUpdatedBy: string;
  lastUpdatedDate: string;
  source: RecordSource;
  /** Optional visitor details */
  visitCount?: number;
  firstVisitDate?: string;
  lastVisitDate?: string;
  howHeard?: string;
  invitedBy?: string;
  assignedOutreach?: string;
  /** Child safety fields */
  childClass?: string;
  pickupAuthorised?: string[];
  medicalFlag?: string;
  /** Metrics & linked data */
  attendanceRate: number;
  last12Weeks: WeekAttendanceDot[];
  baptised: boolean;
  baptismStatus: BaptismStatus;
  baptismDate?: string;
  baptismPlace?: string;
  skills: string[];
  householdName?: string;
  family: FamilyMemberLink[];
  groups: MemberGroupLink[];
  attendanceHistory: MemberAttendanceRecord[];
  followUps: MemberFollowUp[];
  activityHistory: ActivityHistoryEntry[];
  pathway: MemberPathwayStep[];
  tithePaidThisPeriod: boolean;
  givingHistory: MemberGivingEntry[];
  timeline: TimelineEntry[];
  notes: GeneralNote[];
}

export interface AuditEntry {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  target: string;
  detail: string;
}

export interface SavedPeopleView {
  id: string;
  name: string;
  filters: {
    summaryChip: string;
    branch: string;
    category: string;
    membershipStatus: string;
    activityStatus: string;
    ageBand: string;
    gender: string;
    homecell: string;
    department: string;
    maritalStatus: string;
    baptism: string;
    birthdayMonth: string;
    joinedRange: string;
  };
}

function makeWeeks(pattern: ('P' | 'A' | 'E')[]): WeekAttendanceDot[] {
  const dates = [
    '04 Oct',
    '11 Oct',
    '18 Oct',
    '25 Oct',
    '01 Nov',
    '08 Nov',
    '15 Nov',
    '22 Nov',
    '29 Nov',
    '06 Dec',
    '13 Dec',
    '20 Dec',
  ];
  return dates.map((d, i) => {
    const code = pattern[i] ?? 'P';
    return {
      weekLabel: `W${i + 1}`,
      date: d,
      status: code === 'P' ? 'Present' : code === 'E' ? 'Excused' : 'Absent',
    };
  });
}

export const INITIAL_PEOPLE: PersonRecord[] = [
  {
    id: 'PER-1001',
    membershipNo: 'GFC/AHD/2018/0004',
    title: 'Rev.',
    firstName: 'Kwabena',
    lastName: 'Asante',
    fullName: 'Kwabena Asante',
    initials: 'KA',
    avatarTone: 'navy',
    gender: 'Male',
    dob: '14 May 1974',
    age: 52,
    ageBand: 'Adult',
    ageGroup: 'Adult',
    roleTitle: 'General Overseer',
    category: 'Minister',
    categories: ['Adult', 'Member', 'Pastor', 'Leader', 'Staff'],
    membershipStatus: 'Member',
    membershipDate: '01 Jan 2018',
    status: 'Active',
    phone: '024 100 0011',
    whatsapp: '024 100 0011',
    whatsappSameAsPhone: true,
    email: 'k.asante@gracefields.org',
    preferredContact: 'Call',
    branchId: 'ahodwo',
    branchName: 'Ahodwo (Main)',
    branchHistory: [{ branchName: 'Ahodwo (Main)', from: 'Jan 2018', to: 'Present' }],
    department: 'Pastoral',
    departments: ['Pastoral', 'Leadership Council'],
    ministries: ['Teaching Ministry'],
    homecell: 'Nhyiaeso Cell 3',
    leadershipPositions: [{ title: 'General Overseer', startDate: 'Jan 2018' }],
    joinedDate: '01 Jan 2018',
    joinedSort: 20180101,
    lastAttended: '20 Dec 2026',
    lastAttendedSort: 20261220,
    birthdayMonth: 'May',
    maritalStatus: 'Married',
    weddingAnniversary: '18 Aug 2002',
    employmentStatus: 'Full-time',
    occupation: 'Clergy',
    education: 'MDiv Theology',
    address: 'Plot 2, Ridge Crescent, Nhyiaeso, Kumasi',
    locality: 'Nhyiaeso',
    ghanaPostAddress: 'AK-048-1120',
    gpsPin: '6.6782, -1.6224',
    houseNumber: 'Hse 2B',
    landmark: 'Near Chariset Hotel',
    emergencyContact: 'Abena Nyarko (Spouse) · 024 100 0012',
    emergencyName: 'Abena Nyarko',
    emergencyRelation: 'Spouse',
    emergencyPhone: '024 100 0012',
    consentSms: true,
    consentWhatsapp: true,
    consentCall: true,
    consentDate: '01 Jan 2018',
    optOuts: [],
    createdBy: 'System Seed',
    createdDate: '01 Jan 2018',
    lastUpdatedBy: 'Abena Osei',
    lastUpdatedDate: '19 Dec 2026',
    source: 'Existing member',
    attendanceRate: 98,
    last12Weeks: makeWeeks(['P', 'P', 'P', 'P', 'P', 'P', 'P', 'P', 'P', 'P', 'P', 'P']),
    baptised: true,
    baptismStatus: 'Baptised',
    baptismDate: '12 Aug 1995',
    baptismPlace: 'Kumasi Central',
    skills: ['Preaching', 'Leadership', 'Counselling'],
    householdName: 'Asante household',
    family: [
      { id: 'fam-1', personId: 'PER-1002', name: 'Abena Nyarko', initials: 'AN', avatarTone: 'accent', relation: 'Spouse', status: 'Active', phone: '024 100 0012', isHead: false },
      { id: 'fam-2', personId: 'PER-1012', name: 'Kofi Asante Jnr', initials: 'KA', avatarTone: 'tint', relation: 'Child', status: 'Children Ministry' },
    ],
    groups: [
      { name: 'Leadership Council', type: 'Ministry', role: 'Chair', joined: 'Jan 2018', attendanceRate: 100 },
      { name: 'Nhyiaeso Cell 3', type: 'Homecell', role: 'Oversight', joined: 'Jan 2018', attendanceRate: 92 },
    ],
    attendanceHistory: [
      { date: '20 Dec 2026', service: 'Multiplied Grace', method: 'Self check-in', status: 'Present' },
      { date: '16 Dec 2026', service: 'Koinonia Midweek', method: 'Roll call', status: 'Present' },
      { date: '13 Dec 2026', service: 'Multiplied Grace', method: 'Self check-in', status: 'Present' },
      { date: '06 Dec 2026', service: 'Multiplied Grace', method: 'Self check-in', status: 'Present' },
    ],
    followUps: [],
    activityHistory: [
      { id: 'ah-1', date: '01 Jan 2018', from: 'Active', to: 'Active', reason: 'Founding leadership', actor: 'System' },
    ],
    pathway: [
      { stage: 'Visitor', date: 'Jan 2018', done: true },
      { stage: 'New Members Class', date: 'Jan 2018', done: true },
      { stage: 'Encounter', date: 'Jan 2018', done: true },
      { stage: 'Passed out', date: 'Jan 2018', done: true },
      { stage: 'Department', date: 'Jan 2018', done: true },
      { stage: 'Threshingfield', date: 'Jan 2018', done: true },
    ],
    tithePaidThisPeriod: true,
    givingHistory: [
      { date: '20 Dec 2026', category: 'Tithes', method: 'Bank', amountGhs: 2500 },
      { date: '06 Dec 2026', category: 'Thanksgiving', method: 'Bank', amountGhs: 600 },
    ],
    timeline: [
      { id: 't-1', date: '20 Dec 2026', type: 'Attendance', title: 'Multiplied Grace Service', detail: 'Checked in at Ahodwo (Main)', actor: 'Self check-in' },
      { id: 't-2', date: '16 Dec 2026', type: 'Attendance', title: 'Koinonia Midweek', detail: 'Roll call verified', actor: 'Yaw Adjei' },
      { id: 't-3', date: '04 Nov 2026', type: 'Note', title: 'Leadership planning', detail: 'Confirmed Q1 2027 service themes', actor: 'Abena Osei' },
      { id: 't-4', date: '01 Jan 2018', type: 'Registered', title: 'Record created', detail: 'Existing member import · GFC/AHD/2018/0004', actor: 'System' },
    ],
    notes: [
      { id: 'n-1', date: '12 Dec 2026', author: 'Abena Osei', text: 'Confirmed availability for New Year Crossover service.' },
    ],
  },
  {
    id: 'PER-1002',
    membershipNo: 'GFC/AHD/2018/0005',
    title: 'Mrs',
    firstName: 'Abena',
    lastName: 'Nyarko',
    fullName: 'Abena Nyarko',
    initials: 'AN',
    avatarTone: 'accent',
    gender: 'Female',
    dob: '22 Sep 1979',
    age: 47,
    ageBand: 'Adult',
    ageGroup: 'Adult',
    roleTitle: 'Women Ministry Lead',
    category: 'Leader',
    categories: ['Adult', 'Member', 'Leader', 'Volunteer/Worker'],
    membershipStatus: 'Member',
    membershipDate: '01 Jan 2018',
    status: 'Active',
    phone: '024 100 0012',
    whatsapp: '024 100 0012',
    whatsappSameAsPhone: true,
    email: 'a.nyarko@gracefields.org',
    preferredContact: 'WhatsApp',
    branchId: 'ahodwo',
    branchName: 'Ahodwo (Main)',
    branchHistory: [{ branchName: 'Ahodwo (Main)', from: 'Jan 2018', to: 'Present' }],
    department: 'Sherfields',
    departments: ['Sherfields', 'Welfare'],
    ministries: ['Women Ministry'],
    homecell: 'Nhyiaeso Cell 3',
    leadershipPositions: [{ title: 'Women Ministry Lead', startDate: 'Feb 2019' }],
    joinedDate: '01 Jan 2018',
    joinedSort: 20180101,
    lastAttended: '20 Dec 2026',
    lastAttendedSort: 20261220,
    birthdayMonth: 'Sep',
    maritalStatus: 'Married',
    weddingAnniversary: '18 Aug 2002',
    employmentStatus: 'Self-employed',
    occupation: 'Business Owner',
    education: 'BSc Management',
    address: 'Plot 2, Ridge Crescent, Nhyiaeso, Kumasi',
    locality: 'Nhyiaeso',
    ghanaPostAddress: 'AK-048-1120',
    gpsPin: '6.6782, -1.6224',
    houseNumber: 'Hse 2B',
    landmark: 'Near Chariset Hotel',
    emergencyContact: 'Kwabena Asante (Spouse) · 024 100 0011',
    emergencyName: 'Kwabena Asante',
    emergencyRelation: 'Spouse',
    emergencyPhone: '024 100 0011',
    consentSms: true,
    consentWhatsapp: true,
    consentCall: true,
    consentDate: '01 Jan 2018',
    optOuts: [],
    createdBy: 'Abena Osei',
    createdDate: '01 Jan 2018',
    lastUpdatedBy: 'Abena Osei',
    lastUpdatedDate: '10 Dec 2026',
    source: 'Existing member',
    attendanceRate: 95,
    last12Weeks: makeWeeks(['P', 'P', 'P', 'P', 'P', 'E', 'P', 'P', 'P', 'P', 'P', 'P']),
    baptised: true,
    baptismStatus: 'Baptised',
    baptismDate: '20 Apr 1998',
    baptismPlace: 'Accra Central',
    skills: ['Hospitality', 'Mentoring', 'Event Planning'],
    householdName: 'Asante household',
    family: [
      { id: 'fam-3', personId: 'PER-1001', name: 'Kwabena Asante', initials: 'KA', avatarTone: 'navy', relation: 'Spouse', status: 'Active', phone: '024 100 0011', isHead: true },
      { id: 'fam-4', personId: 'PER-1012', name: 'Kofi Asante Jnr', initials: 'KA', avatarTone: 'tint', relation: 'Child', status: 'Children Ministry' },
    ],
    groups: [
      { name: 'Women Ministry', type: 'Ministry', role: 'Lead', joined: 'Feb 2019', attendanceRate: 97 },
      { name: 'Nhyiaeso Cell 3', type: 'Homecell', role: 'Host', joined: 'Jan 2018', attendanceRate: 95 },
    ],
    attendanceHistory: [
      { date: '20 Dec 2026', service: 'Multiplied Grace', method: 'Self check-in', status: 'Present' },
      { date: '13 Dec 2026', service: 'Multiplied Grace', method: 'Self check-in', status: 'Present' },
    ],
    followUps: [],
    activityHistory: [
      { id: 'ah-2', date: '01 Jan 2018', from: 'Active', to: 'Active', reason: 'Joined Ahodwo (Main)', actor: 'System' },
    ],
    pathway: [
      { stage: 'Visitor', date: 'Jan 2018', done: true },
      { stage: 'New Members Class', date: 'Jan 2018', done: true },
      { stage: 'Encounter', date: 'Jan 2018', done: true },
      { stage: 'Passed out', date: 'Jan 2018', done: true },
      { stage: 'Department', date: 'Feb 2019', done: true },
      { stage: 'Threshingfield', date: 'Mar 2019', done: true },
    ],
    tithePaidThisPeriod: true,
    givingHistory: [
      { date: '18 Dec 2026', category: 'Tithes', method: 'MoMo', amountGhs: 1100 },
    ],
    timeline: [
      { id: 't-20', date: '20 Dec 2026', type: 'Attendance', title: 'Multiplied Grace Service', detail: 'Self check-in', actor: 'Abena Nyarko' },
      { id: 't-21', date: '15 Nov 2026', type: 'Group', title: 'Women Retreat', detail: 'Coordinated 84 attendees', actor: 'Abena Nyarko' },
    ],
    notes: [],
  },
  {
    id: 'p-1',
    membershipNo: 'GFC/AHD/2019/0114',
    title: 'Mrs',
    firstName: 'Ama',
    lastName: 'Owusu',
    fullName: 'Ama Owusu',
    initials: 'AO',
    avatarTone: 'navy',
    gender: 'Female',
    dob: '14 Oct 1990',
    age: 36,
    ageBand: 'Adult',
    ageGroup: 'Adult',
    roleTitle: 'Worship Lead',
    category: 'Leader',
    categories: ['Adult', 'Member', 'Leader', 'Volunteer/Worker'],
    membershipStatus: 'Member',
    membershipDate: '14 Oct 2019',
    status: 'Active',
    phone: '024 412 8830',
    whatsapp: '024 412 8830',
    whatsappSameAsPhone: true,
    email: 'ama.owusu@gracefields.org',
    preferredContact: 'WhatsApp',
    branchId: 'ahodwo',
    branchName: 'Ahodwo (Main)',
    branchHistory: [{ branchName: 'Ahodwo (Main)', from: 'Oct 2019', to: 'Present' }],
    department: 'Praise & Worship',
    departments: ['Praise & Worship'],
    ministries: ['Choir'],
    homecell: 'Nhyiaeso Cell 3',
    leadershipPositions: [{ title: 'Worship Lead', startDate: 'Nov 2019' }],
    previousChurch: 'Grace Baptist, Kumasi',
    joinedDate: '14 Oct 2019',
    joinedSort: 20191014,
    lastAttended: '20 Dec 2026',
    lastAttendedSort: 20261220,
    birthdayMonth: 'Oct',
    maritalStatus: 'Married',
    weddingAnniversary: '03 Jun 2017',
    employmentStatus: 'Full-time',
    occupation: 'Music Teacher',
    education: 'BA Music',
    address: 'Plot 18, Ridge Avenue, Nhyiaeso, Kumasi',
    locality: 'Nhyiaeso',
    ghanaPostAddress: 'AK-051-3342',
    gpsPin: '6.6801, -1.6211',
    houseNumber: 'Plot 18',
    landmark: 'Opposite Ridge Pharmacy',
    emergencyContact: 'Kwame Owusu (Spouse) · 024 412 8831',
    emergencyName: 'Kwame Owusu',
    emergencyRelation: 'Spouse',
    emergencyPhone: '024 412 8831',
    consentSms: true,
    consentWhatsapp: true,
    consentCall: true,
    consentDate: '14 Oct 2019',
    optOuts: [],
    createdBy: 'Abena Osei',
    createdDate: '14 Oct 2019',
    lastUpdatedBy: 'Rev. Daniel Mensah',
    lastUpdatedDate: '18 Dec 2026',
    source: 'Registration',
    attendanceRate: 94,
    last12Weeks: makeWeeks(['P', 'P', 'P', 'P', 'P', 'P', 'P', 'E', 'P', 'P', 'P', 'P']),
    baptised: true,
    baptismStatus: 'Baptised',
    baptismDate: '22 Mar 2020',
    baptismPlace: 'Ahodwo Sanctuary',
    skills: ['Vocals', 'Choir Direction', 'Mentoring'],
    householdName: 'Owusu household',
    family: [
      { id: 'f1', name: 'Kwame Owusu', initials: 'KO', avatarTone: 'blue', relation: 'Spouse', status: 'Active', phone: '024 412 8831', isHead: true },
      { id: 'f2', personId: 'PER-1013', name: 'Nana Yaa Owusu', initials: 'NY', avatarTone: 'tint', relation: 'Child', status: 'Children Ministry' },
    ],
    groups: [
      { name: 'Praise & Worship', type: 'Department', role: 'Lead', joined: 'Nov 2019', attendanceRate: 96 },
      { name: 'Nhyiaeso Cell 3', type: 'Homecell', role: 'Assistant', joined: 'Jan 2020', attendanceRate: 91 },
    ],
    attendanceHistory: [
      { date: '20 Dec 2026', service: 'Multiplied Grace', method: 'Self check-in', status: 'Present' },
      { date: '16 Dec 2026', service: 'Nhyiaeso Cell 3', method: 'Roll call', status: 'Present' },
      { date: '13 Dec 2026', service: 'Multiplied Grace', method: 'Self check-in', status: 'Present' },
      { date: '06 Dec 2026', service: 'Koinonia Service', method: 'Self check-in', status: 'Present' },
    ],
    followUps: [
      { id: 'fu-1', date: '12 Nov 2026', type: 'Pastoral', channel: 'WhatsApp', owner: 'Rev. Daniel Mensah', outcome: 'Thanked for leading Sabbath Delight', status: 'Closed', attempt: '1 of 3' },
    ],
    activityHistory: [
      { id: 'ah-3', date: '14 Oct 2019', from: 'Active', to: 'Active', reason: 'Completed New Members Class', actor: 'Abena Osei' },
    ],
    pathway: [
      { stage: 'Visitor', date: 'Jul 2019', done: true },
      { stage: 'New Members Class', date: 'Aug 2019', done: true },
      { stage: 'Encounter', date: 'Sep 2019', done: true },
      { stage: 'Passed out', date: 'Oct 2019', done: true },
      { stage: 'Department', date: 'Nov 2019', done: true },
      { stage: 'Threshingfield', date: 'Feb 2020', done: true },
    ],
    tithePaidThisPeriod: true,
    givingHistory: [
      { date: '20 Dec 2026', category: 'Tithes', method: 'MoMo', amountGhs: 1200 },
      { date: '06 Dec 2026', category: 'Thanksgiving', method: 'Bank', amountGhs: 450 },
      { date: '22 Nov 2026', category: 'Tithes', method: 'MoMo', amountGhs: 1200 },
    ],
    timeline: [
      { id: 't-30', date: '20 Dec 2026', type: 'Attendance', title: 'Multiplied Grace', detail: 'Self check-in at Ahodwo (Main)', actor: 'Ama Owusu' },
      { id: 't-31', date: '16 Dec 2026', type: 'Attendance', title: 'Nhyiaeso Cell 3', detail: 'Marked present by leader', actor: 'Yaw Adjei' },
      { id: 't-32', date: '12 Nov 2026', type: 'Follow up', title: 'WhatsApp check-in', detail: 'Thanked for leading worship', actor: 'Rev. Daniel Mensah' },
      { id: 't-33', date: '14 Oct 2019', type: 'Stage', title: 'Passed out · Member', detail: 'Issued GFC/AHD/2019/0114', actor: 'Abena Osei' },
    ],
    notes: [
      { id: 'n-2', date: '05 Dec 2026', author: 'Rev. Daniel Mensah', text: 'Confirmed worship roster for Christmas Eve Carols.' },
    ],
  },
  {
    id: 'p-2',
    membershipNo: 'GFC/AHD/2021/0289',
    title: 'Deacon',
    firstName: 'Kofi',
    lastName: 'Boateng',
    fullName: 'Kofi Boateng',
    initials: 'KB',
    avatarTone: 'accent',
    gender: 'Male',
    dob: '09 Mar 1984',
    age: 42,
    ageBand: 'Adult',
    ageGroup: 'Adult',
    roleTitle: 'Deacon & Facility Staff',
    category: 'Deacon',
    categories: ['Adult', 'Member', 'Deacon', 'Staff'],
    membershipStatus: 'Member',
    membershipDate: '05 Jan 2021',
    status: 'Active',
    phone: '020 884 1923',
    whatsapp: '020 884 1923',
    whatsappSameAsPhone: true,
    email: 'k.boateng@gracefields.org',
    preferredContact: 'Call',
    branchId: 'ahodwo',
    branchName: 'Ahodwo (Main)',
    branchHistory: [{ branchName: 'Ahodwo (Main)', from: 'Jan 2021', to: 'Present' }],
    department: 'Ushers',
    departments: ['Ushers', 'Protocol'],
    ministries: ['Men Ministry'],
    homecell: 'Ahodwo Central 1',
    leadershipPositions: [{ title: 'Head Deacon · Protocol', startDate: 'Mar 2023' }],
    joinedDate: '05 Jan 2021',
    joinedSort: 20210105,
    lastAttended: '20 Dec 2026',
    lastAttendedSort: 20261220,
    birthdayMonth: 'Mar',
    maritalStatus: 'Married',
    weddingAnniversary: '12 Dec 2012',
    employmentStatus: 'Full-time',
    occupation: 'Operations Officer',
    education: 'HND Civil Engineering',
    address: 'House 4, Danyame Road, Kumasi',
    locality: 'Ahodwo',
    ghanaPostAddress: 'AK-039-8841',
    gpsPin: '6.6754, -1.6290',
    houseNumber: 'Hse 4',
    landmark: 'Behind Ahodwo Roundabout',
    emergencyContact: 'Akosua Boateng · 020 884 1900',
    emergencyName: 'Akosua Boateng',
    emergencyRelation: 'Spouse',
    emergencyPhone: '020 884 1900',
    consentSms: true,
    consentWhatsapp: true,
    consentCall: true,
    consentDate: '05 Jan 2021',
    optOuts: [],
    createdBy: 'Abena Osei',
    createdDate: '05 Jan 2021',
    lastUpdatedBy: 'Abena Osei',
    lastUpdatedDate: '04 Dec 2026',
    source: 'Existing member',
    attendanceRate: 88,
    last12Weeks: makeWeeks(['P', 'P', 'P', 'E', 'P', 'P', 'P', 'P', 'P', 'E', 'P', 'P']),
    baptised: true,
    baptismStatus: 'Baptised',
    baptismDate: '18 Apr 2021',
    baptismPlace: 'Ahodwo Sanctuary',
    skills: ['Protocol', 'Logistics', 'Counselling'],
    householdName: 'Boateng household',
    family: [
      { id: 'f3', name: 'Akosua Boateng', initials: 'AB', avatarTone: 'blue', relation: 'Spouse', status: 'Active', phone: '020 884 1900' },
    ],
    groups: [
      { name: 'Ushers & Protocol', type: 'Department', role: 'Deacon', joined: 'Feb 2021', attendanceRate: 90 },
      { name: 'Ahodwo Central 1', type: 'Homecell', role: 'Member', joined: 'Jan 2021', attendanceRate: 84 },
    ],
    attendanceHistory: [
      { date: '20 Dec 2026', service: 'Multiplied Grace', method: 'Usher desk', status: 'Present' },
      { date: '13 Dec 2026', service: 'Multiplied Grace', method: 'Usher desk', status: 'Present' },
      { date: '06 Dec 2026', service: 'Koinonia Service', method: 'Self check-in', status: 'Excused' },
    ],
    followUps: [],
    activityHistory: [
      { id: 'ah-4', date: '05 Jan 2021', from: 'Active', to: 'Active', reason: 'Member joined', actor: 'Abena Osei' },
    ],
    pathway: [
      { stage: 'Visitor', date: 'Sep 2020', done: true },
      { stage: 'New Members Class', date: 'Nov 2020', done: true },
      { stage: 'Encounter', date: 'Dec 2020', done: true },
      { stage: 'Passed out', date: 'Jan 2021', done: true },
      { stage: 'Department', date: 'Feb 2021', done: true },
      { stage: 'Threshingfield', date: 'May 2021', done: true },
    ],
    tithePaidThisPeriod: true,
    givingHistory: [
      { date: '20 Dec 2026', category: 'Tithes', method: 'POS', amountGhs: 950 },
      { date: '13 Dec 2026', category: 'Pledges', method: 'Cash', amountGhs: 300 },
    ],
    timeline: [
      { id: 't-40', date: '20 Dec 2026', type: 'Attendance', title: 'Multiplied Grace', detail: 'Served at usher desk', actor: 'Kofi Boateng' },
      { id: 't-41', date: '01 Mar 2023', type: 'Group', title: 'Appointed Head Deacon', detail: 'Protocol & Sanctuary team', actor: 'Rev. Kwabena Asante' },
    ],
    notes: [],
  },
  {
    id: 'p-3',
    membershipNo: 'GFC/BR1/2022/0076',
    title: 'Ms',
    firstName: 'Efua',
    lastName: 'Mensah',
    fullName: 'Efua Mensah',
    initials: 'EM',
    avatarTone: 'blue',
    gender: 'Female',
    dob: '10 Feb 1995',
    age: 31,
    ageBand: 'Young adult',
    ageGroup: 'Adult',
    roleTitle: 'Akwaaba Lead',
    category: 'Leader',
    categories: ['Adult', 'Member', 'Leader', 'Volunteer/Worker'],
    membershipStatus: 'Member',
    membershipDate: '10 Feb 2022',
    status: 'Active',
    phone: '054 321 7742',
    whatsapp: '054 321 7742',
    whatsappSameAsPhone: true,
    email: 'efua.mensah@gracefields.org',
    preferredContact: 'WhatsApp',
    branchId: 'branch-1',
    branchName: 'Branch 1',
    branchHistory: [{ branchName: 'Branch 1', from: 'Feb 2022', to: 'Present' }],
    department: 'Akwaaba',
    departments: ['Akwaaba', 'Outreach'],
    ministries: ['Assimilation'],
    homecell: 'Santasi Cell 2',
    leadershipPositions: [{ title: 'Akwaaba Lead', startDate: 'Mar 2022' }],
    joinedDate: '10 Feb 2022',
    joinedSort: 20220210,
    lastAttended: '20 Dec 2026',
    lastAttendedSort: 20261220,
    birthdayMonth: 'Feb',
    maritalStatus: 'Single',
    employmentStatus: 'Full-time',
    occupation: 'HR Coordinator',
    education: 'BSc Psychology',
    address: 'Santasi Roundabout, Block B, Kumasi',
    locality: 'Santasi',
    ghanaPostAddress: 'AK-112-4090',
    gpsPin: '6.6621, -1.6410',
    houseNumber: 'Blk B-12',
    landmark: 'Near Santasi Market',
    emergencyContact: 'Mary Mensah (Mother) · 024 771 0045',
    emergencyName: 'Mary Mensah',
    emergencyRelation: 'Parent',
    emergencyPhone: '024 771 0045',
    consentSms: true,
    consentWhatsapp: true,
    consentCall: true,
    consentDate: '10 Feb 2022',
    optOuts: [],
    createdBy: 'Abena Osei',
    createdDate: '10 Feb 2022',
    lastUpdatedBy: 'Rev. Samuel Ofori',
    lastUpdatedDate: '12 Dec 2026',
    source: 'Registration',
    attendanceRate: 91,
    last12Weeks: makeWeeks(['P', 'P', 'P', 'P', 'A', 'P', 'P', 'P', 'P', 'P', 'P', 'P']),
    baptised: true,
    baptismStatus: 'Baptised',
    baptismDate: '04 Sep 2022',
    baptismPlace: 'Branch 1',
    skills: ['Hospitality', 'Admin', 'Evangelism'],
    family: [
      { id: 'f4', name: 'Mary Mensah', initials: 'MM', avatarTone: 'tint', relation: 'Parent', status: 'Active', phone: '024 771 0045' },
    ],
    groups: [
      { name: 'Akwaaba Team', type: 'Department', role: 'Lead', joined: 'Mar 2022', attendanceRate: 95 },
      { name: 'Santasi Cell 2', type: 'Homecell', role: 'Member', joined: 'Feb 2022', attendanceRate: 86 },
    ],
    attendanceHistory: [
      { date: '20 Dec 2026', service: 'Multiplied Grace', method: 'Self check-in', status: 'Present' },
      { date: '13 Dec 2026', service: 'Multiplied Grace', method: 'Self check-in', status: 'Present' },
    ],
    followUps: [],
    activityHistory: [
      { id: 'ah-5', date: '10 Feb 2022', from: 'Active', to: 'Active', reason: 'Completed pathway', actor: 'Rev. Samuel Ofori' },
    ],
    pathway: [
      { stage: 'Visitor', date: 'Oct 2021', done: true },
      { stage: 'New Members Class', date: 'Dec 2021', done: true },
      { stage: 'Encounter', date: 'Jan 2022', done: true },
      { stage: 'Passed out', date: 'Feb 2022', done: true },
      { stage: 'Department', date: 'Mar 2022', done: true },
      { stage: 'Threshingfield', date: 'Jun 2022', done: true },
    ],
    tithePaidThisPeriod: true,
    givingHistory: [
      { date: '15 Dec 2026', category: 'Tithes', method: 'MoMo', amountGhs: 680 },
      { date: '01 Dec 2026', category: 'Missions and outreach', method: 'MoMo', amountGhs: 150 },
    ],
    timeline: [
      { id: 't-50', date: '20 Dec 2026', type: 'Attendance', title: 'Multiplied Grace', detail: 'Served at Akwaaba desk', actor: 'Efua Mensah' },
    ],
    notes: [],
  },
  {
    id: 'p-4',
    membershipNo: 'GFC/BR4/2023/0192',
    title: 'Ms',
    firstName: 'Akosua',
    lastName: 'Frimpong',
    fullName: 'Akosua Frimpong',
    initials: 'AF',
    avatarTone: 'tint',
    gender: 'Female',
    dob: '19 Mar 1994',
    age: 32,
    ageBand: 'Young adult',
    ageGroup: 'Adult',
    roleTitle: 'Member',
    category: 'Member',
    categories: ['Adult', 'Member'],
    membershipStatus: 'Member',
    membershipDate: '19 Mar 2023',
    status: 'At risk',
    phone: '054 671 2290',
    whatsapp: '054 671 2290',
    whatsappSameAsPhone: true,
    email: 'akosua.frimpong@mail.gh',
    preferredContact: 'Call',
    branchId: 'branch-4',
    branchName: 'Branch 4',
    branchHistory: [{ branchName: 'Branch 4', from: 'Mar 2023', to: 'Present' }],
    department: 'Ushers',
    departments: ['Ushers'],
    ministries: [],
    homecell: 'Daban West',
    leadershipPositions: [],
    joinedDate: '19 Mar 2023',
    joinedSort: 20230319,
    lastAttended: '06 Dec 2026',
    lastAttendedSort: 20261206,
    birthdayMonth: 'Mar',
    maritalStatus: 'Single',
    employmentStatus: 'Full-time',
    occupation: 'Account Clerk',
    address: 'Daban New Site, Kumasi',
    locality: 'Kwadaso',
    ghanaPostAddress: 'AK-198-2041',
    gpsPin: '6.6499, -1.6512',
    houseNumber: 'Plot 41',
    landmark: 'Opposite Daban Basic School',
    emergencyContact: 'Kwesi Frimpong · 024 660 1122',
    emergencyName: 'Kwesi Frimpong',
    emergencyRelation: 'Sibling',
    emergencyPhone: '024 660 1122',
    consentSms: true,
    consentWhatsapp: true,
    consentCall: true,
    consentDate: '19 Mar 2023',
    optOuts: [],
    createdBy: 'Branch Admin B4',
    createdDate: '19 Mar 2023',
    lastUpdatedBy: 'Rev. Joseph Appiah',
    lastUpdatedDate: '18 Dec 2026',
    source: 'Registration',
    attendanceRate: 42,
    last12Weeks: makeWeeks(['P', 'A', 'P', 'A', 'A', 'P', 'A', 'A', 'E', 'P', 'A', 'A']),
    baptised: true,
    baptismStatus: 'Baptised',
    baptismDate: '12 Nov 2023',
    baptismPlace: 'Branch 4',
    skills: ['Customer Care'],
    family: [],
    groups: [
      { name: 'Ushers', type: 'Department', role: 'Member', joined: 'May 2023', attendanceRate: 45 },
    ],
    attendanceHistory: [
      { date: '20 Dec 2026', service: 'Multiplied Grace', method: 'Roll call', status: 'Absent' },
      { date: '13 Dec 2026', service: 'Multiplied Grace', method: 'Roll call', status: 'Absent' },
      { date: '06 Dec 2026', service: 'Koinonia Service', method: 'Self check-in', status: 'Present' },
    ],
    followUps: [
      { id: 'fu-2', date: '18 Dec 2026', type: 'Absentee', channel: 'Call', owner: 'Rev. Joseph Appiah', outcome: 'No answer — retry queued', status: 'Overdue', attempt: '2 of 3', dueLabel: 'Overdue 1d' },
      { id: 'fu-3', date: '15 Dec 2026', type: 'Absentee', channel: 'WhatsApp', owner: 'Sis. Janet Asare', outcome: 'Checking in after missed Sundays', status: 'In progress', attempt: '1 of 3' },
    ],
    activityHistory: [
      { id: 'ah-6', date: '14 Dec 2026', from: 'Active', to: 'At risk', reason: 'Missed 2 consecutive Sundays', actor: 'Rules engine' },
      { id: 'ah-7', date: '19 Mar 2023', from: 'Active', to: 'Active', reason: 'Completed pathway', actor: 'Branch Admin' },
    ],
    pathway: [
      { stage: 'Visitor', date: 'Nov 2022', done: true },
      { stage: 'New Members Class', date: 'Jan 2023', done: true },
      { stage: 'Encounter', date: 'Feb 2023', done: true },
      { stage: 'Passed out', date: 'Mar 2023', done: true },
      { stage: 'Department', date: 'May 2023', done: true },
      { stage: 'Threshingfield', date: 'In progress', done: false, current: true },
    ],
    tithePaidThisPeriod: false,
    givingHistory: [
      { date: '06 Dec 2026', category: 'General offerings', method: 'Cash', amountGhs: 100 },
    ],
    timeline: [
      { id: 't-60', date: '18 Dec 2026', type: 'Follow up', title: 'Absentee call', detail: 'No answer — retry queued', actor: 'Rev. Joseph Appiah' },
      { id: 't-61', date: '14 Dec 2026', type: 'Status', title: 'Activity changed to At risk', detail: 'Triggered by 2 missed Sundays', actor: 'Rules engine' },
    ],
    notes: [
      { id: 'n-3', date: '15 Dec 2026', author: 'Sis. Janet Asare', text: 'Working alternating weekend shifts this month.' },
    ],
  },
  {
    id: 'p-5',
    membershipNo: 'GFC/BR2/2026/0418',
    title: 'Mr',
    firstName: 'Kofi',
    lastName: 'Agyemang',
    fullName: 'Kofi Agyemang',
    initials: 'KA',
    avatarTone: 'blue',
    gender: 'Male',
    dob: '02 Nov 2002',
    age: 24,
    ageBand: 'Youth',
    ageGroup: 'Youth',
    roleTitle: 'Youth Member',
    category: 'Youth',
    categories: ['Youth/Teen', 'Member'],
    membershipStatus: 'Member',
    membershipDate: '02 Nov 2026',
    status: 'Active',
    phone: '055 219 4012',
    whatsapp: '055 219 4012',
    whatsappSameAsPhone: true,
    email: 'kofi.agyemang@mail.gh',
    preferredContact: 'WhatsApp',
    branchId: 'ahodwo',
    branchName: 'Ahodwo (Main)',
    branchHistory: [{ branchName: 'Ahodwo (Main)', from: 'Nov 2026', to: 'Present' }],
    department: 'Unassigned',
    departments: [],
    ministries: ['Youth Ministry'],
    homecell: 'Ayeduase Campus',
    leadershipPositions: [],
    joinedDate: '02 Nov 2026',
    joinedSort: 20261102,
    lastAttended: '20 Dec 2026',
    lastAttendedSort: 20261220,
    birthdayMonth: 'Nov',
    maritalStatus: 'Single',
    employmentStatus: 'Student',
    occupation: 'KNUST Student',
    education: 'BSc Computer Science',
    address: 'Ayeduase Gate, KNUST Area, Kumasi',
    locality: 'Asokwa',
    ghanaPostAddress: 'AK-385-6601',
    gpsPin: '6.6712, -1.5681',
    houseNumber: 'Hostel 4, Rm 12',
    landmark: 'Near Ayeduase Gate',
    emergencyContact: 'Samuel Agyemang · 024 301 9981',
    emergencyName: 'Samuel Agyemang',
    emergencyRelation: 'Parent',
    emergencyPhone: '024 301 9981',
    consentSms: true,
    consentWhatsapp: true,
    consentCall: false,
    consentDate: '02 Nov 2026',
    optOuts: ['Voice calls'],
    createdBy: 'Efua Mensah',
    createdDate: '02 Sep 2026',
    lastUpdatedBy: 'Efua Mensah',
    lastUpdatedDate: '04 Nov 2026',
    source: 'QR',
    attendanceRate: 83,
    last12Weeks: makeWeeks(['P', 'P', 'A', 'P', 'P', 'P', 'E', 'P', 'P', 'P', 'P', 'P']),
    baptised: false,
    baptismStatus: 'Not baptised',
    skills: ['Video Editing', 'Photography'],
    family: [],
    groups: [
      { name: 'Ayeduase Campus', type: 'Homecell', role: 'Member', joined: 'Nov 2026', attendanceRate: 83 },
    ],
    attendanceHistory: [
      { date: '20 Dec 2026', service: 'Multiplied Grace', method: 'Self check-in', status: 'Present' },
      { date: '13 Dec 2026', service: 'Multiplied Grace', method: 'Self check-in', status: 'Present' },
    ],
    followUps: [
      { id: 'fu-4', date: '04 Nov 2026', type: 'New member', channel: 'Visit', owner: 'Outreach Team', outcome: 'Interested in joining Media dept', status: 'Open', dueLabel: 'Due in 2d' },
    ],
    activityHistory: [
      { id: 'ah-8', date: '02 Nov 2026', from: 'Active', to: 'Active', reason: 'Passed out to Member', actor: 'Rev. Isaac Boateng' },
    ],
    pathway: [
      { stage: 'Visitor', date: 'Sep 2026', done: true },
      { stage: 'New Members Class', date: 'Oct 2026', done: true },
      { stage: 'Encounter', date: 'Nov 2026', done: true },
      { stage: 'Passed out', date: 'Nov 2026', done: true },
      { stage: 'Department', date: 'Pending', done: false, current: true },
      { stage: 'Threshingfield', date: 'Upcoming', done: false },
    ],
    tithePaidThisPeriod: true,
    givingHistory: [
      { date: '20 Dec 2026', category: 'Tithes', method: 'MoMo', amountGhs: 220 },
    ],
    timeline: [
      { id: 't-70', date: '02 Nov 2026', type: 'Stage', title: 'Became a Member', detail: 'Issued GFC/BR2/2026/0418', actor: 'Rev. Isaac Boateng' },
      { id: 't-71', date: '02 Sep 2026', type: 'Registered', title: 'QR Self check-in', detail: 'Sunday morning service', actor: 'Akwaaba QR' },
    ],
    notes: [],
  },
  {
    id: 'p-6',
    membershipNo: 'GFC/AHD/2020/0167',
    title: 'Mr',
    firstName: 'Yaw',
    lastName: 'Darko',
    fullName: 'Yaw Darko',
    initials: 'YD',
    avatarTone: 'navy',
    gender: 'Male',
    dob: '17 Oct 1997',
    age: 29,
    ageBand: 'Youth',
    ageGroup: 'Youth',
    roleTitle: 'Media Engineer',
    category: 'Member',
    categories: ['Youth/Teen', 'Member', 'Volunteer/Worker'],
    membershipStatus: 'Member',
    membershipDate: '17 Oct 2020',
    status: 'Active',
    phone: '024 903 5518',
    whatsapp: '024 903 5518',
    whatsappSameAsPhone: true,
    email: 'yaw.darko@gracefields.org',
    preferredContact: 'WhatsApp',
    branchId: 'ahodwo',
    branchName: 'Ahodwo (Main)',
    branchHistory: [{ branchName: 'Ahodwo (Main)', from: 'Oct 2020', to: 'Present' }],
    department: 'Media',
    departments: ['Media'],
    ministries: ['Livestream Team'],
    homecell: 'Nhyiaeso Cell 3',
    leadershipPositions: [],
    joinedDate: '17 Oct 2020',
    joinedSort: 20201017,
    lastAttended: '20 Dec 2026',
    lastAttendedSort: 20261220,
    birthdayMonth: 'Oct',
    maritalStatus: 'Single',
    employmentStatus: 'Full-time',
    occupation: 'Sound Engineer',
    address: 'Ahodwo Estates, Kumasi',
    locality: 'Ahodwo',
    ghanaPostAddress: 'AK-041-9910',
    gpsPin: '6.6698, -1.6152',
    houseNumber: 'Estate C7',
    landmark: 'Near Ahodwo Melcom',
    emergencyContact: 'Comfort Darko · 024 903 5500',
    emergencyName: 'Comfort Darko',
    emergencyRelation: 'Parent',
    emergencyPhone: '024 903 5500',
    consentSms: true,
    consentWhatsapp: true,
    consentCall: true,
    consentDate: '17 Oct 2020',
    optOuts: [],
    createdBy: 'Abena Osei',
    createdDate: '17 Oct 2020',
    lastUpdatedBy: 'Abena Osei',
    lastUpdatedDate: '01 Dec 2026',
    source: 'Registration',
    attendanceRate: 89,
    last12Weeks: makeWeeks(['P', 'P', 'P', 'P', 'P', 'A', 'P', 'P', 'P', 'P', 'P', 'P']),
    baptised: true,
    baptismStatus: 'Baptised',
    baptismDate: '21 Feb 2021',
    baptismPlace: 'Ahodwo Sanctuary',
    skills: ['Sound', 'Livestream', 'Graphics'],
    family: [],
    groups: [
      { name: 'Media Team', type: 'Department', role: 'Engineer', joined: 'Nov 2020', attendanceRate: 92 },
    ],
    attendanceHistory: [
      { date: '20 Dec 2026', service: 'Multiplied Grace', method: 'Self check-in', status: 'Present' },
      { date: '13 Dec 2026', service: 'Multiplied Grace', method: 'Self check-in', status: 'Present' },
    ],
    followUps: [],
    activityHistory: [
      { id: 'ah-9', date: '17 Oct 2020', from: 'Active', to: 'Active', reason: 'Joined Ahodwo (Main)', actor: 'Abena Osei' },
    ],
    pathway: [
      { stage: 'Visitor', date: 'Jun 2020', done: true },
      { stage: 'New Members Class', date: 'Aug 2020', done: true },
      { stage: 'Encounter', date: 'Sep 2020', done: true },
      { stage: 'Passed out', date: 'Oct 2020', done: true },
      { stage: 'Department', date: 'Nov 2020', done: true },
      { stage: 'Threshingfield', date: 'Jan 2021', done: true },
    ],
    tithePaidThisPeriod: true,
    givingHistory: [
      { date: '20 Dec 2026', category: 'Tithes', method: 'MoMo', amountGhs: 540 },
    ],
    timeline: [
      { id: 't-80', date: '20 Dec 2026', type: 'Attendance', title: 'Multiplied Grace', detail: 'Audio desk operator', actor: 'Yaw Darko' },
    ],
    notes: [],
  },
  {
    id: 'p-7',
    membershipNo: 'GFC/BR3/2022/0301',
    title: 'Mrs',
    firstName: 'Abena',
    lastName: 'Serwaa',
    fullName: 'Abena Serwaa',
    initials: 'AS',
    avatarTone: 'accent',
    gender: 'Female',
    dob: '11 Aug 1986',
    age: 40,
    ageBand: 'Adult',
    ageGroup: 'Adult',
    roleTitle: 'Sherfields Host',
    category: 'Leader',
    categories: ['Adult', 'Member', 'Leader'],
    membershipStatus: 'Member',
    membershipDate: '11 Aug 2022',
    status: 'Active',
    phone: '024 558 1094',
    whatsapp: '024 558 1094',
    whatsappSameAsPhone: true,
    email: 'abena.serwaa@gracefields.org',
    preferredContact: 'Call',
    branchId: 'branch-3',
    branchName: 'Branch 3',
    branchHistory: [{ branchName: 'Branch 3', from: 'Aug 2022', to: 'Present' }],
    department: 'Sherfields',
    departments: ['Sherfields'],
    ministries: ['New Members'],
    homecell: 'Asokwa Cell 1',
    leadershipPositions: [{ title: 'Sherfields Facilitator', startDate: 'Sep 2022' }],
    joinedDate: '11 Aug 2022',
    joinedSort: 20220811,
    lastAttended: '20 Dec 2026',
    lastAttendedSort: 20261220,
    birthdayMonth: 'Aug',
    maritalStatus: 'Married',
    address: 'Asokwa Industrial Area, Kumasi',
    locality: 'Asokwa',
    ghanaPostAddress: 'AK-142-5519',
    gpsPin: '6.6812, -1.6012',
    houseNumber: 'Hse 14',
    landmark: 'Near Asokwa Interchange',
    emergencyContact: 'Osei Tutu · 024 558 1090',
    emergencyName: 'Osei Tutu',
    emergencyRelation: 'Spouse',
    emergencyPhone: '024 558 1090',
    consentSms: true,
    consentWhatsapp: true,
    consentCall: true,
    consentDate: '11 Aug 2022',
    optOuts: [],
    createdBy: 'Rev. Eunice Darko',
    createdDate: '11 Aug 2022',
    lastUpdatedBy: 'Rev. Eunice Darko',
    lastUpdatedDate: '09 Dec 2026',
    source: 'Registration',
    attendanceRate: 93,
    last12Weeks: makeWeeks(['P', 'P', 'P', 'P', 'P', 'P', 'P', 'P', 'A', 'P', 'P', 'P']),
    baptised: true,
    baptismStatus: 'Baptised',
    baptismDate: '06 Jan 2023',
    baptismPlace: 'Branch 3',
    skills: ['Teaching', 'Follow up', 'Hospitality'],
    householdName: 'Tutu household',
    family: [
      { id: 'f5', name: 'Osei Tutu', initials: 'OT', avatarTone: 'navy', relation: 'Spouse', status: 'Active', phone: '024 558 1090', isHead: true },
    ],
    groups: [
      { name: 'Sherfields', type: 'Department', role: 'Facilitator', joined: 'Sep 2022', attendanceRate: 96 },
    ],
    attendanceHistory: [
      { date: '20 Dec 2026', service: 'Multiplied Grace', method: 'Self check-in', status: 'Present' },
    ],
    followUps: [],
    activityHistory: [
      { id: 'ah-10', date: '11 Aug 2022', from: 'Active', to: 'Active', reason: 'Member enrolled', actor: 'Rev. Eunice Darko' },
    ],
    pathway: [
      { stage: 'Visitor', date: 'Apr 2022', done: true },
      { stage: 'New Members Class', date: 'Jun 2022', done: true },
      { stage: 'Encounter', date: 'Jul 2022', done: true },
      { stage: 'Passed out', date: 'Aug 2022', done: true },
      { stage: 'Department', date: 'Sep 2022', done: true },
      { stage: 'Threshingfield', date: 'Dec 2022', done: true },
    ],
    tithePaidThisPeriod: true,
    givingHistory: [
      { date: '20 Dec 2026', category: 'Tithes', method: 'Bank', amountGhs: 800 },
    ],
    timeline: [
      { id: 't-90', date: '20 Dec 2026', type: 'Attendance', title: 'Multiplied Grace', detail: 'Branch 3', actor: 'Abena Serwaa' },
    ],
    notes: [],
  },
  {
    id: 'p-8',
    membershipNo: 'GFC/BR6/2021/0119',
    title: 'Mr',
    firstName: 'Prince',
    lastName: 'Kusi',
    fullName: 'Prince Kusi',
    initials: 'PK',
    avatarTone: 'tint',
    gender: 'Male',
    dob: '04 May 1999',
    age: 27,
    ageBand: 'Youth',
    ageGroup: 'Youth',
    roleTitle: 'Member',
    category: 'Youth',
    categories: ['Youth/Teen', 'Member'],
    membershipStatus: 'Member',
    membershipDate: '04 May 2021',
    status: 'Inactive',
    phone: '050 441 7821',
    whatsapp: '050 441 7821',
    whatsappSameAsPhone: true,
    email: 'prince.kusi@mail.gh',
    preferredContact: 'SMS',
    branchId: 'branch-6',
    branchName: 'Branch 6',
    branchHistory: [{ branchName: 'Branch 6', from: 'May 2021', to: 'Present' }],
    department: 'Unassigned',
    departments: [],
    ministries: [],
    homecell: 'Tafo East',
    leadershipPositions: [],
    joinedDate: '04 May 2021',
    joinedSort: 20210504,
    lastAttended: '01 Nov 2026',
    lastAttendedSort: 20261101,
    birthdayMonth: 'May',
    maritalStatus: 'Single',
    employmentStatus: 'Full-time',
    occupation: 'Technician',
    address: 'Old Tafo, Kumasi',
    locality: 'Bantama',
    ghanaPostAddress: 'AK-210-3390',
    gpsPin: '6.7212, -1.6104',
    houseNumber: 'Plot 8',
    landmark: 'Near Tafo Market',
    emergencyContact: 'Ernest Kusi · 050 441 7800',
    emergencyName: 'Ernest Kusi',
    emergencyRelation: 'Parent',
    emergencyPhone: '050 441 7800',
    consentSms: true,
    consentWhatsapp: false,
    consentCall: true,
    consentDate: '04 May 2021',
    optOuts: ['WhatsApp'],
    createdBy: 'Branch Admin B6',
    createdDate: '04 May 2021',
    lastUpdatedBy: 'Rev. Ebenezer Frimpong',
    lastUpdatedDate: '09 Dec 2026',
    source: 'Existing member',
    attendanceRate: 21,
    last12Weeks: makeWeeks(['P', 'A', 'A', 'A', 'P', 'A', 'A', 'A', 'A', 'A', 'A', 'A']),
    baptised: false,
    baptismStatus: 'Not baptised',
    skills: ['Drums'],
    family: [],
    groups: [
      { name: 'Tafo East', type: 'Homecell', role: 'Member', joined: 'May 2021', attendanceRate: 20 },
    ],
    attendanceHistory: [
      { date: '20 Dec 2026', service: 'Multiplied Grace', method: 'Roll call', status: 'Absent' },
      { date: '13 Dec 2026', service: 'Multiplied Grace', method: 'Roll call', status: 'Absent' },
      { date: '06 Dec 2026', service: 'Koinonia Service', method: 'Roll call', status: 'Absent' },
    ],
    followUps: [
      { id: 'fu-5', date: '09 Dec 2026', type: 'Absentee', channel: 'WhatsApp', owner: 'Rev. Ebenezer Frimpong', outcome: 'Working in Takoradi temporarily', status: 'Open', attempt: '1 of 3', dueLabel: 'Due in 5h' },
    ],
    activityHistory: [
      { id: 'ah-11', date: '01 Dec 2026', from: 'At risk', to: 'Inactive', reason: '4+ missed Sundays (membership kept)', actor: 'Rules engine' },
      { id: 'ah-12', date: '16 Nov 2026', from: 'Active', to: 'At risk', reason: 'Missed 2 consecutive Sundays', actor: 'Rules engine' },
    ],
    pathway: [
      { stage: 'Visitor', date: 'Jan 2021', done: true },
      { stage: 'New Members Class', date: 'Mar 2021', done: true },
      { stage: 'Encounter', date: 'Apr 2021', done: true },
      { stage: 'Passed out', date: 'May 2021', done: true },
      { stage: 'Department', date: 'Not joined', done: false, current: true },
      { stage: 'Threshingfield', date: 'Upcoming', done: false },
    ],
    tithePaidThisPeriod: false,
    givingHistory: [],
    timeline: [
      { id: 't-100', date: '01 Dec 2026', type: 'Status', title: 'Changed to Inactive', detail: 'Nightly rule · Membership retained', actor: 'Rules engine' },
    ],
    notes: [
      { id: 'n-4', date: '09 Dec 2026', author: 'Rev. Ebenezer Frimpong', text: 'Consider exemption or Takoradi transfer check.' },
    ],
  },
  {
    id: 'PER-1009',
    membershipNo: '',
    title: 'Ms',
    firstName: 'Akua',
    lastName: 'Osei',
    fullName: 'Akua Osei',
    initials: 'AO',
    avatarTone: 'accent',
    gender: 'Female',
    dob: '28 Jul 1998',
    age: 28,
    ageBand: 'Young adult',
    ageGroup: 'Adult',
    roleTitle: 'First time visitor',
    category: 'Visitor',
    categories: ['Adult', 'First time visitor'],
    membershipStatus: 'First time visitor',
    status: 'Active',
    phone: '024 812 4409',
    whatsapp: '024 812 4409',
    whatsappSameAsPhone: true,
    email: 'akua.osei@mail.gh',
    preferredContact: 'WhatsApp',
    branchId: 'ahodwo',
    branchName: 'Ahodwo (Main)',
    branchHistory: [{ branchName: 'Ahodwo (Main)', from: 'Dec 2026', to: 'Present' }],
    department: 'Unassigned',
    departments: [],
    ministries: [],
    homecell: 'Pending placement',
    leadershipPositions: [],
    joinedDate: '20 Dec 2026',
    joinedSort: 20261220,
    lastAttended: '20 Dec 2026',
    lastAttendedSort: 20261220,
    birthdayMonth: 'Jul',
    maritalStatus: 'Single',
    employmentStatus: 'Full-time',
    occupation: 'Nurse',
    address: 'Block D, Atonsu Unity Oil Road, Kumasi',
    locality: 'Atonsu',
    ghanaPostAddress: 'AK-155-7721',
    gpsPin: '6.6540, -1.5920',
    houseNumber: 'Blk D-3',
    landmark: 'Near Unity Oil Station',
    emergencyContact: 'Grace Osei · 024 812 4400',
    emergencyName: 'Grace Osei',
    emergencyRelation: 'Parent',
    emergencyPhone: '024 812 4400',
    consentSms: true,
    consentWhatsapp: true,
    consentCall: true,
    consentDate: '20 Dec 2026',
    optOuts: [],
    createdBy: 'Efua Mensah',
    createdDate: '20 Dec 2026',
    lastUpdatedBy: 'Efua Mensah',
    lastUpdatedDate: '20 Dec 2026',
    source: 'Registration',
    visitCount: 1,
    firstVisitDate: '20 Dec 2026',
    lastVisitDate: '20 Dec 2026',
    howHeard: 'Friend or family',
    invitedBy: 'Ama Owusu',
    assignedOutreach: 'Efua Mensah',
    attendanceRate: 100,
    last12Weeks: makeWeeks(['A', 'A', 'A', 'A', 'A', 'A', 'A', 'A', 'A', 'A', 'A', 'P']),
    baptised: false,
    baptismStatus: 'Unknown',
    skills: [],
    family: [],
    groups: [],
    attendanceHistory: [
      { date: '20 Dec 2026', service: 'Multiplied Grace', method: 'Usher desk', status: 'Present' },
    ],
    followUps: [
      { id: 'fu-6', date: '20 Dec 2026', type: 'Visitor', channel: 'Call', owner: 'Efua Mensah', outcome: 'Welcome SMS sent · first call pending', status: 'Open', attempt: '0 of 3', dueLabel: 'Due in 48h' },
    ],
    activityHistory: [
      { id: 'ah-13', date: '20 Dec 2026', from: 'Active', to: 'Active', reason: 'First time visitor captured', actor: 'Efua Mensah' },
    ],
    pathway: [
      { stage: 'Visitor', date: '20 Dec 2026', done: true, current: true },
      { stage: 'New Members Class', date: 'Upcoming', done: false },
      { stage: 'Encounter', date: 'Upcoming', done: false },
      { stage: 'Passed out', date: 'Upcoming', done: false },
      { stage: 'Department', date: 'Upcoming', done: false },
      { stage: 'Threshingfield', date: 'Upcoming', done: false },
    ],
    tithePaidThisPeriod: false,
    givingHistory: [],
    timeline: [
      { id: 't-110', date: '20 Dec 2026', type: 'Visit', title: 'Visit 1 · Multiplied Grace', detail: 'Invited by Ama Owusu', actor: 'Efua Mensah' },
      { id: 't-111', date: '20 Dec 2026', type: 'Registered', title: 'Akwaaba capture', detail: 'Welcome SMS sent automatically', actor: 'Efua Mensah' },
    ],
    notes: [],
  },
  {
    id: 'PER-1010',
    membershipNo: '',
    title: 'Mr',
    firstName: 'Kojo',
    lastName: 'Antwi',
    fullName: 'Kojo Antwi',
    initials: 'KA',
    avatarTone: 'blue',
    gender: 'Male',
    dob: '12 Jan 1991',
    age: 35,
    ageBand: 'Adult',
    ageGroup: 'Adult',
    roleTitle: 'Regular visitor',
    category: 'Visitor',
    categories: ['Adult', 'Regular visitor'],
    membershipStatus: 'Regular visitor',
    status: 'Active',
    phone: '054 202 8891',
    whatsapp: '054 202 8891',
    whatsappSameAsPhone: true,
    email: 'kojo.antwi@mail.gh',
    preferredContact: 'Call',
    branchId: 'ahodwo',
    branchName: 'Ahodwo (Main)',
    branchHistory: [{ branchName: 'Ahodwo (Main)', from: 'Nov 2026', to: 'Present' }],
    department: 'Unassigned',
    departments: [],
    ministries: [],
    homecell: 'Adum Central',
    leadershipPositions: [],
    joinedDate: '15 Nov 2026',
    joinedSort: 20261115,
    lastAttended: '20 Dec 2026',
    lastAttendedSort: 20261220,
    birthdayMonth: 'Jan',
    maritalStatus: 'Single',
    employmentStatus: 'Self-employed',
    occupation: 'Architect',
    address: 'Adum Commercial Ave, Kumasi',
    locality: 'Adum',
    ghanaPostAddress: 'AK-004-9102',
    gpsPin: '6.6924, -1.6219',
    houseNumber: 'Suite 4',
    landmark: 'Near Prempeh Assembly Hall',
    emergencyContact: 'Yaa Antwi · 024 310 2201',
    emergencyName: 'Yaa Antwi',
    emergencyRelation: 'Sibling',
    emergencyPhone: '024 310 2201',
    consentSms: true,
    consentWhatsapp: true,
    consentCall: true,
    consentDate: '15 Nov 2026',
    optOuts: [],
    createdBy: 'Akwaaba Desk',
    createdDate: '15 Nov 2026',
    lastUpdatedBy: 'Efua Mensah',
    lastUpdatedDate: '20 Dec 2026',
    source: 'Paper entry',
    visitCount: 3,
    firstVisitDate: '15 Nov 2026',
    lastVisitDate: '20 Dec 2026',
    howHeard: 'Social media',
    assignedOutreach: 'Yaw Darko',
    attendanceRate: 75,
    last12Weeks: makeWeeks(['A', 'A', 'A', 'A', 'A', 'A', 'P', 'A', 'P', 'A', 'A', 'P']),
    baptised: false,
    baptismStatus: 'Unknown',
    skills: ['Design'],
    family: [],
    groups: [],
    attendanceHistory: [
      { date: '20 Dec 2026', service: 'Multiplied Grace', method: 'Usher desk', status: 'Present' },
      { date: '29 Nov 2026', service: 'Multiplied Grace', method: 'Usher desk', status: 'Present' },
      { date: '15 Nov 2026', service: 'Multiplied Grace', method: 'Usher desk', status: 'Present' },
    ],
    followUps: [
      { id: 'fu-7', date: '17 Dec 2026', type: 'Visitor', channel: 'WhatsApp', owner: 'Yaw Darko', outcome: 'Interested in New Members Class', status: 'In progress', attempt: '2 of 3', dueLabel: 'Due tomorrow' },
    ],
    activityHistory: [
      { id: 'ah-14', date: '20 Dec 2026', from: 'Active', to: 'Active', reason: 'Upgraded to Regular visitor (3 visits)', actor: 'Rules engine' },
    ],
    pathway: [
      { stage: 'Visitor', date: '15 Nov 2026', done: true },
      { stage: 'New Members Class', date: 'Next cohort', done: false, current: true },
      { stage: 'Encounter', date: 'Upcoming', done: false },
      { stage: 'Passed out', date: 'Upcoming', done: false },
      { stage: 'Department', date: 'Upcoming', done: false },
      { stage: 'Threshingfield', date: 'Upcoming', done: false },
    ],
    tithePaidThisPeriod: false,
    givingHistory: [],
    timeline: [
      { id: 't-120', date: '20 Dec 2026', type: 'Stage', title: 'Regular visitor reached', detail: '3 visits within 8 weeks', actor: 'Rules engine' },
      { id: 't-121', date: '15 Nov 2026', type: 'Visit', title: 'Visit 1 · Multiplied Grace', detail: 'Heard via social media', actor: 'Akwaaba Desk' },
    ],
    notes: [],
  },
  {
    id: 'PER-1011',
    membershipNo: '',
    title: 'Ms',
    firstName: 'Esi',
    lastName: 'Badu',
    fullName: 'Esi Badu',
    initials: 'EB',
    avatarTone: 'navy',
    gender: 'Female',
    dob: '03 Apr 1996',
    age: 30,
    ageBand: 'Young adult',
    ageGroup: 'Adult',
    roleTitle: 'New Members Class',
    category: 'Visitor',
    categories: ['Adult', 'Regular visitor'],
    membershipStatus: 'New Members Class',
    status: 'Exempt',
    phone: '026 704 1189',
    whatsapp: '026 704 1189',
    whatsappSameAsPhone: true,
    email: 'esi.badu@mail.gh',
    preferredContact: 'WhatsApp',
    branchId: 'ahodwo',
    branchName: 'Ahodwo (Main)',
    branchHistory: [{ branchName: 'Ahodwo (Main)', from: 'Sep 2026', to: 'Present' }],
    department: 'Unassigned',
    departments: [],
    ministries: [],
    homecell: 'Nhyiaeso Cell 3',
    leadershipPositions: [],
    joinedDate: '21 Sep 2026',
    joinedSort: 20260921,
    lastAttended: '06 Dec 2026',
    lastAttendedSort: 20261206,
    birthdayMonth: 'Apr',
    maritalStatus: 'Single',
    employmentStatus: 'Full-time',
    occupation: 'Pharmacist',
    address: 'Kwadaso Estate, Kumasi',
    locality: 'Kwadaso',
    ghanaPostAddress: 'AK-171-2240',
    gpsPin: '6.6881, -1.6620',
    houseNumber: 'Hse 21',
    landmark: 'Near Kwadaso Market',
    emergencyContact: 'Ama Badu · 026 704 1100',
    emergencyName: 'Ama Badu',
    emergencyRelation: 'Parent',
    emergencyPhone: '026 704 1100',
    consentSms: true,
    consentWhatsapp: true,
    consentCall: true,
    consentDate: '21 Sep 2026',
    optOuts: [],
    createdBy: 'Abena Osei',
    createdDate: '21 Sep 2026',
    lastUpdatedBy: 'Rev. Daniel Mensah',
    lastUpdatedDate: '08 Dec 2026',
    source: 'Registration',
    visitCount: 4,
    firstVisitDate: '21 Sep 2026',
    lastVisitDate: '06 Dec 2026',
    howHeard: 'Event',
    assignedOutreach: 'Efua Mensah',
    attendanceRate: 78,
    last12Weeks: makeWeeks(['P', 'P', 'P', 'P', 'P', 'P', 'P', 'P', 'P', 'P', 'E', 'E']),
    baptised: false,
    baptismStatus: 'Not baptised',
    skills: ['First Aid'],
    family: [],
    groups: [
      { name: 'New Members Class Q4', type: 'Class', role: 'Student', joined: 'Oct 2026', attendanceRate: 83 },
    ],
    attendanceHistory: [
      { date: '20 Dec 2026', service: 'Multiplied Grace', method: 'Roll call', status: 'Excused' },
      { date: '06 Dec 2026', service: 'Multiplied Grace', method: 'Self check-in', status: 'Present' },
    ],
    followUps: [],
    activityHistory: [
      { id: 'ah-15', date: '08 Dec 2026', from: 'Active', to: 'Exempt', reason: 'Travelling for work', note: 'Returns 10 Jan 2027', endDate: '10 Jan 2027', actor: 'Rev. Daniel Mensah' },
    ],
    pathway: [
      { stage: 'Visitor', date: 'Sep 2026', done: true },
      { stage: 'New Members Class', date: 'Wk 5 of 6', done: false, current: true },
      { stage: 'Encounter', date: 'Jan 2027', done: false },
      { stage: 'Passed out', date: 'Upcoming', done: false },
      { stage: 'Department', date: 'Upcoming', done: false },
      { stage: 'Threshingfield', date: 'Upcoming', done: false },
    ],
    tithePaidThisPeriod: false,
    givingHistory: [],
    timeline: [
      { id: 't-130', date: '08 Dec 2026', type: 'Status', title: 'Exemption recorded', detail: 'Travelling until 10 Jan 2027', actor: 'Rev. Daniel Mensah' },
    ],
    notes: [],
  },
  {
    id: 'PER-1012',
    membershipNo: '',
    firstName: 'Kofi',
    lastName: 'Asante Jnr',
    fullName: 'Kofi Asante Jnr',
    initials: 'KA',
    avatarTone: 'tint',
    gender: 'Male',
    dob: '12 Feb 2017',
    age: 9,
    ageBand: 'Child',
    ageGroup: 'Teen',
    roleTitle: 'Children Ministry',
    category: 'Child',
    categories: ['Child'],
    membershipStatus: 'Contact',
    status: 'Active',
    phone: '024 100 0012',
    whatsapp: '024 100 0012',
    whatsappSameAsPhone: true,
    email: '',
    preferredContact: 'Call',
    branchId: 'ahodwo',
    branchName: 'Ahodwo (Main)',
    branchHistory: [{ branchName: 'Ahodwo (Main)', from: 'Jan 2018', to: 'Present' }],
    department: 'Children Ministry',
    departments: ['Children Ministry'],
    ministries: [],
    homecell: 'Nhyiaeso Cell 3',
    leadershipPositions: [],
    joinedDate: '01 Jan 2018',
    joinedSort: 20180101,
    lastAttended: '20 Dec 2026',
    lastAttendedSort: 20261220,
    birthdayMonth: 'Feb',
    maritalStatus: 'Single',
    address: 'Plot 2, Ridge Crescent, Nhyiaeso, Kumasi',
    locality: 'Nhyiaeso',
    ghanaPostAddress: 'AK-048-1120',
    gpsPin: '6.6782, -1.6224',
    houseNumber: 'Hse 2B',
    landmark: 'Near Chariset Hotel',
    emergencyContact: 'Abena Nyarko (Mother) · 024 100 0012',
    emergencyName: 'Abena Nyarko',
    emergencyRelation: 'Parent',
    emergencyPhone: '024 100 0012',
    consentSms: false,
    consentWhatsapp: false,
    consentCall: true,
    consentDate: '01 Jan 2018',
    optOuts: ['No login · Child account'],
    createdBy: 'Abena Osei',
    createdDate: '01 Jan 2018',
    lastUpdatedBy: 'Abena Osei',
    lastUpdatedDate: '05 Dec 2026',
    source: 'Existing member',
    childClass: 'Junior Explorers (8–10)',
    pickupAuthorised: ['Rev. Kwabena Asante', 'Mrs Abena Nyarko'],
    medicalFlag: 'Peanut allergy (carry inhaler)',
    attendanceRate: 96,
    last12Weeks: makeWeeks(['P', 'P', 'P', 'P', 'P', 'P', 'P', 'P', 'P', 'P', 'E', 'P']),
    baptised: false,
    baptismStatus: 'Unknown',
    skills: [],
    householdName: 'Asante household',
    family: [
      { id: 'fam-10', personId: 'PER-1001', name: 'Kwabena Asante', initials: 'KA', avatarTone: 'navy', relation: 'Parent', status: 'Active', phone: '024 100 0011', isHead: true },
      { id: 'fam-11', personId: 'PER-1002', name: 'Abena Nyarko', initials: 'AN', avatarTone: 'accent', relation: 'Parent', status: 'Active', phone: '024 100 0012' },
    ],
    groups: [
      { name: 'Junior Explorers', type: 'Class', role: 'Child', joined: 'Jan 2024', attendanceRate: 96 },
    ],
    attendanceHistory: [
      { date: '20 Dec 2026', service: 'Children Church', method: 'Roll call', status: 'Present' },
    ],
    followUps: [],
    activityHistory: [
      { id: 'ah-16', date: '01 Jan 2018', from: 'Active', to: 'Active', reason: 'Child linked to household', actor: 'Abena Osei' },
    ],
    pathway: [],
    tithePaidThisPeriod: false,
    givingHistory: [],
    timeline: [
      { id: 't-140', date: '20 Dec 2026', type: 'Attendance', title: 'Junior Explorers', detail: 'Signed in & picked up by parent', actor: 'Children Desk' },
    ],
    notes: [],
  },
  {
    id: 'PER-1013',
    membershipNo: '',
    firstName: 'Nana Yaa',
    lastName: 'Owusu',
    fullName: 'Nana Yaa Owusu',
    initials: 'NY',
    avatarTone: 'tint',
    gender: 'Female',
    dob: '19 Jun 2020',
    age: 6,
    ageBand: 'Child',
    ageGroup: 'Teen',
    roleTitle: 'Children Ministry',
    category: 'Child',
    categories: ['Child'],
    membershipStatus: 'Contact',
    status: 'Active',
    phone: '024 412 8830',
    whatsapp: '024 412 8830',
    whatsappSameAsPhone: true,
    email: '',
    preferredContact: 'Call',
    branchId: 'ahodwo',
    branchName: 'Ahodwo (Main)',
    branchHistory: [{ branchName: 'Ahodwo (Main)', from: 'Jun 2020', to: 'Present' }],
    department: 'Children Ministry',
    departments: ['Children Ministry'],
    ministries: [],
    homecell: 'Nhyiaeso Cell 3',
    leadershipPositions: [],
    joinedDate: '19 Jun 2020',
    joinedSort: 20200619,
    lastAttended: '20 Dec 2026',
    lastAttendedSort: 20261220,
    birthdayMonth: 'Jun',
    maritalStatus: 'Single',
    address: 'Plot 18, Ridge Avenue, Nhyiaeso, Kumasi',
    locality: 'Nhyiaeso',
    ghanaPostAddress: 'AK-051-3342',
    gpsPin: '6.6801, -1.6211',
    houseNumber: 'Plot 18',
    landmark: 'Opposite Ridge Pharmacy',
    emergencyContact: 'Ama Owusu (Mother) · 024 412 8830',
    emergencyName: 'Ama Owusu',
    emergencyRelation: 'Parent',
    emergencyPhone: '024 412 8830',
    consentSms: false,
    consentWhatsapp: false,
    consentCall: true,
    consentDate: '19 Jun 2020',
    optOuts: ['No login · Child account'],
    createdBy: 'Abena Osei',
    createdDate: '19 Jun 2020',
    lastUpdatedBy: 'Abena Osei',
    lastUpdatedDate: '01 Dec 2026',
    source: 'Registration',
    childClass: 'Little Lambs (5–7)',
    pickupAuthorised: ['Ama Owusu', 'Kwame Owusu'],
    attendanceRate: 92,
    last12Weeks: makeWeeks(['P', 'P', 'P', 'P', 'P', 'P', 'P', 'E', 'P', 'P', 'P', 'P']),
    baptised: false,
    baptismStatus: 'Unknown',
    skills: [],
    householdName: 'Owusu household',
    family: [
      { id: 'fam-12', personId: 'p-1', name: 'Ama Owusu', initials: 'AO', avatarTone: 'navy', relation: 'Parent', status: 'Active', phone: '024 412 8830' },
    ],
    groups: [
      { name: 'Little Lambs', type: 'Class', role: 'Child', joined: 'Sep 2025', attendanceRate: 92 },
    ],
    attendanceHistory: [
      { date: '20 Dec 2026', service: 'Children Church', method: 'Roll call', status: 'Present' },
    ],
    followUps: [],
    activityHistory: [],
    pathway: [],
    tithePaidThisPeriod: false,
    givingHistory: [],
    timeline: [],
    notes: [],
  },
  {
    id: 'PER-1014',
    membershipNo: 'GFC/BR5/2020/0044',
    title: 'Elder',
    firstName: 'Emmanuel',
    lastName: 'Bonsu',
    fullName: 'Emmanuel Bonsu',
    initials: 'EB',
    avatarTone: 'navy',
    gender: 'Male',
    dob: '08 Jan 1948',
    age: 78,
    ageBand: 'Senior',
    ageGroup: 'Adult',
    roleTitle: 'Elder Emeritus',
    category: 'Leader',
    categories: ['Adult', 'Member', 'Leader'],
    membershipStatus: 'Deceased',
    membershipDate: '12 Jan 2020',
    memorialDate: '14 Oct 2026',
    status: 'Inactive',
    phone: '024 600 9982',
    whatsapp: '024 600 9982',
    whatsappSameAsPhone: true,
    email: '',
    preferredContact: 'Call',
    branchId: 'branch-5',
    branchName: 'Branch 5',
    branchHistory: [{ branchName: 'Branch 5', from: 'Jan 2020', to: 'Oct 2026' }],
    department: 'Pastoral',
    departments: ['Pastoral'],
    ministries: [],
    homecell: 'Suame Central',
    leadershipPositions: [{ title: 'Church Elder', startDate: 'Jan 2020' }],
    joinedDate: '12 Jan 2020',
    joinedSort: 20200112,
    lastAttended: '04 Oct 2026',
    lastAttendedSort: 20261004,
    birthdayMonth: 'Jan',
    maritalStatus: 'Widowed',
    address: 'Suame Magazine Road, Kumasi',
    locality: 'Bantama',
    ghanaPostAddress: 'AK-221-8890',
    gpsPin: '6.7110, -1.6290',
    houseNumber: 'Hse 7',
    landmark: 'Near Suame Roundabout',
    emergencyContact: 'Samuel Bonsu (Son) · 024 600 9910',
    emergencyName: 'Samuel Bonsu',
    emergencyRelation: 'Child',
    emergencyPhone: '024 600 9910',
    consentSms: false,
    consentWhatsapp: false,
    consentCall: false,
    consentDate: '12 Jan 2020',
    optOuts: ['All messages stopped (Deceased)'],
    createdBy: 'Abena Osei',
    createdDate: '12 Jan 2020',
    lastUpdatedBy: 'Rev. Grace Twumasi',
    lastUpdatedDate: '15 Oct 2026',
    source: 'Existing member',
    attendanceRate: 0,
    last12Weeks: makeWeeks(['P', 'E', 'A', 'A', 'A', 'A', 'A', 'A', 'A', 'A', 'A', 'A']),
    baptised: true,
    baptismStatus: 'Baptised',
    baptismDate: '10 May 1982',
    baptismPlace: 'Kumasi',
    skills: ['Prayer', 'Mentoring'],
    family: [],
    groups: [],
    attendanceHistory: [],
    followUps: [],
    activityHistory: [
      { id: 'ah-17', date: '15 Oct 2026', from: 'Active', to: 'Inactive', reason: 'Deceased · messages stopped', actor: 'Rev. Grace Twumasi' },
    ],
    pathway: [],
    tithePaidThisPeriod: false,
    givingHistory: [],
    timeline: [
      { id: 't-150', date: '15 Oct 2026', type: 'Status', title: 'Marked Deceased', detail: 'Record preserved · all messages disabled', actor: 'Rev. Grace Twumasi' },
    ],
    notes: [
      { id: 'n-5', date: '15 Oct 2026', author: 'Rev. Grace Twumasi', text: 'Memorial service held 24 Oct 2026 at Branch 5.' },
    ],
  },
  {
    id: 'PER-1015',
    membershipNo: 'GFC/BR7/2024/0091',
    title: 'Mrs',
    firstName: 'Gifty',
    lastName: 'Osei',
    fullName: 'Gifty Osei',
    initials: 'GO',
    avatarTone: 'blue',
    gender: 'Female',
    dob: '29 Nov 1989',
    age: 37,
    ageBand: 'Adult',
    ageGroup: 'Adult',
    roleTitle: 'Member',
    category: 'Member',
    categories: ['Adult', 'Member'],
    membershipStatus: 'Relocated',
    membershipDate: '18 Feb 2024',
    status: 'Inactive',
    phone: '055 811 2345',
    whatsapp: '055 811 2345',
    whatsappSameAsPhone: true,
    email: 'gifty.osei@mail.gh',
    preferredContact: 'SMS',
    branchId: 'branch-7',
    branchName: 'Branch 7',
    branchHistory: [{ branchName: 'Branch 7', from: 'Feb 2024', to: 'Nov 2026', reason: 'Relocated to Accra' }],
    department: 'Unassigned',
    departments: [],
    ministries: [],
    homecell: 'Ejisu Main',
    leadershipPositions: [],
    joinedDate: '18 Feb 2024',
    joinedSort: 20240218,
    lastAttended: '08 Nov 2026',
    lastAttendedSort: 20261108,
    birthdayMonth: 'Nov',
    maritalStatus: 'Married',
    address: 'Ejisu Zongo Road, Ashanti',
    locality: 'Asokwa',
    ghanaPostAddress: 'AE-014-3320',
    gpsPin: '6.7124, -1.4660',
    houseNumber: 'Plot 29',
    landmark: 'Near Ejisu Junction',
    emergencyContact: 'Frank Osei · 055 811 2300',
    emergencyName: 'Frank Osei',
    emergencyRelation: 'Spouse',
    emergencyPhone: '055 811 2300',
    consentSms: true,
    consentWhatsapp: false,
    consentCall: false,
    consentDate: '18 Feb 2024',
    optOuts: ['WhatsApp'],
    createdBy: 'Rev. Emmanuel Sarpong',
    createdDate: '18 Feb 2024',
    lastUpdatedBy: 'Rev. Emmanuel Sarpong',
    lastUpdatedDate: '10 Nov 2026',
    source: 'Registration',
    attendanceRate: 30,
    last12Weeks: makeWeeks(['P', 'P', 'A', 'P', 'A', 'P', 'A', 'A', 'A', 'A', 'A', 'A']),
    baptised: true,
    baptismStatus: 'Baptised',
    baptismDate: '28 Apr 2024',
    baptismPlace: 'Branch 7',
    skills: ['Accounting'],
    family: [],
    groups: [],
    attendanceHistory: [],
    followUps: [],
    activityHistory: [
      { id: 'ah-18', date: '10 Nov 2026', from: 'Active', to: 'Inactive', reason: 'Relocated to Accra', actor: 'Rev. Emmanuel Sarpong' },
    ],
    pathway: [],
    tithePaidThisPeriod: false,
    givingHistory: [],
    timeline: [
      { id: 't-160', date: '10 Nov 2026', type: 'Status', title: 'Marked Relocated', detail: 'Moved to Accra for work', actor: 'Rev. Emmanuel Sarpong' },
    ],
    notes: [],
  },
  {
    id: 'PER-1016',
    membershipNo: 'GFC/BR8/2025/0033',
    title: 'Mr',
    firstName: 'Isaac',
    lastName: 'Kwarteng',
    fullName: 'Isaac Kwarteng',
    initials: 'IK',
    avatarTone: 'accent',
    gender: 'Male',
    dob: '14 Dec 1992',
    age: 34,
    ageBand: 'Adult',
    ageGroup: 'Adult',
    roleTitle: 'Volunteer & Deacon',
    category: 'Deacon',
    categories: ['Adult', 'Member', 'Deacon', 'Volunteer/Worker'],
    membershipStatus: 'Member',
    membershipDate: '06 Jul 2025',
    status: 'Active',
    phone: '024 770 1120',
    whatsapp: '024 770 1120',
    whatsappSameAsPhone: true,
    email: 'i.kwarteng@mail.gh',
    preferredContact: 'WhatsApp',
    branchId: 'branch-8',
    branchName: 'Branch 8',
    branchHistory: [
      { branchName: 'Branch 3', from: 'May 2023', to: 'Jun 2025', reason: 'Transferred out' },
      { branchName: 'Branch 8', from: 'Jul 2025', to: 'Present' },
    ],
    department: 'Outreach',
    departments: ['Outreach'],
    ministries: ['Evangelism'],
    homecell: 'Obuasi Rd Cell 1',
    leadershipPositions: [{ title: 'Outreach Lead', startDate: 'Aug 2025' }],
    joinedDate: '06 Jul 2025',
    joinedSort: 20250706,
    lastAttended: '20 Dec 2026',
    lastAttendedSort: 20261220,
    birthdayMonth: 'Dec',
    maritalStatus: 'Single',
    employmentStatus: 'Full-time',
    occupation: 'Civil Engineer',
    address: 'Obuasi Road Estates, Kumasi',
    locality: 'Santasi',
    ghanaPostAddress: 'AK-302-9914',
    gpsPin: '6.6122, -1.6620',
    houseNumber: 'Plot 12',
    landmark: 'Near Shell Filling Station',
    emergencyContact: 'Mary Kwarteng · 024 770 1100',
    emergencyName: 'Mary Kwarteng',
    emergencyRelation: 'Parent',
    emergencyPhone: '024 770 1100',
    consentSms: true,
    consentWhatsapp: true,
    consentCall: true,
    consentDate: '06 Jul 2025',
    optOuts: [],
    createdBy: 'Rev. Priscilla Amoah',
    createdDate: '06 Jul 2025',
    lastUpdatedBy: 'Rev. Priscilla Amoah',
    lastUpdatedDate: '14 Dec 2026',
    source: 'Registration',
    attendanceRate: 86,
    last12Weeks: makeWeeks(['P', 'P', 'P', 'P', 'A', 'P', 'P', 'P', 'P', 'A', 'P', 'P']),
    baptised: true,
    baptismStatus: 'Baptised',
    baptismDate: '14 Sep 2025',
    baptismPlace: 'Branch 8',
    skills: ['Evangelism', 'Driving', 'Logistics'],
    family: [],
    groups: [
      { name: 'Outreach Team', type: 'Department', role: 'Lead', joined: 'Aug 2025', attendanceRate: 90 },
    ],
    attendanceHistory: [
      { date: '20 Dec 2026', service: 'Multiplied Grace', method: 'Self check-in', status: 'Present' },
    ],
    followUps: [],
    activityHistory: [
      { id: 'ah-19', date: '06 Jul 2025', from: 'Active', to: 'Active', reason: 'Transferred from Branch 3', actor: 'Rev. Priscilla Amoah' },
    ],
    pathway: [
      { stage: 'Visitor', date: 'Jan 2023', done: true },
      { stage: 'New Members Class', date: 'Mar 2023', done: true },
      { stage: 'Encounter', date: 'Apr 2023', done: true },
      { stage: 'Passed out', date: 'May 2023', done: true },
      { stage: 'Department', date: 'Aug 2025', done: true },
      { stage: 'Threshingfield', date: 'Oct 2025', done: true },
    ],
    tithePaidThisPeriod: true,
    givingHistory: [
      { date: '20 Dec 2026', category: 'Tithes', method: 'MoMo', amountGhs: 450 },
    ],
    timeline: [
      { id: 't-170', date: '06 Jul 2025', type: 'Transfer', title: 'Transferred to Branch 8', detail: 'From Branch 3 · approved by Rev. Priscilla Amoah', actor: 'Rev. Priscilla Amoah' },
    ],
    notes: [],
  },
  // Demo duplicate #1 (matches Ama Owusu p-1: same phone, similar name, same DOB)
  {
    id: 'PER-DUP-1',
    membershipNo: '',
    title: 'Mrs',
    firstName: 'Ama',
    lastName: 'Owusu',
    fullName: 'Ama Owusu',
    initials: 'AO',
    avatarTone: 'blue',
    gender: 'Female',
    dob: '14 Oct 1990',
    age: 36,
    ageBand: 'Adult',
    ageGroup: 'Adult',
    roleTitle: 'Paper entry duplicate',
    category: 'Member',
    categories: ['Adult', 'Member'],
    membershipStatus: 'Contact',
    status: 'Active',
    phone: '024 412 8830',
    whatsapp: '024 412 8830',
    whatsappSameAsPhone: true,
    email: 'ama.o.alt@gmail.com',
    preferredContact: 'Call',
    branchId: 'ahodwo',
    branchName: 'Ahodwo (Main)',
    branchHistory: [{ branchName: 'Ahodwo (Main)', from: 'Dec 2026', to: 'Present' }],
    department: 'Praise & Worship',
    departments: ['Praise & Worship'],
    ministries: [],
    homecell: 'Nhyiaeso Cell 3',
    leadershipPositions: [],
    joinedDate: '06 Dec 2026',
    joinedSort: 20261206,
    lastAttended: '06 Dec 2026',
    lastAttendedSort: 20261206,
    birthdayMonth: 'Oct',
    maritalStatus: 'Married',
    address: 'Ridge Avenue, Nhyiaeso, Kumasi',
    locality: 'Nhyiaeso',
    ghanaPostAddress: 'AK-051-3342',
    gpsPin: '6.6801, -1.6211',
    houseNumber: 'Plot 18',
    landmark: 'Near Ridge Pharmacy',
    emergencyContact: 'Kwame Owusu · 024 412 8831',
    emergencyName: 'Kwame Owusu',
    emergencyRelation: 'Spouse',
    emergencyPhone: '024 412 8831',
    consentSms: true,
    consentWhatsapp: true,
    consentCall: true,
    consentDate: '06 Dec 2026',
    optOuts: [],
    createdBy: 'Paper Desk',
    createdDate: '06 Dec 2026',
    lastUpdatedBy: 'Paper Desk',
    lastUpdatedDate: '06 Dec 2026',
    source: 'Paper entry',
    attendanceRate: 50,
    last12Weeks: makeWeeks(['A', 'A', 'A', 'A', 'A', 'A', 'A', 'A', 'A', 'P', 'A', 'A']),
    baptised: true,
    baptismStatus: 'Baptised',
    skills: ['Vocals'],
    family: [],
    groups: [],
    attendanceHistory: [
      { date: '06 Dec 2026', service: 'Koinonia Service', method: 'Usher desk', status: 'Present' },
    ],
    followUps: [],
    activityHistory: [],
    pathway: [],
    tithePaidThisPeriod: false,
    givingHistory: [],
    timeline: [
      { id: 't-dup-1', date: '06 Dec 2026', type: 'Registered', title: 'Paper form entry', detail: 'Captured at desk · flagged as possible duplicate', actor: 'Paper Desk' },
    ],
    notes: [
      { id: 'n-dup-1', date: '06 Dec 2026', author: 'Paper Desk', text: 'Entered from paper attendance slip before phone check.' },
    ],
  },
  // Demo duplicate #2 (matches Kofi Agyemang p-5: same phone, similar spelling)
  {
    id: 'PER-DUP-2',
    membershipNo: '',
    title: 'Mr',
    firstName: 'Kofi',
    lastName: 'Agyemeng',
    fullName: 'Kofi Agyemeng',
    initials: 'KA',
    avatarTone: 'tint',
    gender: 'Male',
    dob: '02 Nov 2002',
    age: 24,
    ageBand: 'Youth',
    ageGroup: 'Youth',
    roleTitle: 'QR duplicate entry',
    category: 'Visitor',
    categories: ['Youth/Teen', 'First time visitor'],
    membershipStatus: 'First time visitor',
    status: 'Active',
    phone: '055 219 4012',
    whatsapp: '055 219 4012',
    whatsappSameAsPhone: true,
    email: 'kofi.agye@knust.edu.gh',
    preferredContact: 'WhatsApp',
    branchId: 'branch-2',
    branchName: 'Branch 2',
    branchHistory: [{ branchName: 'Branch 2', from: 'Nov 2026', to: 'Present' }],
    department: 'Media',
    departments: ['Media'],
    ministries: [],
    homecell: 'Ayeduase Campus',
    leadershipPositions: [],
    joinedDate: '15 Nov 2026',
    joinedSort: 20261115,
    lastAttended: '15 Nov 2026',
    lastAttendedSort: 20261115,
    birthdayMonth: 'Nov',
    maritalStatus: 'Single',
    address: 'Ayeduase Gate, KNUST',
    locality: 'Asokwa',
    ghanaPostAddress: 'AK-385-6601',
    gpsPin: '6.6712, -1.5681',
    houseNumber: 'Hostel 4',
    landmark: 'Ayeduase Gate',
    emergencyContact: 'Samuel Agyemang · 024 301 9981',
    emergencyName: 'Samuel Agyemang',
    emergencyRelation: 'Parent',
    emergencyPhone: '024 301 9981',
    consentSms: true,
    consentWhatsapp: true,
    consentCall: true,
    consentDate: '15 Nov 2026',
    optOuts: [],
    createdBy: 'Akwaaba QR',
    createdDate: '15 Nov 2026',
    lastUpdatedBy: 'Akwaaba QR',
    lastUpdatedDate: '15 Nov 2026',
    source: 'QR',
    attendanceRate: 25,
    last12Weeks: makeWeeks(['A', 'A', 'A', 'A', 'A', 'A', 'P', 'A', 'A', 'A', 'A', 'A']),
    baptised: false,
    baptismStatus: 'Not baptised',
    skills: ['Video Editing'],
    family: [],
    groups: [],
    attendanceHistory: [],
    followUps: [],
    activityHistory: [],
    pathway: [],
    tithePaidThisPeriod: false,
    givingHistory: [],
    timeline: [
      { id: 't-dup-2', date: '15 Nov 2026', type: 'Registered', title: 'QR check-in', detail: 'Slight spelling variation in surname', actor: 'Akwaaba QR' },
    ],
    notes: [],
  },
];

export const DEPARTMENTS = [
  'All departments',
  'Praise & Worship',
  'Akwaaba',
  'Outreach',
  'Sherfields',
  'Media',
  'Ushers',
  'Pastoral',
  'Children Ministry',
  'Protocol',
  'Unassigned',
];

export const HOMECELLS = [
  'All homecells',
  'Nhyiaeso Cell 3',
  'Ahodwo Central 1',
  'Santasi Cell 2',
  'Daban West',
  'Ayeduase Campus',
  'Asokwa Cell 1',
  'Tafo East',
  'Adum Central',
  'Suame Central',
  'Ejisu Main',
  'Obuasi Rd Cell 1',
  'Pending placement',
];

export const PERSON_CATEGORIES: PersonCategory[] = [
  'Adult',
  'Youth/Teen',
  'Child',
  'First time visitor',
  'Regular visitor',
  'Member',
  'Pastor',
  'Minister',
  'Deacon',
  'Staff',
  'Volunteer/Worker',
  'Leader',
  'Other contact',
];

export const MEMBERSHIP_STATUSES: MembershipStatus[] = [
  'Contact',
  'First time visitor',
  'Regular visitor',
  'New Members Class',
  'Member',
  'Deceased',
  'Relocated',
  'Left church',
  'Transferred out',
];

export const ACTIVITY_STATUSES: ActivityStatus[] = [
  'Active',
  'At risk',
  'Inactive',
  'Exempt',
];

export const AGE_BANDS: AgeBand[] = [
  'Child',
  'Teen',
  'Youth',
  'Young adult',
  'Adult',
  'Senior',
];

export const MARITAL_STATUSES = [
  'Single',
  'Married',
  'Widowed',
  'Divorced',
  'Unspecified',
];

export const BIRTHDAY_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export const KUMASI_LOCALITIES = [
  'Ahodwo',
  'Nhyiaeso',
  'Asokwa',
  'Santasi',
  'Kwadaso',
  'Bantama',
  'Atonsu',
  'Adum',
];

export const DEFAULT_SAVED_VIEWS: SavedPeopleView[] = [
  {
    id: 'sv-youth-b2',
    name: 'Youth in Branch 2',
    filters: {
      summaryChip: 'all',
      branch: 'branch-2',
      category: 'Youth/Teen',
      membershipStatus: 'all',
      activityStatus: 'all',
      ageBand: 'all',
      gender: 'all',
      homecell: 'all',
      department: 'all',
      maritalStatus: 'all',
      baptism: 'all',
      birthdayMonth: 'all',
      joinedRange: 'all',
    },
  },
  {
    id: 'sv-at-risk',
    name: 'At risk members',
    filters: {
      summaryChip: 'all',
      branch: 'all',
      category: 'Member',
      membershipStatus: 'Member',
      activityStatus: 'At risk',
      ageBand: 'all',
      gender: 'all',
      homecell: 'all',
      department: 'all',
      maritalStatus: 'all',
      baptism: 'all',
      birthdayMonth: 'all',
      joinedRange: 'all',
    },
  },
];

export const TOTAL_DIRECTORY_SAMPLE_COUNT = 2840;

export const PERSON_TITLES: PersonTitle[] = [
  'Rev.',
  'Pastor',
  'Elder',
  'Deacon',
  'Deaconess',
  'Mr',
  'Mrs',
  'Ms',
  'Dr',
];

export type TransferStatus = 'Requested' | 'Approved' | 'Rejected' | 'Completed';
export type TransferReason = 'Relocation' | 'Work' | 'School' | 'Marriage' | 'Other';
/** A Settings list (Activity status page); the defaults are Travelling, Ill, Studying abroad and Other. */
export type ExemptionReason = string;

export interface BranchTransferRecord {
  id: string;
  personId: string;
  personName: string;
  personInitials: string;
  fromBranchId: string;
  fromBranchName: string;
  toBranchId: string;
  toBranchName: string;
  reason: TransferReason;
  note: string;
  requestedBy: string;
  requestedDate: string;
  approvedBy?: string;
  effectiveDate: string;
  status: TransferStatus;
  rejectionReason?: string;
}

export interface HouseholdMemberRef {
  personId: string;
  name: string;
  initials: string;
  avatarTone: 'navy' | 'blue' | 'accent' | 'tint';
  relation: 'Head' | 'Spouse' | 'Parent' | 'Child' | 'Guardian' | 'Sibling' | 'Relative';
}

export interface HouseholdRecord {
  id: string;
  name: string;
  branchId: string;
  branchName: string;
  headPersonId: string;
  address: string;
  locality: string;
  sharedAddress: boolean;
  members: HouseholdMemberRef[];
}

export const INITIAL_HOUSEHOLDS: HouseholdRecord[] = [
  {
    id: 'hh-asante',
    name: 'Asante household',
    branchId: 'ahodwo',
    branchName: 'Ahodwo (Main)',
    headPersonId: 'PER-1001',
    address: 'Plot 2, Ridge Crescent, Nhyiaeso, Kumasi',
    locality: 'Nhyiaeso',
    sharedAddress: true,
    members: [
      { personId: 'PER-1001', name: 'Kwabena Asante', initials: 'KA', avatarTone: 'navy', relation: 'Head' },
      { personId: 'PER-1002', name: 'Abena Nyarko', initials: 'AN', avatarTone: 'accent', relation: 'Spouse' },
      { personId: 'PER-1012', name: 'Kofi Asante Jnr', initials: 'KA', avatarTone: 'tint', relation: 'Child' },
    ],
  },
  {
    id: 'hh-owusu',
    name: 'Owusu household',
    branchId: 'ahodwo',
    branchName: 'Ahodwo (Main)',
    headPersonId: 'p-1',
    address: 'Plot 18, Ridge Avenue, Nhyiaeso, Kumasi',
    locality: 'Nhyiaeso',
    sharedAddress: true,
    members: [
      { personId: 'p-1', name: 'Ama Owusu', initials: 'AO', avatarTone: 'navy', relation: 'Head' },
      { personId: 'PER-1013', name: 'Nana Yaa Owusu', initials: 'NY', avatarTone: 'tint', relation: 'Child' },
    ],
  },
  {
    id: 'hh-boateng',
    name: 'Boateng household',
    branchId: 'ahodwo',
    branchName: 'Ahodwo (Main)',
    headPersonId: 'p-2',
    address: 'House 4, Danyame Road, Kumasi',
    locality: 'Ahodwo',
    sharedAddress: true,
    members: [
      { personId: 'p-2', name: 'Kofi Boateng', initials: 'KB', avatarTone: 'accent', relation: 'Head' },
    ],
  },
  {
    id: 'hh-tutu',
    name: 'Tutu household',
    branchId: 'branch-3',
    branchName: 'Branch 3',
    headPersonId: 'p-7',
    address: 'Asokwa Industrial Area, Kumasi',
    locality: 'Asokwa',
    sharedAddress: false,
    members: [
      { personId: 'p-7', name: 'Abena Serwaa', initials: 'AS', avatarTone: 'accent', relation: 'Head' },
    ],
  },
];

export const INITIAL_TRANSFERS: BranchTransferRecord[] = [
  {
    id: 'TRF-201',
    personId: 'p-5',
    personName: 'Kofi Agyemang',
    personInitials: 'KA',
    fromBranchId: 'branch-2',
    fromBranchName: 'Branch 2',
    toBranchId: 'ahodwo',
    toBranchName: 'Ahodwo (Main)',
    reason: 'School',
    note: 'Completing internship near Ahodwo from January 2027.',
    requestedBy: 'Rev. Isaac Boateng',
    requestedDate: '19 Dec 2026',
    effectiveDate: '05 Jan 2027',
    status: 'Requested',
  },
  {
    id: 'TRF-202',
    personId: 'p-6',
    personName: 'Yaw Darko',
    personInitials: 'YD',
    fromBranchId: 'ahodwo',
    fromBranchName: 'Ahodwo (Main)',
    toBranchId: 'branch-1',
    toBranchName: 'Branch 1',
    reason: 'Work',
    note: 'Assigned to support Branch 1 sound setup on Sundays.',
    requestedBy: 'Abena Osei',
    requestedDate: '18 Dec 2026',
    effectiveDate: '12 Jan 2027',
    status: 'Requested',
  },
  {
    id: 'TRF-198',
    personId: 'PER-1016',
    personName: 'Isaac Kwarteng',
    personInitials: 'IK',
    fromBranchId: 'branch-3',
    fromBranchName: 'Branch 3',
    toBranchId: 'branch-8',
    toBranchName: 'Branch 8',
    reason: 'Relocation',
    note: 'Moved residence to Obuasi Road estates.',
    requestedBy: 'Rev. Eunice Darko',
    requestedDate: '20 Jun 2025',
    approvedBy: 'Rev. Priscilla Amoah',
    effectiveDate: '06 Jul 2025',
    status: 'Completed',
  },
];

