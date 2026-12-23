import { ReactNode, useEffect } from 'react';
import { Sparkles, X } from 'lucide-react';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  icon?: ReactNode;
  eyebrow?: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
}

const SIZE_CLASSES: Record<NonNullable<ModalProps['size']>, string> = {
  sm: 'max-w-md',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
};

export function Modal({
  open,
  onClose,
  title,
  description,
  icon,
  eyebrow = 'Gracefields Chapel CMS',
  children,
  footer,
  size = 'md',
}: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gf-modal-title"
    >
      <div
        className="gf-modal-backdrop fixed inset-0 bg-[#0F1B35]/50 backdrop-blur-[4px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className={`gf-modal-panel relative z-10 flex max-h-[90vh] w-full flex-col overflow-hidden rounded-[26px] bg-white ${SIZE_CLASSES[size]}`}
        style={{ boxShadow: '0 28px 70px rgba(15, 27, 53, 0.30)' }}
      >
        {/* Signature Gracefields Navy Header Band */}
        <div className="gf-hero-gradient relative overflow-hidden px-6 pt-5 pb-5 text-white sm:px-7">
          <div
            className="pointer-events-none absolute -top-10 -right-10 h-36 w-36 rounded-full bg-[#A6CE39]/14 blur-2xl"
            aria-hidden="true"
          />
          <div className="relative flex items-start justify-between gap-4">
            <div className="flex min-w-0 items-start gap-3.5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-[#A6CE39] text-[#1B2A4E] shadow-[0_6px_16px_rgba(166,206,57,0.28)]">
                {icon ?? <Sparkles className="h-5 w-5" />}
              </span>
              <div className="min-w-0">
                <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#A6CE39]">
                  {eyebrow}
                </p>
                <h2
                  id="gf-modal-title"
                  className="mt-0.5 truncate text-[19px] font-bold leading-snug text-white"
                >
                  {title}
                </h2>
                {description && (
                  <p className="mt-0.5 text-[12.5px] leading-snug text-white/75">
                    {description}
                  </p>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/12 text-white transition-colors hover:bg-[#A6CE39] hover:text-[#1B2A4E]"
            >
              <X className="h-4 w-4" strokeWidth={2.5} />
            </button>
          </div>
          {/* Lemon green bottom accent strip */}
          <div
            className="absolute bottom-0 left-0 right-0 h-[3px] bg-gradient-to-r from-[#A6CE39] via-[#A6CE39]/60 to-transparent"
            aria-hidden="true"
          />
        </div>

        {/* Body */}
        <div className="gf-scroll flex-1 overflow-y-auto px-6 py-5 sm:px-7 sm:py-6">
          {children}
        </div>

        {/* Branded Action Bar Footer */}
        {footer && (
          <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#E8ECF5] bg-[#F6F8FC] px-6 py-4 sm:px-7">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
