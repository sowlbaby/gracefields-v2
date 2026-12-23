export type MemberStatus = 'Active' | 'At risk' | 'Inactive';

export interface FamilyMemberLink {
  id: string;
  name: string;
  relation: 'Spouse' | 'Child' | 'Parent' | 'Sibling';
  status: string;
  phone?: string;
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

export interface MemberFollowUp {
  date: string;
  channel: 'Call' | 'WhatsApp' | 'Visit';
  owner: string;
  outcome: string;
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

export interface PersonRecord {
  id: string;
  membershipNo: string;
  fullName: string;
  initials: string;
  avatarTone: 'navy' | 'blue' | 'accent' | 'tint';
  roleTitle: string;
  category: 'Member' | 'Leader' | 'Deacon' | 'Minister' | 'Youth';
  status: MemberStatus;
  phone: string;
  email: string;
  branchId: string;
  branchName: string;
  department: string;
  homecell: string;
  joinedDate: string;
  ageGroup: 'Adult' | 'Youth' | 'Teen';
  maritalStatus: string;
  address: string;
  emergencyContact: string;
  attendanceRate: number;
  baptised: boolean;
  baptismDate?: string;
  skills: string[];
  family: FamilyMemberLink[];
  groups: MemberGroupLink[];
  attendanceHistory: MemberAttendanceRecord[];
  followUps: MemberFollowUp[];
  pathway: MemberPathwayStep[];
  givingHistory: MemberGivingEntry[];
}

export const INITIAL_PEOPLE: PersonRecord[] = [
  {
    id: 'p-1',
    membershipNo: 'GFC-AH-2019-0114',
    fullName: 'Ama Owusu',
    initials: 'AO',
    avatarTone: 'navy',
    roleTitle: 'Worship Lead',
    category: 'Leader',
    status: 'Active',
    phone: '024 412 8830',
    email: 'ama.owusu@gracefields.org',
    branchId: 'ahodwo',
    branchName: 'Ahodwo (Main)',
    department: 'Praise & Worship',
    homecell: 'Nhyiaeso Cell 3',
    joinedDate: '14 Oct 2019',
    ageGroup: 'Adult',
    maritalStatus: 'Married',
    address: 'Plot 18, Ridge Avenue, Nhyiaeso, Kumasi',
    emergencyContact: 'Kwame Owusu (Spouse) · 024 412 8831',
    attendanceRate: 94,
    baptised: true,
    baptismDate: '22 Mar 2020',
    skills: ['Vocals', 'Choir Direction', 'Mentoring'],
    family: [
      { id: 'f1', name: 'Kwame Owusu', relation: 'Spouse', status: 'Active', phone: '024 412 8831' },
      { id: 'f2', name: 'Nana Yaa Owusu', relation: 'Child', status: 'Children Ministry' },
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
      { date: '12 Nov 2026', channel: 'WhatsApp', owner: 'Rev. Daniel Mensah', outcome: 'Thanked for leading Sabbath Delight' },
    ],
    pathway: [
      { stage: 'Visitor', date: 'Jul 2019', done: true },
      { stage: 'New Members Class', date: 'Aug 2019', done: true },
      { stage: 'Encounter', date: 'Sep 2019', done: true },
      { stage: 'Passed out', date: 'Oct 2019', done: true },
      { stage: 'Department', date: 'Nov 2019', done: true },
      { stage: 'Threshingfield', date: 'Feb 2020', done: true },
    ],
    givingHistory: [
      { date: '20 Dec 2026', category: 'Tithes', method: 'MoMo', amountGhs: 1200 },
      { date: '06 Dec 2026', category: 'Thanksgiving', method: 'Bank', amountGhs: 450 },
      { date: '22 Nov 2026', category: 'Tithes', method: 'MoMo', amountGhs: 1200 },
    ],
  },
  {
    id: 'p-2',
    membershipNo: 'GFC-AH-2021-0289',
    fullName: 'Kwabena Boateng',
    initials: 'KB',
    avatarTone: 'accent',
    roleTitle: 'Deacon',
    category: 'Deacon',
    status: 'Active',
    phone: '020 884 1923',
    email: 'k.boateng@gracefields.org',
    branchId: 'ahodwo',
    branchName: 'Ahodwo (Main)',
    department: 'Ushers',
    homecell: 'Ahodwo Central 1',
    joinedDate: '05 Jan 2021',
    ageGroup: 'Adult',
    maritalStatus: 'Married',
    address: 'House 4, Danyame Road, Kumasi',
    emergencyContact: 'Akosua Boateng · 020 884 1900',
    attendanceRate: 88,
    baptised: true,
    baptismDate: '18 Apr 2021',
    skills: ['Protocol', 'Logistics', 'Counselling'],
    family: [
      { id: 'f3', name: 'Akosua Boateng', relation: 'Spouse', status: 'Active', phone: '020 884 1900' },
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
    pathway: [
      { stage: 'Visitor', date: 'Sep 2020', done: true },
      { stage: 'New Members Class', date: 'Nov 2020', done: true },
      { stage: 'Encounter', date: 'Dec 2020', done: true },
      { stage: 'Passed out', date: 'Jan 2021', done: true },
      { stage: 'Department', date: 'Feb 2021', done: true },
      { stage: 'Threshingfield', date: 'May 2021', done: true },
    ],
    givingHistory: [
      { date: '20 Dec 2026', category: 'Tithes', method: 'POS', amountGhs: 950 },
      { date: '13 Dec 2026', category: 'Pledges', method: 'Cash', amountGhs: 300 },
    ],
  },
  {
    id: 'p-3',
    membershipNo: 'GFC-B1-2022-0076',
    fullName: 'Efua Mensah',
    initials: 'EM',
    avatarTone: 'blue',
    roleTitle: 'Akwaaba Lead',
    category: 'Leader',
    status: 'Active',
    phone: '054 321 7742',
    email: 'efua.mensah@gracefields.org',
    branchId: 'branch-1',
    branchName: 'Branch 1',
    department: 'Akwaaba',
    homecell: 'Santasi Cell 2',
    joinedDate: '10 Feb 2022',
    ageGroup: 'Adult',
    maritalStatus: 'Single',
    address: 'Santasi Roundabout, Block B, Kumasi',
    emergencyContact: 'Mary Mensah (Mother) · 024 771 0045',
    attendanceRate: 91,
    baptised: true,
    baptismDate: '04 Sep 2022',
    skills: ['Hospitality', 'Admin', 'Evangelism'],
    family: [
      { id: 'f4', name: 'Mary Mensah', relation: 'Parent', status: 'Active', phone: '024 771 0045' },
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
    pathway: [
      { stage: 'Visitor', date: 'Oct 2021', done: true },
      { stage: 'New Members Class', date: 'Dec 2021', done: true },
      { stage: 'Encounter', date: 'Jan 2022', done: true },
      { stage: 'Passed out', date: 'Feb 2022', done: true },
      { stage: 'Department', date: 'Mar 2022', done: true },
      { stage: 'Threshingfield', date: 'Jun 2022', done: true },
    ],
    givingHistory: [
      { date: '15 Dec 2026', category: 'Tithes', method: 'MoMo', amountGhs: 680 },
      { date: '01 Dec 2026', category: 'Missions and outreach', method: 'MoMo', amountGhs: 150 },
    ],
  },
  {
    id: 'p-4',
    membershipNo: 'GFC-B4-2023-0192',
    fullName: 'Akosua Darko',
    initials: 'AD',
    avatarTone: 'tint',
    roleTitle: 'Member',
    category: 'Member',
    status: 'At risk',
    phone: '054 671 2290',
    email: 'akosua.darko@mail.gh',
    branchId: 'branch-4',
    branchName: 'Branch 4',
    department: 'Ushers',
    homecell: 'Daban West',
    joinedDate: '19 Mar 2023',
    ageGroup: 'Adult',
    maritalStatus: 'Single',
    address: 'Daban New Site, Kumasi',
    emergencyContact: 'Kwesi Darko · 024 660 1122',
    attendanceRate: 42,
    baptised: true,
    baptismDate: '12 Nov 2023',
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
      { date: '18 Dec 2026', channel: 'Call', owner: 'Rev. Joseph Appiah', outcome: 'No answer — retry queued' },
      { date: '15 Dec 2026', channel: 'WhatsApp', owner: 'Sis. Janet Asare', outcome: 'Checking in after missed Sundays' },
    ],
    pathway: [
      { stage: 'Visitor', date: 'Nov 2022', done: true },
      { stage: 'New Members Class', date: 'Jan 2023', done: true },
      { stage: 'Encounter', date: 'Feb 2023', done: true },
      { stage: 'Passed out', date: 'Mar 2023', done: true },
      { stage: 'Department', date: 'May 2023', done: true },
      { stage: 'Threshingfield', date: 'In progress', done: false, current: true },
    ],
    givingHistory: [
      { date: '06 Dec 2026', category: 'General offerings', method: 'Cash', amountGhs: 100 },
    ],
  },
  {
    id: 'p-5',
    membershipNo: 'GFC-B2-2026-0418',
    fullName: 'Kofi Agyemang',
    initials: 'KA',
    avatarTone: 'blue',
    roleTitle: 'Youth Member',
    category: 'Youth',
    status: 'Active',
    phone: '055 219 4012',
    email: 'kofi.agyemang@mail.gh',
    branchId: 'branch-2',
    branchName: 'Branch 2',
    department: 'Unassigned',
    homecell: 'Ayeduase Campus',
    joinedDate: '02 Nov 2026',
    ageGroup: 'Youth',
    maritalStatus: 'Single',
    address: 'Ayeduase Gate, KNUST Area, Kumasi',
    emergencyContact: 'Samuel Agyemang · 024 301 9981',
    attendanceRate: 83,
    baptised: false,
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
      { date: '04 Nov 2026', channel: 'Visit', owner: 'Outreach Team', outcome: 'Interested in joining Media dept' },
    ],
    pathway: [
      { stage: 'Visitor', date: 'Sep 2026', done: true },
      { stage: 'New Members Class', date: 'Oct 2026', done: true },
      { stage: 'Encounter', date: 'Nov 2026', done: true },
      { stage: 'Passed out', date: 'Nov 2026', done: true },
      { stage: 'Department', date: 'Pending', done: false, current: true },
      { stage: 'Threshingfield', date: 'Upcoming', done: false },
    ],
    givingHistory: [
      { date: '20 Dec 2026', category: 'Tithes', method: 'MoMo', amountGhs: 220 },
    ],
  },
  {
    id: 'p-6',
    membershipNo: 'GFC-AH-2020-0167',
    fullName: 'Yaw Boakye',
    initials: 'YB',
    avatarTone: 'navy',
    roleTitle: 'Media Engineer',
    category: 'Member',
    status: 'Active',
    phone: '024 903 5518',
    email: 'yaw.boakye@gracefields.org',
    branchId: 'ahodwo',
    branchName: 'Ahodwo (Main)',
    department: 'Media',
    homecell: 'Nhyiaeso Cell 3',
    joinedDate: '17 Oct 2020',
    ageGroup: 'Youth',
    maritalStatus: 'Single',
    address: 'Ahodwo Estates, Kumasi',
    emergencyContact: 'Comfort Boakye · 024 903 5500',
    attendanceRate: 89,
    baptised: true,
    baptismDate: '21 Feb 2021',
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
    pathway: [
      { stage: 'Visitor', date: 'Jun 2020', done: true },
      { stage: 'New Members Class', date: 'Aug 2020', done: true },
      { stage: 'Encounter', date: 'Sep 2020', done: true },
      { stage: 'Passed out', date: 'Oct 2020', done: true },
      { stage: 'Department', date: 'Nov 2020', done: true },
      { stage: 'Threshingfield', date: 'Jan 2021', done: true },
    ],
    givingHistory: [
      { date: '20 Dec 2026', category: 'Tithes', method: 'MoMo', amountGhs: 540 },
    ],
  },
  {
    id: 'p-7',
    membershipNo: 'GFC-B3-2022-0301',
    fullName: 'Abena Serwaa',
    initials: 'AS',
    avatarTone: 'accent',
    roleTitle: 'Sherfields Host',
    category: 'Leader',
    status: 'Active',
    phone: '024 558 1094',
    email: 'abena.serwaa@gracefields.org',
    branchId: 'branch-3',
    branchName: 'Branch 3',
    department: 'Sherfields',
    homecell: 'Asokwa Cell 1',
    joinedDate: '11 Aug 2022',
    ageGroup: 'Adult',
    maritalStatus: 'Married',
    address: 'Asokwa Industrial Area, Kumasi',
    emergencyContact: 'Osei Tutu · 024 558 1090',
    attendanceRate: 93,
    baptised: true,
    baptismDate: '06 Jan 2023',
    skills: ['Teaching', 'Follow up', 'Hospitality'],
    family: [
      { id: 'f5', name: 'Osei Tutu', relation: 'Spouse', status: 'Active', phone: '024 558 1090' },
    ],
    groups: [
      { name: 'Sherfields', type: 'Department', role: 'Facilitator', joined: 'Sep 2022', attendanceRate: 96 },
    ],
    attendanceHistory: [
      { date: '20 Dec 2026', service: 'Multiplied Grace', method: 'Self check-in', status: 'Present' },
    ],
    followUps: [],
    pathway: [
      { stage: 'Visitor', date: 'Apr 2022', done: true },
      { stage: 'New Members Class', date: 'Jun 2022', done: true },
      { stage: 'Encounter', date: 'Jul 2022', done: true },
      { stage: 'Passed out', date: 'Aug 2022', done: true },
      { stage: 'Department', date: 'Sep 2022', done: true },
      { stage: 'Threshingfield', date: 'Dec 2022', done: true },
    ],
    givingHistory: [
      { date: '20 Dec 2026', category: 'Tithes', method: 'Bank', amountGhs: 800 },
    ],
  },
  {
    id: 'p-8',
    membershipNo: 'GFC-B6-2021-0119',
    fullName: 'Prince Kusi',
    initials: 'PK',
    avatarTone: 'tint',
    roleTitle: 'Member',
    category: 'Youth',
    status: 'Inactive',
    phone: '050 441 7821',
    email: 'prince.kusi@mail.gh',
    branchId: 'branch-6',
    branchName: 'Branch 6',
    department: 'Unassigned',
    homecell: 'Tafo East',
    joinedDate: '04 May 2021',
    ageGroup: 'Youth',
    maritalStatus: 'Single',
    address: 'Old Tafo, Kumasi',
    emergencyContact: 'Ernest Kusi · 050 441 7800',
    attendanceRate: 21,
    baptised: false,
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
      { date: '09 Dec 2026', channel: 'WhatsApp', owner: 'Rev. Ebenezer Frimpong', outcome: 'Relocated temporarily for work' },
    ],
    pathway: [
      { stage: 'Visitor', date: 'Jan 2021', done: true },
      { stage: 'New Members Class', date: 'Mar 2021', done: true },
      { stage: 'Encounter', date: 'Apr 2021', done: true },
      { stage: 'Passed out', date: 'May 2021', done: true },
      { stage: 'Department', date: 'Not joined', done: false, current: true },
      { stage: 'Threshingfield', date: 'Upcoming', done: false },
    ],
    givingHistory: [],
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
  'Unassigned',
];
