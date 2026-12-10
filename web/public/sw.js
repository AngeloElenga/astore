/* AStore — service worker : application installable, page hors connexion, notifications. */
const VERSION = 'astore-v2'
const STATIC = `${VERSION}-static`
const PAGES = `${VERSION}-pages`
const OFFLINE_URL = '/hors-ligne'
// En développement (?dev=1) : aucun cache des fichiers de l'application, pour ne jamais servir une vieille version
const DEV = new URL(self.location.href).searchParams.get('dev') === '1'

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(PAGES)
      .then((cache) => cache.addAll([OFFLINE_URL, '/icons/icon-192.png', '/icons/icon-512.png']))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return

  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  // Jamais de cache pour les données (commandes, paiements, compte) ni le temps réel
  if (url.pathname.startsWith('/bff') || url.pathname.startsWith('/api') || url.pathname.startsWith('/storage')) return

  // Pages : toujours le réseau ; sans connexion, la dernière version vue, sinon la page « hors connexion »
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (!DEV && response.ok) {
            const copy = response.clone()
            caches.open(PAGES).then((cache) => cache.put(request, copy))
          }
          return response
        })
        .catch(async () => (await caches.match(request)) || (await caches.match(OFFLINE_URL))),
    )
    return
  }

  // Fichiers de l'application (versionnés par Next) et icônes : depuis le cache, puis le réseau
  if (!DEV && (url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/icons/'))) {
    event.respondWith(
      caches.match(request).then((cached) => cached || fetch(request).then((response) => {
        if (response.ok) {
          const copy = response.clone()
          caches.open(STATIC).then((cache) => cache.put(request, copy))
        }
        return response
      })),
    )
  }
})

// Clic sur une notification : ouvre (ou ramène) l'application sur la bonne page
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const target = (event.notification.data && event.notification.data.url) || '/'
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      for (const client of windows) {
        if ('focus' in client) {
          client.navigate(target).catch(() => null)
          return client.focus()
        }
      }
      return self.clients.openWindow(target)
    }),
  )
})

// Notifications poussées par le serveur (Firebase Cloud Messaging), même application fermée
self.addEventListener('push', (event) => {
  let payload = {}
  try { payload = event.data ? event.data.json() : {} } catch { payload = { notification: { title: 'AStore', body: event.data && event.data.text() } } }

  const n = payload.notification || {}
  const data = payload.data || {}
  const title = n.title || payload.title || 'AStore'
  const body = n.body || payload.body || ''

  event.waitUntil(self.registration.showNotification(title, {
    body,
    icon: '/icons/icon-192.png',
    badge: '/icons/maskable-192.png',
    // Même étiquette que l'alerte affichée par la page : jamais deux fois la même notification
    tag: data.notificationId ? `astore-${data.notificationId}` : undefined,
    renotify: true,
    vibrate: [200, 100, 200],
    data: { url: data.url || payload.url || '/notifications' },
  }))
})
