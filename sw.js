/* Offline support. Bump VERSION when app files change. Recipe data and photos update by themselves. */
var VERSION = 'v2';
var SHELL = 'shell-' + VERSION, DATA = 'data-v1';
var FILES = ['./', 'index.html', 'style.css', 'app.js', 'nosleep.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png', 'icons/icon.svg', 'icons/favicon-32.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(SHELL).then(function (c) { return c.addAll(FILES); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== SHELL && k !== DATA; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== location.origin) return;
  var isData = /\/data\/recipes\.json$/.test(url.pathname);
  var isPhoto = /\/photos\//.test(url.pathname);
  if (isData || isPhoto) {
    /* network first, fall back to the saved copy when offline */
    e.respondWith(fetch(req).then(function (res) {
      var copy = res.clone(); caches.open(DATA).then(function (c) { c.put(req, copy); }); return res;
    }).catch(function () { return caches.match(req); }));
    return;
  }
  /* app files: saved copy first, refreshed in the background */
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(function (hit) {
    var net = fetch(req).then(function (res) { var copy = res.clone(); caches.open(SHELL).then(function (c) { c.put(req, copy); }); return res; }).catch(function () { return hit; });
    return hit || net;
  }));
});
