// Keeps a copy of the app on the phone, so it opens fast and still opens with no internet. Trips always come fresh from the server.
const CACHE = 'tripsync-1'
addEventListener('install', () => skipWaiting())
addEventListener('activate', e => e.waitUntil(clients.claim()))
addEventListener('fetch', e => {
  const { method, mode, url } = e.request
  const page = mode === 'navigate' && url.split(/[?#]|index\.html/)[0] === registration.scope // not privacy.html or terms.html, which would replace the saved app
  if (method !== 'GET' || !url.startsWith(registration.scope) || !(page || url.includes('/assets/'))) return
  e.respondWith((async () => {
    const cache = await caches.open(CACHE)
    const key = page ? registration.scope : url
    if (!page) { const copy = await cache.match(key); if (copy) return copy } // a changed file always gets a new name
    try {
      const fresh = await fetch(e.request)
      if (fresh.ok) {
        await cache.put(key, fresh.clone())
        if (page) { // forget files the new version no longer uses
          const html = await fresh.clone().text()
          for (const old of await cache.keys()) if (old.url.includes('/assets/') && !html.includes(old.url.split('/').pop())) await cache.delete(old)
        }
      }
      return fresh
    } catch (error) {
      const copy = await cache.match(key)
      if (copy) return copy
      throw error
    }
  })())
})
