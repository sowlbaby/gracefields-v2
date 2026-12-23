import { ReactNode, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Clock,
  Info,
  RotateCcw,
} from 'lucide-react';
import { Modal } from '../ui';

/* === Small "i" tooltip — replaces on-screen helper paragraphs === */
export function InfoTooltip({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [open]);

  return (
    <span
      ref={wrapRef}
      className="relative inline-flex items-center"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={text}
        className="flex h-5 w-5 items-center justify-center rounded-full bg-[#E8ECF5] text-[#2B4373] transition-colors hover:bg-[#1B2A4E] hover:text-white"
      >
        <Info className="h-3 w-3" strokeWidth={2.5} />
      </button>
      {open && (
        <span
          role="tooltip"
          className="pointer-events-none absolute bottom-full left-1/2 z-40 mb-2 w-56 -translate-x-1/2 rounded-[12px] bg-[#1B2A4E] px-3 py-2 text-[11.5px] font-medium leading-snug text-white shadow-[0_10px_28px_rgba(27,42,78,0.28)]"
        >
          {text}
        </span>
      )}
    </span>
  );
}

/* === Small titled Settings card (3 to 6 related fields max) === */
interface SettingsCardProps {
  title: string;
  tooltip?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}

export function SettingsCard({
  title,
  tooltip,
  action,
  children,
  className = '',
}: SettingsCardProps) {
  return (
    <section className={`gf-card p-6 ${className}`}>
      <div className="mb-5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <h3 className="text-[16px] font-semibold text-[#1B2A4E]">{title}</h3>
          {tooltip && <InfoTooltip text={tooltip} />}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

/* === Subtle label wrapper with optional "i" tooltip (max 3-word label) === */
export function SettingField({
  id,
  label,
  tooltip,
  required = false,
  children,
}: {
  id: string;
  label: string;
  tooltip?: string;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-1.5">
        <label
          htmlFor={id}
          className="text-[12px] font-bold uppercase tracking-[0.05em] text-[#2B4373]"
        >
          {label}
        </label>
        {required && (
          <span
            className="inline-block h-1.5 w-1.5 rounded-full bg-[#A6CE39] ring-1 ring-[#1B2A4E]/30"
            aria-hidden="true"
          />
        )}
        {tooltip && <InfoTooltip text={tooltip} />}
      </div>
      {children}
    </div>
  );
}

/* === Secondary left menu card (floating white panel) === */
export interface SubNavItem {
  id: string;
  label: string;
  icon: ReactNode;
  badge?: string;
}

export function SettingsSubNav({
  title,
  items,
  activeId,
  onSelect,
}: {
  title: string;
  items: SubNavItem[];
  activeId: string;
  onSelect: (id: string) => void;
}) {
  return (
    <aside className="lg:w-[236px] lg:shrink-0">
      <nav
        aria-label={`${title} sections`}
        className="gf-card p-3 lg:sticky lg:top-6"
      >
        <p className="hidden px-3 pb-2 pt-1 text-[11px] font-bold uppercase tracking-[0.1em] text-[#8A919A] lg:block">
          {title}
        </p>
        <div className="flex gap-1.5 overflow-x-auto lg:flex-col lg:overflow-visible gf-scroll">
          {items.map((item) => {
            const active = item.id === activeId;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelect(item.id)}
                className={`flex min-h-[42px] shrink-0 items-center justify-between gap-2.5 rounded-[14px] px-3.5 text-left text-[13.5px] font-semibold transition-all ${
                  active
                    ? 'bg-[#1B2A4E] text-white shadow-[0_6px_16px_rgba(27,42,78,0.18)]'
                    : 'text-[#363F48] hover:bg-[#F2F4F8] hover:text-[#1B2A4E]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <span
                    className={`flex h-7 w-7 items-center justify-center rounded-[10px] ${
                      active
                        ? 'bg-[#A6CE39] text-[#1B2A4E]'
                        : 'bg-[#F2F4F8] text-[#2B4373]'
                    }`}
                  >
                    {item.icon}
                  </span>
                  <span className="whitespace-nowrap">{item.label}</span>
                </span>
                {item.badge && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      active
                        ? 'bg-white/15 text-white'
                        : 'bg-[#F1F8E0] text-[#1B2A4E]'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>
    </aside>
  );
}

/* === Bottom audit line required on every Settings section === */
export function SettingsAuditFooter({
  lastChanged = 'Ama Owusu, 12 Dec',
}: {
  lastChanged?: string;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-1 pt-2 text-[12px] font-medium text-[#8A919A]">
      <span className="inline-flex items-center gap-1.5">
        <Clock className="h-3.5 w-3.5" />
        Last changed by {lastChanged}
      </span>
      <span className="rounded-full bg-[#E8ECF5] px-2.5 py-0.5 text-[11px] font-semibold text-[#2B4373]">
        Sample data
      </span>
    </div>
  );
}

/* === Sticky bottom save bar — visible ONLY when unsaved changes exist === */
export function StickySaveBar({
  dirty,
  onDiscard,
  onSave,
}: {
  dirty: boolean;
  onDiscard: () => void;
  onSave: () => void;
}) {
  if (!dirty) return null;

  return (
    <div className="fixed bottom-5 left-1/2 z-40 w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 lg:left-[calc(50%+126px)]">
      <div
        className="gf-hero-gradient gf-modal-panel flex items-center justify-between gap-4 rounded-full px-5 py-3 text-white"
        style={{ boxShadow: '0 16px 40px rgba(27, 42, 78, 0.34)' }}
      >
        <div className="flex items-center gap-2.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#A6CE39]" />
          <span className="text-[13.5px] font-semibold">Unsaved changes</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onDiscard}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-white/12 px-4 text-[12.5px] font-semibold text-white transition-colors hover:bg-white/20"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Discard
          </button>
          <button
            type="button"
            onClick={onSave}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#A6CE39] px-5 text-[12.5px] font-bold text-[#1B2A4E] transition-colors hover:bg-[#96BC2F]"
          >
            <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
            Save
          </button>
        </div>
      </div>
    </div>
  );
}

/* === Reusable Danger Zone card with type-to-confirm modal === */
export function DangerZoneCard({
  title,
  actionLabel,
  confirmName,
  onConfirm,
  tooltip,
}: {
  title: string;
  actionLabel: string;
  confirmName: string;
  onConfirm: () => void;
  tooltip?: string;
}) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const matches = typed.trim().toLowerCase() === confirmName.trim().toLowerCase();

  return (
    <>
      <section className="rounded-[20px] bg-[#E5534B]/[0.08] p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-[#E5534B]/15 text-[#B42318]">
              <AlertTriangle className="h-5 w-5" />
            </span>
            <div className="flex items-center gap-2">
              <h3 className="text-[15px] font-bold text-[#8E1C16]">
                Danger zone · {title}
              </h3>
              {tooltip && <InfoTooltip text={tooltip} />}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setTyped('');
              setOpen(true);
            }}
            className="min-h-[40px] rounded-full bg-[#E5534B] px-5 text-[12.5px] font-bold text-white transition-colors hover:bg-[#c93e37]"
          >
            {actionLabel}
          </button>
        </div>
      </section>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        eyebrow="Confirm Action"
        title={actionLabel}
        icon={<AlertTriangle className="h-5 w-5" />}
        footer={
          <>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-full border border-[#E3E8F2] bg-white px-5 py-2.5 text-[13px] font-semibold text-[#363F48]"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!matches}
              onClick={() => {
                onConfirm();
                setOpen(false);
              }}
              className="rounded-full bg-[#E5534B] px-5 py-2.5 text-[13px] font-bold text-white transition-opacity disabled:cursor-not-allowed disabled:opacity-40"
            >
              Confirm
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <p className="text-[13.5px] text-[#363F48]">
            Type <strong className="text-[#1B2A4E]">{confirmName}</strong> to confirm.
          </p>
          <input
            type="text"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder={confirmName}
            className="gf-input"
          />
        </div>
      </Modal>
    </>
  );
}
