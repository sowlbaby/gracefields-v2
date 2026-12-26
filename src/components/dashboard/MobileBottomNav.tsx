import { useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  CalendarCheck,
  CalendarPlus,
  HeartHandshake,
  Home,
  Megaphone,
  MessageCircle,
  MoreHorizontal,
  Plus,
  User,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react';
import { useAuthRole } from '../../context/AuthRoleContext';
import { useSettings } from '../../context/SettingsContext';
import { accessOf } from '../../settings/access';
import { DemoUser } from '../../settings/types';
import { getDirectory } from '../../comms/directory';
import { unreadTotal } from '../../comms/chat';
import { useComms } from '../../comms/store';

const TAB_ITEMS = [
  { label: 'Home', path: '/', icon: Home },
  { label: 'People', path: '/people', icon: Users },
  { label: 'Attendance', path: '/attendance', icon: CalendarCheck },
  { label: 'Giving', path: '/finance', icon: Wallet },
];

/** Members get their own app: home, chats, news and prayer. */
const MEMBER_TABS = [
  { label: 'Home', path: '/mobile/member', icon: Home },
  { label: 'Chat', path: '/mobile/member?tab=chat', icon: MessageCircle },
  { label: 'News', path: '/mobile/member?tab=news', icon: Megaphone },
  { label: 'Prayer', path: '/mobile/member?tab=prayer', icon: HeartHandshake },
  { label: 'Me', path: '/mobile/member?tab=me', icon: User },
];
/** Which member tab a portal section belongs to. */
const MEMBER_SECTION: Record<string, string> = { chat: 'Chat', news: 'News', prayer: 'Prayer', me: 'Me', attendance: 'Me', giving: 'Me', details: 'Me', preferences: 'Me' };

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
  const { setSidebarOpen, roleId } = useAuthRole();
  const member = roleId === 'member';
  const { state, user } = useSettings();
  const { store } = useComms();
  const users = useMemo(() => Object.fromEntries(accessOf(state).users.map((u) => [u.id, u])) as Record<string, DemoUser>, [state]);
  // Unread chats on the Chat tab; worked out only for members, whose bar shows it.
  const unread = useMemo(() => (member ? unreadTotal(user, { dir: getDirectory(), users, store: store.chat }).total : 0), [member, user, users, store.chat]);
  const tabs = member ? MEMBER_TABS : TAB_ITEMS;
  const [fabOpen, setFabOpen] = useState(false);

  // Chat has its own send button where the quick add button would sit.
  const hideQuickAdd = member || location.pathname === '/' || location.pathname.startsWith('/communication/chat') || location.pathname.startsWith('/care');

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
            const [tabPath] = tab.path.split('?');
            const here = new URLSearchParams(location.search).get('tab');
            const active =
              tabPath === '/'
                ? location.pathname === '/'
                : tabPath === '/mobile/member'
                  ? location.pathname === tabPath && (MEMBER_SECTION[here ?? ''] ?? 'Home') === tab.label
                  : location.pathname.startsWith(tabPath);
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
                  {tab.label === 'Chat' && unread > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 min-w-[18px] rounded-full bg-[#A6CE39] px-1 text-center text-[10px] font-bold leading-[18px] text-[#1B2A4E]" aria-label={`${unread} unread`} data-chat-unread>
                      {unread > 99 ? '99+' : unread}
                    </span>
                  )}
                </span>
                {tab.label}
              </button>
            );
          })}

          {/* Members reach the menu from Me, so their bar keeps five buttons. */}
          <button
            type="button"
            hidden={member}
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
