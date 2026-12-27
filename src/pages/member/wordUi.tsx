import { ReactNode } from 'react';
import { ChevronLeft, ChevronRight, LucideIcon } from 'lucide-react';
import { ArtName, Illustration } from '../../components/pwa';

/** Daily Word pages follow the member portal pattern: a soft opening card with a drawing, icon squares, and rows with a chevron. */

export type WordSoft = 'teal' | 'lemon' | 'blue' | 'rose' | 'purple' | 'amber';
const SOFT_BG: Record<WordSoft, string> = { teal: 'bg-p-soft-teal', lemon: 'bg-p-soft-lemon', blue: 'bg-p-soft-blue', rose: 'bg-p-soft-rose', purple: 'bg-p-soft-purple', amber: 'bg-p-soft-amber' };

/** Each part of Daily Word keeps its colour on every page. */
export const WORD_SOFT = { devotional: 'teal', verse: 'lemon', bible: 'blue', plans: 'blue', journal: 'purple', myverses: 'lemon', reminder: 'amber' } as const satisfies Record<string, WordSoft>;

/** Soft opening card with a drawing, as on Prayer. No back button: the top bar has it. */
export function WordHero({ eyebrow, title, detail, art = 'bible', soft = 'teal', children, ...data }: { eyebrow?: string; title: string; detail?: ReactNode; art?: ArtName; soft?: WordSoft; children?: ReactNode; [k: `data-${string}`]: string }) {
  return (
    <section className={`overflow-hidden rounded-p-hero ${SOFT_BG[soft]}`} {...data}>
      <div className="flex items-end justify-between gap-3 px-5 pt-5">
        <div className="min-w-0 pb-5">
          {eyebrow && <p className="text-p-label font-bold text-p-navy">{eyebrow}</p>}
          <h2 className="text-p-title font-bold text-p-navy [overflow-wrap:anywhere]">{title}</h2>
          {detail && <div className="mt-1 text-p-body text-p-navy">{detail}</div>}
        </div>
        <Illustration name={art} large className="h-[96px] w-auto max-w-[38%] shrink-0" />
      </div>
      {children && <div className="px-5 pb-5">{children}</div>}
    </section>
  );
}

export function IconSquare({ icon: Icon, soft = 'teal', size = 'md' }: { icon: LucideIcon; soft?: WordSoft; size?: 'sm' | 'md' }) {
  return (
    <span className={`flex shrink-0 items-center justify-center rounded-p-ctl text-p-navy ${SOFT_BG[soft]} ${size === 'sm' ? 'h-10 w-10' : 'h-12 w-12'}`} aria-hidden="true">
      <Icon className={size === 'sm' ? 'h-5 w-5' : 'h-6 w-6'} />
    </span>
  );
}

/** Heading inside a card: icon square and title. */
export function CardTitle({ icon, soft, title, detail, right }: { icon: LucideIcon; soft?: WordSoft; title: string; detail?: ReactNode; right?: ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <IconSquare icon={icon} soft={soft} size="sm" />
      <div className="min-w-0 flex-1">
        <h3 className="text-p-lead font-semibold text-p-navy [overflow-wrap:anywhere]">{title}</h3>
        {detail && <div className="text-p-label font-medium text-p-quiet">{detail}</div>}
      </div>
      {right}
    </div>
  );
}

/** Small detail with its icon, such as "4 min" or "KJV". */
export function Meta({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-p-label font-semibold text-p-quiet">
      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
      {children}
    </span>
  );
}

/** A tappable row with an icon square and a chevron, as in Prayer's More help. */
export function LinkRow({ icon, soft, label, detail, onClick, ...data }: { icon: LucideIcon; soft?: WordSoft; label: string; detail?: string; onClick: () => void; [k: `data-${string}`]: string }) {
  return (
    <button type="button" onClick={onClick} className="p-press flex min-h-16 w-full items-center gap-3 px-4 py-2 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-p-navy" {...data}>
      <IconSquare icon={icon} soft={soft} size="sm" />
      <span className="min-w-0 flex-1">
        <span className="block text-p-body font-semibold text-p-navy">{label}</span>
        {detail && <span className="block text-p-label font-medium text-p-quiet">{detail}</span>}
      </span>
      <ChevronRight className="h-5 w-5 shrink-0 text-p-quiet" aria-hidden="true" />
    </button>
  );
}

export function LinkList({ label, children }: { label: string; children: ReactNode }) {
  return (
    <nav aria-label={label} className="divide-y divide-p-line overflow-hidden rounded-p-card border border-p-line bg-p-card">
      {children}
    </nav>
  );
}

/** Earlier and later, in the soft blue control used for the portal's switches. */
export function StepSwitch({ label, onPrev, onNext, prevLabel, nextLabel, ...data }: { label: ReactNode; onPrev?: () => void; onNext?: () => void; prevLabel: string; nextLabel: string; [k: `data-${string}`]: string | undefined }) {
  const btn = 'p-press flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] bg-p-card text-p-navy disabled:bg-transparent disabled:text-p-quiet disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-p-navy';
  return (
    <div className="flex items-center gap-1 rounded-p-ctl bg-p-soft-blue p-1">
      <button type="button" onClick={onPrev} disabled={!onPrev} className={btn} aria-label={prevLabel} data-step-prev>
        <ChevronLeft className="h-5 w-5" aria-hidden="true" />
      </button>
      <div className="min-w-0 flex-1 text-center text-p-body font-bold text-p-navy" {...data}>{label}</div>
      <button type="button" onClick={onNext} disabled={!onNext} className={btn} aria-label={nextLabel} data-step-next>
        <ChevronRight className="h-5 w-5" aria-hidden="true" />
      </button>
    </div>
  );
}
