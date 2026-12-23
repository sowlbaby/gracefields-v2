export interface LookupPillItem {
  id: string;
  label: string;
  color: string;
  active: boolean;
}

export interface MembershipSetupState {
  categories: LookupPillItem[];
  statuses: LookupPillItem[];
  idPrefix: string;
  idSeparator: '/' | '-' | '';
  includeYear: boolean;
  idDigits: 3 | 4 | 5;
  nextSequence: number;
  requiredFields: {
    phone: boolean;
    dateOfBirth: boolean;
    gender: boolean;
    address: boolean;
    digitalAddress: boolean;
    maritalStatus: boolean;
    emergencyContact: boolean;
  };
  duplicates: {
    matchPhone: boolean;
    matchNameDob: boolean;
    matchEmail: boolean;
    action: 'Warn' | 'Block' | 'Flag for review';
  };
}

export interface ActivityRuleState {
  activeMinVisits: number;
  activeWindowWeeks: number;
  atRiskMinVisits: number;
  rollingDays: number;
  countWorship: boolean;
  countHomecell: boolean;
  countDepartment: boolean;
  excludeVisitors: boolean;
  autoNotifyLeader: boolean;
}

export type CustomFieldType =
  | 'Text'
  | 'Number'
  | 'Date'
  | 'Dropdown'
  | 'Yes/No'
  | 'File';

export type CustomFieldTarget = 'Member' | 'Visitor' | 'Group';

export interface CustomFieldRecord {
  id: string;
  label: string;
  type: CustomFieldType;
  target: CustomFieldTarget;
  required: boolean;
  options: string[];
  visibleRoles: string[];
  active: boolean;
}

export interface RelationshipTypeItem {
  id: string;
  label: string;
  reciprocal: string;
  active: boolean;
}

export interface HouseholdSettingsState {
  relationships: RelationshipTypeItem[];
  headRule: 'Manual' | 'Oldest adult' | 'First added';
  shareAddress: boolean;
  combinedStatements: boolean;
  allowMultipleGuardians: boolean;
}

export interface PhaseDSettingsState {
  membership: MembershipSetupState;
  activity: ActivityRuleState;
  customFields: CustomFieldRecord[];
  households: HouseholdSettingsState;
}

export const INITIAL_PHASE_D_SETTINGS: PhaseDSettingsState = {
  membership: {
    categories: [
      { id: 'c1', label: 'Visitor', color: '#F0A23B', active: true },
      { id: 'c2', label: 'Regular', color: '#2B4373', active: true },
      { id: 'c3', label: 'Member', color: '#1B2A4E', active: true },
      { id: 'c4', label: 'Worker', color: '#3BA776', active: true },
      { id: 'c5', label: 'Leader', color: '#A6CE39', active: true },
      { id: 'c6', label: 'Child', color: '#5B8DEF', active: true },
      { id: 'c7', label: 'Youth', color: '#8A5CF6', active: true },
    ],
    statuses: [
      { id: 's1', label: 'Active', color: '#3BA776', active: true },
      { id: 's2', label: 'Inactive', color: '#F0A23B', active: true },
      { id: 's3', label: 'Transferred', color: '#2B4373', active: true },
      { id: 's4', label: 'Relocated', color: '#8A919A', active: true },
      { id: 's5', label: 'Deceased', color: '#E5534B', active: true },
    ],
    idPrefix: 'GFC',
    idSeparator: '/',
    includeYear: true,
    idDigits: 4,
    nextSequence: 1,
    requiredFields: {
      phone: true,
      dateOfBirth: true,
      gender: true,
      address: false,
      digitalAddress: false,
      maritalStatus: false,
      emergencyContact: false,
    },
    duplicates: {
      matchPhone: true,
      matchNameDob: true,
      matchEmail: false,
      action: 'Warn',
    },
  },
  activity: {
    activeMinVisits: 6,
    activeWindowWeeks: 12,
    atRiskMinVisits: 3,
    rollingDays: 90,
    countWorship: true,
    countHomecell: true,
    countDepartment: false,
    excludeVisitors: true,
    autoNotifyLeader: true,
  },
  customFields: [
    {
      id: 'cf-1',
      label: 'Baptism date',
      type: 'Date',
      target: 'Member',
      required: false,
      options: [],
      visibleRoles: ['Pastors', 'Admins'],
      active: true,
    },
    {
      id: 'cf-2',
      label: 'Spiritual gifts',
      type: 'Dropdown',
      target: 'Member',
      required: false,
      options: ['Teaching', 'Service', 'Encouragement', 'Giving', 'Worship'],
      visibleRoles: ['Pastors', 'Leaders'],
      active: true,
    },
    {
      id: 'cf-3',
      label: 'How did you hear about us?',
      type: 'Dropdown',
      target: 'Visitor',
      required: true,
      options: ['Friend invite', 'Outreach', 'Social media', 'Walk-in'],
      visibleRoles: ['All staff'],
      active: true,
    },
    {
      id: 'cf-4',
      label: 'Preferred language',
      type: 'Dropdown',
      target: 'Visitor',
      required: false,
      options: ['English', 'Twi', 'Ga', 'Ewe', 'Fante'],
      visibleRoles: ['All staff'],
      active: true,
    },
    {
      id: 'cf-5',
      label: 'Meeting venue capacity',
      type: 'Number',
      target: 'Group',
      required: false,
      options: [],
      visibleRoles: ['Admins', 'Leaders'],
      active: true,
    },
    {
      id: 'cf-6',
      label: 'Signed consent form',
      type: 'File',
      target: 'Member',
      required: false,
      options: [],
      visibleRoles: ['Admins'],
      active: true,
    },
    {
      id: 'cf-7',
      label: 'Open to homecell visit',
      type: 'Yes/No',
      target: 'Visitor',
      required: true,
      options: [],
      visibleRoles: ['All staff'],
      active: true,
    },
  ],
  households: {
    relationships: [
      { id: 'r1', label: 'Spouse', reciprocal: 'Spouse', active: true },
      { id: 'r2', label: 'Child', reciprocal: 'Parent', active: true },
      { id: 'r3', label: 'Parent', reciprocal: 'Child', active: true },
      { id: 'r4', label: 'Guardian', reciprocal: 'Ward', active: true },
      { id: 'r5', label: 'Sibling', reciprocal: 'Sibling', active: true },
    ],
    headRule: 'Manual',
    shareAddress: true,
    combinedStatements: true,
    allowMultipleGuardians: true,
  },
};

export const ROLE_VISIBILITY_CHIPS = [
  'All staff',
  'Pastors',
  'Admins',
  'Leaders',
  'Finance',
] as const;

export const CUSTOM_FIELD_TYPES: CustomFieldType[] = [
  'Text',
  'Number',
  'Date',
  'Dropdown',
  'Yes/No',
  'File',
];

export const CUSTOM_FIELD_TARGETS: CustomFieldTarget[] = [
  'Member',
  'Visitor',
  'Group',
];

export function formatMembershipPreview(m: MembershipSetupState): string {
  const parts: string[] = [];
  if (m.idPrefix.trim()) parts.push(m.idPrefix.trim().toUpperCase());
  if (m.includeYear) parts.push('2027');
  parts.push(String(Math.max(1, m.nextSequence)).padStart(m.idDigits, '0'));
  return parts.join(m.idSeparator);
}

/**
 * Deterministic simulation across 2,742 sample Gracefields members
 * so visual preview updates smoothly as steppers/sources change.
 */
export function simulateActivityDistribution(rule: ActivityRuleState) {
  const total = 2742;
  const sourceBonus =
    (rule.countWorship ? 0.14 : -0.18) +
    (rule.countHomecell ? 0.08 : -0.05) +
    (rule.countDepartment ? 0.06 : 0);

  const ratio =
    Math.min(1, Math.max(0.15, rule.activeMinVisits / Math.max(1, rule.activeWindowWeeks)));
  const windowBoost = Math.min(0.08, (rule.rollingDays - 60) * 0.0012);
  const rawActivePct = 0.72 + sourceBonus + windowBoost - (ratio - 0.5) * 0.48;
  const activePct = Math.round(Math.min(92, Math.max(28, rawActivePct * 100)));

  const atRiskGap = Math.max(1, rule.activeMinVisits - rule.atRiskMinVisits);
  const rawAtRiskPct = Math.min(
    100 - activePct - 3,
    Math.max(5, 8 + atRiskGap * 2.1 + (rule.countDepartment ? 1 : 0))
  );
  const atRiskPct = Math.round(rawAtRiskPct);
  const inactivePct = Math.max(0, 100 - activePct - atRiskPct);

  const activeCount = Math.round((activePct / 100) * total);
  const atRiskCount = Math.round((atRiskPct / 100) * total);
  const inactiveCount = Math.max(0, total - activeCount - atRiskCount);

  return {
    total,
    activeCount,
    activePct,
    atRiskCount,
    atRiskPct,
    inactiveCount,
    inactivePct,
  };
}
