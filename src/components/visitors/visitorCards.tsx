import { ReactNode, useState } from 'react';
import { LayoutGrid, List } from 'lucide-react';
import type { AssimStageId } from '../../data/assimilationData';
import { ASSIM_STAGE_MAP } from '../../data/assimilationData';
import { coverSquares } from '../people/PersonCard';

/*
 * Shared by the Visitors and Follow ups pages so their cards look alike, and alike to the People
 * Directory cards: a cover in the stage colour with soft squares, initials on its edge, details below.
 */

export interface StageTheme {
  label: string;
  cover: string;
  /** Text and icons on the cover. */
  ink: string;
  /** Glass badges and buttons on the cover. */
  glass: string;
  /** The main button below the cover. */
  view: string;
  /** A small dot in lists and on the board. */
  dot: string;
}

const ON_DARK = { ink: 'text-white', glass: 'bg-white/20 hover:bg-white/30', view: 'bg-[#A6CE39] text-[#1B2A4E] group-hover:bg-[#B6DC4A]' };
const ON_LIGHT = { ink: 'text-[#1B2A4E]', glass: 'bg-white/35 hover:bg-white/50', view: 'bg-[#1B2A4E] text-white group-hover:bg-[#2B4373]' };

/** Lemon first time, blue regular, navy in New Members Class; later stages soft blue. */
export function stageTheme(stage: AssimStageId): StageTheme {
  if (stage === 'first') return { label: 'First time', cover: 'bg-[#A6CE39]', dot: 'bg-[#A6CE39]', ...ON_LIGHT };
  if (stage === 'regular') return { label: 'Regular visitor', cover: 'bg-[#2B4373]', dot: 'bg-[#2B4373]', ...ON_DARK };
  if (stage === 'nmc') return { label: 'New Members Class', cover: 'bg-[#1B2A4E]', dot: 'bg-[#1B2A4E]', ...ON_DARK };
  return {
    label: ASSIM_STAGE_MAP[stage]?.shortLabel ?? 'Visitor',
    cover: 'bg-[#DCE6F7]',
    dot: 'bg-[#5B8DEF]',
    ...ON_LIGHT,
    glass: 'bg-white/55 hover:bg-white/70',
  };
}

/** The coloured top of a card. `alert` adds a red top edge (overdue). */
export function CardCover({ id, theme, alert, left, right }: { id: string; theme: StageTheme; alert?: boolean; left?: ReactNode; right?: ReactNode }) {
  return (
    <div className={`relative h-20 shrink-0 overflow-hidden ${theme.cover}`}>
      {alert && <span className="absolute inset-x-0 top-0 h-[3px] bg-[#E5534B]" />}
      {coverSquares(id).map((sq, i) => (
        <span
          key={i}
          aria-hidden="true"
          className="absolute transition-transform duration-500 ease-out group-hover:-translate-y-1 group-hover:translate-x-1"
          style={{ left: `${sq.left}%`, top: sq.top }}
        >
          <span
            className="block rounded-[8px] bg-white"
            style={{ width: sq.size, height: sq.size, opacity: sq.opacity * 1.4, transform: `rotate(${sq.rotate}deg)` }}
          />
        </span>
      ))}
      {left && <div className="absolute left-2.5 top-2.5">{left}</div>}
      {right && (
        <div className="absolute right-2.5 top-2.5 flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          {right}
        </div>
      )}
    </div>
  );
}

export const glassBadge = (theme: StageTheme) =>
  `inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold backdrop-blur-md ${theme.glass} ${theme.ink}`;
export const glassIcon = (theme: StageTheme) =>
  `flex h-7 w-7 items-center justify-center rounded-full backdrop-blur-md transition-colors ${theme.glass} ${theme.ink}`;

/** Initials sitting on the cover edge. */
export function CardAvatar({ initials }: { initials: string }) {
  return (
    <span className="absolute left-4 top-[50px] flex h-[60px] w-[60px] items-center justify-center rounded-full bg-[#EAF4CC] text-[19px] font-bold text-[#3F5D0A] ring-[3px] ring-white shadow-[0_4px_12px_rgba(27,42,78,0.16)]">
      {initials}
    </span>
  );
}

export const cardShell =
  'group relative flex flex-col overflow-hidden rounded-[20px] border border-[#DDE0E6] bg-[#F5F7FB] shadow-[0_1px_2px_rgba(27,42,78,0.05)] transition-[transform,box-shadow] duration-200 hover:-translate-y-[3px] hover:shadow-[0_10px_24px_rgba(27,42,78,0.10)] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[#A6CE39] focus-visible:ring-offset-2';

export function CardStat({ value, label }: { value: string; label: string }) {
  return (
    <div className="min-w-0">
      <dt className="sr-only">{label}</dt>
      <dd className="truncate text-[14px] font-extrabold leading-tight tabular-nums text-[#1B2A4E]">{value}</dd>
      <dd aria-hidden="true" className="truncate text-[11px] font-medium text-[#5C636B]">{label}</dd>
    </div>
  );
}

/** A soft strip at the bottom of a card: who, plus a small figure on the right. */
export function PersonStrip({ initials, caption, name, figure, figureLabel, title }: { initials: string; caption: string; name: string; figure: string; figureLabel: string; title?: string }) {
  return (
    <div className="flex items-center gap-2.5 rounded-[14px] border border-[#E3E8F1] bg-white p-2.5">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#E8ECF5] text-[11px] font-bold text-[#1B2A4E]">{initials}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[10.5px] font-semibold uppercase tracking-wide text-[#8A919A]">{caption}</span>
        <span className="block truncate text-[12.5px] font-bold text-[#1B2A4E]">{name}</span>
      </span>
      <span className="shrink-0 text-right" title={title}>
        <span className="block text-[14px] font-extrabold leading-none tabular-nums text-[#1B2A4E]">{figure}</span>
        <span className="block text-[10.5px] font-medium text-[#5C636B]">{figureLabel}</span>
      </span>
    </div>
  );
}

/** Follow up tries as dots: filled for each try made. */
export function TryDots({ done, of }: { done: number; of: number }) {
  return (
    <span className="inline-flex items-center gap-1" aria-label={`${done} of ${of} tries`}>
      {Array.from({ length: of }, (_, i) => (
        <span key={i} className={`h-1.5 w-1.5 rounded-full ${i < done ? 'bg-[#1B2A4E]' : 'bg-[#CBD4E4]'}`} />
      ))}
    </span>
  );
}

/** '20 Dec 2026' -> '20 Dec'. */
export function shortDate(value?: string) {
  if (!value) return '—';
  const [d, m] = value.split(' ');
  return m ? `${Number(d)} ${m}` : value;
}

export type ViewMode = 'cards' | 'list';

/** Cards or list, remembered per page on this device. */
export function useViewMode(key: string): [ViewMode, (v: ViewMode) => void] {
  const storageKey = `gf-view-${key}`;
  const [mode, setMode] = useState<ViewMode>(() => {
    try {
      return localStorage.getItem(storageKey) === 'list' ? 'list' : 'cards';
    } catch {
      return 'cards';
    }
  });
  const set = (v: ViewMode) => {
    setMode(v);
    try {
      localStorage.setItem(storageKey, v);
    } catch {
      // Private mode: lasts for this visit.
    }
  };
  return [mode, set];
}

/** The same Cards / List switch as the People directory. */
export function ViewToggle({ mode, onChange, label }: { mode: ViewMode; onChange: (v: ViewMode) => void; label: string }) {
  const btn = (v: ViewMode, Icon: typeof List, name: string) => (
    <button
      type="button"
      onClick={() => onChange(v)}
      aria-label={name}
      aria-pressed={mode === v}
      title={name}
      className={`flex h-9 w-10 items-center justify-center rounded-full transition-colors ${
        mode === v ? 'bg-[#1B2A4E] text-[#A6CE39]' : 'text-[#8A919A] hover:text-[#1B2A4E]'
      }`}
    >
      <Icon className="h-4 w-4" />
    </button>
  );
  return (
    <div role="group" aria-label={label} className="inline-flex shrink-0 items-center rounded-full bg-white p-1 ring-1 ring-[#DDE0E6]">
      {btn('cards', LayoutGrid, 'Cards')}
      {btn('list', List, 'List')}
    </div>
  );
}
