import { HeroTitle } from '../../components/layout/HeroTitle';
import { KeyboardEvent, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { FlaskConical, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { InfoTooltip, SampleDataBadge } from '../../components/ui';
import { TopBar } from '../../components/layout/TopBar';
import { SoonChip } from '../../components/settings/settingsUi';
import { useSettings } from '../../context/SettingsContext';
import { buildViewer } from '../../analytics/access';
import { accessOf } from '../../settings/access';
import { DemoUser } from '../../settings/types';
import { getDirectory } from '../../comms/directory';
import { scopeLabel } from '../../comms/audience';
import { commsTabsFor, CommsTabDef, CommsTabId } from '../../comms/menu';
import { readComms, useComms } from '../../comms/store';
import { releaseDue } from '../../comms/service';
import { publishDue } from '../../comms/announcements';
import { CommunicationPage } from './CommunicationPages';
import { HeroArt } from '../../components/layout/HeroArt';

const MENU_COLLAPSED_KEY = 'gf_comms_menu_collapsed';

/** `/communication/:tab/:page`, as in Settings and Analytics. */
function locate(pathname: string): { tab: CommsTabId | null; page: string | null } {
  const [, , tab, page] = pathname.split('/');
  return { tab: (tab as CommsTabId) || null, page: page || null };
}

export function CommunicationLayout() {
  const location = useLocation();
  const { state, user } = useSettings();
  const { settings, env, write } = useComms();
  // Scheduled sends and messages held for quiet hours go out when due. SERVER: a scheduled job.
  useEffect(() => {
    const tick = () => {
      const s = readComms();
      const log = releaseDue(s.log, env());
      const due = publishDue(s.announcements, { ...env(), log });
      if (log !== s.log || due.list !== s.announcements) write({ ...s, log: due.log, announcements: due.list });
    };
    tick();
    const t = window.setInterval(tick, 30000);
    return () => window.clearInterval(t);
  }, [env, write]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<(HTMLAnchorElement | null)[]>([]);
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

  const dir = getDirectory();
  const users = useMemo(() => Object.fromEntries(accessOf(state).users.map((u) => [u.id, u])) as Record<string, DemoUser>, [state]);
  const tabs = useMemo(() => commsTabsFor(user, dir, users, buildViewer(state, user).tabs.reports), [user, dir, users, state]);
  const { tab: tabId, page: pageId } = locate(location.pathname);
  const tab: CommsTabDef | undefined = tabId ? tabs.find((t) => t.id === tabId) : undefined;
  const page = tab ? tab.pages.find((p) => p.id === (pageId ?? tab.pages[0].id)) : undefined;

  useLayoutEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [location.pathname]);

  if (!tab) return <Navigate to={`/communication/${tabs[0].id}`} replace />;
  if (!page) return <Navigate to={`/communication/${tab.id}`} replace />;

  const onTabKey = (e: KeyboardEvent<HTMLAnchorElement>, i: number) => {
    const n = tabs.length;
    const to = e.key === 'ArrowRight' ? (i + 1) % n : e.key === 'ArrowLeft' ? (i - 1 + n) % n : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : -1;
    if (to < 0) return;
    e.preventDefault();
    tabRefs.current[to]?.focus();
  };
  const pagePath = (id: string) => `/communication/${tab.id}${id === tab.pages[0].id ? '' : `/${id}`}`;
  // Chat has no side menu: its conversation list takes that place.
  const sideMenu = tab.id !== 'chat';

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div ref={scrollRef} className="gf-scroll relative min-h-0 flex-1 overflow-y-auto overscroll-contain pb-[84px] lg:pb-4" data-comms-scroll>
        <TopBar />
        <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-6 px-4 sm:px-8">
          <section data-hero className="gf-hero-gradient gf-hero-has-art shrink-0 rounded-[28px] px-5 pt-5 pb-5 text-white sm:px-8 sm:pt-7 sm:pb-7">
            <div className="gf-hero-art-row space-y-1.5">
              <HeroArt />
              <div className="flex flex-wrap items-center gap-3">
                <HeroTitle title="Communication" />
                {settings.testMode && (
                  <span data-test-mode className="inline-flex items-center gap-1.5 rounded-full bg-[#A6CE39] px-3 py-1 text-xs font-bold text-[#1B2A4E]">
                    <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
                    Test mode
                  </span>
                )}
                <SampleDataBadge className="hidden !border-white/20 !bg-white/10 !text-white/90 sm:inline-flex" />
                <InfoTooltip text={`${settings.testMode ? 'Test mode: nothing is really sent. ' : ''}You can reach: ${scopeLabel(user, dir)}.`} />
              </div>
              <p className="hidden text-[13px] font-medium text-white/75 sm:block">{tab.intro}</p>
            </div>
            <nav aria-label="Communication sections" className="mt-4 max-w-full overflow-x-auto overscroll-x-contain sm:mt-6 gf-no-scrollbar">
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
                      to={`/communication/${t.id}`}
                      aria-current={selected ? 'page' : undefined}
                      onKeyDown={(e) => onTabKey(e, i)}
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
                    {tab.pages.map((p) => {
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
            )}

            <div className="relative min-w-0 flex-1 space-y-6">
              {sideMenu && (
                <label className="block lg:hidden">
                  <span className="sr-only">{tab.label} page</span>
                  <select
                    value={page.id}
                    onChange={(e) => (window.location.hash = `#${pagePath(e.target.value)}`)}
                    className="h-11 w-full rounded-[12px] border border-[#D3D8E0] bg-white px-3 text-[14px] font-semibold text-[#1B2A4E] focus:outline-none focus:ring-2 focus:ring-[#A6CE39]"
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
              <div key={location.pathname + location.search} className="gf-page-enter space-y-6">
                <CommunicationPage tab={tab} page={page} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
