import { HeroTitle } from '../layout/HeroTitle';
import { ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { BarChart3, BookMarked, CalendarDays, CalendarRange, LucideIcon, MessageCircleQuestion, PenLine, Sparkles } from 'lucide-react';
import { InfoTooltip } from '../ui/InfoTooltip';
import { SampleDataBadge } from '../ui';
import { OfflineBanner } from '../finance/financeUi';
import { HeroArt } from '../layout/HeroArt';

export const heroGhostButtonClass =
  'inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white/14 px-4 text-[13px] font-semibold text-white transition-colors hover:bg-white/22 disabled:cursor-not-allowed disabled:opacity-50';
export const heroPrimaryButtonClass =
  'inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#A6CE39] px-5 text-[13px] font-bold text-[#1B2A4E] transition-colors hover:bg-[#96BC2F]';

export type WordBadge = 'devotionals' | 'verses' | 'plans' | 'questions';

const SECTIONS: { label: string; path: string; icon: LucideIcon; end?: boolean; badge?: WordBadge }[] = [
  { label: 'Calendar', path: '/word', icon: CalendarDays, end: true },
  { label: 'Devotionals', path: '/word/devotionals', icon: PenLine, badge: 'devotionals' },
  { label: 'Memory verses', path: '/word/verses', icon: Sparkles, badge: 'verses' },
  { label: 'Reading plans', path: '/word/plans', icon: CalendarRange, badge: 'plans' },
  { label: 'Library', path: '/word/library', icon: BookMarked },
  { label: 'Questions', path: '/word/questions', icon: MessageCircleQuestion, badge: 'questions' },
  { label: 'Insights', path: '/word/insights', icon: BarChart3 },
];

function WordSubNav({ badges }: { badges: Partial<Record<WordBadge, number>> }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  return (
    <nav aria-label="Daily Word sections" className="max-w-full overflow-x-auto gf-no-scrollbar">
      <div className="inline-flex rounded-full bg-white/10 p-1">
        {SECTIONS.map((s) => {
          const active = s.end ? pathname === s.path : pathname.startsWith(s.path);
          const n = s.badge ? badges[s.badge] ?? 0 : 0;
          return (
            <button
              key={s.path}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => navigate(s.path)}
              className={`inline-flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-2.5 text-[12.5px] font-bold transition-colors ${active ? 'bg-white text-[#1B2A4E]' : 'text-white/80 hover:text-white'}`}
              data-word-nav={s.path}
            >
              <s.icon className="h-4 w-4" />
              {s.label}
              {n > 0 && <span className="rounded-full bg-[#F0A23B] px-1.5 py-0.5 text-[10px] font-extrabold leading-none text-[#1B2A4E] tabular-nums" aria-label={s.badge === 'questions' ? `${n} new` : `${n} waiting for approval`}>{n}</span>}
            </button>
          );
        })}
      </div>
    </nav>
  );
}

/** Navy hero for Daily Word management, the same pattern as Services, Groups, Attendance and Finance. */
export function WordHeroCard({ title, subtitle, chip, tooltip, actions, badges, overlapBelow = false }: { title: string; subtitle: string; chip?: string; tooltip?: string; actions?: ReactNode; badges: Partial<Record<WordBadge, number>>; overlapBelow?: boolean }) {
  return (
    <>
      <OfflineBanner />
      <section className={`gf-hero-gradient gf-hero-has-art rounded-[28px] px-6 pt-7 text-white sm:px-8 ${overlapBelow ? 'pb-16' : 'pb-7'}`} data-word-hero>
        <div className="gf-hero-art-row flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <HeroArt />
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-3">
              <HeroTitle title={title} />
              {chip && <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-bold tabular-nums text-white">{chip}</span>}
              <SampleDataBadge className="!border-white/20 !bg-white/10 !text-white/90" />
              {tooltip && <InfoTooltip text={tooltip} />}
            </div>
            <p className="text-[13px] font-medium text-white/75">{subtitle}</p>
          </div>
          {actions && <div className="flex shrink-0 flex-wrap items-center gap-2.5">{actions}</div>}
        </div>
        <div className="mt-6">
          <WordSubNav badges={badges} />
        </div>
      </section>
    </>
  );
}

/** White figure cards that sit over the bottom of the hero, as on Services and People. */
export function WordKpis({ items, overlap = true }: { items: { label: string; value: number | string; icon: LucideIcon; tint: string }[]; overlap?: boolean }) {
  return (
    <section className={`grid grid-cols-2 gap-4 xl:grid-cols-4 ${overlap ? 'gf-metric-row px-1 sm:px-4' : ''}`} data-word-kpis>
      {items.map((k) => (
        <div key={k.label} className="gf-card gf-card-float flex items-center gap-3.5 p-4 sm:p-5">
          <span className={`hidden h-12 w-12 shrink-0 items-center justify-center rounded-[14px] sm:flex ${k.tint}`}>
            <k.icon className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="text-[28px] font-extrabold leading-none tabular-nums text-[#1B2A4E]">{k.value}</p>
            <p className="mt-1 text-[12px] font-semibold leading-tight text-[#8A919A]">{k.label}</p>
          </div>
        </div>
      ))}
    </section>
  );
}

/** Card heading for every section inside a Daily Word tab: icon square, title and one line. */
export function WordHead({ icon: Icon, tint = TINT.teal, title, detail, as: H = 'h2' }: { icon: LucideIcon; tint?: string; title: ReactNode; detail?: ReactNode; as?: 'h2' | 'h3' }) {
  return (
    <div className="flex min-w-0 items-center gap-3.5">
      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] ${tint}`}>
        <Icon className="h-5 w-5" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <H className="text-[16px] font-bold text-[#1B2A4E]">{title}</H>
        {detail && <p className="mt-0.5 text-[13px] text-[#5C636B]">{detail}</p>}
      </div>
    </div>
  );
}

/** Soft colours used for icon squares, matching the Services figure cards. */
export const TINT = {
  navy: 'bg-[#E8ECF5] text-[#1B2A4E]',
  teal: 'bg-[#E1F3F1] text-[#1E6B63]',
  lemon: 'bg-[#F1F8E0] text-[#4A6114]',
  amber: 'bg-[#FDF1DE] text-[#945B12]',
  rose: 'bg-[#FCE9E8] text-[#A42E27]',
  purple: 'bg-[#EFEAFB] text-[#5B3FA8]',
};
