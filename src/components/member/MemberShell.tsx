import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, CalendarDays, Home, LogOut, Megaphone, MessageCircle, ScanLine, User } from 'lucide-react';
import { OfflineBar } from '../pwa';
import { t, MemberKey } from '../../member/i18n';
import { endSession, getMember, previewAsKofi, touch, useMember } from '../../member/session';
import { needsPin, sessionExpired } from '../../member/signin';
import { useChatOn, useTabOn } from '../../member/useMemberApp';
import { MemberGate } from '../layout/MemberGate';
import { useSettings } from '../../context/SettingsContext';
import { useComms } from '../../comms/store';
import { getDirectory } from '../../comms/directory';
import { unreadTotal } from '../../comms/chat';
import { accessOf } from '../../settings/access';
import { DemoUser } from '../../settings/types';
import { NotificationBell } from '../layout/NotificationBell';
import { PinLock } from './PinLock';
import { PreviewRolePicker } from './PreviewRolePicker';
import { SignOutSheet } from './SignOutSheet';
import { useMemberCheckIn } from '../../member/useCheckIn';

/** Sends check ins saved offline as soon as the connection is back, whatever screen is open. */
function CheckInSync() {
  useMemberCheckIn();
  return null;
}

/** Portal sections opened from Me, and from Home. Back returns to their parent tab. */
export const UNDER_ME = ['profile', 'family', 'groups', 'attendance', 'journey', 'giving', 'documents', 'details', 'preferences', 'privacy', 'security', 'install', 'help'];
const UNDER_HOME = ['prayer', 'news', 'card', 'give', 'events', 'bible'];
const TITLES: Record<string, MemberKey> = {
  profile: 'title.profile', family: 'title.family', groups: 'title.groups', privacy: 'title.privacy', security: 'title.security',
  attendance: 'title.attendance', journey: 'title.journey', documents: 'title.documents', give: 'title.give', giving: 'title.giving', details: 'title.details', preferences: 'title.preferences', install: 'title.install', prayer: 'title.prayer', news: 'nav.updates', card: 'title.card', service: 'title.service', help: 'title.help', events: 'title.events', event: 'title.event', register: 'title.register', children: 'title.children', bible: 'title.bible',
};

function pathTitle(pathname: string): MemberKey | null {
  if (pathname === '/services/calendar') return 'title.calendar';
  if (pathname.startsWith('/groups')) return 'title.groups';
  return null;
}

function useOnline() {
  const [online, setOnline] = useState(() => navigator.onLine);
  const [last, setLast] = useState(() => new Date());
  useEffect(() => {
    const up = () => { setOnline(true); setLast(new Date()); };
    const down = () => { setOnline(false); setLast(new Date()); };
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => { window.removeEventListener('online', up); window.removeEventListener('offline', down); };
  }, []);
  return { online, last };
}

/**
 * The member app: a bottom bar on phones (Home, Services, Check in, Chat or Updates, Me) and the same items
 * in a dark sidebar on desktop, content up to 960px. Only the content scrolls.
 */
export function MemberShell() {
  const m = useMember();
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const chatOn = useChatOn();
  const tabOn = useTabOn();
  const { online, last } = useOnline();
  const { state, user } = useSettings();
  const { store } = useComms();
  // Unread chats, shown on the Chat tab.
  const unread = useMemo(() => {
    const users = Object.fromEntries(accessOf(state).users.map((u) => [u.id, u])) as Record<string, DemoUser>;
    return chatOn ? unreadTotal(user, { dir: getDirectory(), users, store: store.chat }).total : 0;
  }, [chatOn, state, user, store.chat]);
  const [locked, setLocked] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const lockedRef = useRef(false);
  lockedRef.current = locked;

  // The role switcher's Member persona starts as Kofi. After sign out, the Welcome screen shows instead.
  useEffect(() => {
    if (!m.session && !m.signedOut) previewAsKofi();
  }, [m.session, m.signedOut]);

  // Ask for the PIN after 5 minutes away. Checked before any tap counts as activity.
  const userId = m.session?.userId;
  useEffect(() => {
    if (!userId) return;
    const away = () => {
      const s = getMember();
      return !!s.session && !!s.records.pins[s.session.userId] && needsPin(s.session, new Date().toISOString());
    };
    const check = () => { if (away()) setLocked(true); };
    const act = () => {
      if (lockedRef.current) return;
      if (away()) setLocked(true);
      else touch();
    };
    check();
    const id = window.setInterval(check, 15000);
    document.addEventListener('visibilitychange', check);
    window.addEventListener('pointerdown', act, true);
    window.addEventListener('keydown', act, true);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('pointerdown', act, true);
      window.removeEventListener('keydown', act, true);
    };
  }, [userId]);

  if (!m.session) return m.signedOut ? <Navigate to={`/welcome?next=${encodeURIComponent(pathname + search)}`} replace /> : null;
  if (sessionExpired(m.session, new Date().toISOString())) {
    void endSession();
    return <Navigate to="/welcome" replace />;
  }
  if (locked) return <PinLock userId={m.session.userId} onUnlock={() => setLocked(false)} />;
  // Older event links (news, SMS, share) open the phone event screens.
  if (pathname === '/services/events') return <Navigate to="/mobile/member?tab=events" replace />;
  const evLink = pathname.match(/^\/services\/events\/([^/]+)(\/register)?$/);
  if (evLink && evLink[1] !== 'new') return <Navigate to={`/mobile/member?tab=${evLink[2] ? 'register' : 'event'}&id=${evLink[1]}`} replace />;

  const tab = new URLSearchParams(search).get('tab') ?? 'home';
  const onPortal = pathname === '/mobile/member';
  const items: { id: string; label: string; to: string; icon: typeof Home; active: boolean; centre?: boolean }[] = [
    { id: 'home', label: t('nav.home'), to: '/mobile/member', icon: Home, active: onPortal && (tab === 'home' || tab === 'prayer' || tab === 'card' || tab === 'bible' || (tab === 'news' && chatOn)) },
    { id: 'services', label: t('nav.services'), to: '/mobile/member?tab=services', icon: CalendarDays, active: pathname.startsWith('/services') || (onPortal && ['services', 'service', 'duties'].includes(tab)) },
    { id: 'checkin', label: t('nav.checkin'), to: '/mobile/member?tab=checkin', icon: ScanLine, active: onPortal && tab === 'checkin', centre: true },
    chatOn
      ? { id: 'chat', label: t('nav.chat'), to: '/mobile/member?tab=chat', icon: MessageCircle, active: onPortal && tab === 'chat' }
      : { id: 'updates', label: t('nav.updates'), to: '/mobile/member?tab=news', icon: Megaphone, active: onPortal && tab === 'news' },
    { id: 'me', label: t('nav.me'), to: '/mobile/member?tab=me', icon: User, active: (onPortal && (tab === 'me' || UNDER_ME.includes(tab))) || pathname.startsWith('/groups') },
  ].filter((i) => tabOn(i.id));

  // Main tabs show their title; inner pages show Back and their own title.
  const main = items.find((i) => i.to === pathname + search || (i.id === 'home' && onPortal && tab === 'home') || (i.id === 'services' && onPortal && tab === 'duties'));
  const innerKey = onPortal ? TITLES[tab] : pathTitle(pathname);
  const title = main ? main.label : innerKey ? t(innerKey) : t('nav.home');
  const home = onPortal && tab === 'home';
  const back = () => {
    if (onPortal && UNDER_ME.includes(tab)) return navigate('/mobile/member?tab=me');
    if (onPortal && UNDER_HOME.includes(tab)) return navigate('/mobile/member');
    if (onPortal && tab === 'service') return navigate('/mobile/member?tab=services');
    const id = new URLSearchParams(search).get('id');
    if (onPortal && tab === 'event') return navigate('/mobile/member?tab=events');
    if (onPortal && tab === 'register') return navigate(`/mobile/member?tab=event&id=${id}`);
    if (onPortal && tab === 'children') return navigate('/mobile/member?tab=checkin');
    if (window.history.length > 1) return navigate(-1);
    navigate('/mobile/member');
  };

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-p-page text-p-body text-p-text lg:pl-[240px]" data-member-shell>
      {/* Desktop: the same items in the dark blue sidebar. */}
      <aside className="fixed inset-y-0 left-0 hidden w-[240px] flex-col bg-p-navy px-3 py-5 lg:flex" aria-label={t('nav.main')}>
        <div className="flex items-center gap-3 px-3 pb-6">
          <span className="flex h-10 w-10 items-center justify-center rounded-p-ctl bg-white/10 text-p-body font-bold text-p-lemon" aria-hidden="true">GF</span>
          <span className="text-p-body font-bold text-white">Gracefields</span>
        </div>
        <nav className="flex-1 space-y-1">
          {items.map((i) => (
            <Link key={i.id} to={i.to} aria-current={i.active ? 'page' : undefined} data-member-side={i.id}
              className={`flex min-h-12 items-center gap-3 rounded-p-ctl px-3 text-p-body font-semibold ${i.active ? 'bg-p-lemon text-p-navy' : i.centre ? 'text-p-lemon hover:bg-white/10' : 'text-white/85 hover:bg-white/10'}`}>
              <i.icon className="h-5 w-5" aria-hidden="true" />
              {i.label}
            </Link>
          ))}
        </nav>
        <button type="button" onClick={() => setSigningOut(true)} className="flex min-h-12 items-center gap-3 rounded-p-ctl px-3 text-p-body font-semibold text-white/85 hover:bg-white/10">
          <LogOut className="h-5 w-5" aria-hidden="true" />
          {t('me.signOut')}
        </button>
      </aside>

      {/* Home draws its own navy header with the greeting; other pages get a navy bar with their title. */}
      {home ? (
        <h1 className="sr-only" data-member-title>{title}</h1>
      ) : (
        <header className="shrink-0 bg-p-navy text-p-on-navy" style={{ paddingTop: 'var(--p-safe-top)' }}>
          <div className="mx-auto flex min-h-14 w-full max-w-[960px] items-center gap-2 px-4 py-1.5">
            {!main && (
              <button type="button" onClick={back} aria-label={t('nav.back')} className="p-press flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-p-blue text-p-on-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-p-lemon" data-member-back>
                <ArrowLeft className="h-5 w-5" aria-hidden="true" />
              </button>
            )}
            <h1 className="min-w-0 flex-1 truncate text-p-lead font-semibold text-p-on-navy" data-member-title>{title}</h1>
            <PreviewRolePicker />
            <NotificationBell phone />
          </div>
        </header>
      )}
      {!online && (
        <div className="shrink-0" data-offline-bar>
          <OfflineBar updated={last.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })} />
        </div>
      )}

      <main className="min-h-0 flex-1 overflow-y-auto overscroll-contain" id="member-main">
        <div key={pathname + search} className={home ? 'mx-auto w-full lg:max-w-[960px] lg:px-4' : 'mx-auto w-full max-w-[960px] px-4 py-4'}>
          <MemberGate>
            {/* A section opened for the first time downloads first; the bar and header stay. */}
            <Suspense fallback={<div className="flex min-h-[50dvh] items-center justify-center" role="status" aria-live="polite" data-member-loading><span className="h-10 w-10 animate-spin rounded-full border-4 border-p-line border-t-p-navy motion-reduce:animate-none" /><span className="sr-only">Loading</span></div>}>
              <Outlet />
            </Suspense>
          </MemberGate>
        </div>
      </main>

      {/* Phone: the solid navy bar, Check in as a lemon circle inside it. Leaves room for the phone's safe area. */}
      <nav className="shrink-0 rounded-t-p-sheet bg-p-navy lg:hidden" style={{ paddingBottom: 'var(--p-safe-bottom)' }} aria-label={t('nav.main')} data-member-bar>
        <ul className="mx-auto grid min-h-18 max-w-[560px]" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
          {items.map((i) => (
            <li key={i.id} className="flex">
              <Link to={i.to} aria-current={i.active ? 'page' : undefined} data-member-tab={i.id}
                className="p-press relative flex min-w-0 flex-1 flex-col items-center justify-center gap-1 focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-p-lemon">
                {i.centre ? (
                  <span className={`-mt-1 flex h-12 w-12 items-center justify-center rounded-full bg-p-lemon text-p-navy ${i.active ? 'ring-4 ring-p-blue' : ''}`}>
                    <i.icon className="h-6 w-6" strokeWidth={2.25} aria-hidden="true" />
                  </span>
                ) : (
                  <span className={`flex h-8 w-full max-w-14 items-center justify-center rounded-full ${i.active ? 'bg-p-lemon text-p-navy' : 'text-p-on-navy-quiet'}`}>
                    <i.icon className="h-6 w-6" strokeWidth={2} fill={i.active ? 'var(--color-p-lemon-band)' : 'none'} aria-hidden="true" />
                  </span>
                )}
                <span className={`max-w-full truncate px-1 text-p-label ${i.active ? 'font-bold text-p-on-navy' : 'font-medium text-p-on-navy-quiet'}`}>{i.label}</span>
                {i.id === 'chat' && unread > 0 && (
                  <span className="absolute right-[16%] top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-p-lemon px-1 text-p-label font-bold text-p-navy" aria-label={`${unread} unread`} data-chat-unread>
                    {unread > 99 ? '99+' : unread}
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <CheckInSync />
      {signingOut && <SignOutSheet onClose={() => setSigningOut(false)} />}
    </div>
  );
}
