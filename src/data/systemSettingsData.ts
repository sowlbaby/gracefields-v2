export interface DashboardTargetsState {
  followUp72hPct: number;
  sundayCheckInPct: number;
  financeOnTimePct: number;
  defaultPeriod: 'Weekly' | 'Monthly' | 'Quarterly';
  widgets: {
    id: string;
    name: string;
    visibleTo: string[];
  }[];
}

export interface ScheduledReportRow {
  id: string;
  name: string;
  recipients: string;
  format: 'PDF' | 'Excel';
  deliveryDay: string;
  active: boolean;
}

export interface MemberPortalState {
  allowSelfCheckIn: boolean;
  allowOnlineGiving: boolean;
  allowPrayerRequests: boolean;
  allowPhotoUpload: boolean;
  allowEditProfile: boolean;
  showDirectory: boolean;
  showAttendanceHistory: boolean;
}

export interface LookupsState {
  titles: string[];
  maritalStatuses: string[];
  occupations: string[];
  languages: string[];
}

export interface ImportHistoryRow {
  id: string;
  fileName: string;
  target: 'Members' | 'Visitors' | 'Giving';
  rows: number;
  date: string;
  status: 'Completed' | 'Warning';
}

export interface IntegrationRow {
  id: string;
  name: string;
  category: string;
  connected: boolean;
  summary: string;
}

export interface SecurityState {
  enforce2faAdmins: boolean;
  enforce2faAll: boolean;
  minPasswordLength: number;
  sessionTimeoutMin: number;
  maxFailedAttempts: number;
  restrictLoginHours: boolean;
  loginStart: string;
  loginEnd: string;
}

export interface DataPrivacyState {
  act843Consent: boolean;
  retentionYears: number;
  autoDailyBackup: boolean;
  anonymizeOnDelete: boolean;
  lastBackupAt: string;
}

export interface AuditLogRow {
  id: string;
  actor: string;
  action: string;
  section: string;
  ip: string;
  timestamp: string;
}

export interface SystemInfoState {
  demoMode: boolean;
  maintenanceMode: boolean;
  version: string;
  storageUsedGb: number;
  storageTotalGb: number;
  supportEmail: string;
}

export interface PhaseHSettingsState {
  targets: DashboardTargetsState;
  reports: ScheduledReportRow[];
  portal: MemberPortalState;
  lookups: LookupsState;
  importHistory: ImportHistoryRow[];
  integrations: IntegrationRow[];
  security: SecurityState;
  privacy: DataPrivacyState;
  auditLogs: AuditLogRow[];
  system: SystemInfoState;
}

export const INITIAL_PHASE_H_SETTINGS: PhaseHSettingsState = {
  targets: {
    followUp72hPct: 90,
    sundayCheckInPct: 95,
    financeOnTimePct: 100,
    defaultPeriod: 'Monthly',
    widgets: [
      { id: 'w1', name: 'KPI summary cards', visibleTo: ['Super Admin', 'General Overseer', 'Branch Pastor'] },
      { id: 'w2', name: 'Attendance trend chart', visibleTo: ['Super Admin', 'General Overseer', 'Branch Pastor', 'Church Admin'] },
      { id: 'w3', name: 'Follow-up SLA tracker', visibleTo: ['Super Admin', 'Branch Pastor', 'Assimilation Team'] },
      { id: 'w4', name: 'Finance vs target', visibleTo: ['Super Admin', 'General Overseer', 'Treasurer'] },
    ],
  },
  reports: [
    { id: 'rp-1', name: 'Weekly leadership summary', recipients: 'Pastors & Admins', format: 'PDF', deliveryDay: 'Monday 07:00', active: true },
    { id: 'rp-2', name: 'Monthly finance snapshot', recipients: 'Treasurer & Overseer', format: 'Excel', deliveryDay: '1st of month', active: true },
    { id: 'rp-3', name: 'Assimilation pipeline report', recipients: 'Assimilation Team', format: 'PDF', deliveryDay: 'Friday 16:00', active: true },
  ],
  portal: {
    allowSelfCheckIn: true,
    allowOnlineGiving: true,
    allowPrayerRequests: true,
    allowPhotoUpload: true,
    allowEditProfile: true,
    showDirectory: false,
    showAttendanceHistory: true,
  },
  lookups: {
    titles: ['Rev.', 'Pastor', 'Elder', 'Deacon', 'Deaconess', 'Mr', 'Mrs', 'Ms', 'Dr'],
    maritalStatuses: ['Single', 'Married', 'Widowed', 'Divorced'],
    occupations: ['Teacher', 'Engineer', 'Healthcare', 'Business', 'Student', 'Public Service'],
    languages: ['English', 'Twi', 'Ga', 'Ewe', 'Fante'],
  },
  importHistory: [
    { id: 'im-1', fileName: 'ahodwo_members_2027.xlsx', target: 'Members', rows: 920, date: '02 Dec 2027', status: 'Completed' },
    { id: 'im-2', fileName: 'branch_1_visitors_nov.csv', target: 'Visitors', rows: 84, date: '28 Nov 2027', status: 'Warning' },
  ],
  integrations: [
    { id: 'int-1', name: 'Paystack', category: 'Online giving', connected: true, summary: 'Cards & MoMo live' },
    { id: 'int-2', name: 'mNotify SMS', category: 'Messaging', connected: true, summary: 'Sender: GRACEFIELD' },
    { id: 'int-3', name: 'Hubtel', category: 'Payments & SMS', connected: false, summary: 'Ready to connect' },
    { id: 'int-4', name: 'Email (SMTP)', category: 'Transactional', connected: true, summary: 'info@gracefieldschapel.org' },
    { id: 'int-5', name: 'WhatsApp Business', category: 'Messaging', connected: false, summary: 'Template approval pending' },
    { id: 'int-6', name: 'Google Calendar', category: 'Events sync', connected: true, summary: 'Shared church calendar' },
  ],
  security: {
    enforce2faAdmins: true,
    enforce2faAll: false,
    minPasswordLength: 10,
    sessionTimeoutMin: 60,
    maxFailedAttempts: 5,
    restrictLoginHours: false,
    loginStart: '06:00',
    loginEnd: '22:00',
  },
  privacy: {
    act843Consent: true,
    retentionYears: 7,
    autoDailyBackup: true,
    anonymizeOnDelete: true,
    lastBackupAt: 'Today, 03:00 AM',
  },
  auditLogs: [
    { id: 'al-1', actor: 'Ama Owusu', action: 'Updated Branch rules', section: 'Branches', ip: '154.160.21.4', timestamp: '12 Dec 2027, 09:18' },
    { id: 'al-2', actor: 'Rev. Daniel Mensah', action: 'Approved Sunday service order', section: 'Services', ip: '154.160.34.81', timestamp: '12 Dec 2027, 08:45' },
    { id: 'al-3', actor: 'Mr. Kwaku Owusu', action: 'Adjusted HQ expense limit to GHS 5,000', section: 'Finance', ip: '154.160.22.90', timestamp: '11 Dec 2027, 17:12' },
    { id: 'al-4', actor: 'Ama Owusu', action: 'Invited Lydia Owusu (Finance Officer)', section: 'Users & access', ip: '154.160.21.4', timestamp: '10 Dec 2027, 14:03' },
    { id: 'al-5', actor: 'Abena Osei', action: 'Updated Welcome SMS template', section: 'Communication', ip: '154.160.21.5', timestamp: '09 Dec 2027, 11:29' },
  ],
  system: {
    demoMode: true,
    maintenanceMode: false,
    version: 'v2.4.0',
    storageUsedGb: 4.8,
    storageTotalGb: 20,
    supportEmail: 'support@gracefieldschapel.org',
  },
};

export const WIDGET_ROLE_CHIPS = [
  'Super Admin',
  'General Overseer',
  'Branch Pastor',
  'Church Admin',
  'Treasurer',
  'Assimilation Team',
] as const;
