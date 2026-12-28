import { Suspense, useEffect, useRef, useState } from 'react';
import { preloadPages } from '../../pageLoaders';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { DesktopOnly } from '../../work/DesktopOnly';
import { MemberGate } from './MemberGate';
import { useAuthRole } from '../../context/AuthRoleContext';
import { endSession, sessionExpiry, sessionInfo, touchSession } from '../../settings/session';
import { useSettingValue } from '../../settings/useProcessRules';
import { MobileBottomNav } from '../dashboard/MobileBottomNav';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';
import { seenPage, useScrollReveal } from './useScrollReveal';

const SIDEBAR_STORAGE_KEY = 'gf-sidebar-collapsed';

/** Thin lime bar along the top edge showing how far down the page you are. */
function ScrollProgress() {
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const progress = max > 0 ? window.scrollY / max : 0;
      if (barRef.current) barRef.current.style.transform = `scaleX(${progress})`;
    };
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-[3px]" aria-hidden="true">
      <div ref={barRef} className="gf-scroll-progress h-full origin-left" style={{ transform: 'scaleX(0)' }} />
    </div>
  );
}

/** Signs out after the idle time or the longest session in Settings > Security. */
function SessionGuard() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const idleMinutes = useSettingValue<number>('security.idleMinutes');
  const maxHours = useSettingValue<number>('security.maxSessionHours');
  useEffect(() => {
    let lastTouch = 0;
    // An expired session is ended, never extended by the next click or key press.
    const expired = () => {
      const why = sessionExpiry(sessionInfo(), Date.now(), idleMinutes, maxHours);
      if (why) {
        endSession();
        navigate(`/login?ended=${why}`);
      }
      return !!why;
    };
    const onActivity = () => {
      const now = Date.now();
      // Writing on every mouse move is wasteful; once every few seconds is enough.
      if (now - lastTouch < 5000 || expired()) return;
      lastTouch = now;
      touchSession(now);
    };
    expired();
    const timer = window.setInterval(expired, 15_000);
    // Scrolling is left out: pages scroll by themselves when they open.
    const events = ['pointerdown', 'keydown', 'wheel', 'mousemove', 'touchstart'] as const;
    events.forEach((e) => window.addEventListener(e, onActivity, { passive: true }));
    return () => {
      window.clearInterval(timer);
      events.forEach((e) => window.removeEventListener(e, onActivity));
    };
  }, [idleMinutes, maxHours, navigate, pathname]);
  return null;
}

/** A page opened before it has downloaded: the sidebar and top bar stay, only this area waits. */
function ContentLoading() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center" role="status" aria-live="polite">
      <span className="h-9 w-9 animate-spin rounded-full border-4 border-[#DDE0E6] border-t-[#1B2A4E] motion-reduce:animate-none" />
      <span className="sr-only">Loading</span>
    </div>
  );
}

export function AppShell() {
  const { pathname } = useLocation();
  const contentRef = useRef<HTMLDivElement>(null);
  const firstVisit = !seenPage(pathname);
  useScrollReveal(contentRef, pathname);
  useEffect(() => preloadPages(), []);

  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(collapsed));
    } catch {
      // ignore storage errors
    }
  }, [collapsed]);

  const { roleId } = useAuthRole();
  const pad = collapsed ? 'lg:pl-[116px]' : 'lg:pl-[268px]';

  // Settings fills the screen and scrolls inside its own area (it renders its own top bar, which scrolls away).
  // Members never get these full screen layouts: their pages there show Page not found inside the normal shell.
  if (roleId !== 'member' && (pathname.startsWith('/settings') || pathname.startsWith('/analytics') || pathname.startsWith('/communication') || pathname.startsWith('/care') || pathname.startsWith('/admin'))) {
    return (
      <div className="h-[100dvh] overflow-hidden bg-[#F4F6FA] text-[#363F48]">
        <SessionGuard />
        <Sidebar collapsed={collapsed} onToggleCollapse={() => setCollapsed((prev) => !prev)} />
        <div className={`flex h-full min-h-0 flex-col transition-[padding] duration-200 ease-out ${pad}`}>
          <MemberGate><DesktopOnly><Suspense fallback={<ContentLoading />}><Outlet /></Suspense></DesktopOnly></MemberGate>
        </div>
        <MobileBottomNav />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F4F6FA] text-[#363F48]">
      <ScrollProgress />
      <SessionGuard />
      <Sidebar
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((prev) => !prev)}
      />
      <div
        className={`gf-shell-content flex min-h-screen flex-col transition-[padding] duration-200 ease-out ${pad}`}
      >
        <TopBar />
        <main className="flex-1 px-5 pb-28 sm:px-8 lg:pb-12">
          <div ref={contentRef} key={pathname} className={`${firstVisit ? 'gf-page-enter ' : ''}mx-auto w-full max-w-[1400px]`}>
            <MemberGate><DesktopOnly><Suspense fallback={<ContentLoading />}><Outlet /></Suspense></DesktopOnly></MemberGate>
          </div>
        </main>
      </div>
      <MobileBottomNav />
    </div>
  );
}
