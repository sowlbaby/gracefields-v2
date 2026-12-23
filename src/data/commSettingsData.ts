export interface SmsSetupState {
  provider: 'mNotify' | 'Hubtel' | 'Arkesel';
  senderId: string;
  creditBalance: number;
  lowCreditAlert: number;
  costPerSmsGhs: number;
}

export interface CommTemplateRow {
  id: string;
  name: string;
  channel: 'SMS' | 'WhatsApp' | 'Email';
  body: string;
}

export interface AutomationRuleRow {
  id: string;
  title: string;
  enabled: boolean;
  timing: string;
  templateId: string;
}

export interface CommRulesState {
  quietHoursEnabled: boolean;
  quietStart: string;
  quietEnd: string;
  optOutHandling: boolean;
  dailySendLimit: number;
  whatsappEnabled: boolean;
  emailEnabled: boolean;
}

export interface NotificationMatrixRow {
  id: string;
  role: string;
  overdueFollowUps: { inApp: boolean; sms: boolean; email: boolean };
  pendingApprovals: { inApp: boolean; sms: boolean; email: boolean };
  lateFinanceReports: { inApp: boolean; sms: boolean; email: boolean };
  newPrayerRequests: { inApp: boolean; sms: boolean; email: boolean };
}

export interface PhaseGSettingsState {
  sms: SmsSetupState;
  templates: CommTemplateRow[];
  automations: AutomationRuleRow[];
  rules: CommRulesState;
  notifications: NotificationMatrixRow[];
}

export const MERGE_TAGS = [
  '{first_name}',
  '{branch}',
  '{service_date}',
  '{amount}',
] as const;

export const INITIAL_PHASE_G_SETTINGS: PhaseGSettingsState = {
  sms: {
    provider: 'mNotify',
    senderId: 'GRACEFIELD',
    creditBalance: 14820,
    lowCreditAlert: 2000,
    costPerSmsGhs: 0.045,
  },
  templates: [
    {
      id: 'tpl-1',
      name: 'Welcome first-time visitor',
      channel: 'SMS',
      body: 'Akwaaba {first_name}! We loved hosting you at {branch} on {service_date}. We are praying for you — Gracefields Chapel.',
    },
    {
      id: 'tpl-2',
      name: 'Birthday blessing',
      channel: 'SMS',
      body: 'Happy Birthday {first_name}! Gracefields Chapel ({branch}) celebrates you today. May grace and peace multiply to you!',
    },
    {
      id: 'tpl-3',
      name: 'Wedding anniversary',
      channel: 'SMS',
      body: 'Happy Anniversary {first_name}! Wishing your home lasting joy and unity from your family at {branch}.',
    },
    {
      id: 'tpl-4',
      name: 'We missed you',
      channel: 'SMS',
      body: 'Hi {first_name}, we missed you at {branch} on {service_date}. Hope all is well — reply if you need prayer.',
    },
    {
      id: 'tpl-5',
      name: 'Giving receipt',
      channel: 'SMS',
      body: 'Thank you {first_name}! Your giving of GHS {amount} at {branch} has been received. God bless you richly.',
    },
    {
      id: 'tpl-6',
      name: 'Event reminder',
      channel: 'SMS',
      body: 'Reminder: {first_name}, join us at {branch} on {service_date} for a powerful time in God’s presence.',
    },
    {
      id: 'tpl-7',
      name: 'Follow-up assigned',
      channel: 'SMS',
      body: 'Hi {first_name}, a new visitor follow-up at {branch} has been assigned to you. Please reach out within 72 hours.',
    },
  ],
  automations: [
    { id: 'au-1', title: 'Birthday', enabled: true, timing: '08:00 on the day', templateId: 'tpl-2' },
    { id: 'au-2', title: 'Wedding anniversary', enabled: true, timing: '09:00 on the day', templateId: 'tpl-3' },
    { id: 'au-3', title: 'Welcome first-time visitor', enabled: true, timing: '2 hrs after check-in', templateId: 'tpl-1' },
    { id: 'au-4', title: 'We missed you (absentees)', enabled: true, timing: 'After 3 missed weeks', templateId: 'tpl-4' },
    { id: 'au-5', title: 'Giving receipt', enabled: true, timing: 'Immediately on save', templateId: 'tpl-5' },
    { id: 'au-6', title: 'Event reminder', enabled: true, timing: '24 hrs before event', templateId: 'tpl-6' },
    { id: 'au-7', title: 'Follow up assigned', enabled: true, timing: 'Immediately on assign', templateId: 'tpl-7' },
  ],
  rules: {
    quietHoursEnabled: true,
    quietStart: '21:00',
    quietEnd: '07:00',
    optOutHandling: true,
    dailySendLimit: 5000,
    whatsappEnabled: true,
    emailEnabled: true,
  },
  notifications: [
    {
      id: 'nm-1',
      role: 'Super Admin',
      overdueFollowUps: { inApp: true, sms: false, email: true },
      pendingApprovals: { inApp: true, sms: true, email: true },
      lateFinanceReports: { inApp: true, sms: true, email: true },
      newPrayerRequests: { inApp: true, sms: false, email: false },
    },
    {
      id: 'nm-2',
      role: 'Branch Pastor',
      overdueFollowUps: { inApp: true, sms: true, email: true },
      pendingApprovals: { inApp: true, sms: true, email: false },
      lateFinanceReports: { inApp: true, sms: true, email: true },
      newPrayerRequests: { inApp: true, sms: true, email: true },
    },
    {
      id: 'nm-3',
      role: 'Church Admin',
      overdueFollowUps: { inApp: true, sms: false, email: true },
      pendingApprovals: { inApp: true, sms: false, email: true },
      lateFinanceReports: { inApp: true, sms: true, email: true },
      newPrayerRequests: { inApp: false, sms: false, email: false },
    },
    {
      id: 'nm-4',
      role: 'Treasurer',
      overdueFollowUps: { inApp: false, sms: false, email: false },
      pendingApprovals: { inApp: true, sms: true, email: true },
      lateFinanceReports: { inApp: true, sms: true, email: true },
      newPrayerRequests: { inApp: false, sms: false, email: false },
    },
    {
      id: 'nm-5',
      role: 'Assimilation Team',
      overdueFollowUps: { inApp: true, sms: true, email: false },
      pendingApprovals: { inApp: false, sms: false, email: false },
      lateFinanceReports: { inApp: false, sms: false, email: false },
      newPrayerRequests: { inApp: true, sms: false, email: false },
    },
  ],
};
