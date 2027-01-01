// إشعارات والتطبيق مقفول. بيتحمّل جوه الـ service worker بتاع التطبيق (importScripts في vite.config.ts)
self.addEventListener('push', (event) => {
  let d = {}
  try {
    d = event.data ? event.data.json() : {}
  } catch {}
  event.waitUntil(
    self.registration.showNotification(d.title || 'مُرْتَقٍ · Murtaqi', {
      body: d.body || '',
      tag: d.tag,
      renotify: Boolean(d.tag),
      requireInteraction: d.kind === 'call',
      vibrate: d.kind === 'call' ? [400, 150, 400, 150, 400, 150, 400] : [200, 100, 200],
      icon: '/pwa-192.png',
      badge: '/pwa-192.png',
      lang: d.lang,
      dir: d.lang === 'ar' ? 'rtl' : 'ltr',
      data: { url: d.url || '/' }
    })
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = new URL(event.notification.data?.url || '/', self.location.origin)
  if (url.origin !== self.location.origin) return
  const to = url.pathname + url.search + url.hash
  event.waitUntil(
    (async () => {
      const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      for (const w of wins) {
        try {
          await w.focus()
          const cur = new URL(w.url)
          if (cur.pathname + cur.search + cur.hash !== to) {
            w.postMessage({ type: 'murtaqi-navigate', to })
          }
          return
        } catch {}
      }
      await self.clients.openWindow(url.href)
    })()
  )
})
