import { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, useId } from 'react';
import { AlertTriangle, Check, Clock, Info, Loader2, LucideIcon, WifiOff, XCircle } from 'lucide-react';
import { ArtName, Illustration } from './Illustration';
import { useLowData } from '../../member/lowData';
import { FieldPattern } from './FieldPattern';

/**
 * Shared phone components (PWA redesign Part 4). Colours, sizes and radius come from src/pwa/tokens.css.
 * Every one handles default, pressed, focus, disabled, loading and long text.
 */

export type Soft = 'blue' | 'lemon' | 'teal' | 'amber' | 'rose' | 'purple';
/** Each feature keeps its soft colour everywhere. */
export const FEATURE_SOFT = {
  services: 'blue',
  attendance: 'blue',
  checkin: 'lemon',
  groups: 'lemon',
  journey: 'teal',
  classes: 'teal',
  events: 'amber',
  duties: 'amber',
  prayer: 'rose',
  care: 'rose',
  family: 'purple',
  children: 'purple',
} as const satisfies Record<string, Soft>;
const SOFT_BG: Record<Soft, string> = { blue: 'bg-p-soft-blue', lemon: 'bg-p-soft-lemon', teal: 'bg-p-soft-teal', amber: 'bg-p-soft-amber', rose: 'bg-p-soft-rose', purple: 'bg-p-soft-purple' };
const SOFT_DEEP: Record<Soft, string> = { blue: 'text-p-blue', lemon: 'text-p-navy', teal: 'text-p-deep-teal', amber: 'text-p-deep-amber', rose: 'text-p-deep-rose', purple: 'text-p-deep-purple' };

/** Focus ring: navy on light, lemon on navy. */
export const focusLight = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-p-navy';
export const focusDark = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-p-lemon';
export const gutter = 'px-4 p-sm:px-5';

/* ---------------- Buttons ---------------- */

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { loading?: boolean; icon?: LucideIcon; tone?: 'lemon' | 'white' | 'navy' | 'ghost'; /** Full width (default) or as wide as its words. */ block?: boolean };
const BTN: Record<NonNullable<BtnProps['tone']>, string> = {
  // One solid lemon button per screen.
  lemon: `bg-p-lemon text-p-navy hover:bg-p-lemon-band ${focusLight}`,
  white: `border border-p-line bg-p-card text-p-navy hover:bg-p-page ${focusLight}`,
  navy: `bg-p-navy text-p-on-navy hover:bg-p-blue ${focusLight}`,
  ghost: `bg-transparent text-p-navy underline-offset-4 hover:underline ${focusLight}`,
};

export function Button({ loading, icon: Icon, tone = 'lemon', block = true, className = '', children, disabled, ...p }: BtnProps) {
  return (
    <button
      type="button"
      {...p}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`p-press inline-flex min-h-13 ${block ? 'w-full' : 'w-auto'} items-center justify-center gap-2 rounded-p-ctl px-5 text-center text-p-body font-bold disabled:cursor-not-allowed disabled:opacity-50 ${BTN[tone]} ${className}`}
    >
      {loading ? <Loader2 className="h-5 w-5 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : Icon && <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />}
      <span className="min-w-0">{children}</span>
    </button>
  );
}

/** A round icon button (Back, Close, bell). Always needs a screen reader label. */
export function IconButton({ label, icon: Icon, onDark = false, className = '', badge, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; icon: LucideIcon; onDark?: boolean; badge?: number }) {
  return (
    <button type="button" aria-label={badge ? `${label}, ${badge} new` : label} {...p} className={`p-press relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${onDark ? `bg-p-blue text-p-on-navy ${focusDark}` : `bg-p-card text-p-navy ${focusLight}`} disabled:opacity-50 ${className}`}>
      <Icon className="h-6 w-6" aria-hidden="true" />
      {!!badge && <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-p-lemon px-1 text-p-label font-bold text-p-navy" aria-hidden="true">{badge > 9 ? '9+' : badge}</span>}
    </button>
  );
}

/* ---------------- Field ---------------- */

export function TextField({ label, hint, error, className = '', ...p }: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string; error?: string }) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-p-body font-bold text-p-navy">{label}</label>
      <input
        id={id}
        aria-invalid={!!error || undefined}
        aria-describedby={error || hint ? `${id}-note` : undefined}
        {...p}
        className={`min-h-13 w-full rounded-p-ctl border bg-p-card px-4 text-p-body text-p-text placeholder:text-p-quiet disabled:bg-p-page disabled:text-p-quiet ${error ? 'border-p-stop' : 'border-p-field'} ${focusLight} focus-visible:border-p-navy`}
      />
      {(error || hint) && (
        <p id={`${id}-note`} role={error ? 'alert' : undefined} className={`mt-1.5 flex items-start gap-1.5 text-p-label font-medium ${error ? 'text-p-stop' : 'text-p-quiet'}`}>
          {error && <XCircle className="mt-px h-4 w-4 shrink-0" aria-hidden="true" />}
          {error ?? hint}
        </p>
      )}
    </div>
  );
}

/* ---------------- Status ---------------- */

const PILL = {
  ok: { cls: 'bg-p-ok-soft text-p-ok', icon: Check },
  wait: { cls: 'bg-p-wait-soft text-p-wait', icon: Clock },
  stop: { cls: 'bg-p-stop-soft text-p-stop', icon: AlertTriangle },
  info: { cls: 'bg-p-soft-blue text-p-navy', icon: Info },
} as const;

/** Icon and words together, never colour alone. */
export function StatusPill({ tone, children }: { tone: keyof typeof PILL; children: ReactNode }) {
  const { cls, icon: Icon } = PILL[tone];
  return (
    <span className={`inline-flex max-w-full items-center gap-1.5 rounded-full px-3 py-1 text-p-label font-bold ${cls}`}>
      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span className="truncate">{children}</span>
    </span>
  );
}

export function OfflineBar({ updated }: { updated?: string }) {
  return (
    <div role="status" className={`flex items-center gap-2 bg-p-navy py-2 text-p-label font-medium text-p-on-navy ${gutter}`} data-p-offline>
      <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span className="flex-1">Offline</span>
      {updated && <span className="text-p-on-navy-quiet">Last updated {updated}</span>}
    </div>
  );
}

/** A solid placeholder while loading. No shimmer: no gradients and no looping motion. */
export function Skeleton({ className = '' }: { className?: string }) {
  return <div aria-hidden="true" className={`rounded-p-card bg-p-line ${className}`} data-p-skeleton />;
}

/* ---------------- Cards ---------------- */

/** Navy or lemon. Title, one line of detail, one button, artwork cropped at the right edge. */
export function HeroCard({ tone = 'navy', title, detail, action, art, eyebrow }: { tone?: 'navy' | 'lemon'; title: string; detail?: string; action?: ReactNode; art?: ArtName; eyebrow?: string }) {
  const navy = tone === 'navy';
  // Low data mode has no drawing, so the text can use the full width.
  const lowData = useLowData().on;
  const room = !art || lowData ? { title: '', detail: '', action: '' } : { title: 'pr-[14%]', detail: 'pr-[37%]', action: 'pr-[36%]' };
  return (
    <section className={`relative isolate flex min-h-42 overflow-hidden rounded-p-hero p-5 ${navy ? 'bg-p-navy text-p-on-navy ring-1 ring-inset ring-p-blue' : 'bg-p-lemon text-p-navy'}`} data-p-hero={tone}>
      <FieldPattern tone={tone} crop="hero" className="-z-10" />
      {/* The title may run wider; detail and button keep clear of the drawing in the lower right. */}
      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        {eyebrow && <p className={`text-p-label font-bold ${navy ? 'text-p-on-navy-quiet' : 'text-p-navy'}`}>{eyebrow}</p>}
        <h2 className={`line-clamp-2 ${room.title} text-p-hero font-bold ${navy ? 'text-p-on-navy' : 'text-p-navy'}`}>{title}</h2>
        {detail && <p className={`mt-1 line-clamp-2 ${room.detail} text-p-body ${navy ? 'text-p-on-navy-quiet' : 'text-p-navy'}`}>{detail}</p>}
        {action && <div className={`mt-auto ${room.action} pt-4 [&_button]:whitespace-nowrap`}>{action}</div>}
      </div>
      {/* Kept below a two line title: the picture sits in the lower right, beside the detail and button. */}
      {art && <Illustration name={art} large className="absolute bottom-0 right-3 z-0 h-[124px] w-auto max-w-[35%] object-right-bottom" />}
    </section>
  );
}

/** 2 column tile: soft colour area with a drawing, label below, optional count. */
export function FeatureTile({ label, art, soft, count, onClick, disabled, ...data }: { label: string; art: ArtName; soft: Soft; count?: number; onClick?: () => void; disabled?: boolean; [k: `data-${string}`]: string }) {
  // Low data mode: no drawing, so a compact tile with a strip of the tile's colour.
  if (useLowData().on) {
    return (
      <button type="button" onClick={onClick} disabled={disabled} {...data} className={`p-press flex min-h-14 w-full items-stretch overflow-hidden rounded-p-card border border-p-line bg-p-card text-left disabled:opacity-50 ${focusLight}`} data-p-tile={label}>
        <span className={`w-2.5 shrink-0 ${SOFT_BG[soft]}`} aria-hidden="true" />
        <span className="flex min-w-0 flex-1 items-center gap-2 px-3 py-2 text-p-lead font-semibold text-p-navy">
          <span className="line-clamp-2 flex-1">{label}</span>
          {count !== undefined && <span className="flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full bg-p-navy px-1.5 text-p-label font-bold text-p-on-navy">{count}</span>}
        </span>
      </button>
    );
  }
  return (
    <button type="button" onClick={onClick} disabled={disabled} {...data} className={`p-press group flex w-full flex-col overflow-hidden rounded-p-card border border-p-line bg-p-card text-left disabled:opacity-50 ${focusLight}`} data-p-tile={label}>
      <span className={`relative flex h-22 w-full items-center justify-center ${SOFT_BG[soft]}`}>
        <Illustration name={art} className="h-[76px] w-auto max-w-[88%]" />
        {count !== undefined && <span className="absolute right-2.5 top-2.5 flex h-6 min-w-6 items-center justify-center rounded-full bg-p-navy px-1.5 text-p-label font-bold text-p-on-navy">{count}</span>}
      </span>
      <span className="flex min-h-12 w-full items-center px-3.5 py-2 text-p-lead font-semibold text-p-navy">
        <span className="line-clamp-2">{label}</span>
      </span>
    </button>
  );
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** A 56px solid square with day and month. */
export function DateBlock({ iso, tone = 'navy' }: { iso: string; tone?: 'navy' | Soft }) {
  const [, m, d] = iso.split('-').map(Number);
  return (
    <span className={`flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-p-ctl ${tone === 'navy' ? 'bg-p-navy text-p-on-navy' : `${SOFT_BG[tone]} text-p-navy`}`} aria-hidden="true" data-p-date>
      <span className="text-p-title font-bold leading-none">{d}</span>
      <span className="mt-0.5 text-p-label font-medium uppercase leading-none">{MONTHS[m - 1]}</span>
    </span>
  );
}

/** Solid navy, drawing, title, progress bar, "Lesson 4 of 7". */
export function ProgressCard({ title, done, total, unit = 'Lesson', next, art = 'bible', onClick }: { title: string; done: number; total: number; unit?: string; next?: string; art?: ArtName; onClick?: () => void }) {
  const pct = Math.round((done / total) * 100);
  // A card that opens something is a button; otherwise plain.
  const Box = onClick ? 'button' : 'div';
  return (
    <Box type={onClick ? 'button' : undefined} onClick={onClick} className={`${onClick ? `p-press ${focusDark}` : ''} relative flex w-full items-center gap-4 overflow-hidden rounded-p-card bg-p-navy p-5 text-left text-p-on-navy`} data-p-progress>
      <div className="min-w-0 flex-1">
        <p className="text-p-lead font-semibold">{title}</p>
        <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-p-blue" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} aria-label={`${unit} ${done} of ${total}`}>
          <div className="h-full rounded-full bg-p-lemon" style={{ width: `${pct}%` }} />
        </div>
        <p className="mt-2 text-p-label font-medium text-p-on-navy-quiet">{unit} {done} of {total}{next ? ` · ${next}` : ''}</p>
      </div>
      <span className="flex h-18 w-18 shrink-0 items-center justify-center rounded-p-ctl bg-p-soft-teal">
        <Illustration name={art} className="h-[56px] w-auto max-w-full" />
      </span>
    </Box>
  );
}

/** Photo, name, one detail, one action. */
export function PersonRow({ name, detail, photo, action }: { name: string; detail?: string; photo?: string; action?: ReactNode }) {
  const initials = name.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  const lowData = useLowData().on;
  return (
    <div className="flex min-h-16 items-center gap-3 py-2" data-p-person>
      {photo && !lowData ? <img src={photo} alt="" className="h-12 w-12 shrink-0 rounded-full object-cover" /> : <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-p-soft-blue text-p-body font-bold text-p-navy" aria-hidden="true">{initials}</span>}
      <div className="min-w-0 flex-1">
        <p className="break-words text-p-lead font-semibold text-p-navy">{name}</p>
        {detail && <p className="truncate text-p-label font-medium text-p-quiet">{detail}</p>}
      </div>
      {action}
    </div>
  );
}

/** 7 days. The active day is navy; a dot marks days with something on. */
export function DayStrip({ days, active, onPick }: { days: { iso: string; busy?: boolean }[]; active: string; onPick: (iso: string) => void }) {
  const W = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  return (
    <div role="tablist" aria-label="Day" className="grid grid-cols-7 gap-1.5" data-p-daystrip>
      {days.map(({ iso, busy }) => {
        const d = new Date(`${iso}T12:00:00`);
        const on = iso === active;
        return (
          <button key={iso} type="button" role="tab" aria-selected={on} aria-label={`${d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}${busy ? ', something on' : ''}`} onClick={() => onPick(iso)} className={`p-press flex min-h-16 flex-col items-center justify-center gap-0.5 rounded-p-ctl ${on ? 'bg-p-navy text-p-on-navy' : 'bg-p-card text-p-navy'} ${on ? focusDark : focusLight}`}>
            <span className={`text-p-label font-medium ${on ? 'text-p-on-navy-quiet' : 'text-p-quiet'}`}>{W[d.getDay()]}</span>
            <span className="text-p-lead font-bold">{d.getDate()}</span>
            <span className={`h-1.5 w-1.5 rounded-full ${busy ? (on ? 'bg-p-lemon' : 'bg-p-blue') : 'bg-transparent'}`} aria-hidden="true" />
          </button>
        );
      })}
    </div>
  );
}

/** Time on the left, a soft coloured block on the right. */
export function TimelineRow({ time, title, detail, soft = 'blue', onClick, right }: { time: string; title: string; detail?: string; soft?: Soft; onClick?: () => void; right?: ReactNode }) {
  const Body = onClick ? 'button' : 'div';
  return (
    <div className="flex gap-3" data-p-timeline>
      <span className="w-16 shrink-0 pt-3 text-right text-p-label font-bold text-p-quiet">{time}</span>
      <Body {...(onClick ? { type: 'button' as const, onClick } : {})} className={`flex min-h-16 min-w-0 flex-1 items-center gap-3 rounded-p-card p-4 text-left ${SOFT_BG[soft]} ${onClick ? `p-press ${focusLight}` : ''}`}>
        <span className="min-w-0 flex-1">
          <span className="block break-words text-p-lead font-semibold text-p-navy">{title}</span>
          {detail && <span className={`block text-p-label font-medium ${SOFT_DEEP[soft]}`}>{detail}</span>}
        </span>
        {right}
      </Body>
    </div>
  );
}

/** A large selectable card with an icon, in place of small radio buttons. */
export function ChoiceCard({ icon: Icon, title, detail, checked, onChange, name, value, disabled, ...rest }: { icon: LucideIcon; title: string; detail?: string; checked: boolean; onChange: () => void; name: string; value: string; disabled?: boolean; [k: `data-${string}`]: string | undefined }) {
  return (
    <label className={`p-press flex min-h-18 cursor-pointer items-center gap-4 rounded-p-card border-2 p-4 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-p-navy has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50 ${checked ? 'border-p-navy bg-p-soft-blue' : 'border-p-line bg-p-card'}`} data-p-choice={value} {...rest}>
      <input type="radio" name={name} value={value} checked={checked} onChange={onChange} disabled={disabled} className="sr-only" />
      <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-p-ctl ${checked ? 'bg-p-navy text-p-on-navy' : 'bg-p-page text-p-navy'}`}>
        <Icon className="h-6 w-6" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block break-words text-p-lead font-semibold text-p-navy">{title}</span>
        {detail && <span className="block text-p-label font-medium text-p-quiet">{detail}</span>}
      </span>
      <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${checked ? 'border-p-navy bg-p-navy' : 'border-p-field'}`} aria-hidden="true">
        {checked && <Check className="h-4 w-4 text-p-on-navy" strokeWidth={3} />}
      </span>
    </label>
  );
}

export function EmptyState({ art, title, detail, action }: { art?: ArtName; title: string; detail?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-p-card bg-p-card px-5 py-7 text-center" data-p-empty>
      {art && <Illustration name={art} large className="h-[112px] w-auto max-w-full" />}
      <p className="mt-3 text-p-lead font-semibold text-p-navy">{title}</p>
      {detail && <p className="mt-1 max-w-xs text-p-body text-p-quiet">{detail}</p>}
      {action && <div className="mt-4 w-full max-w-xs">{action}</div>}
    </div>
  );
}

/** One fixed button at the bottom, above the phone's safe area. Used where the bottom bar is hidden. */
export function ActionBar({ children, fixed = true }: { children: ReactNode; fixed?: boolean }) {
  return (
    <div className={`${fixed ? 'fixed inset-x-0 bottom-0 z-40' : ''} border-t border-p-line bg-p-card pt-3 ${gutter}`} style={{ paddingBottom: 'calc(12px + var(--p-safe-bottom))' }} data-p-actionbar>
      <div className="mx-auto max-w-xl">{children}</div>
    </div>
  );
}

/** A section with a heading and an optional "See all". 28px between sections. */
export function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="space-y-3" aria-label={title}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="min-w-0 text-p-title font-bold text-p-navy">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
