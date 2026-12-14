self.addEventListener('install', function () {
  self.skipWaiting()
})
self.addEventListener('activate', function () {
  self.registration.unregister()
  if (self.caches && caches.keys) {
    caches.keys().then(function (keys) {
      keys.forEach(function (key) {
        caches.delete(key)
      })
    })
  }
  self.clients.claim()
})
