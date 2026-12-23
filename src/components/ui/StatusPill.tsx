import { StatusVariant } from '../../types';

interface StatusPillProps {
  label: string;
  variant?: StatusVariant;
  className?: string;
}

// 12% soft status tints per exact design tokens
const VARIANT_CLASSES: Record<StatusVariant, string> = {
  active: 'bg-[#3BA776]/[0.12] text-[#246E4C]',
  accent: 'bg-[#A6CE39] text-[#1B2A4E]',
  warning: 'bg-[#F0A23B]/[0.14] text-[#945B12]',
  danger: 'bg-[#E5534B]/[0.12] text-[#A42E27]',
  info: 'bg-[#E8ECF5] text-[#1B2A4E]',
  neutral: 'bg-[#F2F4F8] text-[#5C636B]',
};

export function StatusPill({
  label,
  variant = 'neutral',
  className = '',
}: StatusPillProps) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold leading-none ${VARIANT_CLASSES[variant]} ${className}`}
    >
      {label}
    </span>
  );
}
