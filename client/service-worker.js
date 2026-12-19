// Vite supplies the cache name and the exact asset list at build time.
const cacheName = "notebook-shell-__VERSION__";
const shell = __SHELL__;
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(cacheName)
      .then((cache) =>
        cache.addAll(
          shell.map((path) => new Request(path, { cache: "reload" })),
        ),
      ),
  );
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names
          .filter((n) => n.startsWith("notebook-shell-") && n !== cacheName)
          .map((n) => caches.delete(n)),
      );
      await self.clients.claim();
    })(),
  );
});
self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  const navigate =
    request.mode === "navigate" &&
    [
      "/",
      "/accounts",
      "/payments",
      "/goals",
      "/settings",
      "/budget-planning",
      "/analytics",
    ].includes(url.pathname.replace(/\/$/, "") || "/");
  if (!navigate && !shell.includes(url.pathname)) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(cacheName);
      if (navigate) {
        try {
          const live = await fetch(request);
          if (live.ok) return live;
        } catch {}
        return (await cache.match("/index.html")) || Response.error();
      }
      return (await cache.match(url.pathname)) || fetch(request);
    })(),
  );
});
