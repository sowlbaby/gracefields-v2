/* Gracefields service worker: works offline for the app shell and shows push notifications.
   Lock screens never show private content: private items only ever say the neutral line. */
const CACHE = 'gfc-shell-v5';
const SHELL = ['/', '/offline.html', '/illustrations/church-320.webp', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/apple-touch-icon.png', '/brand/gracefields-logo.webp'];
const NEUTRAL = 'You have a new item in Gracefields CMS.';
const PRIVATE = ['prayer', 'pastoral', 'welfare', 'safeguarding', 'giving'];

self.addEventListener('install', (e) => {
  // No skipWaiting here: the app shows "New version ready" and updates when the person taps Refresh.
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)));
});

self.addEventListener('message', (e) => {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  // Pages: the network first, so people always get the latest; the saved shell when offline.
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put('/', copy)); return res; }).catch(() => caches.match('/').then((hit) => hit || caches.match('/offline.html'))));
    return;
  }
  // Built files have unique names, so a saved copy is always right. Illustrations are kept once seen so Home
  // still shows them offline; when they are replaced, change CACHE above so phones fetch the new ones.
  if (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/icons/') || url.pathname.startsWith('/illustrations/') || url.pathname.startsWith('/brand/')) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); } return res; })));
  }
});

self.addEventListener('push', (e) => {
  let data = {};
  try { data = e.data ? e.data.json() : {}; } catch { data = {}; }
  const priv = data.private || PRIVATE.includes(data.topic);
  const body = priv ? NEUTRAL : String(data.title || NEUTRAL).slice(0, 120);
  e.waitUntil(self.registration.showNotification('Gracefields', { body, icon: '/icons/icon-192.png', badge: '/icons/icon-192.png', tag: data.tag, data: { url: data.url || '/#/' } }));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const target = (e.notification.data && e.notification.data.url) || '/#/';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) if ('focus' in c) { c.navigate(target); return c.focus(); }
    return self.clients.openWindow(target);
  }));
});
