// Guarda la app (no tus datos) para que abra rápido y también sin cobertura.
var N = 'mis-gastos-12';
self.addEventListener('install', function () {
  self.skipWaiting();
});
self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches
      .keys()
      .then(function (k) {
        return Promise.all(
          k
            .filter(function (x) {
              return x !== N;
            })
            .map(function (x) {
              return caches.delete(x);
            }),
        );
      })
      .then(function () {
        return self.clients.claim();
      }),
  );
});
self.addEventListener('fetch', function (e) {
  var u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then(function (r) {
        if (r.ok) {
          var c = r.clone();
          e.waitUntil(
            caches.open(N).then(function (x) {
              return x.put(e.request, c);
            }),
          );
        }
        return r;
      })
      .catch(function () {
        return caches.match(e.request).then(function (r) {
          return r || Response.error();
        });
      }),
  );
});
