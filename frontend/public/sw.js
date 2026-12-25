/*
 * Replaces the service worker of an early version of the site, which used
 * vite-plugin-pwa. A browser that installed it still runs it, answering every
 * request from its cache, until an update check finds another file at this
 * address. This one deletes the old caches, unregisters itself and reloads the
 * open tabs, and from then on the browser has no service worker here.
 *
 * Nothing records which browsers still run the old one, so nothing can say
 * when the last of them has been back. The file stays: it costs one small
 * request, and without it any old worker left would go on running.
 */

self.addEventListener("install", () => {
  // Do not wait for the tabs that still use the old one.
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));

      try {
        await self.registration.unregister();
      } catch {
        // The tabs are still worth reloading without the caches.
      }

      const clients = await self.clients.matchAll({ type: "window" });
      for (const client of clients) {
        try {
          client.navigate(client.url);
        } catch {
          // A tab that cannot be reloaded gets the new pages on its next visit.
        }
      }
    })()
  );
});

// Answers nothing, so every request goes to the network.
self.addEventListener("fetch", () => {});
