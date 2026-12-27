import { ReactNode, useEffect, useMemo, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowLeftRight,
  ArrowUpRight,
  Building2,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock,
  FileBarChart,
  FileWarning,
  Landmark,
  Lock,
  Paperclip,
  ReceiptText,
  RotateCcw,
  Scale,
  SendHorizontal,
  TrendingUp,
  WifiOff,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { FinanceRecordActions, FinanceToast } from '../components/finance/FinanceRecordActions';
import { useFinanceLevel } from '../components/finance/useFinanceLevel';
import { LAST_ENDED_MONTH, ReconStatus, useUnreconciled } from '../components/finance/ReconStatus';
import { DONE, STEP_INDEX, SUBMISSION_STYLE, activeReport, daysLate, dueLabel, reportMove, statusText, submissionOf } from '../components/finance/reportMath';
import {
  CardLink,
  FinCard,
  FinanceHeroCard,
  KpiTile,
  LedgerChip,
  LevelSwitcher,
  MethodIcon,
  PhaseChip,
  ReportStepper,
  Restricted,
  SectionTitle,
  TrendChip,
  KpiRow,
  EntryTypePill,
  levelName,
  useToast,
} from '../components/finance/financeUi';
import { LoadingCards } from '../components/ui';
import { useAuthRole } from '../context/AuthRoleContext';
import { useFinance } from '../context/FinanceContext';
import { FINANCE_RULES,
  approvalLimit,
  BRANCH_LEDGERS,
  CURRENT_WEEK,
  DEMO_TODAY,
  FinanceEntry,
  LEDGERS,
  LedgerId,
  METHOD_COLORS,
  remittanceBasis,
  REPORT_WEEK,
  Transfer,
  WeeklyReport,
  dayOfWeek,
  expectedRemittance,
  monthLabel,
  fmtDate,
  fmtGhs,
  fmtGhsShort,
  ledgerName,
  transferFlag,
  weekLabel,
  weekOf,
} from '../data/financeData';
import { useFinanceLists } from '../settings/useProcessRules';
import { ExpenseApprovals } from '../components/finance/ExpenseApprovals';
import { useSettings } from '../context/SettingsContext';
import { expenseSteps } from '../settings/approvals';
import { GivingQuestionsPanel } from '../components/finance/GivingQuestionsPanel';

const CATEGORY_COLORS = ['#1B2A4E', '#2B4373', '#5B84D6', '#A6CE39', '#F0A23B', '#7A6FD6', '#9AA6B8'];
const MONTH = DEMO_TODAY.slice(0, 7);
const PREV_MONTH = '2026-11';
const DAY_OF_MONTH = +DEMO_TODAY.slice(8, 10);
const TODAY_DOW = dayOfWeek(DEMO_TODAY);

const posted = (e: FinanceEntry) => e.status === 'Posted';
const sum = (list: FinanceEntry[]) => list.reduce((a, e) => a + e.amount, 0);
const income = (list: FinanceEntry[]) => sum(list.filter((e) => e.type === 'Income'));
const expenses = (list: FinanceEntry[]) => sum(list.filter((e) => e.type === 'Expense'));
const inMonth = (e: FinanceEntry, m: string, upToDay = 31) => e.date.startsWith(m) && +e.date.slice(8, 10) <= upToDay;

export function FinancePage() {
  const { roleId, role } = useAuthRole();
  const { access, view, setView } = useFinanceLevel();
  const { entries, reports, transfers, reversals, sheets } = useFinance();
  // When expenses wait for this person, their card sits under the hero instead of the overlapping tiles.
  const { state: settingsState } = useSettings();
  const hasWaiting = entries.some((e) => e.status === 'Pending approval' && expenseSteps(settingsState, e)[e.approvals?.length ?? 0]?.people.includes(role.personaName));
  const [params, setParams] = useSearchParams();
  const [drawer, setDrawer] = useState<'income' | 'expense' | null>(null);
  const [toast, showToast] = useToast();
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(typeof navigator !== 'undefined' && !navigator.onLine);

  useEffect(() => {
    const t = window.setTimeout(() => setLoading(false), 350);
    const on = () => setOffline(false);
    const off = () => setOffline(true);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  // Quick action links open the drawer with ?record=income.
  useEffect(() => {
    if (params.get('record') === 'income' && access?.recordLedger) {
      setDrawer('income');
      params.delete('record');
      setParams(params, { replace: true });
    }
  }, [params, setParams, access?.recordLedger]);

  // Counters only count: their finance home is the collection sheets.
  if (access?.countOnly) return <Navigate to="/finance/collections" replace />;

  if (!access) {
    return (
      <div className="space-y-6 pb-10">
        <FinanceHeroCard title="Finance & Giving" subtitle="Ledgers, giving and weekly reports" />
        <FinCard>
          <div className="flex flex-col items-center gap-2 py-10 text-center">
            <Lock className="h-8 w-8 text-[#8A919A]" />
            <p className="text-[15px] font-bold text-[#1B2A4E]">Finance is not available for your role</p>
          </div>
        </FinCard>
      </div>
    );
  }

  const isChurch = view === 'church';
  const actions = <FinanceRecordActions view={view} onSaved={showToast} open={drawer} onOpenChange={setDrawer} />;

  return (
    <div className="pb-10">
      {offline && (
        <div role="status" className="mb-4 flex items-center gap-2 rounded-2xl bg-[#F0A23B]/15 px-4 py-3 text-[13px] font-semibold text-[#8A5A12]">
          <WifiOff className="h-4 w-4" />
          You are offline. Entries will sync when you reconnect.
        </div>
      )}
      <GivingQuestionsPanel />
      <FinanceHeroCard
        title="Finance & Giving"
        chip={isChurch ? 'December 2026' : weekLabel(CURRENT_WEEK)}
        subtitle={
          isChurch
            ? 'Read-only consolidation of HQ Central and all 9 branch ledgers. Transfers between them are excluded.'
            : `${levelName(view)} ledger${access.summaryOnly ? ' · summary totals' : ''}`
        }
        tooltip="Every entry belongs to one ledger. HQ Central and Ahodwo (Main) are separate ledgers."
        actions={actions}
        toolbar={access.views.length > 1 ? <LevelSwitcher views={access.views} value={view} onChange={setView} /> : <LedgerChip v={view} />}
        overlapBelow={!hasWaiting}
      />

      <ExpenseApprovals onDone={showToast} />

      {loading ? (
        <div className="relative z-10 -mt-12 px-1 sm:px-4">
          <LoadingCards count={3} />
        </div>
      ) : isChurch ? (
        <ChurchWideView statusOnly={access.statusOnly} entries={entries} reports={reports} transfers={transfers} reversalsPending={reversals.filter((r) => r.status === 'Pending').length} />
      ) : (
        <LedgerView
          ledgerId={view}
          summaryOnly={access.summaryOnly}
          entries={entries}
          reports={reports}
          transfers={transfers}
          reversalsPending={reversals.filter((r) => r.status === 'Pending' && r.ledgerId === view).length}
          unsignedSheets={sheets.filter((s) => s.ledgerId === view && s.status !== 'Posted').length}
          ownLedger={access.recordLedger === view}
          approver={roleId === 'church-treasurer'}
        />
      )}

      <FinanceToast message={toast} />
    </div>
  );
}

/* =============================== ledger view =============================== */

function LedgerView({
  ledgerId,
  summaryOnly,
  entries,
  reports,
  transfers,
  reversalsPending,
  unsignedSheets,
  ownLedger,
  approver,
}: {
  ledgerId: LedgerId;
  summaryOnly: boolean;
  entries: FinanceEntry[];
  reports: WeeklyReport[];
  transfers: Transfer[];
  reversalsPending: number;
  unsignedSheets: number;
  ownLedger: boolean;
  approver: boolean;
}) {
  const hq = ledgerId === 'hq';
  const navigate = useNavigate();
  const unreconciled = useUnreconciled(ledgerId);
  const mine = useMemo(() => entries.filter((e) => e.ledgerId === ledgerId), [entries, ledgerId]);
  const live = useMemo(() => mine.filter(posted), [mine]);

  const thisWeek = live.filter((e) => weekOf(e.date) === CURRENT_WEEK);
  const lastWeekToDate = live.filter((e) => weekOf(e.date) === CURRENT_WEEK - 1 && dayOfWeek(e.date) <= TODAY_DOW);
  const month = live.filter((e) => inMonth(e, MONTH));
  const prevMonthToDate = live.filter((e) => inMonth(e, PREV_MONTH, DAY_OF_MONTH));
  const weekVs = 'vs same days last week';

  const missingReceipts = mine.filter((e) => e.type === 'Expense' && !e.attachment && e.status !== 'Reversed');
  const report = activeReport(reports, ledgerId);
  const late = daysLate(report);

  return (
    <>
      <KpiRow>
        <KpiTile float icon={<ArrowDownRight className="h-5 w-5" />} value={fmtGhs(income(thisWeek))} label="Income this week" trend={<TrendChip now={income(thisWeek)} prev={income(lastWeekToDate)} label={weekVs} />} />
        <KpiTile float icon={<ArrowUpRight className="h-5 w-5" />} value={fmtGhs(expenses(thisWeek))} label="Expenses this week" trend={<TrendChip invert now={expenses(thisWeek)} prev={expenses(lastWeekToDate)} label={weekVs} />} />
        <KpiTile
          float
          icon={<Scale className="h-5 w-5" />}
          value={fmtGhs(income(thisWeek) - expenses(thisWeek))}
          label="Net this week"
          trend={<TrendChip now={income(thisWeek) - expenses(thisWeek)} prev={income(lastWeekToDate) - expenses(lastWeekToDate)} label={weekVs} />}
        />
        <KpiTile float icon={<TrendingUp className="h-5 w-5" />} value={fmtGhs(income(month))} label="Income this month" trend={<TrendChip now={income(month)} prev={income(prevMonthToDate)} label={`vs 1 to ${DAY_OF_MONTH} Nov`} />} />
      </KpiRow>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-12">
        <FinCard
          className="xl:col-span-7"
          title={`Weekly report status · Week ${report.week}`}
          action={
            late > 0 ? (
              <span className="rounded-full bg-[#E5534B]/12 px-2.5 py-1 text-[11.5px] font-bold text-[#B03A33]">Late {late} {late === 1 ? 'day' : 'days'}</span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#F0A23B]/15 px-2.5 py-1 text-[11.5px] font-bold text-[#8A5A12]">
                <CalendarDays className="h-3.5 w-3.5" />
                Due {dueLabel(report.week)}
              </span>
            )
          }
          tooltip={hq ? 'HQ Central: HQ Finance Officer prepares, Church Treasurer submits, General Overseer approves.' : 'Branch Treasurer submits, Head of Admin checks, Church Treasurer approves. Submitting locks the week.'}
        >
          <ReportStepper stepIndex={STEP_INDEX[report.status]} hq={hq} returned={report.status === 'Returned'} />
          {report.comment && (
            <p className="mt-4 rounded-xl bg-[#F0A23B]/12 px-3.5 py-2.5 text-[12.5px] text-[#8A5A12]">
              <span className="font-bold">Returned by {report.checkedBy}:</span> {report.comment}
            </p>
          )}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <p className="text-[12.5px] text-[#5C636B]">
              {report.submittedBy ? `Submitted by ${report.submittedBy}${report.submittedAt ? ` · ${fmtDate(report.submittedAt.slice(0, 10))}` : ''}` : `${weekLabel(report.week)} · not submitted`}
            </p>
            <ReportAction report={report} />
          </div>
          <PreviousReports reports={reports} ledgerId={ledgerId} before={report.week} />
        </FinCard>

        {hq ? (
          <RemittancesReceivedCard transfers={transfers} className="xl:col-span-5" />
        ) : (
          <RemittancesCard ledgerId={ledgerId} entries={live} transfers={transfers} className="xl:col-span-5" />
        )}
      </div>

      <SectionTitle>Income · December</SectionTitle>
      <div className="mt-4 grid grid-cols-1 gap-6 xl:grid-cols-12">
        <FinCard className="xl:col-span-7" title="Income by category">
          <CategoryBars list={month} />
        </FinCard>
        <FinCard className="xl:col-span-5" title="Income by method">
          <MethodDonut list={month} />
        </FinCard>
        <FinCard className="xl:col-span-12" title="Income vs expenses" action={<span className="text-[12px] font-semibold text-[#5C636B]">Last 12 weeks</span>}>
          <WeeklyChart list={live} />
        </FinCard>
      </div>

      {hq && (
        <>
          <SectionTitle>Transfers</SectionTitle>
          <div className="mt-4 grid grid-cols-1 gap-6 xl:grid-cols-12">
            <DisbursementsCard transfers={transfers} className="xl:col-span-12" />
          </div>
        </>
      )}

      <SectionTitle>Activity</SectionTitle>
      <div className="mt-4 grid grid-cols-1 gap-6 xl:grid-cols-12">
        <FinCard className="xl:col-span-8" title="Recent entries" action={<CardLink onClick={() => navigate('/finance/income')}>See all</CardLink>}>
          {summaryOnly ? (
            <div className="flex flex-col items-center gap-2 py-8 text-center">
              <Lock className="h-6 w-6 text-[#8A919A]" />
              <p className="text-[13px] font-semibold text-[#5C636B]">Entries are visible to Treasury only. Your view shows totals.</p>
            </div>
          ) : (
            <RecentEntries list={mine.slice(0, 8)} />
          )}
        </FinCard>
        <FinCard className="xl:col-span-4" title="Needs attention">
          {summaryOnly ? (
            <Restricted label="Treasury only" />
          ) : (
            <ul className="divide-y divide-[#EEF1F6]">
              {!hq && <AttentionItem icon={<ClipboardList className="h-4 w-4" />} label="Unsigned collection sheets" count={unsignedSheets} onClick={() => navigate('/finance/collections')} />}
              <AttentionItem icon={<FileWarning className="h-4 w-4" />} label="Expenses missing receipts" count={missingReceipts.length} onClick={() => navigate('/finance/expenses?missing=1')} />
              <AttentionItem icon={<RotateCcw className="h-4 w-4" />} label="Reversal requests waiting" count={reversalsPending} />
              <AttentionItem icon={<Scale className="h-4 w-4" />} label="Accounts to reconcile" count={unreconciled.length} onClick={() => navigate('/finance/reconcile')} />
            </ul>
          )}
        </FinCard>
      </div>
    </>
  );
}

function PreviousReports({ reports, ledgerId, before }: { reports: WeeklyReport[]; ledgerId: LedgerId; before: number }) {
  const prev = reports.filter((r) => r.ledgerId === ledgerId && r.week < before).sort((a, b) => b.week - a.week).slice(0, 3);
  if (prev.length === 0) return null;
  return (
    <ul className="mt-5 divide-y divide-[#EEF1F6] border-t border-[#EEF1F6]">
      {prev.map((r) => (
        <li key={r.week} className="flex items-center justify-between gap-3 py-2.5 text-[12.5px]">
          <span className="font-semibold text-[#363F48]">{weekLabel(r.week)}</span>
          <span className="inline-flex items-center gap-1.5 text-[#5C636B]">
            {DONE.includes(r.status) ? <Lock className="h-3.5 w-3.5" /> : <Clock className="h-3.5 w-3.5" />}
            {statusText(r)}
            {r.approvedBy && ` · ${r.approvedBy}`}
          </span>
        </li>
      ))}
    </ul>
  );
}

function ReportAction({ report }: { report: WeeklyReport }) {
  const navigate = useNavigate();
  const move = reportMove(report, useAuthRole().roleId);
  return (
    <button
      type="button"
      onClick={() => navigate(`/finance/reports/${report.ledgerId}/${report.week}`)}
      className={`inline-flex h-11 items-center gap-2 rounded-full px-5 text-[13px] font-bold ${move ? 'bg-[#A6CE39] text-[#1B2A4E] hover:bg-[#96BC2F]' : 'border border-[#DDE0E6] bg-white text-[#1B2A4E] hover:bg-[#F7F8FB]'}`}
    >
      {move ? <SendHorizontal className="h-4 w-4" /> : <FileBarChart className="h-4 w-4" />}
      {move ? move.label : 'View report'}
    </button>
  );
}

function AttentionItem({ icon, label, count = 0, phase = false, onClick }: { icon: ReactNode; label: string; count?: number; phase?: boolean; onClick?: () => void }) {
  const Row = onClick && count > 0 ? 'button' : 'div';
  return (
    <li>
      <Row type={Row === 'button' ? 'button' : undefined} onClick={onClick} className="flex w-full items-center gap-3 py-3 text-left">
      <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${count > 0 ? 'bg-[#F0A23B]/15 text-[#8A5A12]' : 'bg-[#EEF1F6] text-[#5C636B]'}`}>{icon}</span>
      <span className="flex-1 text-[13px] font-semibold text-[#363F48]">{label}</span>
      {phase ? <PhaseChip phase={2} /> : <span className={`text-[14px] font-bold tabular-nums ${count > 0 ? 'text-[#1B2A4E]' : 'text-[#8A919A]'}`} data-no-count>{count}</span>}
      </Row>
    </li>
  );
}

/* ---------------- remittances ---------------- */

function FlagPill({ t }: { t: Transfer }) {
  const f = transferFlag(t);
  const map = {
    ok: ['Confirmed', 'bg-[#3BA776]/12 text-[#246E4C]'],
    pending: ['Awaiting confirmation', 'bg-[#F0A23B]/15 text-[#8A5A12]'],
    mismatch: ['Amount mismatch', 'bg-[#E5534B]/12 text-[#B03A33]'],
    overdue: [`Not confirmed in ${FINANCE_RULES.transferFlagDays} days`, 'bg-[#E5534B]/12 text-[#B03A33]'],
  } as const;
  const [label, cls] = map[f];
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-bold ${cls}`}>
      {(f === 'mismatch' || f === 'overdue') && <AlertTriangle className="h-3 w-3" />}
      {label}
    </span>
  );
}

function RemittancesCard({ ledgerId, entries, transfers, className }: { ledgerId: LedgerId; entries: FinanceEntry[]; transfers: Transfer[]; className?: string }) {
  const sent = transfers.filter((t) => t.type === 'Remittance' && t.from === ledgerId).sort((a, b) => b.period.localeCompare(a.period))[0];
  const received = transfers.filter((t) => t.to === ledgerId);
  const decTithes = sum(entries.filter((e) => e.type === 'Income' && e.category === 'Tithes' && inMonth(e, MONTH)));
  const row = (label: string, value: ReactNode) => (
    <div className="flex items-center justify-between gap-3 py-2.5">
      <span className="text-[13px] text-[#5C636B]">{label}</span>
      <span className="text-right text-[13.5px] font-bold text-[#1B2A4E] tabular-nums">{value}</span>
    </div>
  );
  return (
    <FinCard
      className={className}
      title="Remittances to HQ"
      tooltip={`Basis: ${remittanceBasis().label}. To be confirmed by the church.`}
      action={<span className="rounded-full bg-[#ECEEF2] px-2 py-0.5 text-[10.5px] font-bold text-[#5C636B]">Basis to confirm</span>}
    >
      {sent ? (
        <div className="divide-y divide-[#EEF1F6]">
          {row(`Due for ${monthLabel(sent.period)}`, fmtGhs(expectedRemittance(ledgerId, sent.period, entries)))}
          {row('Sent', <span>{fmtGhs(sent.amount)} <span className="block text-[11px] font-medium text-[#8A919A]">{fmtDate(sent.sentAt.slice(0, 10))} · {sent.reference}</span></span>)}
          {row('Confirmed by HQ', sent.confirmedAmount !== undefined ? fmtGhs(sent.confirmedAmount) : '—')}
          <div className="flex justify-end pt-2.5"><FlagPill t={sent} /></div>
        </div>
      ) : (
        <p className="text-[13px] text-[#5C636B]">No remittance recorded yet.</p>
      )}
      <div className="mt-3 rounded-xl bg-[#F7F8FB] px-3.5 py-3 text-[12.5px] text-[#5C636B]">
        <span className="font-bold text-[#1B2A4E]">December estimate: {fmtGhs(Math.round(decTithes * remittanceBasis().rate))}</span> · due {remittanceBasis().dueDay} Jan
      </div>
      {received.map((t) => (
        <div key={t.id} className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-[#DDE0E6] px-3.5 py-2.5">
          <span className="text-[12.5px] text-[#363F48]">
            <span className="font-bold text-[#1B2A4E]">From HQ:</span> {t.type} · {fmtGhs(t.amount)}
          </span>
          <FlagPill t={t} />
        </div>
      ))}
    </FinCard>
  );
}

function RemittancesReceivedCard({ transfers, className }: { transfers: Transfer[]; className?: string }) {
  const rem = transfers.filter((t) => t.type === 'Remittance' && t.to === 'hq' && t.period === '2026-11');
  const confirmed = rem.filter((t) => t.status === 'Confirmed').reduce((a, t) => a + (t.confirmedAmount ?? 0), 0);
  return (
    <FinCard className={className} title="Remittances received · Nov" action={<span className="text-[12.5px] font-bold text-[#1B2A4E] tabular-nums">{fmtGhs(confirmed)}</span>}>
      <ul className="divide-y divide-[#EEF1F6]">
        {rem.map((t) => (
          <li key={t.id} className="flex items-center gap-3 py-2.5">
            <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-[#1B2A4E]">{ledgerName(t.from)}</span>
            <span className="text-[13px] font-bold text-[#363F48] tabular-nums">{fmtGhs(t.confirmedAmount ?? t.amount)}</span>
            <FlagPill t={t} />
          </li>
        ))}
      </ul>
    </FinCard>
  );
}

function DisbursementsCard({ transfers, className }: { transfers: Transfer[]; className?: string }) {
  const out = transfers.filter((t) => t.from === 'hq');
  return (
    <FinCard className={className} title="Disbursements to branches">
      {out.length === 0 ? (
        <p className="text-[13px] text-[#5C636B]">No disbursements this month.</p>
      ) : (
        <div className="relative overflow-x-auto">
          <table className="w-full min-w-[560px] text-[13px]">
            <thead>
              <tr className="bg-[#F7F8FB] text-left text-[12px] font-bold text-[#5C636B]">
                <th className="px-3 py-2.5">Branch</th>
                <th className="px-3 py-2.5">Type</th>
                <th className="px-3 py-2.5">Sent</th>
                <th className="px-3 py-2.5 text-right">Amount</th>
                <th className="px-3 py-2.5">Status</th>
              </tr>
            </thead>
            <tbody>
              {out.map((t) => (
                <tr key={t.id} className="h-14 border-t border-[#EEF1F6]">
                  <td className="px-3 font-semibold text-[#1B2A4E]">{ledgerName(t.to)}</td>
                  <td className="px-3 text-[#363F48]">{t.type}</td>
                  <td className="px-3 text-[#363F48]">{fmtDate(t.sentAt.slice(0, 10))}</td>
                  <td className="px-3 text-right font-bold text-[#1B2A4E] tabular-nums">{fmtGhs(t.amount)}</td>
                  <td className="px-3"><FlagPill t={t} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </FinCard>
  );
}

/* ---------------- charts ---------------- */

function CategoryBars({ list }: { list: FinanceEntry[] }) {
  const { incomeAll } = useFinanceLists();
  const inc = list.filter((e) => e.type === 'Income');
  const total = sum(inc);
  const rows = incomeAll.map((c) => ({ c, v: sum(inc.filter((e) => e.category === c)) })).sort((a, b) => b.v - a.v);
  const max = Math.max(1, ...rows.map((r) => r.v));
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.c}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-[12.5px]">
            <span className="truncate font-semibold text-[#363F48]">{r.c}</span>
            <span className="shrink-0 font-bold text-[#1B2A4E] tabular-nums">
              {fmtGhs(r.v)} <span className="ml-1 font-semibold text-[#8A919A]">{total ? Math.round((r.v / total) * 100) : 0}%</span>
            </span>
          </div>
          <div className="h-2.5 rounded-full bg-[#EEF1F6]">
            <div className="h-full rounded-full bg-[#2B4373]" style={{ width: `${(r.v / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

function MethodDonut({ list }: { list: FinanceEntry[] }) {
  const { methodsAll } = useFinanceLists();
  const inc = list.filter((e) => e.type === 'Income');
  const total = sum(inc);
  const data = methodsAll.map((m) => ({ name: m, value: sum(inc.filter((e) => e.method === m)) }));
  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row xl:flex-col 2xl:flex-row">
      <div className="relative h-[180px] w-[180px] shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data} dataKey="value" innerRadius={58} outerRadius={84} paddingAngle={2} stroke="none" isAnimationActive={false}>
              {data.map((d) => (
                <Cell key={d.name} fill={METHOD_COLORS[d.name] ?? '#8A919A'} />
              ))}
            </Pie>
            <Tooltip formatter={(v) => fmtGhs(Number(v))} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-[11px] font-semibold text-[#5C636B]">Total</span>
          <span className="text-[13px] font-bold text-[#1B2A4E] tabular-nums" data-no-count>{fmtGhsShort(total)}</span>
        </div>
      </div>
      <ul className="w-full space-y-2">
        {data.map((d) => (
          <li key={d.name} className="flex items-center gap-2 text-[12.5px]">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: METHOD_COLORS[d.name] ?? '#8A919A' }} />
            <span className="flex-1 font-semibold text-[#363F48]">{d.name}</span>
            <span className="font-bold text-[#1B2A4E] tabular-nums">{total ? Math.round((d.value / total) * 100) : 0}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function WeeklyChart({ list }: { list: FinanceEntry[] }) {
  const data = Array.from({ length: 12 }, (_, i) => {
    const w = CURRENT_WEEK - 11 + i;
    const wk = list.filter((e) => weekOf(e.date) === w);
    const inc = income(wk) / 100;
    const exp = expenses(wk) / 100;
    return { week: `W${w}`, Income: inc, Expenses: exp, Net: inc - exp };
  });
  return (
    <div className="h-[260px]">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="#EEF1F6" />
          <XAxis dataKey="week" tick={{ fontSize: 11, fill: '#5C636B' }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fontSize: 11, fill: '#5C636B' }} axisLine={false} tickLine={false} width={44} tickFormatter={(v) => fmtGhsShort(Number(v) * 100).replace("GHS ", "")} />
          <Tooltip formatter={(v) => fmtGhs(Number(v) * 100)} cursor={{ fill: '#F4F6FA' }} />
          <Bar dataKey="Income" fill="#3BA776" radius={[4, 4, 0, 0]} maxBarSize={18} isAnimationActive={false} />
          <Bar dataKey="Expenses" fill="#E5534B" radius={[4, 4, 0, 0]} maxBarSize={18} isAnimationActive={false} />
          <Line dataKey="Net" stroke="#1B2A4E" strokeWidth={2} dot={{ r: 2.5 }} isAnimationActive={false} />
        </ComposedChart>
      </ResponsiveContainer>
      <p className="sr-only">Week {CURRENT_WEEK} is in progress.</p>
    </div>
  );
}

function RecentEntries({ list }: { list: FinanceEntry[] }) {
  if (list.length === 0) return <p className="py-6 text-center text-[13px] text-[#5C636B]">No entries yet. Record the first one.</p>;
  return (
    <>
    <ul className="space-y-2.5 sm:hidden" aria-label="Recent entries">
      {list.map((e) => (
        <li key={e.id} className="flex items-center gap-3 rounded-2xl border border-[#EEF1F6] px-3.5 py-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EEF1F6] text-[#2B4373]"><MethodIcon method={e.method} /></span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13px] font-bold text-[#1B2A4E]">{e.category}</span>
            <span className="flex flex-wrap items-center gap-1.5 text-[11.5px] text-[#5C636B]">
              {fmtDate(e.date)} · <EntryTypePill e={e} />
              {e.type === 'Expense' && !e.attachment && <FileWarning className="h-3.5 w-3.5 text-[#E5534B]" aria-label="Missing receipt" />}
            </span>
          </span>
          <span className={`text-[13.5px] font-bold whitespace-nowrap tabular-nums ${e.status === 'Pending approval' ? 'text-[#8A5A12]' : 'text-[#1B2A4E]'}`}>{fmtGhs(e.amount)}</span>
        </li>
      ))}
    </ul>
    <div className="relative -mx-6 hidden overflow-x-auto sm:block">
      <table className="w-full min-w-[680px] text-[13px]">
        <thead>
          <tr className="bg-[#F7F8FB] text-left text-[12px] font-bold text-[#5C636B]">
            <th className="px-6 py-2.5">Date</th>
            <th className="px-3 py-2.5">Type</th>
            <th className="px-3 py-2.5">Category</th>
            <th className="px-3 py-2.5">Method</th>
            <th className="px-3 py-2.5 text-right">Amount</th>
            <th className="px-3 py-2.5">Recorded by</th>
            <th className="px-6 py-2.5"><span className="sr-only">Attachment</span></th>
          </tr>
        </thead>
        <tbody>
          {list.map((e) => (
            <tr key={e.id} className="h-14 border-t border-[#EEF1F6]">
              <td className="px-6 whitespace-nowrap text-[#363F48]">{fmtDate(e.date)}</td>
              <td className="px-3">
                <EntryTypePill e={e} />
                {e.status === 'Pending approval' && <span className="ml-1.5 rounded-full bg-[#F0A23B]/15 px-2 py-0.5 text-[11px] font-bold text-[#8A5A12]">Awaiting approval</span>}
              </td>
              <td className="max-w-[220px] truncate px-3 font-semibold text-[#1B2A4E]">{e.category}</td>
              <td className="px-3 text-[#2B4373]"><MethodIcon method={e.method} /></td>
              <td className="px-3 text-right font-bold whitespace-nowrap text-[#1B2A4E] tabular-nums">{fmtGhs(e.amount)}</td>
              <td className="px-3 whitespace-nowrap text-[#5C636B]">{e.recordedBy}</td>
              <td className="px-6">
                {e.attachment ? (
                  <Paperclip className="h-4 w-4 text-[#5C636B]" aria-label="Has attachment" />
                ) : e.type === 'Expense' ? (
                  <span title="Missing receipt"><FileWarning className="h-4 w-4 text-[#E5534B]" aria-label="Missing receipt" /></span>
                ) : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    </>
  );
}

/* =============================== church wide =============================== */

function ChurchWideView({
  statusOnly,
  entries,
  reports,
  transfers,
  reversalsPending,
}: {
  statusOnly: boolean;
  entries: FinanceEntry[];
  reports: WeeklyReport[];
  transfers: Transfer[];
  reversalsPending: number;
}) {
  const month = useMemo(() => entries.filter((e) => posted(e) && inMonth(e, MONTH)), [entries]);
  const prev = useMemo(() => entries.filter((e) => posted(e) && inMonth(e, PREV_MONTH, DAY_OF_MONTH)), [entries]);
  const week51 = BRANCH_LEDGERS.map((l) => reports.find((r) => r.ledgerId === l.id && r.week === REPORT_WEEK));
  const onTime = week51.filter((r) => submissionOf(r) !== 'Late').length;
  const monthVs = `vs 1 to ${DAY_OF_MONTH} Nov`;

  return (
    <>
      <KpiRow>
        {statusOnly ? (
          <>
            <KpiTile float icon={<CheckCircle2 className="h-5 w-5" />} value={`${onTime} of 9`} label={`Reports on time · Week ${REPORT_WEEK}`} />
            <KpiTile float icon={<Clock className="h-5 w-5" />} value={String(week51.filter((r) => submissionOf(r) === 'Late').length)} label="Late reports" />
            <KpiTile float icon={<RotateCcw className="h-5 w-5" />} value={String(week51.filter((r) => submissionOf(r) === 'Returned').length)} label="Returned for fixes" />
            <KpiTile float icon={<Lock className="h-5 w-5" />} value="Restricted" label="Amounts: Treasury only" />
          </>
        ) : (
          <>
            <KpiTile float icon={<ArrowDownRight className="h-5 w-5" />} value={fmtGhs(income(month))} label="Total income, all locations" trend={<TrendChip now={income(month)} prev={income(prev)} label={monthVs} />} />
            <KpiTile float icon={<ArrowUpRight className="h-5 w-5" />} value={fmtGhs(expenses(month))} label="Total expenses" trend={<TrendChip invert now={expenses(month)} prev={expenses(prev)} label={monthVs} />} />
            <KpiTile float icon={<Scale className="h-5 w-5" />} value={fmtGhs(income(month) - expenses(month))} label="Net" trend={<TrendChip now={income(month) - expenses(month)} prev={income(prev) - expenses(prev)} label={monthVs} />} />
            <KpiTile float icon={<CheckCircle2 className="h-5 w-5" />} value={`${onTime} of 9`} label={`Reports on time · Week ${REPORT_WEEK}`} />
          </>
        )}
      </KpiRow>

      <SectionTitle>Branch submissions · Week {REPORT_WEEK}</SectionTitle>
      <SubmissionChips reports={reports} />
      {!statusOnly && <MobileIncomeExpenses month={month} />}

      <SectionTitle>Branch comparison · December</SectionTitle>
      <div className="mt-4">
        <BranchComparison statusOnly={statusOnly} month={month} reports={reports} transfers={transfers} />
      </div>

      {!statusOnly && (
        <>
          <SectionTitle>Locations and transfers</SectionTitle>
          <div className="mt-4 grid grid-cols-1 gap-6 xl:grid-cols-12">
            <FinCard className="xl:col-span-12" title="Income by location" action={<span className="text-[12px] font-semibold text-[#5C636B]">December, by category</span>}>
              <LocationStack month={month} />
            </FinCard>
            <TransfersCard transfers={transfers} className="xl:col-span-6" />
            <ApprovalsCard reports={reports} entries={entries} reversalsPending={reversalsPending} className="xl:col-span-6" />
          </div>
        </>
      )}
    </>
  );
}

/** Phone-only summary for leadership: income against expenses, church-wide and per location. */
function MobileIncomeExpenses({ month }: { month: FinanceEntry[] }) {
  const rows = LEDGERS.map((l) => {
    const mine = month.filter((e) => e.ledgerId === l.id);
    return { l, i: income(mine), x: expenses(mine) };
  });
  const max = Math.max(...rows.map((r) => Math.max(r.i, r.x)), 1);
  const ti = income(month);
  const tx = expenses(month);
  return (
    <FinCard className="mt-4 sm:hidden" title="Income vs expenses" action={<span className="text-[12px] font-semibold text-[#5C636B]">December</span>}>
      <div className="flex h-3 overflow-hidden rounded-full bg-[#EEF1F6]" aria-hidden="true">
        <div className="bg-[#3BA776]" style={{ width: `${(ti / Math.max(ti + tx, 1)) * 100}%` }} />
        <div className="bg-[#E5534B]" style={{ width: `${(tx / Math.max(ti + tx, 1)) * 100}%` }} />
      </div>
      <p className="mt-2 flex justify-between text-[12px] font-semibold">
        <span className="text-[#246E4C]">In {fmtGhs(ti)}</span>
        <span className="text-[#B03A33]">Out {fmtGhs(tx)}</span>
      </p>
      <ul className="mt-4 space-y-3">
        {rows.map((r) => (
          <li key={r.l.id}>
            <div className="flex justify-between text-[12.5px]">
              <span className="font-semibold text-[#1B2A4E]">{r.l.name}</span>
              <span className={`font-bold tabular-nums ${r.i - r.x < 0 ? 'text-[#B03A33]' : 'text-[#246E4C]'}`}>{fmtGhsShort(r.i - r.x)}</span>
            </div>
            <div className="mt-1 space-y-0.5" aria-hidden="true">
              <div className="h-1.5 rounded-full bg-[#3BA776]" style={{ width: `${(r.i / max) * 100}%` }} />
              <div className="h-1.5 rounded-full bg-[#E5534B]" style={{ width: `${(r.x / max) * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </FinCard>
  );
}

function SubmissionChips({ reports }: { reports: WeeklyReport[] }) {
  return (
    <ul className="mt-4 flex flex-wrap gap-2" aria-label="Branch submissions">
      {BRANCH_LEDGERS.map((l) => {
        const r = reports.find((x) => x.ledgerId === l.id && x.week === REPORT_WEEK);
        const s = submissionOf(r);
        const late = r ? daysLate(r) : 0;
        return (
          <li key={l.id} className={`inline-flex h-9 items-center gap-2 rounded-full border px-3.5 text-[12.5px] font-bold ${SUBMISSION_STYLE[s]}`} title={r?.comment}>
            {s === 'Submitted' ? <CheckCircle2 className="h-3.5 w-3.5" /> : s === 'Late' ? <AlertTriangle className="h-3.5 w-3.5" /> : s === 'Returned' ? <RotateCcw className="h-3.5 w-3.5" /> : <Clock className="h-3.5 w-3.5" />}
            {l.name}
            <span className="font-semibold opacity-80">{s === 'Late' ? `Late ${late}d` : s}</span>
          </li>
        );
      })}
    </ul>
  );
}

function BranchComparison({ statusOnly, month, reports, transfers }: { statusOnly: boolean; month: FinanceEntry[]; reports: WeeklyReport[]; transfers: Transfer[] }) {
  const rows = LEDGERS.map((l) => {
    const mine = month.filter((e) => e.ledgerId === l.id);
    const rem = transfers.find((t) => t.type === 'Remittance' && t.from === l.id && t.period === '2026-11');
    const r = reports.find((x) => x.ledgerId === l.id && x.week === REPORT_WEEK);
    return { l, inc: income(mine), exp: expenses(mine), rem, r };
  });
  const totInc = rows.reduce((a, r) => a + r.inc, 0);
  const totExp = rows.reduce((a, r) => a + r.exp, 0);
  const totRem = rows.reduce((a, r) => a + (r.rem?.amount ?? 0), 0);

  return (
    <div className="relative overflow-x-auto rounded-2xl border border-[#DDE0E6] bg-white">
      <table className="w-full min-w-[860px] text-[13px]">
        <thead>
          <tr className="bg-[#F7F8FB] text-left text-[12px] font-bold text-[#5C636B]">
            <th className="px-5 py-3">Location</th>
            <th className="px-3 py-3 text-right">Income</th>
            <th className="px-3 py-3 text-right">Expenses</th>
            <th className="px-3 py-3 text-right">Net</th>
            <th className="px-3 py-3 text-right">Remitted to HQ</th>
            <th className="px-3 py-3">Report status</th>
            <th className="px-5 py-3">Reconciled · {monthLabel(LAST_ENDED_MONTH).slice(0, 3)}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ l, inc, exp, rem, r }) => (
            <tr key={l.id} className="h-14 border-t border-[#EEF1F6]">
              <td className="px-5 font-semibold whitespace-nowrap text-[#1B2A4E]">
                <span className="inline-flex items-center gap-2">
                  {l.kind === 'hq' ? <Building2 className="h-4 w-4 text-[#1B2A4E]" /> : <Landmark className="h-4 w-4 text-[#8A919A]" />}
                  {l.name}
                </span>
              </td>
              {statusOnly ? (
                <>
                  <td className="px-3 text-right"><Restricted label="" /></td>
                  <td className="px-3 text-right"><Restricted label="" /></td>
                  <td className="px-3 text-right"><Restricted label="" /></td>
                  <td className="px-3 text-right"><Restricted label="" /></td>
                </>
              ) : (
                <>
                  <td className="px-3 text-right text-[#363F48] tabular-nums">{fmtGhs(inc)}</td>
                  <td className="px-3 text-right text-[#363F48] tabular-nums">{fmtGhs(exp)}</td>
                  <td className="px-3 text-right font-bold text-[#1B2A4E] tabular-nums">{fmtGhs(inc - exp)}</td>
                  <td className="px-3 text-right tabular-nums">
                    {rem ? (
                      <span className="inline-flex items-center gap-1.5 text-[#363F48]">
                        {transferFlag(rem) === 'mismatch' && <AlertTriangle className="h-3.5 w-3.5 text-[#E5534B]" aria-label="Amount mismatch" />}
                        {transferFlag(rem) === 'pending' && <Clock className="h-3.5 w-3.5 text-[#F0A23B]" aria-label="Awaiting confirmation" />}
                        {fmtGhs(rem.amount)}
                      </span>
                    ) : (
                      <span className="text-[#8A919A]">—</span>
                    )}
                  </td>
                </>
              )}
              <td className="px-3 whitespace-nowrap">
                {r && (
                  <span className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-bold ${SUBMISSION_STYLE[submissionOf(r)]}`}>
                    {submissionOf(r) === 'Late' ? `Late ${daysLate(r)}d` : statusText(r)}
                  </span>
                )}
              </td>
              <td className="px-5">{statusOnly ? <Restricted label="" /> : <ReconStatus ledgerId={l.id} month={LAST_ENDED_MONTH} />}</td>
            </tr>
          ))}
        </tbody>
        {!statusOnly && (
          <tfoot>
            <tr className="h-14 border-t-2 border-[#1B2A4E]/20 font-bold text-[#1B2A4E]">
              <td className="px-5">Church total</td>
              <td className="px-3 text-right tabular-nums">{fmtGhs(totInc)}</td>
              <td className="px-3 text-right tabular-nums">{fmtGhs(totExp)}</td>
              <td className="px-3 text-right tabular-nums">{fmtGhs(totInc - totExp)}</td>
              <td className="px-3 text-right tabular-nums">{fmtGhs(totRem)}</td>
              <td className="px-3 text-[11.5px] font-semibold text-[#5C636B]" colSpan={2}>Transfers excluded from totals</td>
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}

function LocationStack({ month }: { month: FinanceEntry[] }) {
  const { incomeAll } = useFinanceLists();
  const data = LEDGERS.map((l) => {
    const row: Record<string, number | string> = { name: l.short === 'HQ' ? 'HQ' : l.short };
    incomeAll.forEach((c) => {
      row[c] = sum(month.filter((e) => e.ledgerId === l.id && e.type === 'Income' && e.category === c)) / 100;
    });
    return row;
  });
  return (
    <>
      <div className="h-[280px]">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="#EEF1F6" />
            <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#5C636B' }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 11, fill: '#5C636B' }} axisLine={false} tickLine={false} width={44} tickFormatter={(v) => fmtGhsShort(Number(v) * 100).replace("GHS ", "")} />
            <Tooltip formatter={(v) => fmtGhs(Number(v) * 100)} cursor={{ fill: '#F4F6FA' }} />
            {incomeAll.map((c, i) => (
              <Bar key={c} dataKey={c} stackId="a" fill={CATEGORY_COLORS[i]} maxBarSize={36} isAnimationActive={false} />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5">
        {incomeAll.map((c, i) => (
          <li key={c} className="flex items-center gap-1.5 text-[11.5px] font-semibold text-[#5C636B]">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: CATEGORY_COLORS[i] }} />
            {c}
          </li>
        ))}
      </ul>
    </>
  );
}

function TransfersCard({ transfers, className }: { transfers: Transfer[]; className?: string }) {
  const navigate = useNavigate();
  const month = transfers.filter((t) => t.sentAt.startsWith(MONTH));
  const rem = month.filter((t) => t.type === 'Remittance');
  const confirmed = rem.filter((t) => transferFlag(t) === 'ok');
  const pending = rem.filter((t) => t.status === 'Pending');
  const flagged = month.filter((t) => ['mismatch', 'overdue'].includes(transferFlag(t)));
  const disb = month.filter((t) => t.from === 'hq');
  const total = (l: Transfer[]) => l.reduce((a, t) => a + t.amount, 0);
  const line = (icon: ReactNode, label: string, list: Transfer[], tone = 'text-[#1B2A4E]') => (
    <li className="flex items-center gap-3 py-3">
      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EEF1F6] text-[#2B4373]">{icon}</span>
      <span className="flex-1 text-[13px] font-semibold text-[#363F48]">
        {label} <span className="font-medium text-[#8A919A]">({list.length})</span>
      </span>
      <span className={`text-[13.5px] font-bold tabular-nums ${tone}`}>{fmtGhs(total(list))}</span>
    </li>
  );
  return (
    <FinCard className={className} title="Transfers this month" tooltip="Remittances and disbursements move money between ledgers. They are not income or expenses, so they are left out of church totals." action={<CardLink onClick={() => navigate('/finance/transfers')}>Open</CardLink>}>
      <ul className="divide-y divide-[#EEF1F6]">
        {line(<CheckCircle2 className="h-4 w-4" />, 'Remittances confirmed', confirmed)}
        {line(<Clock className="h-4 w-4" />, 'Awaiting HQ confirmation', pending)}
        {line(<ArrowLeftRight className="h-4 w-4" />, 'Disbursements to branches', disb)}
      </ul>
      {flagged.map((t) => (
        <p key={t.id} className="mt-2 flex items-start gap-2 rounded-xl bg-[#E5534B]/10 px-3 py-2 text-[12px] font-semibold text-[#B03A33]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          {ledgerName(t.from)}: sent {fmtGhs(t.amount)}, HQ confirmed {fmtGhs(t.confirmedAmount ?? 0)}
        </p>
      ))}
    </FinCard>
  );
}

function ApprovalsCard({ reports, entries, reversalsPending, className }: { reports: WeeklyReport[]; entries: FinanceEntry[]; reversalsPending: number; className?: string }) {
  const { state: settingsState } = useSettings();
  const wk = reports.filter((r) => r.week === REPORT_WEEK);
  const navigate = useNavigate();
  const items: { icon: ReactNode; text: string; who: string; to: string }[] = [
    ...wk.filter((r) => r.status === 'Checked').map((r) => ({ icon: <FileBarChart className="h-4 w-4" />, text: `${ledgerName(r.ledgerId)} · Week ${r.week} report`, who: 'Church Treasurer', to: `/finance/reports/${r.ledgerId}/${r.week}` })),
    ...wk.filter((r) => r.status === 'Submitted' && r.ledgerId !== 'hq').map((r) => ({ icon: <ClipboardList className="h-4 w-4" />, text: `${ledgerName(r.ledgerId)} · Week ${r.week} report`, who: 'Admin check', to: `/finance/reports/${r.ledgerId}/${r.week}` })),
    ...wk.filter((r) => r.status === 'Submitted' && r.ledgerId === 'hq').map((r) => ({ icon: <Building2 className="h-4 w-4" />, text: `HQ Central · Week ${r.week} report`, who: 'General Overseer', to: `/finance/reports/hq/${r.week}` })),
    ...entries
      .filter((e) => e.status === 'Pending approval')
      .map((e) => ({ icon: <ReceiptText className="h-4 w-4" />, text: `${ledgerName(e.ledgerId)} · ${fmtGhs(e.amount)} expense over ${fmtGhs(approvalLimit(e.ledgerId))} limit`, who: expenseSteps(settingsState, e)[e.approvals?.length ?? 0]?.position ?? 'Church Treasurer', to: '/finance/reversals' })),
    ...(reversalsPending ? [{ icon: <RotateCcw className="h-4 w-4" />, text: `${reversalsPending} reversal request${reversalsPending > 1 ? 's' : ''} in locked weeks`, who: 'Church Treasurer', to: '/finance/reversals' }] : []),
  ];
  return (
    <FinCard className={className} title="Approvals" action={<span className="rounded-full bg-[#1B2A4E] px-2 py-0.5 text-[11px] font-bold text-white" data-no-count>{items.length}</span>}>
      <ul className="divide-y divide-[#EEF1F6]">
        {items.map((it, i) => (
          <li key={i}>
            <button type="button" onClick={() => navigate(it.to)} className="flex w-full items-center gap-3 py-3 text-left hover:bg-[#F7F8FB]">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#EEF1F6] text-[#2B4373]">{it.icon}</span>
              <span className="min-w-0 flex-1 text-[13px] font-semibold text-[#363F48]">{it.text}</span>
              <span className="shrink-0 text-[11.5px] font-semibold text-[#5C636B]">{it.who}</span>
            </button>
          </li>
        ))}
      </ul>
    </FinCard>
  );
}
