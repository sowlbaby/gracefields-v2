import { useLocation } from 'react-router-dom';
import { ALL_NAV_ITEMS } from '../../config/roles';

/** The page name the top bar shows for the current address. */
export function usePageTitle(): string {
  const { pathname } = useLocation();
  const nav = ALL_NAV_ITEMS.find((item) => (item.path === '/' ? pathname === '/' : pathname.startsWith(item.path)));
  return nav?.label ?? 'Gracefields';
}

const same = (a: string, b: string) => {
  const norm = (s: string) => s.toLowerCase().replace(/\s+and\s+/g, ' & ').trim();
  return norm(a) === norm(b);
};

/** A hero heading that steps aside when it would only repeat the page name in the top bar. */
export function HeroTitle({ title }: { title: string }) {
  const page = usePageTitle();
  if (same(title, page)) return null;
  return <h2 className="text-[24px] font-bold text-white sm:text-[28px]">{title}</h2>;
}
