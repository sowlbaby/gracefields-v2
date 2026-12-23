import { ReactNode } from 'react';

interface KpiCardProps {
  icon: ReactNode;
  value: string | number;
  label: string;
  helper?: string;
  delta?: string;
  deltaTone?: 'positive' | 'negative' | 'neutral';
  iconBg?: 'navy' | 'blue' | 'accent';
  onClick?: () => void;
}

const ICON_BG_CLASSES: Record<NonNullable<KpiCardProps['iconBg']>, string> = {
  navy: 'bg-[#1B2A4E] text-white',
  blue: 'bg-[#2B4373] text-white',
  accent: 'bg-[#A6CE39] text-[#1B2A4E]',
};

const DELTA_CLASSES: Record<NonNullable<KpiCardProps['deltaTone']>, string> = {
  positive: 'text-[#2F5E1A]',
  negative: 'text-[#991B1B]',
  neutral: 'text-[#5C636B]',
};

export function KpiCard({
  icon,
  value,
  label,
  helper,
  delta,
  deltaTone = 'neutral',
  iconBg = 'navy',
  onClick,
}: KpiCardProps) {
  const interactiveClasses = onClick
    ? 'cursor-pointer text-left transition-colors hover:border-[#2B4373] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B2A4E] focus-visible:ring-offset-2'
    : '';

  const content = (
    <div className="flex items-center gap-4">
      <div
        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-[10px] ${ICON_BG_CLASSES[iconBg]}`}
        aria-hidden="true"
      >
        {icon}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-2">
          <span className="tabular-nums text-2xl font-bold leading-tight text-[#1B2A4E]">
            {value}
          </span>
          {delta && (
            <span className={`text-xs font-semibold tabular-nums ${DELTA_CLASSES[deltaTone]}`}>
              {delta}
            </span>
          )}
        </div>
        <p className="truncate text-sm font-medium text-[#5C636B]">{label}</p>
        {helper && (
          <p className="mt-0.5 truncate text-xs text-[#5C636B]">{helper}</p>
        )}
      </div>
    </div>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`w-full rounded-[12px] border border-[#DDE0E6] bg-white p-5 ${interactiveClasses}`}
      >
        {content}
      </button>
    );
  }

  return (
    <div className="rounded-[12px] border border-[#DDE0E6] bg-white p-5">
      {content}
    </div>
  );
}
