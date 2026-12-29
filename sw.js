// 離線快取。每次發布都會換版本，整組檔案一起更新，不會新舊混用。
// 這裡只管程式檔案。訓練紀錄在 localStorage，更新不會動到。
const VERSION = '3f01dfbe698d';
const FILES = ["./", "data.js", "body.js", "fx.js", "app.js", "style.css", "web.js", "manifest.webmanifest", "apple-touch-icon.png", "icon-192.png", "icon-512.png"];
const PREFIX = 'gymlog-app-', CACHE = PREFIX + VERSION;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith(PREFIX) && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  const home = new URL('./', location).pathname, key = e.request.mode === 'navigate' && (url.pathname === home || url.pathname === home + 'index.html') ? './' : e.request;
  e.respondWith(caches.open(CACHE).then(c => c.match(key)).then(r => r || fetch(e.request)));
});
