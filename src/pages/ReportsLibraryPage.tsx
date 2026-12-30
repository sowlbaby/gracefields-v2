import { useEffect, useMemo, useState } from 'react';
import { Navigate } from 'react-router-dom';
import {
  ArrowDownRight,
  ArrowLeftRight,
  BarChart3,
  ClipboardList,
  CreditCard,
  FileDown,
  FileSpreadsheet,
  FileWarning,
  History,
  PieChart,
  RotateCcw,
  Scale,
  Target,
  Timer,
  UserRound,
  type LucideIcon,
} from 'lucide-react';
import { FinanceToast } from '../components/finance/FinanceRecordActions';
import { downloadCsv } from '../components/finance/exportUtils';
import { financeAccess, financeRole } from '../components/finance/financeAccess';
import { inputClass, labelClass } from '../components/finance/financeForm';
import { FinCard, FinanceHeroCard, PhaseChip, heroGhostButtonClass, useToast } from '../components/finance/financeUi';
import { useAuthRole } from '../context/AuthRoleContext';
import { useFinance } from '../context/FinanceContext';
import { LAST_ENDED_MONTH } from '../components/finance/ReconStatus';
import {
  ACCOUNTS,
  DEMO_TODAY,
  MONTHS,
  monthLabel,
  DEPARTMENTS,
  FinanceEntry,
  LEDGERS,
  LedgerId,
  SERVICE_OPTIONS,
  fmtDate,
  fmtDateTime,
  fmtGhs,
  ledgerName,
  reportDue,
  sheetTotal,
  weekLabel,
  weekOf,
} from '../data/financeData';
import { pledgeAmount, pledgeStanding } from '../ledger/rules';
import { useLedgerState } from '../ledger/store';
import { GivingState } from '../ledger/types';
import { useFinanceLists, useIndividualGiving, useSensitiveViewLog } from '../settings/useProcessRules';

type ReportId =
  | 'income-category'
  | 'income-method'
  | 'expense-category'
  | 'branch-comparison'
  | 'weekly-history'
  | 'tithe-summary'
  | 'anonymous-named'
  | 'service-collections'
  | 'missing-receipts'
  | 'reversals-log'
  | 'reconciliation'
  | 'pledge-fulfilment'
  | 'budget-actual';
type Filter = 'branch' | 'category' | 'method' | 'service' | 'department';

interface ReportDef {
  id: ReportId;
  title: string;
  hint: string;
  icon: LucideIcon;
  filters: Filter[];
  /** Category list for the category filter. */
  kind?: 'Income' | 'Expense';
  /** Release tag for reports added after the January MVP. */
  phase?: 2 | 3;
}

const REPORTS: ReportDef[] = [
  { id: 'income-category', title: 'Income by category', hint: 'Totals and share for each income category', icon: ArrowDownRight, filters: ['branch', 'method', 'service'], kind: 'Income' },
  { id: 'income-method', title: 'Income by method', hint: 'Cash, MoMo, POS, bank and payment links', icon: CreditCard, filters: ['branch', 'category', 'service'], kind: 'Income' },
  { id: 'expense-category', title: 'Expenses by category', hint: 'Spending per category with entry counts', icon: PieChart, filters: ['branch', 'method', 'department'], kind: 'Expense' },
  { id: 'branch-comparison', title: 'Branch comparison', hint: 'Income, expenses and net for every ledger', icon: BarChart3, filters: ['category', 'method'] },
  { id: 'weekly-history', title: 'Weekly report history', hint: 'Submissions on time, late and outstanding', icon: Timer, filters: ['branch'] },
  { id: 'tithe-summary', title: 'Tithe summary', hint: 'Named tithe givers. Finance only, views logged', icon: UserRound, filters: ['branch', 'method'] },
  { id: 'anonymous-named', title: 'Anonymous vs named', hint: 'How much giving is linked to a person', icon: Scale, filters: ['branch', 'category'], kind: 'Income' },
  { id: 'service-collections', title: 'Service collections', hint: 'Collection sheets by service and status', icon: ClipboardList, filters: ['branch', 'service'] },
  { id: 'missing-receipts', title: 'Missing receipts', hint: 'Expenses posted without an attachment', icon: FileWarning, filters: ['branch', 'category', 'department'], kind: 'Expense' },
  { id: 'reversals-log', title: 'Reversals log', hint: 'Every reversal with reason and approver', icon: RotateCcw, filters: ['branch'] },
  { id: 'reconciliation', title: 'Reconciliation status', hint: 'Each account per month, with differences', icon: ArrowLeftRight, filters: ['branch'], phase: 2 },
  { id: 'pledge-fulfilment', title: 'Pledge fulfilment', hint: 'Pledged against paid for every campaign', icon: Target, filters: [], phase: 2 },
  { id: 'budget-actual', title: 'Budget vs actual', hint: 'Expense budgets against spending, by category', icon: Scale, filters: ['branch', 'department'], kind: 'Expense', phase: 3 },
];
const LATER: { title: string; icon: LucideIcon; phase: 2 | 3 }[] = [];
const PRESETS: { label: string; from: string; to: string }[] = [
  { label: 'This month', from: '2026-12-01', to: DEMO_TODAY },
  { label: 'Last month', from: '2026-11-01', to: '2026-11-30' },
  { label: 'Oct to date', from: '2026-10-01', to: DEMO_TODAY },
];

interface Column {
  label: string;
  money?: boolean;
  num?: boolean;
}
type Cell = string | number;

export function ReportsLibraryPage() {
  const lists = useFinanceLists();
  const { roleId, role } = useAuthRole();
  const access = financeAccess(roleId);
  const individual = useIndividualGiving();
  const who = financeRole(roleId);
  const { entries, reports, sheets, reversals, audit, logAudit, reconciliations, pledges, campaigns, budgets } = useFinance();
  const ledger = useLedgerState();
  const fixedLedger = access && !access.views.includes('church') ? (access.views[0] as LedgerId) : null;
  const available = REPORTS.filter((r) => (who.isHeadAdmin ? r.id === 'weekly-history' || (r.id === 'tithe-summary' && individual) : r.id !== 'tithe-summary' || individual));
  const [id, setId] = useState<ReportId>(available[0]?.id ?? 'income-category');
  const [from, setFrom] = useState('2026-12-01');
  const [to, setTo] = useState(DEMO_TODAY);
  const [f, setF] = useState<Record<Filter, string>>({ branch: fixedLedger ?? '', category: '', method: '', service: '', department: '' });
  const [toast, showToast] = useToast();
  const def = available.find((r) => r.id === id) ?? available[0];

  // Tithe summary names individuals, so opening it is logged like any other view of individual giving.
  const logView = useSensitiveViewLog();
  useEffect(() => {
    if (id === 'tithe-summary') logView('Tithe summary report', `Named tithe givers · ${fmtDate(from)} to ${fmtDate(to)}`);
    if (id === 'tithe-summary') logAudit('View individual giving', `Tithe summary · ${fmtDate(from)} to ${fmtDate(to)}`, role.personaName);
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  const pool = useMemo(
    () =>
      entries.filter(
        (e) =>
          e.date >= from &&
          e.date <= to &&
          (!f.branch || e.ledgerId === f.branch) &&
          (!def?.filters.includes('category') || !f.category || e.category === f.category) &&
          (!def?.filters.includes('method') || !f.method || e.method === f.method) &&
          (!def?.filters.includes('service') || !f.service || e.service === f.service) &&
          (!def?.filters.includes('department') || !f.department || (e.department ?? 'General') === f.department),
      ),
    [entries, from, to, f, def],
  );
  const table = useMemo(
    () => (def ? build(def.id, pool, { lists, from, to, branch: f.branch, service: f.service, department: f.department, reports, sheets, reversals, entries, reconciliations, pledges, campaigns, budgets, ledger }) : null),
    [def, pool, lists, from, to, f, reports, sheets, reversals, entries, reconciliations, pledges, campaigns, budgets, ledger],
  );

  if (!access || access.countOnly || access.summaryOnly || access.statusOnly || access.consolidatedOnly || !def || !table) return <Navigate to="/finance" replace />;

  const range = `${fmtDate(from)} to ${fmtDate(to)}`;
  const scope = f.branch ? ledgerName(f.branch as LedgerId) : 'All ledgers';
  const exportAs = (kind: 'Excel' | 'PDF') => {
    logAudit('Export', `${def.title} · ${scope} · ${range} · ${kind}`, role.personaName);
    if (kind === 'PDF') return window.print();
    const cell = (c: Column, v: Cell) => (c.money && typeof v === 'number' ? (v / 100).toFixed(2) : String(v));
    downloadCsv(`${def.id}-${from}-to-${to}.csv`, [
      [def.title, scope, range],
      table.columns.map((c) => c.label),
      ...table.rows.map((r) => r.map((v, i) => cell(table.columns[i], v))),
      ...(table.total ? [table.total.map((v, i) => cell(table.columns[i], v))] : []),
    ]);
    showToast('Excel file downloaded · export logged');
  };
  const exports = audit.filter((a) => a.action === 'Export').slice(0, 6);
  const catList = def.kind === 'Expense' ? lists.expenseAll : def.kind === 'Income' ? lists.incomeAll : [...new Set<string>([...lists.incomeAll, ...lists.expenseAll])];

  return (
    <div className="pb-10">
      <FinanceHeroCard
        title="Reports library"
        chip={`${available.length} reports`}
        subtitle="Standard finance reports with the same filters. Every export is logged."
        tooltip="Transfers between ledgers are never counted as income or expense here. Individual giving appears only in the Tithe summary, for Treasury."
        actions={
          <>
            <button type="button" onClick={() => exportAs('PDF')} className={heroGhostButtonClass}><FileDown className="h-4 w-4" />PDF</button>
            <button type="button" onClick={() => exportAs('Excel')} className={heroGhostButtonClass}><FileSpreadsheet className="h-4 w-4" />Excel</button>
          </>
        }
      />

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-[300px_1fr]">
        <nav aria-label="Reports" className="space-y-1.5 xl:sticky xl:top-6 xl:self-start">
          {available.map((r) => {
            const Icon = r.icon;
            const active = r.id === def.id;
            return (
              <button
                key={r.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => setId(r.id)}
                className={`flex w-full items-center gap-3 rounded-2xl border px-3.5 py-3 text-left ${active ? 'border-[#2B4373] bg-white' : 'border-transparent hover:bg-white'}`}
              >
                <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${active ? 'bg-[#1B2A4E] text-white' : 'bg-[#EEF1F6] text-[#2B4373]'}`}><Icon className="h-4 w-4" /></span>
                <span className="min-w-0">
                  <span className="flex items-center gap-1.5 text-[13px] font-bold text-[#1B2A4E]">{r.title}{r.phase && <PhaseChip phase={r.phase} />}</span>
                  <span className="block truncate text-[11.5px] text-[#5C636B]">{r.hint}</span>
                </span>
              </button>
            );
          })}
          {!who.isHeadAdmin &&
            LATER.map((r) => (
              <div key={r.title} className="flex items-center gap-3 rounded-2xl px-3.5 py-3 opacity-70" title={`Arrives in Phase ${r.phase}`}>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#ECEEF2] text-[#8A919A]"><r.icon className="h-4 w-4" /></span>
                <span className="flex-1 text-[13px] font-bold text-[#5C636B]">{r.title}</span>
                <PhaseChip phase={r.phase} />
              </div>
            ))}
        </nav>

        <div className="min-w-0 space-y-6">
          <FinCard title={def.title} tooltip={def.hint} action={<span className="text-[12px] font-semibold text-[#5C636B]">{scope}</span>}>
            <div className="flex flex-wrap gap-2">
              {PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  aria-pressed={from === p.from && to === p.to}
                  onClick={() => {
                    setFrom(p.from);
                    setTo(p.to);
                  }}
                  className={`h-9 rounded-full px-3.5 text-[12.5px] font-bold ${from === p.from && to === p.to ? 'bg-[#1B2A4E] text-white' : 'border border-[#DDE0E6] bg-white text-[#1B2A4E]'}`}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-6">
              <div>
                <label htmlFor="lib-from" className={labelClass}>From</label>
                <input id="lib-from" type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label htmlFor="lib-to" className={labelClass}>To</label>
                <input id="lib-to" type="date" value={to} min={from} max={DEMO_TODAY} onChange={(e) => setTo(e.target.value)} className={inputClass} />
              </div>
              {def.filters.includes('branch') && (
                <Select id="branch" label="Branch" value={f.branch} disabled={!!fixedLedger} onChange={(v) => setF({ ...f, branch: v })} options={LEDGERS.map((l) => [l.id, l.name])} all="All ledgers" />
              )}
              {def.filters.includes('category') && <Select id="category" label="Category" value={f.category} onChange={(v) => setF({ ...f, category: v })} options={catList.map((c) => [c, c])} all="All categories" />}
              {def.filters.includes('method') && <Select id="method" label="Method" value={f.method} onChange={(v) => setF({ ...f, method: v })} options={lists.methodsAll.map((m) => [m, m])} all="All methods" />}
              {def.filters.includes('service') && <Select id="service" label="Service" value={f.service} onChange={(v) => setF({ ...f, service: v })} options={SERVICE_OPTIONS.map((s) => [s, s])} all="All services" />}
              {def.filters.includes('department') && <Select id="department" label="Department" value={f.department} onChange={(v) => setF({ ...f, department: v })} options={DEPARTMENTS.map((d) => [d, d])} all="All departments" />}
            </div>

            <div className="-mx-6 mt-5 border-t border-[#EEF1F6]" />
            {table.rows.length === 0 ? (
              <p className="pt-5 text-[13px] text-[#5C636B]">Nothing matches these filters.</p>
            ) : (
              <div className="relative -mx-6 overflow-x-auto">
                <table className="w-full min-w-[640px] text-[13px]">
                  <thead>
                    <tr className="text-left text-[12px] font-bold text-[#5C636B]">
                      {table.columns.map((c, i) => (
                        <th key={c.label} className={`py-3 ${i === 0 ? 'pl-6' : 'px-3'} ${i === table.columns.length - 1 ? 'pr-6' : ''} ${c.money || c.num ? 'text-right' : ''}`}>{c.label}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {table.rows.map((r, ri) => (
                      <tr key={ri} className="h-14 border-t border-[#EEF1F6]">
                        {r.map((v, i) => (
                          <td
                            key={i}
                            className={`${i === 0 ? 'pl-6 font-semibold text-[#1B2A4E]' : 'px-3 text-[#363F48]'} ${i === r.length - 1 ? 'pr-6' : ''} ${table.columns[i].money || table.columns[i].num ? 'text-right whitespace-nowrap tabular-nums' : ''}`}
                          >
                            {table.columns[i].money && typeof v === 'number' ? fmtGhs(v) : v}
                          </td>
                        ))}
                      </tr>
                    ))}
                    {table.total && (
                      <tr className="h-14 border-t-2 border-[#DDE0E6] font-bold text-[#1B2A4E]">
                        {table.total.map((v, i) => (
                          <td key={i} className={`${i === 0 ? 'pl-6' : 'px-3'} ${i === table.total!.length - 1 ? 'pr-6' : ''} ${table.columns[i].money || table.columns[i].num ? 'text-right whitespace-nowrap tabular-nums' : ''}`}>
                            {table.columns[i].money && typeof v === 'number' ? fmtGhs(v) : v}
                          </td>
                        ))}
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
            {table.note && <p className="mt-4 text-[12px] text-[#5C636B]">{table.note}</p>}
          </FinCard>

          <FinCard title="Export log" tooltip="Every export of a finance report in this session, newest first." action={<History className="h-4 w-4 text-[#8A919A]" />}>
            {exports.length === 0 ? (
              <p className="text-[13px] text-[#5C636B]">No exports yet.</p>
            ) : (
              <ul className="divide-y divide-[#EEF1F6]">
                {exports.map((a) => (
                  <li key={a.id} className="flex min-h-12 flex-wrap items-center justify-between gap-2 py-2 text-[12.5px]">
                    <span className="min-w-0 font-semibold text-[#1B2A4E]">{a.detail}</span>
                    <span className="text-[#8A919A]">{a.by} · {fmtDateTime(a.at)}</span>
                  </li>
                ))}
              </ul>
            )}
          </FinCard>
        </div>
      </div>
      <FinanceToast message={toast} />
    </div>
  );
}

function Select({ id, label, value, onChange, options, all, disabled }: { id: string; label: string; value: string; onChange: (v: string) => void; options: string[][]; all: string; disabled?: boolean }) {
  return (
    <div className="min-w-0">
      <label htmlFor={`lib-${id}`} className={labelClass}>{label}</label>
      <select id={`lib-${id}`} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} className={`${inputClass} disabled:bg-[#F7F8FB]`}>
        <option value="">{all}</option>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </div>
  );
}

/* ---------------- report builders ---------------- */

interface Ctx {
  /** Category and method lists from Settings, with older names kept so past entries still total. */
  lists: ReturnType<typeof useFinanceLists>;
  from: string;
  to: string;
  branch: string;
  service: string;
  reports: ReturnType<typeof useFinance>['reports'];
  sheets: ReturnType<typeof useFinance>['sheets'];
  reversals: ReturnType<typeof useFinance>['reversals'];
  entries: FinanceEntry[];
  reconciliations: ReturnType<typeof useFinance>['reconciliations'];
  pledges: ReturnType<typeof useFinance>['pledges'];
  campaigns: ReturnType<typeof useFinance>['campaigns'];
  budgets: ReturnType<typeof useFinance>['budgets'];
  ledger: GivingState;
  department: string;
}
interface Table {
  columns: Column[];
  rows: Cell[][];
  total?: Cell[];
  note?: string;
}

const sum = (l: FinanceEntry[]) => l.reduce((a, e) => a + e.amount, 0);
const pct = (v: number, of: number) => (of ? `${((v / of) * 100).toFixed(1)}%` : '—');
const posted = (e: FinanceEntry) => e.status === 'Posted';

function build(id: ReportId, pool: FinanceEntry[], ctx: Ctx): Table {
  const income = pool.filter((e) => posted(e) && e.type === 'Income');
  const expenses = pool.filter((e) => posted(e) && e.type === 'Expense');
  const ledgers = LEDGERS.filter((l) => !ctx.branch || l.id === ctx.branch);
  switch (id) {
    case 'income-category': {
      const total = sum(income);
      const rows = ctx.lists.incomeAll.map((c) => income.filter((e) => e.category === c)).filter((l) => l.length).map((l): Cell[] => [l[0].category, l.length, sum(l), pct(sum(l), total)]);
      return { columns: [{ label: 'Category' }, { label: 'Entries', num: true }, { label: 'Amount', money: true }, { label: 'Share', num: true }], rows, total: ['Total', income.length, total, '100%'] };
    }
    case 'income-method': {
      const total = sum(income);
      const rows = ctx.lists.methodsAll.map((m) => income.filter((e) => e.method === m)).filter((l) => l.length).map((l): Cell[] => [l[0].method, l.length, sum(l), pct(sum(l), total)]);
      return { columns: [{ label: 'Method' }, { label: 'Entries', num: true }, { label: 'Amount', money: true }, { label: 'Share', num: true }], rows, total: ['Total', income.length, total, '100%'] };
    }
    case 'expense-category': {
      const total = sum(expenses);
      const rows = ctx.lists.expenseAll.map((c) => expenses.filter((e) => e.category === c)).filter((l) => l.length).map((l): Cell[] => [l[0].category, l.length, sum(l), pct(sum(l), total)]);
      return { columns: [{ label: 'Category' }, { label: 'Entries', num: true }, { label: 'Amount', money: true }, { label: 'Share', num: true }], rows, total: ['Total', expenses.length, total, '100%'] };
    }
    case 'branch-comparison': {
      const rows = LEDGERS.map((l): Cell[] => {
        const i = sum(income.filter((e) => e.ledgerId === l.id));
        const x = sum(expenses.filter((e) => e.ledgerId === l.id));
        return [l.name, i, x, i - x, pct(i, sum(income))];
      });
      return {
        columns: [{ label: 'Ledger' }, { label: 'Income', money: true }, { label: 'Expenses', money: true }, { label: 'Net', money: true }, { label: 'Share of income', num: true }],
        rows,
        total: ['Church total', sum(income), sum(expenses), sum(income) - sum(expenses), '100%'],
        note: 'Transfers between ledgers are excluded.',
      };
    }
    case 'weekly-history': {
      const weeks = ctx.reports.filter((r) => weekOf(ctx.from) <= r.week && r.week <= weekOf(ctx.to) && reportDue(r.week, r.ledgerId).toISOString().slice(0, 10) <= DEMO_TODAY);
      const rows = ledgers.map((l): Cell[] => {
        const mine = weeks.filter((r) => r.ledgerId === l.id);
        // Older weeks were approved before submission times were kept; they count as on time.
        const onTime = mine.filter((r) => r.status !== 'Draft' && r.status !== 'Returned' && (!r.submittedAt || Date.parse(r.submittedAt) <= reportDue(r.week, r.ledgerId).getTime())).length;
        const late = mine.filter((r) => r.submittedAt && Date.parse(r.submittedAt) > reportDue(r.week, r.ledgerId).getTime() && r.status !== 'Draft').length;
        const open = mine.filter((r) => r.status === 'Draft' || r.status === 'Returned').length;
        return [l.name, mine.length, onTime, late, open, pct(onTime, mine.length)];
      });
      return {
        columns: [{ label: 'Ledger' }, { label: 'Weeks due', num: true }, { label: 'On time', num: true }, { label: 'Late', num: true }, { label: 'Outstanding', num: true }, { label: 'On-time rate', num: true }],
        rows,
        note: `Weeks ${weekLabel(weekOf(ctx.from))} to ${weekLabel(weekOf(ctx.to))}, counting only weeks already due (Tuesday after the week).`,
      };
    }
    case 'tithe-summary': {
      const named = income.filter((e) => e.category === 'Tithes' && !e.anonymous && e.giverName && e.amount > 0);
      const by = new Map<string, FinanceEntry[]>();
      named.forEach((e) => by.set(e.giverName!, [...(by.get(e.giverName!) ?? []), e]));
      const rows = [...by.entries()].sort((a, b) => sum(b[1]) - sum(a[1])).map(([n, l]): Cell[] => [n, ledgerName(l[0].ledgerId), l.length, sum(l), fmtDate(l.map((e) => e.date).sort().slice(-1)[0])]);
      return { columns: [{ label: 'Giver' }, { label: 'Ledger' }, { label: 'Gifts', num: true }, { label: 'Total', money: true }, { label: 'Last gift' }], rows, total: [`${rows.length} givers`, '', named.length, sum(named), ''], note: 'Restricted to Treasury. Opening this report is logged.' };
    }
    case 'anonymous-named': {
      const kindOf = (e: FinanceEntry) => (e.anonymous ? 'Anonymous' : e.giverName ? 'Named' : 'Service collection');
      const kinds = ['Named', 'Anonymous', 'Service collection'];
      const rows = ctx.lists.incomeAll.map((c): Cell[] => {
        const l = income.filter((e) => e.category === c);
        return [c, ...kinds.map((k) => sum(l.filter((e) => kindOf(e) === k))), pct(sum(l.filter((e) => kindOf(e) === 'Named')), sum(l))];
      }).filter((r) => (r[1] as number) + (r[2] as number) + (r[3] as number) > 0);
      const tot = kinds.map((k) => sum(income.filter((e) => kindOf(e) === k)));
      return {
        columns: [{ label: 'Category' }, { label: 'Named', money: true }, { label: 'Anonymous', money: true }, { label: 'Service collection', money: true }, { label: 'Named share', num: true }],
        rows,
        total: ['Total', ...tot, pct(tot[0], sum(income))],
        note: 'Service collections are counted on sheets and are not linked to people.',
      };
    }
    case 'service-collections': {
      const list = ctx.sheets
        .filter((s) => s.date >= ctx.from && s.date <= ctx.to && (!ctx.branch || s.ledgerId === ctx.branch) && (!ctx.service || s.service === ctx.service))
        .sort((a, b) => b.date.localeCompare(a.date));
      const rows = list.map((s): Cell[] => [fmtDate(s.date), ledgerName(s.ledgerId), s.service, s.status, s.counters.filter(Boolean).map((c) => c!.name).join(', ') || '—', sheetTotal(s.grid)]);
      return {
        columns: [{ label: 'Date' }, { label: 'Ledger' }, { label: 'Service' }, { label: 'Status' }, { label: 'Counters' }, { label: 'Total', money: true }],
        rows,
        total: [`${list.length} sheets`, '', '', '', '', list.reduce((a, s) => a + sheetTotal(s.grid), 0)],
      };
    }
    case 'missing-receipts': {
      const list = expenses.filter((e) => !e.attachment).sort((a, b) => b.date.localeCompare(a.date));
      const rows = list.map((e): Cell[] => [fmtDate(e.date), ledgerName(e.ledgerId), e.payee ?? '—', e.category, e.department ?? 'General', e.recordedBy, e.amount]);
      return {
        columns: [{ label: 'Date' }, { label: 'Ledger' }, { label: 'Payee' }, { label: 'Category' }, { label: 'Department' }, { label: 'Recorded by' }, { label: 'Amount', money: true }],
        rows,
        total: [`${list.length} expenses`, '', '', '', '', '', sum(list)],
      };
    }
    case 'reversals-log': {
      const inRange = (d: string) => d.slice(0, 10) >= ctx.from && d.slice(0, 10) <= ctx.to;
      const byId = (i: string) => ctx.entries.find((e) => e.id === i);
      const requested = ctx.reversals
        .filter((r) => inRange(r.requestedAt) && (!ctx.branch || r.ledgerId === ctx.branch))
        .map((r): Cell[] => {
          const e = byId(r.entryId);
          return [fmtDate(r.requestedAt.slice(0, 10)), ledgerName(r.ledgerId), e ? `${e.type} · ${e.category}` : '—', r.reason, r.requestedBy, r.status === 'Pending' ? 'Pending' : `${r.status} · ${r.decidedBy ?? ''}`, e?.amount ?? 0];
        });
      const direct = pool
        .filter((e) => e.status === 'Reversed')
        .map((e): Cell[] => [fmtDate(e.date), ledgerName(e.ledgerId), `${e.type} · ${e.category}`, 'Open week, reversed at once', e.recordedBy, 'Reversed', e.amount]);
      return {
        columns: [{ label: 'Date' }, { label: 'Ledger' }, { label: 'Entry' }, { label: 'Reason' }, { label: 'Requested by' }, { label: 'Outcome' }, { label: 'Amount', money: true }],
        rows: [...requested, ...direct],
        note: 'Locked-week reversals need the Church Treasurer (branches) or the General Overseer (HQ Central).',
      };
    }
    case 'reconciliation': {
      const months = MONTHS.filter((m) => m <= LAST_ENDED_MONTH && `${m}-31` >= ctx.from && `${m}-01` <= ctx.to);
      const rows = ledgers.flatMap((l) =>
        months.flatMap((m) =>
          ACCOUNTS.filter((a) => a.ledgerId === l.id).map((a): Cell[] => {
            const r = ctx.reconciliations[`${a.id}|${m}`];
            // Months reconciled on paper before the wizard have no stored totals.
            const detail = r?.status === 'Reconciled' && r.matched > 0;
            return [l.name, a.kind, monthLabel(m), r?.status ?? 'Not started', detail ? r.statementTotal : '—', detail ? r.ledgerTotal : '—', detail ? r.statementTotal - r.ledgerTotal : '—', detail ? r.unmatched.length : '—', r?.by ?? '—'];
          }),
        ),
      );
      return {
        columns: [{ label: 'Ledger' }, { label: 'Account' }, { label: 'Month' }, { label: 'Status' }, { label: 'Statement', money: true }, { label: 'Ledger total', money: true }, { label: 'Difference', money: true }, { label: 'Explained', num: true }, { label: 'By' }],
        rows,
        note: rows.length ? `${rows.filter((r) => r[3] === 'Reconciled').length} of ${rows.length} accounts reconciled. Months reconciled before the wizard show no totals.` : 'Months can be reconciled once they have ended.',
      };
    }
    case 'pledge-fulfilment': {
      const rows = ctx.campaigns.map((c): Cell[] => {
        // From the member giving ledger, so it matches Pledge projects: changed amounts and cancelled pledges included.
        const list = ctx.pledges.filter((p) => p.campaignId === c.id && pledgeAmount(ctx.ledger, p) > 0).map((p) => ({ p, ...pledgeStanding(ctx.ledger, p, DEMO_TODAY) }));
        const pledged = list.reduce((a, x) => a + x.amount, 0);
        const paid = list.reduce((a, x) => a + x.paid, 0);
        return [c.name, c.target, pledged, paid, pct(paid, pledged), list.filter((x) => x.status === 'On track').length, list.filter((x) => x.status === 'Behind').length, list.filter((x) => x.status === 'Completed').length];
      });
      const col = (i: number) => rows.reduce((a, r) => a + (r[i] as number), 0);
      return {
        columns: [{ label: 'Campaign' }, { label: 'Target', money: true }, { label: 'Pledged', money: true }, { label: 'Paid', money: true }, { label: 'Of pledged', num: true }, { label: 'On track', num: true }, { label: 'Behind', num: true }, { label: 'Completed', num: true }],
        rows,
        total: ['Total', col(1), col(2), col(3), pct(col(3), col(2)), col(5), col(6), col(7)],
        note: 'Campaign totals only. Individual pledges are on the Pledges page for Treasury.',
      };
    }
    case 'budget-actual': {
      // Budgets are monthly; a month counts when the date range touches it.
      const months = MONTHS.filter((m) => `${m}-31` >= ctx.from && `${m}-01` <= ctx.to);
      const ids = ledgers.map((l) => l.id as string);
      const budgetOf = (c: string) =>
        Object.entries(ctx.budgets).reduce((a, [k, v]) => {
          const [l, d, cat, m] = k.split('|');
          return ids.includes(l) && cat === c && months.includes(m) && (!ctx.department || d === ctx.department) ? a + v : a;
        }, 0);
      const rows = ctx.lists.expenseAll.map((c): Cell[] => {
        const b = budgetOf(c);
        const a = sum(expenses.filter((e) => e.category === c));
        return [c, b, a, b - a, b ? pct(a, b) : '—'];
      }).filter((r) => r[1] || r[2]);
      const col = (i: number) => rows.reduce((a, r) => a + (r[i] as number), 0);
      return {
        columns: [{ label: 'Category' }, { label: 'Budget', money: true }, { label: 'Actual', money: true }, { label: 'Variance', money: true }, { label: 'Used', num: true }],
        rows,
        total: ['Total', col(1), col(2), col(3), pct(col(2), col(1))],
        note: `Budget covers ${months.map(monthLabel).join(', ') || 'no full month'}; actual is posted expenses in the date range.`,
      };
    }
  }
}
