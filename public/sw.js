// Minimal service worker. It never caches /api/* (private data).
// Push display is wired up in step 9.
self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = {};
  }
  const title = data.title || "Office Status";
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || "",
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      tag: data.tag || "presence-available",
      renotify: true,
      data: { url: data.url || "/" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if ("focus" in client) {
          const focused = client.focus();
          // Same-origin client: also navigate it to the notification url when it differs.
          if ("navigate" in client && new URL(client.url).pathname !== new URL(url, self.location.origin).pathname) {
            return focused.then((c) => (c || client).navigate(url));
          }
          return focused;
        }
      }
      return self.clients.openWindow(url);
    }),
  );
});
