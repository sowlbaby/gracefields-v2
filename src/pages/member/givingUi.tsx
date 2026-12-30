import { ChangeEvent, FormEvent, useState, useSyncExternalStore } from 'react';
import { Banknote, CalendarDays, CalendarRange, ChevronRight, Download, CreditCard, HandCoins, HeartHandshake, Landmark, Link2, LucideIcon, Paperclip, Smartphone, Target, Undo2 } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { DEMO_TODAY, LEDGERS, fmtDate, fmtGhs } from '../../data/financeData';
import { printGivingStatement } from '../../components/finance/exportUtils';
import { cancel, proofProblem, recordStatement, reply } from '../../ledger/rules';
import { keepProof, nowAt } from '../../ledger/store';
import { METHOD_WORDS, ONLINE, PayMethod, Proof, Purpose, PURPOSE_WORDS } from '../../ledger/types';
import { useLedger } from '../../ledger/useLedger';
import { useSettingValue } from '../../settings/useProcessRules';
import { LedgerRow, STATUS_TONE, forWords, rowTitle, statementSheet } from '../../ledger/view';
import { askOffice } from '../../member/records';
import { BottomSheet, Button, ChoiceCard, StatusPill, TextField, focusLight } from '../../components/pwa';
import { ErrorText, Note, Secondary, card, field, label } from '../../components/member/memberUi';

export const HIDDEN = 'GH₵ ••••';
export const PURPOSE_ICON: Record<Purpose, LucideIcon> = { tithe: HandCoins, welfare: HeartHandshake, pledge: Target };
export const METHOD_ICON: Record<PayMethod, LucideIcon> = { momo: Smartphone, bank: Landmark, card: CreditCard, link: Link2, cash: Banknote };

/* Amounts are hidden each time the app opens, and the choice is shared by the giving screens until then (memory only). */
let shown = false;
const subs = new Set<() => void>();
export function useShowAmounts(): [boolean, (v: boolean) => void] {
  const v = useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => shown,
    () => false,
  );
  return [
    v,
    (next) => {
      shown = next;
      subs.forEach((f) => f());
    },
  ];
}

export type Person = { id: string; fullName: string; membershipNo?: string; branchId?: string };

/** One ledger row: what it was for, when and how, the amount and its status. */
export function RowItem({ row, money, onOpen }: { row: LedgerRow; money: (v: number) => string; onOpen: () => void }) {
  const Icon = row.correction ? Undo2 : row.purposes.length > 1 ? HandCoins : PURPOSE_ICON[row.purposes[0]];
  return (
    <li>
      <button type="button" onClick={onOpen} className={`p-press flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left ${focusLight}`} data-ledger-row={row.status}>
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-p-ctl bg-p-soft-blue text-p-navy" aria-hidden="true">
          <Icon className="h-5 w-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block break-words text-p-body font-semibold text-p-navy">{rowTitle(row)}</span>
          <span className="block text-p-label font-medium text-p-quiet">
            {fmtDate(row.date)} · {METHOD_WORDS[row.method]}
          </span>
        </span>
        <span className="flex shrink-0 flex-col items-end gap-1">
          <span className={`text-p-body font-bold tabular-nums ${row.counts ? 'text-p-navy' : 'text-p-quiet'}`}>{money(row.amount)}</span>
          {row.status !== 'Confirmed' && <StatusPill tone={STATUS_TONE[row.status]}>{row.status}</StatusPill>}
        </span>
        <ChevronRight className="h-5 w-5 shrink-0 text-p-quiet" aria-hidden="true" />
      </button>
    </li>
  );
}

const Row = ({ k, v }: { k: string; v: string }) => (
  <div className="flex items-start justify-between gap-4 py-3">
    <dt className="text-p-body text-p-quiet">{k}</dt>
    <dd className="min-w-0 text-right text-p-body font-semibold text-p-navy [overflow-wrap:anywhere]">{v}</dd>
  </div>
);

/** A screenshot from the phone: JPG, PNG or PDF up to 5 MB, kept in memory for this visit only. */
export function useProofPicker() {
  const [proof, setProof] = useState<Proof | undefined>();
  const [problem, setProblem] = useState('');
  const pick = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    const ext = f.name.split('.').pop()?.toLowerCase() ?? '';
    const kind = ext === 'jpeg' ? 'jpg' : (ext as Proof['kind']);
    const p: Proof = { id: `pf-${Date.now().toString(36)}`, name: f.name, kind, sizeKb: Math.ceil(f.size / 1024) };
    const why = proofProblem(p);
    setProblem(why);
    if (why) return setProof(undefined);
    keepProof(p.id, f);
    setProof(p);
  };
  return { proof, problem, pick, clear: () => setProof(undefined) };
}

export function ProofField({ picker, id, needed = false }: { picker: ReturnType<typeof useProofPicker>; id: string; needed?: boolean }) {
  return (
    <div>
      <span className={label}>{needed ? 'Screenshot or receipt' : 'Screenshot (optional)'}</span>
      <label htmlFor={id} className={`p-press flex min-h-13 cursor-pointer items-center gap-3 rounded-p-ctl border border-dashed border-p-field bg-p-card px-4 py-3 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-p-navy`}>
        <Paperclip className="h-5 w-5 shrink-0 text-p-navy" aria-hidden="true" />
        <span className="min-w-0 flex-1 break-words text-p-body font-semibold text-p-navy">{picker.proof ? picker.proof.name : 'Add a JPG, PNG or PDF'}</span>
        <input id={id} type="file" accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf" onChange={picker.pick} className="sr-only" data-proof-input />
      </label>
      <p className="mt-1.5 text-p-label font-medium text-p-quiet">Up to 5 MB. Only you and finance can open it.</p>
      <ErrorText>{picker.problem}</ErrorText>
    </div>
  );
}

/**
 * Full details of one entry: the split, reference, status history and finance's message.
 * Waiting: cancel. Need more details: reply and send again. Any entry: "Something is wrong".
 */
export function EntrySheet({ row, person, userId, money, onClose }: { row: LedgerRow; person: Person; userId: string; money: (v: number) => string; onClose: () => void }) {
  const { pledges, campaigns } = useFinance();
  const { ctx, run, read } = useLedger();
  const [mode, setMode] = useState<'view' | 'reply' | 'wrong' | 'cancel'>('view');
  const [text, setText] = useState('');
  const [reference, setReference] = useState('');
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const picker = useProofPicker();
  const sub = row.submission;
  const actor = { name: person.fullName, personId: person.id, role: 'member' as const };
  const items = sub?.items ?? (row.line ? [{ purpose: row.line.purpose, amount: row.line.amount, month: row.line.month, months: row.line.months, pledgeId: row.line.pledgeId, projectId: row.line.projectId }] : []);
  const message = [...(sub?.history ?? [])].reverse().find((h) => h.message && h.by !== person.fullName);
  const branch = LEDGERS.find((l) => l.id === (row.line?.branchId ?? sub?.branchId))?.name;

  const doReply = (e: FormEvent) => {
    e.preventDefault();
    if (!sub) return;
    const r = run(reply(read(), sub.id, actor, ctx(), nowAt(), { message: text, reference: reference || undefined, proof: picker.proof }));
    if (!r.ok) return setError(r.why);
    setNote('Sent again. Finance will check it.');
    setMode('view');
  };
  const doCancel = () => {
    if (!sub) return;
    const r = run(cancel(read(), sub.id, actor, nowAt()));
    if (!r.ok) return setError(r.why);
    setNote('Cancelled.');
    setMode('view');
  };
  const doWrong = (e: FormEvent) => {
    e.preventDefault();
    const why = askOffice(userId, 'giving', `${rowTitle(row)}, ${fmtDate(row.date)}, ${fmtGhs(row.amount)} (${row.id}): ${text.trim()}`);
    if (why) return setError(why);
    setNote('Sent to finance. They will reply.');
    setText('');
    setMode('view');
  };

  return (
    <BottomSheet open title={rowTitle(row)} onClose={onClose}>
      <div className="space-y-4" data-entry-sheet={row.id}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-p-amount font-bold tabular-nums text-p-navy">{money(row.amount)}</p>
          <StatusPill tone={STATUS_TONE[row.status]}>{row.status}</StatusPill>
        </div>
        {note && <Note>{note}</Note>}
        {message && (
          <div className="rounded-p-ctl bg-p-wait-soft px-4 py-3" data-entry-message>
            <p className="text-p-label font-bold text-p-wait">Finance says</p>
            <p className="text-p-body text-p-navy">{message.message}</p>
          </div>
        )}
        <dl className={`${card} divide-y divide-p-line px-4`}>
          <Row k="Date paid" v={fmtDate(row.date)} />
          {items.length === 1 ? (
            <Row k="For" v={[PURPOSE_WORDS[items[0].purpose], forWords(items[0], pledges, campaigns)].filter(Boolean).join(' · ')} />
          ) : (
            items.map((i, n) => <Row key={n} k={PURPOSE_WORDS[i.purpose]} v={[forWords(i, pledges, campaigns), money(i.amount)].filter(Boolean).join(' · ')} />)
          )}
          <Row k="Paid by" v={METHOD_WORDS[row.method]} />
          {sub?.reference && <Row k="Reference" v={sub.reference} />}
          {branch && <Row k="Paid to" v={branch} />}
          {sub?.proof && <Row k="Screenshot" v={sub.proof.name} />}
          {row.line?.reason && <Row k="Reason" v={row.line.reason} />}
          <Row k="Entered by" v={row.line && row.line.source !== 'portal' ? 'Finance' : 'You'} />
        </dl>
        {sub?.originalItems && (
          <p className="text-p-label font-medium text-p-quiet" data-entry-changed>
            Finance changed what this was for. You sent: {sub.originalItems.map((i) => `${PURPOSE_WORDS[i.purpose]} ${money(i.amount)}`).join(', ')}.
          </p>
        )}
        {sub && sub.history.length > 0 && (
          <section aria-label="History">
            <h3 className="mb-1 text-p-body font-bold text-p-navy">History</h3>
            <ol className="space-y-1.5">
              {sub.history.map((h, i) => (
                <li key={i} className="flex justify-between gap-3 text-p-label font-medium text-p-quiet">
                  <span className="text-p-navy">{h.action}</span>
                  <span className="shrink-0 tabular-nums">{fmtDate(h.at.slice(0, 10))}</span>
                </li>
              ))}
            </ol>
          </section>
        )}

        {mode === 'reply' && sub && (
          <form onSubmit={doReply} className="space-y-4" noValidate data-entry-reply>
            <div>
              <label htmlFor="e-reply" className={label}>Your answer</label>
              <textarea id="e-reply" rows={3} maxLength={300} value={text} onChange={(e) => setText(e.target.value)} className={`${field} py-3`} />
            </div>
            {ONLINE.includes(sub.method) && <TextField label="Transaction reference" value={reference} placeholder={sub.reference} onChange={(e) => setReference(e.target.value)} hint="Only if it was wrong." />}
            <ProofField picker={picker} id="e-proof" />
            <ErrorText>{error}</ErrorText>
            <Button type="submit" data-entry-send>Send again</Button>
          </form>
        )}
        {mode === 'wrong' && (
          <form onSubmit={doWrong} className="space-y-4" noValidate data-entry-wrong>
            <div>
              <label htmlFor="e-wrong" className={label}>What is wrong?</label>
              <textarea id="e-wrong" rows={3} maxLength={300} value={text} onChange={(e) => setText(e.target.value)} className={`${field} py-3`} />
            </div>
            <p className="text-p-label font-medium text-p-quiet">Only finance sees this.</p>
            <ErrorText>{error}</ErrorText>
            <Button type="submit" data-entry-wrong-send>Send to finance</Button>
          </form>
        )}
        {mode === 'cancel' && (
          <div className="space-y-3" data-entry-cancel>
            <p className="text-p-body text-p-navy">Cancel this payment? Finance will not check it.</p>
            <ErrorText>{error}</ErrorText>
            <Button tone="navy" onClick={doCancel} data-entry-cancel-yes>Yes, cancel it</Button>
            <Secondary onClick={() => setMode('view')}>Keep it</Secondary>
          </div>
        )}
        {mode === 'view' && (
          <div className="space-y-2">
            {row.status === 'Need more details' && <Button onClick={() => setMode('reply')} data-entry-answer>Reply</Button>}
            <Secondary onClick={() => setMode('wrong')} data-entry-report>Something is wrong</Secondary>
            {(row.status === 'Waiting' || row.status === 'Need more details') && (
              <button type="button" onClick={() => setMode('cancel')} className={`p-press min-h-12 w-full rounded-full text-p-body font-bold text-p-stop ${focusLight}`} data-entry-withdraw>
                Cancel this payment
              </button>
            )}
          </div>
        )}
      </div>
    </BottomSheet>
  );
}

/** A6: a statement for a whole year or chosen dates. Confirmed giving only; every download is recorded. */
export function StatementSheet({ person, years, onClose }: { person: Person; years: string[]; onClose: () => void }) {
  const { receipts, pledges, campaigns } = useFinance();
  const signatory = useSettingValue<string>('finance.statementSignatory') || undefined;
  const { state, ctx, run, read } = useLedger();
  const [kind, setKind] = useState<'year' | 'dates'>('year');
  const [year, setYear] = useState(years[0]);
  const [from, setFrom] = useState(`${DEMO_TODAY.slice(0, 4)}-01-01`);
  const [to, setTo] = useState(DEMO_TODAY);
  const [error, setError] = useState('');
  const go = () => {
    const [a, b] = kind === 'year' ? [`${year}-01-01`, `${year}-12-31`] : [from, to];
    if (!a || !b || a > b) return setError('Choose a start date before the end date.');
    const r = run(recordStatement(read(), person.id, a, b, { name: person.fullName, personId: person.id, role: 'member' }, ctx(), nowAt()));
    if (!r.ok) return setError(r.why);
    const branch = LEDGERS.find((l) => l.id === person.branchId)?.name;
    if (!printGivingStatement({ church: receipts.header, signatory, member: person.fullName, membershipNo: person.membershipNo, branch, ...statementSheet(state, person.id, a, b, { pledges, campaigns }) })) return setError('Your browser blocked the statement. Allow pop ups and try again.');
    onClose();
  };
  return (
    <BottomSheet open title="Statement" onClose={onClose}>
      <div className="space-y-3" data-statement-sheet>
        <ChoiceCard icon={CalendarDays} title="A whole year" checked={kind === 'year'} onChange={() => setKind('year')} name="st-kind" value="year" />
        {kind === 'year' && (
          <select value={year} onChange={(e) => setYear(e.target.value)} aria-label="Year" className={`h-12 w-full rounded-p-ctl border border-p-line bg-p-card px-3 text-p-body font-bold text-p-navy ${focusLight}`} data-statement-year>
            {years.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        )}
        <ChoiceCard icon={CalendarRange} title="Choose dates" checked={kind === 'dates'} onChange={() => setKind('dates')} name="st-kind" value="dates" />
        {kind === 'dates' && (
          <div className="grid grid-cols-2 gap-3">
            <TextField label="From" type="date" value={from} max={to || DEMO_TODAY} onChange={(e) => setFrom(e.target.value)} data-statement-from />
            <TextField label="To" type="date" value={to} max={DEMO_TODAY} onChange={(e) => setTo(e.target.value)} data-statement-to />
          </div>
        )}
        <p className="text-p-label font-medium text-p-quiet">Confirmed giving only, by type. Payments still waiting are left out. Save it as a PDF from the print screen.</p>
        <ErrorText>{error}</ErrorText>
        <Button icon={Download} onClick={go} data-statement-go>Download statement</Button>
      </div>
    </BottomSheet>
  );
}
