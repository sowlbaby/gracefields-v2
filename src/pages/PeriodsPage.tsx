import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { CalendarCheck, CalendarRange, Lock, LockOpen, SendHorizontal } from 'lucide-react';
import { FinanceToast } from '../components/finance/FinanceRecordActions';
import { financeAccess, financeRole } from '../components/finance/financeAccess';
import { ghostButton, primaryButton } from '../components/finance/financeForm';
import { FinCard, FinanceHeroCard, KpiTile, useToast } from '../components/finance/financeUi';
import { DONE } from '../components/finance/reportMath';
import { Modal } from '../components/ui';
import { useAuthRole } from '../context/AuthRoleContext';
import { useFinance } from '../context/FinanceContext';
import { CURRENT_WEEK, LEDGERS, LedgerId, MONTHS, ReportStatus, monthLabel, weekEnded, weekLabel, weeksOfMonth } from '../data/financeData';

type CellState = 'Open' | 'Submitted' | 'Approved' | 'Closed';
const CELL_STYLE: Record<CellState, string> = {
  Open: 'border-[#DDE0E6] bg-white text-[#5C636B]',
  Submitted: 'border-[#F0A23B]/40 bg-[#F0A23B]/12 text-[#8A5A12]',
  Approved: 'border-[#2B4373]/20 bg-[#2B4373]/10 text-[#2B4373]',
  Closed: 'border-[#1B2A4E] bg-[#1B2A4E] text-white',
};
const cellState = (s: ReportStatus | undefined, monthClosed: boolean): CellState =>
  monthClosed ? 'Closed' : !s || s === 'Draft' || s === 'Returned' ? 'Open' : s === 'Submitted' || s === 'Checked' ? 'Submitted' : 'Approved';

export function PeriodsPage() {
  const navigate = useNavigate();
  const { roleId, role } = useAuthRole();
  const access = financeAccess(roleId);
  const who = financeRole(roleId);
  const { reports, months, churchMonths, closeMonth, advanceChurchMonth, isReconciled } = useFinance();
  const [closing, setClosing] = useState<{ ledgerId: LedgerId | 'church'; month: string } | null>(null);
  const [toast, showToast] = useToast();
  if (!access || access.countOnly || access.summaryOnly || access.statusOnly) return <Navigate to="/finance" replace />;

  const ledgers = access.views.includes('church') ? LEDGERS : LEDGERS.filter((l) => access.views.includes(l.id));
  const status = (l: LedgerId, w: number) => reports.find((r) => r.ledgerId === l && r.week === w)?.status;
  const closed = (l: LedgerId, m: string) => months[`${l}|${m}`] === 'Closed';
  const openWeeks = (l: LedgerId, m: string) => weeksOfMonth(m).filter((w) => !DONE.includes(status(l, w) ?? 'Draft'));
  const monthOver = (m: string) => weekEnded(weeksOfMonth(m).slice(-1)[0]);
  // Branch months are closed by the Church Treasurer; HQ Central too, before the church month goes to the GO.
  const canClose = who.isChurchTreasurer;
  const allCells = ledgers.flatMap((l) => MONTHS.flatMap((m) => weeksOfMonth(m).map((w) => cellState(status(l.id, w), closed(l.id, m)))));

  const confirmClose = () => {
    if (!closing) return;
    const err = closing.ledgerId === 'church' ? advanceChurchMonth(closing.month, role.personaName) : closeMonth(closing.ledgerId, closing.month, role.personaName);
    showToast(err || (closing.ledgerId === 'church' ? (churchMonths[closing.month] === 'Open' ? 'Sent to the General Overseer' : 'Church month approved and closed') : `${monthLabel(closing.month)} closed`));
    setClosing(null);
  };
  const churchAction = (m: string) => {
    const s = churchMonths[m];
    if (s === 'Open' && canClose) return { label: 'Send to GO', ready: LEDGERS.every((l) => closed(l.id, m)) };
    if (s === 'Awaiting GO' && who.isGO) return { label: 'Approve month', ready: true };
    return null;
  };

  return (
    <div className="pb-10">
      <FinanceHeroCard
        title="Periods"
        chip={`${monthLabel(MONTHS[0])} – ${monthLabel(MONTHS[MONTHS.length - 1])}`}
        subtitle="Every week and month for HQ Central and the branches. Locked weeks only change by reversal."
        tooltip="A week locks when it is submitted and stays locked once approved. A month can be closed only when all its weeks are approved. When every ledger is closed, the church month goes to the General Overseer."
        overlapBelow
      />

      <div className="relative z-10 -mt-12 grid grid-cols-2 gap-4 px-1 sm:px-4 xl:grid-cols-4">
        <KpiTile float icon={<LockOpen className="h-5 w-5" />} value={String(allCells.filter((c) => c === 'Open').length)} label="Open weeks" />
        <KpiTile float icon={<SendHorizontal className="h-5 w-5" />} value={String(allCells.filter((c) => c === 'Submitted').length)} label="Submitted" />
        <KpiTile float icon={<Lock className="h-5 w-5" />} value={String(allCells.filter((c) => c === 'Approved').length)} label="Approved" />
        <KpiTile float icon={<CalendarCheck className="h-5 w-5" />} value={String(allCells.filter((c) => c === 'Closed').length)} label="In closed months" />
      </div>

      <div className="mt-8 flex flex-wrap items-center gap-4 text-[12px] font-semibold text-[#5C636B]">
        {(Object.keys(CELL_STYLE) as CellState[]).map((s) => (
          <span key={s} className="inline-flex items-center gap-1.5">
            <span className={`h-4 w-4 rounded border ${CELL_STYLE[s]}`} />
            {s}
          </span>
        ))}
      </div>

      <FinCard className="mt-4">
        <div className="relative -mx-6 -my-2 overflow-x-auto">
          <table className="w-full min-w-[1080px] text-[12.5px]">
            <thead>
              <tr className="text-[12px] font-bold text-[#5C636B]">
                <th className="sticky left-0 z-10 bg-white px-6 py-2 text-left" rowSpan={2}>Ledger</th>
                {MONTHS.map((m) => (
                  <th key={m} colSpan={weeksOfMonth(m).length + 1} className="border-l border-[#EEF1F6] px-2 py-2 text-left text-[13px] text-[#1B2A4E]">{monthLabel(m)}</th>
                ))}
              </tr>
              <tr className="text-[11px] font-semibold text-[#8A919A]">
                {MONTHS.flatMap((m) => [
                  ...weeksOfMonth(m).map((w, i) => (
                    <th key={`${m}-${w}`} className={`px-1 py-1 text-center ${i === 0 ? 'border-l border-[#EEF1F6]' : ''}`} title={weekLabel(w)}>W{w}</th>
                  )),
                  <th key={`${m}-month`} className="px-2 py-1 text-center">Month</th>,
                ])}
              </tr>
            </thead>
            <tbody>
              {ledgers.map((l) => (
                <tr key={l.id} className="h-14 border-t border-[#EEF1F6]">
                  <td className="sticky left-0 z-10 bg-white px-6 font-semibold whitespace-nowrap text-[#1B2A4E]">{l.name}</td>
                  {MONTHS.flatMap((m) => {
                    const mc = closed(l.id, m);
                    const pending = openWeeks(l.id, m);
                    return [
                      ...weeksOfMonth(m).map((w, i) => {
                        const st = cellState(status(l.id, w), mc);
                        return (
                          <td key={`${m}-${w}`} className={`px-1 text-center ${i === 0 ? 'border-l border-[#EEF1F6]' : ''}`}>
                            <button
                              type="button"
                              onClick={() => navigate(`/finance/reports/${l.id}/${w}`)}
                              title={`${l.name} · ${weekLabel(w)} · ${st}${w === CURRENT_WEEK ? ' · this week' : ''}`}
                              aria-label={`${l.name} week ${w}: ${st}`}
                              className={`mx-auto flex h-9 w-11 items-center justify-center rounded-lg border text-[11px] font-bold ${CELL_STYLE[st]} ${w === CURRENT_WEEK ? 'ring-2 ring-[#A6CE39] ring-offset-1' : ''}`}
                            >
                              {st === 'Open' ? w : <Lock className="h-3.5 w-3.5" />}
                            </button>
                          </td>
                        );
                      }),
                      <td key={`${m}-month`} className="px-2 text-center">
                        {mc ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#1B2A4E] px-2.5 py-1 text-[11px] font-bold whitespace-nowrap text-white">
                            <Lock className="h-3 w-3" />
                            Closed
                          </span>
                        ) : canClose ? (
                          <button
                            type="button"
                            disabled={pending.length > 0 || !monthOver(m) || !isReconciled(l.id, m)}
                            title={!monthOver(m) ? `${monthLabel(m)} has not ended yet` : pending.length ? `Weeks ${pending.join(', ')} not approved yet` : !isReconciled(l.id, m) ? 'Reconcile the MoMo, POS and bank accounts first' : `Close ${monthLabel(m)} for ${l.name}`}
                            onClick={() => setClosing({ ledgerId: l.id, month: m })}
                            className="h-8 rounded-full bg-[#A6CE39] px-3 text-[11.5px] font-bold whitespace-nowrap text-[#1B2A4E] hover:bg-[#96BC2F] disabled:cursor-not-allowed disabled:bg-[#ECEEF2] disabled:text-[#8A919A]"
                          >
                            Close
                          </button>
                        ) : (
                          <span className="text-[11px] font-semibold text-[#8A919A]">Open</span>
                        )}
                      </td>,
                    ];
                  })}
                </tr>
              ))}
              {ledgers.length > 1 && (
                <tr className="h-14 border-t-2 border-[#DDE0E6]">
                  <td className="sticky left-0 z-10 bg-white px-6 font-bold whitespace-nowrap text-[#1B2A4E]">Church month</td>
                  {MONTHS.map((m) => {
                    const act = churchAction(m);
                    const s = churchMonths[m];
                    return (
                      <td key={m} colSpan={weeksOfMonth(m).length + 1} className="border-l border-[#EEF1F6] px-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold whitespace-nowrap ${s === 'Closed' ? 'bg-[#1B2A4E] text-white' : s === 'Awaiting GO' ? 'bg-[#F0A23B]/15 text-[#8A5A12]' : 'bg-[#ECEEF2] text-[#5C636B]'}`}>
                            {s === 'Closed' && <Lock className="h-3 w-3" />}
                            {s}
                          </span>
                          {act && (
                            <button
                              type="button"
                              disabled={!act.ready}
                              title={act.ready ? undefined : 'Close every ledger for this month first'}
                              onClick={() => setClosing({ ledgerId: 'church', month: m })}
                              className="h-8 rounded-full bg-[#A6CE39] px-3 text-[11.5px] font-bold whitespace-nowrap text-[#1B2A4E] hover:bg-[#96BC2F] disabled:cursor-not-allowed disabled:bg-[#ECEEF2] disabled:text-[#8A919A]"
                            >
                              {act.label}
                            </button>
                          )}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </FinCard>
      <p className="mt-3 flex items-center gap-1.5 text-[12px] text-[#5C636B]">
        <CalendarRange className="h-4 w-4" />
        A week belongs to the month its Thursday falls in. Select a week to open its report.
      </p>

      <Modal
        open={!!closing}
        onClose={() => setClosing(null)}
        title={closing?.ledgerId === 'church' ? (churchMonths[closing.month] === 'Open' ? 'Send the church month to the GO?' : 'Approve the church month?') : 'Close this month?'}
        description={closing ? `${closing.ledgerId === 'church' ? 'All locations' : LEDGERS.find((l) => l.id === closing.ledgerId)?.name} · ${monthLabel(closing.month)}` : ''}
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setClosing(null)} className={ghostButton}>Cancel</button>
            <button type="button" onClick={confirmClose} className={primaryButton}>Confirm</button>
          </div>
        }
      >
        <p className="text-[13px] text-[#363F48]">
          {closing?.ledgerId === 'church'
            ? churchMonths[closing.month] === 'Open'
              ? 'Every ledger is closed. The consolidated month goes to the General Overseer for final approval.'
              : 'The month is final for the whole church and goes to the GEM accountant.'
            : 'All weeks are approved. Closing the month locks it for good; later corrections post in the current open month by reversal.'}
        </p>
      </Modal>
      <FinanceToast message={toast} />
    </div>
  );
}
