import { useLocation } from 'react-router-dom';
import { ALL_NAV_ITEMS } from '../../config/roles';

/** One illustration per module, from the church's own set: public/illustrations/hero/<name>.webp. */
const ART_BY_NAV: Record<string, string> = {
  'leadership-dashboard': 'dashboard',
  'pastor-dashboard': 'pastor',
  people: 'people',
  visitors: 'visitors',
  assimilation: 'pathway',
  attendance: 'attendance',
  groups: 'groups',
  prayer: 'care',
  services: 'services',
  finance: 'finance',
  communication: 'communication',
  reports: 'analytics',
  administration: 'admin',
  'daily-word': 'word',
  settings: 'settings',
};

/**
 * The module illustration on the right of a hero panel. Decorative, so hidden from screen readers.
 * The hero carries `gf-hero-has-art`, which keeps its content clear of the picture (see index.css).
 */
export function HeroArt() {
  const { pathname } = useLocation();
  const nav = ALL_NAV_ITEMS.find((item) => (item.path === '/' ? pathname === '/' : pathname.startsWith(item.path)));
  const art = nav && ART_BY_NAV[nav.id];
  if (!art) return null;
  return <img src={`${import.meta.env.BASE_URL}illustrations/hero/${art}.webp`} alt="" aria-hidden="true" width={660} height={440} decoding="async" className="gf-hero-art" data-hero-art={art} />;
}
