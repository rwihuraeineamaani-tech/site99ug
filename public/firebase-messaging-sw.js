importScripts('https://www.gstatic.com/firebasejs/12.1.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/12.1.0/firebase-messaging-compat.js');

firebase.initializeApp(Object.fromEntries(new URL(self.location).searchParams));
const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  const title = payload.data?.title || payload.notification?.title || 'Site 99';
  const options = {
    body: payload.data?.body || payload.notification?.body || '',
    icon: '/favicon.ico',
    badge: '/favicon.ico',
    data: { path: payload.data?.path || '/app' },
    tag: payload.data?.eventKey || undefined,
  };
  const shown = self.registration.showNotification(title, options);
  if (self.navigator && typeof self.navigator.setAppBadge === 'function') {
    self.registration.getNotifications().then((list) => self.navigator.setAppBadge(list.length + 1)).catch(() => undefined);
  }
  return shown;
});

/* A new version of this file takes over straight away. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const destination = new URL(event.notification.data?.path || '/app', self.location.origin).href;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const current = windows.find((client) => client.url.startsWith(self.location.origin));
    if (!current) return self.clients.openWindow(destination);
    await current.focus().catch(() => undefined);
    /* Ask the open app to go there. A phone often refuses to let this file move a page by itself. */
    const url = new URL(destination);
    const heard = await new Promise((done) => {
      const line = new MessageChannel();
      line.port1.onmessage = () => done(true);
      current.postMessage({ type: 'site99:open', path: url.pathname + url.search + url.hash }, [line.port2]);
      setTimeout(() => done(false), 1500);
    });
    if (heard) return undefined;
    return current.navigate(destination).catch(() => self.clients.openWindow(destination));
  })());
});