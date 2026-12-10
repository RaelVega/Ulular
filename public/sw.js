/* Service worker del panel de Ulular: recibe los avisos push. */
self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  let payload = {
    title: "Ulular Sala de Ensayo",
    body: "Hay novedades en la agenda de reservas.",
    url: "/admin",
    tag: undefined,
  };
  try {
    if (event.data) payload = { ...payload, ...event.data.json() };
  } catch {
    // Usar valores por defecto
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: "/brand/favicon-light-lines.png",
      badge: "/brand/favicon-light-lines.png",
      tag: payload.tag,
      renotify: Boolean(payload.tag),
      data: { url: payload.url || "/admin" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(
    (event.notification.data && event.notification.data.url) || "/admin",
    self.location.origin,
  ).href;
  event.waitUntil(
    (async () => {
      // Si el panel ya está abierto, reutilizar esa pestaña.
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const client of windows) {
        if (client.url.startsWith(self.location.origin + "/admin") && "focus" in client) {
          await client.focus();
          if ("navigate" in client) await client.navigate(target).catch(() => {});
          return;
        }
      }
      await self.clients.openWindow(target);
    })(),
  );
});
