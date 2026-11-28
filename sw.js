/* 오프라인 지원: 네트워크 우선, 실패 시 캐시 (콘텐츠 업데이트가 바로 반영되도록) */
const CACHE = "daily-english-v1";
self.addEventListener("install", function (e) { self.skipWaiting(); });
self.addEventListener("activate", function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener("fetch", function (e) {
  if (e.request.method !== "GET" || !e.request.url.startsWith(self.location.origin)) return;
  e.respondWith(
    // no-cache: 브라우저 HTTP 캐시도 재검증 → 콘텐츠 업데이트가 바로 반영됨
    fetch(e.request.url, { cache: "no-cache" }).then(function (res) {
      const copy = res.clone();
      caches.open(CACHE).then(function (c) { c.put(e.request, copy); });
      return res;
    }).catch(function () { return caches.match(e.request); })
  );
});
