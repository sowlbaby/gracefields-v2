import { ComponentType, KeyboardEvent, ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, MoreHorizontal } from 'lucide-react';
import { BottomSheet } from '../pwa';

export interface SectionTab {
  id: string;
  label: string;
  icon?: ComponentType<{ className?: string }>;
  /** Small number after the label (things waiting). Hidden at 0. */
  count?: number;
  /** Anything extra after the label, such as a lock icon or a "Soon" tag. */
  extra?: ReactNode;
  /** Shown but not selectable yet; `title` says why. */
  disabled?: boolean;
  title?: string;
}

interface SectionTabsProps {
  tabs: SectionTab[];
  active: string;
  onSelect: (id: string) => void;
  /** Read out by screen readers, and the title of the phone picker. */
  label: string;
  /** `hero` sits on the navy band; `light` sits on the page. */
  variant?: 'hero' | 'light';
  /** `tabs` when the sections switch content in place; `nav` when each one is its own page. */
  role?: 'tabs' | 'nav';
  className?: string;
}

/** Up to this many sections share one row on a phone; more open a picker. */
const PHONE_ROW = 4;

/** Arrow keys, Home and End move between the sections. */
function moveFocus(e: KeyboardEvent<HTMLDivElement>) {
  const all = [...e.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')];
  const i = all.indexOf(document.activeElement as HTMLButtonElement);
  if (i < 0) return;
  const n = all.length;
  const to = e.key === 'ArrowRight' ? (i + 1) % n : e.key === 'ArrowLeft' ? (i - 1 + n) % n : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : -1;
  if (to < 0) return;
  e.preventDefault();
  all[to].focus();
}

/**
 * Module sections that never hide off the side of the screen.
 * Phone: up to 4 share the row equally; more show the current one as a button that opens a sheet listing all.
 * Tablet and computer: one row of pills; those that do not fit go under "More" instead of wrapping.
 */
export function SectionTabs({ tabs, active, onSelect, label, variant = 'light', role = 'nav', className = '' }: SectionTabsProps) {
  const [open, setOpen] = useState(false);
  const hero = variant === 'hero';
  const current = tabs.find((t) => t.id === active) ?? tabs[0];
  const asTabs = role === 'tabs';

  const track = hero ? 'bg-white/10' : 'bg-white ring-1 ring-[#E6EAF2]';
  const pill = (on: boolean) =>
    on
      ? hero
        ? 'bg-white text-[#1B2A4E]'
        : 'bg-[#1B2A4E] text-white'
      : hero
        ? 'text-white/80 hover:bg-white/10 hover:text-white'
        : 'text-[#5C636B] hover:bg-[#F2F4F8] hover:text-[#1B2A4E]';
  const badge = (on: boolean) =>
    on ? (hero ? 'bg-[#F0A23B] text-[#1B2A4E]' : 'bg-[#A6CE39] text-[#1B2A4E]') : hero ? 'bg-[#F0A23B] text-[#1B2A4E]' : 'bg-[#F0A23B]/20 text-[#945B12]';

  const tabProps = (t: SectionTab) => {
    const on = t.id === current?.id;
    const state = { disabled: t.disabled, title: t.title };
    return asTabs ? { ...state, role: 'tab', 'aria-selected': on } : { ...state, 'aria-current': on ? ('page' as const) : undefined };
  };

  const Count = ({ t, on }: { t: SectionTab; on: boolean }) =>
    t.count ? <span className={`rounded-full px-1.5 py-0.5 text-[10.5px] font-extrabold leading-none tabular-nums ${badge(on)}`}>{t.count}</span> : null;

  const few = tabs.length <= PHONE_ROW;

  // Tablet and computer: measure every pill off screen, then show as many as fit beside "More".
  const navRef = useRef<HTMLElement>(null);
  const measureRef = useRef<HTMLDivElement>(null);
  const moreRef = useRef<HTMLButtonElement>(null);
  const [shown, setShown] = useState<string[] | null>(null);
  const [menu, setMenu] = useState<{ top: number; right: number } | null>(null);
  const tabsKey = tabs.map((t) => `${t.id}:${t.label}:${t.count ?? ''}`).join('|');
  useLayoutEffect(() => {
    const nav = navRef.current;
    const box = nav?.parentElement;
    const m = measureRef.current;
    if (!nav || !box || !m) return;
    const fit = () => {
      const cs = getComputedStyle(box);
      const avail = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 8; // track padding
      const els = [...m.children] as HTMLElement[];
      const moreW = els.pop()!.offsetWidth;
      const widths = els.map((el) => el.offsetWidth);
      const GAP = 4;
      const all = widths.reduce((n, w) => n + w, 0) + GAP * (widths.length - 1);
      if (all <= avail) return setShown(null);
      const at = Math.max(0, tabs.findIndex((t) => t.id === active));
      // The current section always stays in the row; the others fill what is left in order.
      let used = moreW + widths[at];
      const keep = new Set([tabs[at].id]);
      tabs.forEach((t, i) => {
        if (i === at || used + GAP + widths[i] > avail) return;
        used += GAP + widths[i];
        keep.add(t.id);
      });
      setShown(tabs.filter((t) => keep.has(t.id)).map((t) => t.id));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(box);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tabsKey, active]);
  const rowTabs = shown ? tabs.filter((t) => shown.includes(t.id)) : tabs;
  const hidden = shown ? tabs.filter((t) => !shown.includes(t.id)) : [];
  const hiddenCount = hidden.reduce((n, t) => n + (t.count ?? 0), 0);

  useEffect(() => {
    if (!menu) return;
    const close = (e: Event) => {
      if (e.type === 'keydown' ? (e as globalThis.KeyboardEvent).key === 'Escape' : !(e.target as Element).closest?.('[data-tabs-more-menu]')) setMenu(null);
    };
    const shut = () => setMenu(null);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    window.addEventListener('resize', shut);
    window.addEventListener('scroll', shut, true);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
      window.removeEventListener('resize', shut);
      window.removeEventListener('scroll', shut, true);
    };
  }, [menu]);
  const openMenu = () => {
    const b = moreRef.current?.getBoundingClientRect();
    if (b) setMenu(menu ? null : { top: b.bottom + 8, right: window.innerWidth - b.right });
  };
  const pillBody = (t: SectionTab, on: boolean) => (
    <>
      {t.icon && <t.icon className="h-4 w-4" aria-hidden="true" />}
      {t.label}
      {t.extra}
      <Count t={t} on={on} />
    </>
  );
  const pillCls = 'inline-flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-3 text-[12.5px] font-bold transition-colors';

  return (
    <nav ref={navRef} aria-label={label} className={`max-w-full ${className}`}>
      {/* Phone, few sections: one row, equal parts, icon above a short label. */}
      {few && (
        <div className={`grid gap-1 rounded-[18px] p-1 sm:hidden ${track}`} style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }} role={asTabs ? 'tablist' : undefined} onKeyDown={moveFocus}>
          {tabs.map((t) => {
            const on = t.id === current?.id;
            const Icon = t.icon;
            return (
              <button key={t.id} type="button" onClick={() => onSelect(t.id)} {...tabProps(t)} className={`relative flex min-h-[48px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-[14px] px-1 py-1.5 text-[11.5px] font-bold leading-tight transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${pill(on)}`}>
                {Icon && <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />}
                <span className="max-w-full truncate">{t.label}</span>
                {t.count ? <span className={`absolute right-1 top-1 rounded-full px-1 text-[9.5px] font-extrabold tabular-nums ${badge(on)}`}>{t.count}</span> : null}
              </button>
            );
          })}
        </div>
      )}

      {/* Phone, many sections: the current one, tap to see them all. */}
      {!few && current && (
        <>
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-haspopup="dialog"
            className={`flex min-h-[48px] w-full items-center gap-2.5 rounded-[16px] px-4 text-left text-[14px] font-bold sm:hidden ${hero ? 'bg-white/10 text-white ring-1 ring-white/20' : 'bg-white text-[#1B2A4E] ring-1 ring-[#DDE0E6]'}`}
          >
            {current.icon && <current.icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />}
            <span className="min-w-0 flex-1 truncate">
              <span className={`block text-[10.5px] font-semibold uppercase tracking-wide ${hero ? 'text-white/60' : 'text-[#8A919A]'}`}>Section</span>
              {current.label}
            </span>
            <span className={`flex items-center gap-1 text-[12px] font-semibold ${hero ? 'text-white/70' : 'text-[#5C636B]'}`}>
              All {tabs.length}
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            </span>
          </button>
          {/* At the end of the page, so the module's bottom bar and + button cannot cover it. */}
          {open && createPortal(
          <BottomSheet open title={label} onClose={() => setOpen(false)}>
            <ul className="space-y-1.5" role={asTabs ? 'tablist' : undefined}>
              {tabs.map((t) => {
                const on = t.id === current.id;
                const Icon = t.icon;
                return (
                  <li key={t.id}>
                    <button
                      type="button"
                      {...tabProps(t)}
                      onClick={() => {
                        setOpen(false);
                        onSelect(t.id);
                      }}
                      className={`flex min-h-[52px] w-full items-center gap-3 rounded-[14px] px-3.5 text-left text-[15px] font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${on ? 'bg-[#E8ECF5] text-[#1B2A4E]' : 'text-[#363F48] hover:bg-[#F2F4F8]'}`}
                    >
                      {Icon && (
                        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] ${on ? 'bg-[#1B2A4E] text-white' : 'bg-[#F2F4F8] text-[#2B4373]'}`}>
                          <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                        </span>
                      )}
                      <span className="min-w-0 flex-1">{t.label}</span>
                      {t.extra}
                      <Count t={t} on={false} />
                      {on && <Check className="h-5 w-5 text-[#3BA776]" aria-label="Current" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          </BottomSheet>,
          document.body,
          )}
        </>
      )}

      {/* Tablet and computer: one row of pills, the rest under More. */}
      <div className="relative hidden sm:block">
        {/* Clipped to nothing so the full-length copy cannot widen the page. */}
        <div aria-hidden="true" className="pointer-events-none invisible absolute inset-x-0 top-0 h-0 overflow-hidden">
        <div ref={measureRef} className="flex w-max gap-1 whitespace-nowrap">
          {tabs.map((t) => (
            <span key={t.id} className={pillCls}>{pillBody(t, true)}</span>
          ))}
          <span className={pillCls}><MoreHorizontal className="h-4 w-4" />More<span className="px-1.5 text-[10.5px]">00</span></span>
        </div>
        </div>
        <div className={`inline-flex max-w-full flex-nowrap gap-1 rounded-[22px] p-1 ${track}`} role={asTabs ? 'tablist' : undefined} onKeyDown={moveFocus}>
          {rowTabs.map((t) => {
            const on = t.id === current?.id;
            return (
              <button key={t.id} type="button" onClick={() => onSelect(t.id)} {...tabProps(t)} className={`${pillCls} disabled:cursor-not-allowed disabled:opacity-50 ${pill(on)}`}>
                {pillBody(t, on)}
              </button>
            );
          })}
          {hidden.length > 0 && (
            <button ref={moreRef} type="button" onClick={openMenu} aria-haspopup="menu" aria-expanded={!!menu} title={`${hidden.length} more`} data-tabs-more-menu className={`${pillCls} ${pill(false)}`}>
              <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
              More
              {hiddenCount > 0 && <span className={`rounded-full px-1.5 py-0.5 text-[10.5px] font-extrabold leading-none tabular-nums ${badge(false)}`}>{hiddenCount}</span>}
            </button>
          )}
        </div>
        {menu && createPortal(
          <div role="menu" aria-label={`More ${label.toLowerCase()}`} data-tabs-more-menu style={{ top: menu.top, right: menu.right }}
            className="fixed z-[60] max-h-[70vh] w-64 overflow-y-auto rounded-[16px] border border-[#DDE0E6] bg-white p-1.5 shadow-[0_16px_40px_rgba(27,42,78,0.18)]">
            {hidden.map((t) => {
              const Icon = t.icon;
              return (
                <button key={t.id} type="button" role="menuitem" disabled={t.disabled} title={t.title}
                  onClick={() => { setMenu(null); onSelect(t.id); }}
                  className="flex min-h-[42px] w-full items-center gap-2.5 rounded-[11px] px-3 text-left text-[13px] font-semibold text-[#363F48] hover:bg-[#F2F4F8] disabled:cursor-not-allowed disabled:opacity-50">
                  {Icon && <Icon className="h-4 w-4 shrink-0 text-[#2B4373]" aria-hidden="true" />}
                  <span className="min-w-0 flex-1 truncate">{t.label}</span>
                  {t.extra}
                  <Count t={t} on={false} />
                </button>
              );
            })}
          </div>,
          document.body,
        )}
      </div>
    </nav>
  );
}
