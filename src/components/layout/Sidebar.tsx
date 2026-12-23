import { ComponentType, useEffect, useRef, useState } from 'react';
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
  HelpCircle,
  Home,
  Layers,
  LayoutDashboard,
  MessageSquare,
  MoreHorizontal,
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
import { Modal } from '../ui';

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

  const [moreOpen, setMoreOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const moreRef = useRef<HTMLLIElement>(null);

  const allRoleItems = getNavItemsForRole(roleId);
  // Maximum 8 menu items including "More" when overflow exists
  const hasOverflow = allRoleItems.length > 8;
  const primaryItems = hasOverflow ? allRoleItems.slice(0, 7) : allRoleItems;
  const overflowItems = hasOverflow ? allRoleItems.slice(7) : [];

  const isOverflowActive = overflowItems.some((item) =>
    item.path === '/'
      ? location.pathname === '/'
      : location.pathname === item.path ||
        location.pathname.startsWith(`${item.path}/`),
  );

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) {
        setMoreOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMoreOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const renderPrimaryItem = (item: NavItemConfig, isCollapsed: boolean) => {
    const Icon = ICON_MAP[item.icon];
    const isActive =
      item.path === '/'
        ? location.pathname === '/'
        : location.pathname === item.path ||
          location.pathname.startsWith(`${item.path}/`);
    const label = ONE_WORD_LABELS[item.id] ?? item.label.split(' ')[0];

    return (
      <li key={item.id}>
        <NavLink
          to={item.path}
          title={isCollapsed ? label : undefined}
          aria-label={isCollapsed ? label : undefined}
          onClick={() => {
            setMoreOpen(false);
            setSidebarOpen(false);
          }}
          className={`group flex h-12 items-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A6CE39] focus-visible:ring-inset ${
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
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors ${
              isActive
                ? 'bg-[#A6CE39] text-[#1B2A4E]'
                : 'text-white/75 group-hover:text-white'
            }`}
            aria-hidden="true"
          >
            <Icon className="h-[18px] w-[18px]" />
          </span>
          {!isCollapsed && (
            <span className="truncate whitespace-nowrap">{label}</span>
          )}
        </NavLink>
      </li>
    );
  };

  const renderSidebarContent = (isCollapsed: boolean) => (
    <div
      className="relative flex h-full flex-col rounded-[28px] bg-[#1B2A4E] text-white"
      style={{ boxShadow: '0 14px 36px rgba(27, 42, 78, 0.16)' }}
    >
      {/* Wordmark */}
      <div
        className={`flex items-center pt-8 pb-7 ${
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
            <span className="flex h-10 w-10 items-center justify-center rounded-[13px] bg-[#A6CE39] text-[13px] font-extrabold tracking-tight text-[#1B2A4E]">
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

      {/* Navigation (Max 8 items, one-word labels) */}
      <nav
        aria-label="Main navigation"
        className={`flex-1 ${isCollapsed ? 'pl-0' : 'pl-4'}`}
      >
        <ul className="space-y-1.5">
          {primaryItems.map((item) => renderPrimaryItem(item, isCollapsed))}

          {hasOverflow && (
            <li ref={moreRef} className="relative">
              <button
                type="button"
                title={isCollapsed ? 'More' : undefined}
                aria-label={isCollapsed ? 'More modules' : undefined}
                onClick={() => setMoreOpen((prev) => !prev)}
                aria-expanded={moreOpen}
                className={`group flex h-12 items-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A6CE39] ${
                  isCollapsed
                    ? 'justify-center px-0'
                    : 'w-full gap-3.5 px-5 text-left text-[14px]'
                } ${
                  isOverflowActive
                    ? isCollapsed
                      ? 'sidebar-cutin-active ml-2.5 w-[calc(100%-10px)] pr-2.5 font-bold text-[#1B2A4E]'
                      : 'sidebar-cutin-active font-bold text-[#1B2A4E]'
                    : isCollapsed
                      ? 'mx-auto w-12 rounded-full font-medium text-white/75 hover:bg-white/10 hover:text-white'
                      : 'mr-4 w-[calc(100%-16px)] rounded-full font-medium text-white/75 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                    isOverflowActive
                      ? 'bg-[#A6CE39] text-[#1B2A4E]'
                      : 'text-white/75 group-hover:text-white'
                  }`}
                  aria-hidden="true"
                >
                  <MoreHorizontal className="h-[18px] w-[18px]" />
                </span>
                {!isCollapsed && (
                  <span className="truncate whitespace-nowrap">More</span>
                )}
              </button>

              {moreOpen && (
                <div
                  className="fixed left-24 bottom-28 z-50 w-56 rounded-[20px] bg-white p-2 text-[#1B2A4E] lg:absolute lg:bottom-0 lg:left-[calc(100%+14px)]"
                  style={{ boxShadow: '0 14px 36px rgba(27, 42, 78, 0.16)' }}
                >
                  <ul className="space-y-1">
                    {overflowItems.map((item) => {
                      const Icon = ICON_MAP[item.icon];
                      const active = location.pathname === item.path;
                      return (
                        <li key={item.id}>
                          <NavLink
                            to={item.path}
                            onClick={() => {
                              setMoreOpen(false);
                              setSidebarOpen(false);
                            }}
                            className={`flex items-center gap-3 rounded-[12px] px-3 py-2.5 text-[13px] font-semibold transition-colors ${
                              active
                                ? 'bg-[#F1F8E0] text-[#1B2A4E]'
                                : 'text-[#363F48] hover:bg-[#F2F4F8]'
                            }`}
                          >
                            <Icon className="h-4 w-4 shrink-0 text-[#2B4373]" />
                            <span>{ONE_WORD_LABELS[item.id] ?? item.label}</span>
                          </NavLink>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </li>
          )}
        </ul>
      </nav>

      {/* Small floating help card at the bottom */}
      <div className={isCollapsed ? 'p-4 pt-3' : 'p-5 pt-3'}>
        {isCollapsed ? (
          <button
            type="button"
            title="Need help? Open guide"
            aria-label="Open quick guide"
            onClick={() => setGuideOpen(true)}
            className="mx-auto flex h-11 w-11 items-center justify-center rounded-[14px] bg-[#A6CE39] text-[#1B2A4E] transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <HelpCircle className="h-5 w-5" />
          </button>
        ) : (
          <div className="rounded-[20px] bg-white/10 p-4 text-center backdrop-blur-sm">
            <div
              className="mx-auto mb-2.5 flex h-11 w-11 items-center justify-center rounded-[14px] bg-[#A6CE39] text-[#1B2A4E]"
              aria-hidden="true"
            >
              <HelpCircle className="h-5 w-5" />
            </div>
            <p className="text-sm font-bold text-white">Need help?</p>
            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              className="mt-3 min-h-[38px] w-full rounded-full bg-white px-4 py-2 text-[13px] font-bold text-[#1B2A4E] transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A6CE39]"
            >
              Guide
            </button>
          </div>
        )}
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
            className="fixed inset-0 bg-[#1B2A4E]/40"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
          <aside className="fixed inset-y-3 left-3 z-50 w-[264px] max-w-[85vw]">
            {renderSidebarContent(false)}
          </aside>
        </div>
      )}

      {/* Quick Guide Modal (rendered once outside aside) */}
      <Modal
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
        eyebrow="Workspace Guide"
        title="Quick Guide"
        description="Preview tips for Gracefields Chapel CMS"
        footer={
          <button
            type="button"
            onClick={() => setGuideOpen(false)}
            className="rounded-full bg-[#A6CE39] px-6 py-2.5 text-[13px] font-bold text-[#1B2A4E] shadow-[0_6px_16px_rgba(166,206,57,0.28)] transition-colors hover:bg-[#96BC2F]"
          >
            Done
          </button>
        }
      >
        <div className="space-y-3 text-sm text-[#363F48]">
          <p>Use the role pill in the top bar to switch between Leadership, Resident Pastor, Admin, Treasurer, Group Leader, Assimilation, and Member views.</p>
          <p>Click the arrow on the sidebar edge to collapse or expand navigation for more workspace room.</p>
          <p>Extra modules are neatly grouped under <strong>More</strong> in the sidebar to keep navigation calm and uncluttered.</p>
        </div>
      </Modal>
    </>
  );
}
