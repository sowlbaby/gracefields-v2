import { HeroTitle } from '../../components/layout/HeroTitle';
import { useMemo, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Lock, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { TopBar } from '../../components/layout/TopBar';
import { InfoTooltip, SampleDataBadge } from '../../components/ui';
import { AdminIcon } from '../../components/admin/adminUi';
import { ADMIN_MENU, locateAdminTab } from '../../admin/menu';
import { canSeeAdminModule, visibleTabs } from '../../admin/access';
import { useAuthRole } from '../../context/AuthRoleContext';
import { useSettings } from '../../context/SettingsContext';
import { scopeName } from '../../settings/branches';
import { HeroArt } from '../../components/layout/HeroArt';

const ADMIN_MENU_KEY = 'gf_admin_menu_collapsed';

/**
 * Administration shell (Part 1).
 * Single scroll area containing the one TopBar, navy tab hero band,
 * sticky side menu, and page content so overlapping KPI cards on Overview
 * never get clipped by an inner overflow container.
 */
export function AdminLayout() {
  const { role } = useAuthRole();
  const { user } = useSettings();
  const location = useLocation();
  const navigate = useNavigate();
  const [menuCollapsed, setMenuCollapsed] = useState(() => {
    try {
      return window.localStorage.getItem(ADMIN_MENU_KEY) === '1';
    } catch {
      return false;
    }
  });

  const toggleMenu = () =>
    setMenuCollapsed((c) => {
      try {
        window.localStorage.setItem(ADMIN_MENU_KEY, c ? '0' : '1');
      } catch {
        // ignore storage errors
      }
      return !c;
    });

  const allowedIds = useMemo(() => visibleTabs(user), [user]);
  const tabs = useMemo(
    () => ADMIN_MENU.filter((t) => allowedIds.includes(t.id)),
    [allowedIds],
  );
  const currentTabId = locateAdminTab(location.pathname);
  const currentTab = tabs.find((t) => t.id === currentTabId) ?? tabs[0];
  const showSide = currentTab && currentTab.items.length > 0;
  const isOverview = currentTab?.id === 'overview';

  const branchLabel = useMemo(() => {
    const all = user.assignments.some((a) => a.scope === 'all');
    if (all) return 'All branches';
    const b = user.assignments[0]?.branchId;
    return b ? scopeName(b) : 'Branch';
  }, [user]);

  const activeDocView = new URLSearchParams(location.search).get('view') ?? 'all';

  if (!canSeeAdminModule(user)) {
    return (
      <div className="flex h-full min-h-0 flex-col bg-[#F4F6FA]">
        <TopBar />
        <div className="mx-auto flex w-full max-w-[640px] flex-1 items-center justify-center p-6">
          <div className="w-full rounded-[16px] border border-[#DDE0E6] bg-white p-8 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-[12px] bg-[#FCECEB] text-[#8E241E]">
              <Lock className="h-5 w-5" />
            </span>
            <h1 className="mt-4 text-[20px] font-bold text-[#1B2A4E]">
              Administration is restricted
            </h1>
            <p className="mt-2 text-[13.5px] text-[#5C636B]">
              Only church leadership and office administration roles can open the Document Vault, Assets, Bookings, Meetings, Records, and Compliance.
            </p>
            <button
              type="button"
              onClick={() => navigate(role.defaultPath)}
              className="mt-6 inline-flex h-10 items-center justify-center rounded-[10px] bg-[#1B2A4E] px-5 text-[13px] font-bold text-white hover:bg-[#2B4373]"
            >
              Return to {role.shortLabel} home
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-[#F4F6FA]">
      <div className="gf-scroll relative min-h-0 flex-1 overflow-y-auto overscroll-contain pb-[84px] lg:pb-8">
        {/* Single TopBar (AppShell omits the outer TopBar for /admin) */}
        <TopBar />

        <div className="mx-auto flex w-full max-w-[1400px] flex-col px-4 sm:px-8">
          {/* Navy hero band with top-bar tabs */}
          <section
            className={`gf-hero-gradient gf-hero-has-art shrink-0 rounded-[28px] px-5 pt-5 text-white sm:px-8 sm:pt-7 ${
              isOverview ? 'pb-16' : 'pb-5 sm:pb-7'
            }`}
          >
            <div className="gf-hero-art-row min-w-0 space-y-1.5">
              <HeroArt />
              <div className="flex flex-wrap items-center gap-3">
                <HeroTitle title="Administration" />
                <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-white">
                  {branchLabel}
                </span>
                <SampleDataBadge className="!border-white/20 !bg-white/10 !text-white/90" />
                <InfoTooltip text={`Viewing as ${user.name}. Switch roles in the top bar to check branch and level visibility.`} />
              </div>
              <p className="hidden text-[13px] font-medium text-white/75 sm:block">Documents, assets, bookings, meetings, requests, records and compliance.</p>
            </div>

            <div className="mt-4 max-w-full overflow-x-auto gf-no-scrollbar sm:mt-6">
              <div role="tablist" aria-label="Administration sections" className="inline-flex rounded-full bg-white/10 p-1">
                {tabs.map((tab) => {
                  const selected = currentTab?.id === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => navigate(tab.basePath)}
                      className={`inline-flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-2.5 text-[12.5px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A6CE39] ${
                        selected ? 'bg-white text-[#1B2A4E]' : 'text-white/80 hover:text-white'
                      }`}
                    >
                      <AdminIcon name={tab.icon} className="h-4 w-4" />
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Body row */}
          <div className={`flex items-start gap-6 ${isOverview ? 'mt-0' : 'mt-6'}`}>
            {showSide && (
              <aside
                className={`sticky top-4 hidden max-h-[calc(100dvh-2rem)] shrink-0 overflow-y-auto overscroll-contain transition-[width] duration-200 ease-out lg:block ${
                  menuCollapsed ? 'w-[68px]' : 'w-[228px]'
                }`}
              >
                <nav
                  aria-label={`${currentTab.label} menu`}
                  className="rounded-[16px] border border-[#DDE0E6] bg-white p-2.5"
                >
                  <div className={`flex items-center gap-2 pb-2.5 ${menuCollapsed ? 'justify-center' : 'justify-between pl-2'}`}>
                    {!menuCollapsed && (
                      <p className="truncate text-[12px] font-bold text-[#8A919A]">{currentTab.label}</p>
                    )}
                    <button
                      type="button"
                      onClick={toggleMenu}
                      aria-label={menuCollapsed ? 'Expand menu' : 'Collapse menu'}
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border border-[#DDE0E6] text-[#5C636B] hover:bg-[#F4F6FA] hover:text-[#1B2A4E]"
                    >
                      {menuCollapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
                    </button>
                  </div>
                  <ul className="space-y-1">
                    {currentTab.items.map((item) => {
                      const isDocItem = currentTab.id === 'documents';
                      const selected = isDocItem
                        ? location.pathname.startsWith('/admin/documents') && activeDocView === item.id
                        : location.pathname === item.path;
                      return (
                        <li key={item.id}>
                          <Link
                            to={item.path}
                            title={menuCollapsed ? item.label : undefined}
                            className={`flex h-10 items-center gap-2.5 rounded-[10px] text-[13px] transition-colors ${
                              menuCollapsed ? 'justify-center px-0' : 'px-2.5'
                            } ${
                              selected
                                ? 'bg-[#EEF5E1] font-bold text-[#1B2A4E]'
                                : item.available
                                  ? 'font-semibold text-[#363F48] hover:bg-[#F4F6FA]'
                                  : 'font-semibold text-[#8A919A] hover:bg-[#F4F6FA]'
                            }`}
                          >
                            <AdminIcon name={item.icon} className="h-4 w-4 shrink-0" />
                            {!menuCollapsed && <span className="min-w-0 flex-1 truncate">{item.label}</span>}
                            {!menuCollapsed && !item.available && (
                              <span className="rounded-full bg-[#ECEEF2] px-2 py-0.5 text-[10px] font-bold text-[#5C636B]">
                                Soon
                              </span>
                            )}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </nav>
              </aside>
            )}

            <main className="min-w-0 flex-1">
              {showSide && (
                <label className="mb-6 block lg:hidden">
                  <span className="sr-only">{currentTab.label} section</span>
                  <select
                    value={
                      currentTab.id === 'documents'
                        ? currentTab.items.find((i) => i.id === activeDocView)?.path ?? currentTab.items[0].path
                        : location.pathname
                    }
                    onChange={(e) => navigate(e.target.value)}
                    className="h-11 w-full rounded-[12px] border border-[#DDE0E6] bg-white px-3 text-[13.5px] font-semibold text-[#1B2A4E]"
                  >
                    {currentTab.items.map((item) => (
                      <option key={item.id} value={item.path}>
                        {item.label}{item.available ? '' : ' (Soon)'}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <div className="space-y-6">
                <Outlet />
              </div>
            </main>
          </div>
        </div>
      </div>
    </div>
  );
}
