import { FormEvent, useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  FileSpreadsheet,
  GitCompare,
  Plus,
  Send,
  Wallet,
} from 'lucide-react';
import {
  BRANCHES,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
} from '../data/mockData';
import {
  FormField,
  GfSegmented,
  GfToggle,
  StatusPill,
  inputBaseClasses,
} from '../components/ui';
import { StatusVariant } from '../types';

type FinanceTab = 'income' | 'expenses' | 'weekly' | 'reconciliation';
type PaymentMethod = 'Cash' | 'MoMo' | 'POS' | 'Bank';
type ReportStatus = 'Draft' | 'Submitted' | 'Approved';

interface IncomeEntry {
  id: string;
  date: string;
  branch: string;
  category: string;
  method: PaymentMethod;
  amount: number;
  giver: string;
  reference: string;
}

interface ExpenseEntry {
  id: string;
  date: string;
  branch: string;
  category: string;
  payee: string;
  method: PaymentMethod;
  amount: number;
  reference: string;
}

interface ReconLine {
  id: string;
  date: string;
  source: 'MoMo' | 'POS' | 'Bank';
  reference: string;
  description: string;
  amount: number;
  status: 'Matched' | 'Unmatched';
  matchedLedger?: string;
}

const PAYMENT_METHODS: PaymentMethod[] = ['Cash', 'MoMo', 'POS', 'Bank'];

const BRANCH_OPTIONS = BRANCHES.filter((b) => b.id !== 'all');

const INITIAL_INCOME: IncomeEntry[] = [
  {
    id: 'inc-1',
    date: '20 Dec 2026',
    branch: 'Ahodwo (Main)',
    category: 'Tithes',
    method: 'MoMo',
    amount: 1450,
    giver: 'Kofi Mensah',
    reference: 'MTN-8841209',
  },
  {
    id: 'inc-2',
    date: '20 Dec 2026',
    branch: 'Ahodwo (Main)',
    category: 'General offerings',
    method: 'Cash',
    amount: 12840,
    giver: 'Service collection',
    reference: 'CASH-AH-1220',
  },
  {
    id: 'inc-3',
    date: '20 Dec 2026',
    branch: 'Branch 1',
    category: 'Thanksgiving',
    method: 'Bank',
    amount: 4200,
    giver: 'Anonymous',
    reference: 'GCB-441082',
  },
  {
    id: 'inc-4',
    date: '19 Dec 2026',
    branch: 'Branch 2',
    category: 'Missions and outreach',
    method: 'POS',
    amount: 3150,
    giver: 'Gospel 360 Partners',
    reference: 'POS-990214',
  },
  {
    id: 'inc-5',
    date: '18 Dec 2026',
    branch: 'Branch 3',
    category: 'Pledges',
    method: 'MoMo',
    amount: 2600,
    giver: 'Abena Osei',
    reference: 'TC-773190',
  },
  {
    id: 'inc-6',
    date: '17 Dec 2026',
    branch: 'Ahodwo (Main)',
    category: 'Welfare income',
    method: 'Cash',
    amount: 1980,
    giver: 'Service collection',
    reference: 'WELF-AH-1217',
  },
];

const INITIAL_EXPENSES: ExpenseEntry[] = [
  {
    id: 'exp-1',
    date: '19 Dec 2026',
    branch: 'Ahodwo (Main)',
    category: 'Employee and visiting pastor emoluments',
    payee: 'Ministry Payroll Batch',
    method: 'Bank',
    amount: 8500,
    reference: 'PAY-1226-01',
  },
  {
    id: 'exp-2',
    date: '18 Dec 2026',
    branch: 'Ahodwo (Main)',
    category: 'Maintenance and repairs',
    payee: 'Kumasi Audio Systems Ltd',
    method: 'MoMo',
    amount: 2150,
    reference: 'INV-4491',
  },
  {
    id: 'exp-3',
    date: '17 Dec 2026',
    branch: 'Branch 1',
    category: 'Hostess and hosting',
    payee: 'Akwaaba Hospitality Desk',
    method: 'Cash',
    amount: 940,
    reference: 'VCH-B1-084',
  },
  {
    id: 'exp-4',
    date: '16 Dec 2026',
    branch: 'Branch 2',
    category: 'Missions, outreaches and crusades',
    payee: 'Ayeduase Outreach Team',
    method: 'MoMo',
    amount: 1850,
    reference: 'VCH-B2-112',
  },
  {
    id: 'exp-5',
    date: '15 Dec 2026',
    branch: 'Ahodwo (Main)',
    category: 'Administrative and general',
    payee: 'ECG Prepaid & Data Bundle',
    method: 'POS',
    amount: 1620,
    reference: 'REC-88301',
  },
];

const INITIAL_RECON: ReconLine[] = [
  {
    id: 'rec-1',
    date: '20 Dec 2026',
    source: 'MoMo',
    reference: 'MTN-8841209',
    description: 'MTN MoMo · Kofi Mensah',
    amount: 1450,
    status: 'Matched',
    matchedLedger: 'Tithes · Ahodwo (Main)',
  },
  {
    id: 'rec-2',
    date: '20 Dec 2026',
    source: 'Bank',
    reference: 'GCB-441082',
    description: 'GCB Transfer · Thanksgiving',
    amount: 4200,
    status: 'Matched',
    matchedLedger: 'Thanksgiving · Branch 1',
  },
  {
    id: 'rec-3',
    date: '19 Dec 2026',
    source: 'POS',
    reference: 'POS-990214',
    description: 'Terminal #02 · Settlement',
    amount: 3150,
    status: 'Unmatched',
  },
  {
    id: 'rec-4',
    date: '18 Dec 2026',
    source: 'MoMo',
    reference: 'TC-773190',
    description: 'Telecel Cash · Pledge inflow',
    amount: 2600,
    status: 'Unmatched',
  },
  {
    id: 'rec-5',
    date: '16 Dec 2026',
    source: 'Bank',
    reference: 'ABSA-619204',
    description: 'Direct credit · Unknown ref',
    amount: 1200,
    status: 'Unmatched',
  },
];

const INITIAL_WEEKLY_REPORTS: {
  id: string;
  branch: string;
  week: string;
  income: number;
  expenses: number;
  status: ReportStatus;
}[] = [
  {
    id: 'wr-1',
    branch: 'Ahodwo (Main)',
    week: '14–20 Dec 2026',
    income: 16270,
    expenses: 12270,
    status: 'Draft',
  },
  {
    id: 'wr-2',
    branch: 'Branch 1',
    week: '14–20 Dec 2026',
    income: 4200,
    expenses: 940,
    status: 'Submitted',
  },
  {
    id: 'wr-3',
    branch: 'Branch 2',
    week: '14–20 Dec 2026',
    income: 3150,
    expenses: 1850,
    status: 'Submitted',
  },
  {
    id: 'wr-4',
    branch: 'Branch 3',
    week: '14–20 Dec 2026',
    income: 2600,
    expenses: 680,
    status: 'Approved',
  },
];

function formatGhs(amount: number) {
  return `GHS ${amount.toLocaleString('en-GH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function reportStatusVariant(status: ReportStatus): StatusVariant {
  if (status === 'Approved') return 'active';
  if (status === 'Submitted') return 'info';
  return 'warning';
}

export function FinancePage() {
  const [activeTab, setActiveTab] = useState<FinanceTab>('income');
  const [incomeRows, setIncomeRows] = useState<IncomeEntry[]>(INITIAL_INCOME);
  const [expenseRows, setExpenseRows] =
    useState<ExpenseEntry[]>(INITIAL_EXPENSES);
  const [reconRows, setReconRows] = useState<ReconLine[]>(INITIAL_RECON);
  const [weeklyReports, setWeeklyReports] = useState(INITIAL_WEEKLY_REPORTS);
  const [toast, setToast] = useState<string | null>(null);

  // Income form state
  const [incBranch, setIncBranch] = useState(BRANCH_OPTIONS[0].name);
  const [incCategory, setIncCategory] = useState(INCOME_CATEGORIES[0]);
  const [incMethod, setIncMethod] = useState<PaymentMethod>('MoMo');
  const [incAmount, setIncAmount] = useState('');
  const [incAnonymous, setIncAnonymous] = useState(false);
  const [incMember, setIncMember] = useState('');
  const [incRef, setIncRef] = useState('');

  // Expense form state
  const [expBranch, setExpBranch] = useState(BRANCH_OPTIONS[0].name);
  const [expCategory, setExpCategory] = useState(EXPENSE_CATEGORIES[0]);
  const [expMethod, setExpMethod] = useState<PaymentMethod>('Bank');
  const [expAmount, setExpAmount] = useState('');
  const [expPayee, setExpPayee] = useState('');
  const [expRef, setExpRef] = useState('');

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2800);
  };

  const totals = useMemo(() => {
    const totalIncome = incomeRows.reduce((sum, r) => sum + r.amount, 0);
    const totalExpenses = expenseRows.reduce((sum, r) => sum + r.amount, 0);
    return {
      income: totalIncome,
      expenses: totalExpenses,
      net: totalIncome - totalExpenses,
    };
  }, [incomeRows, expenseRows]);

  const incomeByCategory = useMemo(() => {
    return INCOME_CATEGORIES.map((cat) => ({
      category: cat,
      total: incomeRows
        .filter((r) => r.category === cat)
        .reduce((sum, r) => sum + r.amount, 0),
    })).filter((item) => item.total > 0);
  }, [incomeRows]);

  const unmatchedCount = useMemo(
    () => reconRows.filter((r) => r.status === 'Unmatched').length,
    [reconRows]
  );

  const handleAddIncome = (e: FormEvent) => {
    e.preventDefault();
    const numericAmount = parseFloat(incAmount);
    if (isNaN(numericAmount) || numericAmount <= 0) return;
    const entry: IncomeEntry = {
      id: `inc-${Date.now()}`,
      date: '22 Dec 2026',
      branch: incBranch,
      category: incCategory,
      method: incMethod,
      amount: numericAmount,
      giver: incAnonymous ? 'Anonymous' : incMember.trim() || 'Service collection',
      reference: incRef.trim() || `${incMethod.toUpperCase()}-${Math.floor(100000 + Math.random() * 899999)}`,
    };
    setIncomeRows((prev) => [entry, ...prev]);
    setIncAmount('');
    setIncMember('');
    setIncRef('');
    setIncAnonymous(false);
    showToast(`Recorded ${formatGhs(numericAmount)} in ${incCategory}.`);
  };

  const handleAddExpense = (e: FormEvent) => {
    e.preventDefault();
    const numericAmount = parseFloat(expAmount);
    if (isNaN(numericAmount) || numericAmount <= 0) return;
    const entry: ExpenseEntry = {
      id: `exp-${Date.now()}`,
      date: '22 Dec 2026',
      branch: expBranch,
      category: expCategory,
      payee: expPayee.trim() || 'General Vendor',
      method: expMethod,
      amount: numericAmount,
      reference: expRef.trim() || `VCH-${Math.floor(1000 + Math.random() * 8999)}`,
    };
    setExpenseRows((prev) => [entry, ...prev]);
    setExpAmount('');
    setExpPayee('');
    setExpRef('');
    showToast(`Recorded expense of ${formatGhs(numericAmount)}.`);
  };

  const handleAdvanceReport = (id: string) => {
    setWeeklyReports((prev) =>
      prev.map((rep) => {
        if (rep.id !== id) return rep;
        const next: ReportStatus =
          rep.status === 'Draft' ? 'Submitted' : 'Approved';
        showToast(`${rep.branch} report moved to ${next}.`);
        return { ...rep, status: next };
      })
    );
  };

  const handleMatchLine = (id: string) => {
    setReconRows((prev) =>
      prev.map((line) =>
        line.id === id
          ? {
              ...line,
              status: 'Matched',
              matchedLedger: `Matched · ${line.source} entry`,
            }
          : line
      )
    );
    showToast('Statement line matched to ledger.');
  };

  const tabs: { id: FinanceTab; label: string; count?: number }[] = [
    { id: 'income', label: 'Income', count: incomeRows.length },
    { id: 'expenses', label: 'Expenses', count: expenseRows.length },
    { id: 'weekly', label: 'Weekly report' },
    { id: 'reconciliation', label: 'Reconciliation', count: unmatchedCount },
  ];

  return (
    <div className="space-y-6">
      {/* Hero band with overlapping KPI cards */}
      <div className="relative">
        <section className="gf-hero-gradient rounded-[28px] px-6 pb-20 pt-7 text-white sm:px-8 sm:pb-24">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-[#A6CE39] text-[#1B2A4E]">
                <Wallet className="h-5 w-5" />
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="text-[22px] font-bold text-white sm:text-[26px]">
                    Finance &amp; Giving
                  </h2>
                  <span className="rounded-full bg-white/12 px-3 py-1 text-xs font-medium text-white/80">
                    Sample data
                  </span>
                </div>
                <p className="mt-0.5 text-[13px] text-white/75">
                  Branch ledger across 7 income and 14 expense categories
                </p>
              </div>
            </div>
            {toast && (
              <div className="inline-flex items-center gap-2 rounded-full bg-[#A6CE39] px-4 py-2 text-[13px] font-bold text-[#1B2A4E]">
                <CheckCircle2 className="h-4 w-4" />
                {toast}
              </div>
            )}
          </div>
        </section>

        <div className="relative z-10 -mt-14 grid grid-cols-1 gap-5 px-2 sm:grid-cols-3 sm:px-4">
          <div className="gf-card gf-card-float gf-card-hover flex items-center gap-4 p-6">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[16px] bg-[#F1F8E0] text-[#1B2A4E]">
              <ArrowDownRight className="h-6 w-6 text-[#3BA776]" />
            </span>
            <div className="h-10 w-px bg-[#E8ECF5]" />
            <div className="min-w-0">
              <p className="text-[24px] font-bold leading-tight text-[#1B2A4E] tabular-nums xl:text-[28px]">
                {totals.income.toLocaleString('en-GH')}
              </p>
              <p className="text-[13px] font-medium text-[#8A919A]">
                Monthly income (GHS)
              </p>
            </div>
          </div>

          <div className="gf-card gf-card-float gf-card-hover flex items-center gap-4 p-6">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[16px] bg-[#E5534B]/12 text-[#E5534B]">
              <ArrowUpRight className="h-6 w-6" />
            </span>
            <div className="h-10 w-px bg-[#E8ECF5]" />
            <div className="min-w-0">
              <p className="text-[24px] font-bold leading-tight text-[#1B2A4E] tabular-nums xl:text-[28px]">
                {totals.expenses.toLocaleString('en-GH')}
              </p>
              <p className="text-[13px] font-medium text-[#8A919A]">
                Expenses (GHS)
              </p>
            </div>
          </div>

          <div className="gf-card gf-card-float gf-card-hover flex items-center gap-4 p-6">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[16px] bg-[#E8ECF5] text-[#1B2A4E]">
              <Wallet className="h-6 w-6" />
            </span>
            <div className="h-10 w-px bg-[#E8ECF5]" />
            <div className="min-w-0">
              <p className="text-[24px] font-bold leading-tight text-[#1B2A4E] tabular-nums xl:text-[28px]">
                {totals.net.toLocaleString('en-GH')}
              </p>
              <p className="text-[13px] font-medium text-[#8A919A]">
                Net surplus (GHS)
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Pill tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex min-h-[42px] items-center gap-2 rounded-full px-5 text-[13px] font-semibold transition-colors ${
                active
                  ? 'bg-[#1B2A4E] text-white'
                  : 'bg-white text-[#5C636B] shadow-[0_4px_14px_rgba(27,42,78,0.05)] hover:bg-[#E8ECF5] hover:text-[#1B2A4E]'
              }`}
            >
              <span>{tab.label}</span>
              {typeof tab.count === 'number' && (
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                    active
                      ? 'bg-[#A6CE39] text-[#1B2A4E]'
                      : 'bg-[#F2F4F8] text-[#1B2A4E]'
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Tab 1: Income */}
      {activeTab === 'income' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleAddIncome}
            className="gf-card space-y-4 p-6 lg:col-span-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[16px] font-semibold text-[#1B2A4E]">
                Record income
              </h3>
              <StatusPill label="7 categories" variant="accent" />
            </div>

            <FormField label="Branch" id="inc-branch" required>
              <select
                id="inc-branch"
                value={incBranch}
                onChange={(e) => setIncBranch(e.target.value)}
                className={inputBaseClasses}
              >
                {BRANCH_OPTIONS.map((b) => (
                  <option key={b.id} value={b.name}>
                    {b.name}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField label="Income category" id="inc-cat" required>
              <select
                id="inc-cat"
                value={incCategory}
                onChange={(e) => setIncCategory(e.target.value)}
                className={inputBaseClasses}
              >
                {INCOME_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </FormField>

            <div className="space-y-2">
              <span className="block text-[11.5px] font-bold uppercase tracking-[0.06em] text-[#2B4373]">
                Payment method
              </span>
              <GfSegmented
                options={PAYMENT_METHODS}
                value={incMethod}
                onChange={setIncMethod}
                columns={4}
                size="sm"
              />
            </div>

            <FormField label="Amount" id="inc-amount" required prefix="₵">
              <input
                id="inc-amount"
                type="number"
                min="1"
                step="0.01"
                required
                placeholder="1250.00"
                value={incAmount}
                onChange={(e) => setIncAmount(e.target.value)}
                className={`${inputBaseClasses} tabular-nums`}
              />
            </FormField>

            <GfToggle
              checked={incAnonymous}
              onChange={setIncAnonymous}
              label="Anonymous giver"
              description="Keep identity hidden on receipt"
            />

            {!incAnonymous && (
              <FormField label="Member / source (optional)" id="inc-member">
                <input
                  id="inc-member"
                  type="text"
                  placeholder="e.g. Kofi Mensah"
                  value={incMember}
                  onChange={(e) => setIncMember(e.target.value)}
                  className={inputBaseClasses}
                />
              </FormField>
            )}

            <FormField label="Reference (optional)" id="inc-ref">
              <input
                id="inc-ref"
                type="text"
                placeholder="e.g. MTN-8841209"
                value={incRef}
                onChange={(e) => setIncRef(e.target.value)}
                className={inputBaseClasses}
              />
            </FormField>

            <button
              type="submit"
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[#A6CE39] px-5 text-[13px] font-bold text-[#1B2A4E] transition-colors hover:bg-[#97be2f]"
            >
              <Plus className="h-4 w-4" strokeWidth={2.5} />
              Add income entry
            </button>
          </form>

          <section className="gf-card p-6 lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
              <h3 className="text-[16px] font-semibold text-[#1B2A4E]">
                Income ledger
              </h3>
              <span className="text-[13px] font-medium text-[#8A919A] tabular-nums">
                Total {formatGhs(totals.income)}
              </span>
            </div>

            {/* Desktop table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-[13px]">
                <thead>
                  <tr className="border-b border-[#D6DCE8] text-[#8A919A]">
                    <th className="pb-3 pr-3 font-semibold">#</th>
                    <th className="pb-3 pr-3 font-semibold">Category</th>
                    <th className="pb-3 pr-3 font-semibold">Branch</th>
                    <th className="pb-3 pr-3 font-semibold">Method</th>
                    <th className="pb-3 pr-3 font-semibold">Reference</th>
                    <th className="pb-3 text-right font-semibold">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D6DCE8]">
                  {incomeRows.map((row, idx) => (
                    <tr key={row.id} className="hover:bg-[#F8F9FC]">
                      <td className="py-3.5 pr-3 text-[#8A919A] tabular-nums">
                        {String(idx + 1).padStart(2, '0')}
                      </td>
                      <td className="py-3.5 pr-3">
                        <p className="font-semibold text-[#1B2A4E]">
                          {row.category}
                        </p>
                        <p className="text-xs text-[#8A919A]">
                          {row.giver} · {row.date}
                        </p>
                      </td>
                      <td className="py-3.5 pr-3 text-[#363F48]">
                        {row.branch}
                      </td>
                      <td className="py-3.5 pr-3">
                        <StatusPill label={row.method} variant="info" />
                      </td>
                      <td className="py-3.5 pr-3 font-mono text-xs text-[#5C636B]">
                        {row.reference}
                      </td>
                      <td className="py-3.5 text-right font-bold text-[#1B2A4E] tabular-nums">
                        {formatGhs(row.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile cards */}
            <div className="space-y-3 md:hidden">
              {incomeRows.map((row) => (
                <div
                  key={row.id}
                  className="rounded-[14px] bg-[#F2F4F8] p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-[#1B2A4E]">
                        {row.category}
                      </p>
                      <p className="text-xs text-[#8A919A]">
                        {row.branch} · {row.giver}
                      </p>
                    </div>
                    <StatusPill label={row.method} variant="info" />
                  </div>
                  <div className="mt-3 flex items-center justify-between text-[13px]">
                    <span className="font-mono text-xs text-[#5C636B]">
                      {row.reference}
                    </span>
                    <span className="font-bold text-[#1B2A4E] tabular-nums">
                      {formatGhs(row.amount)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* Tab 2: Expenses */}
      {activeTab === 'expenses' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleAddExpense}
            className="gf-card space-y-4 p-6 lg:col-span-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[16px] font-semibold text-[#1B2A4E]">
                Record expense
              </h3>
              <StatusPill label="14 categories" variant="info" />
            </div>

            <FormField label="Branch" id="exp-branch" required>
              <select
                id="exp-branch"
                value={expBranch}
                onChange={(e) => setExpBranch(e.target.value)}
                className={inputBaseClasses}
              >
                {BRANCH_OPTIONS.map((b) => (
                  <option key={b.id} value={b.name}>
                    {b.name}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField label="Expense category" id="exp-cat" required>
              <select
                id="exp-cat"
                value={expCategory}
                onChange={(e) => setExpCategory(e.target.value)}
                className={inputBaseClasses}
              >
                {EXPENSE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField label="Payee" id="exp-payee" required>
              <input
                id="exp-payee"
                type="text"
                required
                placeholder="e.g. Kumasi Audio Systems"
                value={expPayee}
                onChange={(e) => setExpPayee(e.target.value)}
                className={inputBaseClasses}
              />
            </FormField>

            <div className="space-y-2">
              <span className="block text-[11.5px] font-bold uppercase tracking-[0.06em] text-[#2B4373]">
                Payment method
              </span>
              <GfSegmented
                options={PAYMENT_METHODS}
                value={expMethod}
                onChange={setExpMethod}
                columns={4}
                size="sm"
              />
            </div>

            <FormField label="Amount" id="exp-amount" required prefix="₵">
              <input
                id="exp-amount"
                type="number"
                min="1"
                step="0.01"
                required
                placeholder="950.00"
                value={expAmount}
                onChange={(e) => setExpAmount(e.target.value)}
                className={`${inputBaseClasses} tabular-nums`}
              />
            </FormField>

            <FormField label="Voucher / reference" id="exp-ref">
              <input
                id="exp-ref"
                type="text"
                placeholder="e.g. VCH-2291"
                value={expRef}
                onChange={(e) => setExpRef(e.target.value)}
                className={inputBaseClasses}
              />
            </FormField>

            <button
              type="submit"
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[#A6CE39] px-5 text-[13px] font-bold text-[#1B2A4E] transition-colors hover:bg-[#97be2f]"
            >
              <Plus className="h-4 w-4" strokeWidth={2.5} />
              Add expense entry
            </button>
          </form>

          <section className="gf-card p-6 lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
              <h3 className="text-[16px] font-semibold text-[#1B2A4E]">
                Expense ledger
              </h3>
              <span className="text-[13px] font-medium text-[#8A919A] tabular-nums">
                Total {formatGhs(totals.expenses)}
              </span>
            </div>

            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-[13px]">
                <thead>
                  <tr className="border-b border-[#D6DCE8] text-[#8A919A]">
                    <th className="pb-3 pr-3 font-semibold">#</th>
                    <th className="pb-3 pr-3 font-semibold">Category</th>
                    <th className="pb-3 pr-3 font-semibold">Payee</th>
                    <th className="pb-3 pr-3 font-semibold">Method</th>
                    <th className="pb-3 pr-3 font-semibold">Ref</th>
                    <th className="pb-3 text-right font-semibold">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D6DCE8]">
                  {expenseRows.map((row, idx) => (
                    <tr key={row.id} className="hover:bg-[#F8F9FC]">
                      <td className="py-3.5 pr-3 text-[#8A919A] tabular-nums">
                        {String(idx + 1).padStart(2, '0')}
                      </td>
                      <td className="py-3.5 pr-3">
                        <p className="font-semibold text-[#1B2A4E]">
                          {row.category}
                        </p>
                        <p className="text-xs text-[#8A919A]">
                          {row.branch} · {row.date}
                        </p>
                      </td>
                      <td className="py-3.5 pr-3 text-[#363F48]">{row.payee}</td>
                      <td className="py-3.5 pr-3">
                        <StatusPill label={row.method} variant="neutral" />
                      </td>
                      <td className="py-3.5 pr-3 font-mono text-xs text-[#5C636B]">
                        {row.reference}
                      </td>
                      <td className="py-3.5 text-right font-bold text-[#1B2A4E] tabular-nums">
                        {formatGhs(row.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="space-y-3 md:hidden">
              {expenseRows.map((row) => (
                <div
                  key={row.id}
                  className="rounded-[14px] bg-[#F2F4F8] p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-[#1B2A4E]">
                        {row.category}
                      </p>
                      <p className="text-xs text-[#8A919A]">
                        {row.payee} · {row.branch}
                      </p>
                    </div>
                    <StatusPill label={row.method} variant="neutral" />
                  </div>
                  <div className="mt-3 flex items-center justify-between text-[13px]">
                    <span className="font-mono text-xs text-[#5C636B]">
                      {row.reference}
                    </span>
                    <span className="font-bold text-[#1B2A4E] tabular-nums">
                      {formatGhs(row.amount)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* Tab 3: Weekly report */}
      {activeTab === 'weekly' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="gf-card space-y-4 p-6 lg:col-span-5">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-[#F1F8E0] text-[#1B2A4E]">
                <FileSpreadsheet className="h-5 w-5" />
              </span>
              <h3 className="text-[16px] font-semibold text-[#1B2A4E]">
                Income by category
              </h3>
            </div>
            <div className="space-y-3">
              {incomeByCategory.map((item) => {
                const pct =
                  totals.income > 0
                    ? Math.round((item.total / totals.income) * 100)
                    : 0;
                return (
                  <div
                    key={item.category}
                    className="rounded-[14px] bg-[#F2F4F8] p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-[13px]">
                      <span className="font-semibold text-[#1B2A4E]">
                        {item.category}
                      </span>
                      <span className="font-bold text-[#1B2A4E] tabular-nums">
                        {formatGhs(item.total)}
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#E2E6EE]">
                      <div
                        className="h-full rounded-full bg-[#A6CE39]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="gf-card space-y-4 p-6 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[16px] font-semibold text-[#1B2A4E]">
                Branch weekly submissions
              </h3>
              <span className="text-[13px] font-medium text-[#8A919A]">
                Draft → Submitted → Approved
              </span>
            </div>

            <div className="space-y-3">
              {weeklyReports.map((rep) => (
                <div
                  key={rep.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-[14px] bg-[#F2F4F8] p-4"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <p className="font-semibold text-[#1B2A4E]">
                        {rep.branch}
                      </p>
                      <StatusPill
                        label={rep.status}
                        variant={reportStatusVariant(rep.status)}
                      />
                    </div>
                    <p className="mt-1 text-xs text-[#8A919A] tabular-nums">
                      {rep.week} · Net {formatGhs(rep.income - rep.expenses)}
                    </p>
                  </div>

                  {rep.status !== 'Approved' ? (
                    <button
                      type="button"
                      onClick={() => handleAdvanceReport(rep.id)}
                      className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-4 text-xs font-bold transition-colors ${
                        rep.status === 'Draft'
                          ? 'bg-[#1B2A4E] text-white hover:bg-[#2B4373]'
                          : 'bg-[#A6CE39] text-[#1B2A4E] hover:bg-[#97be2f]'
                      }`}
                    >
                      {rep.status === 'Draft' ? (
                        <>
                          <Send className="h-3.5 w-3.5" />
                          Submit
                        </>
                      ) : (
                        <>
                          <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
                          Approve
                        </>
                      )}
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3BA776]">
                      <CheckCircle2 className="h-4 w-4" />
                      Closed
                    </span>
                  )}
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* Tab 4: Reconciliation */}
      {activeTab === 'reconciliation' && (
        <section className="gf-card p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-[#E8ECF5] text-[#1B2A4E]">
                <GitCompare className="h-5 w-5" />
              </span>
              <div>
                <h3 className="text-[16px] font-semibold text-[#1B2A4E]">
                  Statement reconciliation
                </h3>
                <p className="text-xs text-[#8A919A]">
                  MoMo, POS, and Bank statement lines
                </p>
              </div>
            </div>
            <StatusPill
              label={`${unmatchedCount} unmatched`}
              variant={unmatchedCount > 0 ? 'warning' : 'active'}
            />
          </div>

          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr className="border-b border-[#D6DCE8] text-[#8A919A]">
                  <th className="pb-3 pr-3 font-semibold">#</th>
                  <th className="pb-3 pr-3 font-semibold">Statement line</th>
                  <th className="pb-3 pr-3 font-semibold">Channel</th>
                  <th className="pb-3 pr-3 font-semibold">Reference</th>
                  <th className="pb-3 pr-3 font-semibold">Status</th>
                  <th className="pb-3 pr-3 text-right font-semibold">Amount</th>
                  <th className="pb-3 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D6DCE8]">
                {reconRows.map((line, idx) => (
                  <tr key={line.id} className="hover:bg-[#F8F9FC]">
                    <td className="py-3.5 pr-3 text-[#8A919A] tabular-nums">
                      {String(idx + 1).padStart(2, '0')}
                    </td>
                    <td className="py-3.5 pr-3">
                      <p className="font-semibold text-[#1B2A4E]">
                        {line.description}
                      </p>
                      <p className="text-xs text-[#8A919A]">
                        {line.matchedLedger || line.date}
                      </p>
                    </td>
                    <td className="py-3.5 pr-3">
                      <StatusPill label={line.source} variant="info" />
                    </td>
                    <td className="py-3.5 pr-3 font-mono text-xs text-[#5C636B]">
                      {line.reference}
                    </td>
                    <td className="py-3.5 pr-3">
                      <StatusPill
                        label={line.status}
                        variant={line.status === 'Matched' ? 'active' : 'warning'}
                      />
                    </td>
                    <td className="py-3.5 pr-3 text-right font-bold text-[#1B2A4E] tabular-nums">
                      {formatGhs(line.amount)}
                    </td>
                    <td className="py-3.5 text-right">
                      {line.status === 'Unmatched' ? (
                        <button
                          type="button"
                          onClick={() => handleMatchLine(line.id)}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-full bg-[#A6CE39] px-4 text-xs font-bold text-[#1B2A4E] hover:bg-[#97be2f]"
                        >
                          <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
                          Match
                        </button>
                      ) : (
                        <span className="text-xs font-semibold text-[#3BA776]">
                          Verified
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="space-y-3 md:hidden">
            {reconRows.map((line) => (
              <div key={line.id} className="rounded-[14px] bg-[#F2F4F8] p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-[#1B2A4E]">
                      {line.description}
                    </p>
                    <p className="text-xs text-[#8A919A]">
                      {line.source} · {line.reference}
                    </p>
                  </div>
                  <StatusPill
                    label={line.status}
                    variant={line.status === 'Matched' ? 'active' : 'warning'}
                  />
                </div>
                <div className="mt-3 flex items-center justify-between">
                  <span className="font-bold text-[#1B2A4E] tabular-nums">
                    {formatGhs(line.amount)}
                  </span>
                  {line.status === 'Unmatched' && (
                    <button
                      type="button"
                      onClick={() => handleMatchLine(line.id)}
                      className="inline-flex min-h-[38px] items-center gap-1 rounded-full bg-[#A6CE39] px-4 text-xs font-bold text-[#1B2A4E]"
                    >
                      <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
                      Match
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
