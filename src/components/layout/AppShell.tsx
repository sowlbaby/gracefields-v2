import { useEffect, useRef, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { MobileBottomNav } from '../dashboard/MobileBottomNav';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';
import { useScrollReveal } from './useScrollReveal';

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

export function AppShell() {
  const { pathname } = useLocation();
  const contentRef = useRef<HTMLDivElement>(null);
  useScrollReveal(contentRef, pathname);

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

  return (
    <div className="min-h-screen bg-[#F4F6FA] text-[#363F48]">
      <ScrollProgress />
      <Sidebar
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((prev) => !prev)}
      />
      <div
        className={`gf-shell-content flex min-h-screen flex-col transition-[padding] duration-200 ease-out ${
          collapsed ? 'lg:pl-[116px]' : 'lg:pl-[268px]'
        }`}
      >
        <TopBar />
        <main className="flex-1 px-5 pb-28 sm:px-8 lg:pb-12">
          <div ref={contentRef} key={pathname} className="gf-page-enter mx-auto w-full max-w-[1400px]">
            <Outlet />
          </div>
        </main>
      </div>
      <MobileBottomNav />
    </div>
  );
}
