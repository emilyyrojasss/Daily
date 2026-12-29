import { supabase } from './supabase.ts'

const publica = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined
export const puedeNotificar = !!supabase && !!publica && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

function bytes(b64: string) {
  const s = atob(b64.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (b64.length % 4)) % 4))
  return Uint8Array.from(s, (c) => c.charCodeAt(0))
}
export async function suscrita() {
  if (!puedeNotificar || Notification.permission !== 'granted') return false
  const r = await navigator.serviceWorker.getRegistration()
  return !!(await r?.pushManager.getSubscription())
}
/** Se llama solo desde un botón. Devuelve un mensaje si no se pudo. */
export async function activar(): Promise<string | null> {
  if ((await Notification.requestPermission()) !== 'granted') return 'El navegador no tiene permiso para avisarte. Activá las notificaciones en la configuración del sitio.'
  const r = await navigator.serviceWorker.ready
  const s = (await r.pushManager.getSubscription()) ?? (await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(publica!) }))
  const { p256dh, auth } = s.toJSON().keys!
  const { error } = await supabase!.from('suscripciones').upsert({ endpoint: s.endpoint, p256dh, auth })
  if (error) { await s.unsubscribe(); return 'No se pudo activar el recordatorio. Probá de nuevo en un momento.' }
  return null
}
export async function desactivar() {
  const s = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription()
  if (!s) return
  await supabase?.from('suscripciones').delete().eq('endpoint', s.endpoint)
  await s.unsubscribe()
}
