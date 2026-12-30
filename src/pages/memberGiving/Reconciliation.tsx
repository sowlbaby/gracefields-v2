import { ReactNode, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, FileQuestion, Info, Link2, SearchCheck, Unlink } from 'lucide-react';
import { FinanceToast } from '../../components/finance/FinanceRecordActions';
import { FinanceDrawer, errorText, ghostButton, inputClass, labelClass, primaryButton, secondaryButton } from '../../components/finance/financeForm';
import { FinCard, KpiTile, useToast } from '../../components/finance/financeUi';
import { useFinance } from '../../context/FinanceContext';
import { ACCOUNTS, Account, DEMO_TODAY, LEDGERS, LedgerId, fmtDate, fmtGhs, ledgerName } from '../../data/financeData';
import { leaveUnidentified } from '../../ledger/rules';
import { RecResult, reconcileGiving } from '../../ledger/statement';
import { nowAt } from '../../ledger/store';
import { Actor, METHOD_WORDS, PayMethod, PaymentSubmission } from '../../ledger/types';
import { useLedger } from '../../ledger/useLedger';
import { monthName } from '../../ledger/view';
import { AddPayment, LineToLink, Member, useDirectory } from './MemberLedgers';
import { SubmissionDrawer } from './parts';

type Show = 'possible' | 'unlogged' | 'missing' | 'matched';
const MONTHS = [0, 1, 2].map((n) => {
  const d = new Date(`${DEMO_TODAY.slice(0, 7)}-15T12:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() - n);
  return d.toISOString().slice(0, 7);
});
const METHOD_OF: Record<Account['kind'], PayMethod> = { 'MoMo wallet': 'momo', 'POS merchant': 'card', 'Bank account': 'bank' };

/**
 * B6: each account's statement for the month against what members logged. Matching is by reference first,
 * then amount, date and sender. Nothing is confirmed here: a possible match opens the payment for a person
 * to check. Cash is confirmed against the service cash count, not a statement.
 */
export function Reconciliation({ actor }: { actor: Actor }) {
  const navigate = useNavigate();
  const { entries } = useFinance();
  const { state, run, read } = useLedger();
  const [toast, showToast] = useToast();
  const [branch, setBranch] = useState<LedgerId>(actor.branchId ?? 'ahodwo');
  const [kind, setKind] = useState<Account['kind']>('MoMo wallet');
  const [month, setMonth] = useState(MONTHS[0]);
  const [show, setShow] = useState<Show>('possible');
  const [checking, setChecking] = useState<PaymentSubmission | null>(null);
  const [linking, setLinking] = useState<LineToLink | null>(null);
  const [leaving, setLeaving] = useState<{ key: string; label: string } | null>(null);
  const account = ACCOUNTS.find((a) => a.ledgerId === branch && a.kind === kind)!;
  const results = useMemo(() => reconcileGiving(account, month, entries, state), [account, month, entries, state]);
  const of = <K extends RecResult['kind']>(k: K) => results.filter((r): r is Extract<RecResult, { kind: K }> => r.kind === k);
  const open = of('unlogged').filter((r) => !r.note);
  const counts: Record<Show, number> = { possible: of('possible').length, unlogged: open.length, missing: of('missing').length, matched: of('matched').length };
  const tile = (id: Show, icon: ReactNode, label: string) => (
    <button type="button" onClick={() => setShow(id)} aria-pressed={show === id} className={`rounded-2xl text-left ${show === id ? 'ring-2 ring-[#1B2A4E]' : ''}`} data-rc-count={id}>
      <KpiTile icon={icon} value={String(counts[id])} label={label} />
    </button>
  );

  return (
    <div className="space-y-6" data-rc>
      <div className="flex flex-wrap gap-2">
        {actor.role === 'hq-finance' && (
          <select aria-label="Branch" value={branch} onChange={(e) => setBranch(e.target.value as LedgerId)} className={`${inputClass} h-10 w-auto!`} data-rc-branch>
            {LEDGERS.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
        )}
        <select aria-label="Account" value={kind} onChange={(e) => setKind(e.target.value as Account['kind'])} className={`${inputClass} h-10 w-auto!`} data-rc-account>
          {(['MoMo wallet', 'POS merchant', 'Bank account'] as const).map((k) => {
            const a = ACCOUNTS.find((x) => x.ledgerId === branch && x.kind === k)!;
            return <option key={k} value={k}>{a.name} {a.masked}</option>;
          })}
        </select>
        <select aria-label="Month" value={month} onChange={(e) => setMonth(e.target.value)} className={`${inputClass} h-10 w-auto!`} data-rc-month>
          {MONTHS.map((m) => <option key={m} value={m}>{monthName(m)}</option>)}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {tile('possible', <SearchCheck />, 'Possible matches to check')}
        {tile('unlogged', <FileQuestion />, 'On statement but not logged')}
        {tile('missing', <Unlink />, 'Logged but not on statement')}
        {tile('matched', <CheckCircle2 />, 'Matched')}
      </div>

      <FinCard
        title={show === 'possible' ? 'Possible matches' : show === 'unlogged' ? 'On statement but not logged' : show === 'missing' ? 'Logged but not on statement' : 'Matched'}
        action={<button type="button" onClick={() => navigate('/finance/reconcile')} className={secondaryButton}>Import a statement</button>}
      >
        <p className="mb-4 text-[12.5px] text-[#5C636B]">
          {show === 'possible'
            ? 'Same amount and close dates, but the reference differs. Open each one, check it with the statement, then confirm or ask the member.'
            : show === 'unlogged'
              ? 'Money in the account that no member logged. Link it to the member it came from, or leave it as unidentified.'
              : show === 'missing'
                ? 'A member logged it, but it is not on this statement yet. It may arrive later, or need a question to the member.'
                : 'Found on the statement by reference: logged by a member, or already in the books.'}
        </p>
        {show === 'possible' && <Table empty="Nothing to check." rows={of('possible').map((r) => ({ id: r.line.id, date: r.line.date, what: r.line.description, ref: r.line.reference, amount: r.line.amount, extra: <span><span className="font-semibold text-[#1B2A4E]">{r.sub.memberName}</span> logged {r.sub.reference ?? 'no reference'} · {r.why}</span>, act: <button type="button" onClick={() => setChecking(r.sub)} className={secondaryButton} data-rc-check>Check</button> }))} />}
        {show === 'unlogged' && (
          <Table
            empty="Every line is accounted for."
            rows={of('unlogged').map((r) => ({
              id: r.key,
              date: r.line.date,
              what: r.line.description,
              ref: r.line.reference,
              amount: r.line.amount,
              extra: r.note ? <span className="font-semibold text-[#1B2A4E]">{r.note.status === 'linked' ? `Linked by ${r.note.by}` : `Left unidentified by ${r.note.by}`}{r.note.note ? ` · ${r.note.note}` : ''}</span> : undefined,
              act: !r.note && (
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setLinking({ key: r.key, date: r.line.date, amount: r.line.amount, reference: r.line.reference, method: METHOD_OF[kind], branch })} className={`${secondaryButton} inline-flex items-center gap-1.5`} data-rc-link><Link2 className="h-4 w-4" />Link</button>
                  <button type="button" onClick={() => setLeaving({ key: r.key, label: `${fmtGhs(r.line.amount)} on ${fmtDate(r.line.date)}` })} className={ghostButton} data-rc-leave>Leave</button>
                </div>
              ),
            }))}
          />
        )}
        {show === 'missing' && <Table empty="Everything members logged is on the statement." rows={of('missing').map((r) => ({ id: r.sub.id, date: r.sub.datePaid, what: `${r.sub.memberName} · ${METHOD_WORDS[r.sub.method]}`, ref: r.sub.reference ?? '—', amount: r.sub.total, act: <button type="button" onClick={() => setChecking(r.sub)} className={secondaryButton} data-rc-open>Open</button> }))} />}
        {show === 'matched' && <Table empty="Nothing matched yet." rows={of('matched').map((r) => ({ id: r.line.id, date: r.line.date, what: r.line.description, ref: r.line.reference, amount: r.line.amount, extra: <span>{r.sub ? `Logged by ${r.sub.memberName} · ${r.sub.status === 'Confirmed' ? 'confirmed' : 'waiting to confirm'}` : 'Already in the books'}</span> }))} />}
      </FinCard>

      <p className="flex items-start gap-2 rounded-2xl bg-[#E8ECF5] px-4 py-3 text-[12.5px] font-semibold text-[#1B2A4E]">
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        Cash is not on a statement. Cash payments are confirmed against the service cash count on the collection sheet.
      </p>

      {checking && <SubmissionDrawer key={checking.id} sub={checking} actor={actor} onClose={() => setChecking(null)} onDone={showToast} />}
      {linking && <LinkDrawer actor={actor} line={linking} onClose={() => setLinking(null)} onDone={showToast} />}
      {leaving && (
        <LeaveDrawer
          label={leaving.label}
          onClose={() => setLeaving(null)}
          onSave={(note) => {
            const r = run(leaveUnidentified(read(), leaving.key, branch, actor, nowAt(), note));
            if (!r.ok) return r.why;
            showToast('Left as unidentified');
            setLeaving(null);
            return '';
          }}
        />
      )}
      <FinanceToast message={toast} />
    </div>
  );
}

function Table({ rows, empty }: { rows: { id: string; date: string; what: string; ref: string; amount: number; extra?: ReactNode; act?: ReactNode }[]; empty: string }) {
  if (!rows.length) return <p className="py-6 text-center text-[13px] text-[#5C636B]">{empty}</p>;
  return (
    <div className="-mx-6 overflow-x-auto">
      <table className="w-full min-w-[760px] text-[13px]" data-rc-table>
        <thead>
          <tr className="border-b border-[#EEF1F6] text-left text-[11.5px] font-bold uppercase tracking-wide text-[#8A919A]">
            <th className="py-2 pl-6 pr-3">Date</th>
            <th className="py-2 pr-3">Details</th>
            <th className="py-2 pr-3">Reference</th>
            <th className="py-2 pr-3 text-right">Amount</th>
            <th className="py-2 pr-6" />
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className="border-b border-[#EEF1F6] align-top last:border-0" data-rc-row>
              <td className="whitespace-nowrap py-3 pl-6 pr-3 text-[#363F48]">{fmtDate(r.date)}</td>
              <td className="py-3 pr-3">
                <span className="block font-semibold text-[#1B2A4E]">{r.what}</span>
                {r.extra && <span className="mt-0.5 block text-[12px] text-[#5C636B]">{r.extra}</span>}
              </td>
              <td className="py-3 pr-3 font-mono text-[12px] text-[#363F48]">{r.ref}</td>
              <td className="py-3 pr-3 text-right font-bold tabular-nums text-[#1B2A4E]">{fmtGhs(r.amount)}</td>
              <td className="py-3 pr-6 text-right">{r.act}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Choose the member, then record the line for them with Add a payment (amount, date and reference fixed). */
function LinkDrawer({ actor, line, onClose, onDone }: { actor: Actor; line: LineToLink; onClose: () => void; onDone: (m: string) => void }) {
  const directory = useDirectory();
  const [query, setQuery] = useState('');
  const [member, setMember] = useState<Member | null>(null);
  if (member) return <AddPayment actor={actor} member={member} line={line} onClose={onClose} onDone={onDone} />;
  const q = query.trim().toLowerCase();
  const found = q.length >= 2 ? directory.filter((m) => m.name.toLowerCase().includes(q) || m.membershipNo.toLowerCase().includes(q) || m.phone.replace(/\s/g, '').includes(q.replace(/\s/g, ''))).slice(0, 8) : [];
  return (
    <FinanceDrawer open title="Link to member" subtitle={`${fmtGhs(line.amount)} on ${fmtDate(line.date)} · ${ledgerName(line.branch)}`} onClose={onClose} footer={<button type="button" onClick={onClose} className={ghostButton}>Cancel</button>}>
      <label htmlFor="rc-find" className={labelClass}>Who sent it?</label>
      <input id="rc-find" autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Name, membership number or phone" className={inputClass} data-rc-find />
      <ul className="mt-3 divide-y divide-[#EEF1F6]">
        {found.map((m) => (
          <li key={m.id}>
            <button type="button" onClick={() => setMember(m)} className="flex w-full items-center justify-between gap-3 py-3 text-left hover:bg-[#F7F8FB]" data-rc-pick={m.id}>
              <span className="font-semibold text-[#1B2A4E]">{m.name}</span>
              <span className="text-[12px] text-[#5C636B]">{[m.membershipNo, m.branch && ledgerName(m.branch)].filter(Boolean).join(' · ')}</span>
            </button>
          </li>
        ))}
      </ul>
      {q.length >= 2 && !found.length && <p className="mt-3 text-[13px] text-[#5C636B]">No one found. You can leave it as unidentified instead.</p>}
    </FinanceDrawer>
  );
}

function LeaveDrawer({ label, onClose, onSave }: { label: string; onClose: () => void; onSave: (note: string) => string }) {
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  return (
    <FinanceDrawer
      open
      title="Leave as unidentified"
      subtitle={label}
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className={ghostButton}>Cancel</button>
          <button type="button" onClick={() => setError(onSave(note))} className={primaryButton} data-rc-leave-save>Leave unidentified</button>
        </>
      }
    >
      <p className="text-[13px] text-[#363F48]">It is not added to any member’s ledger, and this cannot be changed here afterwards. If it should be counted, record it in the income ledger.</p>
      <label htmlFor="rc-note" className={`${labelClass} mt-4`}>Note <span className="font-medium text-[#8A919A]">(optional)</span></label>
      <input id="rc-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="For example: asked at church, no one claimed it" className={inputClass} />
      {errorText(error)}
    </FinanceDrawer>
  );
}
