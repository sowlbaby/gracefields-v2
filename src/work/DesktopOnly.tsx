import { ReactNode, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Briefcase, Copy, Monitor } from 'lucide-react';
import { Button } from '../components/pwa';
import { useSettings } from '../context/SettingsContext';
import { workRolesOf } from './roles';

/** Pages too large for a phone (spec: settings, roles, approval builder, large ledgers, reconciliation, imports, report builder, merging records). */
const DESKTOP_ONLY = [
  /^\/settings(\/|$)/,
  /^\/finance\/(income|expenses|reconcile|library)(\/|$)/,
  /^\/(people|attendance|groups)\/import$/,
  /^\/people\/duplicates$/,
  /^\/analytics\/.*builder/,
];
export const isDesktopOnly = (path: string) => DESKTOP_ONLY.some((r) => r.test(path));

const PHONE = '(max-width: 767px)';
/** A phone-sized screen right now. */
export const isPhone = () => typeof window !== 'undefined' && !!window.matchMedia?.(PHONE).matches;

export function usePhone() {
  const q = PHONE;
  const [phone, setPhone] = useState(isPhone);
  useEffect(() => {
    const m = window.matchMedia?.(q);
    if (!m) return;
    const on = () => setPhone(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return phone;
}

/** On a phone, desktop only pages show "Best on a computer" with a link to copy. "Open anyway" still opens the page. */
export function DesktopOnly({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user } = useSettings();
  const phone = usePhone();
  const [anyway, setAnyway] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  useEffect(() => setCopied(false), [pathname]);
  if (!phone || !isDesktopOnly(pathname) || anyway === pathname) return <>{children}</>;
  const link = window.location.href;
  const copy = () => {
    void navigator.clipboard?.writeText(link).catch(() => {});
    setCopied(true);
  };
  return (
    <div className="flex min-h-[70dvh] items-center justify-center bg-p-page px-4 py-10 text-p-text" data-desktop-only={pathname}>
      <div className="w-full max-w-sm space-y-5 text-center">
        <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-p-soft-blue text-p-navy"><Monitor className="h-10 w-10" aria-hidden="true" /></span>
        <div>
          <h1 className="text-p-title font-bold text-p-navy">Best on a computer</h1>
          <p className="mt-2 text-p-body text-p-quiet">This page has large tables and many settings. Copy the link and open it on a computer.</p>
        </div>
        <p className="break-all rounded-p-card border border-p-line bg-p-card px-4 py-3 text-p-label font-medium text-p-navy" data-desktop-link>{link}</p>
        <div className="space-y-2">
          <Button icon={Copy} onClick={copy} data-desktop-copy>{copied ? 'Link copied' : 'Copy the link'}</Button>
          {workRolesOf(user).length > 0 && <Button tone="white" icon={Briefcase} onClick={() => navigate('/work')} data-desktop-work>Go to my work view</Button>}
          <Button tone="ghost" onClick={() => setAnyway(pathname)} data-desktop-anyway>Open anyway</Button>
        </div>
        {copied && <p role="status" className="sr-only">Link copied</p>}
      </div>
    </div>
  );
}
