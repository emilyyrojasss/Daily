// La llama pg_cron de lunes a viernes a las 5:05 p. m. (ver recordatorio_programado.sql).
import { createClient } from 'npm:@supabase/supabase-js@2.121.0'
import { sendNotification } from 'npm:web-push@4.0.0'
import { fechaDe, sumarDias } from '../_shared/fechas.ts'
import { textoRecordatorio } from '../_shared/recordatorio.ts'

const env = (n: string) => Deno.env.get(n) ?? ''

async function mismoSecreto(a: string, b: string) {
  const h = async (s: string) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))
  const [x, y] = await Promise.all([h(a), h(b)])
  return x.reduce((d, v, i) => d | (v ^ y[i]), 0) === 0
}

Deno.serve(async (req) => {
  const secreto = env('RECORDATORIO_SECRETO')
  if (!secreto || !(await mismoSecreto(req.headers.get('x-secreto') ?? '', secreto))) return new Response('No autorizado', { status: 401 })

  const clave = env('SUPABASE_SERVICE_ROLE_KEY') || JSON.parse(env('SUPABASE_SECRET_KEYS') || '{}').default
  const sb = createClient(env('SUPABASE_URL'), clave, { auth: { persistSession: false } })
  const vapidDetails = { subject: env('VAPID_SUBJECT'), publicKey: env('VAPID_PUBLIC_KEY'), privateKey: env('VAPID_PRIVATE_KEY') }

  const { data: subs, error } = await sb.from('suscripciones').select('endpoint, user_id, p256dh, auth')
  if (error) { console.error(error.message); return new Response('Error', { status: 500 }) }
  const hoy = fechaDe()
  let enviados = 0, fallidos = 0
  for (const persona of new Set(subs.map((s) => s.user_id))) {
    const [a, p] = await Promise.all([
      sb.from('actividades').select('inicio, fin').eq('user_id', persona).eq('fecha', hoy),
      sb.from('pendientes').select('fecha_limite').eq('user_id', persona).eq('hecho', false).lte('fecha_limite', sumarDias(hoy, 1)),
    ])
    if (a.error || p.error) { console.error((a.error ?? p.error)!.message); fallidos++; continue }
    const mensaje = JSON.stringify(textoRecordatorio(hoy, a.data, p.data))
    for (const s of subs.filter((x) => x.user_id === persona)) {
      try {
        await sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, mensaje, { TTL: 4 * 3600, vapidDetails })
        enviados++
      } catch (e) {
        const codigo = (e as { statusCode?: number }).statusCode
        // 404 y 410: esa computadora ya no recibe avisos.
        if (codigo === 404 || codigo === 410) await sb.from('suscripciones').delete().eq('endpoint', s.endpoint)
        else { fallidos++; console.error('No se pudo enviar', codigo ?? e) }
      }
    }
  }
  return new Response(JSON.stringify({ enviados, fallidos }), { headers: { 'Content-Type': 'application/json' } })
})
