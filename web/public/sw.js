// Shows price alerts. It keeps no data and doesn't touch any pages.
self.addEventListener("push", (event) => {
  let message = {};
  try { message = event.data.json(); } catch { /* an empty message still has to show something */ }
  event.waitUntil(self.registration.showNotification(message.title || "White Lotus", { body: message.body || "Open the site for details.", icon: "/apple-icon", tag: message.tag, data: { href: message.href } }));
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const wanted = new URL(event.notification.data?.href || "/alerts", self.location.origin);
  const url = wanted.origin === self.location.origin ? wanted.href : self.location.origin;
  event.waitUntil(self.clients.matchAll({ type: "window" }).then(async (open) => {
    const [page] = open;
    if (page) { await page.focus(); return page.navigate(url).catch(() => self.clients.openWindow(url)); }
    return self.clients.openWindow(url);
  }));
});
