/* Service worker: keeps the app loading if the Wi-Fi blips, and receives
   photos/videos shared from other Android apps (share target). */
var CACHE = 'rd-v3';
var SHELL = ['./', 'index.html', 'post.html', 'style.css', 'config.js', 'shared.js', 'bible.js', 'app.js', 'post.js', 'icon.svg', 'manifest.webmanifest'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(SHELL); }).catch(function () { }));
  self.skipWaiting();
});
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });

self.addEventListener('fetch', function (e) {
  var url = new URL(e.request.url);
  // Share target: a photo/video or link shared from another app.
  if (e.request.method === 'POST' && url.pathname.endsWith('/share-target')) {
    e.respondWith((async function () {
      var form = await e.request.formData();
      var file = form.get('media'), params = new URLSearchParams();
      ['title', 'text', 'url'].forEach(function (k) { var v = form.get(k); if (v) params.set(k, v); });
      if (file && file.size) {
        var c = await caches.open('rd-share');
        await c.put('shared-file', new Response(file, { headers: { 'Content-Type': file.type, 'X-Name': encodeURIComponent(file.name || 'shared') } }));
        params.set('share', 'file');
      }
      return Response.redirect('post.html?' + params.toString(), 303);
    })());
    return;
  }
  // Same-origin files: network first, fall back to cache when offline.
  if (e.request.method === 'GET' && url.origin === location.origin) {
    e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(function (r) {
      var copy = r.clone(); caches.open(CACHE).then(function (c) { c.put(e.request, copy); }); return r;
    }).catch(function () { return caches.match(e.request, { ignoreSearch: true }); }));
  }
});
