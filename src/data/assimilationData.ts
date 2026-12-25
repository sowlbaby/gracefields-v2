import { BRANCH_REGISTRY } from '../settings/branches';
export type AssimStageId =
  | 'first'
  | 'regular'
  | 'nmc'
  | 'encounter'
  | 'passout'
  | 'member'
  | 'dept'
  | 'threshing';

export type AssimRoleId =
  | 'general-overseer'
  | 'resident-pastor'
  | 'outreach-lead'
  | 'outreach-member'
  | 'akwaaba-usher'
  | 'sherfields'
  | 'protons'
  | 'member';

export interface AssimStageConfig {
  id: AssimStageId;
  label: string;
  shortLabel: string;
  color: string;
  tintBg: string;
  tintText: string;
  owner: string;
  stallLimitDays: number;
  completionRule: string;
  toConfirm?: boolean;
  icon:
    | 'UserPlus'
    | 'Repeat'
    | 'BookOpen'
    | 'Sparkles'
    | 'Award'
    | 'ShieldCheck'
    | 'Layers'
    | 'Sprout';
}

export const ASSIM_STAGES: AssimStageConfig[] = [
  {
    id: 'first',
    label: 'First time visitor',
    shortLabel: 'First visit',
    color: '#F0A23B',
    tintBg: 'bg-[#F0A23B]/14',
    tintText: 'text-[#9A5B06]',
    owner: 'Akwaaba / Outreach',
    stallLimitDays: 7,
    completionRule: 'Welcome SMS & contact attempt',
    icon: 'UserPlus',
  },
  {
    id: 'regular',
    label: 'Regular visitor',
    shortLabel: 'Regular',
    color: '#2B4373',
    tintBg: 'bg-[#2B4373]/12',
    tintText: 'text-[#2B4373]',
    owner: 'Outreach',
    stallLimitDays: 28,
    completionRule: '3 visits in 8 weeks',
    toConfirm: true,
    icon: 'Repeat',
  },
  {
    id: 'nmc',
    label: 'New Members Class',
    shortLabel: 'NMC',
    color: '#5B8DEF',
    tintBg: 'bg-[#5B8DEF]/14',
    tintText: 'text-[#2250A8]',
    owner: 'Sherfields',
    stallLimitDays: 45,
    completionRule: '5 of 7 weekly lessons',
    toConfirm: true,
    icon: 'BookOpen',
  },
  {
    id: 'encounter',
    label: 'Encounter',
    shortLabel: 'Encounter',
    color: '#8A5CF6',
    tintBg: 'bg-[#8A5CF6]/14',
    tintText: 'text-[#5B21B6]',
    owner: 'Pastors & Ministers',
    stallLimitDays: 30,
    completionRule: 'Attend Encounter session',
    icon: 'Sparkles',
  },
  {
    id: 'passout',
    label: 'Passing out',
    shortLabel: 'Passing out',
    color: '#3BA776',
    tintBg: 'bg-[#3BA776]/14',
    tintText: 'text-[#1F6B4A]',
    owner: 'Sherfields / Pastor',
    stallLimitDays: 14,
    completionRule: 'Ceremony & pastor approval',
    icon: 'Award',
  },
  {
    id: 'member',
    label: 'Member',
    shortLabel: 'Member',
    color: '#1B2A4E',
    tintBg: 'bg-[#1B2A4E]/12',
    tintText: 'text-[#1B2A4E]',
    owner: 'Church Admin',
    stallLimitDays: 21,
    completionRule: 'Membership ID issued',
    icon: 'ShieldCheck',
  },
  {
    id: 'dept',
    label: 'Department joined',
    shortLabel: 'Department',
    color: '#0EA5A4',
    tintBg: 'bg-[#0EA5A4]/14',
    tintText: 'text-[#0F766E]',
    owner: 'Protons & Assimilation',
    stallLimitDays: 21,
    completionRule: 'Placed in 1 department',
    icon: 'Layers',
  },
  {
    id: 'threshing',
    label: 'Threshingfield',
    shortLabel: 'Threshingfield',
    color: '#A6CE39',
    tintBg: 'bg-[#F1F8E0]',
    tintText: 'text-[#3F5D0A]',
    owner: 'Protons & Assimilation',
    stallLimitDays: 60,
    completionRule: '5 of 6 weekly lessons',
    icon: 'Sprout',
  },
];

export const ASSIM_STAGE_MAP: Record<AssimStageId, AssimStageConfig> =
  ASSIM_STAGES.reduce(
    (acc, s) => {
      acc[s.id] = s;
      return acc;
    },
    {} as Record<AssimStageId, AssimStageConfig>
  );

export interface AssimRoleOption {
  id: AssimRoleId;
  label: string;
  persona: string;
  focus: string;
  canApproveExceptions?: boolean;
}

export const ASSIM_ROLES: AssimRoleOption[] = [
  { id: 'general-overseer', label: 'General Overseer', persona: 'Rev. Kwabena Asante', focus: 'All branches & exceptions', canApproveExceptions: true },
  { id: 'resident-pastor', label: 'Resident Pastor', persona: 'Rev. Daniel Mensah', focus: 'Overview, approvals & escalations' },
  { id: 'outreach-lead', label: 'Outreach lead', persona: 'Efua Mensah', focus: 'Team board & overdue items' },
  { id: 'outreach-member', label: 'Outreach member', persona: 'Kofi Boateng', focus: 'Assigned visitors & follow-up' },
  { id: 'akwaaba-usher', label: 'Akwaaba usher', persona: 'Gifty Mensah', focus: 'Mobile visitor capture' },
  { id: 'sherfields', label: 'Sherfields coordinator', persona: 'Abena Osei', focus: 'NMC, Encounter & passing out' },
  { id: 'protons', label: 'Protons & Assimilation', persona: 'Yaw Boakye', focus: 'Departments & Threshingfield' },
  { id: 'member', label: 'Member (portal)', persona: 'Kwame Mensah', focus: 'Personal class progress' },
];

export interface AssimPersonCard {
  id: string;
  name: string;
  initials: string;
  branch: string;
  locality: string;
  phone: string;
  stage: AssimStageId;
  daysInStage: number;
  assignedTo: string;
  assignedInitials: string;
  cohort?: string;
  progressDone: number;
  progressTotal: number;
  progressLabel: string;
  exceptionRequested?: boolean;
  automationChip?: string;
  missingRequirement?: string;
  /** Days before stalled for this person's stage and branch, from Settings. */
  stallLimit?: number;
}

export const ASSIM_BRANCHES = ['All branches', ...BRANCH_REGISTRY.map((b) => b.name)];

export const ASSIM_COHORTS = [
  'All cohorts',
  'NMC Jan 2027 · Ahodwo',
  'NMC Jan 2027 · Branch 1',
  'Threshingfield Q1 2027',
];

export const INITIAL_ASSIM_PEOPLE: AssimPersonCard[] = [
  // First time visitors
  { id: 'p1', name: 'Daniel Ofori', initials: 'DO', branch: 'Ahodwo (Main)', locality: 'Nhyiaeso', phone: '024 412 1001', stage: 'first', daysInStage: 2, assignedTo: 'Kofi Boateng', assignedInitials: 'KB', progressDone: 1, progressTotal: 3, progressLabel: '1/3 visits', automationChip: 'Welcome SMS sent' },
  { id: 'p2', name: 'Kwame Mensah', initials: 'KM', branch: 'Branch 2', locality: 'Asokwa', phone: '024 510 2203', stage: 'first', daysInStage: 11, assignedTo: 'Efua Mensah', assignedInitials: 'EM', progressDone: 1, progressTotal: 3, progressLabel: '1/3 visits', automationChip: 'Escalated to Lead', missingRequirement: 'Needs 2 more visits within 8 weeks' },
  { id: 'p3', name: 'Ama Serwaa', initials: 'AS', branch: 'Branch 1', locality: 'Santasi', phone: '054 218 4412', stage: 'first', daysInStage: 1, assignedTo: 'Kofi Boateng', assignedInitials: 'KB', progressDone: 1, progressTotal: 3, progressLabel: '1/3 visits', automationChip: 'Due in 48h', missingRequirement: 'Needs 2 more visits within 8 weeks' },
  { id: 'p4', name: 'Joseph Agyei', initials: 'JA', branch: 'Ahodwo (Main)', locality: 'Ahodwo', phone: '020 331 9910', stage: 'first', daysInStage: 9, assignedTo: 'Grace Twum', assignedInitials: 'GT', progressDone: 2, progressTotal: 3, progressLabel: '2/3 visits', automationChip: 'Follow-up overdue', missingRequirement: 'Needs 1 more visit within 8 weeks' },
  // Regular visitors
  { id: 'p5', name: 'Maame Yaa Asante', initials: 'MY', branch: 'Ahodwo (Main)', locality: 'Kwadaso', phone: '024 881 2201', stage: 'regular', daysInStage: 9, assignedTo: 'Efua Mensah', assignedInitials: 'EM', progressDone: 3, progressTotal: 3, progressLabel: '3/3 visits', automationChip: 'Offer NMC' },
  { id: 'p6', name: 'Mercy Frimpong', initials: 'MF', branch: 'Branch 1', locality: 'Santasi', phone: '055 901 3340', stage: 'regular', daysInStage: 34, assignedTo: 'Kofi Boateng', assignedInitials: 'KB', progressDone: 3, progressTotal: 3, progressLabel: '3/3 visits', automationChip: 'Stalled alert', missingRequirement: 'Not yet enrolled in NMC cohort' },
  { id: 'p7', name: 'Kojo Boateng', initials: 'KB', branch: 'Branch 3', locality: 'Bantama', phone: '027 440 1208', stage: 'regular', daysInStage: 14, assignedTo: 'Grace Twum', assignedInitials: 'GT', progressDone: 3, progressTotal: 3, progressLabel: '3/3 visits' },
  // New Members Class
  { id: 'p8', name: 'Samuel Adjei', initials: 'SA', branch: 'Ahodwo (Main)', locality: 'Ahodwo', phone: '024 619 7721', stage: 'nmc', daysInStage: 21, assignedTo: 'Abena Osei', assignedInitials: 'AO', cohort: 'NMC Jan 2027 · Ahodwo', progressDone: 4, progressTotal: 7, progressLabel: '4/7 lessons', automationChip: 'Lesson reminder', missingRequirement: 'Minimum 5 of 7 NMC lessons required' },
  { id: 'p9', name: 'Grace Addo', initials: 'GA', branch: 'Ahodwo (Main)', locality: 'Nhyiaeso', phone: '054 882 1190', stage: 'nmc', daysInStage: 49, assignedTo: 'Abena Osei', assignedInitials: 'AO', cohort: 'NMC Jan 2027 · Ahodwo', progressDone: 2, progressTotal: 7, progressLabel: '2/7 lessons', automationChip: 'Stalled alert', missingRequirement: '3 more NMC lessons required (2/7)' },
  { id: 'p10', name: 'Priscilla Osei', initials: 'PO', branch: 'Branch 1', locality: 'Santasi', phone: '024 300 4412', stage: 'nmc', daysInStage: 28, assignedTo: 'Abena Osei', assignedInitials: 'AO', cohort: 'NMC Jan 2027 · Branch 1', progressDone: 5, progressTotal: 7, progressLabel: '5/7 lessons' },
  { id: 'p11', name: 'Emmanuel Kusi', initials: 'EK', branch: 'Branch 2', locality: 'Atonsu', phone: '020 778 2145', stage: 'nmc', daysInStage: 18, assignedTo: 'Abena Osei', assignedInitials: 'AO', cohort: 'NMC Jan 2027 · Ahodwo', progressDone: 3, progressTotal: 7, progressLabel: '3/7 lessons', missingRequirement: 'Minimum 5 of 7 NMC lessons required' },
  // Encounter
  { id: 'p12', name: 'Rebecca Boateng', initials: 'RB', branch: 'Branch 1', locality: 'Santasi', phone: '024 912 6640', stage: 'encounter', daysInStage: 8, assignedTo: 'Rev. Daniel Mensah', assignedInitials: 'DM', cohort: 'NMC Jan 2027 · Branch 1', progressDone: 1, progressTotal: 1, progressLabel: 'Scheduled' },
  { id: 'p13', name: 'Isaac Owusu', initials: 'IO', branch: 'Ahodwo (Main)', locality: 'Kwadaso', phone: '055 219 0041', stage: 'encounter', daysInStage: 35, assignedTo: 'Rev. Daniel Mensah', assignedInitials: 'DM', cohort: 'NMC Jan 2027 · Ahodwo', progressDone: 0, progressTotal: 1, progressLabel: 'Missed', missingRequirement: 'Encounter session not attended' },
  // Passing out
  { id: 'p14', name: 'Abena Serwaa', initials: 'AS', branch: 'Ahodwo (Main)', locality: 'Nhyiaeso', phone: '024 551 0082', stage: 'passout', daysInStage: 4, assignedTo: 'Abena Osei', assignedInitials: 'AO', cohort: 'NMC Jan 2027 · Ahodwo', progressDone: 2, progressTotal: 2, progressLabel: 'Checks OK', automationChip: 'Approval pending' },
  { id: 'p15', name: 'Michael Darko', initials: 'MD', branch: 'Branch 3', locality: 'Bantama', phone: '024 612 9088', stage: 'passout', daysInStage: 6, assignedTo: 'Abena Osei', assignedInitials: 'AO', cohort: 'NMC Jan 2027 · Branch 1', progressDone: 2, progressTotal: 2, progressLabel: 'Checks OK' },
  // Member
  { id: 'p16', name: 'Akosua Frimpong', initials: 'AF', branch: 'Ahodwo (Main)', locality: 'Ahodwo', phone: '024 771 3309', stage: 'member', daysInStage: 5, assignedTo: 'Yaw Boakye', assignedInitials: 'YB', progressDone: 1, progressTotal: 1, progressLabel: 'GFC/2027/0041', automationChip: 'Place in dept' },
  { id: 'p17', name: 'Stephen Amoah', initials: 'SA', branch: 'Branch 4', locality: 'Atonsu', phone: '054 662 1180', stage: 'member', daysInStage: 24, assignedTo: 'Yaw Boakye', assignedInitials: 'YB', progressDone: 1, progressTotal: 1, progressLabel: 'GFC/2027/0038', automationChip: 'Stalled alert', missingRequirement: 'Select a department before Threshingfield' },
  // Department joined
  { id: 'p18', name: 'Kofi Agyemang', initials: 'KA', branch: 'Branch 2', locality: 'Asokwa', phone: '024 331 5520', stage: 'dept', daysInStage: 12, assignedTo: 'Yaw Boakye', assignedInitials: 'YB', progressDone: 1, progressTotal: 1, progressLabel: 'Akwaaba' },
  { id: 'p19', name: 'Linda Owusu', initials: 'LO', branch: 'Ahodwo (Main)', locality: 'Kwadaso', phone: '020 441 8812', stage: 'dept', daysInStage: 25, assignedTo: 'Yaw Boakye', assignedInitials: 'YB', progressDone: 1, progressTotal: 1, progressLabel: 'Choir', automationChip: 'Stalled alert' },
  // Threshingfield
  { id: 'p20', name: 'Yaw Boakye', initials: 'YB', branch: 'Branch 1', locality: 'Santasi', phone: '024 990 1123', stage: 'threshing', daysInStage: 18, assignedTo: 'Yaw Boakye', assignedInitials: 'YB', cohort: 'Threshingfield Q1 2027', progressDone: 4, progressTotal: 6, progressLabel: '4/6 lessons' },
  { id: 'p21', name: 'Naomi Yeboah', initials: 'NY', branch: 'Ahodwo (Main)', locality: 'Nhyiaeso', phone: '055 771 4201', stage: 'threshing', daysInStage: 29, assignedTo: 'Yaw Boakye', assignedInitials: 'YB', cohort: 'Threshingfield Q1 2027', progressDone: 5, progressTotal: 6, progressLabel: '5/6 lessons' },
];

export interface FunnelStageMetric {
  stageId: AssimStageId;
  count: number;
  conversionPct: number | null;
}

export const FUNNEL_METRICS_BY_PERIOD: Record<
  'month' | 'quarter' | 'year',
  {
    kpis: {
      firstTime: number;
      firstTrend: string;
      regular: number;
      regularTrend: string;
      inNmc: number;
      nmcTrend: string;
      passedOut: number;
      passedTrend: string;
    };
    funnel: FunnelStageMetric[];
  }
> = {
  month: {
    kpis: {
      firstTime: 78,
      firstTrend: '+12%',
      regular: 29,
      regularTrend: '+6%',
      inNmc: 38,
      nmcTrend: '+9%',
      passedOut: 11,
      passedTrend: '+4%',
    },
    funnel: [
      { stageId: 'first', count: 78, conversionPct: null },
      { stageId: 'regular', count: 29, conversionPct: 37 },
      { stageId: 'nmc', count: 19, conversionPct: 66 },
      { stageId: 'encounter', count: 14, conversionPct: 74 },
      { stageId: 'passout', count: 12, conversionPct: 86 },
      { stageId: 'member', count: 11, conversionPct: 92 },
      { stageId: 'dept', count: 9, conversionPct: 82 },
      { stageId: 'threshing', count: 7, conversionPct: 78 },
    ],
  },
  quarter: {
    kpis: {
      firstTime: 215,
      firstTrend: '+14%',
      regular: 64,
      regularTrend: '+8%',
      inNmc: 38,
      nmcTrend: '+11%',
      passedOut: 22,
      passedTrend: '+6%',
    },
    funnel: [
      { stageId: 'first', count: 215, conversionPct: null },
      { stageId: 'regular', count: 64, conversionPct: 30 },
      { stageId: 'nmc', count: 38, conversionPct: 59 },
      { stageId: 'encounter', count: 28, conversionPct: 74 },
      { stageId: 'passout', count: 24, conversionPct: 86 },
      { stageId: 'member', count: 22, conversionPct: 92 },
      { stageId: 'dept', count: 18, conversionPct: 82 },
      { stageId: 'threshing', count: 14, conversionPct: 78 },
    ],
  },
  year: {
    kpis: {
      firstTime: 842,
      firstTrend: '+19%',
      regular: 274,
      regularTrend: '+15%',
      inNmc: 162,
      nmcTrend: '+12%',
      passedOut: 98,
      passedTrend: '+17%',
    },
    funnel: [
      { stageId: 'first', count: 842, conversionPct: null },
      { stageId: 'regular', count: 274, conversionPct: 33 },
      { stageId: 'nmc', count: 162, conversionPct: 59 },
      { stageId: 'encounter', count: 118, conversionPct: 73 },
      { stageId: 'passout', count: 104, conversionPct: 88 },
      { stageId: 'member', count: 98, conversionPct: 94 },
      { stageId: 'dept', count: 81, conversionPct: 83 },
      { stageId: 'threshing', count: 63, conversionPct: 78 },
    ],
  },
};

export interface UpcomingItem {
  id: string;
  stageId: AssimStageId;
  title: string;
  branch: string;
  dateLabel: string;
  meta: string;
}

export const UPCOMING_SCHEDULE: UpcomingItem[] = [
  { id: 'up1', stageId: 'nmc', title: 'NMC Lesson 5 · Spiritual Gifts', branch: 'Ahodwo (Main)', dateLabel: 'Sun 14 Dec', meta: '11:00 · Hall B' },
  { id: 'up2', stageId: 'encounter', title: 'Encounter Weekend Session', branch: 'All branches', dateLabel: 'Sat 20 Dec', meta: '09:00 · Main Auditorium' },
  { id: 'up3', stageId: 'passout', title: 'Passing Out Ceremony', branch: 'Ahodwo (Main)', dateLabel: 'Sun 28 Dec', meta: '08:30 · Multiplied Grace' },
  { id: 'up4', stageId: 'threshing', title: 'Threshingfield Lesson 6 · Serving', branch: 'Branch 1', dateLabel: 'Thu 18 Dec', meta: '18:00 · Zoom & Campus' },
];

export interface BranchComparisonRow {
  branch: string;
  visitors: number;
  conversionPct: number;
  avgDays: number;
  followUpOnTimePct: number;
}

export const BRANCH_COMPARISON: BranchComparisonRow[] = [
  { branch: 'Ahodwo (Main)', visitors: 74, conversionPct: 34, avgDays: 68, followUpOnTimePct: 94 },
  { branch: 'Branch 1', visitors: 28, conversionPct: 31, avgDays: 72, followUpOnTimePct: 91 },
  { branch: 'Branch 2', visitors: 24, conversionPct: 27, avgDays: 79, followUpOnTimePct: 84 },
  { branch: 'Branch 3', visitors: 21, conversionPct: 29, avgDays: 74, followUpOnTimePct: 88 },
  { branch: 'Branch 4', visitors: 17, conversionPct: 24, avgDays: 83, followUpOnTimePct: 79 },
  { branch: 'Branch 5', visitors: 15, conversionPct: 26, avgDays: 77, followUpOnTimePct: 86 },
  { branch: 'Branch 6', visitors: 14, conversionPct: 21, avgDays: 88, followUpOnTimePct: 76 },
  { branch: 'Branch 7', visitors: 12, conversionPct: 25, avgDays: 81, followUpOnTimePct: 82 },
  { branch: 'Branch 8', visitors: 10, conversionPct: 20, avgDays: 91, followUpOnTimePct: 74 },
];
