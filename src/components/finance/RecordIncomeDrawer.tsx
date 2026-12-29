import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Search, UserRound, X } from 'lucide-react';
import { InfoTooltip } from '../ui/InfoTooltip';
import { useFinance } from '../../context/FinanceContext';
import { usePeople } from '../../context/PeopleContext';
import {
  Attachment,
  DEMO_TODAY,
  INDIVIDUAL_CATEGORIES,
  IncomeCategory,
  LedgerId,
  Method,
  MomoNetwork,
  REFERENCE_LABEL,
  SERVICE_OPTIONS,
  fmtDate,
  fmtGhs,
  ledgerName,
  parseGhs,
  weekOf,
} from '../../data/financeData';
import { AmountInput, AttachmentField, FinanceDrawer, LedgerField, MethodPicker, errorText, ghostButton, inputClass, labelClass, primaryButton, secondaryButton } from './financeForm';
import { useFinanceLists } from '../../settings/useProcessRules';
import { useAuthRole } from '../../context/AuthRoleContext';
import { confirm as confirmLog, waitingLike } from '../../ledger/rules';
import { ledgerActor } from '../../ledger/actors';
import { nowAt } from '../../ledger/store';
import { METHOD_WORDS, PURPOSE_CATEGORY } from '../../ledger/types';
import { useLedger } from '../../ledger/useLedger';
import { MEMBER_ACCOUNTS, regPersonId } from '../../member/accounts';
import { scopeName } from '../../settings/branches';

export interface Giver {
  id: string;
  name: string;
  membershipNo: string;
  branch: string;
}

/** Members (not children) matching a name or membership number. */
export function useGiverSearch(query: string, limit = 6): Giver[] {
  const { people } = usePeople();
  return useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];
    return people
      // No gifts can be recorded against children or deceased members.
      .filter((p) => !p.categories.includes('Child') && p.membershipStatus !== 'Deceased')
      .filter((p) => p.fullName.toLowerCase().includes(q) || p.membershipNo.toLowerCase().includes(q))
      .map((p) => ({ id: p.id, name: p.fullName, membershipNo: p.membershipNo, branch: p.branchName }))
      // Members who use the app, so a payment entered here lands in the same ledger they see.
      .concat(
        MEMBER_ACCOUNTS.filter((a) => a.age >= 18 && !people.some((p) => p.id === regPersonId(a)) && (a.fullName.toLowerCase().includes(q) || (a.membershipNo ?? '').toLowerCase().includes(q))).map((a) => ({ id: a.personId, name: a.fullName, membershipNo: a.membershipNo ?? 'Member app', branch: scopeName(a.branchId) })),
      )
      .slice(0, limit);
  }, [people, query, limit]);
}

interface Props {
  open: boolean;
  onClose: () => void;
  ledgerId: LedgerId;
  /** HQ roles may move an entry to another ledger after confirming. */
  canChangeLedger: boolean;
  by: string;
  onSaved: (message: string) => void;
}

export function RecordIncomeDrawer({ open, onClose, ledgerId, canChangeLedger, by, onSaved }: Props) {
  const { income } = useFinanceLists();
  const { entries, addEntry, isLocked, pledges, campaigns } = useFinance();
  const { roleId } = useAuthRole();
  const ledger_ = useLedger();

  const [ledger, setLedger] = useState<LedgerId>(ledgerId);
  const [date, setDate] = useState(DEMO_TODAY);
  const [service, setService] = useState('');
  const [category, setCategory] = useState<IncomeCategory | ''>('');
  const [method, setMethod] = useState<Method | ''>('');
  const [network, setNetwork] = useState<MomoNetwork>('MTN');
  const [amount, setAmount] = useState('');
  const [anonymous, setAnonymous] = useState(false);
  const [giver, setGiver] = useState<Giver | null>(null);
  const [pledgeId, setPledgeId] = useState('');
  const [query, setQuery] = useState('');
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');
  const [attachment, setAttachment] = useState<Attachment | null>(null);
  const [tried, setTried] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const amountRef = useRef<HTMLInputElement>(null);
  const candidates = useGiverSearch(query);

  // Fresh form each time the drawer opens.
  useEffect(() => {
    if (!open) return;
    setLedger(ledgerId);
    setDate(DEMO_TODAY);
    setService('');
    setCategory('');
    setMethod('');
    setNetwork('MTN');
    resetPerGift();
  }, [open, ledgerId]);

  function resetPerGift() {
    setDifferent(false);
    setLinkError('');
    setAmount('');
    setAnonymous(false);
    setPledgeId('');
    setGiver(null);
    setQuery('');
    setReference('');
    setNote('');
    setAttachment(null);
    setTried(false);
  }

  const pesewas = parseGhs(amount);
  const individual = category !== '' && INDIVIDUAL_CATEGORIES.includes(category);
  const ref = reference.trim();
  // Pledge income posts against one of the giver's pledges.
  const giverPledges = useMemo(() => (category === 'Pledges' && giver && !anonymous ? pledges.filter((p) => p.personId === giver.id || p.personName === giver.name) : []), [category, giver, anonymous, pledges]);
  useEffect(() => setPledgeId(giverPledges[0]?.id ?? ''), [giverPledges]);
  const duplicate = useMemo(
    () => (ref && method ? entries.find((e) => e.method === method && e.reference?.toLowerCase() === ref.toLowerCase() && e.status !== 'Reversed') : undefined),
    [entries, method, ref],
  );

  // A member may already have logged this payment in the app: confirm their log instead of recording it twice.
  const logged = useMemo(() => (giver && !anonymous && pesewas && category && Object.values(PURPOSE_CATEGORY).includes(category) ? waitingLike(ledger_.state, { memberId: giver.id, amount: pesewas, date, reference: ref }) : ref && pesewas ? waitingLike(ledger_.state, { memberId: '', amount: -1, date, reference: ref }) : []), [ledger_.state, giver, anonymous, pesewas, category, date, ref]);
  const [different, setDifferent] = useState(false);
  const [linkError, setLinkError] = useState('');
  const confirmLogged = (id: string) => {
    const r = ledger_.run(confirmLog(ledger_.read(), id, ledgerActor(roleId, by), ledger_.ctx(), nowAt()));
    if (!r.ok) return setLinkError(r.why);
    onSaved(`Confirmed the payment ${r.submission.memberName} logged · ${fmtGhs(r.submission.total)}`);
    onClose();
  };

  const errors = {
    logged: logged.length && !different ? 'A member logged this payment. Confirm their log, or tick that it is a different payment.' : '',
    date: date > DEMO_TODAY ? 'Date cannot be in the future' : isLocked(ledger, date) ? `Week ${weekOf(date)} is locked. Use a reversal to correct it.` : '',
    category: category ? '' : 'Choose a category',
    method: method ? '' : 'Choose a method',
    amount: pesewas ? '' : 'Enter an amount above 0, up to 2 decimals',
    giver: individual && !anonymous && !giver ? 'Pick the giver or mark as anonymous' : '',
    reference: method && method !== 'Cash' && !ref ? `${(REFERENCE_LABEL[method] ?? 'Reference')} is required` : '',
  };
  const valid = Object.values(errors).every((e) => !e);
  const show = (k: keyof typeof errors) => errorText(tried && errors[k]);

  function save(addAnother: boolean) {
    setTried(true);
    if (!valid || !category || !method || !pesewas) return;
    addEntry({
      ledgerId: ledger,
      type: 'Income',
      date,
      category,
      method,
      network: method === 'MoMo' ? network : undefined,
      amount: pesewas,
      ...(anonymous ? { anonymous: true } : giver ? { giverId: giver.id, giverName: giver.name } : {}),
      pledgeId: pledgeId || undefined,
      service: service || undefined,
      reference: ref || undefined,
      note: note.trim() || undefined,
      attachment: attachment ?? undefined,
      source: 'Manual',
      recordedBy: by,
    });
    const who = anonymous ? 'Anonymous' : giver?.name;
    onSaved(`${fmtGhs(pesewas)} ${category.toLowerCase()} recorded${who ? ` · ${who}` : ''}`);
    if (addAnother) {
      // Keep date, service, category and method: the next gift is usually from the same batch.
      resetPerGift();
      window.setTimeout(() => amountRef.current?.focus(), 0);
    } else {
      onClose();
    }
  }

  return (
    <FinanceDrawer
      open={open}
      onClose={onClose}
      title="Record income"
      subtitle={`Recorded by ${by}`}
      blockEscape={modalOpen}
      footer={
        <>
          <button type="button" onClick={onClose} className={ghostButton}>
            Cancel
          </button>
          <button type="button" onClick={() => save(true)} className={secondaryButton}>
            Save and add another
          </button>
          <button type="button" onClick={() => save(false)} className={primaryButton}>
            Save
          </button>
        </>
      }
    >
      <LedgerField ledger={ledger} onChange={setLedger} canChange={canChangeLedger} onModalChange={setModalOpen} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="ri-date" className={labelClass}>Date</label>
          <input id="ri-date" type="date" max={DEMO_TODAY} value={date} onChange={(e) => setDate(e.target.value)} className={inputClass} />
          {show('date')}
        </div>
        <div>
          <label htmlFor="ri-service" className={labelClass}>Service <span className="font-medium text-[#8A919A]">(optional)</span></label>
          <select id="ri-service" value={service} onChange={(e) => setService(e.target.value)} className={inputClass}>
            <option value="">Not linked to a service</option>
            {SERVICE_OPTIONS.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label htmlFor="ri-category" className={labelClass}>Category</label>
        <select id="ri-category" value={category} onChange={(e) => setCategory(e.target.value as IncomeCategory)} className={inputClass}>
          <option value="">Choose a category</option>
          {income.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        {show('category')}
      </div>

      <div>
        <MethodPicker method={method} onMethod={setMethod} network={network} onNetwork={setNetwork} />
        {show('method')}
      </div>

      <div>
        <label htmlFor="ri-amount" className={labelClass}>Amount</label>
        <AmountInput id="ri-amount" value={amount} onChange={setAmount} inputRef={amountRef} />
        {show('amount')}
      </div>

      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-[12.5px] font-bold text-[#1B2A4E]">
            Giver {!individual && <span className="font-medium text-[#8A919A]">(optional)</span>}
            <InfoTooltip text="Tithes, thanksgiving and pledges link to the member's record. Anonymous gifts never link to a person." />
          </span>
          <label className="inline-flex cursor-pointer items-center gap-2 text-[12.5px] font-semibold text-[#363F48]">
            <input
              type="checkbox"
              checked={anonymous}
              onChange={(e) => {
                setAnonymous(e.target.checked);
                if (e.target.checked) {
                  setGiver(null);
                  setQuery('');
                }
              }}
              className="h-4 w-4 accent-[#2B4373]"
            />
            Anonymous
          </label>
        </div>
        {anonymous ? (
          <p className="rounded-xl bg-[#F7F8FB] px-3.5 py-3 text-[12.5px] text-[#5C636B]">Recorded without a name. It will not appear on any member's giving.</p>
        ) : giver ? (
          <div className="flex items-center gap-3 rounded-xl border border-[#DDE0E6] px-3.5 py-2.5">
            <UserRound className="h-5 w-5 text-[#2B4373]" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13.5px] font-bold text-[#1B2A4E]">{giver.name}</p>
              <p className="truncate text-[11.5px] text-[#5C636B]">{giver.membershipNo || 'No membership no.'} · {giver.branch}</p>
            </div>
            <button type="button" onClick={() => setGiver(null)} aria-label="Remove giver" className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-[#F2F4F8]">
              <X className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#8A919A]" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Name or membership number" aria-label="Search giver" className={`${inputClass} pl-10`} />
            {candidates.length > 0 && (
              <ul className="absolute top-full right-0 left-0 z-20 mt-1 max-h-64 overflow-y-auto rounded-xl border border-[#DDE0E6] bg-white p-1 shadow-lg">
                {candidates.map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setGiver(c);
                        setQuery('');
                      }}
                      className="flex w-full flex-col rounded-lg px-3 py-2 text-left hover:bg-[#F2F4F8]"
                    >
                      <span className="text-[13px] font-bold text-[#1B2A4E]">{c.name}</span>
                      <span className="text-[11.5px] text-[#5C636B]">{c.membershipNo || 'No membership no.'} · {c.branch}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {query.trim().length >= 2 && candidates.length === 0 && <p className="mt-1 text-[12px] text-[#5C636B]">No one matches. Check the spelling or use Anonymous.</p>}
          </div>
        )}
        {show('giver')}
        {category === 'Pledges' && giver && !anonymous && (
          <div className="mt-3">
            <label htmlFor="ri-pledge" className={labelClass}>Counts towards</label>
            {giverPledges.length ? (
              <select id="ri-pledge" value={pledgeId} onChange={(e) => setPledgeId(e.target.value)} className={inputClass}>
                {giverPledges.map((p) => (
                  <option key={p.id} value={p.id}>{campaigns.find((c) => c.id === p.campaignId)?.name} · pledged {fmtGhs(p.amount)}</option>
                ))}
                <option value="">Not linked to a pledge</option>
              </select>
            ) : (
              <p className="rounded-xl bg-[#F7F8FB] px-3 py-2 text-[12px] text-[#5C636B]">{giver.name} has no pledge on record. Add one under Pledges to track it.</p>
            )}
          </div>
        )}
      </div>

      <div>
        <label htmlFor="ri-ref" className={labelClass}>{method ? (REFERENCE_LABEL[method] ?? 'Reference') : 'Reference'}</label>
        <input id="ri-ref" value={reference} onChange={(e) => setReference(e.target.value)} placeholder={method === 'MoMo' ? 'e.g. 3245678901' : ''} className={`${inputClass} tabular-nums`} />
        {show('reference')}
        {duplicate && (
          <p role="alert" className="mt-2 flex items-start gap-2 rounded-xl bg-[#F0A23B]/12 px-3 py-2 text-[12px] font-semibold text-[#8A5A12]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            This {method} reference was already used on {fmtDate(duplicate.date)} ({fmtGhs(duplicate.amount)}, {ledgerName(duplicate.ledgerId)}). Check before saving.
          </p>
        )}
      </div>

      {logged.length > 0 && (
        <div role="alert" className="rounded-2xl border border-[#F0A23B]/50 bg-[#F0A23B]/10 p-4" data-ri-logged>
          <p className="flex items-start gap-2 text-[13px] font-bold text-[#8A5A12]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            Logged in the member app
          </p>
          <ul className="mt-2 space-y-2">
            {logged.map((x) => (
              <li key={x.id} className="flex flex-wrap items-center justify-between gap-2 text-[12.5px] text-[#363F48]">
                <span>
                  <span className="font-bold text-[#1B2A4E]">{x.memberName}</span> · {fmtGhs(x.total)} · {fmtDate(x.datePaid)} · {METHOD_WORDS[x.method]}
                  {x.reference ? ` · ${x.reference}` : ''} · {x.status}
                </span>
                <button type="button" onClick={() => confirmLogged(x.id)} className={primaryButton} data-ri-confirm-logged>
                  Confirm their log
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[12px] text-[#5C636B]">Confirming uses their log, so the payment is counted once.</p>
          {linkError && <p className="mt-1 text-[12px] font-semibold text-[#B03A33]">{linkError}</p>}
          <label className="mt-3 flex items-center gap-2 text-[12.5px] font-semibold text-[#1B2A4E]">
            <input type="checkbox" checked={different} onChange={(e) => setDifferent(e.target.checked)} className="h-4 w-4 accent-[#2B4373]" />
            This is a different payment
          </label>
          {show('logged')}
        </div>
      )}

      <div>
        <label htmlFor="ri-note" className={labelClass}>Note <span className="font-medium text-[#8A919A]">(optional)</span></label>
        <textarea id="ri-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} className={`${inputClass} h-auto py-2.5`} />
      </div>

      <AttachmentField value={attachment} onChange={setAttachment} />
    </FinanceDrawer>
  );
}
