import { ReactNode, useMemo, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  CornerUpLeft,
  FileDown,
  FileSpreadsheet,
  Landmark,
  Lock,
  MessageSquare,
  Paperclip,
  Scale,
  SendHorizontal,
  Wallet,
} from 'lucide-react';
import { FinanceToast } from '../components/finance/FinanceRecordActions';
import { AttachmentField, ghostButton, inputClass, labelClass, primaryButton, secondaryButton } from '../components/finance/financeForm';
import { FinCard, FinanceHeroCard, KpiTile, LedgerChip, ReportStepper, SectionTitle, heroGhostButtonClass, heroPrimaryButtonClass, useToast } from '../components/finance/financeUi';
import { STEP_INDEX, daysLate, dueLabel, reportMove, statusText, waitingOn, weekFigures } from '../components/finance/reportMath';
import { financeAccess } from '../components/finance/financeAccess';
import { downloadCsv } from '../components/finance/exportUtils';
import { Modal } from '../components/ui';
import { useAuthRole } from '../context/AuthRoleContext';
import { DONE_STATUSES, ReportAction, useFinance } from '../context/FinanceContext';
import {
  CURRENT_WEEK,
  LEDGERS,
  LedgerId,
  fmtDate,
  fmtDateTime,
  fmtGhs,
  ledgerName,
  sheetTotal,
  weekEnded,
  weekLabel,
  weekOf,
} from '../data/financeData';
import { useChurch, useExportLog, useFinanceLists } from '../settings/useProcessRules';

type Confirm = { action: ReportAction; title: string; body: string; needsComment: boolean; cta: string };

const CONFIRMS: Record<'prepare' | 'submit' | 'forward' | 'approve' | 'return', (hq: boolean) => Omit<Confirm, 'action'>> = {
  prepare: () => ({ title: 'Mark as prepared?', body: 'The Church Treasurer is told the week is ready to review and submit.', needsComment: false, cta: 'Mark as prepared' }),
  submit: (hq) => ({
    title: 'Submit this week?',
    body: `This locks the week. No entries can be added or edited; mistakes are fixed by reversal. It goes to ${hq ? 'the General Overseer' : 'the Head of Administration'} next.`,
    needsComment: false,
    cta: 'Submit and lock',
  }),
  forward: () => ({ title: 'Forward to the Church Treasurer?', body: 'You confirm the report is complete and matches the collection sheets.', needsComment: false, cta: 'Forward' }),
  approve: () => ({ title: 'Approve this week?', body: 'Approval locks the week for good. Corrections after this need a reversal approved by the same approver.', needsComment: false, cta: 'Approve and lock' }),
  return: () => ({ title: 'Return for correction?', body: 'The week reopens for the treasurer. Say exactly what to fix.', needsComment: true, cta: 'Return' }),
};

export function WeeklyReportPage() {
  const { incomeAll, expenseAll, methodsAll } = useFinanceLists();
  const church = useChurch();
  const logExport = useExportLog();
  const params = useParams();
  const navigate = useNavigate();
  const { roleId, role } = useAuthRole();
  const access = financeAccess(roleId);
  const { entries, reports, sheets, actOnReport, updateReportNotes, logAudit } = useFinance();
  const ledgerId = params.ledger as LedgerId;
  const week = Number(params.week);
  const report = reports.find((r) => r.ledgerId === ledgerId && r.week === week);
  const fig = useMemo(() => weekFigures(entries, ledgerId, week), [entries, ledgerId, week]);
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const [comment, setComment] = useState('');
  const [reply, setReply] = useState('');
  const [error, setError] = useState('');
  const [toast, showToast] = useToast();

  if (!access || access.countOnly || access.summaryOnly) return <Navigate to="/finance" replace />;
  if (access.statusOnly) return <Navigate to="/finance/reports" replace />;
  if (!report || !LEDGERS.some((l) => l.id === ledgerId)) return <Navigate to="/finance/reports" replace />;
  if (!access.views.includes('church') && !access.views.includes(ledgerId)) return <Navigate to="/finance/reports" replace />;

  const hq = ledgerId === 'hq';
  const move = reportMove(report, roleId);
  const late = daysLate(report);
  const editable = (report.status === 'Draft' || report.status === 'Returned') && access.recordLedger === ledgerId;
  const locked = report.status !== 'Draft' && report.status !== 'Returned';
  const weeks = reports.filter((r) => r.ledgerId === ledgerId).map((r) => r.week);
  const ownSubmission = report.submittedBy === role.personaName && move?.action === 'approve';

  const open = (action: keyof typeof CONFIRMS) => {
    setError('');
    setComment('');
    setConfirm({ action, ...CONFIRMS[action](hq) });
  };
  const run = () => {
    if (!confirm) return;
    const err = actOnReport(ledgerId, week, confirm.action, role.personaName, comment);
    if (err) {
      setError(err);
      return;
    }
    const done: Record<string, string> = {
      prepare: 'Marked as prepared · Church Treasurer notified',
      submit: `Week ${week} submitted and locked`,
      forward: 'Forwarded to the Church Treasurer',
      approve: `Week ${week} approved and locked`,
      return: 'Returned to the treasurer with your comment',
    };
    showToast(done[confirm.action]);
    setConfirm(null);
  };

  /* -------- tables -------- */
  const income = fig.inWeek.filter((e) => e.type === 'Income');
  const expenses = fig.inWeek.filter((e) => e.type === 'Expense');
  const cell = (cat: string, m?: string) => income.filter((e) => e.category === cat && (!m || e.method === m)).reduce((a, e) => a + e.amount, 0);
  const incomeCats = incomeAll.filter((c) => cell(c) !== 0);
  const expenseRows = expenseAll.map((c) => ({ c, list: expenses.filter((e) => e.category === c) })).filter((r) => r.list.length);
  const weekSheets = sheets.filter((s) => s.ledgerId === ledgerId && weekOf(s.date) === week).sort((a, b) => a.date.localeCompare(b.date));
  const transfers = fig.inWeek.filter((e) => e.type === 'Transfer');

  const download = () => {
    const rows = [
      [church.name, ledgerName(ledgerId), weekLabel(week)],
      [],
      ['Income category', ...methodsAll, 'Total'],
      ...incomeCats.map((c) => [c, ...methodsAll.map((m) => (cell(c, m) / 100).toFixed(2)), (cell(c) / 100).toFixed(2)]),
      ['Total income', ...methodsAll.map((m) => (income.filter((e) => e.method === m).reduce((a, e) => a + e.amount, 0) / 100).toFixed(2)), (fig.income / 100).toFixed(2)],
      [],
      ['Expense category', 'Entries', 'Amount'],
      ...expenseRows.map((r) => [r.c, String(r.list.length), (r.list.reduce((a, e) => a + e.amount, 0) / 100).toFixed(2)]),
      ['Total expenses', String(expenses.length), (fig.expenses / 100).toFixed(2)],
      [],
      ['Opening cash', (fig.opening / 100).toFixed(2)],
      ['Closing cash', (fig.closing / 100).toFixed(2)],
    ];
    downloadCsv(`${ledgerName(ledgerId).replace(/\W+/g, '-')}-week-${week}.csv`, rows);
    logExport(`Finance · ${ledgerName(ledgerId)} week ${week} report`, rows.length);
    logAudit('Export', `${ledgerName(ledgerId)} · Week ${week} report · Excel`, role.personaName);
    showToast('Excel file downloaded · export logged');
  };

  const people: [string, string | undefined, string | undefined][] = [
    ...(hq ? [['Prepared by', report.preparedBy, undefined] as [string, string | undefined, string | undefined]] : []),
    ['Submitted by', report.submittedBy, report.submittedAt],
    ...(hq ? [] : [['Checked by Admin', report.checkedBy, report.checkedAt] as [string, string | undefined, string | undefined]]),
    [hq ? 'Approved by GO' : 'Approved by', report.approvedBy, report.approvedAt],
  ];

  return (
    <div className="pb-10 print:pb-0">
      <FinanceHeroCard
        title="Weekly report"
        chip={weekLabel(week)}
        status={
          late > 0 ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#E5534B] px-3 py-1 text-xs font-bold text-white">
              <AlertTriangle className="h-3.5 w-3.5" />
              Late {late} day{late > 1 ? 's' : ''}
            </span>
          ) : locked ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-white">
              <Lock className="h-3.5 w-3.5" />
              Locked
            </span>
          ) : undefined
        }
        subtitle={`Drafted automatically on Monday for Monday to Sunday. Due ${dueLabel(week)}.`}
        tooltip={hq ? 'HQ Central: HQ Finance Officer prepares, Church Treasurer submits, General Overseer approves.' : 'Branch: Branch Treasurer submits, Head of Admin checks, Church Treasurer approves or returns.'}
        toolbar={
          <div className="flex flex-wrap items-center gap-2">
            <LedgerChip v={ledgerId} />
            <div className="inline-flex items-center rounded-full bg-white/10">
              <button type="button" aria-label="Previous week" disabled={!weeks.includes(week - 1)} onClick={() => navigate(`/finance/reports/${ledgerId}/${week - 1}`)} className="flex h-9 w-9 items-center justify-center rounded-full text-white hover:bg-white/15 disabled:opacity-40">
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="px-1 text-[12px] font-bold text-white">Week {week}</span>
              <button type="button" aria-label="Next week" disabled={!weeks.includes(week + 1)} onClick={() => navigate(`/finance/reports/${ledgerId}/${week + 1}`)} className="flex h-9 w-9 items-center justify-center rounded-full text-white hover:bg-white/15 disabled:opacity-40">
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        }
        actions={
          <>
            <button
              type="button"
              onClick={() => {
                logAudit('Export', `${ledgerName(ledgerId)} · Week ${week} report · PDF`, role.personaName);
                window.print();
              }}
              className={heroGhostButtonClass}
              title="Print or save as PDF"
            >
              <FileDown className="h-4 w-4" />
              PDF
            </button>
            <button type="button" onClick={download} className={heroGhostButtonClass}>
              <FileSpreadsheet className="h-4 w-4" />
              Excel
            </button>
            {move && (
              <button type="button" onClick={() => open(move.action)} disabled={ownSubmission} title={ownSubmission ? 'A treasurer never approves their own submission' : undefined} className={`${heroPrimaryButtonClass} disabled:cursor-not-allowed disabled:opacity-50`}>
                <SendHorizontal className="h-4 w-4" />
                {move.label}
              </button>
            )}
          </>
        }
        overlapBelow
      />

      {/* Header band: where the report is in its chain. */}
      <section className="relative z-10 -mt-12 mx-1 rounded-2xl border border-[#DDE0E6] bg-white p-6 sm:mx-4">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center">
          <div className="lg:w-[52%]">
            <ReportStepper stepIndex={STEP_INDEX[report.status]} hq={hq} returned={report.status === 'Returned'} />
          </div>
          <div className="flex-1 space-y-1 lg:border-l lg:border-[#EEF1F6] lg:pl-6">
            <p className="text-[15px] font-bold text-[#1B2A4E]">{statusText(report)}</p>
            <p className="text-[12.5px] text-[#5C636B]">
              {DONE_STATUSES.includes(report.status) ? `Approved ${report.approvedAt ? fmtDateTime(report.approvedAt) : ''}. Week locked.` : `Waiting on ${waitingOn(report)} · due ${dueLabel(week)}`}
            </p>
            {move?.canReturn && (
              <button type="button" onClick={() => open('return')} className="mt-2 inline-flex items-center gap-1.5 text-[12.5px] font-bold text-[#B03A33] hover:underline">
                <CornerUpLeft className="h-4 w-4" />
                Return with comment
              </button>
            )}
          </div>
        </div>
        <dl className="mt-5 grid grid-cols-2 gap-3 border-t border-[#EEF1F6] pt-4 md:grid-cols-4">
          {people.map(([k, who, at]) => (
            <div key={k} className="min-w-0">
              <dt className="text-[11.5px] font-semibold text-[#5C636B]">{k}</dt>
              <dd className="truncate text-[13px] font-bold text-[#1B2A4E]">{who ?? '—'}</dd>
              {at && <dd className="text-[11.5px] text-[#8A919A]">{fmtDateTime(at)}</dd>}
            </div>
          ))}
        </dl>
      </section>

      {report.status === 'Returned' && report.comment && (
        <p className="mx-1 mt-4 flex items-start gap-2 rounded-2xl bg-[#F0A23B]/12 px-4 py-3 text-[13px] font-semibold text-[#8A5A12] sm:mx-4">
          <CornerUpLeft className="mt-0.5 h-4 w-4 shrink-0" />
          Returned: {report.comment}
        </p>
      )}
      {!weekEnded(week) && (report.status === 'Draft' || report.status === 'Returned') && (
        <p className="mx-1 mt-4 flex items-start gap-2 rounded-2xl bg-[#2B4373]/8 px-4 py-3 text-[13px] font-semibold text-[#2B4373] sm:mx-4">
          <Lock className="mt-0.5 h-4 w-4 shrink-0" />
          This week is still running. Entries stay open and the report can be submitted from Monday.
        </p>
      )}
      {ownSubmission && (
        <p className="mx-1 mt-4 flex items-start gap-2 rounded-2xl bg-[#E5534B]/10 px-4 py-3 text-[13px] font-semibold text-[#B03A33] sm:mx-4">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          You submitted this report, so you cannot approve it.
        </p>
      )}

      <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
        <KpiTile icon={<ArrowDownRight className="h-5 w-5" />} value={fmtGhs(fig.income)} label="Income" />
        <KpiTile icon={<ArrowUpRight className="h-5 w-5" />} value={fmtGhs(fig.expenses)} label="Expenses" />
        <KpiTile icon={<Scale className="h-5 w-5" />} value={fmtGhs(fig.net)} label="Net" />
        <KpiTile icon={<Wallet className="h-5 w-5" />} value={fmtGhs(fig.opening)} label="Opening cash" />
        <KpiTile icon={<Landmark className="h-5 w-5" />} value={fmtGhs(fig.closing)} label="Closing cash" />
      </div>

      <SectionTitle>Income by category and method</SectionTitle>
      <FinCard className="mt-4">
        {incomeCats.length === 0 ? (
          <p className="text-[13px] text-[#5C636B]">No income recorded this week yet.</p>
        ) : (
          <div className="relative -mx-6 -my-2 overflow-x-auto">
            <table className="w-full min-w-[820px] text-[13px]">
              <thead>
                <tr className="text-left text-[12px] font-bold text-[#5C636B]">
                  <th className="px-6 py-2">Category</th>
                  {methodsAll.map((m) => <th key={m} className="px-3 py-2 text-right whitespace-nowrap">{m}</th>)}
                  <th className="px-6 py-2 text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {incomeCats.map((c) => (
                  <tr key={c} className="h-14 border-t border-[#EEF1F6]">
                    <td className="px-6 font-semibold text-[#1B2A4E]">{c}</td>
                    {methodsAll.map((m) => <td key={m} className="px-3 text-right whitespace-nowrap text-[#363F48] tabular-nums">{cell(c, m) ? fmtGhs(cell(c, m)) : '—'}</td>)}
                    <td className="px-6 text-right font-bold whitespace-nowrap text-[#1B2A4E] tabular-nums">{fmtGhs(cell(c))}</td>
                  </tr>
                ))}
                <tr className="h-14 border-t-2 border-[#DDE0E6] font-bold text-[#1B2A4E]">
                  <td className="px-6">Total</td>
                  {methodsAll.map((m) => <td key={m} className="px-3 text-right whitespace-nowrap tabular-nums">{fmtGhs(income.filter((e) => e.method === m).reduce((a, e) => a + e.amount, 0))}</td>)}
                  <td className="px-6 text-right whitespace-nowrap tabular-nums">{fmtGhs(fig.income)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </FinCard>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-2">
        <FinCard title="Expenses by category">
          {expenseRows.length === 0 ? (
            <p className="text-[13px] text-[#5C636B]">No expenses this week.</p>
          ) : (
            <div className="relative -mx-6 overflow-x-auto">
              <table className="w-full min-w-[420px] text-[13px]">
                <thead>
                  <tr className="text-left text-[12px] font-bold text-[#5C636B]">
                    <th className="px-6 py-2">Category</th>
                    <th className="px-3 py-2 text-right">Entries</th>
                    <th className="px-6 py-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {expenseRows.map((r) => (
                    <tr key={r.c} className="h-14 border-t border-[#EEF1F6]">
                      <td className="px-6 font-semibold text-[#1B2A4E]">{r.c}</td>
                      <td className="px-3 text-right text-[#363F48] tabular-nums">{r.list.length}</td>
                      <td className="px-6 text-right whitespace-nowrap text-[#363F48] tabular-nums">{fmtGhs(r.list.reduce((a, e) => a + e.amount, 0))}</td>
                    </tr>
                  ))}
                  <tr className="h-14 border-t-2 border-[#DDE0E6] font-bold text-[#1B2A4E]">
                    <td className="px-6">Total</td>
                    <td className="px-3 text-right tabular-nums">{expenses.length}</td>
                    <td className="px-6 text-right whitespace-nowrap tabular-nums">{fmtGhs(fig.expenses)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </FinCard>

        <div className="space-y-6">
          <FinCard title="Services in the week">
            {weekSheets.length === 0 ? (
              <p className="text-[13px] text-[#5C636B]">No collection sheets this week.</p>
            ) : (
              <ul className="divide-y divide-[#EEF1F6]">
                {weekSheets.map((s) => (
                  <li key={s.id}>
                    <button type="button" onClick={() => navigate(`/finance/collections/${s.id}`)} className="flex min-h-14 w-full items-center gap-3 text-left hover:bg-[#F7F8FB]">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-semibold text-[#1B2A4E]">{s.service}</span>
                        <span className="text-[12px] text-[#5C636B]">{fmtDate(s.date)} · {s.status}</span>
                      </span>
                      <span className="text-[13px] font-bold whitespace-nowrap text-[#1B2A4E] tabular-nums">{fmtGhs(sheetTotal(s.grid))}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </FinCard>
          {transfers.length > 0 && (
            <FinCard title="Transfers" tooltip="Change cash on hand but are not income or expenses.">
              <ul className="divide-y divide-[#EEF1F6]">
                {transfers.map((t) => (
                  <li key={t.id} className="flex min-h-14 items-center justify-between gap-3 text-[13px]">
                    <span className="min-w-0 truncate text-[#363F48]">{t.description}</span>
                    <span className="font-bold whitespace-nowrap text-[#1B2A4E] tabular-nums">{t.direction === 'in' ? '+' : '−'}{fmtGhs(t.amount)}</span>
                  </li>
                ))}
              </ul>
            </FinCard>
          )}
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-2">
        <FinCard title="Notes and attachments">
          {editable ? (
            <>
              <label htmlFor="rep-notes" className={labelClass}>Notes for the approver</label>
              <textarea id="rep-notes" rows={3} value={report.notes ?? ''} onChange={(e) => updateReportNotes(ledgerId, week, { notes: e.target.value, attachments: report.attachments })} className={`${inputClass} h-auto py-2.5`} placeholder="Anything unusual this week" />
              <div className="mt-4">
                <AttachmentField value={report.attachments?.[0] ?? null} onChange={(a) => updateReportNotes(ledgerId, week, { notes: report.notes, attachments: a ? [a] : [] })} hint="Bank slip, signed sheet or other evidence" />
              </div>
            </>
          ) : (
            <>
              <p className="text-[13px] whitespace-pre-line text-[#363F48]">{report.notes || 'No notes.'}</p>
              {(report.attachments ?? []).map((a) => (
                <p key={a.name} className="mt-3 flex items-center gap-2 text-[12.5px] font-semibold text-[#2B4373]">
                  <Paperclip className="h-4 w-4" />
                  {a.name} · {a.sizeKb} KB
                </p>
              ))}
            </>
          )}
        </FinCard>

        <FinCard title="Comments" action={<span className="text-[12px] font-semibold text-[#5C636B]">{report.comments.length}</span>}>
          {report.comments.length === 0 ? (
            <p className="text-[13px] text-[#5C636B]">No comments yet.</p>
          ) : (
            <ol className="space-y-3">
              {report.comments.map((c, i) => (
                <li key={i} className="rounded-xl bg-[#F7F8FB] px-3.5 py-2.5">
                  <p className="text-[12px] font-bold text-[#1B2A4E]">{c.by} <span className="font-medium text-[#8A919A]">· {fmtDateTime(c.at)}</span></p>
                  <p className="mt-0.5 text-[13px] text-[#363F48]">{c.text}</p>
                </li>
              ))}
            </ol>
          )}
          <div className="mt-4 flex gap-2">
            <label htmlFor="rep-reply" className="sr-only">Add a comment</label>
            <input id="rep-reply" value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Add a comment" className={inputClass} />
            <button
              type="button"
              disabled={!reply.trim()}
              onClick={() => {
                actOnReport(ledgerId, week, 'comment', role.personaName, reply);
                setReply('');
              }}
              className={`${secondaryButton} inline-flex shrink-0 items-center gap-1.5`}
            >
              <MessageSquare className="h-4 w-4" />
              Post
            </button>
          </div>
        </FinCard>
      </div>

      {week === CURRENT_WEEK && report.status === 'Draft' && (
        <p className="mt-6 text-[12.5px] text-[#5C636B]">Reminders go out on Monday and again on Tuesday. The target is every report submitted by Tuesday.</p>
      )}

      <Modal
        open={!!confirm}
        onClose={() => setConfirm(null)}
        title={confirm?.title ?? ''}
        description={`${ledgerName(ledgerId)} · ${weekLabel(week)}`}
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setConfirm(null)} className={ghostButton}>Cancel</button>
            <button type="button" onClick={run} className={confirm?.action === 'return' ? `${secondaryButton} !border-[#E5534B] !text-[#B03A33]` : primaryButton}>{confirm?.cta}</button>
          </div>
        }
      >
        <ConfirmBody confirm={confirm} comment={comment} setComment={setComment} error={error} totals={`Income ${fmtGhs(fig.income)} · Expenses ${fmtGhs(fig.expenses)} · Net ${fmtGhs(fig.net)}`} />
      </Modal>
      <FinanceToast message={toast} />
    </div>
  );
}

function ConfirmBody({ confirm, comment, setComment, error, totals }: { confirm: Confirm | null; comment: string; setComment: (v: string) => void; error: string; totals: ReactNode }) {
  if (!confirm) return null;
  return (
    <div className="space-y-3">
      <p className="text-[13px] text-[#363F48]">{confirm.body}</p>
      <p className="rounded-xl bg-[#F7F8FB] px-3 py-2 text-[12.5px] font-semibold text-[#1B2A4E] tabular-nums">{totals}</p>
      {confirm.needsComment && (
        <div>
          <label htmlFor="rep-return" className={labelClass}>Comment</label>
          <textarea id="rep-return" rows={3} value={comment} onChange={(e) => setComment(e.target.value)} className={`${inputClass} h-auto py-2.5`} placeholder="e.g. Thanksgiving MoMo total does not match the Sunday sheet" />
        </div>
      )}
      {error && <p role="alert" className="text-[12.5px] font-semibold text-[#B03A33]">{error}</p>}
    </div>
  );
}
