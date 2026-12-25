import { useMemo, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowLeftRight, CalendarClock, CheckCircle2, Clock, Plus, Wallet } from 'lucide-react';
import { FinanceToast } from '../components/finance/FinanceRecordActions';
import { RecordTransferDrawer, TransferDraft } from '../components/finance/RecordTransferDrawer';
import { financeRole } from '../components/finance/financeAccess';
import { inputClass } from '../components/finance/financeForm';
import { FinCard, FinanceHeroCard, KpiTile, LedgerChip, LevelSwitcher, heroGhostButtonClass, useToast } from '../components/finance/financeUi';
import { REMITTANCE_STYLE, RemittanceRow, remittanceRow } from '../components/finance/reportMath';
import { useFinanceLevel } from '../components/finance/useFinanceLevel';
import { useAuthRole } from '../context/AuthRoleContext';
import { useFinance } from '../context/FinanceContext';
import { BRANCH_LEDGERS, LedgerId, MONTHS, remittanceBasis, fmtDate, fmtGhs, ledgerName, monthLabel } from '../data/financeData';

const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;

const RATES = [0.05, 0.1, 0.15, 0.2];

export function RemittancesPage() {
  const navigate = useNavigate();
  const { roleId, role } = useAuthRole();
  const { access, view, setView } = useFinanceLevel();
  const { entries, transfers } = useFinance();
  const [month, setMonth] = useState('2026-11');
  const basis = remittanceBasis();
  const [rate, setRate] = useState(basis.rate);
  const [draft, setDraft] = useState<TransferDraft | null>(null);
  const [toast, showToast] = useToast();
  const branchView = view !== 'church' && view !== 'hq';

  // A different rate scales the figures worked out at the Settings rate; the real basis is still to be agreed.
  const scale = (r: RemittanceRow): RemittanceRow => {
    if (rate === basis.rate) return r;
    const expected = Math.round((r.expected * rate) / basis.rate / 100) * 100;
    const balance = Math.max(0, expected - r.confirmed);
    return { ...r, expected, balance, status: balance === 0 ? 'Paid' : r.status === 'Paid' ? 'Partial' : r.status };
  };
  const rows = useMemo(
    () => (branchView ? MONTHS.map((m) => remittanceRow(view as LedgerId, m, entries, transfers)) : BRANCH_LEDGERS.map((l) => remittanceRow(l.id, month, entries, transfers))).map(scale),
    [branchView, view, month, entries, transfers, rate], // eslint-disable-line react-hooks/exhaustive-deps
  );
  if (!access || access.countOnly || access.summaryOnly || access.statusOnly || financeRole(roleId).isHeadAdmin) return <Navigate to="/finance" replace />;

  const sum = (k: 'expected' | 'sent' | 'confirmed' | 'balance') => rows.reduce((a, r) => a + r[k], 0);
  const canConfigure = financeRole(roleId).isChurchTreasurer;
  const canSend = (r: RemittanceRow) => access.recordLedger === r.ledgerId && r.balance > 0;

  return (
    <div className="pb-10">
      <FinanceHeroCard
        title="Remittance schedule"
        chip={branchView ? ledgerName(view as LedgerId) : monthLabel(month)}
        subtitle={`What each branch owes HQ, what it sent and what HQ confirmed. Due on the ${ordinal(basis.dueDay)} of the next month.`}
        tooltip="Expected = basis × the month's posted tithes. Sent counts every remittance recorded by the branch. Balance is what HQ has not yet confirmed."
        toolbar={access.views.length > 1 ? <LevelSwitcher views={access.views.filter((v) => v !== 'hq')} value={view === 'hq' ? 'church' : view} onChange={setView} /> : <LedgerChip v={view} />}
        actions={
          <button type="button" onClick={() => navigate('/finance/transfers')} className={heroGhostButtonClass}>
            <ArrowLeftRight className="h-4 w-4" />
            All transfers
          </button>
        }
        overlapBelow
      />

      <div className="relative z-10 -mt-12 grid grid-cols-2 gap-4 px-1 sm:px-4 xl:grid-cols-4">
        <KpiTile float icon={<Wallet className="h-5 w-5" />} value={fmtGhs(sum('expected'))} label="Expected" />
        <KpiTile float icon={<CheckCircle2 className="h-5 w-5" />} value={fmtGhs(sum('confirmed'))} label="Confirmed by HQ" />
        <KpiTile float icon={<Clock className="h-5 w-5" />} value={fmtGhs(sum('balance'))} label="Balance" />
        <KpiTile float icon={<AlertTriangle className="h-5 w-5" />} value={String(rows.filter((r) => r.status === 'Overdue').length)} label="Overdue" />
      </div>

      <div className="mt-8 grid grid-cols-1 gap-6 xl:grid-cols-[1fr_320px]">
        <FinCard
          title={branchView ? 'By month' : 'By branch'}
          action={
            !branchView && (
              <select aria-label="Month" value={month} onChange={(e) => setMonth(e.target.value)} className={`${inputClass} !h-10 !w-auto`}>
                {MONTHS.map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}
              </select>
            )
          }
        >
          <div className="relative -mx-6 overflow-x-auto">
            <table className="w-full min-w-[920px] text-[13px]">
              <thead>
                <tr className="text-left text-[12px] font-bold text-[#5C636B]">
                  <th className="px-6 py-2">{branchView ? 'Month' : 'Branch'}</th>
                  <th className="px-3 py-2">Due</th>
                  <th className="px-3 py-2 text-right">Expected</th>
                  <th className="px-3 py-2 text-right">Sent</th>
                  <th className="px-3 py-2 text-right">Confirmed</th>
                  <th className="px-3 py-2 text-right">Balance</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-6 py-2"><span className="sr-only">Action</span></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={`${r.ledgerId}-${r.month}`} className="h-14 border-t border-[#EEF1F6]">
                    <td className="px-6 font-semibold whitespace-nowrap text-[#1B2A4E]">{branchView ? monthLabel(r.month) : ledgerName(r.ledgerId)}</td>
                    <td className="px-3 whitespace-nowrap text-[#363F48]">{fmtDate(r.due)}</td>
                    <td className="px-3 text-right whitespace-nowrap text-[#363F48] tabular-nums">{fmtGhs(r.expected)}</td>
                    <td className="px-3 text-right whitespace-nowrap text-[#363F48] tabular-nums">{fmtGhs(r.sent)}</td>
                    <td className="px-3 text-right whitespace-nowrap text-[#363F48] tabular-nums">{fmtGhs(r.confirmed)}</td>
                    <td className={`px-3 text-right font-bold whitespace-nowrap tabular-nums ${r.balance > 0 ? 'text-[#B03A33]' : 'text-[#1B2A4E]'}`}>{fmtGhs(r.balance)}</td>
                    <td className="px-3">
                      <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-bold ${REMITTANCE_STYLE[r.status]}`}>{r.status}</span>
                      {r.awaitingConfirmation && <span className="ml-1.5 text-[11px] font-semibold whitespace-nowrap text-[#8A5A12]">awaiting HQ</span>}
                    </td>
                    <td className="px-6 text-right">
                      {canSend(r) ? (
                        <button
                          type="button"
                          onClick={() => setDraft({ to: 'hq', type: 'Remittance', period: r.month, amount: Math.max(0, r.expected - r.sent) || r.balance })}
                          className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#A6CE39] px-4 text-[12.5px] font-bold whitespace-nowrap text-[#1B2A4E] hover:bg-[#96BC2F]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Send
                        </button>
                      ) : (
                        r.sent > 0 && (
                          <button type="button" onClick={() => navigate('/finance/transfers')} className="text-[12.5px] font-bold whitespace-nowrap text-[#2B4373] hover:underline">
                            Transfers
                          </button>
                        )
                      )}
                    </td>
                  </tr>
                ))}
                <tr className="h-14 border-t-2 border-[#DDE0E6] font-bold text-[#1B2A4E]">
                  <td className="px-6" colSpan={2}>Total</td>
                  <td className="px-3 text-right whitespace-nowrap tabular-nums">{fmtGhs(sum('expected'))}</td>
                  <td className="px-3 text-right whitespace-nowrap tabular-nums">{fmtGhs(sum('sent'))}</td>
                  <td className="px-3 text-right whitespace-nowrap tabular-nums">{fmtGhs(sum('confirmed'))}</td>
                  <td className="px-3 text-right whitespace-nowrap tabular-nums">{fmtGhs(sum('balance'))}</td>
                  <td colSpan={2} />
                </tr>
              </tbody>
            </table>
          </div>
        </FinCard>

        <FinCard title="Basis" tooltip="The share of each branch's income sent to HQ. The church has not yet confirmed the final rule.">
          <span className="inline-flex items-center gap-1 rounded-full bg-[#F0A23B]/15 px-2.5 py-0.5 text-[11.5px] font-bold text-[#8A5A12]">
            <CalendarClock className="h-3.5 w-3.5" />
            To confirm
          </span>
          <p className="mt-3 text-[13px] text-[#363F48]">
            Sample basis: <span className="font-bold text-[#1B2A4E]">{Math.round(rate * 100)}% of tithes</span>, due on the {ordinal(basis.dueDay)} of the following month.
          </p>
          {canConfigure ? (
            <>
              <label htmlFor="rate" className="mt-4 mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Try another rate</label>
              <select id="rate" value={rate} onChange={(e) => setRate(Number(e.target.value))} className={inputClass}>
                {RATES.map((r) => <option key={r} value={r}>{Math.round(r * 100)}% of tithes</option>)}
              </select>
              <p className="mt-2 text-[12px] text-[#5C636B]">Preview only. The agreed basis is set once confirmed with the General Overseer.</p>
            </>
          ) : (
            <p className="mt-3 text-[12px] text-[#5C636B]">Set by the Church Treasurer.</p>
          )}
        </FinCard>
      </div>

      {access.recordLedger && <RecordTransferDrawer open={!!draft} onClose={() => setDraft(null)} from={access.recordLedger} by={role.personaName} draft={draft ?? undefined} onSaved={showToast} />}
      <FinanceToast message={toast} />
    </div>
  );
}
