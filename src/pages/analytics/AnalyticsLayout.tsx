import { HeroTitle } from '../../components/layout/HeroTitle';
import { KeyboardEvent, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigationType } from 'react-router-dom';
import { Lock, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { InfoTooltip, SampleDataBadge } from '../../components/ui';
import { TopBar } from '../../components/layout/TopBar';
import { useScrollReveal } from '../../components/layout/useScrollReveal';
import { SCard, SoonChip } from '../../components/settings/settingsUi';
import { FilterBar } from '../../components/analytics/AnalyticsUi';
import { KpiSlotContext } from '../../components/analytics/AnalyticsCharts';
import { ANALYTICS_TABS, AnalyticsTabDef } from '../../analytics/menu';
import { TabId } from '../../analytics/registry';
import { useAnalytics, useAnalyticsFilters } from '../../analytics/useAnalytics';
import { scopeName } from '../../settings/branches';
import { AnalyticsPage } from './AnalyticsPages';
import { HeroArt } from '../../components/layout/HeroArt';

const MENU_COLLAPSED_KEY = 'gf_analytics_menu_collapsed';

/** `/analytics/:tab/:page`, with `overview` (or `all` for Reports) as the default page. */
function locate(pathname: string): { tab: TabId | null; page: string | null; item: string | null } {
  const [, , tab, page, item] = pathname.split('/');
  return { tab: (tab as TabId) || null, page: page || null, item: item || null };
}

export function AnalyticsLayout() {
  const location = useLocation();
  const navType = useNavigationType();
  const { filters, setFilters, search } = useAnalyticsFilters();
  const { ctx, viewer, loading, error, retry } = useAnalytics(filters);
  const scrollRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const [kpiSlot, setKpiSlot] = useState<HTMLDivElement | null>(null);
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

  const tabs = ANALYTICS_TABS.filter((t) => viewer.tabs[t.id]);
  const { tab: tabId, page: pageId, item } = locate(location.pathname);
  // Library pages have no filters; a report and meeting mode follow them.
  const isLibrary = tabId === 'reports' && !['open', 'meeting', 'custom'].includes(pageId ?? '');
  const tab: AnalyticsTabDef | undefined = tabId ? tabs.find((t) => t.id === tabId) : undefined;
  const page = tab ? tab.pages.find((p) => p.id === (pageId ?? tab.pages[0].id)) : undefined;

  // New page starts at the top; Back and Forward return to where you were.
  const positions = useRef(new Map<string, number>());
  const posKey = location.key === 'default' ? location.pathname : location.key;
  const keyRef = useRef(posKey);
  useLayoutEffect(() => {
    keyRef.current = posKey;
    const el = scrollRef.current;
    if (el) el.scrollTop = navType === 'POP' ? positions.current.get(posKey) ?? 0 : 0;
  }, [posKey, navType]);
  useScrollReveal(scrollRef, location.pathname);

  useEffect(() => {
    tabRefs.current[tabs.findIndex((t) => t.id === tabId)]?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [tabId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!tabs.length) {
    return (
      <div className="flex h-full min-h-0 flex-col pb-[84px] lg:pb-4">
        <TopBar />
        <div className="mx-auto w-full max-w-[1400px] px-5 sm:px-8">
          <SCard>
            <div className="flex items-start gap-3">
              <Lock className="mt-0.5 h-5 w-5 text-[#2B4373]" aria-hidden="true" />
              <div>
                <h1 className="text-[18px] font-bold text-[#1B2A4E]">Analytics is not open to your role</h1>
                <p className="mt-1 text-[14px] text-[#5C636B]">{viewer.name || 'This person'} has no reports permission. Members see their own attendance and giving in the member portal.</p>
              </div>
            </div>
          </SCard>
        </div>
      </div>
    );
  }

  // Unknown or closed tab or page: go to the first one this person may open, keeping the filters.
  if (!tab) return <Navigate to={`/analytics/${tabs[0].id}${search}`} replace />;
  if (!page) return <Navigate to={`/analytics/${tab.id}${search}`} replace />;

  const onTabKey = (e: KeyboardEvent<HTMLAnchorElement>, i: number) => {
    const n = tabs.length;
    const to = e.key === 'ArrowRight' ? (i + 1) % n : e.key === 'ArrowLeft' ? (i - 1 + n) % n : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : -1;
    if (to < 0) return;
    e.preventDefault();
    tabRefs.current[to]?.focus();
  };
  const pagePath = (id: string) => `/analytics/${tab.id}${id === tab.pages[0].id ? '' : `/${id}`}${search}`;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div
        ref={scrollRef}
        onScroll={(e) => positions.current.set(keyRef.current, e.currentTarget.scrollTop)}
        className="gf-scroll relative min-h-0 flex-1 overflow-y-auto overscroll-contain pb-[84px] lg:pb-4"
        data-analytics-scroll
      >
        <TopBar />
        <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-6 px-5 sm:px-8 [&:has([data-kpi-slot]:not(:empty))_[data-hero]]:pb-16 sm:[&:has([data-kpi-slot]:not(:empty))_[data-hero]]:pb-16">
          <section data-hero className="gf-no-print gf-hero-gradient gf-hero-has-art shrink-0 rounded-[28px] px-5 pt-5 pb-5 text-white sm:px-8 sm:pt-7 sm:pb-7">
            <div className="gf-hero-art-row space-y-1.5">
              <HeroArt />
              <div className="flex flex-wrap items-center gap-3">
                <HeroTitle title="Analytics" />
                <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-white">{viewer.churchWide ? 'All branches' : viewer.branches.length === 1 ? scopeName(viewer.branches[0]) : `${viewer.branches.length} branches`}</span>
                <SampleDataBadge className="hidden !border-white/20 !bg-white/10 !text-white/90 sm:inline-flex" />
                <InfoTooltip text={`Viewing as ${viewer.name}. Figures, charts and drill downs only include what this role may see.`} />
              </div>
              <p className="hidden text-[13px] font-medium text-white/75 sm:block">{tab.intro}</p>
            </div>
            <nav aria-label="Analytics categories" className="mt-4 max-w-full overflow-x-auto overscroll-x-contain sm:mt-6 gf-no-scrollbar">
              <div className="inline-flex rounded-full bg-white/10 p-1">
                {tabs.map((t, i) => {
                  const selected = t.id === tab.id;
                  const Icon = t.icon;
                  return (
                    <Link
                      key={t.id}
                      ref={(el) => { tabRefs.current[i] = el; }}
                      to={`/analytics/${t.id}${search}`}
                      aria-current={selected ? 'page' : undefined}
                      onKeyDown={(e) => onTabKey(e, i)}
                      className={`inline-flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-2.5 text-[12.5px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A6CE39] ${selected ? 'bg-white text-[#1B2A4E]' : 'text-white/80 hover:text-white'}`}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                      {t.label}
                    </Link>
                  );
                })}
              </div>
            </nav>
          </section>

          {/* KPI cards float over the bottom of the hero, as on the other modules. Pages fill it. */}
          <div ref={setKpiSlot} data-kpi-slot className="gf-no-print gf-metric-row px-1 empty:hidden sm:px-4" />

          <div className="flex items-start gap-6">
            <aside className={`sticky top-4 hidden max-h-[calc(100dvh-2rem)] shrink-0 overflow-y-auto overscroll-contain transition-[width] duration-200 ease-out lg:block ${menuCollapsed ? 'w-[68px]' : 'w-[240px]'}`}>
              <nav aria-label={`${tab.label} pages`} className="rounded-2xl border border-[#D3D8E0] bg-white p-2.5">
                <div className={`flex items-center gap-2 pb-2.5 ${menuCollapsed ? 'justify-center' : 'justify-between pl-1.5'}`}>
                  {!menuCollapsed && <p className="truncate text-[12px] font-bold text-[#8A919A]">{tab.label}</p>}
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
                  {tab.pages.filter((p) => !p.hidden).map((p) => {
                    const selected = p.id === page.id;
                    return (
                      <li key={p.id}>
                        <Link
                          to={pagePath(p.id)}
                          aria-current={selected ? 'page' : undefined}
                          aria-label={menuCollapsed ? `${p.label}${p.built ? '' : ' (soon)'}` : undefined}
                          title={menuCollapsed ? p.label : undefined}
                          className={`flex h-11 items-center gap-2.5 rounded-[12px] border text-[13.5px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A6CE39] ${menuCollapsed ? 'justify-center px-0' : 'px-3'} ${
                            selected ? 'border-[#A6CE39] bg-[#F1F8E0] font-bold text-[#1B2A4E]' : p.built ? 'border-[#D8DDE5] font-semibold text-[#363F48] hover:bg-[#F7F8FB]' : 'border-[#D8DDE5] font-semibold text-[#8A919A] hover:bg-[#F7F8FB]'
                          }`}
                        >
                          {menuCollapsed ? <span className="text-[12px] font-extrabold">{p.label.slice(0, 2)}</span> : <span className="min-w-0 flex-1 truncate">{p.label}</span>}
                          {!menuCollapsed && !p.built && <SoonChip />}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </nav>
            </aside>

            <div className="relative min-w-0 flex-1 space-y-6">
              <label className="gf-no-print block lg:hidden">
                <span className="sr-only">{tab.label} page</span>
                <select
                  value={page.hidden ? '' : page.id}
                  onChange={(e) => (window.location.hash = `#${pagePath(e.target.value)}`)}
                  className="h-11 w-full rounded-[12px] border border-[#D3D8E0] bg-white px-3 text-[14px] font-semibold text-[#1B2A4E] focus:outline-none focus:ring-2 focus:ring-[#A6CE39]"
                >
                  {page.hidden && <option value="">{page.label}</option>}
                  {tab.pages.filter((p) => !p.hidden).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                      {p.built ? '' : ' (soon)'}
                    </option>
                  ))}
                </select>
              </label>
              {!isLibrary && (
                <div className="gf-no-print">
                  <FilterBar filters={filters} setFilters={setFilters} viewer={viewer} />
                </div>
              )}
              <div key={location.pathname} className="gf-page-enter space-y-6">
                <KpiSlotContext.Provider value={kpiSlot}>
                  <AnalyticsPage tab={tab} page={page} item={item} ctx={ctx} loading={loading} error={error} retry={retry} search={search} />
                </KpiSlotContext.Provider>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
