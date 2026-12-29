import { ReactNode, useMemo, useState } from 'react';
import { AlertTriangle, ExternalLink, Plus, Trash2 } from 'lucide-react';
import { FinanceDrawer, errorText, ghostButton, inputClass, labelClass, primaryButton, secondaryButton } from '../../components/finance/financeForm';
import { useFinance } from '../../context/FinanceContext';
import { DEMO_TODAY, fmtDate, fmtGhs, ledgerName, parseGhs } from '../../data/financeData';
import { OverPledge, addMonth, ageDays, askDetails, confirm, correctItems, isOwn, linkToIncome, matchesFor, notConfirm, openPledges, proofLink } from '../../ledger/rules';
import { statementFor, statementMatches } from '../../ledger/statement';
import { nowAt, proofUrl } from '../../ledger/store';
import { Actor, GivingState, METHOD_WORDS, PURPOSE_WORDS, PaymentSubmission, Purpose, SubmissionItem } from '../../ledger/types';
import { useLedger } from '../../ledger/useLedger';
import { forWords, monthName, monthShort } from '../../ledger/view';

export const STATUS_PILL: Record<string, string> = {
  Waiting: 'bg-[#F0A23B]/15 text-[#8A5A12]',
  'Need more details': 'bg-[#F0A23B]/15 text-[#8A5A12]',
  Confirmed: 'bg-[#3BA776]/12 text-[#2C7D58]',
  'Not confirmed': 'bg-[#B03A33]/10 text-[#B03A33]',
  Cancelled: 'bg-[#EEF1F6] text-[#5C636B]',
  Reversed: 'bg-[#EEF1F6] text-[#5C636B]',
};
export const Pill = ({ status }: { status: string }) => <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${STATUS_PILL[status] ?? STATUS_PILL.Cancelled}`}>{status}</span>;
export const purposesOf = (items: SubmissionItem[]) => [...new Set(items.map((i) => PURPOSE_WORDS[i.purpose]))].join(' + ');

const PURPOSES: Purpose[] = ['tithe', 'welfare', 'pledge'];
const THIS_MONTH = DEMO_TODAY.slice(0, 7);
const MONTHS = Array.from({ length: 18 }, (_, i) => addMonth(THIS_MONTH, 5 - i));

export function Row({ k, v }: { k: string; v: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-t border-[#EEF1F6] py-2.5 first:border-0">
      <dt className="text-[12.5px] text-[#5C636B]">{k}</dt>
      <dd className="min-w-0 text-right text-[13px] font-semibold text-[#1B2A4E] [overflow-wrap:anywhere]">{v}</dd>
    </div>
  );
}

/** Draft rows for the split editor: amounts as typed. */
export interface Draft {
  purpose: Purpose;
  amount: string;
  month: string;
  months: string[];
  pledgeId: string;
}
export const toDraft = (i: SubmissionItem): Draft => ({ purpose: i.purpose, amount: (i.amount / 100).toFixed(2), month: i.month ?? THIS_MONTH, months: i.months ?? [], pledgeId: i.pledgeId ?? '' });
export const fromDraft = (d: Draft): SubmissionItem => ({ purpose: d.purpose, amount: parseGhs(d.amount) ?? 0, ...(d.purpose === 'tithe' ? { month: d.month } : d.purpose === 'welfare' ? { months: [...d.months].sort() } : { pledgeId: d.pledgeId }) });
export const blankDraft = (): Draft => ({ purpose: 'tithe', amount: '', month: THIS_MONTH, months: [THIS_MONTH], pledgeId: '' });

/** Purpose, amount and month(s) or pledge for each part of a payment. */
export function ItemsEditor({ value, onChange, memberId, state }: { value: Draft[]; onChange: (v: Draft[]) => void; memberId: string; state: GivingState }) {
  const { pledges, campaigns } = useFinance();
  const mine = useMemo(() => openPledges(state, memberId, { pledges }), [state, memberId, pledges]);
  const set = (i: number, p: Partial<Draft>) => onChange(value.map((d, n) => (n === i ? { ...d, ...p } : d)));
  return (
    <div className="space-y-3" data-items-editor>
      {value.map((d, i) => (
        <div key={i} className="rounded-2xl border border-[#DDE0E6] p-3">
          <div className="grid grid-cols-[1fr_120px_auto] items-end gap-2">
            <div>
              <label className={labelClass} htmlFor={`it-p-${i}`}>For</label>
              <select id={`it-p-${i}`} value={d.purpose} onChange={(e) => set(i, { purpose: e.target.value as Purpose })} className={inputClass}>
                {PURPOSES.map((p) => <option key={p} value={p}>{PURPOSE_WORDS[p]}</option>)}
              </select>
            </div>
            <div>
              <label className={labelClass} htmlFor={`it-a-${i}`}>GHS</label>
              <input id={`it-a-${i}`} inputMode="decimal" value={d.amount} onChange={(e) => set(i, { amount: e.target.value })} className={`${inputClass} tabular-nums`} data-item-amount />
            </div>
            <button type="button" aria-label="Remove part" disabled={value.length === 1} onClick={() => onChange(value.filter((_, n) => n !== i))} className={`${ghostButton} flex w-11 items-center justify-center px-0 disabled:opacity-40`}>
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
          {d.purpose === 'tithe' && (
            <select aria-label="Tithe month" value={d.month} onChange={(e) => set(i, { month: e.target.value })} className={`${inputClass} mt-2`}>
              {MONTHS.map((m) => <option key={m} value={m}>{monthName(m)}</option>)}
            </select>
          )}
          {d.purpose === 'welfare' && (
            <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Welfare months">
              {[...MONTHS].reverse().map((m) => {
                const on = d.months.includes(m);
                return (
                  <button key={m} type="button" aria-pressed={on} onClick={() => set(i, { months: on ? d.months.filter((x) => x !== m) : [...d.months, m] })} className={`h-8 rounded-full px-2.5 text-[12px] font-bold ${on ? 'bg-[#1B2A4E] text-white' : 'border border-[#DDE0E6] text-[#1B2A4E]'}`}>
                    {monthShort(m)}
                  </button>
                );
              })}
            </div>
          )}
          {d.purpose === 'pledge' && (
            <select aria-label="Pledge" value={d.pledgeId} onChange={(e) => set(i, { pledgeId: e.target.value })} className={`${inputClass} mt-2`}>
              <option value="">Choose the pledge</option>
              {mine.map((p) => <option key={p.id} value={p.id}>{forWords({ purpose: 'pledge', pledgeId: p.id }, pledges, campaigns)}</option>)}
            </select>
          )}
        </div>
      ))}
      <button type="button" onClick={() => onChange([...value, { ...blankDraft(), amount: '' }])} className={`${secondaryButton} inline-flex items-center gap-1.5`}>
        <Plus className="h-4 w-4" />
        Add a part
      </button>
    </div>
  );
}

type Mode = 'view' | 'ask' | 'reject' | 'edit' | 'over';

/**
 * B1 side drawer: details, screenshot, split, possible matches from the statement and from income already entered,
 * then Confirm, Ask for details or Not confirmed. Finance can correct the split first; the member is told.
 */
export function SubmissionDrawer({ sub, actor, onClose, onDone }: { sub: PaymentSubmission; actor: Actor; onClose: () => void; onDone: (msg: string) => void }) {
  const { entries, pledges, campaigns, sheets } = useFinance();
  const { state, ctx, run, read } = useLedger();
  const [mode, setMode] = useState<Mode>('view');
  const [text, setText] = useState('');
  const [drafts, setDrafts] = useState<Draft[]>(() => sub.items.map(toDraft));
  const [error, setError] = useState('');
  const [proofNote, setProofNote] = useState('');
  const live = sub.status === 'Waiting' || sub.status === 'Need more details';
  const own = isOwn(state, actor, sub.memberId, sub.memberName);
  const lines = useMemo(() => statementFor(sub, entries, state), [sub, entries, state]);
  const { exact, near } = statementMatches(sub, lines);
  const income = matchesFor(state, sub, ctx());
  const cash = sub.method === 'cash' ? sheets.filter((x) => x.ledgerId === sub.branchId && x.date === sub.datePaid) : [];
  const age = ageDays(sub, DEMO_TODAY);

  const after = (r: { ok: boolean; why?: string; code?: string }, msg: string) => {
    if (!r.ok) {
      if (r.code === 'over-pledge') return setMode('over');
      return setError(r.why ?? '');
    }
    onDone(msg);
    onClose();
  };
  const doConfirm = (overPledge?: OverPledge) => after(run(confirm(read(), sub.id, actor, ctx(), nowAt(), { overPledge })), `Confirmed · ${sub.memberName} · ${fmtGhs(sub.total)}`);
  const openProof = () => {
    const r = run(proofLink(read(), actor, sub.id, ctx(), nowAt()));
    if (!r.ok) return setProofNote(r.why);
    const url = sub.proof && proofUrl(sub.proof.id);
    if (url) window.open(url, '_blank', 'noopener');
    else setProofNote('The file is held privately. It opens from the server once it exists.');
  };
  const saveSplit = () => {
    const r = run(correctItems(read(), sub.id, drafts.map(fromDraft), actor, ctx(), nowAt(), text.trim() || undefined));
    if (!r.ok) return setError(r.why);
    setError('');
    setText('');
    setMode('view');
  };
  const current = read().submissions.find((x) => x.id === sub.id) ?? sub;

  const footer = !live ? (
    <button type="button" onClick={onClose} className={secondaryButton}>Close</button>
  ) : mode === 'ask' || mode === 'reject' ? (
    <>
      <button type="button" onClick={() => setMode('view')} className={ghostButton}>Back</button>
      <button
        type="button"
        onClick={() => (mode === 'ask' ? after(run(askDetails(read(), sub.id, text, actor, nowAt())), 'Asked the member for details') : after(run(notConfirm(read(), sub.id, text, actor, nowAt())), 'Marked not confirmed'))}
        className={primaryButton}
        data-sub-send
      >
        {mode === 'ask' ? 'Send question' : 'Not confirmed'}
      </button>
    </>
  ) : mode === 'edit' ? (
    <>
      <button type="button" onClick={() => setMode('view')} className={ghostButton}>Cancel</button>
      <button type="button" onClick={saveSplit} className={primaryButton} data-sub-save-split>Save the change</button>
    </>
  ) : mode === 'over' ? (
    <>
      <button type="button" onClick={() => setMode('edit')} className={ghostButton}>Change the split</button>
      <button type="button" onClick={() => doConfirm('extra')} className={secondaryButton} data-sub-over="extra">Extra giving to the project</button>
      <button type="button" onClick={() => doConfirm('raise')} className={primaryButton} data-sub-over="raise">Raise the pledge</button>
    </>
  ) : (
    <>
      <button type="button" onClick={() => { setText(''); setMode('reject'); }} className={ghostButton} data-sub-reject>Not confirmed</button>
      <button type="button" onClick={() => { setText(''); setMode('ask'); }} className={secondaryButton} data-sub-ask>Ask for details</button>
      <button type="button" disabled={own} title={own ? 'In your own name: someone else confirms it' : undefined} onClick={() => doConfirm()} className={primaryButton} data-sub-confirm>Confirm</button>
    </>
  );

  return (
    <FinanceDrawer open title={`${sub.memberName} · ${fmtGhs(sub.total)}`} subtitle={<span className="inline-flex items-center gap-2"><Pill status={current.status} /> Logged {fmtDate(sub.createdAt.slice(0, 10))}{age > 0 ? ` · ${age} ${age === 1 ? 'day' : 'days'} ago` : ''}</span>} onClose={onClose} footer={footer} width="max-w-[600px]">
      <div className="space-y-5" data-sub-drawer={sub.id}>
        {own && live && (
          <p className="flex items-start gap-2 rounded-xl bg-[#F0A23B]/12 px-3 py-2 text-[12.5px] font-semibold text-[#8A5A12]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            This payment is in your own name. Another treasurer must confirm it.
          </p>
        )}
        <dl>
          <Row k="Paid by" v={METHOD_WORDS[sub.method]} />
          <Row k="Date paid" v={fmtDate(sub.datePaid)} />
          <Row k="Paid to" v={ledgerName(sub.branchId)} />
          {sub.reference && <Row k="Reference" v={<span className="tabular-nums">{sub.reference}</span>} />}
          {sub.senderName && <Row k="Sender" v={sub.senderName} />}
          {sub.service && <Row k="Service" v={sub.service} />}
          {sub.receivedBy && <Row k="Received by" v={sub.receivedBy} />}
          {sub.envelope && <Row k="Envelope or receipt" v={sub.envelope} />}
          {sub.loggedBy !== sub.memberName && <Row k="Logged by" v={sub.loggedBy} />}
          <Row
            k="Screenshot"
            v={
              sub.proof ? (
                <button type="button" onClick={openProof} className="inline-flex items-center gap-1 font-bold text-[#2B4373] underline" data-sub-proof>
                  {sub.proof.name}
                  <ExternalLink className="h-3.5 w-3.5" />
                </button>
              ) : (
                'None'
              )
            }
          />
        </dl>
        {proofNote && <p className="text-[12px] text-[#5C636B]">{proofNote}</p>}

        <section>
          <div className="flex items-center justify-between">
            <h4 className="text-[13px] font-bold text-[#1B2A4E]">Split</h4>
            {live && mode === 'view' && (
              <button type="button" onClick={() => { setDrafts(current.items.map(toDraft)); setMode('edit'); }} className="text-[12.5px] font-bold text-[#2B4373] underline" data-sub-edit>
                Change
              </button>
            )}
          </div>
          {mode === 'edit' ? (
            <div className="mt-2 space-y-3">
              <ItemsEditor value={drafts} onChange={setDrafts} memberId={sub.memberId} state={state} />
              <p className="text-[12px] text-[#5C636B]">The parts must add up to {fmtGhs(sub.total)}. The member sees what changed.</p>
              <div>
                <label htmlFor="sub-note" className={labelClass}>Message to the member <span className="font-medium text-[#8A919A]">(optional)</span></label>
                <input id="sub-note" value={text} onChange={(e) => setText(e.target.value)} className={inputClass} placeholder="For example: GHS 50 moved to welfare for December" />
              </div>
            </div>
          ) : (
            <dl className="mt-1">
              {current.items.map((i, n) => <Row key={n} k={PURPOSE_WORDS[i.purpose]} v={`${fmtGhs(i.amount)} · ${forWords(i, pledges, campaigns)}`} />)}
            </dl>
          )}
          {current.originalItems && <p className="mt-2 text-[12px] text-[#5C636B]">Member sent: {current.originalItems.map((i) => `${PURPOSE_WORDS[i.purpose]} ${fmtGhs(i.amount)}`).join(', ')}</p>}
        </section>

        {mode === 'over' && (
          <p className="rounded-xl bg-[#E8ECF5] px-3 py-2 text-[12.5px] font-semibold text-[#1B2A4E]">This pays more than the member pledged. Raise the pledge, record the extra as giving to the project, or change the split.</p>
        )}

        {live && (
          <section data-sub-matches>
            <h4 className="text-[13px] font-bold text-[#1B2A4E]">Possible matches</h4>
            {sub.method === 'cash' ? (
              <p className="mt-1 text-[12.5px] text-[#5C636B]" data-sub-cash>
                Cash is checked against the service cash count.{' '}
                {cash.length ? cash.map((c) => `${c.service} on ${fmtDate(c.date)}: ${c.status}`).join('; ') : `No cash count for ${ledgerName(sub.branchId)} on ${fmtDate(sub.datePaid)}.`}
              </p>
            ) : (
              <ul className="mt-1 space-y-1.5 text-[12.5px]">
                {exact.map((l) => <li key={l.id} className="rounded-xl bg-[#3BA776]/10 px-3 py-2 font-semibold text-[#2C7D58]" data-sub-exact>Statement: {fmtDate(l.date)} · {l.reference} · {fmtGhs(l.amount)} · amount and reference match</li>)}
                {near.map((l) => <li key={l.id} className="rounded-xl bg-[#F7F8FB] px-3 py-2 text-[#363F48]">Statement: {fmtDate(l.date)} · {l.reference} · {fmtGhs(l.amount)} · {l.description}</li>)}
                {!exact.length && !near.length && <li className="text-[#5C636B]">Nothing on the {METHOD_WORDS[sub.method].toLowerCase()} statement for {fmtGhs(sub.total)} yet.</li>}
              </ul>
            )}
            {income.length > 0 && (
              <ul className="mt-2 space-y-1.5 text-[12.5px]">
                {income.map((e) => (
                  <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#F0A23B]/10 px-3 py-2 text-[#363F48]" data-sub-income>
                    <span>Already entered by finance: {e.category} · {fmtGhs(e.amount)} · {fmtDate(e.date)} · {e.method}{e.reference ? ` · ${e.reference}` : ''}</span>
                    <button type="button" disabled={own} onClick={() => after(run(linkToIncome(read(), sub.id, e.id, actor, ctx(), nowAt())), 'Linked to the payment already entered')} className={secondaryButton} data-sub-link>
                      Link, do not add again
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {(mode === 'ask' || mode === 'reject') && (
          <div>
            <label htmlFor="sub-text" className={labelClass}>{mode === 'ask' ? 'What do you need from the member?' : 'Reason the member will see'}</label>
            <textarea id="sub-text" rows={3} value={text} onChange={(e) => setText(e.target.value)} className={`${inputClass} h-auto py-2.5`} placeholder={mode === 'ask' ? 'For example: please add the screenshot of the transfer' : 'For example: no payment with this reference reached the church account'} data-sub-text />
          </div>
        )}
        {errorText(error)}

        <section>
          <h4 className="text-[13px] font-bold text-[#1B2A4E]">History</h4>
          <ol className="mt-1 space-y-1 text-[12.5px] text-[#5C636B]">
            {current.history.map((h, i) => (
              <li key={i}>
                <span className="font-semibold text-[#1B2A4E]">{h.action}</span> · {h.by} · {fmtDate(h.at.slice(0, 10))}
                {h.message ? <span className="block text-[#363F48]">“{h.message}”</span> : null}
              </li>
            ))}
          </ol>
        </section>
      </div>
    </FinanceDrawer>
  );
}

