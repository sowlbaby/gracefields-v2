/**
 * Pages a member may open. Everything else shows the normal "Page not found", so staff pages
 * (attendance, absentees, visitors, the pastor page, groups admin, people) never open by typing an address.
 * SERVER: the API refuses the same data to a member session whatever the page.
 */
const OPEN: (string | RegExp)[] = [
  '/mobile/member',
  '/care',
  /^\/care\//,
  '/services/calendar',
  '/services/my-duties',
  '/services/events',
  /^\/services\/events\/[^/]+\/register$/,
  '/groups/join',
];

/**
 * Addresses that send a member to their own version instead: Home goes to the portal, and the staff
 * Communication and Groups pages go to the portal's chats, updates, notification choices and Find a group.
 */
export function memberRedirect(pathname: string): string | null {
  const path = pathname.replace(/\/+$/, '') || '/';
  if (path === '/' || path === '/services') return path === '/' ? '/mobile/member' : '/services/my-duties';
  if (path === '/groups') return '/groups/join';
  if (/^\/communication(\/|$)/.test(path)) {
    if (path.includes('preferences')) return '/mobile/member?tab=preferences';
    if (path.startsWith('/communication/announcements')) return '/mobile/member?tab=news';
    if (path === '/communication' || path === '/communication/chat' || path === '/communication/chat/all') return '/mobile/member?tab=chat';
  }
  return null;
}

export function memberMayOpen(pathname: string): boolean {
  const path = pathname.replace(/\/+$/, '') || '/';
  if (memberRedirect(path)) return true;
  return OPEN.some((p) => (typeof p === 'string' ? path === p : p.test(path)));
}
