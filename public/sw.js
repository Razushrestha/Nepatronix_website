const CACHE = "nepatronix-app-v5";
const PRECACHE = ["/", "/icons/icon-192.png", "/icons/icon-512.png", "/logo.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)));
      await self.clients.claim();
    })()
  );
});

function bypass(url) {
  const u = new URL(url);
  const path = u.pathname;
  return (
    path.startsWith("/api/") ||
    path.startsWith("/shop") ||
    path.startsWith("/admin") ||
    path.startsWith("/hr") ||
    path.startsWith("/attendance") ||
    u.searchParams.has("_rsc")
  );
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (bypass(url)) return;

  // Network-first for HTML page navigations; cache-first only for static assets
  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE);
        try {
          const response = await fetch(request);
          if (response && response.ok) cache.put(request, response.clone());
          return response;
        } catch {
          return (await cache.match(request)) || (await cache.match("/")) || Response.error();
        }
      })()
    );
    return;
  }

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const cached = await cache.match(request);
      const network = fetch(request)
        .then((response) => {
          if (response && response.ok) cache.put(request, response.clone());
          return response;
        })
        .catch(async () => {
          if (cached) return cached;
          if (request.mode === "navigate") return cache.match("/");
          return Response.error();
        });
      return cached || network;
    })()
  );
});

self.addEventListener("push", (event) => {
  let data = {
    title: "Nepatronix",
    body: "You have a task update",
    url: "/hr/tasks",
    tag: "nepatronix-task",
  };
  try {
    if (event.data) data = { ...data, ...event.data.json() };
  } catch {
    try {
      if (event.data) data.body = event.data.text();
    } catch {
      /* ignore */
    }
  }
  event.waitUntil(
    self.registration.showNotification(data.title || "Nepatronix", {
      body: data.body || "",
      icon: data.icon || "/icons/icon-192.png",
      badge: data.badge || "/icons/icon-192.png",
      data: { url: data.url || "/hr/tasks" },
      tag: data.tag || "nepatronix-task",
      renotify: true,
      vibrate: [80, 40, 80],
      actions: [{ action: "open", title: "Open task" }],
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = event.notification.data?.url || "/hr/tasks";
  event.waitUntil(
    (async () => {
      const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const client of all) {
        if ("focus" in client) {
          await client.focus();
          if ("navigate" in client) await client.navigate(url);
          return;
        }
      }
      await self.clients.openWindow(url);
    })()
  );
});
