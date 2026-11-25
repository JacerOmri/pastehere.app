// PasteHere service worker: installability only.
//
// Intentionally minimal. We do NOT cache navigations/HTML: every page ships a
// per-request CSP nonce embedded in its inline scripts (see proxy.ts), so a
// cached HTML document would carry a stale nonce and every script would be
// rejected under `strict-dynamic`. Static hashed assets under /_next/static are
// already immutable + HTTP-cached by the browser, so a SW cache adds nothing.

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

// No-op pass-through: registering a fetch handler keeps install heuristics
// happy across browsers without us intercepting or caching anything.
self.addEventListener("fetch", () => {});
