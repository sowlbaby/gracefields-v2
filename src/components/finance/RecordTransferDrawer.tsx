import { useEffect, useState } from 'react';
import { Info } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import {
  Attachment,
  BRANCH_LEDGERS,
  LedgerId,
  MONTHS,
  Method,
  MomoNetwork,
  REFERENCE_LABEL,
  TransferType,
  expectedRemittance,
  fmtGhs,
  ledgerName,
  monthLabel,
  parseGhs,
} from '../../data/financeData';
import { AmountInput, AttachmentField, FinanceDrawer, LedgerField, MethodPicker, errorText, ghostButton, inputClass, labelClass, primaryButton } from './financeForm';

export interface TransferDraft {
  to?: LedgerId;
  type?: TransferType;
  period?: string;
  amount?: number;
}

/** Sending side records a transfer; the receiving side confirms it later. */
export function RecordTransferDrawer({ open, onClose, from, by, draft, onSaved }: { open: boolean; onClose: () => void; from: LedgerId; by: string; draft?: TransferDraft; onSaved: (msg: string) => void }) {
  const { entries, transfers, recordTransfer } = useFinance();
  const hq = from === 'hq';
  const types: TransferType[] = hq ? ['Disbursement', 'Project funding', 'Refund'] : ['Remittance', 'Refund'];
  const [to, setTo] = useState<LedgerId>('hq');
  const [type, setType] = useState<TransferType>(types[0]);
  const [period, setPeriod] = useState('2026-12');
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<Method | ''>('');
  const [network, setNetwork] = useState<MomoNetwork>('MTN');
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');
  const [attachment, setAttachment] = useState<Attachment | null>(null);
  const [tried, setTried] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTo(draft?.to ?? (hq ? BRANCH_LEDGERS[0].id : 'hq'));
    setType(draft?.type ?? (hq ? 'Disbursement' : 'Remittance'));
    setPeriod(draft?.period ?? '2026-12');
    setAmount(draft?.amount ? (draft.amount / 100).toFixed(2) : '');
    setMethod('');
    setReference('');
    setNote('');
    setAttachment(null);
    setTried(false);
  }, [open, draft, hq]);

  const pesewas = parseGhs(amount);
  const expected = !hq && type === 'Remittance' ? expectedRemittance(from, period, entries) : 0;
  const alreadySent = !hq && type === 'Remittance' ? transfers.filter((t) => t.type === 'Remittance' && t.from === from && t.period === period).reduce((a, t) => a + t.amount, 0) : 0;
  const errors = {
    amount: pesewas ? '' : 'Enter an amount above 0',
    method: method ? '' : 'Choose a method',
    reference: method && method !== 'Cash' && !reference.trim() ? `${(REFERENCE_LABEL[method] ?? 'Reference')} is required` : '',
  };
  const valid = Object.values(errors).every((e) => !e);

  const save = () => {
    setTried(true);
    if (!valid || !pesewas || !method) return;
    recordTransfer({ type, from, to, amount: pesewas, period, method, reference: reference.trim() || 'Cash', sentBy: by, note: note.trim() || undefined, attachment: attachment ?? undefined });
    onSaved(`${type} of ${fmtGhs(pesewas)} sent to ${ledgerName(to)} · awaiting confirmation`);
    onClose();
  };

  return (
    <FinanceDrawer
      open={open}
      onClose={onClose}
      title="Record transfer"
      subtitle="The receiving ledger confirms it. Transfers are not income or expenses."
      footer={
        <>
          <button type="button" onClick={onClose} className={ghostButton}>Cancel</button>
          <button type="button" onClick={save} className={primaryButton}>Send transfer</button>
        </>
      }
    >
      <LedgerField ledger={from} onChange={() => undefined} canChange={false} />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="tr-to" className={labelClass}>To</label>
          <select id="tr-to" value={to} onChange={(e) => setTo(e.target.value as LedgerId)} disabled={!hq} className={`${inputClass} disabled:bg-[#F7F8FB]`}>
            {hq ? BRANCH_LEDGERS.map((l) => <option key={l.id} value={l.id}>{l.name}</option>) : <option value="hq">HQ Central</option>}
          </select>
        </div>
        <div>
          <label htmlFor="tr-type" className={labelClass}>Type</label>
          <select id="tr-type" value={type} onChange={(e) => setType(e.target.value as TransferType)} className={inputClass}>
            {types.map((t) => <option key={t}>{t}</option>)}
          </select>
        </div>
      </div>
      <div>
        <label htmlFor="tr-period" className={labelClass}>Period</label>
        <select id="tr-period" value={period} onChange={(e) => setPeriod(e.target.value)} className={inputClass}>
          {MONTHS.map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}
        </select>
        {expected > 0 && (
          <p className="mt-2 flex items-start gap-2 rounded-xl bg-[#2B4373]/8 px-3 py-2 text-[12px] font-semibold text-[#2B4373]">
            <Info className="mt-0.5 h-4 w-4 shrink-0" />
            Expected for {monthLabel(period)}: {fmtGhs(expected)} (10% of tithes, basis to confirm). Already sent: {fmtGhs(alreadySent)}.
          </p>
        )}
      </div>
      <div>
        <label htmlFor="tr-amount" className={labelClass}>Amount</label>
        <AmountInput id="tr-amount" value={amount} onChange={setAmount} />
        {errorText(tried && errors.amount)}
      </div>
      <div>
        <MethodPicker method={method} onMethod={setMethod} network={network} onNetwork={setNetwork} />
        {errorText(tried && errors.method)}
      </div>
      <div>
        <label htmlFor="tr-ref" className={labelClass}>{method ? (REFERENCE_LABEL[method] ?? 'Reference') : 'Reference'}</label>
        <input id="tr-ref" value={reference} onChange={(e) => setReference(e.target.value)} className={`${inputClass} tabular-nums`} />
        {errorText(tried && errors.reference)}
      </div>
      <AttachmentField value={attachment} onChange={setAttachment} />
      <div>
        <label htmlFor="tr-note" className={labelClass}>Note <span className="font-medium text-[#8A919A]">(optional)</span></label>
        <textarea id="tr-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} className={`${inputClass} h-auto py-2.5`} />
      </div>
    </FinanceDrawer>
  );
}
