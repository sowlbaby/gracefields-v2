import { useMemo, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { ArrowDownRight, ArrowLeftRight, ArrowUpRight, CheckCircle2, FileDown, FileSpreadsheet, Lock, Scale, SendHorizontal } from 'lucide-react';
import { FinanceToast } from '../components/finance/FinanceRecordActions';
import { financeAccess, financeRole } from '../components/finance/financeAccess';
import { ghostButton, primaryButton } from '../components/finance/financeForm';
import { ReconStatus } from '../components/finance/ReconStatus';
import { FinCard, FinanceHeroCard, KpiTile, SectionTitle, heroGhostButtonClass, heroPrimaryButtonClass, useToast } from '../components/finance/financeUi';
import { downloadCsv } from '../components/finance/exportUtils';
import { EmptyState, Modal } from '../components/ui';
import { useAuthRole } from '../context/AuthRoleContext';
import { useFinance } from '../context/FinanceContext';
import { FinanceEntry, LEDGERS, MONTHS, fmtGhs, monthLabel } from '../data/financeData';
import { useChurch, useExportLog, useFinanceLists } from '../settings/useProcessRules';

const sum = (l: FinanceEntry[]) => l.reduce((a, e) => a + e.amount, 0);
const STEPS = ['Ledgers closed', 'Sent to GO', 'GO approved', 'With GEM accountant'];

export function MonthlyReportPage() {
  const { incomeAll, expenseAll, methodsAll } = useFinanceLists();
  const church = useChurch();
  const logExport = useExportLog();
  const navigate = useNavigate();
  const { roleId, role } = useAuthRole();
  const access = financeAccess(roleId);
  const who = financeRole(roleId);
  const { entries, months, churchMonths, advanceChurchMonth, logAudit } = useFinance();
  const gem = !!access?.consolidatedOnly;
  const released = (m: string) => churchMonths[m] === 'Closed';
  const [month, setMonth] = useState(() => (gem ? [...MONTHS].reverse().find(released) ?? MONTHS[0] : '2026-11'));
  const [confirm, setConfirm] = useState(false);
  const [toast, showToast] = useToast();

  const inMonth = useMemo(() => entries.filter((e) => e.status === 'Posted' && e.date.startsWith(month)), [entries, month]);
  if (!access || access.countOnly || access.summaryOnly || access.statusOnly || !access.views.includes('church')) return <Navigate to="/finance" replace />;

  const status = churchMonths[month];
  const closedLedgers = LEDGERS.filter((l) => months[`${l.id}|${month}`] === 'Closed').length;
  const step = status === 'Closed' ? 4 : status === 'Awaiting GO' ? 1 : closedLedgers === LEDGERS.length ? 1 : 0;
  const hidden = gem && !released(month);

  const income = inMonth.filter((e) => e.type === 'Income');
  const expenses = inMonth.filter((e) => e.type === 'Expense');
  const transfers = inMonth.filter((e) => e.type === 'Transfer');
  const out = sum(transfers.filter((e) => e.direction === 'out'));
  const inn = sum(transfers.filter((e) => e.direction === 'in'));
  const byLedger = LEDGERS.map((l) => {
    const mine = inMonth.filter((e) => e.ledgerId === l.id);
    const i = sum(mine.filter((e) => e.type === 'Income'));
    const x = sum(mine.filter((e) => e.type === 'Expense'));
    return {
      l,
      income: i,
      expenses: x,
      net: i - x,
      tin: sum(mine.filter((e) => e.type === 'Transfer' && e.direction === 'in')),
      tout: sum(mine.filter((e) => e.type === 'Transfer' && e.direction === 'out')),
      closed: months[`${l.id}|${month}`] === 'Closed',
    };
  });
  const totalIncome = sum(income);
  const totalExpenses = sum(expenses);
  const catCell = (list: FinanceEntry[], cat: string, ledger?: string) => sum(list.filter((e) => e.category === cat && (!ledger || e.ledgerId === ledger)));
  const incomeCats = incomeAll.filter((c) => catCell(income, c));
  const expenseCats = expenseAll.filter((c) => catCell(expenses, c));

  const act = status === 'Open' && who.isChurchTreasurer ? { label: 'Send to GO', ready: closedLedgers === LEDGERS.length } : status === 'Awaiting GO' && who.isGO ? { label: 'Approve and send to GEM', ready: true } : null;

  const exportExcel = () => {
    logExport(`Finance · Consolidated monthly report ${monthLabel(month)}`, byLedger.length);
    const money = (n: number) => (n / 100).toFixed(2);
    downloadCsv(`gracefields-consolidated-${month}.csv`, [
      [`${church.name} · Consolidated monthly report`, monthLabel(month), status === 'Closed' ? 'Final' : 'Draft'],
      [],
      ['Ledger', 'Income', 'Expenses', 'Net', 'Transfers in', 'Transfers out'],
      ...byLedger.map((r) => [r.l.name, money(r.income), money(r.expenses), money(r.net), money(r.tin), money(r.tout)]),
      ['Eliminations (transfers removed)', '', '', '', money(-inn), money(-out)],
      ['Church total', money(totalIncome), money(totalExpenses), money(totalIncome - totalExpenses), '', ''],
      [],
      ['Income category', ...LEDGERS.map((l) => l.name), 'Total'],
      ...incomeCats.map((c) => [c, ...LEDGERS.map((l) => money(catCell(income, c, l.id))), money(catCell(income, c))]),
      [],
      ['Method', 'Amount'],
      ...methodsAll.map((m) => [m, money(sum(income.filter((e) => e.method === m)))]),
      [],
      ['Expense category', ...LEDGERS.map((l) => l.name), 'Total'],
      ...expenseCats.map((c) => [c, ...LEDGERS.map((l) => money(catCell(expenses, c, l.id))), money(catCell(expenses, c))]),
    ]);
    logAudit('Export', `Consolidated report ${monthLabel(month)} · Excel`, role.personaName);
    showToast('Excel file downloaded · export logged');
  };
  const exportPdf = () => {
    logAudit('Export', `Consolidated report ${monthLabel(month)} · PDF`, role.personaName);
    window.print();
  };

  return (
    <div className="pb-10">
      <FinanceHeroCard
        title="Monthly consolidated report"
        chip={monthLabel(month)}
        status={
          <span className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold ${status === 'Closed' ? 'bg-[#A6CE39] text-[#1B2A4E]' : 'bg-white/15 text-white'}`}>
            {status === 'Closed' && <Lock className="h-3.5 w-3.5" />}
            {status === 'Closed' ? 'Final' : status === 'Awaiting GO' ? 'Awaiting GO' : 'Draft'}
          </span>
        }
        subtitle={gem ? 'Read only. Months appear here once the General Overseer approves them.' : 'All ledgers combined. Transfers between ledgers cancel out and are shown separately.'}
        tooltip="Church month close: every ledger's month closed → Church Treasurer sends the consolidated report → General Overseer approves → released to the GEM oversight accountant."
        toolbar={
          <select aria-label="Month" value={month} onChange={(e) => setMonth(e.target.value)} className="h-10 rounded-full border-0 bg-white/12 px-4 text-[13px] font-bold text-white [&>option]:text-[#1B2A4E]">
            {MONTHS.map((m) => (
              <option key={m} value={m} disabled={gem && !released(m)}>
                {monthLabel(m)}{gem && !released(m) ? ' · not released' : ''}
              </option>
            ))}
          </select>
        }
        actions={
          !hidden && (
            <>
              <button type="button" onClick={exportPdf} className={heroGhostButtonClass}><FileDown className="h-4 w-4" />PDF</button>
              <button type="button" onClick={exportExcel} className={heroGhostButtonClass}><FileSpreadsheet className="h-4 w-4" />Excel</button>
              {act && (
                <button type="button" disabled={!act.ready} title={act.ready ? undefined : `${LEDGERS.length - closedLedgers} ledger months still open`} onClick={() => setConfirm(true)} className={`${heroPrimaryButtonClass} disabled:cursor-not-allowed disabled:opacity-50`}>
                  <SendHorizontal className="h-4 w-4" />
                  {act.label}
                </button>
              )}
            </>
          )
        }
        overlapBelow
      />

      {hidden ? (
        <div className="relative z-10 -mt-12 mx-1 sm:mx-4">
          <EmptyState icon={<Lock className="h-6 w-6" />} title={`${monthLabel(month)} not released yet`} description="The Church Treasurer and General Overseer are still closing this month." />
        </div>
      ) : (
        <>
          <section className="relative z-10 -mt-12 mx-1 rounded-2xl border border-[#DDE0E6] bg-white p-6 sm:mx-4">
            <ol className="flex w-full items-start" aria-label="Month close progress">
              {STEPS.map((s, i) => {
                const done = i < step || step === 4;
                const current = i === step && step < 4;
                return (
                  <li key={s} className="relative flex flex-1 flex-col items-center text-center">
                    {i > 0 && <span className={`absolute top-3.5 right-1/2 h-0.5 w-full ${i <= step ? 'bg-[#2B4373]' : 'bg-[#DDE0E6]'}`} aria-hidden="true" />}
                    <span className={`relative z-10 flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-bold ${done ? 'bg-[#2B4373] text-white' : current ? 'bg-[#A6CE39] text-[#1B2A4E]' : 'border border-[#DDE0E6] bg-white text-[#8A919A]'}`}>
                      {done ? <CheckCircle2 className="h-4 w-4" /> : i + 1}
                    </span>
                    <span className={`mt-1.5 px-0.5 text-[11px] leading-tight font-semibold ${current ? 'text-[#1B2A4E]' : 'text-[#5C636B]'}`}>{s}</span>
                  </li>
                );
              })}
            </ol>
            {!gem && status === 'Open' && (
              <p className="mt-4 border-t border-[#EEF1F6] pt-3 text-[12.5px] text-[#5C636B]">
                {closedLedgers} of {LEDGERS.length} ledger months closed.{' '}
                <button type="button" onClick={() => navigate('/finance/periods')} className="font-bold text-[#2B4373] hover:underline">Open periods</button>
              </p>
            )}
          </section>

          <div className="mt-6 grid grid-cols-2 gap-4 xl:grid-cols-4">
            <KpiTile icon={<ArrowDownRight className="h-5 w-5" />} value={fmtGhs(totalIncome)} label="Church income" />
            <KpiTile icon={<ArrowUpRight className="h-5 w-5" />} value={fmtGhs(totalExpenses)} label="Church expenses" />
            <KpiTile icon={<Scale className="h-5 w-5" />} value={fmtGhs(totalIncome - totalExpenses)} label="Net" />
            <KpiTile icon={<ArrowLeftRight className="h-5 w-5" />} value={fmtGhs(out)} label="Transfers eliminated" />
          </div>

          <SectionTitle>By ledger</SectionTitle>
          <FinCard className="mt-4">
            <div className="relative -mx-6 -my-2 overflow-x-auto">
              <table className="w-full min-w-[960px] text-[13px]">
                <thead>
                  <tr className="text-left text-[12px] font-bold text-[#5C636B]">
                    <th className="px-6 py-2">Ledger</th>
                    <th className="px-3 py-2 text-right">Income</th>
                    <th className="px-3 py-2 text-right">Expenses</th>
                    <th className="px-3 py-2 text-right">Net</th>
                    <th className="px-3 py-2 text-right">Transfers in</th>
                    <th className="px-3 py-2 text-right">Transfers out</th>
                    <th className="px-3 py-2">Month</th>
                    <th className="px-6 py-2">Reconciliation</th>
                  </tr>
                </thead>
                <tbody>
                  {byLedger.map((r) => (
                    <tr key={r.l.id} className="h-14 border-t border-[#EEF1F6]">
                      <td className="px-6 font-semibold whitespace-nowrap text-[#1B2A4E]">{r.l.name}</td>
                      <td className="px-3 text-right whitespace-nowrap text-[#363F48] tabular-nums">{fmtGhs(r.income)}</td>
                      <td className="px-3 text-right whitespace-nowrap text-[#363F48] tabular-nums">{fmtGhs(r.expenses)}</td>
                      <td className={`px-3 text-right font-bold whitespace-nowrap tabular-nums ${r.net < 0 ? 'text-[#B03A33]' : 'text-[#246E4C]'}`}>{fmtGhs(r.net)}</td>
                      <td className="px-3 text-right whitespace-nowrap text-[#5C636B] tabular-nums">{r.tin ? fmtGhs(r.tin) : '—'}</td>
                      <td className="px-3 text-right whitespace-nowrap text-[#5C636B] tabular-nums">{r.tout ? fmtGhs(r.tout) : '—'}</td>
                      <td className="px-3">
                        {r.closed ? (
                          <span className="inline-flex items-center gap-1 text-[12px] font-bold text-[#1B2A4E]"><Lock className="h-3 w-3" />Closed</span>
                        ) : (
                          <span className="text-[12px] font-semibold text-[#8A5A12]">Open</span>
                        )}
                      </td>
                      <td className="px-6"><ReconStatus ledgerId={r.l.id} month={month} /></td>
                    </tr>
                  ))}
                  <tr className="h-14 border-t border-[#DDE0E6] text-[#5C636B]">
                    <td className="px-6 font-semibold whitespace-nowrap">Eliminations (transfers)</td>
                    <td className="px-3 text-right">—</td>
                    <td className="px-3 text-right">—</td>
                    <td className="px-3 text-right">—</td>
                    <td className="px-3 text-right whitespace-nowrap tabular-nums">{fmtGhs(-inn)}</td>
                    <td className="px-3 text-right whitespace-nowrap tabular-nums">{fmtGhs(-out)}</td>
                    <td className="px-6 text-[12px]" colSpan={2}>{out !== inn ? `${fmtGhs(out - inn)} in transit or mismatched` : 'Balanced'}</td>
                  </tr>
                  <tr className="h-14 border-t-2 border-[#DDE0E6] font-bold text-[#1B2A4E]">
                    <td className="px-6">Church total</td>
                    <td className="px-3 text-right whitespace-nowrap tabular-nums">{fmtGhs(totalIncome)}</td>
                    <td className="px-3 text-right whitespace-nowrap tabular-nums">{fmtGhs(totalExpenses)}</td>
                    <td className="px-3 text-right whitespace-nowrap tabular-nums">{fmtGhs(totalIncome - totalExpenses)}</td>
                    <td colSpan={4} />
                  </tr>
                </tbody>
              </table>
            </div>
          </FinCard>

          <SectionTitle>Income by category and ledger</SectionTitle>
          <Matrix list={income} cats={incomeCats} cell={catCell} total={totalIncome} />

          <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-[360px_1fr]">
            <FinCard title="Income by method">
              <ul className="space-y-3">
                {methodsAll.map((m) => {
                  const v = sum(income.filter((e) => e.method === m));
                  const pct = totalIncome ? (v / totalIncome) * 100 : 0;
                  return (
                    <li key={m}>
                      <div className="flex justify-between text-[13px]">
                        <span className="font-semibold text-[#1B2A4E]">{m}</span>
                        <span className="text-[#363F48] tabular-nums">{fmtGhs(v)}</span>
                      </div>
                      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#EEF1F6]"><div className="h-full rounded-full bg-[#2B4373]" style={{ width: `${pct}%` }} /></div>
                    </li>
                  );
                })}
              </ul>
            </FinCard>
            <div className="min-w-0">
              <h3 className="text-[16px] font-bold text-[#1B2A4E]">Expenses by category and ledger</h3>
              <Matrix list={expenses} cats={expenseCats} cell={catCell} total={totalExpenses} />
            </div>
          </div>
        </>
      )}

      <Modal
        open={confirm}
        onClose={() => setConfirm(false)}
        title={status === 'Open' ? 'Send to the General Overseer?' : 'Approve and release?'}
        description={monthLabel(month)}
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setConfirm(false)} className={ghostButton}>Cancel</button>
            <button
              type="button"
              onClick={() => {
                const was = status;
                const err = advanceChurchMonth(month, role.personaName);
                showToast(err || (was === 'Open' ? 'Sent to the General Overseer' : 'Approved · released to the GEM accountant'));
                setConfirm(false);
              }}
              className={primaryButton}
            >
              Confirm
            </button>
          </div>
        }
      >
        <p className="text-[13px] text-[#363F48]">
          {status === 'Open' ? 'Every ledger is closed. The General Overseer reviews the consolidated figures next.' : 'The month becomes final for the whole church and the GEM oversight accountant can read it.'}
        </p>
        <p className="mt-3 rounded-xl bg-[#F7F8FB] px-3 py-2 text-[12.5px] font-semibold text-[#1B2A4E] tabular-nums">
          Income {fmtGhs(totalIncome)} · Expenses {fmtGhs(totalExpenses)} · Net {fmtGhs(totalIncome - totalExpenses)}
        </p>
      </Modal>
      <FinanceToast message={toast} />
    </div>
  );
}

function Matrix({ list, cats, cell, total }: { list: FinanceEntry[]; cats: string[]; cell: (l: FinanceEntry[], c: string, ledger?: string) => number; total: number }) {
  if (!cats.length) return <p className="mt-4 text-[13px] text-[#5C636B]">Nothing recorded this month.</p>;
  return (
    <div className="relative mt-4 overflow-x-auto rounded-2xl border border-[#DDE0E6] bg-white">
      <table className="w-full min-w-[1180px] text-[12.5px]">
        <thead>
          <tr className="bg-[#F7F8FB] text-left text-[11.5px] font-bold text-[#5C636B]">
            <th className="sticky left-0 z-10 bg-[#F7F8FB] px-5 py-3">Category</th>
            {LEDGERS.map((l) => <th key={l.id} className="px-2 py-3 text-right whitespace-nowrap">{l.name}</th>)}
            <th className="px-5 py-3 text-right">Total</th>
          </tr>
        </thead>
        <tbody>
          {cats.map((c) => (
            <tr key={c} className="h-14 border-t border-[#EEF1F6]">
              <td className="sticky left-0 z-10 bg-white px-5 font-semibold whitespace-nowrap text-[#1B2A4E]">{c}</td>
              {LEDGERS.map((l) => {
                const v = cell(list, c, l.id);
                return <td key={l.id} className="px-2 text-right whitespace-nowrap text-[#363F48] tabular-nums">{v ? fmtGhs(v) : '—'}</td>;
              })}
              <td className="px-5 text-right font-bold whitespace-nowrap text-[#1B2A4E] tabular-nums">{fmtGhs(cell(list, c))}</td>
            </tr>
          ))}
          <tr className="h-14 border-t-2 border-[#DDE0E6] font-bold text-[#1B2A4E]">
            <td className="sticky left-0 z-10 bg-white px-5">Total</td>
            {LEDGERS.map((l) => <td key={l.id} className="px-2 text-right whitespace-nowrap tabular-nums">{fmtGhs(list.filter((e) => e.ledgerId === l.id).reduce((a, e) => a + e.amount, 0))}</td>)}
            <td className="px-5 text-right whitespace-nowrap tabular-nums">{fmtGhs(total)}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}
