import { useMemo, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { AlertTriangle, BellRing, CheckCircle2, CornerUpLeft, FileBarChart, Inbox, Lock, SendHorizontal } from 'lucide-react';
import { FinanceToast } from '../components/finance/FinanceRecordActions';
import { financeAccess, financeRole } from '../components/finance/financeAccess';
import { ghostButton, inputClass, labelClass, primaryButton, secondaryButton } from '../components/finance/financeForm';
import { FinanceHeroCard, KpiTile, LedgerChip, Restricted, useToast } from '../components/finance/financeUi';
import { DONE, REMITTANCE_STYLE, daysLate, dueLabel, remittanceRow, reportMove, statusText, waitingOn, weekFigures } from '../components/finance/reportMath';
import { EmptyState, Modal } from '../components/ui';
import { useAuthRole } from '../context/AuthRoleContext';
import { useFinance } from '../context/FinanceContext';
import { CURRENT_WEEK, LEDGERS, LedgerId, REPORT_WEEK, WeeklyReport, fmtGhs, fmtGhsShort, ledgerName, monthOfWeek, weekLabel } from '../data/financeData';

type Filter = 'All' | 'Needs me' | 'Not submitted' | 'Awaiting Admin' | 'Awaiting approval' | 'Returned' | 'Locked';
const FILTERS: Filter[] = ['All', 'Needs me', 'Not submitted', 'Awaiting Admin', 'Awaiting approval', 'Returned', 'Locked'];
const WEEKS = Array.from({ length: CURRENT_WEEK - 40 }, (_, i) => CURRENT_WEEK - i);

const prevMonth = (m: string) => {
  const [y, mo] = m.split('-').map(Number);
  return mo === 1 ? `${y - 1}-12` : `${y}-${String(mo - 1).padStart(2, '0')}`;
};

export function ReportsInboxPage() {
  const navigate = useNavigate();
  const { roleId, role } = useAuthRole();
  const access = financeAccess(roleId);
  const { entries, reports, transfers, actOnReport } = useFinance();
  const [week, setWeek] = useState(REPORT_WEEK);
  const [filter, setFilter] = useState<Filter>('All');
  const [selected, setSelected] = useState<string[]>([]);
  const [bulk, setBulk] = useState(false);
  const [returning, setReturning] = useState<WeeklyReport | null>(null);
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const [toast, showToast] = useToast();

  const churchWide = !!access?.views.includes('church');
  const ownLedger = !churchWide ? (access?.views[0] as LedgerId | undefined) : undefined;
  const base = useMemo(
    () =>
      churchWide
        ? LEDGERS.map((l) => reports.find((r) => r.ledgerId === l.id && r.week === week)!).filter(Boolean)
        : reports.filter((r) => r.ledgerId === ownLedger && r.week >= 41).sort((a, b) => b.week - a.week),
    [churchWide, reports, week, ownLedger],
  );
  if (!access || access.countOnly || access.summaryOnly) return <Navigate to="/finance" replace />;

  const money = !access.statusOnly;
  const key = (r: WeeklyReport) => `${r.ledgerId}|${r.week}`;
  const test: Record<Filter, (r: WeeklyReport) => boolean> = {
    All: () => true,
    'Needs me': (r) => !!reportMove(r, roleId),
    'Not submitted': (r) => r.status === 'Draft',
    'Awaiting Admin': (r) => r.status === 'Submitted' && r.ledgerId !== 'hq',
    'Awaiting approval': (r) => r.status === 'Checked' || (r.status === 'Submitted' && r.ledgerId === 'hq'),
    Returned: (r) => r.status === 'Returned',
    Locked: (r) => DONE.includes(r.status),
  };
  const rows = base.filter(test[filter]);
  const submitted = base.filter((r) => r.status !== 'Draft' && r.status !== 'Returned').length;
  // Bulk only applies to reports where this role's next step is the same forward/approve action.
  const bulkable = rows.filter((r) => {
    const m = reportMove(r, roleId);
    return m && (m.action === 'forward' || m.action === 'approve');
  });
  const chosen = bulkable.filter((r) => selected.includes(key(r)));
  const bulkAction = chosen[0] ? reportMove(chosen[0], roleId)!.action : bulkable[0] ? reportMove(bulkable[0], roleId)!.action : null;
  const who = financeRole(roleId);

  const runBulk = () => {
    let ok = 0;
    const errs: string[] = [];
    chosen.forEach((r) => {
      const err = actOnReport(r.ledgerId, r.week, bulkAction!, role.personaName);
      if (err) errs.push(`${ledgerName(r.ledgerId)}: ${err}`);
      else ok += 1;
    });
    setSelected([]);
    setBulk(false);
    showToast(errs.length ? `${ok} done · ${errs.join('; ')}` : `${ok} report${ok === 1 ? '' : 's'} ${bulkAction === 'forward' ? 'forwarded to the Church Treasurer' : 'approved and locked'}`);
  };

  return (
    <div className="pb-10">
      <FinanceHeroCard
        title="Weekly reports"
        chip={churchWide ? weekLabel(week) : ledgerName(ownLedger!)}
        subtitle={churchWide ? `HQ Central and all 9 branches. Due ${dueLabel(week)}.` : 'Every week for your ledger. Each is drafted automatically on Monday.'}
        tooltip="Branch: Treasurer submits → Head of Admin checks → Church Treasurer approves. HQ Central: HQ Finance Officer prepares → Church Treasurer submits → General Overseer approves. Approval locks the week."
        toolbar={
          churchWide ? (
            <select aria-label="Week" value={week} onChange={(e) => { setWeek(Number(e.target.value)); setSelected([]); }} className="h-10 rounded-full border-0 bg-white/12 px-4 text-[13px] font-bold text-white [&>option]:text-[#1B2A4E]">
              {WEEKS.map((w) => <option key={w} value={w}>{weekLabel(w)}</option>)}
            </select>
          ) : (
            <LedgerChip v={ownLedger!} />
          )
        }
        overlapBelow
      />

      <div className="relative z-10 -mt-12 grid grid-cols-2 gap-4 px-1 sm:px-4 xl:grid-cols-4">
        <KpiTile float icon={<CheckCircle2 className="h-5 w-5" />} value={`${submitted} / ${base.length}`} label={churchWide ? 'Submitted' : 'Weeks submitted'} />
        <KpiTile float icon={<Inbox className="h-5 w-5" />} value={String(base.filter(test['Needs me']).length)} label="Need your action" />
        <KpiTile float icon={<AlertTriangle className="h-5 w-5" />} value={String(base.filter((r) => daysLate(r) > 0).length)} label="Late" />
        <KpiTile float icon={<CornerUpLeft className="h-5 w-5" />} value={String(base.filter(test.Returned).length)} label="Returned" />
      </div>

      {churchWide && (
        <div className="mt-6 flex flex-col gap-3 rounded-2xl border border-[#DDE0E6] bg-white px-5 py-4 sm:flex-row sm:items-center">
          <BellRing className="h-5 w-5 shrink-0 text-[#2B4373]" />
          <p className="flex-1 text-[12.5px] text-[#363F48]">
            Reminders go to treasurers on <span className="font-bold">Monday 08:00</span> and again <span className="font-bold">Tuesday 08:00</span> for anything not in. Target: 100% submitted by Tuesday.
          </p>
          <div className="flex items-center gap-2 sm:w-56">
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#EEF1F6]">
              <div className="h-full rounded-full bg-[#A6CE39]" style={{ width: `${(submitted / base.length) * 100}%` }} />
            </div>
            <span className="text-[12px] font-bold text-[#1B2A4E] tabular-nums" data-no-count>{Math.round((submitted / base.length) * 100)}%</span>
          </div>
        </div>
      )}

      <div className="mt-6 flex flex-wrap items-center gap-2">
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            aria-pressed={filter === f}
            onClick={() => setFilter(f)}
            className={`inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-[13px] font-bold ${filter === f ? 'bg-[#1B2A4E] text-white' : 'border border-[#DDE0E6] bg-white text-[#1B2A4E]'}`}
          >
            {f}
            <span className={`text-[11.5px] ${filter === f ? 'text-[#A6CE39]' : 'text-[#8A919A]'}`}>{base.filter(test[f]).length}</span>
          </button>
        ))}
        {bulkable.length > 0 && (
          <button type="button" disabled={!chosen.length} onClick={() => setBulk(true)} className={`${primaryButton} ml-auto inline-flex items-center gap-2`}>
            <SendHorizontal className="h-4 w-4" />
            {bulkAction === 'forward' ? 'Forward' : 'Approve'} selected{chosen.length ? ` (${chosen.length})` : ''}
          </button>
        )}
      </div>

      <div className="mt-5">
        {rows.length === 0 ? (
          <EmptyState icon={<FileBarChart className="h-6 w-6" />} title="Nothing here" description="No reports match this filter for the selected week." />
        ) : (
          <>
          <ul className="space-y-3 md:hidden" aria-label="Reports">
            {rows.map((r) => {
              const fig = weekFigures(entries, r.ledgerId, r.week);
              const move = reportMove(r, roleId);
              const late = daysLate(r);
              return (
                <li key={key(r)} className="rounded-2xl border border-[#DDE0E6] bg-white p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[14px] font-bold text-[#1B2A4E]">{churchWide ? ledgerName(r.ledgerId) : `Week ${r.week}`}</p>
                      <p className="text-[12px] text-[#5C636B]">{churchWide ? `Week ${r.week}` : weekLabel(r.week).split(', ')[1]} · {r.submittedBy ?? 'Not submitted'}</p>
                    </div>
                    {late > 0 ? (
                      <span className="shrink-0 rounded-full bg-[#E5534B]/12 px-2 py-0.5 text-[11px] font-bold text-[#B03A33]">Late {late}d</span>
                    ) : (
                      <span className="inline-flex shrink-0 items-center gap-1 text-[11.5px] font-semibold text-[#363F48]">
                        {DONE.includes(r.status) && <Lock className="h-3 w-3" />}
                        {statusText(r)}
                      </span>
                    )}
                  </div>
                  {money && (
                    <dl className="mt-3 grid grid-cols-3 gap-2 text-[11.5px]">
                      <div><dt className="text-[#8A919A]">Income</dt><dd className="font-bold text-[#1B2A4E] tabular-nums">{fmtGhsShort(fig.income)}</dd></div>
                      <div><dt className="text-[#8A919A]">Expenses</dt><dd className="font-bold text-[#1B2A4E] tabular-nums">{fmtGhsShort(fig.expenses)}</dd></div>
                      <div><dt className="text-[#8A919A]">Net</dt><dd className={`font-bold tabular-nums ${fig.net < 0 ? 'text-[#B03A33]' : 'text-[#1B2A4E]'}`}>{fmtGhsShort(fig.net)}</dd></div>
                    </dl>
                  )}
                  {(move || money) && (
                    <div className="mt-3 flex gap-2 border-t border-[#EEF1F6] pt-3">
                      {move?.canReturn && (
                        <button type="button" onClick={() => { setReturning(r); setComment(''); setError(''); }} className="h-10 flex-1 rounded-full border border-[#DDE0E6] text-[12.5px] font-bold text-[#B03A33]">Return</button>
                      )}
                      {money && (
                        <button
                          type="button"
                          onClick={() => navigate(`/finance/reports/${r.ledgerId}/${r.week}`)}
                          className={`h-10 flex-1 rounded-full text-[12.5px] font-bold ${move ? 'bg-[#A6CE39] text-[#1B2A4E]' : 'border border-[#DDE0E6] text-[#1B2A4E]'}`}
                        >
                          {move ? move.label : 'Open report'}
                        </button>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          <div className="relative hidden overflow-x-auto rounded-2xl border border-[#DDE0E6] bg-white md:block">
            <table className="w-full min-w-[1180px] text-[13px]">
              <thead>
                <tr className="bg-[#F7F8FB] text-left text-[12px] font-bold text-[#5C636B]">
                  <th className="w-12 px-5 py-3">
                    {bulkable.length > 0 && (
                      <input
                        type="checkbox"
                        aria-label="Select all"
                        checked={chosen.length === bulkable.length}
                        onChange={(e) => setSelected(e.target.checked ? bulkable.map(key) : [])}
                        className="h-4 w-4 accent-[#2B4373]"
                      />
                    )}
                  </th>
                  <th className="px-3 py-3">{churchWide ? 'Branch' : 'Ledger'}</th>
                  <th className="px-3 py-3">Week</th>
                  <th className="px-3 py-3">Submitted by</th>
                  <th className="px-3 py-3">Checked by Admin</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3 text-right">Income</th>
                  <th className="px-3 py-3 text-right">Expenses</th>
                  <th className="px-3 py-3 text-right">Net</th>
                  <th className="px-3 py-3">Remittance</th>
                  <th className="px-5 py-3"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const fig = weekFigures(entries, r.ledgerId, r.week);
                  const move = reportMove(r, roleId);
                  const late = daysLate(r);
                  const rem = r.ledgerId === 'hq' ? null : remittanceRow(r.ledgerId, prevMonth(monthOfWeek(r.week)), entries, transfers);
                  const canBulk = bulkable.includes(r);
                  return (
                    <tr key={key(r)} className="h-14 border-t border-[#EEF1F6] hover:bg-[#F7F8FB]">
                      <td className="px-5">
                        {canBulk && (
                          <input
                            type="checkbox"
                            aria-label={`Select ${ledgerName(r.ledgerId)}`}
                            checked={selected.includes(key(r))}
                            onChange={(e) => setSelected((s) => (e.target.checked ? [...s, key(r)] : s.filter((k) => k !== key(r))))}
                            className="h-4 w-4 accent-[#2B4373]"
                          />
                        )}
                      </td>
                      <td className="px-3 font-semibold whitespace-nowrap text-[#1B2A4E]">
                        {money ? (
                          <button type="button" onClick={() => navigate(`/finance/reports/${r.ledgerId}/${r.week}`)} className="hover:underline">{ledgerName(r.ledgerId)}</button>
                        ) : (
                          ledgerName(r.ledgerId)
                        )}
                      </td>
                      <td className="px-3 whitespace-nowrap text-[#363F48]">{r.week}</td>
                      <td className="px-3 whitespace-nowrap text-[#363F48]">{r.submittedBy ?? '—'}</td>
                      <td className="px-3 whitespace-nowrap text-[#363F48]">{r.ledgerId === 'hq' ? <span className="text-[#8A919A]">Not needed</span> : r.checkedBy ?? '—'}</td>
                      <td className="px-3">
                        <span className="inline-flex items-center gap-1 text-[12.5px] font-semibold whitespace-nowrap text-[#363F48]" title={r.comment ?? (waitingOn(r) ? `Waiting on ${waitingOn(r)}` : undefined)}>
                          {DONE.includes(r.status) && <Lock className="h-3.5 w-3.5 text-[#5C636B]" />}
                          {r.status === 'Returned' || late === 0 ? statusText(r) : null}
                          {late > 0 && <span className="rounded-full bg-[#E5534B]/12 px-2 py-0.5 text-[11px] font-bold text-[#B03A33]">Late {late} day{late > 1 ? 's' : ''}</span>}
                        </span>
                      </td>
                      <td className="px-3 text-right whitespace-nowrap text-[#363F48] tabular-nums">{money ? fmtGhs(fig.income) : <Restricted label="Hidden" />}</td>
                      <td className="px-3 text-right whitespace-nowrap text-[#363F48] tabular-nums">{money ? fmtGhs(fig.expenses) : <Restricted label="Hidden" />}</td>
                      <td className="px-3 text-right font-bold whitespace-nowrap text-[#1B2A4E] tabular-nums">{money ? fmtGhs(fig.net) : <Restricted label="Hidden" />}</td>
                      <td className="px-3">{rem ? <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-bold ${REMITTANCE_STYLE[rem.status]}`}>{rem.status}</span> : <span className="text-[#8A919A]">—</span>}</td>
                      <td className="px-5">
                        <div className="flex justify-end gap-2">
                          {move?.canReturn && (
                            <button
                              type="button"
                              onClick={() => {
                                setReturning(r);
                                setComment('');
                                setError('');
                              }}
                              className="h-9 rounded-full border border-[#DDE0E6] px-3.5 text-[12.5px] font-bold whitespace-nowrap text-[#B03A33] hover:bg-[#E5534B]/8"
                            >
                              Return
                            </button>
                          )}
                          {move && money && (
                            <button type="button" onClick={() => navigate(`/finance/reports/${r.ledgerId}/${r.week}`)} className="h-9 rounded-full bg-[#A6CE39] px-3.5 text-[12.5px] font-bold whitespace-nowrap text-[#1B2A4E] hover:bg-[#96BC2F]">
                              {move.action === 'approve' ? 'Review and approve' : move.action === 'forward' ? 'Check' : 'Open'}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          </>
        )}
      </div>
      {access.statusOnly && <p className="mt-4 text-[12.5px] text-[#5C636B]">Amounts are visible to Treasury and leadership only.</p>}
      {who.isHeadAdmin && <p className="mt-4 text-[12.5px] text-[#5C636B]">Check each report against its collection sheets, then forward it or return it with a comment.</p>}

      <Modal
        open={bulk}
        onClose={() => setBulk(false)}
        title={bulkAction === 'forward' ? `Forward ${chosen.length} reports?` : `Approve ${chosen.length} reports?`}
        description={weekLabel(week)}
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setBulk(false)} className={ghostButton}>Cancel</button>
            <button type="button" onClick={runBulk} className={primaryButton}>{bulkAction === 'forward' ? 'Forward all' : 'Approve and lock all'}</button>
          </div>
        }
      >
        <p className="text-[13px] text-[#363F48]">
          {bulkAction === 'forward' ? 'You confirm each report is complete and matches its collection sheets.' : 'Approval locks each week. Corrections after this need an approved reversal.'}
        </p>
        <ul className="mt-3 space-y-1 text-[13px] font-semibold text-[#1B2A4E]">
          {chosen.map((r) => <li key={key(r)}>{ledgerName(r.ledgerId)}</li>)}
        </ul>
      </Modal>

      <Modal
        open={!!returning}
        onClose={() => setReturning(null)}
        title="Return for correction?"
        description={returning ? `${ledgerName(returning.ledgerId)} · Week ${returning.week}` : ''}
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setReturning(null)} className={ghostButton}>Cancel</button>
            <button
              type="button"
              onClick={() => {
                if (!returning) return;
                const err = actOnReport(returning.ledgerId, returning.week, 'return', role.personaName, comment);
                if (err) return setError(err);
                showToast('Returned to the treasurer with your comment');
                setReturning(null);
              }}
              className={`${secondaryButton} !border-[#E5534B] !text-[#B03A33]`}
            >
              Return
            </button>
          </div>
        }
      >
        <label htmlFor="inbox-return" className={labelClass}>What needs fixing</label>
        <textarea id="inbox-return" rows={3} value={comment} onChange={(e) => setComment(e.target.value)} className={`${inputClass} h-auto py-2.5`} />
        {error && <p role="alert" className="mt-2 text-[12.5px] font-semibold text-[#B03A33]">{error}</p>}
      </Modal>
      <FinanceToast message={toast} />
    </div>
  );
}
