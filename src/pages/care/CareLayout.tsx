import { HeroTitle } from '../../components/layout/HeroTitle';
import { KeyboardEvent, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { Eye, EyeOff, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { SampleDataBadge } from '../../components/ui';
import { TopBar } from '../../components/layout/TopBar';
import { SoonChip } from '../../components/settings/settingsUi';
import { useSettings } from '../../context/SettingsContext';
import { useAuthRole } from '../../context/AuthRoleContext';
import { careTabsFor, CareTabDef, CareTabId } from '../../care/menu';
import { careCtx, useCare } from '../../care/store';
import { CarePage } from './CarePages';
import { LockScreen, NotFound, useIdleLock } from './careUi';
import { RequestForm } from './RequestForm';
import { FeatureGate } from '../../components/settings/FeatureGate';
import { WorriedLink, WorriedPage } from './SafeguardingPages';
import { HeroArt } from '../../components/layout/HeroArt';

/** `/care/:tab/:page`, as in Settings, Analytics and Communication. Names and content never go in the address. */
function locate(pathname: string): { tab: CareTabId | 'new' | 'worried' | null; page: string | null; detail: string | null; kind: string | null } {
  const [, , tab, page, ref] = pathname.split('/');
  // `/care/:tab/request/:ref` opens one request; the reference carries no name or content.
  if (page && DETAIL_KINDS.includes(page) && ref) return { tab: (tab as CareTabId) || null, page: null, detail: ref, kind: page };
  return { tab: (tab as CareTabId | 'new' | 'worried') || null, page: page || null, detail: null, kind: null };
}

/** One record: a prayer request, a safeguarding concern, a case or a welfare request. */
const DETAIL_KINDS = ['request', 'concern', 'case', 'help'];
/** The side menu shows where a record was opened from. */
const DETAIL_HOME: Record<string, string> = { 'my-care/request': 'requests', 'my-care/case': 'cases', 'prayer/request': 'all', 'safeguarding/concern': 'concerns', 'cases/case': 'open', 'welfare/help': 'requests' };

export function CareLayout() {
  const location = useLocation();
  const { user } = useSettings();
  const { roleId } = useAuthRole();
  const { store } = useCare();
  const scrollRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  // Per screen conveniences only; nothing about care is kept in browser storage.
  const [menuCollapsed, setMenuCollapsed] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [locked, unlock] = useIdleLock();

  const tabs = useMemo(() => careTabsFor(user, { ...careCtx(), grants: store.grants }, store), [user, store]);
  const { tab: tabId, page: pageId, detail, kind } = locate(location.pathname);
  const tab: CareTabDef | undefined = tabId && tabId !== 'new' && tabId !== 'worried' ? tabs.find((t) => t.id === tabId) : undefined;
  // Safeguarding stays on in every branch, even where Prayer is switched off.
  const alwaysOn = tabId === 'worried' || tabId === 'safeguarding';
  const page = tab ? tab.pages.find((p) => p.id === (detail ? DETAIL_HOME[`${tab.id}/${kind}`] : pageId ?? tab.pages[0].id)) : undefined;
  const serviceId = new URLSearchParams(location.search).get('service') ?? undefined;

  useLayoutEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [location.pathname]);

  // Members send and follow their requests in the member app.
  if (roleId === 'member') return <Navigate to="/mobile/member?tab=prayer" replace />;

  const shell = (body: React.ReactNode) => (
    <div className="flex h-full min-h-0 flex-col">
      <div ref={scrollRef} className="gf-scroll relative min-h-0 flex-1 overflow-y-auto overscroll-contain pb-[84px] lg:pb-4" data-care-scroll>
        <TopBar />
        {/* The switch-off notice sits inside the shell, so the top bar stays. */}
        <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-6 px-4 sm:px-8">
          {alwaysOn ? body : <FeatureGate feature="prayer">{body}</FeatureGate>}
        </div>
      </div>
    </div>
  );

  if (locked) return shell(<LockScreen onUnlock={unlock} />);
  // Anyone signed in may send a request (a ministry head, the Secretary, a Homecell leader); sending gives no access afterwards.
  if (tabId === 'new')
    return shell(
      <div className="mx-auto w-full max-w-[880px] space-y-6 pt-2" data-care-new>
        <section className="rounded-2xl border border-[#DDE0E6] bg-white p-6">
          <h1 className="text-[20px] font-bold text-[#1B2A4E]">New prayer request</h1>
          <p className="mt-1 text-[13.5px] text-[#5C636B]">Four short steps. It takes less than a minute.</p>
        </section>
        <RequestForm mode="staff" serviceId={serviceId} />
      </div>,
    );
  // Anyone signed in can raise a safety concern. It goes to the safeguarding lead; the reporter cannot open it later.
  if (tabId === 'worried') return shell(<WorriedPage />);
  // Without access, the normal "Page not found": nobody learns what exists here.
  if (!tabs.length || (tabId && !tab) || (tab && !page)) return shell(<NotFound />);
  if (!tab) return <Navigate to={`/care/${tabs[0].id}`} replace />;
  if (!page) return shell(<NotFound />);

  const onTabKey = (e: KeyboardEvent<HTMLAnchorElement>, i: number) => {
    const n = tabs.length;
    const to = e.key === 'ArrowRight' ? (i + 1) % n : e.key === 'ArrowLeft' ? (i - 1 + n) % n : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : -1;
    if (to < 0) return;
    e.preventDefault();
    tabRefs.current[to]?.focus();
  };
  const pagePath = (id: string) => `/care/${tab.id}${id === tab.pages[0].id ? '' : `/${id}`}`;
  const sideMenu = tab.pages.length > 1;

  return shell(
    <>
      <section data-hero className="gf-hero-gradient gf-hero-has-art shrink-0 rounded-[28px] px-5 pt-5 pb-5 text-white sm:px-8 sm:pt-7 sm:pb-7">
        <div className="gf-hero-art-row flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <HeroArt />
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-3">
              <HeroTitle title="Prayer & Care" />
              <SampleDataBadge className="hidden !border-white/20 !bg-white/10 !text-white/90 sm:inline-flex" />
            </div>
            <p className="hidden text-[13px] font-medium text-white/75 sm:block">{tab.intro}</p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2.5">
          {tab.id !== 'safeguarding' && <WorriedLink onHero />}
          <button
            type="button"
            onClick={() => setHidden((h) => !h)}
            aria-pressed={hidden}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white/14 px-4 text-[13px] font-semibold text-white transition-colors hover:bg-white/22 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A6CE39]"
            data-hide-details
          >
            {hidden ? <Eye className="h-4 w-4" aria-hidden="true" /> : <EyeOff className="h-4 w-4" aria-hidden="true" />}
            {hidden ? 'Show details' : 'Hide details'}
          </button>
          </div>
        </div>
        <nav aria-label="Prayer and care sections" className="mt-4 max-w-full overflow-x-auto overscroll-x-contain sm:mt-6 gf-no-scrollbar">
          <div className="inline-flex rounded-full bg-white/10 p-1">
            {tabs.map((t, i) => {
              const selected = t.id === tab.id;
              const Icon = t.icon;
              return (
                <Link
                  key={t.id}
                  ref={(el) => {
                    tabRefs.current[i] = el;
                  }}
                  to={`/care/${t.id}`}
                  aria-current={selected ? 'page' : undefined}
                  onKeyDown={(e) => onTabKey(e, i)}
                  data-care-tab={t.id}
                  className={`inline-flex h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-2.5 text-[12.5px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A6CE39] sm:h-9 ${selected ? 'bg-white text-[#1B2A4E]' : 'text-white/80 hover:text-white'}`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {t.label}
                </Link>
              );
            })}
          </div>
        </nav>
      </section>

      <div className="flex items-start gap-6">
        {sideMenu && (
          <aside className={`sticky top-4 hidden max-h-[calc(100dvh-2rem)] shrink-0 overflow-y-auto overscroll-contain transition-[width] duration-200 ease-out lg:block ${menuCollapsed ? 'w-[68px]' : 'w-[240px]'}`}>
            <nav aria-label={`${tab.label} pages`} className="rounded-2xl border border-[#DDE0E6] bg-white p-2.5">
              <div className={`flex items-center gap-2 pb-2.5 ${menuCollapsed ? 'justify-center' : 'justify-between pl-1.5'}`}>
                {!menuCollapsed && <p className="truncate text-[12px] font-bold text-[#8A919A]">{tab.label}</p>}
                <button
                  type="button"
                  onClick={() => setMenuCollapsed((c) => !c)}
                  aria-expanded={!menuCollapsed}
                  aria-label={menuCollapsed ? 'Expand menu' : 'Collapse menu'}
                  title={menuCollapsed ? 'Expand menu' : 'Collapse menu'}
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border border-[#DDE0E6] text-[#5C636B] hover:bg-[#F4F6FA] hover:text-[#1B2A4E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A6CE39]"
                >
                  {menuCollapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
                </button>
              </div>
              <ul className="space-y-1.5">
                {tab.pages.map((p) => {
                  const selected = p.id === page.id && !detail;
                  return (
                    <li key={p.id}>
                      <Link
                        to={pagePath(p.id)}
                        aria-current={selected ? 'page' : undefined}
                        aria-label={menuCollapsed ? `${p.label}${p.built ? '' : ' (soon)'}` : undefined}
                        title={menuCollapsed ? p.label : undefined}
                        className={`flex h-11 items-center gap-2.5 rounded-[12px] border text-[13.5px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A6CE39] ${menuCollapsed ? 'justify-center px-0' : 'px-3'} ${
                          selected ? 'border-[#A6CE39] bg-[#F1F8E0] font-bold text-[#1B2A4E]' : p.built ? 'border-[#DDE0E6] font-semibold text-[#363F48] hover:bg-[#F7F8FB]' : 'border-[#DDE0E6] font-semibold text-[#8A919A] hover:bg-[#F7F8FB]'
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
        )}

        <div className="relative min-w-0 flex-1 space-y-6">
          {sideMenu && (
            <label className="block lg:hidden">
              <span className="sr-only">{tab.label} page</span>
              <select
                value={page.id}
                onChange={(e) => (window.location.hash = `#${pagePath(e.target.value)}`)}
                className="h-11 w-full rounded-[12px] border border-[#DDE0E6] bg-white px-3 text-[14px] font-semibold text-[#1B2A4E] focus:outline-none focus:ring-2 focus:ring-[#A6CE39]"
              >
                {tab.pages.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                    {p.built ? '' : ' (soon)'}
                  </option>
                ))}
              </select>
            </label>
          )}
          {/* Hide details blurs everything when others are nearby; the text stays out of reach until shown again. */}
          <div key={location.pathname} className={`gf-page-enter space-y-6 transition-[filter] ${hidden ? 'pointer-events-none select-none blur-md' : ''}`} aria-hidden={hidden || undefined} data-care-content>
            <CarePage tab={tab} page={page} detail={detail ?? undefined} detailKind={kind ?? undefined} />
          </div>
        </div>
      </div>
    </>,
  );
}
