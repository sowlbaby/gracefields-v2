import { FormEvent, ReactNode } from 'react';
import { Minus, Plus } from 'lucide-react';
import { CardHeader } from '../dashboard/ZonePrimitives';
import { softTileClass } from './attendanceUi';
import { HEADCOUNT_FIELDS, HeadcountValues } from '../../data/attendanceData';

export const EMPTY_HEADCOUNT: HeadcountValues = { men: 0, women: 0, youth: 0, children: 0, visitors: 0 };

export const headcountTotal = (v: HeadcountValues) => HEADCOUNT_FIELDS.reduce((sum, f) => sum + v[f.key], 0);

interface HeadcountFormProps {
  values: HeadcountValues;
  onChange: (values: HeadcountValues) => void;
  note: string;
  onNoteChange: (note: string) => void;
  onSubmit: () => void;
  disabled?: boolean;
  /** Rendered above the steppers, e.g. a service selector. */
  header?: ReactNode;
  className?: string;
}

/** Steppers per demographic with an automatic total. Always tagged Headcount for reports. */
export function HeadcountForm({
  values,
  onChange,
  note,
  onNoteChange,
  onSubmit,
  disabled = false,
  header,
  className = '',
}: HeadcountFormProps) {
  const total = headcountTotal(values);
  const set = (key: keyof HeadcountValues, n: number) => onChange({ ...values, [key]: Math.max(0, n) });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit();
  };

  return (
    <form onSubmit={handleSubmit} className={`gf-card p-6 ${className}`}>
      <CardHeader
        title="Headcount"
        action={
          <span className="rounded-full bg-[#F0A23B]/14 px-2.5 py-1 text-[11px] font-bold text-[#945B12]">
            Tagged Headcount in reports
          </span>
        }
      />
      {header}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {HEADCOUNT_FIELDS.map((f) => (
          <div key={f.key} className={`${softTileClass} flex items-center justify-between gap-3 p-3 pl-4`}>
            <span className="text-[13.5px] font-bold text-[#1B2A4E]">{f.label}</span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label={`Decrease ${f.label}`}
                disabled={disabled}
                onClick={() => set(f.key, values[f.key] - 1)}
                className="flex h-11 w-11 items-center justify-center rounded-full border border-[#DDE0E6] bg-white text-[#1B2A4E] hover:bg-[#F2F4F8] disabled:opacity-40"
              >
                <Minus className="h-4 w-4" />
              </button>
              <input
                type="number"
                min={0}
                inputMode="numeric"
                disabled={disabled}
                aria-label={f.label}
                value={values[f.key]}
                onChange={(e) => set(f.key, Number(e.target.value) || 0)}
                className="h-11 w-20 rounded-[10px] border border-[#DDE0E6] bg-white text-center text-[15px] font-bold tabular-nums text-[#1B2A4E] outline-none focus:border-[#A6CE39]"
              />
              <button
                type="button"
                aria-label={`Increase ${f.label}`}
                disabled={disabled}
                onClick={() => set(f.key, values[f.key] + 1)}
                className="flex h-11 w-11 items-center justify-center rounded-full bg-[#1B2A4E] text-white hover:bg-[#2B4373] disabled:opacity-40"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
        <div className="flex items-center justify-between rounded-[12px] bg-[#1B2A4E] p-3 pl-4 text-white">
          <span className="text-[13.5px] font-bold">Total</span>
          <span className="pr-2 text-[24px] font-extrabold tabular-nums">{total.toLocaleString('en-GH')}</span>
        </div>
      </div>
      <label className="mt-4 block">
        <span className="text-[12px] font-bold text-[#5C636B]">Note</span>
        <input
          value={note}
          disabled={disabled}
          onChange={(e) => onNoteChange(e.target.value)}
          placeholder="Optional"
          className="mt-1.5 h-11 w-full rounded-[12px] border border-[#DDE0E6] bg-[#F7F8FB] px-4 text-[13px] outline-none focus:border-[#A6CE39] focus:bg-white"
        />
      </label>
      <div className="mt-5 flex justify-end">
        <button
          type="submit"
          disabled={disabled || total === 0}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#A6CE39] px-6 text-[13px] font-bold text-[#1B2A4E] hover:bg-[#96BC2F] disabled:cursor-not-allowed disabled:opacity-40"
        >
          Save headcount
        </button>
      </div>
    </form>
  );
}
