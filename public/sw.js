'use strict';
// Service worker: only shows push notifications. No offline caching (not needed).
self.addEventListener('push', (event) => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch {}
  event.waitUntil(self.registration.showNotification(d.title || 'TaskHub', {
    body: d.body || '', tag: d.tag, renotify: true, icon: '/icon.svg', badge: '/icon.svg',
    vibrate: [300, 100, 300], data: { url: d.url === '/admin.html' ? '/admin.html' : '/staff.html' },
  }));
});
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = event.notification.data && event.notification.data.url || '/';
  event.waitUntil(clients.matchAll({ type: 'window' }).then((list) => {
    for (const c of list) if (new URL(c.url).pathname === url) return c.focus();
    return clients.openWindow(url);
  }));
});
