import { ReactNode } from 'react';
import { Check, Minus, Plus } from 'lucide-react';

/** Shared pieces for the service type and event wizards. */
export function StepRail<S extends string>({ steps, labels, step, problems, onStep }: { steps: S[]; labels: Record<S, string>; step: S; problems: Partial<Record<S, string>>; onStep: (s: S) => void }) {
  const index = steps.indexOf(step);
  return (
    <ol className="flex flex-wrap gap-1 rounded-[26px] bg-white p-1.5 ring-1 ring-[#E6EAF2]" aria-label={`Wizard steps, step ${index + 1} of ${steps.length}`}>
      {steps.map((s, i) => {
        const isDone = i < index;
        const reachable = i <= index || !steps.slice(0, i).some((p) => problems[p]);
        return (
          <li key={s} className="shrink-0">
            <button
              type="button"
              aria-current={s === step ? 'step' : undefined}
              disabled={!reachable}
              onClick={() => onStep(s)}
              className={`inline-flex min-h-[40px] items-center gap-2 whitespace-nowrap rounded-full px-2 text-[13px] sm:px-4 font-bold transition-colors disabled:opacity-40 ${s === step ? 'bg-[#1B2A4E] text-white' : 'text-[#5C636B] hover:bg-[#F2F4F8]'}`}
            >
              <span className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] ${isDone ? 'bg-[#A6CE39] text-[#1B2A4E]' : s === step ? 'bg-white/20' : 'bg-[#F2F4F8]'}`}>
                {isDone ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : i + 1}
              </span>
              <span className={s === step ? '' : 'sr-only sm:not-sr-only'}>{labels[s]}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

export function StepTitle({ title, hint }: { title: string; hint: string }) {
  return (
    <div className="mb-5">
      <h3 className="text-[18px] font-bold text-[#1B2A4E]">{title}</h3>
      <p className="text-[13px] text-[#5C636B]">{hint}</p>
    </div>
  );
}
export function Chip({ on, onClick, children, label }: { on: boolean; onClick: () => void; children: ReactNode; label?: string }) {
  return (
    <button type="button" aria-pressed={on} aria-label={label} onClick={onClick} className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-4 text-[13px] font-bold transition-colors ${on ? 'bg-[#1B2A4E] text-white' : 'bg-white text-[#363F48] ring-1 ring-[#DDE0E6] hover:ring-[#C3CCD9]'}`}>
      {children}
    </button>
  );
}
export function Stepper({ value, onChange, min = 0, step = 5, label }: { value: number; onChange: (n: number) => void; min?: number; step?: number; label: string }) {
  return (
    <div className="inline-flex items-center rounded-full border border-[#DDE0E6]">
      <button type="button" aria-label={`Less ${label}`} onClick={() => onChange(Math.max(min, value - step))} className="flex h-9 w-9 items-center justify-center text-[#2B4373]"><Minus className="h-3.5 w-3.5" /></button>
      <input aria-label={label} value={value} onChange={(e) => onChange(Math.max(min, Number(e.target.value.replace(/\D/g, '')) || 0))} className="w-10 bg-transparent text-center text-[13px] font-bold tabular-nums text-[#1B2A4E] outline-none" inputMode="numeric" />
      <button type="button" aria-label={`More ${label}`} onClick={() => onChange(value + step)} className="flex h-9 w-9 items-center justify-center text-[#2B4373]"><Plus className="h-3.5 w-3.5" /></button>
    </div>
  );
}

export function Toggle({ on, onChange, label, hint }: { on: boolean; onChange: (v: boolean) => void; label: string; hint: string }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4 rounded-[14px] border border-[#DDE0E6] p-4">
      <span>
        <span className="block text-[13px] font-bold text-[#1B2A4E]">{label}</span>
        <span className="block text-[12.5px] text-[#5C636B]">{hint}</span>
      </span>
      <input type="checkbox" role="switch" checked={on} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
      <span aria-hidden="true" className={`relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-[#A6CE39] ${on ? 'bg-[#A6CE39]' : 'bg-[#D5DAE2]'}`}>
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${on ? 'left-[22px]' : 'left-0.5'}`} />
      </span>
    </label>
  );
}

