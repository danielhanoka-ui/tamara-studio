/**
 * GET /admin/sw.js: the admin's service worker. Served from a route (not from /public) only so it can send
 * `Service-Worker-Allowed: /admin`; a worker file at /admin/sw.js would otherwise be limited to "/admin/",
 * which does not cover the "/admin" start page itself.
 *
 * What it does:
 * - admin pages: network first, the last good copy when offline (the data itself comes from Firestore's
 *   own offline cache in the page);
 * - built assets under /_next/static and the app icons: cache first (their names change on every build);
 * - everything else, including /api and Firebase traffic, goes straight to the network;
 * - Web Push (`push` and `notificationclick`): displays RTL Hebrew notifications in the installed PWA on
 *   iOS/Android and opens or focuses the target `/admin/...` screen on tap.
 *
 * Push payload: this is not Firebase's own messaging worker, so FCM hands it the raw message as JSON:
 * `{ notification: { title, body, tag, ... }, data: { url, tag, inquiryCode }, fcmOptions: { link } }`, built by
 * src/features/notifications/push.ts. `data.url` is the relative admin path; `fcmOptions.link` (absolute) is the
 * fallback. The admin registers this worker (AdminShell) and passes its registration to FCM's getToken
 * (src/features/admin/notifications.ts).
 */
const VERSION = "tm-admin-v2";

const source = `
const CACHE = ${JSON.stringify(VERSION)};
const OFFLINE_HTML = '<!doctype html><html lang="he" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>אין רשת</title><body style="font-family:system-ui;background:#fef7f6;color:#391012;padding:48px 16px;text-align:center"><h1>אין רשת כרגע</h1><p>המסך הזה עוד לא נשמר בטלפון. כשהרשת תחזור הוא ייפתח.</p><p><a href="/admin" style="color:#571e32">למסך היום</a></p></body></html>';

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(["/admin/manifest.webmanifest", "/admin/icons/icon-192.png"])).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith("tm-admin-") && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === "navigate" && url.pathname.startsWith("/admin") && !url.pathname.startsWith("/admin/login")) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok && !res.redirected) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(url.pathname, copy));
          }
          return res;
        })
        .catch(async () => (await caches.match(url.pathname)) || (await caches.match("/admin")) || new Response(OFFLINE_HTML, { headers: { "content-type": "text/html; charset=utf-8" } })),
    );
    return;
  }

  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/admin/icons/") || url.pathname === "/admin/manifest.webmanifest") {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(CACHE).then((c) => c.put(req, copy));
            }
            return res;
          }),
      ),
    );
  }
});

function safeAdminUrl(raw) {
  if (typeof raw !== "string") return "/admin";
  const trimmed = raw.trim();
  if (trimmed.startsWith("/admin") && !trimmed.startsWith("//")) return trimmed;
  try {
    const parsed = new URL(trimmed, self.location.origin);
    if (parsed.origin === self.location.origin && parsed.pathname.startsWith("/admin")) {
      return parsed.pathname + parsed.search + parsed.hash;
    }
  } catch {
    // fall through to /admin
  }
  return "/admin";
}

self.addEventListener("push", (event) => {
  let payload = {};
  if (event.data) {
    try {
      payload = event.data.json() || {};
    } catch {
      try {
        payload = { body: event.data.text() };
      } catch {
        payload = {};
      }
    }
  }

  const notif = payload.notification && typeof payload.notification === "object" ? payload.notification : {};
  const data = payload.data && typeof payload.data === "object" ? payload.data : {};
  const title = notif.title || payload.title || "תמרה · התראה חדשה";
  const body = notif.body || payload.body || "";
  const url = safeAdminUrl(data.url || payload.url || (payload.fcmOptions && payload.fcmOptions.link));
  const tag = data.tag || notif.tag || payload.tag || undefined;
  const inquiryCode = data.inquiryCode || payload.inquiryCode || undefined;

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: "/admin/icons/icon-192.png",
      badge: "/admin/icons/icon-192.png",
      dir: "rtl",
      lang: "he",
      ...(tag ? { tag } : {}),
      data: { url, ...(inquiryCode ? { inquiryCode } : {}) },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetPath = safeAdminUrl(event.notification.data && event.notification.data.url);
  const targetUrl = new URL(targetPath, self.location.origin).href;

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      const admin = clients.find((client) => {
        try {
          const clientUrl = new URL(client.url);
          return clientUrl.origin === self.location.origin && clientUrl.pathname.startsWith("/admin");
        } catch {
          return false;
        }
      });
      if (!admin) return self.clients.openWindow(targetUrl);
      // Focus first, while the tap still counts as a user gesture, then move that window to the target screen.
      // navigate() rejects for a window this worker does not control yet: open a new one instead.
      return Promise.resolve(typeof admin.focus === "function" ? admin.focus() : admin)
        .then((focused) => {
          const c = focused || admin;
          if (c.url === targetUrl || typeof c.navigate !== "function") return c;
          return c.navigate(targetUrl).then((navigated) => navigated || c);
        })
        .catch(() => self.clients.openWindow(targetUrl));
    }),
  );
});
`;

export function GET() {
  return new Response(source, {
    headers: {
      "content-type": "text/javascript; charset=utf-8",
      "cache-control": "no-cache",
      "service-worker-allowed": "/admin",
    },
  });
}
