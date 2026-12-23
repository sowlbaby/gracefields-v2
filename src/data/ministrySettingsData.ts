export interface AssimilationStage {
  id: string;
  name: string;
  requirements: string;
  expectedDays: number;
  stalledAfterDays: number;
  team: string;
  completionAction: string;
}

export interface MinistryClassRecord {
  id: string;
  name: string;
  sessions: number;
  passAttendancePct: number;
  facilitators: string;
  certificateTitle: string;
  active: boolean;
}

export interface FollowUpSettingsState {
  formFields: {
    fullName: boolean;
    phone: boolean;
    email: boolean;
    area: boolean;
    howHeard: boolean;
    prayerNeed: boolean;
    visitConsent: boolean;
  };
  deadlineHours: number;
  assignmentRule: 'Round robin' | 'By branch' | 'By area' | 'Manual';
  outcomes: string[];
  escalateAfterMissed: boolean;
  reminderHoursBefore: number;
}

export interface AttendanceSettingsState {
  serviceTypes: string[];
  methods: {
    qrCode: boolean;
    selfCheckIn: boolean;
    usherRollCall: boolean;
    headcount: boolean;
  };
  windowBeforeMin: number;
  windowAfterMin: number;
  locationCheck: boolean;
  absenteeAlertWeeks: number;
  childrenPickupCode: boolean;
}

export interface GroupTypeRow {
  id: string;
  name: string;
  maxSize: number;
  frequency: 'Weekly' | 'Bi-weekly' | 'Monthly';
  attendanceRequired: boolean;
  active: boolean;
}

export interface GroupsSettingsState {
  types: GroupTypeRow[];
  leaderRoles: string[];
}

export interface OrderOfServiceItem {
  id: string;
  title: string;
  minutes: number;
}

export interface ServicesSettingsState {
  templateName: string;
  orderOfService: OrderOfServiceItem[];
  rosterRoles: string[];
  approvalSteps: string[];
  eventCategories: string[];
  venues: string[];
  recurringCalendar: boolean;
}

export interface PastoralCareSettingsState {
  requestCategories: string[];
  defaultVisibility: 'Public' | 'Pastoral only' | 'Private' | 'Anonymous';
  privateVisibleRoles: string[];
  caseTypes: string[];
  requireClosingNote: boolean;
  autoArchiveDays: number;
  strictConfidentiality: boolean;
}

export interface ChildrenClassRecord {
  id: string;
  name: string;
  ageRange: string;
  teachers: string;
  capacity: number;
  pickupCodeRequired: boolean;
}

export interface ChildrenMinistrySettingsState {
  classes: ChildrenClassRecord[];
  authorisedPickupOnly: boolean;
  printParentBadge: boolean;
  medicalVisibility: 'Restricted' | 'Teachers only' | 'Admins & Teachers';
  allergyAlertBanner: boolean;
}

export interface PhaseESettingsState {
  assimilation: AssimilationStage[];
  classes: MinistryClassRecord[];
  followUp: FollowUpSettingsState;
  attendance: AttendanceSettingsState;
  groups: GroupsSettingsState;
  services: ServicesSettingsState;
  pastoralCare: PastoralCareSettingsState;
  children: ChildrenMinistrySettingsState;
}

export const INITIAL_PHASE_E_SETTINGS: PhaseESettingsState = {
  assimilation: [
    {
      id: 'st-1',
      name: 'First time visitor',
      requirements: 'Complete Akwaaba card',
      expectedDays: 3,
      stalledAfterDays: 7,
      team: 'Assimilation Team',
      completionAction: 'Send welcome SMS',
    },
    {
      id: 'st-2',
      name: 'Regular visitor',
      requirements: 'Attend 2 consecutive Sundays',
      expectedDays: 14,
      stalledAfterDays: 28,
      team: 'Follow-up Desk',
      completionAction: 'Invite to New Members Class',
    },
    {
      id: 'st-3',
      name: 'New Members Class',
      requirements: 'Complete 4 of 5 sessions',
      expectedDays: 35,
      stalledAfterDays: 45,
      team: 'Class Facilitators',
      completionAction: 'Issue class certificate',
    },
    {
      id: 'st-4',
      name: 'Encounter',
      requirements: 'Attend Encounter weekend',
      expectedDays: 30,
      stalledAfterDays: 60,
      team: 'Pastoral Team',
      completionAction: 'Unlock Passing Out',
    },
    {
      id: 'st-5',
      name: 'Passing out',
      requirements: 'Branch Pastor sign-off',
      expectedDays: 14,
      stalledAfterDays: 30,
      team: 'Resident Pastor',
      completionAction: 'Generate Member ID',
    },
    {
      id: 'st-6',
      name: 'Department placement',
      requirements: 'Pick 1 service department',
      expectedDays: 21,
      stalledAfterDays: 35,
      team: 'Department Leaders',
      completionAction: 'Assign team mentor',
    },
    {
      id: 'st-7',
      name: 'Threshingfield',
      requirements: 'Active serving for 6 months',
      expectedDays: 180,
      stalledAfterDays: 240,
      team: 'Leadership Academy',
      completionAction: 'Flag ready for leadership',
    },
  ],
  classes: [
    {
      id: 'cl-1',
      name: 'New Members Class',
      sessions: 5,
      passAttendancePct: 80,
      facilitators: 'Rev. Daniel Mensah, Abena Osei',
      certificateTitle: 'Certificate of Foundation & Membership',
      active: true,
    },
    {
      id: 'cl-2',
      name: 'Encounter',
      sessions: 3,
      passAttendancePct: 100,
      facilitators: 'Rev. Kwabena Asante, Pastoral Team',
      certificateTitle: 'Encounter Completion Certificate',
      active: true,
    },
  ],
  followUp: {
    formFields: {
      fullName: true,
      phone: true,
      email: false,
      area: true,
      howHeard: true,
      prayerNeed: true,
      visitConsent: true,
    },
    deadlineHours: 72,
    assignmentRule: 'By area',
    outcomes: [
      'Reached',
      'No answer',
      'Call back',
      'Wrong number',
      'Prayed with',
      'Visited',
    ],
    escalateAfterMissed: true,
    reminderHoursBefore: 12,
  },
  attendance: {
    serviceTypes: [
      'Multiplied Grace (Sun)',
      'Midweek Word (Wed)',
      'Prayer & Prophecy (Fri)',
      'All Night Service',
    ],
    methods: {
      qrCode: true,
      selfCheckIn: true,
      usherRollCall: true,
      headcount: true,
    },
    windowBeforeMin: 45,
    windowAfterMin: 60,
    locationCheck: true,
    absenteeAlertWeeks: 3,
    childrenPickupCode: true,
  },
  groups: {
    types: [
      { id: 'g1', name: 'Department', maxSize: 80, frequency: 'Weekly', attendanceRequired: true, active: true },
      { id: 'g2', name: 'Homecell', maxSize: 25, frequency: 'Weekly', attendanceRequired: true, active: true },
      { id: 'g3', name: 'Ministry', maxSize: 60, frequency: 'Monthly', attendanceRequired: false, active: true },
      { id: 'g4', name: 'Choir', maxSize: 50, frequency: 'Weekly', attendanceRequired: true, active: true },
      { id: 'g5', name: 'Usher', maxSize: 45, frequency: 'Weekly', attendanceRequired: true, active: true },
      { id: 'g6', name: 'Protocol', maxSize: 30, frequency: 'Bi-weekly', attendanceRequired: true, active: true },
      { id: 'g7', name: 'Children', maxSize: 120, frequency: 'Weekly', attendanceRequired: true, active: true },
      { id: 'g8', name: 'Youth', maxSize: 100, frequency: 'Weekly', attendanceRequired: true, active: true },
      { id: 'g9', name: 'Men', maxSize: 80, frequency: 'Monthly', attendanceRequired: false, active: true },
      { id: 'g10', name: 'Women', maxSize: 90, frequency: 'Monthly', attendanceRequired: false, active: true },
    ],
    leaderRoles: ['Lead', 'Assistant', 'Secretary', 'Welfare Officer'],
  },
  services: {
    templateName: 'Sunday Multiplied Grace',
    orderOfService: [
      { id: 'o1', title: 'Opening Prayer', minutes: 10 },
      { id: 'o2', title: 'Praise & Worship', minutes: 30 },
      { id: 'o3', title: 'Announcements & Akwaaba', minutes: 10 },
      { id: 'o4', title: 'Tithes & Offerings', minutes: 15 },
      { id: 'o5', title: 'Sermon & Altar Call', minutes: 55 },
      { id: 'o6', title: 'Benediction', minutes: 5 },
    ],
    rosterRoles: [
      'Preacher',
      'Worship leader',
      'MC',
      'Ushers',
      'Media',
      'Protocol',
    ],
    approvalSteps: ['Branch Pastor', 'Resident Pastor'],
    eventCategories: ['Conference', 'Outreach', 'Revival', 'Marriage', 'Youth'],
    venues: ['Main Auditorium', 'Fellowship Hall', 'Kids Wing', 'Prayer Room'],
    recurringCalendar: true,
  },
  pastoralCare: {
    requestCategories: [
      'Healing',
      'Family',
      'Breakthrough',
      'Thanksgiving',
      'Travel',
      'Work',
    ],
    defaultVisibility: 'Pastoral only',
    privateVisibleRoles: ['General Overseer', 'Resident Pastor', 'Branch Pastor'],
    caseTypes: [
      'Counselling',
      'Hospital visit',
      'Bereavement',
      'Marriage',
      'Welfare',
    ],
    requireClosingNote: true,
    autoArchiveDays: 90,
    strictConfidentiality: true,
  },
  children: {
    classes: [
      { id: 'ch1', name: 'Little Lambs', ageRange: '1–3 yrs', teachers: 'Auntie Grace, Sister Mary', capacity: 25, pickupCodeRequired: true },
      { id: 'ch2', name: 'Joy Builders', ageRange: '4–6 yrs', teachers: 'Mrs. Boateng, Sister Afia', capacity: 40, pickupCodeRequired: true },
      { id: 'ch3', name: 'Kingdom Kids', ageRange: '7–9 yrs', teachers: 'Bro. Kofi, Sister Ruth', capacity: 45, pickupCodeRequired: true },
      { id: 'ch4', name: 'Pre-Teens', ageRange: '10–12 yrs', teachers: 'Yaw Boakye, Naomi Yeboah', capacity: 50, pickupCodeRequired: true },
    ],
    authorisedPickupOnly: true,
    printParentBadge: true,
    medicalVisibility: 'Restricted',
    allergyAlertBanner: true,
  },
};

export const PRIVATE_ROLE_OPTIONS = [
  'General Overseer',
  'Resident Pastor',
  'Branch Pastor',
  'Church Admin',
  'Counsellor',
] as const;
