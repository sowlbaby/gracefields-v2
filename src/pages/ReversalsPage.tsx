import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Hourglass, Lock, ReceiptText, RotateCcw, XCircle } from 'lucide-react';
import { EntryDrawer } from '../components/finance/EntryDrawer';
import { FinanceToast } from '../components/finance/FinanceRecordActions';
import { financeRole } from '../components/finance/financeAccess';
import { ghostButton, inputClass, labelClass, primaryButton, secondaryButton } from '../components/finance/financeForm';
import { FinCard, FinanceHeroCard, KpiTile, LedgerChip, LevelSwitcher, SectionTitle, useToast } from '../components/finance/financeUi';
import { useFinanceLevel } from '../components/finance/useFinanceLevel';
import { EmptyState, Modal } from '../components/ui';
import { useAuthRole } from '../context/AuthRoleContext';
import { useFinance } from '../context/FinanceContext';
import { APPROVAL_LIMITS, CURRENT_WEEK, FinanceEntry, LedgerId, ReversalRequest, fmtDate, fmtDateTime, fmtGhs, ledgerName, weekLabel, weekOf } from '../data/financeData';
import { useSettings } from '../context/SettingsContext';
import { expenseSteps } from '../settings/approvals';

type Tab = ReversalRequest['status'];
const TABS: Tab[] = ['Pending', 'Approved', 'Rejected'];

/** Locked branch weeks: Church Treasurer. HQ Central: General Overseer. */
const approverFor = (l: LedgerId) => (l === 'hq' ? 'General Overseer' : 'Church Treasurer');

export function ReversalsPage() {
  const { roleId, role } = useAuthRole();
  const { access, view, setView } = useFinanceLevel();
  const { entries, reversals, decideReversal, decideExpense } = useFinance();
  const { state: settingsState } = useSettings();
  const [tab, setTab] = useState<Tab>('Pending');
  const [open, setOpen] = useState<FinanceEntry | null>(null);
  const [deciding, setDeciding] = useState<{ kind: 'reversal' | 'expense'; id: string; approve: boolean } | null>(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [toast, showToast] = useToast();
  const who = financeRole(roleId);
  if (!access || access.countOnly || access.summaryOnly || access.statusOnly || who.isHeadAdmin) return <Navigate to="/finance" replace />;

  const inView = (l: LedgerId) => view === 'church' || l === view;
  const canDecide = (l: LedgerId) => (l === 'hq' ? who.isGO : who.isChurchTreasurer);
  // Over limit expenses follow their chain: only the person at the waiting step decides.
  const canDecideExpense = (e: FinanceEntry) => !!expenseSteps(settingsState, e)[e.approvals?.length ?? 0]?.people.includes(role.personaName);
  const list = reversals.filter((r) => inView(r.ledgerId)).sort((a, b) => b.requestedAt.localeCompare(a.requestedAt));
  const rows = list.filter((r) => r.status === tab);
  const pendingExpenses = entries.filter((e) => e.status === 'Pending approval' && inView(e.ledgerId));
  const byId = (id?: string) => entries.find((e) => e.id === id);

  const decide = () => {
    if (!deciding) return;
    if (!deciding.approve && deciding.kind === 'reversal' && note.trim().length < 5) return setError('Say why it is rejected (at least 5 characters)');
    const err = deciding.kind === 'reversal' ? decideReversal(deciding.id, deciding.approve, role.personaName, note.trim() || undefined) : decideExpense(deciding.id, deciding.approve, role.personaName);
    if (err) return setError(err);
    showToast(
      deciding.kind === 'reversal'
        ? deciding.approve
          ? `Reversal approved · posted in week ${CURRENT_WEEK}`
          : 'Reversal rejected'
        : deciding.approve
          ? 'Expense approved'
          : 'Expense rejected',
    );
    setDeciding(null);
  };
  const ask = (kind: 'reversal' | 'expense', id: string, approve: boolean) => {
    setNote('');
    setError('');
    setDeciding({ kind, id, approve });
  };

  return (
    <div className="pb-10">
      <FinanceHeroCard
        title="Reversals and approvals"
        chip={`${list.filter((r) => r.status === 'Pending').length + pendingExpenses.length} waiting`}
        subtitle="Every reversal and expenses over the limit, each approved by a second person. Nothing is deleted; originals stay visible."
        tooltip={`Closed weeks keep their figures. An approved reversal posts a matching negative entry in the current open week (week ${CURRENT_WEEK}), plus an optional corrected entry. Branch: Church Treasurer approves. HQ Central: General Overseer approves.`}
        toolbar={access.views.length > 1 ? <LevelSwitcher views={access.views} value={view} onChange={setView} /> : <LedgerChip v={view} />}
        overlapBelow
      />

      <div className="gf-metric-row grid grid-cols-2 gap-4 px-1 sm:px-4 xl:grid-cols-4">
        <KpiTile float icon={<Hourglass className="h-5 w-5" />} value={String(list.filter((r) => r.status === 'Pending').length)} label="Reversals pending" />
        <KpiTile float icon={<CheckCircle2 className="h-5 w-5" />} value={String(list.filter((r) => r.status === 'Approved').length)} label="Approved" />
        <KpiTile float icon={<XCircle className="h-5 w-5" />} value={String(list.filter((r) => r.status === 'Rejected').length)} label="Rejected" />
        <KpiTile float icon={<ReceiptText className="h-5 w-5" />} value={String(pendingExpenses.length)} label="Expenses over limit" />
      </div>

      {pendingExpenses.length > 0 && (
        <>
          <SectionTitle>Expenses over the limit</SectionTitle>
          <p className="mt-1 text-[12.5px] text-[#5C636B]">Branch expenses above {fmtGhs(APPROVAL_LIMITS.branch)} need the Church Treasurer; HQ Central above {fmtGhs(APPROVAL_LIMITS.hq)} needs the General Overseer.</p>
          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
            {pendingExpenses.map((e) => (
              <FinCard key={e.id}>
                <div className="flex items-start justify-between gap-3">
                  <button type="button" onClick={() => setOpen(e)} className="min-w-0 text-left">
                    <p className="truncate text-[14px] font-bold text-[#1B2A4E] hover:underline">{e.payee ?? e.category}</p>
                    <p className="text-[12.5px] text-[#5C636B]">{ledgerName(e.ledgerId)} · {e.category} · {fmtDate(e.date)}</p>
                    {e.description && <p className="mt-1 text-[12.5px] text-[#363F48]">{e.description}</p>}
                  </button>
                  <p className="text-[16px] font-bold whitespace-nowrap text-[#1B2A4E] tabular-nums">{fmtGhs(e.amount)}</p>
                </div>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#EEF1F6] pt-4">
                  <span className="text-[12px] font-semibold text-[#5C636B]">Recorded by {e.recordedBy} · needs {approverFor(e.ledgerId)}</span>
                  {canDecideExpense(e) && (
                    <div className="flex gap-2">
                      <button type="button" onClick={() => ask('expense', e.id, false)} className={`${secondaryButton} !h-9 !text-[#B03A33]`}>Reject</button>
                      <button type="button" onClick={() => ask('expense', e.id, true)} className={`${primaryButton} !h-9`}>Approve</button>
                    </div>
                  )}
                </div>
              </FinCard>
            ))}
          </div>
        </>
      )}

      <SectionTitle>Reversal requests</SectionTitle>
      <div className="mt-4 flex flex-wrap gap-2" role="tablist" aria-label="Reversal status">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-[13px] font-bold ${tab === t ? 'bg-[#1B2A4E] text-white' : 'border border-[#DDE0E6] bg-white text-[#1B2A4E]'}`}
          >
            {t}
            <span className={`text-[11.5px] ${tab === t ? 'text-[#A6CE39]' : 'text-[#8A919A]'}`}>{list.filter((r) => r.status === t).length}</span>
          </button>
        ))}
      </div>

      <div className="mt-5 space-y-4">
        {rows.length === 0 ? (
          <EmptyState icon={<RotateCcw className="h-6 w-6" />} title={`No ${tab.toLowerCase()} reversals`} description="Reverse an entry from its details in Income or Expenses. Locked weeks need approval." />
        ) : (
          rows.map((r) => {
            const original = byId(r.entryId);
            const reversal = byId(r.reversalEntryId);
            const replacement = byId(r.replacementEntryId);
            if (!original) return null;
            return (
              <FinCard key={r.id}>
                <div className="flex flex-col gap-4 lg:flex-row lg:items-stretch">
                  <EntryBox label="Original" e={original} locked onOpen={() => setOpen(original)} />
                  <div className="flex items-center justify-center text-[#8A919A]"><ArrowRight className="h-5 w-5 rotate-90 lg:rotate-0" /></div>
                  {reversal ? (
                    <EntryBox label={`Reversal · week ${weekOf(reversal.date)}`} e={reversal} onOpen={() => setOpen(reversal)} />
                  ) : (
                    <div className="flex flex-1 flex-col justify-center rounded-xl border border-dashed border-[#DDE0E6] px-4 py-3 text-[12.5px] text-[#5C636B]">
                      {r.status === 'Pending' ? `On approval, ${fmtGhs(-original.amount)} posts in ${weekLabel(CURRENT_WEEK).toLowerCase()}.` : 'No reversal posted.'}
                      {r.replacement && <span className="mt-1 font-semibold text-[#1B2A4E]">Replacement: {r.replacement.category} · {fmtGhs(r.replacement.amount)}</span>}
                    </div>
                  )}
                  {replacement && <EntryBox label="Replacement" e={replacement} onOpen={() => setOpen(replacement)} />}
                </div>
                <div className="mt-4 grid grid-cols-1 gap-3 border-t border-[#EEF1F6] pt-4 md:grid-cols-[1fr_auto] md:items-center">
                  <div className="text-[12.5px]">
                    <p className="font-semibold text-[#1B2A4E]">“{r.reason}”</p>
                    <p className="text-[#5C636B]">
                      Requested by {r.requestedBy} · {fmtDateTime(r.requestedAt)} · {r.status === 'Pending' ? `needs ${approverFor(r.ledgerId)}` : `${r.status.toLowerCase()} by ${r.decidedBy} · ${r.decidedAt ? fmtDateTime(r.decidedAt) : ''}`}
                    </p>
                    {r.decisionNote && <p className="mt-1 text-[#363F48]">Note: {r.decisionNote}</p>}
                  </div>
                  {r.status === 'Pending' && canDecide(r.ledgerId) && (
                    <div className="flex gap-2">
                      <button type="button" onClick={() => ask('reversal', r.id, false)} className={`${secondaryButton} !text-[#B03A33]`}>Reject</button>
                      <button type="button" onClick={() => ask('reversal', r.id, true)} className={primaryButton}>Approve</button>
                    </div>
                  )}
                </div>
              </FinCard>
            );
          })
        )}
      </div>

      <EntryDrawer entry={open} onClose={() => setOpen(null)} onDone={showToast} />

      <Modal
        open={!!deciding}
        onClose={() => setDeciding(null)}
        title={deciding ? `${deciding.approve ? 'Approve' : 'Reject'} ${deciding.kind === 'reversal' ? 'reversal' : 'expense'}?` : ''}
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setDeciding(null)} className={ghostButton}>Cancel</button>
            <button type="button" onClick={decide} className={deciding?.approve ? primaryButton : `${secondaryButton} !border-[#E5534B] !text-[#B03A33]`}>{deciding?.approve ? 'Approve' : 'Reject'}</button>
          </div>
        }
      >
        <p className="text-[13px] text-[#363F48]">
          {deciding?.kind === 'reversal'
            ? deciding.approve
              ? `A matching negative entry (and any replacement) posts in week ${CURRENT_WEEK}. The locked week is not changed.`
              : 'The original entry stays as it is.'
            : deciding?.approve
              ? 'The expense posts to the ledger and counts in this week.'
              : 'The expense is not posted. It stays in the audit trail as rejected.'}
        </p>
        {deciding?.kind === 'reversal' && (
          <div className="mt-3">
            <label htmlFor="rv-note" className={labelClass}>Note {deciding.approve && <span className="font-medium text-[#8A919A]">(optional)</span>}</label>
            <textarea id="rv-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} className={`${inputClass} h-auto py-2.5`} />
          </div>
        )}
        {error && <p role="alert" className="mt-2 text-[12.5px] font-semibold text-[#B03A33]">{error}</p>}
      </Modal>
      <FinanceToast message={toast} />
    </div>
  );
}

function EntryBox({ label, e, locked = false, onOpen }: { label: string; e: FinanceEntry; locked?: boolean; onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen} className="flex flex-1 flex-col rounded-xl border border-[#DDE0E6] px-4 py-3 text-left hover:bg-[#F7F8FB]">
      <span className="inline-flex items-center gap-1 text-[11.5px] font-bold text-[#5C636B]">
        {locked && <Lock className="h-3 w-3" />}
        {label}
      </span>
      <span className={`mt-1 text-[16px] font-bold tabular-nums ${e.amount < 0 ? 'text-[#B03A33]' : 'text-[#1B2A4E]'}`}>{fmtGhs(e.amount)}</span>
      <span className="text-[12.5px] text-[#363F48]">{ledgerName(e.ledgerId)} · {e.category} · {fmtDate(e.date)}</span>
    </button>
  );
}
