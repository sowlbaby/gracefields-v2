export interface FinanceCategoryRow {
  id: string;
  code: string;
  name: string;
  color: string;
  active: boolean;
}

export interface ExpenseBudgetRow {
  id: string;
  code: string;
  name: string;
  budgetGhs: number;
  active: boolean;
}

export interface FundCampaignRow {
  id: string;
  name: string;
  targetGhs: number;
  raisedGhs: number;
  startDate: string;
  endDate: string;
  active: boolean;
}

export interface PaymentMethodRow {
  id: string;
  name: string;
  provider: string;
  enabledAll: boolean;
  branches: string[];
}

export interface BankAccountRow {
  id: string;
  branch: string;
  kind: 'Bank' | 'MoMo';
  provider: string;
  accountName: string;
  maskedNumber: string;
  openingBalanceGhs: number;
}

export interface FinanceControlsState {
  deadlineDay: 'Monday' | 'Tuesday' | 'Wednesday';
  deadlineTime: string;
  minCountingTeam: number;
  hqApprovalLimitGhs: number;
  receiptPrefix: string;
  receiptIncludeYear: boolean;
  receiptDigits: 4 | 5;
  lockPeriodDays: number;
  autoLockAfterMonthEnd: boolean;
  reconciliationFrequency: 'Weekly' | 'Bi-weekly' | 'Monthly';
  useEnvelopeNumbers: boolean;
}

export interface GivingReceiptsState {
  autoSmsReceipt: boolean;
  smsTemplate: string;
  statementHeading: string;
  statementNote: string;
}

export interface PhaseFSettingsState {
  incomeCategories: FinanceCategoryRow[];
  expenseCategories: ExpenseBudgetRow[];
  campaigns: FundCampaignRow[];
  paymentMethods: PaymentMethodRow[];
  accounts: BankAccountRow[];
  controls: FinanceControlsState;
  receipts: GivingReceiptsState;
}

export const FINANCE_BRANCH_LIST = [
  'Ahodwo (Main)',
  'Branch 1',
  'Branch 2',
  'Branch 3',
  'Branch 4',
  'Branch 5',
  'Branch 6',
  'Branch 7',
  'Branch 8',
];

export const INITIAL_PHASE_F_SETTINGS: PhaseFSettingsState = {
  incomeCategories: [
    { id: 'in-1', code: 'INC-101', name: 'General offerings', color: '#1B2A4E', active: true },
    { id: 'in-2', code: 'INC-102', name: 'Tithes', color: '#3BA776', active: true },
    { id: 'in-3', code: 'INC-103', name: 'Thanksgiving', color: '#A6CE39', active: true },
    { id: 'in-4', code: 'INC-104', name: 'Missions and outreach', color: '#2B4373', active: true },
    { id: 'in-5', code: 'INC-105', name: 'Pledges', color: '#F0A23B', active: true },
    { id: 'in-6', code: 'INC-106', name: 'Welfare income', color: '#5B8DEF', active: true },
    { id: 'in-7', code: 'INC-107', name: 'Building fund', color: '#8A5CF6', active: true },
    { id: 'in-8', code: 'INC-108', name: 'Sundry income', color: '#8A919A', active: true },
  ],
  expenseCategories: [
    { id: 'ex-1', code: 'EXP-201', name: 'Utilities & power', budgetGhs: 48000, active: true },
    { id: 'ex-2', code: 'EXP-202', name: 'Pastoral & staff welfare', budgetGhs: 185000, active: true },
    { id: 'ex-3', code: 'EXP-203', name: 'Missions & evangelism', budgetGhs: 95000, active: true },
    { id: 'ex-4', code: 'EXP-204', name: 'Media & instruments', budgetGhs: 62000, active: true },
    { id: 'ex-5', code: 'EXP-205', name: 'Venue maintenance', budgetGhs: 54000, active: true },
    { id: 'ex-6', code: 'EXP-206', name: 'Benevolence & care', budgetGhs: 36000, active: true },
  ],
  campaigns: [
    {
      id: 'cp-1',
      name: 'Ahodwo Sanctuary Building Fund',
      targetGhs: 1200000,
      raisedGhs: 785000,
      startDate: '2027-01-01',
      endDate: '2027-12-31',
      active: true,
    },
    {
      id: 'cp-2',
      name: 'Northern Ghana Missions Drive',
      targetGhs: 250000,
      raisedGhs: 162400,
      startDate: '2027-03-01',
      endDate: '2027-10-31',
      active: true,
    },
    {
      id: 'cp-3',
      name: 'Annual Harvest Pledge Campaign',
      targetGhs: 400000,
      raisedGhs: 318000,
      startDate: '2027-08-01',
      endDate: '2027-12-20',
      active: true,
    },
  ],
  paymentMethods: [
    { id: 'pm-1', name: 'Cash', provider: 'Physical count', enabledAll: true, branches: [...FINANCE_BRANCH_LIST] },
    { id: 'pm-2', name: 'MTN MoMo', provider: 'Mobile Money', enabledAll: true, branches: [...FINANCE_BRANCH_LIST] },
    { id: 'pm-3', name: 'Telecel Cash', provider: 'Mobile Money', enabledAll: false, branches: ['Ahodwo (Main)', 'Branch 1', 'Branch 2', 'Branch 3'] },
    { id: 'pm-4', name: 'AirtelTigo Money', provider: 'Mobile Money', enabledAll: false, branches: ['Ahodwo (Main)', 'Branch 2'] },
    { id: 'pm-5', name: 'POS', provider: 'Card terminal', enabledAll: false, branches: ['Ahodwo (Main)', 'Branch 1'] },
    { id: 'pm-6', name: 'Bank transfer', provider: 'Direct credit', enabledAll: true, branches: [...FINANCE_BRANCH_LIST] },
    { id: 'pm-7', name: 'Cheque', provider: 'Clearing bank', enabledAll: false, branches: ['Ahodwo (Main)', 'Branch 1', 'Branch 3'] },
  ],
  accounts: [
    { id: 'ac-1', branch: 'Ahodwo (Main)', kind: 'Bank', provider: 'GCB Bank', accountName: 'Gracefields Chapel Main', maskedNumber: '•••• 4821', openingBalanceGhs: 142500 },
    { id: 'ac-2', branch: 'Ahodwo (Main)', kind: 'MoMo', provider: 'MTN MoMo', accountName: 'GFC Ahodwo Giving', maskedNumber: '•••• 8830', openingBalanceGhs: 28400 },
    { id: 'ac-3', branch: 'Branch 1', kind: 'Bank', provider: 'Absa Bank', accountName: 'GFC Branch 1', maskedNumber: '•••• 1940', openingBalanceGhs: 38200 },
    { id: 'ac-4', branch: 'Branch 2', kind: 'MoMo', provider: 'Telecel Cash', accountName: 'GFC Ayeduase', maskedNumber: '•••• 7731', openingBalanceGhs: 14100 },
    { id: 'ac-5', branch: 'Branch 3', kind: 'Bank', provider: 'Ecobank', accountName: 'GFC Asokwa', maskedNumber: '•••• 6012', openingBalanceGhs: 22900 },
  ],
  controls: {
    deadlineDay: 'Tuesday',
    deadlineTime: '12:00',
    minCountingTeam: 2,
    hqApprovalLimitGhs: 5000,
    receiptPrefix: 'RCP',
    receiptIncludeYear: true,
    receiptDigits: 4,
    lockPeriodDays: 7,
    autoLockAfterMonthEnd: true,
    reconciliationFrequency: 'Weekly',
    useEnvelopeNumbers: true,
  },
  receipts: {
    autoSmsReceipt: true,
    smsTemplate:
      'Thank you {first_name}! Your {category} of GHS {amount} at {branch} has been received (Ref: {receipt_no}). God bless you — Gracefields Chapel.',
    statementHeading: 'Annual Giving Statement · 2027',
    statementNote:
      'Thank you for your faithful partnership in advancing the Kingdom through Gracefields Chapel.',
  },
};

export function formatReceiptPreview(c: FinanceControlsState): string {
  const parts: string[] = [];
  if (c.receiptPrefix.trim()) parts.push(c.receiptPrefix.trim().toUpperCase());
  if (c.receiptIncludeYear) parts.push('2027');
  parts.push(String(42).padStart(c.receiptDigits, '0'));
  return parts.join('/');
}
