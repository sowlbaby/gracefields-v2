/**
 * Pages a member may open. Everything else shows the normal "Page not found", so staff pages
 * (attendance, absentees, visitors, the pastor page, groups admin, people) never open by typing an address.
 * SERVER: the API refuses the same data to a member session whatever the page.
 */
const OPEN: (string | RegExp)[] = [
  '/mobile/member',
  '/care',
  '/services',
  '/services/calendar',
  '/services/my-duties',
  '/services/events',
  /^\/services\/events\/[^/]+\/register$/,
  /^\/communication(\/|$)/,
  '/groups/join',
];

/** Addresses that send a member somewhere of their own instead. */
export const MEMBER_REDIRECT: Record<string, string> = { '/': '/mobile/member', '/groups': '/groups/join' };

export function memberMayOpen(pathname: string): boolean {
  const path = pathname.replace(/\/+$/, '') || '/';
  if (MEMBER_REDIRECT[path]) return true;
  return OPEN.some((p) => (typeof p === 'string' ? path === p || (p === '/care' && path.startsWith('/care/')) : p.test(path)));
}
