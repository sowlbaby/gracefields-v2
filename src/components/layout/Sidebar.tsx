import { ComponentType, CSSProperties, UIEvent, useCallback, useEffect, useRef, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  CalendarCheck,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  FolderLock,
  BookOpen,
  GitMerge,
  HeartHandshake,
  Home,
  Layers,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Settings,
  Smartphone,
  UserCheck,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { getNavItemsForRole } from '../../config/roles';
import { useHiddenNav } from '../../context/SettingsContext';
import { useAuthRole } from '../../context/AuthRoleContext';
import { endSession } from '../../settings/session';
import { useChurch, useTerms } from '../../settings/useProcessRules';
import { LogoBadge } from '../settings/SystemPanels';
import { NavItemConfig } from '../../types';

const ICON_MAP: Record<NavItemConfig['icon'], ComponentType<{ className?: string }>> = {
  LayoutDashboard,
  UserCheck,
  Users,
  UserPlus,
  GitMerge,
  CalendarCheck,
  Layers,
  HeartHandshake,
  CalendarClock,
  Wallet,
  MessageSquare,
  BarChart3,
  FolderLock,
  BookOpen,
  Settings,
  Smartphone,
  ClipboardList,
  Home,
};

const ONE_WORD_LABELS: Record<string, string> = {
  'leadership-dashboard': 'Dashboard',
  'pastor-dashboard': 'Pastor',
  people: 'People',
  visitors: 'Visitors',
  assimilation: 'Pathway',
  attendance: 'Attendance',
  groups: 'Groups',
  prayer: 'Prayer',
  services: 'Services',
  finance: 'Finance',
  communication: 'Communication',
  reports: 'Analytics',
  administration: 'Admin',
  'daily-word': 'Daily Word',
  settings: 'Settings',
  'mobile-akwaaba': 'Akwaaba',
  'mobile-outreach': 'Outreach',
  'mobile-rollcall': 'Rollcall',
  'mobile-member': 'Home',
};

interface SidebarProps {
  collapsed?: boolean;
  onToggleCollapse?: () => void;
}

export function Sidebar({
  collapsed = false,
  onToggleCollapse,
}: SidebarProps) {
  const { roleId, sidebarOpen, setSidebarOpen } = useAuthRole();
  const location = useLocation();
  const navigate = useNavigate();
  const church = useChurch();
  const { term } = useTerms();
  const [firstWord, ...restWords] = church.name.split(' ');

  // Every module the role can reach is listed; the nav scrolls on short screens.
  // Items whose feature is off for this person's branch leave the menu (their data is kept).
  const hiddenNav = useHiddenNav();
  const navItems = getNavItemsForRole(roleId).filter((item) => !hiddenNav.has(item.id));

  // Fade the bottom of the icon list only while more items sit below, so the last icon is never half hidden.
  const [moreBelow, setMoreBelow] = useState(false);
  const navRef = useRef<HTMLElement | null>(null);
  const measure = useCallback((el: HTMLElement | null) => {
    if (el) setMoreBelow(el.scrollTop + el.clientHeight < el.scrollHeight - 4);
  }, []);
  useEffect(() => {
    const el = navRef.current;
    // Keep the current page's icon in view when the list is taller than the screen.
    el?.querySelector<HTMLElement>('[aria-current="page"]')?.scrollIntoView({ block: 'nearest' });
    measure(el);
    const onResize = () => measure(navRef.current);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [measure, collapsed, navItems.length, location.pathname]);

  const renderNavItem = (item: NavItemConfig, index: number, isCollapsed: boolean) => {
    const Icon = ICON_MAP[item.icon];
    const isActive =
      item.path === '/'
        ? location.pathname === '/'
        : location.pathname === item.path ||
          location.pathname.startsWith(`${item.path}/`);
    const label = term(ONE_WORD_LABELS[item.id] ?? item.label.split(' ')[0]);

    return (
      <li key={item.id} className="gf-nav-item" style={{ '--i': index } as CSSProperties}>
        <NavLink
          to={item.path}
          title={isCollapsed ? label : undefined}
          aria-label={isCollapsed ? label : undefined}
          onClick={() => setSidebarOpen(false)}
          className={`group flex h-11 items-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A6CE39] focus-visible:ring-inset ${
            isCollapsed ? 'justify-center px-0' : 'gap-3.5 px-5 text-[14px]'
          } ${
            isActive
              ? isCollapsed
                ? 'sidebar-cutin-active ml-2.5 pr-2.5 font-bold text-[#1B2A4E]'
                : 'sidebar-cutin-active font-bold text-[#1B2A4E]'
              : isCollapsed
                ? 'mx-auto w-12 rounded-full font-medium text-white/75 hover:bg-white/10 hover:text-white'
                : 'mr-4 rounded-full font-medium text-white/75 hover:bg-white/10 hover:text-white'
          }`}
          aria-current={isActive ? 'page' : undefined}
        >
          <span
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-[color,transform] duration-200 ${
              isActive
                ? 'gf-nav-icon-pop bg-[#A6CE39] text-[#1B2A4E]'
                : 'text-white/75 group-hover:-rotate-6 group-hover:scale-110 group-hover:text-white'
            }`}
            aria-hidden="true"
          >
            <Icon className="h-[18px] w-[18px]" />
          </span>
          {!isCollapsed && (
            <span className="truncate whitespace-nowrap transition-transform duration-200 group-hover:translate-x-0.5">
              {label}
            </span>
          )}
        </NavLink>
      </li>
    );
  };

  const renderSidebarContent = (isCollapsed: boolean) => (
    <div
      className="relative flex h-full flex-col overflow-hidden rounded-[28px] bg-[#1B2A4E] text-white"
      style={{ boxShadow: '0 14px 36px rgba(27, 42, 78, 0.16)' }}
    >

      {/* Wordmark */}
      <div
        className={`flex shrink-0 items-center pt-8 pb-3 ${
          isCollapsed ? 'justify-center px-2' : 'justify-between gap-2 px-7'
        }`}
      >
        <button
          type="button"
          onClick={() => {
            setSidebarOpen(false);
            navigate('/');
          }}
          title={isCollapsed ? `${church.name} CMS` : undefined}
          aria-label={`${church.name} CMS`}
          className="rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A6CE39]"
        >
          {isCollapsed ? (
            church.logoWide ? (
              // The wordmark is too wide for the narrow bar: the short name badge stands in.
              <span aria-hidden="true" className="gf-logo-shine flex h-10 w-10 items-center justify-center rounded-[13px] text-[13px] font-extrabold tracking-tight" style={{ backgroundColor: church.accent, color: church.primary }}>{church.shortName}</span>
            ) : (
              <LogoBadge size={40} className="gf-logo-shine" />
            )
          ) : church.logoWide ? (
            <span className="flex flex-col items-start gap-1.5">
              <LogoBadge size={48} />
              {/* The wordmark says Gracefields Chapel; a different church name shows under it. */}
              {church.nameInLogo ? <span className="sr-only">{church.name}</span> : <span className="block max-w-[180px] truncate text-[13px] font-bold text-white">{church.name}</span>}
              <span className="text-[12px] font-medium text-white/60">Church management</span>
            </span>
          ) : (
            <span className="flex items-center gap-3">
              {church.logo && <LogoBadge size={40} />}
              <span className="min-w-0">
                <span className="block truncate text-[19px] font-bold leading-tight tracking-tight text-white">
                  {firstWord}
                </span>
                <span className="block truncate text-[12px] font-medium text-white/60">
                  {[...restWords, 'CMS'].join(' ')}
                </span>
              </span>
            </span>
          )}
        </button>
        {!isCollapsed && (
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close menu"
            className="flex h-10 w-10 items-center justify-center rounded-full text-white/80 hover:bg-white/10 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Navigation (one-word labels) */}
      <nav
        ref={(el) => {
          if (!isCollapsed || collapsed) navRef.current = el;
        }}
        onScroll={(e: UIEvent<HTMLElement>) => measure(e.currentTarget)}
        aria-label="Main navigation"
        className={`gf-no-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain ${moreBelow ? 'gf-nav-scroll' : ''} ${isCollapsed ? 'pl-0' : 'pl-4'}`}
      >
        <ul className={isCollapsed ? 'space-y-0.5 pt-4 pb-4' : 'space-y-1 pt-6 pb-8'}>
          {navItems.map((item, index) => renderNavItem(item, index, isCollapsed))}
        </ul>
      </nav>

      {/* Sign out (no auth session yet, so this returns to the login screen) */}
      <div className={`shrink-0 border-t border-white/10 py-4 ${isCollapsed ? 'px-3' : 'px-4'}`}>
        <button
          type="button"
          onClick={() => {
            setSidebarOpen(false);
            endSession();
            navigate('/login');
          }}
          title={isCollapsed ? 'Sign out' : undefined}
          aria-label="Sign out"
          className={`group flex h-11 w-full items-center rounded-full text-[14px] font-medium text-white/75 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A6CE39] ${
            isCollapsed ? 'justify-center' : 'gap-3.5 px-5'
          }`}
        >
          <span
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-transform duration-200 group-hover:translate-x-0.5"
            aria-hidden="true"
          >
            <LogOut className="h-[18px] w-[18px]" />
          </span>
          {!isCollapsed && <span>Sign out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop floating sidebar (16px inset from viewport edges) */}
      <aside
        className={`hidden lg:fixed lg:inset-y-4 lg:left-4 lg:z-30 lg:block transition-[width] duration-200 ease-out ${
          collapsed ? 'lg:w-[84px]' : 'lg:w-[236px]'
        }`}
      >
        {renderSidebarContent(collapsed)}

        {/* Edge Collapse / Expand Toggle Button */}
        {onToggleCollapse && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="absolute -right-3.5 top-9 z-40 flex h-7 w-7 items-center justify-center rounded-full bg-white text-[#1B2A4E] shadow-md ring-1 ring-[#E6EAF2] transition-colors hover:bg-[#A6CE39] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A6CE39]"
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>
        )}
      </aside>

      {/* Mobile / tablet drawer (always expanded) */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <div
            className="gf-modal-backdrop fixed inset-0 bg-[#1B2A4E]/40"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
          <aside className="gf-drawer-in fixed inset-y-3 left-3 z-50 w-[264px] max-w-[85vw]">
            {renderSidebarContent(false)}
          </aside>
        </div>
      )}

    </>
  );
}
