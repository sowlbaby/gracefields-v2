import { ReactNode, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, ClipboardList, FileText, FileWarning, History, Image, Lock, RotateCcw } from 'lucide-react';
import { useAuthRole } from '../../context/AuthRoleContext';
import { useFinance } from '../../context/FinanceContext';
import { CURRENT_WEEK, ExpenseCategory, FinanceEntry, IncomeCategory, fmtDate, fmtDateTime, fmtGhs, ledgerName, parseGhs, weekOf } from '../../data/financeData';
import { financeAccess } from './financeAccess';
import { AmountInput, FinanceDrawer, errorText, ghostButton, inputClass, labelClass, primaryButton, secondaryButton } from './financeForm';
import { EntryTypePill, MethodIcon, Restricted } from './financeUi';
import { useFinanceLists, useIndividualGiving } from '../../settings/useProcessRules';
import { useSettings } from '../../context/SettingsContext';
import { expenseSteps } from '../../settings/approvals';

export function EntryDrawer({ entry, onClose, onDone }: { entry: FinanceEntry | null; onClose: () => void; onDone: (msg: string) => void }) {
  const { income, expense } = useFinanceLists();
  const navigate = useNavigate();
  const { roleId, role } = useAuthRole();
  const access = financeAccess(roleId);
  const individual = useIndividualGiving();
  const { entries, audit, reversals, isLocked, reverseEntry, decideExpense, logAudit } = useFinance();
  const { state: settingsState } = useSettings();
  const [reversing, setReversing] = useState(false);
  const [reason, setReason] = useState('');
  const [tried, setTried] = useState(false);
  const [replace, setReplace] = useState(false);
  const [repAmount, setRepAmount] = useState('');
  const [repCategory, setRepCategory] = useState('');

  // Every view of a named gift by Treasury is logged.
  useEffect(() => {
    if (entry?.giverName && individual) logAudit('View individual giving', `${entry.giverName} · ${entry.category}`, role.personaName, { entryId: entry.id });
    setReversing(false);
    setReason('');
    setTried(false);
    setReplace(false);
    setRepAmount(entry ? (Math.abs(entry.amount) / 100).toFixed(2) : '');
    setRepCategory(entry?.category ?? '');
  }, [entry?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!entry) return null;
  const locked = isLocked(entry.ledgerId, entry.date);
  const pending = reversals.find((r) => r.entryId === entry.id && r.status === 'Pending');
  const canReverse = access?.recordLedger === entry.ledgerId && entry.status === 'Posted' && entry.type !== 'Transfer' && !entry.reversedBy && !entry.reversalOf && !pending;
  // Reversals in locked weeks still go to one approver.
  const approver = entry.ledgerId === 'hq' ? 'the General Overseer' : 'the Church Treasurer';
  const steps = entry.status === 'Pending approval' ? expenseSteps(settingsState, entry) : [];
  const nextStep = steps[entry.approvals?.length ?? 0];
  const canApproveExpense = entry.status === 'Pending approval' && !!nextStep?.people.includes(role.personaName);
  const linked = entries.find((e) => e.id === (entry.reversedBy ?? entry.reversalOf));
  const repPesewas = parseGhs(repAmount);
  const history = [
    { at: entry.recordedAt, by: entry.recordedBy, action: 'Create', detail: entry.source === 'Collection sheet' ? 'Posted from collection sheet' : entry.source === 'Bulk tithe' ? 'Posted in a tithe batch' : 'Recorded' },
    ...audit.filter((a) => a.entryId === entry.id && a.action !== 'Create').reverse(),
  ];

  const row = (k: string, v: ReactNode) => (
    <div className="flex items-start justify-between gap-4 border-t border-[#EEF1F6] py-2.5 first:border-0">
      <dt className="text-[12.5px] text-[#5C636B]">{k}</dt>
      <dd className="text-right text-[13px] font-semibold text-[#1B2A4E]">{v}</dd>
    </div>
  );
  const giver = entry.anonymous ? 'Anonymous' : entry.giverName ? (individual ? entry.giverName : <Restricted />) : entry.source === 'Collection sheet' ? 'Service collection' : '—';

  const submit = () => {
    setTried(true);
    if (reason.trim().length < 5 || (replace && !repPesewas)) return;
    const replacement = replace && repPesewas ? { amount: repPesewas, category: repCategory as IncomeCategory | ExpenseCategory } : undefined;
    const result = reverseEntry(entry.id, reason.trim(), role.personaName, replacement);
    onDone(result === 'reversed' ? 'Entry reversed' : `Reversal sent to ${approver}`);
    onClose();
  };

  return (
    <FinanceDrawer
      open
      onClose={onClose}
      title={`${entry.type} · ${fmtGhs(entry.amount)}`}
      subtitle={`${ledgerName(entry.ledgerId)} · ${fmtDate(entry.date)}`}
      footer={
        reversing ? (
          <>
            <button type="button" onClick={() => setReversing(false)} className={ghostButton}>Cancel</button>
            <button type="button" onClick={submit} className={primaryButton}>{locked ? 'Request reversal' : 'Reverse now'}</button>
          </>
        ) : canApproveExpense ? (
          <>
            <button
              type="button"
              onClick={() => {
                const err = decideExpense(entry.id, false, role.personaName);
                onDone(err || 'Expense rejected');
                if (!err) onClose();
              }}
              className={`${secondaryButton} !text-[#B03A33]`}
            >
              Reject
            </button>
            <button
              type="button"
              onClick={() => {
                const err = decideExpense(entry.id, true, role.personaName);
                onDone(err || (steps.length - (entry.approvals?.length ?? 0) > 1 ? `Approved. Now with ${steps[(entry.approvals?.length ?? 0) + 1].position}` : 'Expense approved and posted'));
                if (!err) onClose();
              }}
              className={primaryButton}
            >
              Approve
            </button>
          </>
        ) : canReverse ? (
          <button type="button" onClick={() => setReversing(true)} className={`${secondaryButton} inline-flex items-center gap-2`}>
            <RotateCcw className="h-4 w-4" />
            Reverse
          </button>
        ) : undefined
      }
    >
      <div className="flex flex-wrap gap-2">
        <EntryTypePill e={entry} />
        <span className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${entry.status === 'Posted' ? 'bg-[#EEF1F6] text-[#2B4373]' : entry.status === 'Reversed' || entry.status === 'Rejected' ? 'bg-[#ECEEF2] text-[#5C636B] line-through' : 'bg-[#F0A23B]/15 text-[#8A5A12]'}`}>{entry.status === 'Pending approval' ? 'Awaiting approval' : entry.status}</span>
        {locked && (
          <span className="inline-flex items-center gap-1 rounded-full bg-[#ECEEF2] px-2.5 py-0.5 text-[11.5px] font-bold text-[#5C636B]">
            <Lock className="h-3 w-3" />
            Week {weekOf(entry.date)} locked
          </span>
        )}
      </div>

      {pending && (
        <p className="flex items-start gap-2 rounded-xl bg-[#F0A23B]/12 px-3.5 py-2.5 text-[12.5px] font-semibold text-[#8A5A12]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          Reversal requested by {pending.requestedBy}: "{pending.reason}". Waiting for {approver}.
        </p>
      )}

      {entry.status === 'Pending approval' && (
        <p className="flex items-start gap-2 rounded-xl bg-[#F0A23B]/12 px-3.5 py-2.5 text-[12.5px] font-semibold text-[#8A5A12]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          Over the {entry.ledgerId === 'hq' ? 'HQ' : 'branch'} limit. Not counted until every step approves it.
        </p>
      )}
      {steps.length > 0 && (
        <ol className="space-y-1.5" aria-label="Approval steps">
          {steps.map((st, i) => {
            const done = entry.approvals?.[i];
            const now = i === (entry.approvals?.length ?? 0);
            return (
              <li key={st.position + i} className={`flex items-start justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-[12.5px] ${now ? 'border-[#F0A23B]/50 bg-[#FFF8EC]' : 'border-[#E1E5EC]'}`}>
                <span>
                  <span className="font-bold text-[#1B2A4E]">{i + 1}. {st.position}</span>
                  <span className="block text-[#5C636B]">{done ? `Approved by ${done.by}` : st.blocked ?? st.people.join(' or ')}</span>
                </span>
                <span className={`shrink-0 font-bold ${done ? 'text-[#246E4C]' : now ? 'text-[#8A5A12]' : 'text-[#8A919A]'}`}>{done ? 'Done' : now ? 'Waiting' : 'Next'}</span>
              </li>
            );
          })}
        </ol>
      )}

      {linked && (
        <p className="flex items-start gap-2 rounded-xl bg-[#2B4373]/8 px-3.5 py-2.5 text-[12.5px] font-semibold text-[#2B4373]">
          <RotateCcw className="mt-0.5 h-4 w-4 shrink-0" />
          {entry.reversalOf ? `Reverses ${fmtGhs(linked.amount)} from ${fmtDate(linked.date)} (week ${weekOf(linked.date)}).` : `Reversed by ${fmtGhs(linked.amount)} posted ${fmtDate(linked.date)} (week ${weekOf(linked.date)}).`}
        </p>
      )}

      {reversing && (
        <div className="rounded-2xl border border-[#DDE0E6] p-4">
          <label htmlFor="rev-reason" className={labelClass}>Reason for reversal</label>
          <textarea id="rev-reason" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} className={`${inputClass} h-auto py-2.5`} placeholder="e.g. Tithe posted twice for the same giver" />
          {errorText(tried && reason.trim().length < 5 && 'Give a reason (at least 5 characters)')}
          <p className="mt-2 text-[12px] text-[#5C636B]">
            {locked
              ? `Week ${weekOf(entry.date)} is locked. ${approver[0].toUpperCase()}${approver.slice(1)} must approve; the reversal then posts in the current open week.`
              : 'This week is still open, so the entry is reversed at once. Both stay visible in the audit trail.'}
          </p>
          <label className="mt-3 flex items-center gap-2 text-[12.5px] font-semibold text-[#1B2A4E]">
            <input type="checkbox" checked={replace} onChange={(e) => setReplace(e.target.checked)} className="h-4 w-4 accent-[#2B4373]" />
            Post a corrected entry {locked ? `in week ${CURRENT_WEEK}` : 'today'}
          </label>
          {replace && (
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="rep-amount" className={labelClass}>Correct amount</label>
                <AmountInput id="rep-amount" value={repAmount} onChange={setRepAmount} />
                {errorText(tried && !repPesewas && 'Enter the correct amount')}
              </div>
              <div>
                <label htmlFor="rep-cat" className={labelClass}>Category</label>
                <select id="rep-cat" value={repCategory} onChange={(e) => setRepCategory(e.target.value)} className={inputClass}>
                  {[...new Set([...(entry.type === 'Income' ? income : expense), entry.category])].map((c) => <option key={c}>{c}</option>)}
                </select>
              </div>
            </div>
          )}
        </div>
      )}

      <dl>
        {row('Category', entry.category)}
        {row('Method', <span className="inline-flex items-center gap-1.5"><MethodIcon method={entry.method} />{entry.method}{entry.network ? ` · ${entry.network}` : ''}</span>)}
        {entry.type === 'Income' ? row('Giver', giver) : row(entry.type === 'Transfer' ? (entry.direction === 'in' ? 'From' : 'To') : 'Payee', entry.payee ?? '—')}
        {entry.type === 'Expense' && entry.description && row('Description', entry.description)}
        {entry.type === 'Expense' && row('Department', entry.department ?? 'General')}
        {entry.service && row('Service', entry.service)}
        {row('Reference', <span className="tabular-nums">{entry.reference ?? '—'}</span>)}
        {entry.note && row('Note', entry.note)}
        {row('Recorded by', `${entry.recordedBy} · ${fmtDateTime(entry.recordedAt)}`)}
      </dl>

      {entry.sheetId && (
        <button type="button" onClick={() => navigate(`/finance/collections/${entry.sheetId}`)} className="inline-flex items-center gap-2 text-[12.5px] font-bold text-[#2B4373] hover:underline">
          <ClipboardList className="h-4 w-4" />
          Open the collection sheet
        </button>
      )}

      <div>
        <p className={labelClass}>Attachment</p>
        {entry.attachment ? (
          <div className="overflow-hidden rounded-2xl border border-[#DDE0E6]">
            <div className="flex h-40 items-center justify-center bg-[#F7F8FB] text-[#8A919A]">
              {entry.attachment.kind === 'image' ? <Image className="h-10 w-10" /> : <FileText className="h-10 w-10" />}
            </div>
            <div className="flex items-center justify-between px-3.5 py-2.5 text-[12.5px]">
              <span className="truncate font-semibold text-[#1B2A4E]">{entry.attachment.name}</span>
              <span className="text-[#8A919A]">{entry.attachment.sizeKb} KB</span>
            </div>
          </div>
        ) : entry.type === 'Expense' ? (
          <p className="flex items-center gap-2 rounded-xl bg-[#E5534B]/8 px-3.5 py-2.5 text-[12.5px] font-semibold text-[#B03A33]">
            <FileWarning className="h-4 w-4" />
            Missing receipt
          </p>
        ) : (
          <p className="text-[12.5px] text-[#5C636B]">None</p>
        )}
      </div>

      <div>
        <p className={`${labelClass} flex items-center gap-1.5`}><History className="h-4 w-4" />Audit history</p>
        <ol className="space-y-2.5 border-l-2 border-[#EEF1F6] pl-4">
          {history.map((h, i) => (
            <li key={i} className="text-[12.5px]">
              <p className="font-semibold text-[#1B2A4E]">{h.action}{h.detail ? ` · ${h.detail}` : ''}</p>
              <p className="text-[#8A919A]">{h.by} · {fmtDateTime(h.at)}</p>
            </li>
          ))}
        </ol>
      </div>
    </FinanceDrawer>
  );
}
