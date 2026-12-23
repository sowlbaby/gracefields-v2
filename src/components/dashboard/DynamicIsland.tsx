import { TouchEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  LucideIcon,
  Maximize2,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { DashboardZoneId } from './CustomiseDrawer';

export interface IslandSectionItem {
  id: DashboardZoneId;
  number: string;
  label: string;
  icon: LucideIcon;
  keyStat: string;
  hasAlert?: boolean;
  alertLabel?: string;
}

interface DynamicIslandProps {
  items: IslandSectionItem[];
  activeId: DashboardZoneId;
  showMagicButton?: boolean;
  focusMode?: boolean;
  onJump: (id: DashboardZoneId) => void;
  onFocusModeClick: () => void;
  onExitFocusMode?: () => void;
  onMagicClick: () => void;
}

export function DynamicIsland({
  items,
  activeId,
  showMagicButton = false,
  focusMode = false,
  onJump,
  onFocusModeClick,
  onExitFocusMode,
  onMagicClick,
}: DynamicIslandProps) {
  const [expanded, setExpanded] = useState(false);
  const [query, setQuery] = useState('');
  const [scrollProgress, setScrollProgress] = useState(0);
  const [hidden, setHidden] = useState(false);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const touchStartYRef = useRef<number | null>(null);
  const hideTimerRef = useRef<number | null>(null);
  const lastScrollRef = useRef<{ y: number; t: number }>({ y: 0, t: 0 });

  const activeIndex = Math.max(
    0,
    items.findIndex((it) => it.id === activeId),
  );
  const activeItem = items[activeIndex] ?? items[0];

  const hasAlertBelow = useMemo(() => {
    return items.slice(activeIndex + 1).some((it) => Boolean(it.hasAlert));
  }, [activeIndex, items]);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (it) =>
        it.label.toLowerCase().includes(q) ||
        it.number.includes(q) ||
        it.keyStat.toLowerCase().includes(q),
    );
  }, [items, query]);

  // Track overall scroll progress + hide during fast downward scroll
  useEffect(() => {
    lastScrollRef.current = { y: window.scrollY, t: performance.now() };

    const updateProgress = () => {
      const doc = document.documentElement;
      const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
      setScrollProgress(Math.min(1, Math.max(0, window.scrollY / maxScroll)));

      const now = performance.now();
      const y = window.scrollY;
      const dt = Math.max(1, now - lastScrollRef.current.t);
      const dy = y - lastScrollRef.current.y;
      const speed = dy / dt; // px per ms

      lastScrollRef.current = { y, t: now };

      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current);
      }

      if (!expanded && y > 180 && y < maxScroll - 80 && speed > 0.65 && dy > 10) {
        setHidden(true);
      } else if (dy < -4 || y <= 140 || y >= maxScroll - 80) {
        setHidden(false);
      }

      hideTimerRef.current = window.setTimeout(() => {
        setHidden(false);
      }, 260);
    };

    updateProgress();
    window.addEventListener('scroll', updateProgress, { passive: true });
    window.addEventListener('resize', updateProgress);
    return () => {
      window.removeEventListener('scroll', updateProgress);
      window.removeEventListener('resize', updateProgress);
      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current);
      }
    };
  }, [expanded]);

  // Keyboard shortcuts: J (next), K (prev), 1-9 (jump), Esc (collapse), plus Arrow keys in Focus mode
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (expanded) {
          setExpanded(false);
          setQuery('');
          return;
        }
        if (focusMode && onExitFocusMode) {
          onExitFocusMode();
          return;
        }
      }

      const target = e.target as HTMLElement | null;
      const isEditable =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (isEditable || e.metaKey || e.ctrlKey || e.altKey) return;

      const lower = e.key.toLowerCase();
      if (lower === 'j' || (focusMode && e.key === 'ArrowRight')) {
        const nextIdx = Math.min(items.length - 1, activeIndex + 1);
        if (items[nextIdx] && nextIdx !== activeIndex) {
          e.preventDefault();
          onJump(items[nextIdx].id);
        }
      } else if (lower === 'k' || (focusMode && e.key === 'ArrowLeft')) {
        const prevIdx = Math.max(0, activeIndex - 1);
        if (items[prevIdx] && prevIdx !== activeIndex) {
          e.preventDefault();
          onJump(items[prevIdx].id);
        }
      } else if (/^[1-9]$/.test(e.key)) {
        const idx = Number(e.key) - 1;
        if (items[idx]) {
          e.preventDefault();
          onJump(items[idx].id);
          setExpanded(false);
          setQuery('');
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeIndex, expanded, focusMode, items, onExitFocusMode, onJump]);

  // Focus search when expanded on desktop
  useEffect(() => {
    if (expanded && window.innerWidth >= 1024) {
      const t = window.setTimeout(() => searchInputRef.current?.focus(), 80);
      return () => window.clearTimeout(t);
    }
  }, [expanded]);

  const handleSelectTile = (id: DashboardZoneId) => {
    onJump(id);
    setExpanded(false);
    setQuery('');
  };

  const handleTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    touchStartYRef.current = e.touches[0]?.clientY ?? null;
  };

  const handleTouchEnd = (e: TouchEvent<HTMLDivElement>) => {
    if (touchStartYRef.current === null) return;
    const endY = e.changedTouches[0]?.clientY ?? touchStartYRef.current;
    if (endY - touchStartYRef.current > 52) {
      setExpanded(false);
      setQuery('');
    }
    touchStartYRef.current = null;
  };

  if (!activeItem) return null;

  const ActiveIcon = activeItem.icon;
  const ringRadius = 11.5;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - scrollProgress);

  // Focus mode stepper pill
  if (focusMode) {
    const totalLabel = String(items.length).padStart(2, '0');
    return (
      <div className="fixed bottom-[78px] left-1/2 z-40 w-[calc(100vw-24px)] max-w-[540px] -translate-x-1/2 lg:bottom-6">
        <div className="flex h-13 items-center justify-between gap-2 rounded-full border border-white/15 bg-[#1B2A4E]/[0.95] px-2 text-white shadow-[0_16px_40px_rgba(14,23,46,0.38)] backdrop-blur-xl sm:px-3">
          {/* Previous */}
          <button
            type="button"
            disabled={activeIndex <= 0}
            onClick={() => {
              const prev = items[activeIndex - 1];
              if (prev) onJump(prev.id);
            }}
            aria-label="Previous section"
            className="inline-flex h-9 shrink-0 items-center gap-1 rounded-full bg-white/10 px-2.5 text-[12px] font-bold text-white transition-colors hover:bg-white/20 disabled:opacity-30 sm:px-3"
          >
            <ChevronLeft className="h-4 w-4" />
            <span className="hidden sm:inline">Prev</span>
          </button>

          {/* Counter + label + progress dots */}
          <div className="flex min-w-0 flex-1 flex-col items-center justify-center gap-1">
            <span
              key={activeItem.id}
              className="gf-island-text truncate text-[12px] font-bold tracking-tight text-white sm:text-[13px]"
            >
              <span className="tabular-nums text-[#A6CE39]">
                {activeItem.number} of {totalLabel}
              </span>
              <span className="mx-1.5 text-white/40">·</span>
              <span>{activeItem.label}</span>
            </span>

            <div className="flex items-center gap-1.5" aria-label="Section progress">
              {items.map((dot, idx) => {
                const active = idx === activeIndex;
                return (
                  <button
                    key={dot.id}
                    type="button"
                    onClick={() => onJump(dot.id)}
                    aria-label={`Go to ${dot.number} ${dot.label}`}
                    className={`h-1.5 rounded-full transition-all ${
                      active
                        ? 'w-5 bg-[#A6CE39]'
                        : 'w-1.5 bg-white/30 hover:bg-white/55'
                    }`}
                  />
                );
              })}
            </div>
          </div>

          {/* Next + Exit */}
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              disabled={activeIndex >= items.length - 1}
              onClick={() => {
                const next = items[activeIndex + 1];
                if (next) onJump(next.id);
              }}
              aria-label="Next section"
              className="inline-flex h-9 items-center gap-1 rounded-full bg-white/10 px-2.5 text-[12px] font-bold text-white transition-colors hover:bg-white/20 disabled:opacity-30 sm:px-3"
            >
              <span className="hidden sm:inline">Next</span>
              <ChevronRight className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={onExitFocusMode}
              aria-label="Exit focus mode"
              className="inline-flex h-9 items-center gap-1 rounded-full bg-[#A6CE39] px-2.5 text-[12px] font-bold text-[#1B2A4E] transition-colors hover:bg-[#B4DC45] sm:px-3"
            >
              <X className="h-3.5 w-3.5" strokeWidth={2.6} />
              <span className="hidden sm:inline">Exit</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      {/* Click-outside backdrop when expanded */}
      {expanded && (
        <div
          className="fixed inset-0 z-30 bg-[#1B2A4E]/20 backdrop-blur-[1px]"
          aria-hidden="true"
          onClick={() => {
            setExpanded(false);
            setQuery('');
          }}
        />
      )}

      {/* Expanded floating panel */}
      {expanded && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Jump to dashboard section"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          className="gf-island-panel fixed bottom-[78px] left-1/2 z-40 w-[calc(100vw-24px)] max-w-[560px] rounded-[28px] border border-white/15 bg-[#1B2A4E]/[0.95] p-4 text-white shadow-[0_24px_64px_rgba(14,23,46,0.45)] backdrop-blur-xl sm:p-5 lg:bottom-6"
        >
          {/* Mobile swipe handle */}
          <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/25 lg:hidden" />

          {/* Header: search + Focus mode + close */}
          <div className="flex items-center gap-2.5">
            <label className="relative flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-white/55"
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Jump to..."
                className="h-10 w-full rounded-full border border-white/15 bg-white/10 pr-4 pl-10 text-[13px] font-medium text-white placeholder:text-white/50 focus:border-[#A6CE39] focus:bg-white/14 focus:outline-none"
              />
            </label>

            <button
              type="button"
              onClick={() => {
                setExpanded(false);
                setQuery('');
                onFocusModeClick();
              }}
              className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-[#A6CE39] px-3.5 text-[12px] font-bold text-[#1B2A4E] transition-colors hover:bg-[#B4DC45]"
            >
              <Maximize2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Focus mode</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setExpanded(false);
                setQuery('');
              }}
              aria-label="Close navigator"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10 text-white/80 transition-colors hover:bg-white/20 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* 3-column section tile grid (works cleanly on 390px mobile & 560px desktop) */}
          {filteredItems.length === 0 ? (
            <p className="py-8 text-center text-[13px] font-medium text-white/65">
              No matching section
            </p>
          ) : (
            <div className="mt-4 grid grid-cols-3 gap-2.5">
              {filteredItems.map((tile) => {
                const Icon = tile.icon;
                const isCurrent = tile.id === activeItem.id;
                return (
                  <button
                    key={tile.id}
                    type="button"
                    onClick={() => handleSelectTile(tile.id)}
                    className={`group relative flex flex-col items-start gap-2 rounded-[16px] border p-3 text-left transition-all ${
                      isCurrent
                        ? 'border-[#A6CE39] bg-white/15 ring-2 ring-[#A6CE39]/60'
                        : 'border-white/10 bg-white/[0.06] hover:border-white/25 hover:bg-white/[0.12]'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-1">
                      <span
                        className={`flex h-7 w-7 items-center justify-center rounded-[9px] ${
                          isCurrent
                            ? 'bg-[#A6CE39] text-[#1B2A4E]'
                            : 'bg-white/12 text-white'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                      </span>
                      <span className="text-[10.5px] font-bold tabular-nums text-white/55">
                        {tile.number}
                      </span>
                    </div>

                    <div className="w-full min-w-0">
                      <p className="truncate text-[12px] font-bold leading-tight text-white">
                        {tile.label}
                      </p>
                      <p
                        className={`mt-0.5 truncate text-[10.5px] font-semibold ${
                          tile.hasAlert ? 'text-[#FF9E98]' : 'text-white/60'
                        }`}
                      >
                        {tile.alertLabel && tile.hasAlert
                          ? tile.alertLabel
                          : tile.keyStat}
                      </p>
                    </div>

                    {tile.hasAlert && (
                      <span
                        className="absolute top-2 right-2 h-2 w-2 rounded-full bg-[#E5534B] ring-2 ring-[#1B2A4E]"
                        aria-label="Needs attention"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {/* Subtle keyboard hints on desktop */}
          <div className="mt-3.5 hidden items-center justify-between border-t border-white/10 pt-2.5 text-[10.5px] font-medium text-white/50 sm:flex">
            <span>Tap a section to jump</span>
            <span>J / K prev &amp; next · 1–{items.length} jump · Esc close</span>
          </div>
        </div>
      )}

      {/* Collapsed floating dock: Dynamic Island pill + 56px Magic button */}
      {!expanded && (
        <div
          className={`fixed bottom-[78px] left-1/2 z-40 flex -translate-x-1/2 items-center gap-2.5 transition-all duration-300 lg:bottom-6 ${
            hidden
              ? 'pointer-events-none translate-y-20 opacity-0'
              : 'translate-y-0 opacity-100'
          }`}
        >
          <div className="flex h-12 items-center gap-1 rounded-full border border-white/15 bg-[#1B2A4E]/[0.92] px-2 text-white shadow-[0_12px_32px_rgba(27,42,78,0.3)] backdrop-blur-xl">
            {/* Main clickable center: Progress ring + Icon + Section label + Alert dot */}
            <button
              type="button"
              onClick={() => setExpanded(true)}
              aria-expanded={expanded}
              aria-label={`Current section: ${activeItem.number} ${activeItem.label}. Tap to jump to another section.`}
              className="flex h-9 items-center gap-2.5 rounded-full pr-2.5 pl-1 transition-colors hover:bg-white/10"
            >
              <span className="relative flex h-7 w-7 shrink-0 items-center justify-center">
                <svg
                  className="h-7 w-7 -rotate-90"
                  viewBox="0 0 28 28"
                  aria-hidden="true"
                >
                  <circle
                    cx="14"
                    cy="14"
                    r={ringRadius}
                    fill="none"
                    stroke="rgba(255,255,255,0.2)"
                    strokeWidth="2.5"
                  />
                  <circle
                    cx="14"
                    cy="14"
                    r={ringRadius}
                    fill="none"
                    stroke="#A6CE39"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                  />
                </svg>
                <ActiveIcon className="absolute h-3.5 w-3.5 text-white" />
              </span>

              <span
                key={activeItem.id}
                className="gf-island-text flex items-center gap-1.5 whitespace-nowrap text-[13px] font-bold tracking-tight text-white"
              >
                <span className="tabular-nums text-[#A6CE39]">
                  {activeItem.number}
                </span>
                <span>{activeItem.label}</span>
              </span>

              {hasAlertBelow && (
                <span
                  className="ml-0.5 h-2 w-2 shrink-0 rounded-full bg-[#E5534B] ring-2 ring-[#1B2A4E]"
                  title="Attention needed below"
                  aria-label="Attention needed in a section below"
                />
              )}
            </button>

            {/* Vertical divider */}
            <span className="h-5 w-px bg-white/15" aria-hidden="true" />

            {/* Prev / Next arrows */}
            <div className="flex items-center">
              <button
                type="button"
                disabled={activeIndex <= 0}
                onClick={() => {
                  const prev = items[activeIndex - 1];
                  if (prev) onJump(prev.id);
                }}
                aria-label="Previous section"
                title="Previous section (K)"
                className="flex h-8 w-8 items-center justify-center rounded-full text-white/80 transition-colors hover:bg-white/12 hover:text-white disabled:opacity-30"
              >
                <ChevronUp className="h-4 w-4" />
              </button>
              <button
                type="button"
                disabled={activeIndex >= items.length - 1}
                onClick={() => {
                  const next = items[activeIndex + 1];
                  if (next) onJump(next.id);
                }}
                aria-label="Next section"
                title="Next section (J)"
                className="flex h-8 w-8 items-center justify-center rounded-full text-white/80 transition-colors hover:bg-white/12 hover:text-white disabled:opacity-30"
              >
                <ChevronDown className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* 56px round lemon green Magic sparkle button (shown when enabled in Customise) */}
          {showMagicButton && (
            <button
              type="button"
              onClick={onMagicClick}
              aria-label="Open command search (Ctrl+K)"
              title="Search or jump (Ctrl / Cmd + K)"
              className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#A6CE39] text-[#1B2A4E] shadow-[0_12px_28px_rgba(27,42,78,0.28)] ring-2 ring-white/80 transition-transform hover:scale-105 hover:bg-[#B2DA44] active:scale-95"
            >
              <Sparkles className="h-6 w-6" strokeWidth={2.3} />
            </button>
          )}
        </div>
      )}
    </>
  );
}
