import { AssimStageId } from './assimilationData';

export type FollowUpMethod = 'Call' | 'WhatsApp' | 'Home visit' | 'In church';

export type FollowUpOutcome =
  | 'Reached'
  | 'Not reachable'
  | 'Wrong number'
  | 'Prayer needed'
  | 'Interested in membership'
  | 'Attends another church'
  | 'Not interested'
  | 'Enrolled';

export type FollowUpColumnId =
  | 'new'
  | 'contacted'
  | 'in-progress'
  | 'overdue'
  | 'closed';

export type EscalationLevel = 'assignee' | 'team-lead' | 'resident-pastor';

export interface FollowUpAttempt {
  slot: 1 | 2 | 3;
  date: string;
  method: FollowUpMethod;
  outcome: FollowUpOutcome;
  note: string;
}

export interface FollowUpTask {
  id: string;
  personId: string;
  name: string;
  initials: string;
  phone: string;
  branch: string;
  locality: string;
  stage: AssimStageId;
  assignedTo: string;
  assignedInitials: string;
  dueLabel: string;
  isOverdue: boolean;
  column: FollowUpColumnId;
  escalation: EscalationLevel;
  attempts: FollowUpAttempt[];
  homecellHandedOff?: boolean;
  closedOutcome?: FollowUpOutcome;
}

export const FOLLOW_UP_METHODS: FollowUpMethod[] = [
  'Call',
  'WhatsApp',
  'Home visit',
  'In church',
];

export const FOLLOW_UP_OUTCOMES: FollowUpOutcome[] = [
  'Reached',
  'Not reachable',
  'Wrong number',
  'Prayer needed',
  'Interested in membership',
  'Attends another church',
  'Not interested',
  'Enrolled',
];

export const LEAD_BOARD_COLUMNS: {
  id: FollowUpColumnId;
  label: string;
  color: string;
}[] = [
  { id: 'new', label: 'New', color: '#5B8DEF' },
  { id: 'contacted', label: 'Contacted', color: '#2B4373' },
  { id: 'in-progress', label: 'In progress', color: '#F0A23B' },
  { id: 'overdue', label: 'Overdue', color: '#E5534B' },
  { id: 'closed', label: 'Closed', color: '#3BA776' },
];

export const ESCALATION_META: Record<
  EscalationLevel,
  { label: string; bg: string; text: string }
> = {
  assignee: {
    label: 'Assignee',
    bg: 'bg-[#E8ECF5]',
    text: 'text-[#2B4373]',
  },
  'team-lead': {
    label: 'Team lead',
    bg: 'bg-[#F0A23B]/18',
    text: 'text-[#9A5B06]',
  },
  'resident-pastor': {
    label: 'Resident Pastor',
    bg: 'bg-[#E5534B]/14',
    text: 'text-[#B42318]',
  },
};

export const HOMECELL_BY_LOCALITY: Record<
  string,
  { cellName: string; leader: string; phone: string }
> = {
  Ahodwo: { cellName: 'Ahodwo Grace Cell', leader: 'Elder Kwadwo Mensah', phone: '024 301 1120' },
  Nhyiaeso: { cellName: 'Nhyiaeso Peace Cell', leader: 'Deacon Emmanuel Owusu', phone: '024 882 4012' },
  Asokwa: { cellName: 'Asokwa Joy Cell', leader: 'Comfort Mensah', phone: '054 211 9830' },
  Santasi: { cellName: 'Santasi Faith Cell', leader: 'Patrick Agyei', phone: '020 441 7760' },
  Kwadaso: { cellName: 'Kwadaso Hope Cell', leader: 'Eunice Asamoah', phone: '024 778 3319' },
  Bantama: { cellName: 'Bantama Victory Cell', leader: 'Francis Boateng', phone: '055 901 6642' },
  Atonsu: { cellName: 'Atonsu Unity Cell', leader: 'Beatrice Addo', phone: '024 619 5504' },
};

export const OUTREACH_TEAM = [
  { name: 'Kofi Boateng', initials: 'KB' },
  { name: 'Efua Mensah', initials: 'EM' },
  { name: 'Grace Twum', initials: 'GT' },
  { name: 'Samuel Osei', initials: 'SO' },
];

export function canCloseTask(task: FollowUpTask): {
  allowed: boolean;
  reason: string;
} {
  const outcomes = task.attempts.map((a) => a.outcome);
  if (outcomes.includes('Enrolled')) {
    return { allowed: true, reason: 'Enrolled outcome logged' };
  }
  if (outcomes.includes('Attends another church')) {
    return { allowed: true, reason: 'Attends elsewhere' };
  }
  if (outcomes.includes('Not interested')) {
    return { allowed: true, reason: 'Not interested' };
  }
  const unreachableCount = task.attempts.filter(
    (a) => a.outcome === 'Not reachable' || a.outcome === 'Wrong number'
  ).length;
  if (task.attempts.length >= 3 && unreachableCount >= 3) {
    return { allowed: true, reason: 'Unreachable after 3 attempts' };
  }
  return {
    allowed: false,
    reason: 'Needs Enrolled, Attends elsewhere, Not interested, or 3 unreachable attempts',
  };
}

export const INITIAL_FOLLOW_UP_TASKS: FollowUpTask[] = [
  {
    id: 'fu1',
    personId: 'p1',
    name: 'Daniel Ofori',
    initials: 'DO',
    phone: '024 412 1001',
    branch: 'Ahodwo (Main)',
    locality: 'Nhyiaeso',
    stage: 'first',
    assignedTo: 'Kofi Boateng',
    assignedInitials: 'KB',
    dueLabel: 'Due in 5h',
    isOverdue: false,
    column: 'new',
    escalation: 'assignee',
    attempts: [],
  },
  {
    id: 'fu2',
    personId: 'p3',
    name: 'Ama Serwaa',
    initials: 'AS',
    phone: '054 218 4412',
    branch: 'Branch 1',
    locality: 'Santasi',
    stage: 'first',
    assignedTo: 'Kofi Boateng',
    assignedInitials: 'KB',
    dueLabel: 'Due in 19h',
    isOverdue: false,
    column: 'contacted',
    escalation: 'assignee',
    attempts: [
      {
        slot: 1,
        date: '14 Dec',
        method: 'Call',
        outcome: 'Reached',
        note: 'Enjoyed worship, returning Sunday.',
      },
    ],
  },
  {
    id: 'fu3',
    personId: 'p4',
    name: 'Joseph Agyei',
    initials: 'JA',
    phone: '020 331 9910',
    branch: 'Ahodwo (Main)',
    locality: 'Ahodwo',
    stage: 'first',
    assignedTo: 'Grace Twum',
    assignedInitials: 'GT',
    dueLabel: 'Overdue 14h',
    isOverdue: true,
    column: 'overdue',
    escalation: 'team-lead',
    attempts: [
      {
        slot: 1,
        date: '10 Dec',
        method: 'Call',
        outcome: 'Not reachable',
        note: 'Phone switched off.',
      },
      {
        slot: 2,
        date: '12 Dec',
        method: 'WhatsApp',
        outcome: 'Not reachable',
        note: 'Single tick only.',
      },
    ],
  },
  {
    id: 'fu4',
    personId: 'p2',
    name: 'Kwame Mensah',
    initials: 'KM',
    phone: '024 510 2203',
    branch: 'Branch 2',
    locality: 'Asokwa',
    stage: 'first',
    assignedTo: 'Efua Mensah',
    assignedInitials: 'EM',
    dueLabel: 'Overdue 2d',
    isOverdue: true,
    column: 'overdue',
    escalation: 'resident-pastor',
    attempts: [
      {
        slot: 1,
        date: '06 Dec',
        method: 'Call',
        outcome: 'Not reachable',
        note: 'No answer.',
      },
      {
        slot: 2,
        date: '08 Dec',
        method: 'WhatsApp',
        outcome: 'Not reachable',
        note: 'No reply.',
      },
      {
        slot: 3,
        date: '11 Dec',
        method: 'Home visit',
        outcome: 'Not reachable',
        note: 'Travelled to Obuasi.',
      },
    ],
  },
  {
    id: 'fu5',
    personId: 'p5',
    name: 'Maame Yaa Asante',
    initials: 'MY',
    phone: '024 881 2201',
    branch: 'Ahodwo (Main)',
    locality: 'Kwadaso',
    stage: 'regular',
    assignedTo: 'Efua Mensah',
    assignedInitials: 'EM',
    dueLabel: 'Due in 2d',
    isOverdue: false,
    column: 'in-progress',
    escalation: 'assignee',
    attempts: [
      {
        slot: 1,
        date: '09 Dec',
        method: 'In church',
        outcome: 'Interested in membership',
        note: 'Asked about January NMC.',
      },
      {
        slot: 2,
        date: '13 Dec',
        method: 'WhatsApp',
        outcome: 'Prayer needed',
        note: 'Praying for new job interview.',
      },
    ],
  },
  {
    id: 'fu6',
    personId: 'p6',
    name: 'Mercy Frimpong',
    initials: 'MF',
    phone: '055 901 3340',
    branch: 'Branch 1',
    locality: 'Santasi',
    stage: 'regular',
    assignedTo: 'Kofi Boateng',
    assignedInitials: 'KB',
    dueLabel: 'Due in 9h',
    isOverdue: false,
    column: 'in-progress',
    escalation: 'team-lead',
    attempts: [
      {
        slot: 1,
        date: '11 Dec',
        method: 'Call',
        outcome: 'Reached',
        note: 'Prefers evening class.',
      },
    ],
  },
  {
    id: 'fu7',
    personId: 'p7',
    name: 'Kojo Boateng',
    initials: 'KB',
    phone: '027 440 1208',
    branch: 'Branch 3',
    locality: 'Bantama',
    stage: 'regular',
    assignedTo: 'Samuel Osei',
    assignedInitials: 'SO',
    dueLabel: 'Due in 3d',
    isOverdue: false,
    column: 'contacted',
    escalation: 'assignee',
    attempts: [
      {
        slot: 1,
        date: '13 Dec',
        method: 'WhatsApp',
        outcome: 'Reached',
        note: 'Requested Homecell contact.',
      },
    ],
  },
  {
    id: 'fu8',
    personId: 'p8',
    name: 'Samuel Adjei',
    initials: 'SA',
    phone: '024 619 7721',
    branch: 'Ahodwo (Main)',
    locality: 'Ahodwo',
    stage: 'nmc',
    assignedTo: 'Efua Mensah',
    assignedInitials: 'EM',
    dueLabel: 'Closed',
    isOverdue: false,
    column: 'closed',
    escalation: 'assignee',
    closedOutcome: 'Enrolled',
    homecellHandedOff: true,
    attempts: [
      {
        slot: 1,
        date: '02 Nov',
        method: 'Call',
        outcome: 'Reached',
        note: 'Confirmed attendance.',
      },
      {
        slot: 2,
        date: '09 Nov',
        method: 'In church',
        outcome: 'Enrolled',
        note: 'Joined NMC Jan 2027 cohort.',
      },
    ],
  },
];
