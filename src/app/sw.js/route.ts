export const dynamic = 'force-static';

/**
 * Service worker, served from a route so every deploy embeds a new BUILD_ID.
 * The browser re-checks this file when the app opens; a changed byte means a
 * new worker installs and WAITS until the user taps "update" (SKIP_WAITING).
 */
const BUILD_ID = process.env.NEXT_PUBLIC_BUILD_ID || 'dev';

const SW = `/* FORTRESS service worker, build ${BUILD_ID} */
const BUILD_ID = ${JSON.stringify(BUILD_ID)};

self.addEventListener('install', () => {
  // No skipWaiting here: the page asks for it when the user taps the update prompt.
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('message', (event) => {
  const d = event.data || {};
  if (d.type === 'SKIP_WAITING') self.skipWaiting();
  if (d.type === 'GET_VERSION' && event.source) event.source.postMessage({ type: 'VERSION', buildId: BUILD_ID });
});

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (e) {
    data = { title: 'FORTRESS', body: event.data ? event.data.text() : '' };
  }
  const title = data.title || 'FORTRESS';
  const options = {
    body: data.body || '',
    icon: data.icon || '/icon-192.png',
    badge: '/icon-192.png',
    tag: data.tag || 'fortress',
    renotify: true,
    dir: 'rtl',
    lang: 'ar',
    data: { url: data.url || '/' }
  };
  if (data.image) options.image = data.image;
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const raw = (event.notification.data && event.notification.data.url) || '/';
  let target = '/';
  try {
    const u = new URL(raw, self.location.origin);
    if (u.origin === self.location.origin) target = u.pathname + u.search + u.hash;
  } catch (e) {}
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if ('navigate' in client && 'focus' in client) {
          return client.navigate(target).then((c) => (c || client).focus()).catch(() => self.clients.openWindow(target));
        }
      }
      return self.clients.openWindow(target);
    })
  );
});
`;

export function GET() {
  return new Response(SW, {
    headers: {
      'Content-Type': 'application/javascript; charset=utf-8',
      'Cache-Control': 'no-cache, no-store, must-revalidate',
      'Service-Worker-Allowed': '/'
    }
  });
}
