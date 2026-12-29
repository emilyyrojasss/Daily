import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from 'workbox-precaching'
import { NavigationRoute, registerRoute } from 'workbox-routing'

declare const self: ServiceWorkerGlobalScope & { __WB_MANIFEST: { url: string; revision: string | null }[] }

cleanupOutdatedCaches()
precacheAndRoute(self.__WB_MANIFEST)
registerRoute(new NavigationRoute(createHandlerBoundToURL('/index.html')))

// La versión nueva entra cuando la persona toca «Actualizar», para no perder lo que está escribiendo.
self.addEventListener('message', (e) => { if (e.data?.type === 'SKIP_WAITING') void self.skipWaiting() })

self.addEventListener('push', (e) => {
  let d = { titulo: 'My Daily', cuerpo: 'Acordate de anotar tu día.' }
  try { d = { ...d, ...e.data?.json() } } catch { /* se usa el texto de respaldo */ }
  e.waitUntil(self.registration.showNotification(d.titulo, { body: d.cuerpo, icon: '/icono-192.png', tag: 'recordatorio', lang: 'es-CR' }))
})
self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then((l) => (l[0] ? l[0].focus() : self.clients.openWindow('/'))))
})
