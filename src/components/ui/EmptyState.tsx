import { ReactNode } from 'react';
import { Inbox } from 'lucide-react';

interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className = '',
}: EmptyStateProps) {
  return (
    <div
      className={`gf-card flex flex-col items-center justify-center px-6 py-14 text-center ${className}`}
    >
      <div
        className="mb-4 flex h-14 w-14 items-center justify-center rounded-[16px] bg-[#E8ECF5] text-[#1B2A4E]"
        aria-hidden="true"
      >
        {icon ?? <Inbox className="h-6 w-6" />}
      </div>
      <h3 className="text-[16px] font-bold text-[#1B2A4E]">{title}</h3>
      <p className="mt-1.5 max-w-md text-[13px] text-[#8A919A]">{description}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
