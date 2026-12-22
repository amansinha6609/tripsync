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
        // A new version of a file replaces the old one: same name, other code. Everything else stays, also the lists that index.html does not name.
        const name = url => url.replace(/-[\w-]{8}([.]\w+)$/, '$1')
        if (!page) for (const old of await cache.keys()) if (old.url !== url && name(old.url) === name(url)) await cache.delete(old)
      }
      return fresh
    } catch (error) {
      const copy = await cache.match(key)
      if (copy) return copy
      throw error
    }
  })())
})

// Phone notifications, sent by supabase/functions/push.
addEventListener('push', e => {
  const { text = 'Something new on TripSync', trip, kind } = e.data?.json() ?? {}
  e.waitUntil(registration.showNotification('TripSync', { body: text, icon: 'icon-192.png', badge: 'icon-192.png', tag: trip ? `${kind}-${trip}` : undefined, data: trip ? `#/trip/${trip}` : '#/alerts' }))
})
addEventListener('notificationclick', e => {
  e.notification.close()
  const url = registration.scope + e.notification.data
  e.waitUntil((async () => {
    const [open] = await clients.matchAll({ type: 'window', includeUncontrolled: true })
    if (!open) return clients.openWindow(url)
    await open.focus()
    await open.navigate(url).catch(() => clients.openWindow(url))
  })())
})
