import { useState } from 'react';
import { Info, Paperclip } from 'lucide-react';
import { BRANCHES, FormField, TSHIRT_SIZES } from '../../data/servicesData';
import { PayStatus, RegStatus } from '../../data/eventRegData';

/** A QR-style code drawn from a seed (registration number or session id). */
export function QrCode({ seed, size = 180, label }: { seed: string; size?: number; label: string }) {
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const cells = Array.from({ length: 21 * 21 }, (_, i) => {
    const x = i % 21;
    const y = Math.floor(i / 21);
    const finder = (a: number, b: number) => x >= a && x < a + 7 && y >= b && y < b + 7 && (x === a || x === a + 6 || y === b || y === b + 6 || (x >= a + 2 && x <= a + 4 && y >= b + 2 && y <= b + 4));
    if (finder(0, 0) || finder(14, 0) || finder(0, 14)) return true;
    if ((x < 8 && y < 8) || (x > 12 && y < 8) || (x < 8 && y > 12)) return false;
    h = (h * 1103515245 + 12345) >>> 0;
    return (h >>> 16) % 2 === 0;
  });
  return (
    <svg viewBox="0 0 21 21" width={size} height={size} className="rounded-xl border border-[#DDE0E6] bg-white p-2" role="img" aria-label={label}>
      {cells.map((on, i) => on && <rect key={i} x={i % 21} y={Math.floor(i / 21)} width="1" height="1" fill="#1B2A4E" />)}
    </svg>
  );
}

const REG_STYLE: Record<RegStatus, string> = {
  Confirmed: 'bg-[#3BA776]/[0.12] text-[#246E4C]',
  'Pending approval': 'bg-[#E8ECF5] text-[#2B4373]',
  'Pending payment': 'bg-[#F0A23B]/[0.14] text-[#945B12]',
  Waitlist: 'bg-[#EEEBFA] text-[#4F45A8]',
  Cancelled: 'bg-[#F2F4F8] text-[#8A919A]',
};
const PAY_STYLE: Record<PayStatus, string> = {
  Paid: 'bg-[#3BA776]/[0.12] text-[#246E4C]',
  'Part paid': 'bg-[#F0A23B]/[0.14] text-[#945B12]',
  Unpaid: 'bg-[#E5534B]/[0.12] text-[#A42E27]',
  Waived: 'bg-[#E8ECF5] text-[#2B4373]',
  Free: 'bg-[#F1F8E0] text-[#4A6114]',
};
export const RegStatusPill = ({ status }: { status: RegStatus }) => <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${REG_STYLE[status]}`}>{status}</span>;
export const PayStatusPill = ({ status }: { status: PayStatus }) => <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${PAY_STYLE[status]}`}>{status}</span>;

/** Fields a registrant sees, given their age and answers so far. */
export function visibleFields(form: FormField[], age: number, answers: Record<string, string>) {
  return form.filter((f) => !f.prefill && f.visibleTo === 'Registrant' && (f.kind !== 'guardian' || age < 18) && (!f.showIf || answers[f.showIf.field] === f.showIf.equals));
}
export function fieldError(f: FormField, v: string | undefined) {
  if (!f.required) return '';
  if (f.kind === 'guardian' || f.kind === 'emergency') return v && v.split('·').every((p) => p.trim()) && v.includes('·') ? '' : 'Add a name and phone';
  if (f.kind === 'consent') return v === 'Yes' ? '' : 'Tick to agree';
  return v?.trim() ? '' : 'Required';
}
const box = 'h-11 w-full rounded-[12px] border border-[#DDE0E6] bg-white px-3 text-[14px] text-[#1B2A4E] outline-none focus:ring-2 focus:ring-[#A6CE39]';

/** One answer on the registration form, sized for phones. */
export function RegistrationField({ f, value, onChange, error, idPrefix }: { f: FormField; value: string; onChange: (v: string) => void; error?: string; idPrefix: string }) {
  const [tip, setTip] = useState(false);
  const id = `${idPrefix}-${f.id}`;
  const label = <>{f.label}{f.required && <span className="text-[#A42E27]"> *</span>}</>;
  const pair = value.split('·').map((p) => p.trim());
  const pick = (opts: string[], wide = true) => (
    <div className="flex flex-wrap gap-2" role="radiogroup" aria-labelledby={`${id}-l`}>
      {opts.map((o) => (
        <button key={o} type="button" role="radio" aria-checked={value === o} onClick={() => onChange(o)} className={`h-11 rounded-[12px] px-4 text-[13.5px] font-bold ${wide ? 'min-w-[72px] flex-1' : 'w-14'} ${value === o ? 'bg-[#1B2A4E] text-white' : 'border border-[#DDE0E6] bg-white text-[#363F48]'}`}>{o}</button>
      ))}
    </div>
  );
  let control;
  switch (f.kind) {
    case 'yesno':
      control = pick(['Yes', 'No']);
      break;
    case 'tshirt':
      control = pick(TSHIRT_SIZES, false);
      break;
    case 'dropdown':
      control = (
        <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={box}>
          <option value="">Choose</option>
          {(f.prefill === 'branch' ? [...BRANCHES] : f.options ?? []).map((o) => <option key={o}>{o}</option>)}
        </select>
      );
      break;
    case 'multi': {
      const set = value ? value.split('|') : [];
      control = (
        <div className="flex flex-wrap gap-2">
          {(f.options ?? []).map((o) => {
            const on = set.includes(o);
            return <button key={o} type="button" aria-pressed={on} onClick={() => onChange((on ? set.filter((y) => y !== o) : [...set, o]).join('|'))} className={`min-h-[40px] rounded-full px-4 text-[13px] font-bold ${on ? 'bg-[#1B2A4E] text-white' : 'border border-[#DDE0E6] bg-white text-[#363F48]'}`}>{o}</button>;
          })}
        </div>
      );
      break;
    }
    case 'date':
      control = <input id={id} type="date" value={value} onChange={(e) => onChange(e.target.value)} className={box} />;
      break;
    case 'number':
      control = <input id={id} inputMode="numeric" value={value} onChange={(e) => onChange(e.target.value.replace(/\D/g, ''))} className={box} />;
      break;
    case 'file':
      control = (
        <label className="flex h-11 cursor-pointer items-center gap-2 rounded-[12px] border border-dashed border-[#C3CCD9] bg-white px-3 text-[13px] font-semibold text-[#5C636B]">
          <Paperclip className="h-4 w-4" />
          <span className="truncate">{value || 'Attach a photo or PDF'}</span>
          <input id={id} type="file" accept="image/*,application/pdf" className="sr-only" onChange={(e) => onChange(e.target.files?.[0]?.name ?? '')} />
        </label>
      );
      break;
    case 'medical':
      control = <textarea id={id} rows={2} value={value} onChange={(e) => onChange(e.target.value)} placeholder="Allergies, conditions, diet" className={`${box} h-auto py-2.5`} />;
      break;
    case 'guardian':
    case 'emergency':
      control = (
        <div className="space-y-2">
          <input aria-label={`${f.label} name`} value={pair[0] ?? ''} onChange={(e) => onChange(`${e.target.value} · ${pair[1] ?? ''}`)} placeholder="Full name" className={box} />
          <input aria-label={`${f.label} phone`} inputMode="tel" value={pair[1] ?? ''} onChange={(e) => onChange(`${pair[0] ?? ''} · ${e.target.value}`)} placeholder="Phone" className={box} />
        </div>
      );
      break;
    case 'consent':
      return (
        <div>
          <div className="flex items-start gap-3">
            <input id={id} type="checkbox" checked={value === 'Yes'} onChange={(e) => onChange(e.target.checked ? 'Yes' : '')} className="mt-0.5 h-5 w-5 shrink-0 accent-[#A6CE39]" />
            <label htmlFor={id} className="flex-1 text-[13.5px] text-[#363F48]">{label}</label>
            {f.help && <button type="button" aria-label="Read the terms" aria-expanded={tip} onClick={() => setTip(!tip)} className="text-[#2B4373]"><Info className="h-4 w-4" /></button>}
          </div>
          {tip && <p className="mt-2 rounded-[10px] bg-[#1B2A4E] px-3 py-2 text-[12.5px] text-white">{f.help}</p>}
          {error && <p role="alert" className="mt-1 text-[12px] font-semibold text-[#B03A33]">{error}</p>}
        </div>
      );
    default:
      control = <input id={id} value={value} onChange={(e) => onChange(e.target.value)} className={box} />;
  }
  return (
    <div>
      <label id={`${id}-l`} htmlFor={id} className="mb-1.5 block text-[13px] font-bold text-[#1B2A4E]">{label}</label>
      {control}
      {error && <p role="alert" className="mt-1 text-[12px] font-semibold text-[#B03A33]">{error}</p>}
    </div>
  );
}
