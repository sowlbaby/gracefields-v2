export interface GroupPerformanceItem {
  id: string;
  name: string;
  category: string;
  attendance: number;
  capacity: number;
  branchId: string;
}

export const TOP_GROUPS: GroupPerformanceItem[] = [
  { id: 'grp-1', name: 'Praise & Worship', category: 'Choir', attendance: 64, capacity: 70, branchId: 'ahodwo' },
  { id: 'grp-2', name: 'Ushers & Akwaaba', category: 'Hospitality', attendance: 52, capacity: 60, branchId: 'ahodwo' },
  { id: 'grp-3', name: 'Youth Fellowship', category: 'Ministry', attendance: 88, capacity: 110, branchId: 'all' },
  { id: 'grp-4', name: 'Media & Production', category: 'Tech', attendance: 29, capacity: 32, branchId: 'ahodwo' },
  { id: 'grp-5', name: 'Children Ministry', category: 'Kids', attendance: 41, capacity: 50, branchId: 'branch-1' },
];

export const HOMECELLS_SUMMARY = {
  totalCells: 28,
  meetingsHeld: 23,
  meetingsExpected: 28,
  avgAttendance: 14,
};

export interface VolunteerTeamRow {
  id: string;
  team: string;
  assigned: number;
  needed: number;
  members: string[];
  gap?: boolean;
}

export const SUNDAY_VOLUNTEERS: VolunteerTeamRow[] = [
  { id: 'vt-1', team: 'Ushers', assigned: 12, needed: 12, members: ['AO', 'YB', 'AF', 'KM'] },
  { id: 'vt-2', team: 'Media', assigned: 5, needed: 6, members: ['EN', 'KB', 'NO'], gap: true },
  { id: 'vt-3', team: 'Protocol', assigned: 8, needed: 8, members: ['DM', 'SO', 'ED', 'OB'] },
  { id: 'vt-4', team: 'Choir', assigned: 18, needed: 18, members: ['EO', 'AM', 'PS', 'EF'] },
  { id: 'vt-5', team: 'Children', assigned: 6, needed: 9, members: ['MY', 'AS', 'GT'], gap: true },
];

export interface GivingSlicePercent {
  name: string;
  pct: number;
  color: string;
}

export const GIVING_PERCENT_BREAKDOWN: GivingSlicePercent[] = [
  { name: 'Tithes', pct: 43, color: '#A6CE39' },
  { name: 'General offerings', pct: 28, color: '#FFFFFF' },
  { name: 'Thanksgiving', pct: 12, color: '#6E8DC4' },
  { name: 'Missions', pct: 8, color: '#C6E07B' },
  { name: 'Others', pct: 9, color: '#94A9CE' },
];

export interface CampaignItem {
  id: string;
  title: string;
  raised: number;
  target: number;
  color: string;
}

export const PLEDGES_CAMPAIGNS: CampaignItem[] = [
  { id: 'cmp-1', title: 'Building fund', raised: 342500, target: 500000, color: '#A6CE39' },
  { id: 'cmp-2', title: 'Gospel 360 Missions', raised: 68400, target: 100000, color: '#1B2A4E' },
  { id: 'cmp-3', title: 'Sound & LED upgrade', raised: 41200, target: 60000, color: '#3BA776' },
];

export interface PrayerPublicItem {
  id: string;
  requester: string;
  category: string;
  excerpt: string;
  date: string;
}

export const PRAYER_SUMMARY = {
  newThisWeek: 19,
  privateCount: 7,
  categories: [
    { label: 'Health', count: 6 },
    { label: 'Family', count: 5 },
    { label: 'Finance', count: 4 },
    { label: 'Career', count: 4 },
  ],
  latestPublic: [
    { id: 'pr-1', requester: 'Ama Owusu', category: 'Health', excerpt: 'Strength & recovery for mother', date: 'Today' },
    { id: 'pr-2', requester: 'Kofi Boateng', category: 'Career', excerpt: 'Guidance on new job transition', date: 'Yesterday' },
    { id: 'pr-3', requester: 'Adwoa Mensah', category: 'Family', excerpt: 'Thanksgiving & peace at home', date: 'Sun 20 Dec' },
  ] as PrayerPublicItem[],
};

export const PASTORAL_CARE_CASES = [
  { label: 'Hospital visit', count: 4, bg: 'bg-[#E5534B]/12', text: 'text-[#B42318]' },
  { label: 'Bereavement', count: 2, bg: 'bg-[#1B2A4E]/10', text: 'text-[#1B2A4E]' },
  { label: 'Counselling', count: 6, bg: 'bg-[#2B4373]/12', text: 'text-[#2B4373]' },
  { label: 'Welfare', count: 5, bg: 'bg-[#F0A23B]/16', text: 'text-[#945B12]' },
];

export const MESSAGES_SUMMARY = {
  smsCredits: 420,
  lowThreshold: 500,
  sentThisMonth: 3840,
  nextScheduled: 'Watch Night · 30 Dec',
};

export const CHURCH_ANNOUNCEMENTS = [
  { id: 'an-1', title: 'Christmas Service 8:30 AM', date: '25 Dec', scope: 'All branches' },
  { id: 'an-2', title: 'Charis Watch Night 8 PM', date: '31 Dec', scope: 'All branches' },
  { id: 'an-3', title: 'New Year Service 9:00 AM', date: '01 Jan', scope: 'All branches' },
];

export const DATA_QUALITY_ITEMS = [
  { id: 'dq-1', label: 'Missing phone numbers', count: 38, severity: 'warning' as const },
  { id: 'dq-2', label: 'Possible duplicates', count: 14, severity: 'danger' as const },
  { id: 'dq-3', label: 'Missing birth dates', count: 92, severity: 'neutral' as const },
  { id: 'dq-4', label: 'Unassigned Homecells', count: 27, severity: 'warning' as const },
];
