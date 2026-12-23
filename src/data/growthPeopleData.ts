export interface GrowthFunnelStage {
  id: string;
  label: string;
  shortLabel: string;
  count: number;
  stalled: number;
  path: string;
  barColor: string;
}

export const GROWTH_FUNNEL_BASE: GrowthFunnelStage[] = [
  { id: 'first', label: 'First time visitor', shortLabel: 'First time', count: 215, stalled: 4, path: '/visitors', barColor: '#1B2A4E' },
  { id: 'regular', label: 'Regular visitor', shortLabel: 'Regular', count: 148, stalled: 3, path: '/visitors', barColor: '#243866' },
  { id: 'nmc', label: 'New Members Class', shortLabel: 'NMC (7 wks)', count: 102, stalled: 2, path: '/assimilation', barColor: '#2B4373' },
  { id: 'encounter', label: 'Encounter', shortLabel: 'Encounter', count: 79, stalled: 1, path: '/assimilation', barColor: '#3C5B96' },
  { id: 'passout', label: 'Passed out', shortLabel: 'Passed out', count: 65, stalled: 1, path: '/assimilation', barColor: '#5B8E3D' },
  { id: 'dept', label: 'Department', shortLabel: 'Department', count: 52, stalled: 2, path: '/groups', barColor: '#7FA51F' },
  { id: 'threshing', label: 'Threshingfield', shortLabel: 'Threshingfield', count: 38, stalled: 1, path: '/assimilation', barColor: '#A6CE39' },
];

export interface ActivitySlice {
  name: string;
  share: number;
  color: string;
}

export const ACTIVITY_STATUS_SLICES: ActivitySlice[] = [
  { name: 'Active', share: 0.74, color: '#3BA776' },
  { name: 'Irregular', share: 0.13, color: '#F0A23B' },
  { name: 'Inactive', share: 0.09, color: '#E5534B' },
  { name: 'New', share: 0.04, color: '#2B4373' },
];

export interface AbsenteeRow {
  id: string;
  name: string;
  initials: string;
  branchId: string;
  branchLabel: string;
  weeksMissed: number;
  assignedTo: string;
}

export const CONSECUTIVE_ABSENTEES: AbsenteeRow[] = [
  { id: 'ab-1', name: 'Kwame Mensah', initials: 'KM', branchId: 'ahodwo', branchLabel: 'Ahodwo (Main)', weeksMissed: 4, assignedTo: 'Rev. Daniel Mensah' },
  { id: 'ab-2', name: 'Akosua Darko', initials: 'AD', branchId: 'branch-4', branchLabel: 'Branch 4', weeksMissed: 3, assignedTo: 'Efua Mensah' },
  { id: 'ab-3', name: 'Kofi Agyemang', initials: 'KA', branchId: 'branch-2', branchLabel: 'Branch 2', weeksMissed: 3, assignedTo: 'Rev. Isaac Boateng' },
  { id: 'ab-4', name: 'Abena Serwaa', initials: 'AS', branchId: 'branch-1', branchLabel: 'Branch 1', weeksMissed: 2, assignedTo: 'Yaw Adjei' },
  { id: 'ab-5', name: 'Kojo Owusu', initials: 'KO', branchId: 'ahodwo', branchLabel: 'Ahodwo (Main)', weeksMissed: 2, assignedTo: 'Abena Osei' },
];

export interface AgeGroupStat {
  label: string;
  pct: number;
  color: string;
}

export const AGE_GROUP_STATS: AgeGroupStat[] = [
  { label: 'Children', pct: 13, color: '#A6CE39' },
  { label: 'Youth', pct: 18, color: '#2B4373' },
  { label: 'Young adults', pct: 26, color: '#1B2A4E' },
  { label: 'Adults', pct: 32, color: '#3BA776' },
  { label: 'Seniors', pct: 11, color: '#8A919A' },
];

export interface RecentlyJoinedMember {
  id: string;
  name: string;
  initials: string;
  branchId: string;
  branchLabel: string;
  joinedDate: string;
  dept: string;
}

export const RECENTLY_JOINED: RecentlyJoinedMember[] = [
  { id: 'rj-1', name: 'Maame Yaa Asante', initials: 'MY', branchId: 'ahodwo', branchLabel: 'Ahodwo (Main)', joinedDate: '20 Dec', dept: 'Choir' },
  { id: 'rj-2', name: 'Yaw Boakye', initials: 'YB', branchId: 'branch-1', branchLabel: 'Branch 1', joinedDate: '18 Dec', dept: 'Ushers' },
  { id: 'rj-3', name: 'Esi Nyarko', initials: 'EN', branchId: 'ahodwo', branchLabel: 'Ahodwo (Main)', joinedDate: '15 Dec', dept: 'Media' },
  { id: 'rj-4', name: 'Kwesi Boateng', initials: 'KB', branchId: 'branch-2', branchLabel: 'Branch 2', joinedDate: '13 Dec', dept: 'Akwaaba' },
  { id: 'rj-5', name: 'Adwoa Mensah', initials: 'AM', branchId: 'branch-3', branchLabel: 'Branch 3', joinedDate: '10 Dec', dept: 'Children' },
  { id: 'rj-6', name: 'Nana Osei', initials: 'NO', branchId: 'branch-5', branchLabel: 'Branch 5', joinedDate: '06 Dec', dept: 'Protocol' },
];
