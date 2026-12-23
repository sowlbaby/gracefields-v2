import { ReactNode } from 'react';
import { AlertCircle } from 'lucide-react';

interface FormFieldProps {
  id: string;
  label: string;
  required?: boolean;
  helper?: string;
  error?: string;
  prefix?: ReactNode;
  children: ReactNode;
}

export function FormField({
  id,
  label,
  required = false,
  helper,
  error,
  prefix,
  children,
}: FormFieldProps) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={id}
          className="inline-flex items-center gap-1.5 text-[11.5px] font-bold uppercase tracking-[0.06em] text-[#2B4373]"
        >
          <span>{label}</span>
          {required && (
            <>
              <span
                className="inline-block h-1.5 w-1.5 rounded-full bg-[#A6CE39] ring-1 ring-[#1B2A4E]/30"
                aria-hidden="true"
              />
              <span className="sr-only"> (required)</span>
            </>
          )}
        </label>
        {helper && !error && (
          <span className="text-[11px] font-medium text-[#8A919A]">
            {helper}
          </span>
        )}
      </div>

      {prefix ? (
        <div className="relative flex items-center">
          <span className="pointer-events-none absolute left-3.5 flex items-center text-[13px] font-bold text-[#2B4373]">
            {prefix}
          </span>
          <div className="w-full [&_input]:pl-12 [&_select]:pl-11">{children}</div>
        </div>
      ) : (
        children
      )}

      {error && (
        <p
          className="flex items-center gap-1.5 rounded-[10px] bg-[#E5534B]/10 px-3 py-1.5 text-xs font-semibold text-[#B42318]"
          role="alert"
        >
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
}

interface GfFormSectionProps {
  title: string;
  description?: string;
  badge?: string;
  children: ReactNode;
  className?: string;
}

export function GfFormSection({
  title,
  description,
  badge,
  children,
  className = '',
}: GfFormSectionProps) {
  return (
    <div className={`gf-form-section space-y-4 ${className}`}>
      <div className="flex items-center justify-between gap-2 border-b border-[#E6EAF2] pb-2.5">
        <div>
          <p className="text-[13px] font-bold text-[#1B2A4E]">{title}</p>
          {description && (
            <p className="text-[11.5px] text-[#8A919A]">{description}</p>
          )}
        </div>
        {badge && (
          <span className="rounded-full bg-[#F1F8E0] px-2.5 py-0.5 text-[11px] font-bold text-[#1B2A4E]">
            {badge}
          </span>
        )}
      </div>
      {children}
    </div>
  );
}

interface GfToggleProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description?: string;
  ariaLabel?: string;
}

export function GfToggle({
  checked,
  onChange,
  label,
  description,
  ariaLabel,
}: GfToggleProps) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-[14px] border border-[#E3E8F2] bg-[#F6F8FC] px-4 py-3 transition-colors hover:bg-white">
      <div className="min-w-0">
        <p className="text-[13px] font-semibold text-[#1B2A4E]">{label}</p>
        {description && (
          <p className="mt-0.5 text-[11.5px] text-[#8A919A]">{description}</p>
        )}
      </div>
      <button
        type="button"
        role="switch"
        aria-label={ariaLabel || label}
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative h-7 w-12 shrink-0 rounded-full p-0.5 transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#A6CE39]/35 ${
          checked ? 'bg-[#1B2A4E]' : 'bg-[#CBD4E4]'
        }`}
      >
        <span
          className={`flex h-6 w-6 items-center justify-center rounded-full transition-transform ${
            checked
              ? 'translate-x-5 bg-[#A6CE39]'
              : 'translate-x-0 bg-white shadow-sm'
          }`}
        />
      </button>
    </div>
  );
}

interface GfSegmentedProps<T extends string> {
  options: readonly T[];
  value: T;
  onChange: (value: T) => void;
  columns?: 2 | 3 | 4;
  size?: 'sm' | 'md';
}

export function GfSegmented<T extends string>({
  options,
  value,
  onChange,
  columns,
  size = 'md',
}: GfSegmentedProps<T>) {
  const gridClass =
    columns === 2
      ? 'grid grid-cols-2'
      : columns === 3
        ? 'grid grid-cols-3'
        : columns === 4
          ? 'grid grid-cols-4'
          : 'inline-flex flex-wrap';

  return (
    <div
      className={`${gridClass} gap-1 rounded-[14px] border border-[#E3E8F2] bg-[#F2F4F8] p-1`}
    >
      {options.map((opt) => {
        const active = value === opt;
        return (
          <button
            key={opt}
            type="button"
            onClick={() => onChange(opt)}
            className={`${
              size === 'sm' ? 'min-h-[34px] px-3 text-xs' : 'min-h-[38px] px-3.5 text-[12.5px]'
            } rounded-[10px] font-bold transition-all ${
              active
                ? 'bg-[#1B2A4E] text-white shadow-[0_4px_12px_rgba(27,42,78,0.18)]'
                : 'text-[#5C636B] hover:bg-white/70 hover:text-[#1B2A4E]'
            }`}
          >
            {opt}
          </button>
        );
      })}
    </div>
  );
}

export const inputBaseClasses = 'gf-input';
