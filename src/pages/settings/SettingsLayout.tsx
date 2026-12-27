import { HeroTitle } from '../../components/layout/HeroTitle';
import { KeyboardEvent, ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, Outlet, useLocation, useNavigationType, useOutletContext } from 'react-router-dom';
import { ClipboardCheck, History, Lock, PanelLeftClose, PanelLeftOpen, Search } from 'lucide-react';
import { heroGhostButtonClass } from '../../components/people/PeopleHeroCard';
import { InfoTooltip, SampleDataBadge } from '../../components/ui';
import { TopBar } from '../../components/layout/TopBar';
import { useScrollReveal } from '../../components/layout/useScrollReveal';
import { ReviewChangesModal, SCard, ScopeSwitcher, SettingsIcon, SoonChip } from '../../components/settings/settingsUi';
import { UnsavedProvider, useUnsaved } from '../../components/settings/unsaved';
import { useSettings } from '../../context/SettingsContext';
import { BRANCH_IDS, scopeName } from '../../settings/branches';
import { computeSetupIssues } from '../../settings/issues';
import { accessOf } from '../../settings/access';
import { CategoryId, categoryOf, isPageAvailable, MENU, MenuPage, SETTINGS } from '../../settings/registry';
import { can, isOpenToBranches, reachableScopes } from '../../settings/resolver';
import { searchSettings } from '../../settings/search';
import { PageId, ScopeId } from '../../settings/types';
import { HeroArt } from '../../components/layout/HeroArt';

export interface SettingsOutlet {
  scope: ScopeId;
  setScope: (s: ScopeId) => void;
  /** Scopes this user may look at on the current page. */
  scopeOptions: (page: PageId) => ScopeId[];
  /** True when the user's roles reach the whole church (not just one branch). */
  churchWide: boolean;
  openReview: () => void;
}

export const useSettingsOutlet = () => useOutletContext<SettingsOutlet>();

const CATEGORY_INTRO: Record<CategoryId, string> = {
  overview: 'Every branch at a glance: setup issues, decisions to confirm and recent changes.',
  'branches-people': 'Branches, their features, and who can sign in with which roles.',
  processes: 'How work is approved, how visitors move along the pathway and how follow up runs.',
  modules: 'Rules for each part of the app, set for the church or for one branch.',
  church: 'Church profile, branding, words and yearly targets.',
  system: 'Security, privacy, integrations and the full change history.',
};

const ALL_SCOPES: ScopeId[] = ['church', 'hq', ...BRANCH_IDS];
const LAST_KEY = 'gf_settings_last_page';

function readLast(): Partial<Record<CategoryId, string>> {
  try {
    return JSON.parse(window.localStorage.getItem(LAST_KEY) ?? '{}');
  } catch {
    return {};
  }
}

function writeLast(cat: CategoryId, path: string) {
  try {
    window.localStorage.setItem(LAST_KEY, JSON.stringify({ ...readLast(), [cat]: path }));
  } catch {
    // Remembering the last page is a convenience only.
  }
}

/** The settings page a path points at; branch workspaces and features count as Branches. */
function locate(pathname: string): { page: PageId; item: PageId } {
  const seg = (pathname.split('/')[2] ?? 'overview') as PageId;
  if (pathname.startsWith('/settings/branches/') || seg === 'features') return { page: seg, item: 'branches' };
  return { page: seg, item: seg };
}

const MENU_COLLAPSED_KEY = 'gf_settings_menu_collapsed';

const pagePath = (p: PageId) => (p === 'overview' ? '/settings' : `/settings/${p}`);

export function SettingsPageHeader({ title, intro, scope, options, onScope, actions }: { title: string; intro?: string; scope?: ScopeId; options?: ScopeId[]; onScope?: (s: ScopeId) => void; actions?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-[22px] font-bold tracking-tight text-[#1B2A4E]">{title}</h1>
        {intro && <p className="mt-1 text-[14px] text-[#5C636B]">{intro}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        {scope && options && onScope && <ScopeSwitcher value={scope} options={options} onChange={onScope} />}
        {actions}
      </div>
    </header>
  );
}

/* ---------------- top bar search ---------------- */

function SettingsSearch({ phone = false }: { phone?: boolean }) {
  const id = phone ? 'settings-search-phone' : 'settings-search';
  const { go } = useUnsaved();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const results = useMemo(() => searchSettings(q, 8), [q]);
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => wrap.current && !wrap.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const pick = (i: number) => {
    const r = results[i];
    if (!r) return;
    setOpen(false);
    setQ('');
    go(r.path);
  };

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, results.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
    else if (e.key === 'Enter') { e.preventDefault(); pick(active); }
    else if (e.key === 'Escape') setOpen(false);
  };

  const showing = open && q.trim().length >= 2;
  return (
    <div ref={wrap} className={phone ? 'relative mb-4 md:hidden' : 'relative hidden flex-1 justify-center md:flex md:max-w-[240px] lg:max-w-[320px] xl:max-w-[380px]'}>
      <div className="relative w-full">
        <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#8A919A]" aria-hidden="true" />
        <label htmlFor={id} className="sr-only">Search settings</label>
        <input
          id={id}
          type="search"
          role="combobox"
          aria-expanded={showing}
          aria-controls={`${id}-results`}
          aria-activedescendant={showing && results[active] ? `${id}-${active}` : undefined}
          autoComplete="off"
          value={q}
          onChange={(e) => { setQ(e.target.value); setOpen(true); setActive(0); }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKey}
          placeholder="Search settings"
          className="gf-soft-shadow h-11 w-full rounded-full bg-white pl-11 pr-4 text-[13px] font-medium text-[#363F48] placeholder:text-[#8A919A] focus:outline-none focus:ring-2 focus:ring-[#1B2A4E]/20"
        />
        {showing && (
          <ul id={`${id}-results`} role="listbox" aria-label="Search results" className="absolute right-0 left-0 z-50 mt-2 max-h-[360px] overflow-y-auto rounded-[16px] border border-[#D3D8E0] bg-white p-1.5 shadow-[0_14px_36px_rgba(27,42,78,0.14)]">
            {results.length === 0 && <li className="px-3 py-2.5 text-[13px] text-[#5C636B]">No settings match “{q}”.</li>}
            {results.map((r, i) => (
              <li
                key={r.id}
                id={`${id}-${i}`}
                role="option"
                aria-selected={i === active}
                onMouseDown={(e) => { e.preventDefault(); pick(i); }}
                onMouseEnter={() => setActive(i)}
                className={`cursor-pointer rounded-[12px] px-3 py-2 ${i === active ? 'bg-[#F1F8E0]' : ''}`}
              >
                <span className="block text-[13.5px] font-semibold text-[#1B2A4E]">{r.label}</span>
                <span className="block text-[12px] text-[#5C636B]">{r.context}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/* ---------------- layout ---------------- */

export function SettingsLayout() {
  return (
    <UnsavedProvider>
      <SettingsFrame />
    </UnsavedProvider>
  );
}

function SettingsFrame() {
  const { state, user, externalUpdate, clearExternalUpdate } = useSettings();
  const location = useLocation();
  const navType = useNavigationType();
  const { go, count: unsavedCount, saveAll, discardAll } = useUnsaved();
  const [reviewOpen, setReviewOpen] = useState(false);
  // The sub menu can shrink to an icon rail; remembered per browser.
  const [menuCollapsed, setMenuCollapsed] = useState(() => {
    try {
      return window.localStorage.getItem(MENU_COLLAPSED_KEY) === '1';
    } catch {
      return false;
    }
  });
  const toggleMenu = () =>
    setMenuCollapsed((c) => {
      try {
        window.localStorage.setItem(MENU_COLLAPSED_KEY, c ? '0' : '1');
      } catch {
        // ignore storage errors
      }
      return !c;
    });
  const scrollRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const { page, item } = locate(location.pathname);
  const category = categoryOf(page);

  const reachable = useMemo(() => reachableScopes(user, ALL_SCOPES).filter((s) => can(state, user, 'view', 'settings', s).allowed), [user, state]);
  const churchWide = reachable.includes('church');

  // Hide what the user cannot open. Branch-only users see pages that hold settings open to their branch.
  const pageVisible = (p: MenuPage) => {
    if (churchWide) return true;
    if (p.churchOnly) return false;
    if (p.id === 'overview') return true;
    return SETTINGS.some((d) => d.page === p.id && d.scopes.includes('branch') && isOpenToBranches(state, d));
  };
  const categories = MENU.map((c) => ({ ...c, pages: c.pages.filter(pageVisible) })).filter((c) => c.pages.length > 0);
  const current = categories.find((c) => c.id === category);

  const params = new URLSearchParams(location.search);
  const scopeOptions = (p: PageId) => reachable.filter((s) => s !== 'hq' || p === 'finance');
  const requested = params.get('scope') as ScopeId | null;
  const options = scopeOptions(page);
  const scope: ScopeId = requested && options.includes(requested) ? requested : options[0] ?? 'church';
  const setScope = (s: ScopeId) => {
    const next = new URLSearchParams(location.search);
    next.set('scope', s);
    next.delete('focus');
    go(`${location.pathname}?${next.toString()}`);
  };

  // Amber dot on categories that hold a setup issue the user can see.
  const issueCounts = useMemo(() => {
    const issues = computeSetupIssues(state, accessOf(state).users).filter((i) => churchWide || (i.branchId && reachable.includes(i.branchId)));
    const counts = new Map<CategoryId, number>();
    issues.forEach((i) => {
      const cat = categoryOf((i.fix.path.split('?')[0].split('/')[2] ?? 'overview') as PageId);
      counts.set(cat, (counts.get(cat) ?? 0) + 1);
    });
    return counts;
  }, [state, churchWide, reachable]);

  // Remember the last page in each category.
  useEffect(() => {
    writeLast(category, location.pathname + location.search);
  }, [category, location.pathname, location.search]);

  // New page starts at the top; Back and Forward return to where you were.
  // Entries opened by a typed address all share the key "default", so fall back to the address.
  const posKey = location.key === 'default' ? location.pathname + location.search : location.key;
  const positions = useRef(new Map<string, number>());
  const keyRef = useRef(posKey);
  useLayoutEffect(() => {
    keyRef.current = posKey;
    const el = scrollRef.current;
    if (el) el.scrollTop = navType === 'POP' ? positions.current.get(posKey) ?? 0 : 0;
  }, [posKey, navType]);
  useScrollReveal(scrollRef, location.pathname);

  const openCategory = (id: CategoryId) => {
    const cat = categories.find((c) => c.id === id);
    if (!cat) return;
    const last = readLast()[id];
    const lastOk = last && cat.pages.some((p) => locate(last.split('?')[0]).item === p.id);
    go(lastOk ? last! : pagePath(cat.pages[0].id));
  };

  // Keep the selected tab visible when the tab row scrolls sideways (tablet and phone).
  useEffect(() => {
    tabRefs.current[categories.findIndex((c) => c.id === category)]?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [category]); // eslint-disable-line react-hooks/exhaustive-deps

  const onTabKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const n = categories.length;
    const to = e.key === 'ArrowRight' ? (i + 1) % n : e.key === 'ArrowLeft' ? (i - 1 + n) % n : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : -1;
    if (to < 0) return;
    e.preventDefault();
    tabRefs.current[to]?.focus();
  };

  if (reachable.length === 0) {
    return (
      <div className="flex h-full min-h-0 flex-col pb-[84px] lg:pb-4">
        <TopBar />
        <div className="mx-auto w-full max-w-[1400px] px-5 sm:px-8">
        <SCard>
          <div className="flex items-start gap-3">
            <Lock className="mt-0.5 h-5 w-5 text-[#2B4373]" />
            <div>
              <h1 className="text-[18px] font-bold text-[#1B2A4E]">Settings are not open to your role</h1>
              <p className="mt-1 text-[14px] text-[#5C636B]">{user.name} has no settings permission. A Super Admin or the Church Secretary of your branch can change settings for you.</p>
            </div>
          </div>
        </SCard>
        </div>
      </div>
    );
  }

  const outlet: SettingsOutlet = { scope, setScope, scopeOptions, churchWide, openReview: () => setReviewOpen(true) };
  const draftCount = state.drafts.length;
  const showSub = category !== 'overview' && current;

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* One scroll area: the top bar and hero scroll away so the page gets the full height. */}
      <div
        ref={scrollRef}
        onScroll={(e) => positions.current.set(keyRef.current, e.currentTarget.scrollTop)}
        className="gf-scroll relative min-h-0 flex-1 overflow-y-auto overscroll-contain pb-[84px] lg:pb-4"
        data-settings-scroll
      >
      {/* Same top bar as every other page, with the settings search in the middle */}
      <TopBar searchSlot={<SettingsSearch />} />

      <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-6 px-5 sm:px-8">
      {/* Navy hero with the category tabs, as on People and Visitors */}
      <section className="gf-hero-gradient gf-hero-has-art shrink-0 rounded-[28px] px-5 pt-5 pb-5 text-white sm:px-8 sm:pt-7 sm:pb-7">
        <div className="gf-hero-art-row flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <HeroArt />
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-3">
              <HeroTitle title="Settings" />
              <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-white">
                {churchWide ? 'All branches' : scopeName(reachable[0])}
              </span>
              <SampleDataBadge className="hidden !border-white/20 !bg-white/10 !text-white/90 sm:inline-flex" />
              <InfoTooltip text={`Viewing as ${user.name}. Switch people in the top bar to preview what each role can change.`} />
            </div>
            <p className="hidden text-[13px] font-medium text-white/75 sm:block">{CATEGORY_INTRO[category]}</p>
          </div>
          <div className="hidden flex-wrap items-center gap-2.5 sm:flex">
            {churchWide && (
              <button type="button" onClick={() => go('/settings/history')} className={heroGhostButtonClass}>
                <History className="h-4 w-4" />
                Change history
              </button>
            )}
            {draftCount > 0 && (
              <button
                type="button"
                onClick={() => { clearExternalUpdate(); setReviewOpen(true); }}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#A6CE39] px-5 text-[13px] font-bold text-[#1B2A4E] transition-colors hover:bg-[#96BC2F]"
              >
                <ClipboardCheck className="h-4 w-4" />
                Review changes
                <span className="rounded-full bg-[#1B2A4E] px-1.5 py-0.5 text-[10px] font-extrabold leading-none text-white tabular-nums">{draftCount}</span>
              </button>
            )}
          </div>
        </div>

        <div className="mt-4 max-w-full overflow-x-auto sm:mt-6 overscroll-x-contain gf-no-scrollbar">
          <div role="tablist" aria-label="Settings categories" className="inline-flex rounded-full bg-white/10 p-1">
            {categories.map((c, i) => {
              const selected = c.id === category;
              const issues = issueCounts.get(c.id) ?? 0;
              return (
                <button
                  key={c.id}
                  ref={(el) => { tabRefs.current[i] = el; }}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => openCategory(c.id)}
                  onKeyDown={(e) => onTabKey(e, i)}
                  className={`relative inline-flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-2.5 text-[12.5px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A6CE39] ${
                    selected ? 'bg-white text-[#1B2A4E]' : 'text-white/80 hover:text-white'
                  }`}
                >
                  <SettingsIcon name={c.icon} className="h-4 w-4" />
                  {c.label}
                  {issues > 0 && (
                    <span className="rounded-full bg-[#F0A23B] px-1.5 py-0.5 text-[10px] font-extrabold leading-none text-[#1B2A4E] tabular-nums">
                      {issues}
                      <span className="sr-only"> setup {issues === 1 ? 'issue' : 'issues'}</span>
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <div className="flex items-start gap-6">
        {/* C. Sub menu: only the selected category. Stays in view while the page scrolls. */}
        {showSub && (
          <aside className={`sticky top-4 hidden max-h-[calc(100dvh-2rem)] shrink-0 overflow-y-auto overscroll-contain transition-[width] duration-200 ease-out lg:block ${menuCollapsed ? 'w-[68px]' : 'w-[240px]'}`}>
            <nav aria-label={`${current.label} settings`} className="rounded-2xl border border-[#D3D8E0] bg-white p-2.5">
              <div className={`flex items-center gap-2 pb-2.5 ${menuCollapsed ? 'justify-center' : 'justify-between pl-1.5'}`}>
                {!menuCollapsed && <p className="truncate text-[12px] font-bold text-[#8A919A]">{current.label}</p>}
                <button
                  type="button"
                  onClick={toggleMenu}
                  aria-expanded={!menuCollapsed}
                  aria-label={menuCollapsed ? 'Expand menu' : 'Collapse menu'}
                  title={menuCollapsed ? 'Expand menu' : 'Collapse menu'}
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border border-[#D8DDE5] text-[#5C636B] hover:bg-[#F4F6FA] hover:text-[#1B2A4E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A6CE39]"
                >
                  {menuCollapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
                </button>
              </div>
              <ul className="space-y-1.5">
                {current.pages.map((p) => {
                  const selected = p.id === item;
                  const available = isPageAvailable(p.id);
                  return (
                    <li key={p.id}>
                      <Link
                        to={pagePath(p.id)}
                        aria-current={selected ? 'page' : undefined}
                        aria-label={menuCollapsed ? `${p.label}${available ? '' : ' (soon)'}` : undefined}
                        title={menuCollapsed ? p.label : undefined}
                        className={`flex h-11 items-center gap-2.5 rounded-[12px] border text-[13.5px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A6CE39] ${menuCollapsed ? 'justify-center px-0' : 'px-2'} ${
                          selected
                            ? 'border-[#A6CE39] bg-[#F1F8E0] font-bold text-[#1B2A4E]'
                            : available
                              ? 'border-[#D8DDE5] font-semibold text-[#363F48] hover:border-[#C9CFD9] hover:bg-[#F7F8FB]'
                              : 'border-[#D8DDE5] font-semibold text-[#8A919A] hover:bg-[#F7F8FB]'
                        }`}
                      >
                        <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] ${selected ? 'bg-[#A6CE39] text-[#1B2A4E]' : available ? 'text-[#2B4373]' : 'text-[#8A919A]'}`}>
                          <SettingsIcon name={p.icon} className="h-4 w-4" />
                        </span>
                        {!menuCollapsed && <span className="min-w-0 flex-1 truncate">{p.label}</span>}
                        {!menuCollapsed && !available && <SoonChip />}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </nav>
          </aside>
        )}

        {/* D. Page content */}
        <div className="relative min-w-0 flex-1">
          <SettingsSearch phone />
          {showSub && (
            <label className="mb-6 block lg:hidden">
              <span className="sr-only">{current.label} page</span>
              <select
                value={item}
                onChange={(e) => go(pagePath(e.target.value as PageId))}
                className="h-11 w-full rounded-[12px] border border-[#D3D8E0] bg-white px-3 text-[14px] font-semibold text-[#1B2A4E] focus:outline-none focus:ring-2 focus:ring-[#A6CE39]"
              >
                {current.pages.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}{isPageAvailable(p.id) ? '' : ' (soon)'}
                  </option>
                ))}
              </select>
            </label>
          )}

          <div key={location.pathname} className="gf-page-enter space-y-6">
            <Outlet context={outlet} />
          </div>

          {(draftCount > 0 || unsavedCount > 0) && (
            <div className="sticky bottom-0 z-10 pt-6">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#F0A23B]/50 bg-[#FFF8EC] px-5 py-3 shadow-[0_-6px_20px_rgba(27,42,78,0.06)]" role="status">
                <p className="text-[13.5px] font-semibold text-[#6B4410]">
                  {unsavedCount > 0
                    ? `Unsaved changes on this page (${unsavedCount}).`
                    : `${draftCount} draft ${draftCount === 1 ? 'change' : 'changes'} not yet published.`}
                  {externalUpdate && ' Another admin has published since you started.'}
                </p>
                <div className="flex gap-2">
                  {unsavedCount > 0 ? (
                    <>
                      <button type="button" onClick={discardAll} className="h-10 rounded-[12px] border border-[#D3D8E0] bg-white px-4 text-[13px] font-semibold text-[#1B2A4E] hover:bg-[#F4F6FA]">Discard</button>
                      <button type="button" onClick={() => saveAll()} className="h-10 rounded-[12px] bg-[#A6CE39] px-4 text-[13px] font-bold text-[#1B2A4E] hover:bg-[#96BC2F]">Save</button>
                    </>
                  ) : (
                    <button type="button" onClick={() => { clearExternalUpdate(); setReviewOpen(true); }} className="h-10 rounded-[12px] bg-[#1B2A4E] px-4 text-[13px] font-bold text-white hover:bg-[#2B4373]">
                      Review changes
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      </div>
      </div>

      <ReviewChangesModal open={reviewOpen} onClose={() => setReviewOpen(false)} />
    </div>
  );
}
