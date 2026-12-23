import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Bell, Check, ChevronDown, LogIn, Menu, Search } from 'lucide-react';
import { ALL_NAV_ITEMS, ROLES } from '../../config/roles';
import { SAMPLE_NOTIFICATIONS } from '../../data/mockData';
import { useAuthRole } from '../../context/AuthRoleContext';
import { NotificationItem, UserRoleId } from '../../types';

export function TopBar() {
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
  const [notifOpen, setNotifOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>(
    SAMPLE_NOTIFICATIONS,
  );

  const roleRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const userRef = useRef<HTMLDivElement>(null);

  const unreadCount = notifications.filter((n) => n.unread).length;

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (roleRef.current && !roleRef.current.contains(e.target as Node)) {
        setRoleMenuOpen(false);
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

  const firstTwoNames = role.personaName.split(' ').slice(0, 2).join(' ');
  const pageTitle =
    location.pathname === '/'
      ? `Good morning, ${firstTwoNames}`
      : currentNav?.label ?? 'Gracefields';

  const handleSelectRole = (nextId: UserRoleId) => {
    setRoleId(nextId);
    setRoleMenuOpen(false);
    const nextRole = ROLES.find((r) => r.id === nextId);
    if (nextRole) navigate(nextRole.defaultPath);
  };

  return (
    <header className="px-5 pt-6 pb-4 sm:px-8">
      <div className="mx-auto flex w-full max-w-[1400px] items-center justify-between gap-4">
        {/* Left: Boxless greeting */}
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open menu"
            className="gf-soft-shadow flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-[#1B2A4E] lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>
          <h1 className="truncate text-[22px] font-bold tracking-tight text-[#1B2A4E] sm:text-[26px]">
            {pageTitle}
          </h1>
        </div>

        {/* Centre: Search pill */}
        <div className="relative hidden flex-1 justify-center md:flex md:max-w-md">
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
              placeholder="Search branches or people..."
              className="gf-soft-shadow h-11 w-full rounded-full bg-white pl-11 pr-4 text-[13px] font-medium text-[#363F48] placeholder:text-[#8A919A] focus:outline-none focus:ring-2 focus:ring-[#1B2A4E]/20"
            />
          </div>
        </div>

        {/* Right: Role pill + Bell + Avatar */}
        <div className="flex shrink-0 items-center gap-2.5 sm:gap-3">
          {/* Role switcher pill */}
          <div className="relative" ref={roleRef}>
            <button
              type="button"
              onClick={() => {
                setRoleMenuOpen((prev) => !prev);
                setNotifOpen(false);
                setUserMenuOpen(false);
              }}
              aria-expanded={roleMenuOpen}
              aria-haspopup="listbox"
              className="gf-soft-shadow flex h-11 items-center gap-2 rounded-full bg-white px-4 text-[13px] font-semibold text-[#1B2A4E] transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B2A4E]"
            >
              <span className="max-w-[100px] truncate sm:max-w-[140px]">
                {role.shortLabel}
              </span>
              <ChevronDown className="h-4 w-4 text-[#8A919A]" aria-hidden="true" />
            </button>

            {roleMenuOpen && (
              <div
                role="listbox"
                aria-label="Switch preview role"
                className="absolute right-0 mt-2.5 w-[290px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-[20px] bg-white p-2"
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

          {/* Bell */}
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              onClick={() => {
                setNotifOpen((prev) => !prev);
                setRoleMenuOpen(false);
                setUserMenuOpen(false);
              }}
              aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`}
              className="gf-soft-shadow relative flex h-11 w-11 items-center justify-center rounded-full bg-white text-[#1B2A4E] transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B2A4E]"
            >
              <Bell className="h-5 w-5" />
              {unreadCount > 0 && (
                <span className="absolute top-2 right-2.5 h-2.5 w-2.5 rounded-full bg-[#A6CE39] ring-2 ring-white" />
              )}
            </button>

            {notifOpen && (
              <div
                className="absolute right-0 mt-2.5 w-[310px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-[20px] bg-white p-2"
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
                setNotifOpen(false);
              }}
              aria-label="Account menu"
              className="gf-soft-shadow flex h-11 w-11 items-center justify-center rounded-full bg-[#1B2A4E] text-[13px] font-bold text-white ring-2 ring-white transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B2A4E]"
            >
              {role.initials}
            </button>

            {userMenuOpen && (
              <div
                className="absolute right-0 mt-2.5 w-56 rounded-[20px] bg-white p-2"
                style={{ boxShadow: '0 14px 36px rgba(27, 42, 78, 0.14)' }}
              >
                <div className="px-3.5 py-2.5">
                  <p className="text-[13px] font-bold text-[#1B2A4E]">
                    {role.personaName}
                  </p>
                  <p className="text-xs text-[#8A919A]">{role.shortLabel}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setUserMenuOpen(false);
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
    </header>
  );
}
