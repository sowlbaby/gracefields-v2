export type SettingsGroupId =
  | 'church'
  | 'people'
  | 'ministry'
  | 'finance'
  | 'communication'
  | 'system';

export type SettingsPhase = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H';

export interface SettingsCategoryItem {
  id: string;
  group: SettingsGroupId;
  title: string;
  subtitle: string;
  icon:
    | 'Building2'
    | 'Globe'
    | 'Palette'
    | 'GitBranch'
    | 'MapPin'
    | 'ArrowLeftRight'
    | 'UserCog'
    | 'ShieldCheck'
    | 'IdCard'
    | 'Activity'
    | 'SlidersHorizontal'
    | 'Users'
    | 'GitMerge'
    | 'GraduationCap'
    | 'UserPlus'
    | 'CalendarCheck'
    | 'Layers'
    | 'CalendarClock'
    | 'HeartHandshake'
    | 'Baby'
    | 'ArrowDownRight'
    | 'ArrowUpRight'
    | 'Target'
    | 'CreditCard'
    | 'Landmark'
    | 'Scale'
    | 'Receipt'
    | 'MessageSquare'
    | 'FileText'
    | 'Zap'
    | 'Moon'
    | 'Bell'
    | 'BarChart3'
    | 'FileSpreadsheet'
    | 'Smartphone'
    | 'List'
    | 'Upload'
    | 'Plug'
    | 'Lock'
    | 'Database'
    | 'History'
    | 'Server';
  tint: string;
  phase: SettingsPhase;
  keywords: string[];
  adminOnly?: boolean;
}

export const SETTINGS_GROUPS: { id: SettingsGroupId; label: string }[] = [
  { id: 'church', label: 'Church' },
  { id: 'people', label: 'People' },
  { id: 'ministry', label: 'Ministry' },
  { id: 'finance', label: 'Finance' },
  { id: 'communication', label: 'Communication' },
  { id: 'system', label: 'System' },
];

export const SETTINGS_CATEGORIES: SettingsCategoryItem[] = [
  // CHURCH (Phase A)
  {
    id: 'church-profile',
    group: 'church',
    title: 'Church profile',
    subtitle: 'Identity, logo, contact',
    icon: 'Building2',
    tint: 'bg-[#E8ECF5] text-[#1B2A4E]',
    phase: 'A',
    keywords: ['name', 'motto', 'logo', 'gps', 'address', 'social', 'overseer'],
  },
  {
    id: 'regional-display',
    group: 'church',
    title: 'Regional display',
    subtitle: 'Locale, currency, dates',
    icon: 'Globe',
    tint: 'bg-[#F1F8E0] text-[#1B2A4E]',
    phase: 'A',
    keywords: ['ghana', 'accra', 'ghs', 'timezone', 'language', 'year'],
  },
  {
    id: 'branding',
    group: 'church',
    title: 'Branding',
    subtitle: 'Colours, variants, header',
    icon: 'Palette',
    tint: 'bg-[#E8ECF5] text-[#2B4373]',
    phase: 'A',
    keywords: ['brand', 'theme', 'colour', 'receipt', 'sms', 'signature'],
  },

  // PEOPLE & BRANCHES (Phase B, C, D)
  {
    id: 'branches',
    group: 'church',
    title: 'Branches',
    subtitle: 'Locations, map, setup',
    icon: 'GitBranch',
    tint: 'bg-[#F1F8E0] text-[#3BA776]',
    phase: 'B',
    keywords: ['ahodwo', 'plant', 'branch', 'hq', 'wizard', 'map'],
  },
  {
    id: 'branch-rules',
    group: 'church',
    title: 'Branch rules',
    subtitle: 'Modules and HQ approvals',
    icon: 'ShieldCheck',
    tint: 'bg-[#E8ECF5] text-[#2B4373]',
    phase: 'B',
    keywords: ['rules', 'modules', 'share', 'approval', 'limit', 'hq'],
  },
  {
    id: 'zones-areas',
    group: 'church',
    title: 'Zones & areas',
    subtitle: 'Regions and homecells',
    icon: 'MapPin',
    tint: 'bg-[#E8ECF5] text-[#1B2A4E]',
    phase: 'B',
    keywords: ['zone', 'area', 'region', 'homecell', 'leader'],
  },
  {
    id: 'branch-transfers',
    group: 'church',
    title: 'Transfers',
    subtitle: 'Move or close branch',
    icon: 'ArrowLeftRight',
    tint: 'bg-[#F0A23B]/15 text-[#9A5B06]',
    phase: 'B',
    keywords: ['transfer', 'merge', 'close', 'member'],
  },
  {
    id: 'users-access',
    group: 'people',
    title: 'Users & access',
    subtitle: 'Accounts, 2FA, logins',
    icon: 'UserCog',
    tint: 'bg-[#E8ECF5] text-[#1B2A4E]',
    phase: 'C',
    adminOnly: true,
    keywords: ['invite', 'user', 'login', '2fa', 'password'],
  },
  {
    id: 'roles-permissions',
    group: 'people',
    title: 'Roles matrix',
    subtitle: 'Permissions and scope',
    icon: 'ShieldCheck',
    tint: 'bg-[#F1F8E0] text-[#1B2A4E]',
    phase: 'C',
    adminOnly: true,
    keywords: ['role', 'permission', 'access', 'pastor', 'sensitive'],
  },
  {
    id: 'membership-setup',
    group: 'people',
    title: 'Membership',
    subtitle: 'Categories and ID format',
    icon: 'IdCard',
    tint: 'bg-[#E8ECF5] text-[#2B4373]',
    phase: 'D',
    keywords: ['category', 'status', 'number', 'duplicate'],
  },
  {
    id: 'activity-rules',
    group: 'people',
    title: 'Activity rules',
    subtitle: 'Active member formula',
    icon: 'Activity',
    tint: 'bg-[#3BA776]/14 text-[#237550]',
    phase: 'D',
    keywords: ['active', 'inactive', 'rolling', 'simulation'],
  },
  {
    id: 'custom-fields',
    group: 'people',
    title: 'Custom fields',
    subtitle: 'Extra profile inputs',
    icon: 'SlidersHorizontal',
    tint: 'bg-[#F2F4F8] text-[#1B2A4E]',
    phase: 'D',
    keywords: ['field', 'dropdown', 'order', 'profile'],
  },
  {
    id: 'families',
    group: 'people',
    title: 'Households',
    subtitle: 'Family relation rules',
    icon: 'Users',
    tint: 'bg-[#F1F8E0] text-[#1B2A4E]',
    phase: 'D',
    keywords: ['family', 'spouse', 'child', 'guardian'],
  },

  // MINISTRY (Phase E)
  {
    id: 'assimilation',
    group: 'ministry',
    title: 'Assimilation',
    subtitle: 'Pathway stages, timing',
    icon: 'GitMerge',
    tint: 'bg-[#E8ECF5] text-[#1B2A4E]',
    phase: 'E',
    keywords: ['pathway', 'stalled', 'threshingfield', 'encounter'],
  },
  {
    id: 'classes',
    group: 'ministry',
    title: 'Classes',
    subtitle: 'New members & pass',
    icon: 'GraduationCap',
    tint: 'bg-[#F1F8E0] text-[#1B2A4E]',
    phase: 'E',
    keywords: ['class', 'certificate', 'session', 'facilitator'],
  },
  {
    id: 'visitors-followup',
    group: 'ministry',
    title: 'Follow up',
    subtitle: 'Forms, SLA, outcomes',
    icon: 'UserPlus',
    tint: 'bg-[#F1F8E0] text-[#3BA776]',
    phase: 'E',
    keywords: ['visitor', '72', 'round robin', 'escalation'],
  },
  {
    id: 'attendance-rules',
    group: 'ministry',
    title: 'Attendance',
    subtitle: 'Check in, alerts',
    icon: 'CalendarCheck',
    tint: 'bg-[#E8ECF5] text-[#2B4373]',
    phase: 'E',
    keywords: ['qr', 'absentee', 'window', 'geofence'],
  },
  {
    id: 'groups-setup',
    group: 'ministry',
    title: 'Groups',
    subtitle: 'Types, size, leaders',
    icon: 'Layers',
    tint: 'bg-[#F2F4F8] text-[#1B2A4E]',
    phase: 'E',
    keywords: ['department', 'homecell', 'choir', 'usher'],
  },
  {
    id: 'services-events',
    group: 'ministry',
    title: 'Services',
    subtitle: 'Templates and rosters',
    icon: 'CalendarClock',
    tint: 'bg-[#E8ECF5] text-[#1B2A4E]',
    phase: 'E',
    keywords: ['order', 'roster', 'approval', 'venue'],
  },
  {
    id: 'prayer-care',
    group: 'ministry',
    title: 'Pastoral care',
    subtitle: 'Visibility and cases',
    icon: 'HeartHandshake',
    tint: 'bg-[#E5534B]/12 text-[#B42318]',
    phase: 'E',
    keywords: ['prayer', 'confidential', 'counselling', 'welfare'],
  },
  {
    id: 'children-ministry',
    group: 'ministry',
    title: 'Children',
    subtitle: 'Ages, pickup, medical',
    icon: 'Baby',
    tint: 'bg-[#F0A23B]/15 text-[#9A5B06]',
    phase: 'E',
    keywords: ['kids', 'allergy', 'teacher', 'pickup'],
  },

  // FINANCE (Phase F)
  {
    id: 'income-categories',
    group: 'finance',
    title: 'Income codes',
    subtitle: 'Categories and colours',
    icon: 'ArrowDownRight',
    tint: 'bg-[#3BA776]/14 text-[#237550]',
    phase: 'F',
    keywords: ['tithe', 'offering', 'thanksgiving', 'building'],
  },
  {
    id: 'expense-categories',
    group: 'finance',
    title: 'Expense codes',
    subtitle: 'Budgets and lines',
    icon: 'ArrowUpRight',
    tint: 'bg-[#E5534B]/12 text-[#B42318]',
    phase: 'F',
    keywords: ['expense', 'budget', 'code', 'line'],
  },
  {
    id: 'funds-campaigns',
    group: 'finance',
    title: 'Campaigns',
    subtitle: 'Funds and targets',
    icon: 'Target',
    tint: 'bg-[#F1F8E0] text-[#1B2A4E]',
    phase: 'F',
    keywords: ['pledge', 'fund', 'missions', 'goal'],
  },
  {
    id: 'payment-methods',
    group: 'finance',
    title: 'Payments',
    subtitle: 'Cash, MoMo, POS',
    icon: 'CreditCard',
    tint: 'bg-[#E8ECF5] text-[#1B2A4E]',
    phase: 'F',
    keywords: ['mtn', 'telecel', 'bank', 'cheque', 'pos'],
  },
  {
    id: 'bank-accounts',
    group: 'finance',
    title: 'Accounts',
    subtitle: 'Masked bank & MoMo',
    icon: 'Landmark',
    tint: 'bg-[#E8ECF5] text-[#2B4373]',
    phase: 'F',
    keywords: ['account', 'balance', 'opening', 'branch'],
  },
  {
    id: 'finance-controls',
    group: 'finance',
    title: 'Controls',
    subtitle: 'Limits, locks, counts',
    icon: 'Scale',
    tint: 'bg-[#F0A23B]/15 text-[#9A5B06]',
    phase: 'F',
    keywords: ['deadline', 'limit', 'receipt', 'lock'],
  },
  {
    id: 'giving-receipts',
    group: 'finance',
    title: 'Receipts',
    subtitle: 'Auto SMS, statements',
    icon: 'Receipt',
    tint: 'bg-[#F1F8E0] text-[#1B2A4E]',
    phase: 'F',
    keywords: ['receipt', 'statement', 'annual', 'sms'],
  },

  // COMMUNICATION (Phase G)
  {
    id: 'sms-setup',
    group: 'communication',
    title: 'SMS setup',
    subtitle: 'Sender ID, balance',
    icon: 'MessageSquare',
    tint: 'bg-[#E8ECF5] text-[#1B2A4E]',
    phase: 'G',
    keywords: ['mnotify', 'sender', 'credit', 'top up'],
  },
  {
    id: 'comm-templates',
    group: 'communication',
    title: 'Templates',
    subtitle: 'Merge tags, preview',
    icon: 'FileText',
    tint: 'bg-[#F1F8E0] text-[#1B2A4E]',
    phase: 'G',
    keywords: ['template', 'merge', 'sms', 'phone'],
  },
  {
    id: 'automations',
    group: 'communication',
    title: 'Automations',
    subtitle: 'Birthdays and alerts',
    icon: 'Zap',
    tint: 'bg-[#F0A23B]/15 text-[#9A5B06]',
    phase: 'G',
    keywords: ['birthday', 'anniversary', 'welcome', 'missed'],
  },
  {
    id: 'comm-rules',
    group: 'communication',
    title: 'Quiet hours',
    subtitle: 'Limits and channels',
    icon: 'Moon',
    tint: 'bg-[#E8ECF5] text-[#2B4373]',
    phase: 'G',
    keywords: ['quiet', 'opt out', 'whatsapp', 'email'],
  },
  {
    id: 'notifications',
    group: 'communication',
    title: 'Notifications',
    subtitle: 'Alerts per role',
    icon: 'Bell',
    tint: 'bg-[#F2F4F8] text-[#1B2A4E]',
    phase: 'G',
    keywords: ['alert', 'overdue', 'pending', 'matrix'],
  },

  // SYSTEM (Phase H)
  {
    id: 'dashboards-targets',
    group: 'system',
    title: 'Targets',
    subtitle: 'KPIs and widgets',
    icon: 'BarChart3',
    tint: 'bg-[#F1F8E0] text-[#1B2A4E]',
    phase: 'H',
    keywords: ['kpi', 'dashboard', '90%', 'widget'],
  },
  {
    id: 'scheduled-reports',
    group: 'system',
    title: 'Reports',
    subtitle: 'Scheduled summaries',
    icon: 'FileSpreadsheet',
    tint: 'bg-[#E8ECF5] text-[#1B2A4E]',
    phase: 'H',
    keywords: ['pdf', 'excel', 'schedule', 'weekly'],
  },
  {
    id: 'member-portal',
    group: 'system',
    title: 'Member portal',
    subtitle: 'Self service toggles',
    icon: 'Smartphone',
    tint: 'bg-[#3BA776]/14 text-[#237550]',
    phase: 'H',
    keywords: ['portal', 'check in', 'photo', 'giving'],
  },
  {
    id: 'lookups',
    group: 'system',
    title: 'Lookups',
    subtitle: 'Titles and dropdowns',
    icon: 'List',
    tint: 'bg-[#F2F4F8] text-[#1B2A4E]',
    phase: 'H',
    keywords: ['title', 'marital', 'twi', 'occupation'],
  },
  {
    id: 'import-migration',
    group: 'system',
    title: 'Import data',
    subtitle: 'Excel/CSV wizard',
    icon: 'Upload',
    tint: 'bg-[#E8ECF5] text-[#2B4373]',
    phase: 'H',
    adminOnly: true,
    keywords: ['csv', 'excel', 'migration', 'map'],
  },
  {
    id: 'integrations',
    group: 'system',
    title: 'Integrations',
    subtitle: 'Paystack, SMS, email',
    icon: 'Plug',
    tint: 'bg-[#F1F8E0] text-[#1B2A4E]',
    phase: 'H',
    adminOnly: true,
    keywords: ['hubtel', 'paystack', 'calendar', 'whatsapp'],
  },
  {
    id: 'security',
    group: 'system',
    title: 'Security',
    subtitle: '2FA, sessions, rules',
    icon: 'Lock',
    tint: 'bg-[#E5534B]/12 text-[#B42318]',
    phase: 'H',
    adminOnly: true,
    keywords: ['password', 'timeout', 'session', 'hours'],
  },
  {
    id: 'data-privacy',
    group: 'system',
    title: 'Privacy',
    subtitle: 'Act 843 & backups',
    icon: 'Database',
    tint: 'bg-[#E8ECF5] text-[#1B2A4E]',
    phase: 'H',
    adminOnly: true,
    keywords: ['consent', 'retention', 'backup', 'export'],
  },
  {
    id: 'audit-log',
    group: 'system',
    title: 'Audit log',
    subtitle: 'Changes timeline',
    icon: 'History',
    tint: 'bg-[#F2F4F8] text-[#1B2A4E]',
    phase: 'H',
    adminOnly: true,
    keywords: ['history', 'ip', 'action', 'export'],
  },
  {
    id: 'system-info',
    group: 'system',
    title: 'System',
    subtitle: 'Version, storage, reset',
    icon: 'Server',
    tint: 'bg-[#E8ECF5] text-[#2B4373]',
    phase: 'H',
    adminOnly: true,
    keywords: ['version', 'storage', 'support', 'demo', 'danger'],
  },
];

export interface ChurchSettingsState {
  // Profile
  name: string;
  motto: string;
  denomination: string;
  generalOverseer: string;
  foundingDate: string;
  logoPrimary: string | null;
  address: string;
  digitalAddress: string;
  city: string;
  phone: string;
  email: string;
  website: string;
  facebook: string;
  instagram: string;
  youtube: string;
  // Regional & display
  country: string;
  timezone: string;
  currency: string;
  dateFormat: 'DD MMM YYYY' | 'DD/MM/YYYY' | 'YYYY-MM-DD';
  firstDayOfWeek: 'Sunday' | 'Monday';
  language: 'English' | 'Twi';
  financialYearStart: string;
  // Branding
  logoLight: string | null;
  logoMark: string | null;
  primaryColor: string;
  accentColor: string;
  smsSignature: string;
  headerTagline: string;
}

export const INITIAL_CHURCH_SETTINGS: ChurchSettingsState = {
  name: 'Gracefields Chapel',
  motto: 'Raising an end-time army for the Lord',
  denomination: 'Charismatic',
  generalOverseer: 'Rev. Kwabena Asante',
  foundingDate: '2010-08-22',
  logoPrimary: null,
  address: 'Behind Chariset Hotel, Ahodwo, Nhyiaeso',
  digitalAddress: 'AK-482-9104',
  city: 'Kumasi',
  phone: '024 412 8830',
  email: 'info@gracefieldschapel.org',
  website: 'https://gracefieldschapel.org',
  facebook: '@gracefieldschapel',
  instagram: '@gracefields_gh',
  youtube: '@GracefieldsChapelTV',
  country: 'Ghana',
  timezone: 'Africa/Accra',
  currency: 'GHS',
  dateFormat: 'DD MMM YYYY',
  firstDayOfWeek: 'Sunday',
  language: 'English',
  financialYearStart: 'January',
  logoLight: null,
  logoMark: null,
  primaryColor: '#1B2A4E',
  accentColor: '#A6CE39',
  smsSignature: 'Gracefields Chapel',
  headerTagline: 'Ahodwo, Nhyiaeso · Kumasi',
};

export const PHASE_LABELS: Record<SettingsPhase, string> = {
  A: 'Live',
  B: 'Phase B',
  C: 'Phase C',
  D: 'Phase D',
  E: 'Phase E',
  F: 'Phase F',
  G: 'Phase G',
  H: 'Phase H',
};

export const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export const DATE_FORMAT_SAMPLES: Record<ChurchSettingsState['dateFormat'], string> = {
  'DD MMM YYYY': '12 Dec 2027',
  'DD/MM/YYYY': '12/12/2027',
  'YYYY-MM-DD': '2027-12-12',
};
