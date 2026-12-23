import { AlertTriangle, RotateCw } from 'lucide-react';

interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
}

export function ErrorState({
  title = 'Could not load this view',
  message,
  onRetry,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center rounded-[12px] border border-[#FECACA] bg-white px-6 py-10 text-center"
    >
      <div
        className="mb-3 flex h-12 w-12 items-center justify-center rounded-[10px] bg-[#FEE2E2] text-[#991B1B]"
        aria-hidden="true"
      >
        <AlertTriangle className="h-6 w-6" />
      </div>
      <h3 className="text-base font-bold text-[#1B2A4E]">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-[#5C636B]">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 inline-flex items-center gap-2 rounded-[8px] border border-[#DDE0E6] bg-white px-4 py-2 text-sm font-semibold text-[#1B2A4E] transition-colors hover:bg-[#F2F3F7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B2A4E]"
        >
          <RotateCw className="h-4 w-4" />
          Try again
        </button>
      )}
    </div>
  );
}
