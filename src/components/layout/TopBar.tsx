import { ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  Building2,
  CalendarCheck,
  CalendarPlus,
  Check,
  ChevronDown,
  Clock,
  HeartHandshake,
  KeyRound,
  LogIn,
  Menu,
  Plus,
  Search,
  ShieldCheck,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react';
import { financeAccess } from '../finance/financeAccess';
import { ALL_NAV_ITEMS, ROLES } from '../../config/roles';
import { SAMPLE_NOTIFICATIONS } from '../../data/mockData';
import { useAuthRole } from '../../context/AuthRoleContext';
import { Modal } from '../ui';
import { ChangePasswordForm } from '../settings/SystemPanels';
import { endSession } from '../../settings/session';
import { NotificationItem, UserRoleId } from '../../types';

const QUICK_ADD_ITEMS = [
  { label: 'Register visitor', path: '/visitors', icon: UserPlus, tileBg: 'bg-[#F1F8E0]', tileColor: 'text-[#1B2A4E]' },
  { label: 'Record attendance', path: '/attendance', icon: CalendarCheck, tileBg: 'bg-[#E8ECF5]', tileColor: 'text-[#1B2A4E]' },
  { label: 'Add member', path: '/people', icon: Users, tileBg: 'bg-[#E8ECF5]', tileColor: 'text-[#2B4373]' },
  { label: 'Record income', path: '/finance', icon: Wallet, tileBg: 'bg-[#3BA776]/14', tileColor: 'text-[#1F6B4A]' },
  { label: 'Prayer request', path: '/prayer', icon: HeartHandshake, tileBg: 'bg-[#F0A23B]/15', tileColor: 'text-[#945B12]' },
  { label: 'New event', path: '/services', icon: CalendarPlus, tileBg: 'bg-[#1B2A4E]', tileColor: 'text-[#A6CE39]' },
];

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function getNextServiceCountdown(): { dateLabel: string; countdown: string } {
  const now = new Date();
  const dateLabel = now.toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  const day = now.getDay(); // 0 = Sun
  const daysToSunday = day === 0 ? 0 : 7 - day;
  const countdown =
    daysToSunday === 0
      ? 'Sunday service today'
      : daysToSunday === 1
        ? 'Sunday service tomorrow'
        : `Sunday service in ${daysToSunday} days`;
  return { dateLabel, countdown };
}

interface TopBarProps {
  /** Replaces the people search, e.g. "Search settings". */
  searchSlot?: ReactNode;
}

export function TopBar({ searchSlot }: TopBarProps = {}) {
  const {
    roleId,
    role,
    setRoleId,
    searchQuery,
    setSearchQuery,
    setSidebarOpen,
  } = useAuthRole();
  const navigate = useNavigate();
  const location = useLocation();

  const [roleMenuOpen, setRoleMenuOpen] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  // "Used in" links from Settings > Security open the change password box directly.
  useEffect(() => {
    if (new URLSearchParams(location.search).get('password') === 'change') setPasswordOpen(true);
  }, [location.search]);
  const [notifications, setNotifications] = useState<NotificationItem[]>(
    SAMPLE_NOTIFICATIONS,
  );

  const roleRef = useRef<HTMLDivElement>(null);
  const quickAddRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const userRef = useRef<HTMLDivElement>(null);

  const unreadCount = notifications.filter((n) => n.unread).length;
  const { dateLabel, countdown } = useMemo(() => getNextServiceCountdown(), []);
  const greeting = useMemo(() => getTimeGreeting(), []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (roleRef.current && !roleRef.current.contains(e.target as Node)) {
        setRoleMenuOpen(false);
      }
      if (quickAddRef.current && !quickAddRef.current.contains(e.target as Node)) {
        setQuickAddOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (userRef.current && !userRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setRoleMenuOpen(false);
        setQuickAddOpen(false);
        setNotifOpen(false);
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const currentNav = ALL_NAV_ITEMS.find((item) =>
    item.path === '/'
      ? location.pathname === '/'
      : location.pathname.startsWith(item.path),
  );

  const finance = financeAccess(roleId);
  const firstTwoNames = role.personaName.split(' ').slice(0, 2).join(' ');
  const isDashboard = location.pathname === '/';
  const pageTitle = isDashboard
    ? `${greeting}, ${firstTwoNames}`
    : currentNav?.label ?? 'Gracefields';

  const handleSelectRole = (nextId: UserRoleId) => {
    setRoleId(nextId);
    setRoleMenuOpen(false);
    if (location.pathname === '/' || location.pathname.startsWith('/people')) {
      return;
    }
    const nextRole = ROLES.find((r) => r.id === nextId);
    if (nextRole) navigate(nextRole.defaultPath);
  };

  return (
    <header className="px-5 pt-6 pb-4 sm:px-8">
      <div className="mx-auto flex w-full max-w-[1400px] items-center justify-between gap-4">
        {/* Left: Greeting + Date + Next Service Countdown */}
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open menu"
            className="gf-soft-shadow flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-[#1B2A4E] lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <h1 className="truncate text-[20px] font-bold tracking-tight text-[#1B2A4E] sm:text-[24px]">
              {pageTitle}
            </h1>
            {isDashboard && (
              <div className="mt-1 flex flex-wrap items-center gap-2 text-[12px] font-medium text-[#8A919A]">
                <span>{dateLabel}</span>
                <span className="hidden text-[#CBD4E4] sm:inline">·</span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E8ECF5] px-2.5 py-0.5 text-[11px] font-bold text-[#1B2A4E]">
                  <Clock className="h-3 w-3 text-[#2B4373]" aria-hidden="true" />
                  {countdown}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Centre: Search pill */}
        {searchSlot ?? (
        <div className="relative hidden flex-1 justify-center md:flex md:max-w-[240px] lg:max-w-[320px] xl:max-w-[380px]">
          <div className="relative w-full">
            <Search
              className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#8A919A]"
              aria-hidden="true"
            />
            <label htmlFor="global-search" className="sr-only">
              Search
            </label>
            <input
              id="global-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search people or branches..."
              className="gf-soft-shadow h-11 w-full rounded-full bg-white pl-11 pr-4 text-[13px] font-medium text-[#363F48] placeholder:text-[#8A919A] focus:outline-none focus:ring-2 focus:ring-[#1B2A4E]/20"
            />
          </div>
        </div>
        )}

        {/* Right: Role switcher + Quick Add (+) + Bell with count + Avatar */}
        <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
          {/* Finance level badge, so treasurers always know which ledger level they're in */}
          {finance?.badge && (
            <span
              className={`hidden h-9 items-center gap-1.5 rounded-full px-3.5 text-[12px] font-bold text-white xl:inline-flex ${
                finance.badge.tone === 'hq' ? 'bg-[#1B2A4E]' : 'bg-[#2B4373]'
              }`}
            >
              <Building2 className="h-3.5 w-3.5" />
              {finance.badge.label}
            </span>
          )}
          {/* Role switcher pill */}
          <div className="relative" ref={roleRef}>
            <button
              type="button"
              onClick={() => {
                setRoleMenuOpen((prev) => !prev);
                setQuickAddOpen(false);
                setNotifOpen(false);
                setUserMenuOpen(false);
              }}
              aria-expanded={roleMenuOpen}
              aria-haspopup="listbox"
              className="gf-soft-shadow flex h-11 items-center gap-1.5 rounded-full bg-white px-3.5 text-[12.5px] font-semibold text-[#1B2A4E] transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B2A4E] sm:px-4 sm:text-[13px]"
            >
              <span className="max-w-[82px] truncate sm:max-w-[130px]">
                {role.shortLabel}
              </span>
              <ChevronDown className="h-4 w-4 text-[#8A919A]" aria-hidden="true" />
            </button>

            {roleMenuOpen && (
              <div
                role="listbox"
                aria-label="Switch preview role"
                className="absolute right-0 z-40 mt-2.5 w-[290px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-[20px] bg-white p-2"
                style={{ boxShadow: '0 14px 36px rgba(27, 42, 78, 0.14)' }}
              >
                <p className="px-3.5 pt-2 pb-1.5 text-xs font-bold text-[#8A919A]">
                  Preview role
                </p>
                <ul className="max-h-[340px] space-y-0.5 overflow-y-auto gf-scroll">
                  {ROLES.map((item) => {
                    const active = item.id === roleId;
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          role="option"
                          aria-selected={active}
                          onClick={() => handleSelectRole(item.id)}
                          className={`flex w-full items-center gap-3 rounded-[14px] px-3 py-2.5 text-left transition-colors ${
                            active
                              ? 'bg-[#F1F8E0] text-[#1B2A4E]'
                              : 'text-[#363F48] hover:bg-[#F2F4F8]'
                          }`}
                        >
                          <div className="flex h-5 w-5 shrink-0 items-center justify-center">
                            {active && (
                              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#A6CE39] text-[#1B2A4E]">
                                <Check className="h-3 w-3" strokeWidth={3} />
                              </span>
                            )}
                          </div>
                          <span className="truncate text-[13px] font-semibold">
                            {item.label}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>

          {/* Quick Add (+) Lemon Green Button */}
          <div className="relative" ref={quickAddRef}>
            <button
              type="button"
              onClick={() => {
                setQuickAddOpen((prev) => !prev);
                setRoleMenuOpen(false);
                setNotifOpen(false);
                setUserMenuOpen(false);
              }}
              aria-expanded={quickAddOpen}
              aria-haspopup="menu"
              aria-label="Quick add"
              title="Quick add"
              className="flex h-11 w-11 items-center justify-center rounded-full bg-[#A6CE39] text-[#1B2A4E] shadow-[0_6px_16px_rgba(166,206,57,0.35)] transition-all hover:-translate-y-0.5 hover:bg-[#96BC2F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B2A4E]"
            >
              <Plus
                className={`h-5 w-5 transition-transform duration-150 ${quickAddOpen ? 'rotate-45' : ''}`}
                strokeWidth={2.6}
              />
            </button>

            {quickAddOpen && (
              <div
                role="menu"
                aria-label="Quick add menu"
                className="absolute right-0 z-40 mt-2.5 w-[244px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-[20px] bg-white p-2"
                style={{ boxShadow: '0 14px 36px rgba(27, 42, 78, 0.16)' }}
              >
                <p className="px-3.5 pt-2 pb-1.5 text-xs font-bold text-[#8A919A]">
                  Quick add
                </p>
                <ul className="space-y-0.5">
                  {QUICK_ADD_ITEMS.map((item) => {
                    const Icon = item.icon;
                    return (
                      <li key={item.label}>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setQuickAddOpen(false);
                            navigate(item.path);
                          }}
                          className="flex w-full items-center gap-3 rounded-[14px] px-2.5 py-2 text-left text-[13px] font-semibold text-[#1B2A4E] transition-colors hover:bg-[#F2F4F8]"
                        >
                          <span
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] ${item.tileBg} ${item.tileColor}`}
                          >
                            <Icon className="h-4 w-4" />
                          </span>
                          <span>{item.label}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>

          {/* Notification Bell with count */}
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              onClick={() => {
                setNotifOpen((prev) => !prev);
                setRoleMenuOpen(false);
                setQuickAddOpen(false);
                setUserMenuOpen(false);
              }}
              aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`}
              className="gf-soft-shadow relative flex h-11 w-11 items-center justify-center rounded-full bg-white text-[#1B2A4E] transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B2A4E]"
            >
              <Bell className="h-5 w-5" />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#E5534B] px-1 text-[10.5px] font-extrabold tabular-nums text-white ring-2 ring-[#F4F6FA]">
                  {unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div
                className="absolute right-0 z-40 mt-2.5 w-[310px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-[20px] bg-white p-2"
                style={{ boxShadow: '0 14px 36px rgba(27, 42, 78, 0.14)' }}
              >
                <div className="flex items-center justify-between px-3.5 pt-2 pb-2">
                  <span className="text-sm font-bold text-[#1B2A4E]">Alerts</span>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setNotifications((prev) =>
                          prev.map((n) => ({ ...n, unread: false })),
                        )
                      }
                      className="text-xs font-semibold text-[#2B4373] hover:underline"
                    >
                      Clear
                    </button>
                  )}
                </div>
                <ul className="space-y-1">
                  {notifications.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setNotifications((prev) =>
                            prev.map((n) =>
                              n.id === item.id ? { ...n, unread: false } : n,
                            ),
                          );
                          setNotifOpen(false);
                          navigate(item.path);
                        }}
                        className={`block w-full rounded-[14px] px-3.5 py-2.5 text-left transition-colors ${
                          item.unread ? 'bg-[#F1F8E0]/60' : 'hover:bg-[#F2F4F8]'
                        }`}
                      >
                        <p className="text-[13px] font-semibold text-[#1B2A4E]">
                          {item.title}
                        </p>
                        <p className="mt-0.5 text-xs text-[#8A919A]">
                          {item.time}
                        </p>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Avatar */}
          <div className="relative" ref={userRef}>
            <button
              type="button"
              onClick={() => {
                setUserMenuOpen((prev) => !prev);
                setRoleMenuOpen(false);
                setQuickAddOpen(false);
                setNotifOpen(false);
              }}
              aria-label="Account menu"
              className="gf-soft-shadow flex h-11 w-11 items-center justify-center rounded-full bg-[#1B2A4E] text-[13px] font-bold text-white ring-2 ring-white transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B2A4E]"
            >
              {role.initials}
            </button>

            {userMenuOpen && (
              <div
                className="absolute right-0 z-40 mt-2.5 w-56 rounded-[20px] bg-white p-2"
                style={{ boxShadow: '0 14px 36px rgba(27, 42, 78, 0.14)' }}
              >
                <div className="px-3.5 py-2.5">
                  <p className="text-[13px] font-bold text-[#1B2A4E]">
                    {role.personaName}
                  </p>
                  <p className="text-xs text-[#8A919A]">{role.shortLabel}</p>
                  {finance?.twoFactor && (
                    <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-[#3BA776]/12 px-2 py-0.5 text-[11px] font-bold text-[#246E4C]">
                      <ShieldCheck className="h-3 w-3" />
                      2FA on
                    </span>
                  )}
                  {finance?.badge && <p className="mt-1 text-[11.5px] font-semibold text-[#2B4373] xl:hidden">{finance.badge.label}</p>}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setUserMenuOpen(false);
                    setPasswordOpen(true);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-[14px] px-3.5 py-2.5 text-left text-[13px] font-semibold text-[#1B2A4E] hover:bg-[#F2F4F8]"
                >
                  <KeyRound className="h-4 w-4 text-[#2B4373]" />
                  Change password
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setUserMenuOpen(false);
                    endSession();
                    navigate('/login');
                  }}
                  className="flex w-full items-center gap-2.5 rounded-[14px] px-3.5 py-2.5 text-left text-[13px] font-semibold text-[#1B2A4E] hover:bg-[#F2F4F8]"
                >
                  <LogIn className="h-4 w-4 text-[#2B4373]" />
                  Login &amp; 2FA
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
      <Modal open={passwordOpen} onClose={() => setPasswordOpen(false)} title="Change password" size="sm">
        <ChangePasswordForm />
      </Modal>
    </header>
  );
}
