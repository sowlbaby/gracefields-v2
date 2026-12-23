import { FormEvent, useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  CreditCard,
  Landmark,
  Plus,
  Receipt,
  Scale,
  Target,
} from 'lucide-react';
import {
  FINANCE_BRANCH_LIST,
  INITIAL_PHASE_F_SETTINGS,
  PhaseFSettingsState,
  formatReceiptPreview,
} from '../../data/financeSettingsData';
import {
  GfSegmented,
  GfToggle,
  Modal,
  StatusPill,
  inputBaseClasses,
} from '../ui';
import {
  SettingField,
  SettingsAuditFooter,
  SettingsCard,
  SettingsSubNav,
  StickySaveBar,
  SubNavItem,
} from './SettingsPrimitives';

export type FinanceSubTab =
  | 'income-categories'
  | 'expense-categories'
  | 'funds-campaigns'
  | 'payment-methods'
  | 'bank-accounts'
  | 'finance-controls'
  | 'giving-receipts';

const BASE_NAV: SubNavItem[] = [
  { id: 'income-categories', label: 'Income codes', icon: <ArrowDownRight className="h-4 w-4" /> },
  { id: 'expense-categories', label: 'Expense codes', icon: <ArrowUpRight className="h-4 w-4" /> },
  { id: 'funds-campaigns', label: 'Campaigns', icon: <Target className="h-4 w-4" /> },
  { id: 'payment-methods', label: 'Payments', icon: <CreditCard className="h-4 w-4" /> },
  { id: 'bank-accounts', label: 'Accounts', icon: <Landmark className="h-4 w-4" /> },
  { id: 'finance-controls', label: 'Controls', icon: <Scale className="h-4 w-4" /> },
  { id: 'giving-receipts', label: 'Receipts', icon: <Receipt className="h-4 w-4" /> },
];

export function FinanceSettingsSection({
  activeSubTab,
  onChangeSubTab,
}: {
  activeSubTab: FinanceSubTab;
  onChangeSubTab: (tab: FinanceSubTab) => void;
}) {
  const [saved, setSaved] = useState<PhaseFSettingsState>(INITIAL_PHASE_F_SETTINGS);
  const [draft, setDraft] = useState<PhaseFSettingsState>(INITIAL_PHASE_F_SETTINGS);
  const [lastChanged, setLastChanged] = useState('Ama Owusu, 12 Dec');
  const [toast, setToast] = useState<string | null>(null);

  // Quick-add states
  const [newIncCode, setNewIncCode] = useState('');
  const [newIncName, setNewIncName] = useState('');
  const [newIncColor, setNewIncColor] = useState('#2B4373');

  const [newExpCode, setNewExpCode] = useState('');
  const [newExpName, setNewExpName] = useState('');
  const [newExpBudget, setNewExpBudget] = useState(25000);

  // Campaign modal
  const [campOpen, setCampOpen] = useState(false);
  const [campName, setCampName] = useState('');
  const [campTarget, setCampTarget] = useState(100000);
  const [campStart, setCampStart] = useState('2027-01-01');
  const [campEnd, setCampEnd] = useState('2027-12-31');

  // Account modal
  const [accOpen, setAccOpen] = useState(false);
  const [accBranch, setAccBranch] = useState('Ahodwo (Main)');
  const [accKind, setAccKind] = useState<'Bank' | 'MoMo'>('Bank');
  const [accProvider, setAccProvider] = useState('');
  const [accName, setAccName] = useState('');
  const [accLast4, setAccLast4] = useState('');
  const [accBalance, setAccBalance] = useState(0);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2600);
  };

  const dirty = useMemo(
    () => JSON.stringify(draft) !== JSON.stringify(saved),
    [draft, saved]
  );

  const navItems: SubNavItem[] = useMemo(
    () =>
      BASE_NAV.map((item) =>
        item.id === activeSubTab && dirty ? { ...item, badge: 'Unsaved' } : item
      ),
    [activeSubTab, dirty]
  );

  const receiptPreview = useMemo(
    () => formatReceiptPreview(draft.controls),
    [draft.controls]
  );

  const smsRendered = useMemo(
    () =>
      draft.receipts.smsTemplate
        .replace('{first_name}', 'Kofi')
        .replace('{category}', 'Tithe')
        .replace('{amount}', '450.00')
        .replace('{branch}', 'Ahodwo (Main)')
        .replace('{receipt_no}', receiptPreview),
    [draft.receipts.smsTemplate, receiptPreview]
  );

  const handleAddIncome = (e: FormEvent) => {
    e.preventDefault();
    if (!newIncName.trim()) return;
    setDraft((p) => ({
      ...p,
      incomeCategories: [
        ...p.incomeCategories,
        {
          id: `in-${Date.now()}`,
          code: newIncCode.trim() || `INC-${101 + p.incomeCategories.length}`,
          name: newIncName.trim(),
          color: newIncColor,
          active: true,
        },
      ],
    }));
    setNewIncCode('');
    setNewIncName('');
  };

  const handleAddExpense = (e: FormEvent) => {
    e.preventDefault();
    if (!newExpName.trim()) return;
    setDraft((p) => ({
      ...p,
      expenseCategories: [
        ...p.expenseCategories,
        {
          id: `ex-${Date.now()}`,
          code: newExpCode.trim() || `EXP-${201 + p.expenseCategories.length}`,
          name: newExpName.trim(),
          budgetGhs: Math.max(0, newExpBudget),
          active: true,
        },
      ],
    }));
    setNewExpCode('');
    setNewExpName('');
    setNewExpBudget(25000);
  };

  const handleAddCampaign = (e: FormEvent) => {
    e.preventDefault();
    if (!campName.trim()) return;
    setDraft((p) => ({
      ...p,
      campaigns: [
        ...p.campaigns,
        {
          id: `cp-${Date.now()}`,
          name: campName.trim(),
          targetGhs: Math.max(1000, campTarget),
          raisedGhs: 0,
          startDate: campStart,
          endDate: campEnd,
          active: true,
        },
      ],
    }));
    setCampName('');
    setCampOpen(false);
    showToast('Campaign added.');
  };

  const handleAddAccount = (e: FormEvent) => {
    e.preventDefault();
    if (!accProvider.trim() || !accName.trim()) return;
    const digits = accLast4.replace(/\D/g, '').slice(-4).padStart(4, '0');
    setDraft((p) => ({
      ...p,
      accounts: [
        ...p.accounts,
        {
          id: `ac-${Date.now()}`,
          branch: accBranch,
          kind: accKind,
          provider: accProvider.trim(),
          accountName: accName.trim(),
          maskedNumber: `•••• ${digits}`,
          openingBalanceGhs: Math.max(0, accBalance),
        },
      ],
    }));
    setAccProvider('');
    setAccName('');
    setAccLast4('');
    setAccBalance(0);
    setAccOpen(false);
    showToast('Account added.');
  };

  return (
    <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
      <SettingsSubNav
        title="Finance"
        items={navItems}
        activeId={activeSubTab}
        onSelect={(id) => onChangeSubTab(id as FinanceSubTab)}
      />

      <div className="min-w-0 flex-1 space-y-6 pb-20">
        {toast && (
          <div className="inline-flex items-center gap-2 rounded-full bg-[#3BA776]/14 px-4 py-2 text-[13px] font-bold text-[#237550]">
            <CheckCircle2 className="h-4 w-4" />
            {toast}
          </div>
        )}

        {/* === 1. INCOME CATEGORIES === */}
        {activeSubTab === 'income-categories' && (
          <SettingsCard
            title="Income categories"
            tooltip="Used across Sunday count sheets, MoMo receipts, and annual statements."
          >
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-left text-[13px]">
                <thead>
                  <tr className="border-b border-[#D6DCE8] text-[#8A919A]">
                    <th className="pb-3 font-semibold">Code</th>
                    <th className="pb-3 font-semibold">Category</th>
                    <th className="pb-3 text-center font-semibold">Colour</th>
                    <th className="pb-3 text-right font-semibold">Active</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D6DCE8]">
                  {draft.incomeCategories.map((cat) => (
                    <tr key={cat.id} className={cat.active ? '' : 'opacity-55'}>
                      <td className="py-3 font-mono text-xs font-bold text-[#2B4373]">
                        {cat.code}
                      </td>
                      <td className="py-3 font-bold text-[#1B2A4E]">
                        {cat.name}
                      </td>
                      <td className="py-3 text-center">
                        <input
                          type="color"
                          aria-label={`${cat.name} colour`}
                          value={cat.color}
                          onChange={(e) =>
                            setDraft((p) => ({
                              ...p,
                              incomeCategories: p.incomeCategories.map((c) =>
                                c.id === cat.id
                                  ? { ...c, color: e.target.value }
                                  : c
                              ),
                            }))
                          }
                          className="h-7 w-10 cursor-pointer rounded-md border border-[#E3E8F2] bg-white p-0.5"
                        />
                      </td>
                      <td className="py-3 text-right">
                        <input
                          type="checkbox"
                          aria-label={`Toggle ${cat.name}`}
                          checked={cat.active}
                          onChange={(e) =>
                            setDraft((p) => ({
                              ...p,
                              incomeCategories: p.incomeCategories.map((c) =>
                                c.id === cat.id
                                  ? { ...c, active: e.target.checked }
                                  : c
                              ),
                            }))
                          }
                          className="gf-checkbox"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <form
              onSubmit={handleAddIncome}
              className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-[120px_1fr_56px_auto]"
            >
              <input
                type="text"
                placeholder="INC-109"
                value={newIncCode}
                onChange={(e) => setNewIncCode(e.target.value)}
                className={inputBaseClasses}
              />
              <input
                type="text"
                placeholder="New income category..."
                value={newIncName}
                onChange={(e) => setNewIncName(e.target.value)}
                className={inputBaseClasses}
              />
              <input
                type="color"
                aria-label="New category colour"
                value={newIncColor}
                onChange={(e) => setNewIncColor(e.target.value)}
                className="h-[46px] w-full cursor-pointer rounded-[14px] border border-[#E3E8F2] bg-white p-1"
              />
              <button
                type="submit"
                className="inline-flex min-h-[46px] items-center justify-center gap-1 rounded-full bg-[#A6CE39] px-5 text-[13px] font-bold text-[#1B2A4E]"
              >
                <Plus className="h-4 w-4" strokeWidth={2.5} />
                Add
              </button>
            </form>
          </SettingsCard>
        )}

        {/* === 2. EXPENSE CATEGORIES & BUDGET LINES === */}
        {activeSubTab === 'expense-categories' && (
          <SettingsCard
            title="Expense codes & budgets"
            tooltip="Annual GHS budget caps for each operational expense line."
          >
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-[13px]">
                <thead>
                  <tr className="border-b border-[#D6DCE8] text-[#8A919A]">
                    <th className="pb-3 font-semibold">Code</th>
                    <th className="pb-3 font-semibold">Line item</th>
                    <th className="pb-3 text-right font-semibold">Budget (GHS)</th>
                    <th className="pb-3 text-right font-semibold">Active</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D6DCE8]">
                  {draft.expenseCategories.map((ex) => (
                    <tr key={ex.id} className={ex.active ? '' : 'opacity-55'}>
                      <td className="py-3 font-mono text-xs font-bold text-[#2B4373]">
                        {ex.code}
                      </td>
                      <td className="py-3 font-bold text-[#1B2A4E]">
                        {ex.name}
                      </td>
                      <td className="py-3 text-right">
                        <input
                          type="number"
                          min={0}
                          step={500}
                          aria-label={`${ex.name} budget`}
                          value={ex.budgetGhs}
                          onChange={(e) =>
                            setDraft((p) => ({
                              ...p,
                              expenseCategories: p.expenseCategories.map((row) =>
                                row.id === ex.id
                                  ? {
                                      ...row,
                                      budgetGhs: Math.max(
                                        0,
                                        Number(e.target.value) || 0
                                      ),
                                    }
                                  : row
                              ),
                            }))
                          }
                          className="gf-input ml-auto min-h-[36px] w-32 px-2.5 text-right text-xs font-bold tabular-nums"
                        />
                      </td>
                      <td className="py-3 text-right">
                        <input
                          type="checkbox"
                          aria-label={`Toggle ${ex.name}`}
                          checked={ex.active}
                          onChange={(e) =>
                            setDraft((p) => ({
                              ...p,
                              expenseCategories: p.expenseCategories.map((row) =>
                                row.id === ex.id
                                  ? { ...row, active: e.target.checked }
                                  : row
                              ),
                            }))
                          }
                          className="gf-checkbox"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <form
              onSubmit={handleAddExpense}
              className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-[120px_1fr_140px_auto]"
            >
              <input
                type="text"
                placeholder="EXP-207"
                value={newExpCode}
                onChange={(e) => setNewExpCode(e.target.value)}
                className={inputBaseClasses}
              />
              <input
                type="text"
                placeholder="Expense line item..."
                value={newExpName}
                onChange={(e) => setNewExpName(e.target.value)}
                className={inputBaseClasses}
              />
              <input
                type="number"
                min={0}
                value={newExpBudget}
                onChange={(e) => setNewExpBudget(Number(e.target.value) || 0)}
                className={inputBaseClasses}
              />
              <button
                type="submit"
                className="inline-flex min-h-[46px] items-center justify-center gap-1 rounded-full bg-[#A6CE39] px-5 text-[13px] font-bold text-[#1B2A4E]"
              >
                <Plus className="h-4 w-4" strokeWidth={2.5} />
                Add
              </button>
            </form>
          </SettingsCard>
        )}

        {/* === 3. FUNDS & CAMPAIGNS === */}
        {activeSubTab === 'funds-campaigns' && (
          <div className="space-y-5">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setCampOpen(true)}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[#A6CE39] px-5 text-[13px] font-bold text-[#1B2A4E]"
              >
                <Plus className="h-4 w-4" strokeWidth={2.5} />
                Add campaign
              </button>
            </div>

            <div className="grid grid-cols-1 gap-5">
              {draft.campaigns.map((cp) => {
                const pct = Math.min(
                  100,
                  Math.round((cp.raisedGhs / Math.max(1, cp.targetGhs)) * 100)
                );
                return (
                  <SettingsCard
                    key={cp.id}
                    title={cp.name}
                    action={
                      <StatusPill
                        label={cp.active ? `${pct}% reached` : 'Closed'}
                        variant={cp.active ? 'active' : 'neutral'}
                      />
                    }
                  >
                    <div className="h-3 w-full overflow-hidden rounded-full bg-[#F2F4F8]">
                      <div
                        className="h-full rounded-full bg-[#A6CE39] transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-[13px]">
                      <span className="font-bold tabular-nums text-[#1B2A4E]">
                        GHS {cp.raisedGhs.toLocaleString('en-GH')}{' '}
                        <span className="font-medium text-[#8A919A]">
                          of GHS {cp.targetGhs.toLocaleString('en-GH')}
                        </span>
                      </span>
                      <span className="text-xs font-medium tabular-nums text-[#8A919A]">
                        {cp.startDate} → {cp.endDate}
                      </span>
                    </div>
                  </SettingsCard>
                );
              })}
            </div>
          </div>
        )}

        {/* === 4. PAYMENT METHODS === */}
        {activeSubTab === 'payment-methods' && (
          <SettingsCard
            title="Payment methods per branch"
            tooltip="Enable or restrict Cash, Mobile Money, POS, and bank channels per campus."
          >
            <div className="space-y-4">
              {draft.paymentMethods.map((pm) => (
                <div
                  key={pm.id}
                  className="rounded-[16px] bg-[#F6F8FC] p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-[14.5px] font-bold text-[#1B2A4E]">
                        {pm.name}
                      </p>
                      <p className="text-xs text-[#8A919A]">{pm.provider}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((p) => ({
                          ...p,
                          paymentMethods: p.paymentMethods.map((m) =>
                            m.id === pm.id
                              ? {
                                  ...m,
                                  enabledAll: !m.enabledAll,
                                  branches: !m.enabledAll
                                    ? [...FINANCE_BRANCH_LIST]
                                    : ['Ahodwo (Main)'],
                                }
                              : m
                          ),
                        }))
                      }
                      className={`rounded-full px-3.5 py-1.5 text-[11.5px] font-bold transition-colors ${
                        pm.enabledAll
                          ? 'bg-[#1B2A4E] text-[#A6CE39]'
                          : 'bg-white text-[#5C636B] hover:text-[#1B2A4E]'
                      }`}
                    >
                      {pm.enabledAll ? 'All branches' : 'Custom branches'}
                    </button>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {FINANCE_BRANCH_LIST.map((br) => {
                      const on = pm.branches.includes(br);
                      return (
                        <button
                          key={br}
                          type="button"
                          onClick={() =>
                            setDraft((p) => ({
                              ...p,
                              paymentMethods: p.paymentMethods.map((m) => {
                                if (m.id !== pm.id) return m;
                                const next = on
                                  ? m.branches.filter((x) => x !== br)
                                  : [...m.branches, br];
                                return {
                                  ...m,
                                  branches: next,
                                  enabledAll:
                                    next.length === FINANCE_BRANCH_LIST.length,
                                };
                              }),
                            }))
                          }
                          className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition-colors ${
                            on
                              ? 'bg-[#F1F8E0] text-[#1B2A4E] ring-1 ring-[#A6CE39]'
                              : 'bg-white text-[#8A919A]'
                          }`}
                        >
                          {br.replace(' (Main)', '')}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </SettingsCard>
        )}

        {/* === 5. BANK & MOMO ACCOUNTS === */}
        {activeSubTab === 'bank-accounts' && (
          <div className="space-y-5">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setAccOpen(true)}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[#A6CE39] px-5 text-[13px] font-bold text-[#1B2A4E]"
              >
                <Plus className="h-4 w-4" strokeWidth={2.5} />
                Add account
              </button>
            </div>

            <SettingsCard
              title="Bank & MoMo accounts"
              tooltip="Account numbers stay masked except the last 4 digits for security."
            >
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-[#D6DCE8] text-[#8A919A]">
                      <th className="pb-3 font-semibold">Branch</th>
                      <th className="pb-3 font-semibold">Provider</th>
                      <th className="pb-3 font-semibold">Account name</th>
                      <th className="pb-3 font-semibold">Number</th>
                      <th className="pb-3 text-right font-semibold">
                        Opening (GHS)
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#D6DCE8]">
                    {draft.accounts.map((acc) => (
                      <tr key={acc.id}>
                        <td className="py-3 font-bold text-[#1B2A4E]">
                          {acc.branch}
                        </td>
                        <td className="py-3">
                          <StatusPill
                            label={`${acc.kind} · ${acc.provider}`}
                            variant={acc.kind === 'Bank' ? 'info' : 'warning'}
                          />
                        </td>
                        <td className="py-3 text-[#363F48]">{acc.accountName}</td>
                        <td className="py-3 font-mono text-xs font-bold text-[#2B4373]">
                          {acc.maskedNumber}
                        </td>
                        <td className="py-3 text-right font-bold tabular-nums text-[#1B2A4E]">
                          {acc.openingBalanceGhs.toLocaleString('en-GH')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </SettingsCard>
          </div>
        )}

        {/* === 6. RULES & CONTROLS === */}
        {activeSubTab === 'finance-controls' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
              <SettingsCard
                title="Reporting & counting"
                tooltip="Weekly deadline for branch finance submissions and counting team minimum."
              >
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <SettingField id="fc-day" label="Deadline day">
                      <select
                        id="fc-day"
                        value={draft.controls.deadlineDay}
                        onChange={(e) =>
                          setDraft((p) => ({
                            ...p,
                            controls: {
                              ...p.controls,
                              deadlineDay: e.target.value as
                                | 'Monday'
                                | 'Tuesday'
                                | 'Wednesday',
                            },
                          }))
                        }
                        className={inputBaseClasses}
                      >
                        <option value="Monday">Monday</option>
                        <option value="Tuesday">Tuesday</option>
                        <option value="Wednesday">Wednesday</option>
                      </select>
                    </SettingField>
                    <SettingField id="fc-time" label="Deadline time">
                      <input
                        id="fc-time"
                        type="time"
                        value={draft.controls.deadlineTime}
                        onChange={(e) =>
                          setDraft((p) => ({
                            ...p,
                            controls: {
                              ...p.controls,
                              deadlineTime: e.target.value,
                            },
                          }))
                        }
                        className={inputBaseClasses}
                      />
                    </SettingField>
                  </div>

                  <div className="flex items-center justify-between rounded-[14px] bg-[#F2F4F8] px-4 py-3.5">
                    <span className="text-[13px] font-semibold text-[#1B2A4E]">
                      Min counting team
                    </span>
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setDraft((p) => ({
                            ...p,
                            controls: {
                              ...p.controls,
                              minCountingTeam: Math.max(
                                2,
                                p.controls.minCountingTeam - 1
                              ),
                            },
                          }))
                        }
                        className="flex h-8 w-8 items-center justify-center rounded-full bg-white font-bold text-[#1B2A4E] shadow-sm"
                      >
                        −
                      </button>
                      <span className="min-w-[32px] text-center font-extrabold tabular-nums text-[#1B2A4E]">
                        {draft.controls.minCountingTeam}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setDraft((p) => ({
                            ...p,
                            controls: {
                              ...p.controls,
                              minCountingTeam: Math.min(
                                8,
                                p.controls.minCountingTeam + 1
                              ),
                            },
                          }))
                        }
                        className="flex h-8 w-8 items-center justify-center rounded-full bg-white font-bold text-[#1B2A4E] shadow-sm"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between rounded-[14px] bg-[#F2F4F8] px-4 py-3.5">
                    <span className="text-[13px] font-semibold text-[#1B2A4E]">
                      HQ approval limit (GHS)
                    </span>
                    <input
                      type="number"
                      min={500}
                      step={500}
                      value={draft.controls.hqApprovalLimitGhs}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          controls: {
                            ...p.controls,
                            hqApprovalLimitGhs: Math.max(
                              500,
                              Number(e.target.value) || 500
                            ),
                          },
                        }))
                      }
                      className="gf-input min-h-[36px] w-28 px-2 text-right text-xs font-bold tabular-nums"
                    />
                  </div>
                </div>
              </SettingsCard>

              <SettingsCard
                title="Period lock & reconciliation"
                action={
                  <span className="rounded-full bg-[#1B2A4E] px-3 py-1 text-[12px] font-extrabold text-[#A6CE39] tabular-nums">
                    {receiptPreview}
                  </span>
                }
              >
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <SettingField id="rcp-pre" label="Receipt prefix">
                      <input
                        id="rcp-pre"
                        type="text"
                        maxLength={6}
                        value={draft.controls.receiptPrefix}
                        onChange={(e) =>
                          setDraft((p) => ({
                            ...p,
                            controls: {
                              ...p.controls,
                              receiptPrefix: e.target.value,
                            },
                          }))
                        }
                        className={inputBaseClasses}
                      />
                    </SettingField>
                    <SettingField id="rcp-dig" label="Number digits">
                      <select
                        id="rcp-dig"
                        value={draft.controls.receiptDigits}
                        onChange={(e) =>
                          setDraft((p) => ({
                            ...p,
                            controls: {
                              ...p.controls,
                              receiptDigits: Number(e.target.value) as 4 | 5,
                            },
                          }))
                        }
                        className={inputBaseClasses}
                      >
                        <option value={4}>4 digits</option>
                        <option value={5}>5 digits</option>
                      </select>
                    </SettingField>
                  </div>

                  <div>
                    <p className="mb-2 text-[12px] font-bold uppercase tracking-[0.05em] text-[#2B4373]">
                      Reconciliation
                    </p>
                    <GfSegmented
                      options={['Weekly', 'Bi-weekly', 'Monthly'] as const}
                      value={draft.controls.reconciliationFrequency}
                      onChange={(next) =>
                        setDraft((p) => ({
                          ...p,
                          controls: {
                            ...p.controls,
                            reconciliationFrequency: next,
                          },
                        }))
                      }
                      columns={3}
                      size="sm"
                    />
                  </div>

                  <GfToggle
                    checked={draft.controls.autoLockAfterMonthEnd}
                    onChange={(v) =>
                      setDraft((p) => ({
                        ...p,
                        controls: { ...p.controls, autoLockAfterMonthEnd: v },
                      }))
                    }
                    label="Lock after month end"
                  />
                  <GfToggle
                    checked={draft.controls.useEnvelopeNumbers}
                    onChange={(v) =>
                      setDraft((p) => ({
                        ...p,
                        controls: { ...p.controls, useEnvelopeNumbers: v },
                      }))
                    }
                    label="Tithe card / envelope numbers"
                  />
                </div>
              </SettingsCard>
            </div>
          </div>
        )}

        {/* === 7. GIVING RECEIPTS === */}
        {activeSubTab === 'giving-receipts' && (
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <SettingsCard title="SMS receipt template">
              <div className="space-y-4">
                <GfToggle
                  checked={draft.receipts.autoSmsReceipt}
                  onChange={(v) =>
                    setDraft((p) => ({
                      ...p,
                      receipts: { ...p.receipts, autoSmsReceipt: v },
                    }))
                  }
                  label="Auto send SMS receipt"
                />
                <SettingField id="rcp-tpl" label="Message template">
                  <textarea
                    id="rcp-tpl"
                    value={draft.receipts.smsTemplate}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        receipts: { ...p.receipts, smsTemplate: e.target.value },
                      }))
                    }
                    className={inputBaseClasses}
                  />
                </SettingField>

                <div className="rounded-[18px] bg-[#1B2A4E] p-4 text-white">
                  <p className="text-[10.5px] font-bold uppercase tracking-[0.08em] text-[#A6CE39]">
                    GRACEFIELD · Live SMS preview
                  </p>
                  <p className="mt-2 rounded-[14px] bg-white/12 p-3 text-[12.5px] leading-relaxed">
                    {smsRendered}
                  </p>
                </div>
              </div>
            </SettingsCard>

            <SettingsCard title="Annual giving statement">
              <div className="space-y-4">
                <SettingField id="stmt-head" label="Statement title">
                  <input
                    id="stmt-head"
                    type="text"
                    value={draft.receipts.statementHeading}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        receipts: {
                          ...p.receipts,
                          statementHeading: e.target.value,
                        },
                      }))
                    }
                    className={inputBaseClasses}
                  />
                </SettingField>
                <SettingField id="stmt-note" label="Closing thank-you">
                  <textarea
                    id="stmt-note"
                    value={draft.receipts.statementNote}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        receipts: { ...p.receipts, statementNote: e.target.value },
                      }))
                    }
                    className={inputBaseClasses}
                  />
                </SettingField>

                <div className="rounded-[18px] border border-[#E3E8F2] bg-[#F6F8FC] p-4">
                  <div className="flex items-center justify-between border-b border-[#E3E8F2] pb-2.5">
                    <div>
                      <p className="text-[13px] font-extrabold text-[#1B2A4E]">
                        {draft.receipts.statementHeading}
                      </p>
                      <p className="text-[11px] text-[#8A919A]">
                        Member: Kofi Mensah · GFC/2027/0001
                      </p>
                    </div>
                    <span className="rounded-full bg-[#F1F8E0] px-2.5 py-0.5 text-[11px] font-bold text-[#1B2A4E]">
                      GHS 5,400
                    </span>
                  </div>
                  <p className="mt-2.5 text-[12px] leading-relaxed text-[#5C636B]">
                    {draft.receipts.statementNote}
                  </p>
                </div>
              </div>
            </SettingsCard>
          </div>
        )}

        <SettingsAuditFooter lastChanged={lastChanged} />
      </div>

      <StickySaveBar
        dirty={dirty}
        onDiscard={() => {
          setDraft(saved);
          showToast('Changes discarded.');
        }}
        onSave={() => {
          setSaved(draft);
          setLastChanged('Ama Owusu, just now');
          showToast('Finance settings saved.');
        }}
      />

      {/* Add Campaign Modal */}
      <Modal
        open={campOpen}
        onClose={() => setCampOpen(false)}
        eyebrow="Finance Campaign"
        title="Add fund or campaign"
        icon={<Target className="h-5 w-5" />}
        footer={
          <>
            <button
              type="button"
              onClick={() => setCampOpen(false)}
              className="min-h-[40px] rounded-full border border-[#E3E8F2] bg-white px-5 text-[13px] font-semibold text-[#363F48]"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="add-camp-form"
              className="min-h-[40px] rounded-full bg-[#A6CE39] px-6 text-[13px] font-bold text-[#1B2A4E]"
            >
              Create campaign
            </button>
          </>
        }
      >
        <form id="add-camp-form" onSubmit={handleAddCampaign} className="space-y-4">
          <SettingField id="cp-name" label="Campaign name" required>
            <input
              id="cp-name"
              type="text"
              required
              placeholder="e.g. Youth Centre Extension"
              value={campName}
              onChange={(e) => setCampName(e.target.value)}
              className={inputBaseClasses}
            />
          </SettingField>
          <SettingField id="cp-target" label="Target (GHS)" required>
            <input
              id="cp-target"
              type="number"
              min={1000}
              value={campTarget}
              onChange={(e) => setCampTarget(Number(e.target.value) || 1000)}
              className={inputBaseClasses}
            />
          </SettingField>
          <div className="grid grid-cols-2 gap-3">
            <SettingField id="cp-start" label="Start date">
              <input
                id="cp-start"
                type="date"
                value={campStart}
                onChange={(e) => setCampStart(e.target.value)}
                className={inputBaseClasses}
              />
            </SettingField>
            <SettingField id="cp-end" label="End date">
              <input
                id="cp-end"
                type="date"
                value={campEnd}
                onChange={(e) => setCampEnd(e.target.value)}
                className={inputBaseClasses}
              />
            </SettingField>
          </div>
        </form>
      </Modal>

      {/* Add Account Modal */}
      <Modal
        open={accOpen}
        onClose={() => setAccOpen(false)}
        eyebrow="Treasury Account"
        title="Add bank or MoMo account"
        icon={<Landmark className="h-5 w-5" />}
        footer={
          <>
            <button
              type="button"
              onClick={() => setAccOpen(false)}
              className="min-h-[40px] rounded-full border border-[#E3E8F2] bg-white px-5 text-[13px] font-semibold text-[#363F48]"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="add-acc-form"
              className="min-h-[40px] rounded-full bg-[#A6CE39] px-6 text-[13px] font-bold text-[#1B2A4E]"
            >
              Save account
            </button>
          </>
        }
      >
        <form id="add-acc-form" onSubmit={handleAddAccount} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <SettingField id="ac-br" label="Branch">
              <select
                id="ac-br"
                value={accBranch}
                onChange={(e) => setAccBranch(e.target.value)}
                className={inputBaseClasses}
              >
                {FINANCE_BRANCH_LIST.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </SettingField>
            <SettingField id="ac-kind" label="Type">
              <select
                id="ac-kind"
                value={accKind}
                onChange={(e) => setAccKind(e.target.value as 'Bank' | 'MoMo')}
                className={inputBaseClasses}
              >
                <option value="Bank">Bank</option>
                <option value="MoMo">MoMo</option>
              </select>
            </SettingField>
          </div>
          <SettingField id="ac-prov" label="Provider" required>
            <input
              id="ac-prov"
              type="text"
              required
              placeholder="e.g. GCB Bank / MTN MoMo"
              value={accProvider}
              onChange={(e) => setAccProvider(e.target.value)}
              className={inputBaseClasses}
            />
          </SettingField>
          <SettingField id="ac-name" label="Account name" required>
            <input
              id="ac-name"
              type="text"
              required
              placeholder="e.g. Gracefields Branch 4"
              value={accName}
              onChange={(e) => setAccName(e.target.value)}
              className={inputBaseClasses}
            />
          </SettingField>
          <div className="grid grid-cols-2 gap-3">
            <SettingField id="ac-last4" label="Last 4 digits" required>
              <input
                id="ac-last4"
                type="text"
                maxLength={4}
                required
                placeholder="4821"
                value={accLast4}
                onChange={(e) => setAccLast4(e.target.value)}
                className={inputBaseClasses}
              />
            </SettingField>
            <SettingField id="ac-bal" label="Opening (GHS)">
              <input
                id="ac-bal"
                type="number"
                min={0}
                value={accBalance}
                onChange={(e) => setAccBalance(Number(e.target.value) || 0)}
                className={inputBaseClasses}
              />
            </SettingField>
          </div>
        </form>
      </Modal>
    </div>
  );
}
