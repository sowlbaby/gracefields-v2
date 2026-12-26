import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, FileWarning, ShieldAlert } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import {
  approvalLimit,
  Attachment,
  DEMO_TODAY,
  DEPARTMENTS,
  ExpenseCategory,
  LedgerId,
  Method,
  MomoNetwork,
  REFERENCE_LABEL,
  requisitionTotal,
  fmtDate,
  fmtGhs,
  parseGhs,
  weekOf,
} from '../../data/financeData';
import { AmountInput, AttachmentField, FinanceDrawer, LedgerField, MethodPicker, errorText, ghostButton, inputClass, labelClass, primaryButton, secondaryButton } from './financeForm';
import { useFinanceLists } from '../../settings/useProcessRules';
import { useCare, readCare, writeCare } from '../../care/store';
import { financeQueue, ledgerPayee, markPaid } from '../../care/welfare';

interface Props {
  open: boolean;
  onClose: () => void;
  ledgerId: LedgerId;
  canChangeLedger: boolean;
  by: string;
  onSaved: (message: string) => void;
}

export function RecordExpenseDrawer({ open, onClose, ledgerId, canChangeLedger, by, onSaved }: Props) {
  const { expense } = useFinanceLists();
  const { entries, addEntry, isLocked, requisitions } = useFinance();
  const [link, setLink] = useState('');
  const [ledger, setLedger] = useState<LedgerId>(ledgerId);
  const [date, setDate] = useState(DEMO_TODAY);
  const [category, setCategory] = useState<ExpenseCategory | ''>('');
  const [description, setDescription] = useState('');
  const [payee, setPayee] = useState('');
  const [department, setDepartment] = useState('General');
  const [method, setMethod] = useState<Method | ''>('');
  const [network, setNetwork] = useState<MomoNetwork>('MTN');
  const [amount, setAmount] = useState('');
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');
  const [attachment, setAttachment] = useState<Attachment | null>(null);
  const [tried, setTried] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    setLedger(ledgerId);
    setDate(DEMO_TODAY);
    setCategory('');
    setMethod('');
    setNetwork('MTN');
    resetPerItem();
  }, [open, ledgerId]);

  function resetPerItem() {
    setLink('');
    setDescription('');
    setPayee('');
    setDepartment('General');
    setAmount('');
    setReference('');
    setNote('');
    setAttachment(null);
    setTried(false);
  }

  // Payees used before in this ledger, most recent first.
  const savedPayees = useMemo(() => [...new Set(entries.filter((e) => e.type === 'Expense' && e.ledgerId === ledger && e.payee).map((e) => e.payee!))].slice(0, 40), [entries, ledger]);
  const pesewas = parseGhs(amount);
  const limit = approvalLimit(ledger);
  const over = !!pesewas && pesewas > limit;
  const ref = reference.trim();
  const duplicate = useMemo(
    () => (ref && method ? entries.find((e) => e.method === method && e.reference?.toLowerCase() === ref.toLowerCase() && e.status !== 'Reversed') : undefined),
    [entries, method, ref],
  );

  const errors = {
    date: date > DEMO_TODAY ? 'Date cannot be in the future' : isLocked(ledger, date) ? `Week ${weekOf(date)} is locked. Use a reversal to correct it.` : '',
    category: category ? '' : 'Choose a category',
    payee: payee.trim() ? '' : 'Enter who was paid',
    method: method ? '' : 'Choose a method',
    amount: pesewas ? '' : 'Enter an amount above 0, up to 2 decimals',
  };
  const valid = Object.values(errors).every((e) => !e);

  // Approved requisitions for this ledger, and welfare cases approved in Pastoral care (reference only).
  const openRequisitions = requisitions.filter((r) => r.ledgerId === ledger && r.status === 'Approved');
  // Only what Finance may know: reference, amount, payee, method and ledger. Never the reason or the case.
  const { store: careStore } = useCare();
  const paidWelfare = new Set(entries.filter((e) => e.welfareRef && e.status !== 'Reversed').map((e) => e.welfareRef));
  const openWelfare = financeQueue(careStore).filter((w) => w.ledgerId === ledger && !paidWelfare.has(w.ref));
  const chooseLink = (v: string) => {
    setLink(v);
    const r = openRequisitions.find((x) => x.id === v);
    const w = openWelfare.find((x) => x.ref === v);
    if (r) {
      setCategory(r.category);
      setDepartment(r.department);
      setDescription(r.purpose);
      setAmount((requisitionTotal(r) / 100).toFixed(2));
    } else if (w) {
      setCategory('Welfare');
      setDepartment('Welfare');
      setDescription(`Welfare payment ${w.ref}`);
      // A confidential payee stays "Confidential payee" in the ledger, even once released for payment.
      setPayee(ledgerPayee(careStore, w.ref));
      setAmount((w.amount / 100).toFixed(2));
    }
  };
  const linkedRequisition = openRequisitions.find((x) => x.id === link);
  const linkedWelfare = openWelfare.find((x) => x.ref === link);
  const show = (k: keyof typeof errors) => errorText(tried && errors[k]);

  function save(addAnother: boolean) {
    setTried(true);
    if (!valid || !category || !method || !pesewas) return;
    const e = addEntry({
      ledgerId: ledger,
      type: 'Expense',
      date,
      category,
      method,
      network: method === 'MoMo' ? network : undefined,
      amount: pesewas,
      payee: payee.trim(),
      description: description.trim() || undefined,
      department,
      reference: ref || undefined,
      note: note.trim() || undefined,
      attachment: attachment ?? undefined,
      requisitionId: linkedRequisition?.id,
      welfareRef: linkedWelfare?.ref,
      source: 'Manual',
      recordedBy: by,
    });
    if (linkedWelfare) writeCare(markPaid(linkedWelfare.ref, e.id, readCare(), new Date().toISOString()));
    const tail = linkedRequisition ? ` · ${linkedRequisition.id} marked paid` : e.status === 'Pending approval' ? ' · sent for approval' : !attachment ? ' · flagged: missing receipt' : '';
    onSaved(`${fmtGhs(pesewas)} paid to ${payee.trim()}${tail}`);
    if (addAnother) resetPerItem();
    else onClose();
  }

  return (
    <FinanceDrawer
      open={open}
      onClose={onClose}
      title="Record expense"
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
            {over ? 'Send for approval' : 'Save'}
          </button>
        </>
      }
    >
      <LedgerField ledger={ledger} onChange={setLedger} canChange={canChangeLedger} onModalChange={setModalOpen} />

      <div>
        <label htmlFor="re-link" className={labelClass}>Paying a requisition or welfare case?</label>
        <select id="re-link" value={link} onChange={(e) => chooseLink(e.target.value)} className={inputClass}>
          <option value="">Not linked</option>
          {openRequisitions.length > 0 && (
            <optgroup label="Approved requisitions">
              {openRequisitions.map((r) => <option key={r.id} value={r.id}>{r.id} · {r.department} · {fmtGhs(requisitionTotal(r))}</option>)}
            </optgroup>
          )}
          {openWelfare.length > 0 && (
            <optgroup label="Approved welfare cases">
              {openWelfare.map((w) => <option key={w.ref} value={w.ref} disabled={!w.payable}>{w.ref} · {fmtGhs(w.amount)}{w.payable ? '' : ' · waiting for payee release'}</option>)}
            </optgroup>
          )}
        </select>
        {linkedWelfare && <p className="mt-1.5 text-[12px] text-[#5C636B]" data-welfare-pay>Approved welfare. Pay {linkedWelfare.payee} by {linkedWelfare.method}. The reason stays with Prayer and care.</p>}
        {linkedRequisition && <p className="mt-1.5 text-[12px] text-[#5C636B]">Already approved through the requisition chain, so no second approval is needed.</p>}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="re-date" className={labelClass}>Date</label>
          <input id="re-date" type="date" max={DEMO_TODAY} value={date} onChange={(e) => setDate(e.target.value)} className={inputClass} />
          {show('date')}
        </div>
        <div>
          <label htmlFor="re-dept" className={labelClass}>Department charged</label>
          <select id="re-dept" value={department} onChange={(e) => setDepartment(e.target.value)} className={inputClass}>
            {DEPARTMENTS.map((d) => (
              <option key={d}>{d}</option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label htmlFor="re-category" className={labelClass}>Category</label>
        <select id="re-category" value={category} onChange={(e) => setCategory(e.target.value as ExpenseCategory)} className={inputClass}>
          <option value="">Choose a category</option>
          {expense.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        {show('category')}
      </div>

      <div>
        <label htmlFor="re-desc" className={labelClass}>Description <span className="font-medium text-[#8A919A]">(optional)</span></label>
        <input id="re-desc" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="e.g. Prepaid units for main auditorium" className={inputClass} />
      </div>

      <div>
        <label htmlFor="re-payee" className={labelClass}>Payee</label>
        <input id="re-payee" list="re-payees" value={payee} onChange={(e) => setPayee(e.target.value)} placeholder="Type or pick a saved payee" className={inputClass} />
        <datalist id="re-payees">
          {savedPayees.map((p) => (
            <option key={p} value={p} />
          ))}
        </datalist>
        {show('payee')}
      </div>

      <div>
        <MethodPicker method={method} onMethod={setMethod} network={network} onNetwork={setNetwork} />
        {show('method')}
      </div>

      <div>
        <label htmlFor="re-amount" className={labelClass}>Amount</label>
        <AmountInput id="re-amount" value={amount} onChange={setAmount} />
        {show('amount')}
        {over && (
          <p role="status" className="mt-2 flex items-start gap-2 rounded-xl bg-[#2B4373]/8 px-3 py-2 text-[12px] font-semibold text-[#2B4373]">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            Above the {fmtGhs(limit)} limit. {ledger === 'hq' ? 'The General Overseer' : 'The Church Treasurer'} must approve before it posts.
          </p>
        )}
      </div>

      <div>
        <label htmlFor="re-ref" className={labelClass}>{method ? (REFERENCE_LABEL[method] ?? 'Reference') : 'Reference'} <span className="font-medium text-[#8A919A]">(optional)</span></label>
        <input id="re-ref" value={reference} onChange={(e) => setReference(e.target.value)} className={`${inputClass} tabular-nums`} />
        {duplicate && (
          <p role="alert" className="mt-2 flex items-start gap-2 rounded-xl bg-[#F0A23B]/12 px-3 py-2 text-[12px] font-semibold text-[#8A5A12]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            This {method} reference was already used on {fmtDate(duplicate.date)} ({fmtGhs(duplicate.amount)}). Check before saving.
          </p>
        )}
      </div>

      <AttachmentField
        value={attachment}
        onChange={setAttachment}
        hint={
          !attachment && (
            <p className="mt-2 flex items-center gap-2 text-[12px] font-semibold text-[#B03A33]">
              <FileWarning className="h-4 w-4" />
              No receipt: the entry will be flagged "Missing receipt"
            </p>
          )
        }
      />

      <div>
        <label htmlFor="re-note" className={labelClass}>Note <span className="font-medium text-[#8A919A]">(optional)</span></label>
        <textarea id="re-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} className={`${inputClass} h-auto py-2.5`} />
      </div>

    </FinanceDrawer>
  );
}
