import { ReactNode, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Bell, LucideIcon, X } from 'lucide-react';
import { FieldPattern } from './FieldPattern';
import { ArtName, Illustration } from './Illustration';
import { useLowData } from '../../member/lowData';
import { Button, IconButton, focusDark, gutter } from './core';

/* ---------------- Header ---------------- */

/**
 * Main page header: solid navy up to the top of the screen, photo, greeting, name, branch and bell,
 * with field rows. It scrolls away; a 56px navy bar with the page name then stays.
 */
export function AppHeader({ greeting, name, branch, photo, initials, page, bell, onBell, right, stuckClassName = '', className = '', children }: { greeting: string; name: string; branch: string; photo?: string; initials: string; page: string; bell?: number; onBell?: () => void; /** Own controls in place of the bell. */ right?: ReactNode; stuckClassName?: string; className?: string; children?: ReactNode }) {
  const sentinel = useRef<HTMLDivElement>(null);
  const lowData = useLowData().on;
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    const el = sentinel.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([e]) => setStuck(!e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <>
      <div className={`fixed inset-x-0 top-0 z-30 flex h-14 items-center bg-p-navy text-p-on-navy transition-transform duration-200 ${gutter} ${stuckClassName} ${stuck ? 'translate-y-0' : '-translate-y-full'}`} style={{ paddingTop: 'var(--p-safe-top)' }} aria-hidden={!stuck} data-p-stuck-bar>
        <p className="flex-1 truncate text-center text-p-lead font-semibold">{page}</p>
      </div>
      <header className={`relative isolate overflow-hidden bg-p-navy pb-16 text-p-on-navy ${className}`} style={{ paddingTop: 'calc(20px + var(--p-safe-top))' }} data-p-header>
        <FieldPattern crop="header" className="-z-10" />
        <div className={`flex items-center gap-3 ${gutter}`}>
          {photo && !lowData ? <img src={photo} alt="" className="h-12 w-12 shrink-0 rounded-full object-cover" /> : <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-p-lemon text-p-body font-bold text-p-navy" aria-hidden="true">{initials}</span>}
          <div className="min-w-0 flex-1">
            <p className="text-p-label font-medium text-p-on-navy-quiet">{greeting}</p>
            <h1 className="truncate text-p-hero font-bold text-p-on-navy">{name}</h1>
            <p className="truncate text-p-label font-medium text-p-on-navy-quiet">{branch}</p>
          </div>
          {right ?? (onBell && <IconButton label="Notifications" icon={Bell} onDark badge={bell} onClick={onBell} />)}
        </div>
        {children}
        <div ref={sentinel} className="absolute bottom-0 h-px w-full" aria-hidden="true" />
      </header>
    </>
  );
}

/** Inner page header: navy, back button in a 44px circle, centred title, one action at most. */
export function InnerHeader({ title, onBack, action }: { title: string; onBack?: () => void; action?: ReactNode }) {
  return (
    <header className={`sticky top-0 z-30 flex min-h-14 items-center gap-2 bg-p-navy py-2 text-p-on-navy ${gutter}`} style={{ paddingTop: 'calc(8px + var(--p-safe-top))' }} data-p-inner-header>
      <div className="w-11 shrink-0">{onBack && <IconButton label="Back" icon={ArrowLeft} onDark onClick={onBack} />}</div>
      <h1 className="line-clamp-2 min-w-0 flex-1 text-center text-p-lead font-semibold text-p-on-navy">{title}</h1>
      <div className="flex w-11 shrink-0 justify-end">{action}</div>
    </header>
  );
}

/** The light sheet with 28px top corners, pulled up over the header. Pads for the bottom bar. */
export function Sheet({ children, overlap = true, bar = true }: { children: ReactNode; overlap?: boolean; bar?: boolean }) {
  return (
    <div className={`relative rounded-t-p-sheet bg-p-page pt-5 ${overlap ? '-mt-7' : ''} ${gutter}`} style={{ paddingBottom: bar ? 'calc(var(--p-bar) + var(--p-safe-bottom) + 24px)' : '24px' }} data-p-sheet>
      <div className="mx-auto max-w-xl space-y-7">{children}</div>
    </div>
  );
}

/* ---------------- Bottom bar ---------------- */

export interface BarItem {
  id: string;
  label: string;
  icon: LucideIcon;
  /** The centre item: a larger lemon circle inside the bar. */
  centre?: boolean;
  badge?: number;
}

/**
 * Solid navy, full width, 28px top corners, 72px plus the safe area. Up to 5 items, always labelled.
 * Active: lemon pill behind a navy, filled icon, white bold label. Check in sits inside the bar.
 */
export function BottomBar({ items, active, onPick, fixed = true }: { items: BarItem[]; active: string; onPick: (id: string) => void; fixed?: boolean }) {
  return (
    <nav aria-label="Main" className={`${fixed ? 'fixed inset-x-0 bottom-0 z-40' : 'relative'} rounded-t-p-sheet bg-p-navy`} style={{ paddingBottom: 'var(--p-safe-bottom)' }} data-p-bottombar>
      <ul className="mx-auto grid min-h-18 max-w-xl" style={{ gridTemplateColumns: `repeat(${Math.min(items.length, 5)}, minmax(0, 1fr))` }}>
        {items.slice(0, 5).map((it) => {
          const on = it.id === active;
          const Icon = it.icon;
          return (
            <li key={it.id} className="flex">
              <button type="button" onClick={() => onPick(it.id)} aria-current={on ? 'page' : undefined} className={`p-press relative flex min-w-0 flex-1 flex-col items-center justify-center gap-1 ${focusDark}`} data-p-bar={it.id}>
                {it.centre ? (
                  <span className={`-mt-1 flex h-12 w-12 items-center justify-center rounded-full bg-p-lemon text-p-navy ${on ? 'ring-4 ring-p-blue' : ''}`}>
                    <Icon className="h-6 w-6" strokeWidth={2.25} aria-hidden="true" />
                  </span>
                ) : (
                  <span className={`flex h-8 w-full max-w-14 items-center justify-center rounded-full ${on ? 'bg-p-lemon text-p-navy' : 'text-p-on-navy-quiet'}`}>
                    <Icon className="h-6 w-6" strokeWidth={2} fill={on ? 'var(--color-p-lemon-band)' : 'none'} aria-hidden="true" />
                  </span>
                )}
                <span className={`max-w-full truncate px-1 text-p-label ${on ? 'font-bold text-p-on-navy' : 'font-medium text-p-on-navy-quiet'}`}>{it.label}</span>
                {!!it.badge && <span className="absolute right-[18%] top-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-p-lemon px-1 text-p-label font-bold text-p-navy">{it.badge > 9 ? '9+' : it.badge}<span className="sr-only"> new</span></span>}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/* ---------------- Bottom sheet ---------------- */

/** A sheet from the bottom with 28px top corners. Esc and the backdrop close it; focus moves in. */
export function BottomSheet({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: ReactNode }) {
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null;
    panel.current?.focus();
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('keydown', key);
      before?.focus?.();
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center" data-p-bottomsheet>
      <button type="button" aria-label="Close" tabIndex={-1} onClick={onClose} className="absolute inset-0 h-full w-full cursor-default bg-p-navy/50" />
      <div ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} className={`animate-p-sheet relative max-h-[88vh] w-full max-w-xl overflow-y-auto rounded-t-p-sheet bg-p-card pt-3 outline-none ${gutter}`} style={{ paddingBottom: 'calc(20px + var(--p-safe-bottom))' }}>
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-p-line" aria-hidden="true" />
        <div className="mb-4 flex items-center gap-3">
          <h2 className="flex-1 text-p-title font-bold text-p-navy">{title}</h2>
          <IconButton label="Close" icon={X} onClick={onClose} className="border border-p-line" />
        </div>
        {children}
      </div>
    </div>
  );
}

/* ---------------- Result ---------------- */

/** Full navy or lemon screen, drawing or tick, short message, one next step. */
export function SuccessScreen({ tone = 'navy', title, detail, art, tick = true, action, actionLabel, onAction, fill = true, still = false, className = '', children }: { tone?: 'navy' | 'lemon'; title: string; detail?: string; art?: ArtName; tick?: boolean; action?: ReactNode; actionLabel?: string; onAction?: () => void; fill?: boolean; /** No movement or vibration: care, giving and safety pages. */ still?: boolean; className?: string; /** Anything below the next step, such as a quiet second choice. */ children?: ReactNode }) {
  const navy = tone === 'navy';
  useEffect(() => {
    // A short vibration once, where the phone supports it.
    if (tick && fill && !still && typeof navigator !== 'undefined' && 'vibrate' in navigator && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) navigator.vibrate?.(30);
  }, [tick, fill, still]);
  return (
    <section role="status" className={`relative isolate flex flex-col overflow-hidden ${fill ? 'min-h-dvh' : 'min-h-130 rounded-p-hero'} ${navy ? 'bg-p-navy text-p-on-navy' : 'bg-p-lemon text-p-navy'} ${gutter} ${className}`} style={{ paddingTop: 'calc(48px + var(--p-safe-top))', paddingBottom: 'calc(24px + var(--p-safe-bottom))' }} data-p-success={tone}>
      <FieldPattern tone={tone} crop="full" moving={!still} className="-z-10" />
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        {tick && (
          <svg viewBox="0 0 96 96" className="h-24 w-24" aria-hidden="true">
            <circle cx="48" cy="48" r="46" fill={navy ? 'var(--color-p-lemon)' : 'var(--color-p-navy)'} />
            <path d="M28 49 L42 63 L69 34" fill="none" stroke={navy ? 'var(--color-p-navy)' : 'var(--color-p-lemon)'} strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="60" className={still ? '' : 'animate-p-tick'} />
          </svg>
        )}
        {art && !tick && <Illustration name={art} large className="h-[160px] w-auto max-w-full" />}
        <h1 className={`mt-6 max-w-xs text-p-hero font-bold ${navy ? 'text-p-on-navy' : 'text-p-navy'}`}>{title}</h1>
        {detail && <p className={`mt-2 max-w-xs text-p-body ${navy ? 'text-p-on-navy-quiet' : 'text-p-navy'}`}>{detail}</p>}
      </div>
      <div className="mx-auto w-full max-w-xl">
        {action ?? (actionLabel && <Button tone={navy ? 'lemon' : 'navy'} onClick={onAction}>{actionLabel}</Button>)}
        {children}
      </div>
    </section>
  );
}
