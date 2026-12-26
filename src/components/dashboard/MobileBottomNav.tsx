import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  CalendarCheck,
  CalendarPlus,
  HeartHandshake,
  Home,
  MoreHorizontal,
  Plus,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react';
import { useAuthRole } from '../../context/AuthRoleContext';

const TAB_ITEMS = [
  { label: 'Home', path: '/', icon: Home },
  { label: 'People', path: '/people', icon: Users },
  { label: 'Attendance', path: '/attendance', icon: CalendarCheck },
  { label: 'Giving', path: '/finance', icon: Wallet },
];

const FAB_ITEMS = [
  { label: 'Register visitor', path: '/visitors', icon: UserPlus },
  { label: 'Record attendance', path: '/attendance', icon: CalendarCheck },
  { label: 'Add member', path: '/people', icon: Users },
  { label: 'Record income', path: '/finance', icon: Wallet },
  { label: 'Prayer request', path: '/care/new', icon: HeartHandshake },
  { label: 'New event', path: '/services', icon: CalendarPlus },
];

export function MobileBottomNav() {
  const location = useLocation();
  const navigate = useNavigate();
  const { setSidebarOpen } = useAuthRole();
  const tabs = TAB_ITEMS;
  const [fabOpen, setFabOpen] = useState(false);

  // Chat has its own send button where the quick add button would sit.
  const hideQuickAdd = location.pathname === '/' || location.pathname.startsWith('/communication/chat') || location.pathname.startsWith('/care');

  return (
    <div className="lg:hidden">
      {/* Floating quick-add menu (hidden on dashboard where Magic button replaces it) */}
      {!hideQuickAdd && fabOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#1B2A4E]/35 backdrop-blur-[1px]"
          onClick={() => setFabOpen(false)}
        />
      )}

      {!hideQuickAdd && fabOpen && (
        <div className="fixed right-4 bottom-36 z-50 w-[216px] rounded-[20px] bg-white p-2 shadow-2xl">
          {FAB_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => {
                  setFabOpen(false);
                  navigate(item.path);
                }}
                className="flex w-full items-center gap-3 rounded-[14px] px-3 py-2.5 text-left text-[13px] font-bold text-[#1B2A4E] hover:bg-[#F2F4F8]"
              >
                <Icon className="h-4 w-4 text-[#2B4373]" />
                {item.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Floating lemon green '+' quick add button */}
      {!hideQuickAdd && (
        <button
          type="button"
          onClick={() => setFabOpen((v) => !v)}
          aria-label="Quick add"
          className="fixed right-4 bottom-20 z-50 flex h-13 w-13 items-center justify-center rounded-full bg-[#A6CE39] text-[#1B2A4E] shadow-[0_10px_24px_rgba(27,42,78,0.28)] transition-transform active:scale-95"
        >
          <Plus
            className={`h-6 w-6 transition-transform ${fabOpen ? 'rotate-45' : ''}`}
            strokeWidth={2.6}
          />
        </button>
      )}

      {/* Sticky bottom tab bar */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[#E6EAF2] bg-white/95 px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-md"
      >
        <div className="grid grid-cols-5 items-center">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = tab.path === '/' ? location.pathname === '/' : location.pathname.startsWith(tab.path);
            return (
              <button
                key={tab.label}
                type="button"
                onClick={() => navigate(tab.path)}
                aria-current={active ? 'page' : undefined}
                data-bottom-tab={tab.label}
                className={`flex flex-col items-center gap-1 rounded-[12px] py-1.5 text-[10.5px] font-bold transition-colors ${
                  active ? 'text-[#1B2A4E]' : 'text-[#8A919A]'
                }`}
              >
                <span
                  className={`relative flex h-7 w-10 items-center justify-center rounded-full ${
                    active ? 'bg-[#F1F8E0] text-[#1B2A4E]' : ''
                  }`}
                >
                  <Icon className="h-4.5 w-4.5" />
                </span>
                {tab.label}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="flex flex-col items-center gap-1 rounded-[12px] py-1.5 text-[10.5px] font-bold text-[#8A919A]"
          >
            <span className="flex h-7 w-10 items-center justify-center">
              <MoreHorizontal className="h-4.5 w-4.5" />
            </span>
            More
          </button>
        </div>
      </nav>
    </div>
  );
}
