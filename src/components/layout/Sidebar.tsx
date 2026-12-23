import { ComponentType, CSSProperties } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  CalendarCheck,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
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
import { useAuthRole } from '../../context/AuthRoleContext';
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
  communication: 'SMS',
  reports: 'Reports',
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

  // Every module the role can reach is listed; the nav scrolls on short screens.
  const navItems = getNavItemsForRole(roleId);

  const renderNavItem = (item: NavItemConfig, index: number, isCollapsed: boolean) => {
    const Icon = ICON_MAP[item.icon];
    const isActive =
      item.path === '/'
        ? location.pathname === '/'
        : location.pathname === item.path ||
          location.pathname.startsWith(`${item.path}/`);
    const label = ONE_WORD_LABELS[item.id] ?? item.label.split(' ')[0];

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
          title={isCollapsed ? 'Gracefields Chapel CMS' : undefined}
          aria-label="Gracefields Chapel CMS"
          className="rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A6CE39]"
        >
          {isCollapsed ? (
            <span className="gf-logo-shine flex h-10 w-10 items-center justify-center rounded-[13px] bg-[#A6CE39] text-[13px] font-extrabold tracking-tight text-[#1B2A4E]">
              GF
            </span>
          ) : (
            <>
              <span className="block text-[19px] font-bold leading-tight tracking-tight text-white">
                Gracefields
              </span>
              <span className="block text-[12px] font-medium text-white/60">
                Chapel CMS
              </span>
            </>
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
        aria-label="Main navigation"
        className={`gf-nav-scroll gf-no-scrollbar min-h-0 flex-1 overflow-y-auto ${isCollapsed ? 'pl-0' : 'pl-4'}`}
      >
        <ul className="space-y-1 pt-6 pb-8">
          {navItems.map((item, index) => renderNavItem(item, index, isCollapsed))}
        </ul>
      </nav>

      {/* Sign out (no auth session yet, so this returns to the login screen) */}
      <div className={`shrink-0 border-t border-white/10 py-4 ${isCollapsed ? 'px-3' : 'px-4'}`}>
        <button
          type="button"
          onClick={() => {
            setSidebarOpen(false);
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
