/* Only the app shell is cached. Health records, auth responses, and photos are never cached. */
const CACHE = "daily-dump-__BUILD_ID__";
self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      const response = await fetch("/", { cache: "reload" });
      if (!response.ok) throw new Error("Shell unavailable");
      await cache.put("/", response.clone());
      const html = await response.text();
      const assets = [
        ...html.matchAll(/(?:src|href)="(\/assets\/[^"\s]+)"/g),
      ].map((match) => match[1]);
      await cache.addAll([
        ...new Set([
          "/icon.svg",
          "/icon-192.png",
          "/icon-512.png",
          "/icon-notification-badge.png",
          "/manifest.webmanifest",
          "/manifest-es.webmanifest",
          "/fonts/patrick-hand-latin.woff2",
          ...assets,
        ]),
      ]);
      self.skipWaiting();
    })(),
  );
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((k) => k.startsWith("daily-dump-") && k !== CACHE)
          .map((k) => caches.delete(k)),
      );
      await self.clients.claim();
    })(),
  );
});
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (
    event.request.method !== "GET" ||
    url.origin !== self.location.origin ||
    url.pathname.startsWith("/api/")
  )
    return;
  if (event.request.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          const response = await fetch(event.request);
          if (response.ok) {
            const cache = await caches.open(CACHE);
            await cache.put("/", response.clone());
          }
          return response;
        } catch {
          return (
            (await caches.match("/")) ||
            new Response(
              "You’re offline. Open The Besit of The Abuel online once to install it.",
              { status: 503, headers: { "Content-Type": "text/plain" } },
            )
          );
        }
      })(),
    );
    return;
  }
  if (
    url.pathname.startsWith("/assets/") ||
    url.pathname === "/fonts/patrick-hand-latin.woff2" ||
    url.pathname.startsWith("/icon") ||
    ["/manifest.webmanifest", "/manifest-es.webmanifest"].includes(url.pathname)
  )
    event.respondWith(
      (async () => {
        const cached = await caches.match(event.request);
        if (cached) return cached;
        const response = await fetch(event.request);
        if (response.ok) {
          const cache = await caches.open(CACHE);
          await cache.put(event.request, response.clone());
        }
        return response;
      })(),
    );
});
// Build only same-origin log links. The tag also supports older notifications.
function notificationUrl(data = {}, tag) {
  if (!data || typeof data !== "object") data = {};
  let linked;
  try {
    const supplied = new URL(data.url || "/", self.location.origin);
    if (supplied.origin === self.location.origin)
      linked = supplied.searchParams.get("entry");
  } catch {}
  const id = [data.entryId, tag, linked].find(
    (value) =>
      typeof value === "string" &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        value,
      ),
  );
  return new URL(
    id ? `/?page=feed&entry=${encodeURIComponent(id)}` : "/?page=feed",
    self.location.origin,
  ).href;
}
self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data?.json() || {};
  } catch {}
  event.waitUntil(
    self.registration.showNotification(
      data.title ||
        (navigator.language.startsWith("es") ? "Tu círculo" : "Circle update"),
      {
        body:
          data.body ||
          (navigator.language.startsWith("es")
            ? "Hay novedades en tu círculo."
            : "There’s something new in your circle."),
        icon: "/icon-192.png",
        badge: "/icon-notification-badge.png",
        tag: data.tag || "circle-update",
        data: {
          url: notificationUrl(data, data.tag),
          entryId: data.entryId || data.tag,
        },
        lang: data.language === "es" ? "es" : "en",
      },
    ),
  );
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    (async () => {
      const url = notificationUrl(
        event.notification.data,
        event.notification.tag,
      );
      const windows = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      for (const client of windows) {
        if (new URL(client.url).origin === self.location.origin) {
          try {
            const navigated = await client.navigate(url);
            if (navigated) {
              await navigated.focus();
              return;
            }
          } catch {
            /* Try another window or launch the app below. */
          }
        }
      }
      await self.clients.openWindow(url);
    })(),
  );
});
