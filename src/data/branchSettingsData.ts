export type BranchType = 'Main' | 'Branch' | 'Church plant' | 'International';
export type BranchStatus = 'Active' | 'Church plant' | 'Inactive';

export interface BranchServiceSlot {
  id: string;
  day: string;
  name: string;
  time: string;
}

export interface BranchAccount {
  id: string;
  kind: 'Bank' | 'MoMo';
  provider: string;
  accountName: string;
  maskedNumber: string;
  openingBalance: number;
}

export interface LeadershipAppointment {
  id: string;
  position: string;
  holder: string;
  initials: string;
  startDate: string;
  endDate: string | null;
  status: 'Current' | 'Completed';
}

export interface RichBranchRecord {
  id: string;
  code: string;
  name: string;
  type: BranchType;
  status: BranchStatus;
  isMain?: boolean;
  parentBranch: string;
  dateOpened: string;
  // Location
  address: string;
  digitalAddress: string;
  region: string;
  city: string;
  mapPin: string;
  // Leadership
  pastor: string;
  pastorInitials: string;
  admin: string;
  treasurer: string;
  secretary: string;
  leadershipHistory: LeadershipAppointment[];
  // Stats & Services
  membersCount: number;
  activeRate: number;
  avgSundayAttendance: number;
  visitorsCount: number;
  capacity: number;
  zone: string;
  services: BranchServiceSlot[];
  // Finance
  currency: string;
  timezone: string;
  weeklyDeadline: string;
  accounts: BranchAccount[];
  monthlyIncomeGhs: number;
  monthlyExpenseGhs: number;
  // Departments
  departments: { name: string; leader: string; count: number }[];
  homecellAreas: string[];
}

export interface LeaderOption {
  id: string;
  name: string;
  initials: string;
  title: string;
  tone: string;
}

export const LEADER_CANDIDATES: LeaderOption[] = [
  { id: 'l1', name: 'Rev. Daniel Mensah', initials: 'DM', title: 'Resident Pastor', tone: 'bg-[#1B2A4E] text-white' },
  { id: 'l2', name: 'Rev. Samuel Ofori', initials: 'SO', title: 'Branch Pastor', tone: 'bg-[#2B4373] text-white' },
  { id: 'l3', name: 'Rev. Isaac Boateng', initials: 'IB', title: 'Branch Pastor', tone: 'bg-[#A6CE39] text-[#1B2A4E]' },
  { id: 'l4', name: 'Rev. Eunice Darko', initials: 'ED', title: 'Branch Pastor', tone: 'bg-[#3BA776] text-white' },
  { id: 'l5', name: 'Rev. Joseph Appiah', initials: 'JA', title: 'Branch Pastor', tone: 'bg-[#2B4373] text-white' },
  { id: 'l6', name: 'Rev. Grace Twumasi', initials: 'GT', title: 'Branch Pastor', tone: 'bg-[#1B2A4E] text-white' },
  { id: 'l7', name: 'Rev. Ebenezer Frimpong', initials: 'EF', title: 'Branch Pastor', tone: 'bg-[#F0A23B] text-[#1B2A4E]' },
  { id: 'l8', name: 'Rev. Emmanuel Sarpong', initials: 'ES', title: 'Branch Pastor', tone: 'bg-[#3BA776] text-white' },
  { id: 'l9', name: 'Rev. Priscilla Amoah', initials: 'PA', title: 'Branch Pastor', tone: 'bg-[#1B2A4E] text-white' },
  { id: 'l10', name: 'Abena Osei', initials: 'AO', title: 'Church Admin', tone: 'bg-[#E8ECF5] text-[#1B2A4E]' },
  { id: 'l11', name: 'Mr. Kwaku Owusu', initials: 'KO', title: 'Treasurer', tone: 'bg-[#F1F8E0] text-[#1B2A4E]' },
  { id: 'l12', name: 'Sister Akosua Frimpong', initials: 'AF', title: 'Secretary', tone: 'bg-[#E8ECF5] text-[#2B4373]' },
];

export const INITIAL_RICH_BRANCHES: RichBranchRecord[] = [
  {
    id: 'ahodwo',
    code: 'GFC00',
    name: 'Ahodwo (Main)',
    type: 'Main',
    status: 'Active',
    isMain: true,
    parentBranch: 'HQ',
    dateOpened: '2010-08-22',
    address: 'Behind Chariset Hotel, Nhyiaeso',
    digitalAddress: 'AK-482-9104',
    region: 'Ashanti',
    city: 'Kumasi',
    mapPin: '6.6666, -1.6163',
    pastor: 'Rev. Daniel Mensah',
    pastorInitials: 'DM',
    admin: 'Abena Osei',
    treasurer: 'Mr. Kwaku Owusu',
    secretary: 'Sister Akosua Frimpong',
    leadershipHistory: [
      { id: 'lh-01', position: 'Resident Pastor', holder: 'Rev. Daniel Mensah', initials: 'DM', startDate: '2019-01-14', endDate: null, status: 'Current' },
      { id: 'lh-02', position: 'Resident Pastor', holder: 'Rev. Kwabena Asante', initials: 'KA', startDate: '2010-08-22', endDate: '2018-12-31', status: 'Completed' },
      { id: 'lh-03', position: 'Church Admin', holder: 'Abena Osei', initials: 'AO', startDate: '2021-04-01', endDate: null, status: 'Current' },
      { id: 'lh-04', position: 'Treasurer', holder: 'Mr. Kwaku Owusu', initials: 'KO', startDate: '2020-02-10', endDate: null, status: 'Current' },
      { id: 'lh-05', position: 'Treasurer', holder: 'Elder Kwasi Darko', initials: 'KD', startDate: '2015-01-05', endDate: '2020-01-31', status: 'Completed' },
    ],
    membersCount: 920,
    activeRate: 79,
    avgSundayAttendance: 678,
    visitorsCount: 68,
    capacity: 1100,
    zone: 'Metro Central',
    services: [
      { id: 's1', day: 'Sunday', name: 'Multiplied Grace', time: '08:30' },
      { id: 's2', day: 'Wednesday', name: 'Midweek Word', time: '18:00' },
    ],
    currency: 'GHS',
    timezone: 'Africa/Accra',
    weeklyDeadline: 'Tuesday, 12:00',
    accounts: [
      { id: 'a1', kind: 'Bank', provider: 'GCB Bank', accountName: 'Gracefields Chapel Main', maskedNumber: '•••• 4821', openingBalance: 142500 },
      { id: 'a2', kind: 'MoMo', provider: 'MTN MoMo', accountName: 'GFC Ahodwo Giving', maskedNumber: '•••• 8830', openingBalance: 28400 },
    ],
    monthlyIncomeGhs: 94200,
    monthlyExpenseGhs: 61800,
    departments: [
      { name: 'Praise & Worship', leader: 'Ama Owusu', count: 42 },
      { name: 'Akwaaba Ushers', leader: 'Efua Mensah', count: 38 },
      { name: 'Media & Tech', leader: 'Yaw Boakye', count: 24 },
      { name: 'Children Ministry', leader: 'Mrs. Grace Boateng', count: 31 },
    ],
    homecellAreas: ['Nhyiaeso', 'Ahodwo Estates', 'Ridge', 'Danyame'],
  },
  {
    id: 'branch-1',
    code: 'GFC01',
    name: 'Branch 1',
    type: 'Branch',
    status: 'Active',
    parentBranch: 'Ahodwo (Main)',
    dateOpened: '2014-05-11',
    address: 'Santasi Roundabout Road',
    digitalAddress: 'AK-512-2201',
    region: 'Ashanti',
    city: 'Kumasi',
    mapPin: '6.6481, -1.6442',
    pastor: 'Rev. Samuel Ofori',
    pastorInitials: 'SO',
    admin: 'Kofi Boateng',
    treasurer: 'Yaa Serwaa',
    secretary: 'Gifty Mensah',
    leadershipHistory: [
      { id: 'lh-11', position: 'Branch Pastor', holder: 'Rev. Samuel Ofori', initials: 'SO', startDate: '2020-06-01', endDate: null, status: 'Current' },
      { id: 'lh-12', position: 'Branch Pastor', holder: 'Rev. Francis Owusu', initials: 'FO', startDate: '2014-05-11', endDate: '2020-05-31', status: 'Completed' },
      { id: 'lh-13', position: 'Treasurer', holder: 'Yaa Serwaa', initials: 'YS', startDate: '2022-01-12', endDate: null, status: 'Current' },
    ],
    membersCount: 310,
    activeRate: 76,
    avgSundayAttendance: 224,
    visitorsCount: 28,
    capacity: 380,
    zone: 'South Metro',
    services: [{ id: 's1', day: 'Sunday', name: 'Multiplied Grace', time: '08:30' }],
    currency: 'GHS',
    timezone: 'Africa/Accra',
    weeklyDeadline: 'Tuesday, 12:00',
    accounts: [
      { id: 'a3', kind: 'Bank', provider: 'Absa Bank', accountName: 'GFC Branch 1', maskedNumber: '•••• 1940', openingBalance: 38200 },
      { id: 'a4', kind: 'MoMo', provider: 'MTN MoMo', accountName: 'GFC Santasi', maskedNumber: '•••• 4412', openingBalance: 9850 },
    ],
    monthlyIncomeGhs: 31400,
    monthlyExpenseGhs: 19200,
    departments: [
      { name: 'Outreach Team', leader: 'Kwabena Kumi', count: 22 },
      { name: 'Protocol & Ushers', leader: 'Afia Osei', count: 18 },
    ],
    homecellAreas: ['Santasi', 'Anyinam', 'Apire'],
  },
  {
    id: 'branch-2',
    code: 'GFC02',
    name: 'Branch 2',
    type: 'Branch',
    status: 'Active',
    parentBranch: 'Ahodwo (Main)',
    dateOpened: '2016-02-14',
    address: 'Ayeduase KNUST Gate',
    digitalAddress: 'AK-331-8812',
    region: 'Ashanti',
    city: 'Kumasi',
    mapPin: '6.6732, -1.5665',
    pastor: 'Rev. Isaac Boateng',
    pastorInitials: 'IB',
    admin: 'Daniel Adjei',
    treasurer: 'Lydia Owusu',
    secretary: 'Beatrice Asare',
    leadershipHistory: [
      { id: 'lh-21', position: 'Branch Pastor', holder: 'Rev. Isaac Boateng', initials: 'IB', startDate: '2018-09-01', endDate: null, status: 'Current' },
      { id: 'lh-22', position: 'Branch Admin', holder: 'Daniel Adjei', initials: 'DA', startDate: '2021-03-15', endDate: null, status: 'Current' },
    ],
    membersCount: 295,
    activeRate: 72,
    avgSundayAttendance: 205,
    visitorsCount: 26,
    capacity: 350,
    zone: 'East Corridor',
    services: [{ id: 's1', day: 'Sunday', name: 'Multiplied Grace', time: '09:00' }],
    currency: 'GHS',
    timezone: 'Africa/Accra',
    weeklyDeadline: 'Tuesday, 12:00',
    accounts: [
      { id: 'a5', kind: 'MoMo', provider: 'Telecel Cash', accountName: 'GFC Ayeduase', maskedNumber: '•••• 7731', openingBalance: 14100 },
    ],
    monthlyIncomeGhs: 24800,
    monthlyExpenseGhs: 16400,
    departments: [
      { name: 'Campus Fellowship', leader: 'Prince Asamoah', count: 55 },
      { name: 'Choir', leader: 'Joyce Manu', count: 26 },
    ],
    homecellAreas: ['Ayeduase', 'Kotei', 'Boadi'],
  },
  {
    id: 'branch-3',
    code: 'GFC03',
    name: 'Branch 3',
    type: 'Branch',
    status: 'Active',
    parentBranch: 'Ahodwo (Main)',
    dateOpened: '2017-09-03',
    address: 'Asokwa Interchange East',
    digitalAddress: 'AK-419-3302',
    region: 'Ashanti',
    city: 'Kumasi',
    mapPin: '6.6789, -1.6080',
    pastor: 'Rev. Eunice Darko',
    pastorInitials: 'ED',
    admin: 'Michael Ofori',
    treasurer: 'Patience Kwarteng',
    secretary: 'Mercy Antwi',
    leadershipHistory: [
      { id: 'lh-31', position: 'Branch Pastor', holder: 'Rev. Eunice Darko', initials: 'ED', startDate: '2021-01-10', endDate: null, status: 'Current' },
      { id: 'lh-32', position: 'Branch Pastor', holder: 'Rev. Peter Mensah', initials: 'PM', startDate: '2017-09-03', endDate: '2020-12-31', status: 'Completed' },
    ],
    membersCount: 268,
    activeRate: 70,
    avgSundayAttendance: 184,
    visitorsCount: 21,
    capacity: 320,
    zone: 'Metro Central',
    services: [{ id: 's1', day: 'Sunday', name: 'Multiplied Grace', time: '08:30' }],
    currency: 'GHS',
    timezone: 'Africa/Accra',
    weeklyDeadline: 'Tuesday, 12:00',
    accounts: [
      { id: 'a6', kind: 'Bank', provider: 'Ecobank', accountName: 'GFC Asokwa', maskedNumber: '•••• 6012', openingBalance: 22900 },
    ],
    monthlyIncomeGhs: 21500,
    monthlyExpenseGhs: 14100,
    departments: [{ name: 'Welfare Team', leader: 'Esther Agyemang', count: 16 }],
    homecellAreas: ['Asokwa', 'Atonsu'],
  },
  {
    id: 'branch-4',
    code: 'GFC04',
    name: 'Branch 4',
    type: 'Branch',
    status: 'Active',
    parentBranch: 'Branch 1',
    dateOpened: '2019-01-20',
    address: 'Daban New Site Road',
    digitalAddress: 'AK-529-1120',
    region: 'Ashanti',
    city: 'Kumasi',
    mapPin: '6.6390, -1.6150',
    pastor: 'Rev. Joseph Appiah',
    pastorInitials: 'JA',
    admin: 'Stephen Boahen',
    treasurer: 'Linda Darko',
    secretary: 'Sarah Owusu',
    leadershipHistory: [
      { id: 'lh-41', position: 'Branch Pastor', holder: 'Rev. Joseph Appiah', initials: 'JA', startDate: '2019-01-20', endDate: null, status: 'Current' },
      { id: 'lh-42', position: 'Treasurer', holder: 'Linda Darko', initials: 'LD', startDate: '2023-02-01', endDate: null, status: 'Current' },
    ],
    membersCount: 234,
    activeRate: 68,
    avgSundayAttendance: 152,
    visitorsCount: 18,
    capacity: 280,
    zone: 'South Metro',
    services: [{ id: 's1', day: 'Sunday', name: 'Multiplied Grace', time: '08:30' }],
    currency: 'GHS',
    timezone: 'Africa/Accra',
    weeklyDeadline: 'Tuesday, 12:00',
    accounts: [],
    monthlyIncomeGhs: 17900,
    monthlyExpenseGhs: 11800,
    departments: [{ name: 'Men Fellowship', leader: 'Elder Kofi Mensah', count: 34 }],
    homecellAreas: ['Daban', 'Kaase'],
  },
  {
    id: 'branch-5',
    code: 'GFC05',
    name: 'Branch 5',
    type: 'Branch',
    status: 'Active',
    parentBranch: 'Ahodwo (Main)',
    dateOpened: '2020-07-05',
    address: 'Suame Magazine Junction',
    digitalAddress: 'AK-204-5591',
    region: 'Ashanti',
    city: 'Kumasi',
    mapPin: '6.7215, -1.6301',
    pastor: 'Rev. Grace Twumasi',
    pastorInitials: 'GT',
    admin: 'Kwame Tuffour',
    treasurer: 'Vida Asante',
    secretary: 'Rebecca Osei',
    leadershipHistory: [
      { id: 'lh-51', position: 'Branch Pastor', holder: 'Rev. Grace Twumasi', initials: 'GT', startDate: '2020-07-05', endDate: null, status: 'Current' },
      { id: 'lh-52', position: 'Secretary', holder: 'Rebecca Osei', initials: 'RO', startDate: '2022-05-01', endDate: null, status: 'Current' },
    ],
    membersCount: 220,
    activeRate: 71,
    avgSundayAttendance: 149,
    visitorsCount: 16,
    capacity: 260,
    zone: 'North Metro',
    services: [{ id: 's1', day: 'Sunday', name: 'Multiplied Grace', time: '08:30' }],
    currency: 'GHS',
    timezone: 'Africa/Accra',
    weeklyDeadline: 'Tuesday, 12:00',
    accounts: [],
    monthlyIncomeGhs: 16200,
    monthlyExpenseGhs: 10900,
    departments: [{ name: 'Women Ministry', leader: 'Dcn. Hannah Kusi', count: 48 }],
    homecellAreas: ['Suame', 'Breman'],
  },
  {
    id: 'branch-6',
    code: 'GFC06',
    name: 'Branch 6',
    type: 'Church plant',
    status: 'Church plant',
    parentBranch: 'Branch 5',
    dateOpened: '2023-03-12',
    address: 'Old Tafo Market Square',
    digitalAddress: 'AK-198-7742',
    region: 'Ashanti',
    city: 'Kumasi',
    mapPin: '6.7310, -1.6130',
    pastor: 'Rev. Ebenezer Frimpong',
    pastorInitials: 'EF',
    admin: 'Eric Amoako',
    treasurer: 'Ruth Boadi',
    secretary: 'Martha Gyamfi',
    leadershipHistory: [
      { id: 'lh-61', position: 'Branch Pastor', holder: 'Rev. Ebenezer Frimpong', initials: 'EF', startDate: '2023-03-12', endDate: null, status: 'Current' },
    ],
    membersCount: 215,
    activeRate: 66,
    avgSundayAttendance: 136,
    visitorsCount: 15,
    capacity: 250,
    zone: 'North Metro',
    services: [{ id: 's1', day: 'Sunday', name: 'Multiplied Grace', time: '09:00' }],
    currency: 'GHS',
    timezone: 'Africa/Accra',
    weeklyDeadline: 'Tuesday, 12:00',
    accounts: [],
    monthlyIncomeGhs: 13400,
    monthlyExpenseGhs: 9500,
    departments: [{ name: 'Youth Ignite', leader: 'Caleb Nti', count: 32 }],
    homecellAreas: ['Old Tafo', 'Pankrono'],
  },
  {
    id: 'branch-7',
    code: 'GFC07',
    name: 'Branch 7',
    type: 'Branch',
    status: 'Active',
    parentBranch: 'Branch 2',
    dateOpened: '2021-11-14',
    address: 'Ejisu Main Station Road',
    digitalAddress: 'AE-041-2280',
    region: 'Ashanti',
    city: 'Ejisu',
    mapPin: '6.7222, -1.4770',
    pastor: 'Rev. Emmanuel Sarpong',
    pastorInitials: 'ES',
    admin: 'Richard Boakye',
    treasurer: 'Mary Adomako',
    secretary: 'Naomi Yeboah',
    leadershipHistory: [
      { id: 'lh-71', position: 'Branch Pastor', holder: 'Rev. Emmanuel Sarpong', initials: 'ES', startDate: '2021-11-14', endDate: null, status: 'Current' },
      { id: 'lh-72', position: 'Treasurer', holder: 'Mary Adomako', initials: 'MA', startDate: '2022-06-01', endDate: null, status: 'Current' },
    ],
    membersCount: 198,
    activeRate: 75,
    avgSundayAttendance: 129,
    visitorsCount: 13,
    capacity: 240,
    zone: 'East Corridor',
    services: [{ id: 's1', day: 'Sunday', name: 'Multiplied Grace', time: '08:30' }],
    currency: 'GHS',
    timezone: 'Africa/Accra',
    weeklyDeadline: 'Tuesday, 12:00',
    accounts: [],
    monthlyIncomeGhs: 14800,
    monthlyExpenseGhs: 9200,
    departments: [{ name: 'Prayer Force', leader: 'Elder Paul Opoku', count: 29 }],
    homecellAreas: ['Ejisu', 'Fumesua'],
  },
  {
    id: 'branch-8',
    code: 'GFC08',
    name: 'Branch 8',
    type: 'Church plant',
    status: 'Church plant',
    parentBranch: 'Branch 1',
    dateOpened: '2025-06-01',
    address: 'Obuasi Highway, Trede',
    digitalAddress: 'AK-702-4418',
    region: 'Ashanti',
    city: 'Trede',
    mapPin: '6.5621, -1.6820',
    pastor: 'Rev. Priscilla Amoah',
    pastorInitials: 'PA',
    admin: 'Benjamin Kofi',
    treasurer: 'Dorcas Asiedu',
    secretary: 'Gloria Addai',
    leadershipHistory: [
      { id: 'lh-81', position: 'Branch Pastor', holder: 'Rev. Priscilla Amoah', initials: 'PA', startDate: '2025-06-01', endDate: null, status: 'Current' },
    ],
    membersCount: 180,
    activeRate: 69,
    avgSundayAttendance: 108,
    visitorsCount: 10,
    capacity: 200,
    zone: 'South Metro',
    services: [{ id: 's1', day: 'Sunday', name: 'Multiplied Grace', time: '09:00' }],
    currency: 'GHS',
    timezone: 'Africa/Accra',
    weeklyDeadline: 'Tuesday, 12:00',
    accounts: [],
    monthlyIncomeGhs: 11200,
    monthlyExpenseGhs: 8100,
    departments: [{ name: 'Akwaaba', leader: 'Hannah Osei', count: 14 }],
    homecellAreas: ['Trede', 'Pakyi No. 2'],
  },
];

export interface ZoneRecord {
  id: string;
  name: string;
  region: string;
  leader: string;
  branchIds: string[];
}

export const INITIAL_ZONES: ZoneRecord[] = [
  { id: 'z1', name: 'Metro Central', region: 'Ashanti', leader: 'Rev. Daniel Mensah', branchIds: ['ahodwo', 'branch-3'] },
  { id: 'z2', name: 'South Metro', region: 'Ashanti', leader: 'Rev. Samuel Ofori', branchIds: ['branch-1', 'branch-4', 'branch-8'] },
  { id: 'z3', name: 'East Corridor', region: 'Ashanti', leader: 'Rev. Isaac Boateng', branchIds: ['branch-2', 'branch-7'] },
  { id: 'z4', name: 'North Metro', region: 'Ashanti', leader: 'Rev. Grace Twumasi', branchIds: ['branch-5', 'branch-6'] },
];

export interface BranchTransferRecord {
  id: string;
  member: string;
  fromBranch: string;
  toBranch: string;
  reason: string;
  date: string;
  status: 'Completed' | 'Pending';
}

export const INITIAL_TRANSFERS: BranchTransferRecord[] = [
  { id: 'tr-1', member: 'Ama Owusu', fromBranch: 'Branch 1', toBranch: 'Ahodwo (Main)', reason: 'Work relocation', date: '10 Dec 2027', status: 'Completed' },
  { id: 'tr-2', member: 'Yaw Boakye', fromBranch: 'Branch 2', toBranch: 'Branch 7', reason: 'Moved residence', date: '04 Dec 2027', status: 'Completed' },
  { id: 'tr-3', member: 'Akosua Darko', fromBranch: 'Branch 4', toBranch: 'Branch 3', reason: 'Family request', date: '22 Nov 2027', status: 'Pending' },
];

export interface BranchModuleRule {
  id: string;
  module: string;
  enabled: boolean;
  shareWithMain: boolean;
}

export const INITIAL_MODULE_RULES: BranchModuleRule[] = [
  { id: 'mr-1', module: 'People & membership', enabled: true, shareWithMain: true },
  { id: 'mr-2', module: 'Visitors & follow up', enabled: true, shareWithMain: true },
  { id: 'mr-3', module: 'Attendance', enabled: true, shareWithMain: true },
  { id: 'mr-4', module: 'Finance & giving', enabled: true, shareWithMain: true },
  { id: 'mr-5', module: 'Prayer & pastoral care', enabled: true, shareWithMain: false },
  { id: 'mr-6', module: 'Communication (SMS)', enabled: true, shareWithMain: false },
];
