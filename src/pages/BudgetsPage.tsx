import { useMemo, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { AlertTriangle, Gauge, Pencil, TrendingDown, Wallet } from 'lucide-react';
import { FinanceToast } from '../components/finance/FinanceRecordActions';
import { canSeeEntries } from '../components/finance/financeAccess';
import { ghostButton, inputClass, primaryButton } from '../components/finance/financeForm';
import { FinCard, FinanceHeroCard, HeroPhaseChip, KpiRow, KpiTile, LedgerChip, LevelSwitcher, heroGhostButtonClass, useToast } from '../components/finance/financeUi';
import { useFinanceLevel } from '../components/finance/useFinanceLevel';
import { useAuthRole } from '../context/AuthRoleContext';
import { useFinance } from '../context/FinanceContext';
import { BUDGET_PERIODS, DEPARTMENTS, ExpenseCategory, LEDGERS, LedgerId, budgetKey, budgetTone, fmtGhs, ledgerName, parseGhs } from '../data/financeData';
import { useFinanceLists } from '../settings/useProcessRules';

const BAR = { ok: 'bg-[#2B4373]', near: 'bg-[#F0A23B]', over: 'bg-[#E5534B]' } as const;

/** Share of budget used, with the amber (80%) and red (over 100%) bands. */
export function UsedBar({ budget, actual }: { budget: number; actual: number }) {
  const pct = budget ? Math.round((actual / budget) * 100) : actual ? 101 : 0;
  const tone = budgetTone(pct);
  return (
    <div className="flex items-center gap-2.5">
      <div className="h-2 w-28 overflow-hidden rounded-full bg-[#EEF1F6]" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Budget used">
        <div className={`h-full rounded-full ${BAR[tone]}`} style={{ width: `${Math.min(100, pct)}%` }} />
      </div>
      <span className={`min-w-12 whitespace-nowrap text-right text-[12px] font-bold tabular-nums ${tone === 'over' ? 'text-[#B03A33]' : tone === 'near' ? 'text-[#8A5A12]' : 'text-[#363F48]'}`}>{budget ? `${pct}%` : 'No budget'}</span>
    </div>
  );
}

/** FN20: budget per branch and department by category and period, against posted expenses. */
export function BudgetsPage() {
  const { expense } = useFinanceLists();
  const { role } = useAuthRole();
  const { access, view, setView } = useFinanceLevel();
  const { entries, budgets, setBudgets } = useFinance();
  const [period, setPeriod] = useState(BUDGET_PERIODS[0].id);
  const [department, setDepartment] = useState('');
  const [editing, setEditing] = useState<Record<string, string> | null>(null);
  const [toast, showToast] = useToast();

  const months = BUDGET_PERIODS.find((p) => p.id === period)!.months;
  const ledgers: LedgerId[] = view === 'church' ? LEDGERS.map((l) => l.id) : [view as LedgerId];
  const deptOk = (d: string) => !department || d === department;

  const budgetOf = (cat: ExpenseCategory, dept?: string) =>
    Object.entries(budgets).reduce((a, [k, v]) => {
      const [l, d, c, m] = k.split('|');
      return ledgers.includes(l as LedgerId) && c === cat && months.includes(m) && (dept ? d === dept : deptOk(d)) ? a + v : a;
    }, 0);
  const spent = useMemo(
    () => entries.filter((e) => e.type === 'Expense' && e.status === 'Posted' && ledgers.includes(e.ledgerId) && months.some((m) => e.date.startsWith(m)) && deptOk(e.department ?? 'General')),
    [entries, ledgers.join(), months.join(), department], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const rows = expense.map((c) => ({ c, budget: budgetOf(c), actual: spent.filter((e) => e.category === c).reduce((a, e) => a + e.amount, 0) })).filter((r) => r.budget || r.actual);
  const totalBudget = rows.reduce((a, r) => a + r.budget, 0);
  const totalActual = rows.reduce((a, r) => a + r.actual, 0);
  const over = rows.filter((r) => r.actual > r.budget);
  const byDept = DEPARTMENTS.map((d) => {
    const budget = expense.reduce((a, c) => a + budgetOf(c, d), 0);
    const actual = spent.filter((e) => (e.department ?? 'General') === d).reduce((a, e) => a + e.amount, 0);
    return { d, budget, actual };
  }).filter((r) => r.budget || r.actual);

  if (!canSeeEntries(access) || access?.consolidatedOnly || access?.requisitionsOnly) return <Navigate to="/finance" replace />;

  // Each ledger's own treasury sets its budget; one department at a time, as a monthly amount.
  const canEdit = view !== 'church' && access?.recordLedger === view;
  const startEdit = () =>
    setEditing(Object.fromEntries(expense.map((c) => [c, ((budgets[budgetKey(view as LedgerId, department, c, months[0])] ?? 0) / 100).toFixed(2)])));
  const save = () => {
    if (!editing) return;
    const bad = Object.values(editing).some((v) => v.trim() !== '' && v.trim() !== '0.00' && v.trim() !== '0' && parseGhs(v) === null);
    if (bad) return showToast('Check the amounts: positive numbers, up to 2 decimals');
    const changes: Record<string, number> = {};
    expense.forEach((c) => months.forEach((m) => (changes[budgetKey(view as LedgerId, department, c, m)] = parseGhs(editing[c]) ?? 0)));
    setBudgets(changes, role.personaName, `${ledgerName(view as LedgerId)} · ${department} · ${BUDGET_PERIODS.find((p) => p.id === period)!.label}`);
    setEditing(null);
    showToast(`${department} budget saved for ${months.length} month${months.length > 1 ? 's' : ''}`);
  };

  return (
    <div className="pb-10">
      <FinanceHeroCard
        title="Budgets"
        status={<HeroPhaseChip phase={3} />}
        subtitle="Budget against posted expenses by category. Amber from 80% used, red when over."
        tooltip="Budgets are set per ledger and department as a monthly amount. Transfers between ledgers are not expenses and never count against a budget."
        toolbar={access!.views.length > 1 ? <LevelSwitcher views={access!.views} value={view} onChange={(v) => { setView(v); setEditing(null); }} /> : <LedgerChip v={view} />}
        actions={
          canEdit &&
          !editing && (
            <button type="button" onClick={startEdit} disabled={!department} title={department ? undefined : 'Pick a department to edit its budget'} className={heroGhostButtonClass}>
              <Pencil className="h-4 w-4" />
              Edit budget
            </button>
          )
        }
        overlapBelow
      />

      <KpiRow>
        <KpiTile float icon={<Wallet className="h-5 w-5" />} value={fmtGhs(totalBudget)} label="Budget" />
        <KpiTile float icon={<Gauge className="h-5 w-5" />} value={fmtGhs(totalActual)} label={`Spent · ${totalBudget ? Math.round((totalActual / totalBudget) * 100) : 0}%`} />
        <KpiTile float icon={<TrendingDown className="h-5 w-5" />} value={fmtGhs(totalBudget - totalActual)} label={totalBudget >= totalActual ? 'Remaining' : 'Over budget'} />
        <KpiTile float icon={<AlertTriangle className="h-5 w-5" />} value={String(over.length)} label="Categories over" />
      </KpiRow>

      <div className="mt-8 grid grid-cols-1 gap-6 xl:grid-cols-[1fr_340px]">
        <FinCard
          title="Budget vs actual"
          action={
            <div className="flex flex-wrap justify-end gap-2">
              <select aria-label="Period" value={period} onChange={(e) => { setPeriod(e.target.value); setEditing(null); }} className={`${inputClass} !h-10 !w-auto`}>
                {BUDGET_PERIODS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
              </select>
              <select aria-label="Department" value={department} onChange={(e) => { setDepartment(e.target.value); setEditing(null); }} className={`${inputClass} !h-10 !w-auto`}>
                <option value="">All departments</option>
                {DEPARTMENTS.map((d) => <option key={d}>{d}</option>)}
              </select>
            </div>
          }
        >
          {editing && (
            <p className="mb-3 rounded-xl bg-[#2B4373]/8 px-3 py-2 text-[12px] font-semibold text-[#2B4373]">
              Monthly amounts for {department}, {ledgerName(view as LedgerId)}. Saving applies them to each month of {BUDGET_PERIODS.find((p) => p.id === period)!.label}.
            </p>
          )}
          {rows.length === 0 && !editing ? (
            <p className="rounded-[14px] bg-[#F4F6FA] p-5 text-[13px] text-[#5C636B]">No budget or spending for this selection.</p>
          ) : (
            <div className="relative -mx-6 overflow-x-auto">
              <table className="w-full min-w-[720px] text-[13px]">
                <thead>
                  <tr className="text-left text-[12px] font-bold text-[#5C636B]">
                    <th className="px-6 py-2">Category</th>
                    <th className="px-3 py-2 text-right">{editing ? 'Budget per month' : 'Budget'}</th>
                    <th className="px-3 py-2 text-right">Actual</th>
                    <th className="px-3 py-2 text-right">Variance</th>
                    <th className="px-6 py-2">Used</th>
                  </tr>
                </thead>
                <tbody>
                  {(editing ? expense.map((c) => rows.find((r) => r.c === c) ?? { c, budget: 0, actual: 0 }) : rows).map((r) => (
                    <tr key={r.c} className="h-14 border-t border-[#EEF1F6]">
                      <td className="px-6 font-semibold text-[#1B2A4E]">{r.c}</td>
                      <td className="px-3 text-right whitespace-nowrap tabular-nums text-[#363F48]">
                        {editing ? (
                          <input aria-label={`${r.c} monthly budget`} inputMode="decimal" value={editing[r.c]} onChange={(e) => setEditing({ ...editing, [r.c]: e.target.value })} className={`${inputClass} !h-10 !w-36 text-right tabular-nums`} />
                        ) : (
                          fmtGhs(r.budget)
                        )}
                      </td>
                      <td className="px-3 text-right whitespace-nowrap tabular-nums text-[#363F48]">{fmtGhs(r.actual)}</td>
                      <td className={`px-3 text-right font-bold whitespace-nowrap tabular-nums ${r.budget - r.actual < 0 ? 'text-[#B03A33]' : 'text-[#246E4C]'}`}>{fmtGhs(r.budget - r.actual)}</td>
                      <td className="px-6"><UsedBar budget={r.budget} actual={r.actual} /></td>
                    </tr>
                  ))}
                  {!editing && (
                    <tr className="h-14 border-t-2 border-[#DDE0E6] font-bold text-[#1B2A4E]">
                      <td className="px-6">Total</td>
                      <td className="px-3 text-right whitespace-nowrap tabular-nums">{fmtGhs(totalBudget)}</td>
                      <td className="px-3 text-right whitespace-nowrap tabular-nums">{fmtGhs(totalActual)}</td>
                      <td className="px-3 text-right whitespace-nowrap tabular-nums">{fmtGhs(totalBudget - totalActual)}</td>
                      <td className="px-6"><UsedBar budget={totalBudget} actual={totalActual} /></td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
          {editing && (
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setEditing(null)} className={ghostButton}>Cancel</button>
              <button type="button" onClick={save} className={primaryButton}>Save budget</button>
            </div>
          )}
          {months.includes('2026-12') && !editing && <p className="mt-4 text-[12px] text-[#8A919A]">December is still running, so its spending is to date.</p>}
        </FinCard>

        <FinCard title="By department">
          <ul className="space-y-3.5">
            {byDept.map((r) => (
              <li key={r.d}>
                <button type="button" onClick={() => setDepartment(r.d === department ? '' : r.d)} className="w-full text-left" aria-pressed={r.d === department}>
                  <div className="flex items-center justify-between gap-2 text-[13px]">
                    <span className={`font-semibold ${r.d === department ? 'text-[#1B2A4E] underline' : 'text-[#1B2A4E]'}`}>{r.d}</span>
                    <span className="tabular-nums text-[#5C636B]">{fmtGhs(r.actual)} / {fmtGhs(r.budget)}</span>
                  </div>
                  <div className="mt-1.5"><UsedBar budget={r.budget} actual={r.actual} /></div>
                </button>
              </li>
            ))}
          </ul>
        </FinCard>
      </div>
      <FinanceToast message={toast} />
    </div>
  );
}
