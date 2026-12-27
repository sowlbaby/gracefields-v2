import { ReactNode, Ref, useEffect, useRef, useState } from 'react';
import { Building2, Landmark, Lock, Paperclip, X } from 'lucide-react';
import { Modal } from '../ui';
import { Attachment, LEDGERS, LedgerId, MOMO_NETWORKS, Method, MomoNetwork, ledgerName } from '../../data/financeData';
import { MethodIcon } from './financeUi';
import { useFinanceLists } from '../../settings/useProcessRules';
import { validateFileUpload } from '../../admin/fileService';

export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;
export const inputClass =
  'h-11 w-full rounded-xl border border-[#DDE0E6] bg-white px-3.5 text-[13.5px] text-[#363F48] outline-none focus:border-[#2B4373] focus:ring-2 focus:ring-[#2B4373]/15';
export const labelClass = 'mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]';
export const errorText = (msg: string | false | undefined) => (msg ? <p className="mt-1 text-[12px] font-semibold text-[#B03A33]">{msg}</p> : null);

/** Right-hand drawer with header, scrolling body and sticky footer. Escape closes unless a modal inside is open. */
export function FinanceDrawer({
  open,
  title,
  subtitle,
  onClose,
  footer,
  children,
  blockEscape = false,
  width = 'max-w-[520px]',
}: {
  open: boolean;
  title: string;
  subtitle?: ReactNode;
  onClose: () => void;
  footer?: ReactNode;
  children: ReactNode;
  blockEscape?: boolean;
  width?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !blockEscape && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose, blockEscape]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 bg-[#1B2A4E]/40" />
      <div className={`relative flex h-full w-full ${width} flex-col bg-white shadow-2xl`}>
        <div className="flex items-center justify-between gap-3 border-b border-[#EEF1F6] px-6 py-5">
          <div className="min-w-0">
            <h2 className="text-[20px] font-bold text-[#1B2A4E]">{title}</h2>
            {subtitle && <div className="text-[12.5px] text-[#5C636B]">{subtitle}</div>}
          </div>
          <button type="button" onClick={onClose} aria-label="Close drawer" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full hover:bg-[#F2F4F8]">
            <X className="h-5 w-5 text-[#1B2A4E]" />
          </button>
        </div>
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">{children}</div>
        {footer && <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#EEF1F6] px-6 py-4">{footer}</div>}
      </div>
    </div>
  );
}

export const ghostButton = 'h-11 rounded-full px-4 text-[13px] font-semibold text-[#5C636B] hover:bg-[#F2F4F8]';
export const secondaryButton = 'h-11 rounded-full border border-[#DDE0E6] bg-white px-4 text-[13px] font-bold text-[#1B2A4E] hover:bg-[#F7F8FB] disabled:cursor-not-allowed disabled:opacity-50';
export const primaryButton = 'h-11 rounded-full bg-[#A6CE39] px-5 text-[13px] font-bold text-[#1B2A4E] hover:bg-[#96BC2F] disabled:cursor-not-allowed disabled:opacity-50';

/** Ledger shown as a locked chip; HQ roles may change it after confirming. */
export function LedgerField({ ledger, onChange, canChange, onModalChange }: { ledger: LedgerId; onChange: (l: LedgerId) => void; canChange: boolean; onModalChange?: (open: boolean) => void }) {
  const [changing, setChanging] = useState(false);
  const [pending, setPending] = useState<LedgerId>(ledger);
  const hq = LEDGERS.find((l) => l.id === ledger)?.kind === 'hq';
  const setOpen = (o: boolean) => {
    setChanging(o);
    onModalChange?.(o);
  };
  return (
    <div>
      <span className={labelClass}>Ledger</span>
      <div className="flex flex-wrap items-center gap-2">
        <span className={`inline-flex h-10 items-center gap-2 rounded-full px-4 text-[13px] font-bold text-white ${hq ? 'bg-[#1B2A4E]' : 'bg-[#2B4373]'}`}>
          {hq ? <Building2 className="h-4 w-4" /> : <Landmark className="h-4 w-4" />}
          {ledgerName(ledger)}
          <Lock className="h-3.5 w-3.5 opacity-80" />
        </span>
        {canChange && (
          <button
            type="button"
            onClick={() => {
              setPending(ledger);
              setOpen(true);
            }}
            className="text-[12.5px] font-bold text-[#2B4373] hover:underline"
          >
            Change
          </button>
        )}
      </div>
      <Modal
        open={changing}
        onClose={() => setOpen(false)}
        title="Record into another ledger?"
        description="Money belongs in the ledger of the location that received it. The change is logged."
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOpen(false)} className={ghostButton}>
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                onChange(pending);
                setOpen(false);
              }}
              className="h-11 rounded-full bg-[#1B2A4E] px-5 text-[13px] font-bold text-white"
            >
              Use {ledgerName(pending)}
            </button>
          </div>
        }
      >
        <label htmlFor="ledger-change" className={labelClass}>
          Ledger
        </label>
        <select id="ledger-change" value={pending} onChange={(e) => setPending(e.target.value as LedgerId)} className={inputClass}>
          {LEDGERS.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
        </select>
      </Modal>
    </div>
  );
}

/** PDF or image up to 10 MB. Only the file's name and size are kept in this prototype. */
export function AttachmentField({ value, onChange, hint }: { value: Attachment | null; onChange: (a: Attachment | null) => void; hint?: ReactNode }) {
  const ref = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  const pick = (file: File | undefined) => {
    if (!file) return;
    const res = validateFileUpload(file, {
      maxBytes: MAX_ATTACHMENT_BYTES,
      allowedTypes: ['pdf', 'image'],
    });
    if (!res.ok) return setError(res.error ?? 'Only PDF or image files');
    const kind = res.fileType === 'pdf' ? 'pdf' : 'image';
    setError('');
    onChange({ name: file.name, sizeKb: Math.max(1, Math.round(file.size / 1024)), kind });
  };
  return (
    <div>
      <span className={labelClass}>
        Attachment <span className="font-medium text-[#8A919A]">(PDF or image, up to 10 MB)</span>
      </span>
      <input
        ref={ref}
        type="file"
        accept="application/pdf,image/*"
        className="hidden"
        aria-label="Attachment file"
        onChange={(e) => {
          pick(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      {value ? (
        <div className="flex items-center gap-2 rounded-xl border border-[#DDE0E6] px-3.5 py-2.5 text-[13px]">
          <Paperclip className="h-4 w-4 text-[#2B4373]" />
          <span className="min-w-0 flex-1 truncate font-semibold text-[#1B2A4E]">{value.name}</span>
          <span className="text-[11.5px] text-[#8A919A]">{value.sizeKb} KB</span>
          <button type="button" onClick={() => onChange(null)} aria-label="Remove attachment" className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-[#F2F4F8]">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => ref.current?.click()}
          className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-[#C3CCD9] text-[13px] font-semibold text-[#2B4373] hover:bg-[#F7F8FB]"
        >
          <Paperclip className="h-4 w-4" />
          Attach file
        </button>
      )}
      {errorText(error)}
      {hint}
    </div>
  );
}

export function MethodPicker({ method, onMethod, network, onNetwork }: { method: Method | ''; onMethod: (m: Method) => void; network: MomoNetwork; onNetwork: (n: MomoNetwork) => void }) {
  const { methods } = useFinanceLists();
  return (
    <div>
      <span className={labelClass}>Method</span>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-5" role="radiogroup" aria-label="Method">
        {methods.map((m) => (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={method === m}
            onClick={() => onMethod(m)}
            className={`flex min-h-[56px] flex-col items-center justify-center gap-1 rounded-xl border px-1 text-[11.5px] font-bold transition-colors ${
              method === m ? 'border-[#2B4373] bg-[#EEF1F6] text-[#1B2A4E]' : 'border-[#DDE0E6] text-[#5C636B] hover:bg-[#F7F8FB]'
            }`}
          >
            <MethodIcon method={m} />
            {m === 'Bank transfer' ? 'Bank' : m}
          </button>
        ))}
      </div>
      {method === 'MoMo' && (
        <div className="mt-2 flex gap-2" role="radiogroup" aria-label="MoMo network">
          {MOMO_NETWORKS.map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={network === n}
              onClick={() => onNetwork(n)}
              className={`h-9 rounded-full px-3.5 text-[12px] font-bold ${network === n ? 'bg-[#1B2A4E] text-white' : 'bg-[#F2F4F8] text-[#1B2A4E]'}`}
            >
              {n}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** "GHS" prefixed amount input, right aligned in tabular figures. */
export function AmountInput({ id, value, onChange, inputRef }: { id: string; value: string; onChange: (v: string) => void; inputRef?: Ref<HTMLInputElement> }) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[13px] font-bold text-[#5C636B]">GHS</span>
      <input id={id} ref={inputRef} inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value)} placeholder="0.00" className={`${inputClass} pl-14 text-right font-bold tabular-nums`} />
    </div>
  );
}
