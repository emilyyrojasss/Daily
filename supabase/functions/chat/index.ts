import Anthropic from 'npm:@anthropic-ai/sdk@1.25.0'
import { createClient } from 'npm:@supabase/supabase-js@2.121.0'
import { conversar, HERRAMIENTAS, INSTRUCCIONES, type Mensaje, type Respuesta } from '../_shared/chat.ts'
import { type Datos, type Espacio } from '../_shared/tipos.ts'
import { ErrorSimple } from '../_shared/validar.ts'

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' }
const responder = (status: number, cuerpo: unknown) => new Response(JSON.stringify(cuerpo), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })
const MODELO = Deno.env.get('ANTHROPIC_MODEL') || 'claude-opus-5-6'

function leerMensajes(x: unknown): Mensaje[] | null {
  const l = (x as { mensajes?: unknown })?.mensajes
  if (!Array.isArray(l) || !l.length || l.length > 60) return null
  return l.every((m) => m && (m.rol === 'yo' || m.rol === 'claude') && typeof m.texto === 'string' && m.texto.trim() && m.texto.length <= 10000) ? l as Mensaje[] : null
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return responder(405, { error: 'Método no permitido.' })

  // Con la sesión de la persona, RLS deja leer solo lo suyo.
  const auth = req.headers.get('Authorization') ?? ''
  const sb = createClient(Deno.env.get('SUPABASE_URL')!, req.headers.get('apikey') ?? Deno.env.get('SUPABASE_ANON_KEY') ?? '', { global: { headers: { Authorization: auth } }, auth: { persistSession: false } })
  const { data: { user } } = await sb.auth.getUser(auth.replace(/^Bearer /i, ''))
  if (!user) return responder(401, { tipo: 'sesion', error: 'Tu sesión se venció. Volvé a entrar.' })

  const cuerpo = await req.json().catch(() => null)
  const mensajes = leerMensajes(cuerpo), espacio = cuerpo?.espacio as Espacio
  if (!mensajes) return responder(400, { error: 'El mensaje está vacío o es demasiado largo.' })

  if (typeof espacio !== 'string' || !espacio) return responder(400, { error: 'Elegí un espacio y probá de nuevo.' })

  try {
    const [p, a, n, e] = await Promise.all([
      sb.from('proyectos').select('id, espacio, nombre, color, creado').eq('espacio', espacio).order('creado'),
      sb.from('actividades').select('id, espacio, titulo, proyecto_id, fecha, inicio, fin, nota, estado, creado').eq('espacio', espacio).order('fecha', { ascending: false }).order('inicio', { ascending: false }).limit(150),
      sb.from('pendientes').select('id, espacio, texto, proyecto_id, fecha_limite, prioridad, hecho, creado').eq('espacio', espacio).order('hecho').order('creado', { ascending: false }).limit(200),
      sb.from('espacios').select('id, nombre, detalle, icono, color, color_horario, creado').eq('id', espacio),
    ])
    const falla = p.error ?? a.error ?? n.error ?? e.error
    if (falla) throw falla
    if (!e.data!.length) return responder(400, { error: 'Ese espacio ya no existe. Elegí otro y probá de nuevo.' })
    const datos = {
      espacios: e.data, horario: [],
      proyectos: p.data, pendientes: n.data, cronometro: null,
      actividades: a.data!.map((x) => ({ ...x, inicio: x.inicio?.slice(0, 5) ?? null, fin: x.fin?.slice(0, 5) ?? null })),
    } as Datos

    const claude = new Anthropic({ timeout: 100_000, maxRetries: 1 })
    const pedir = async (messages: unknown[]) => await claude.beta.messages.create({
      model: MODELO,
      max_tokens: 16000,
      output_config: { effort: 'medium' },
      cache_control: { type: 'ephemeral' },
      system: INSTRUCCIONES,
      tools: HERRAMIENTAS,
      messages,
      // Si el modelo rechaza un mensaje por error, otro lo retoma en la misma llamada.
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      // deno-lint-ignore no-explicit-any
    } as any, { signal: req.signal }) as unknown as Respuesta

    return responder(200, await conversar({ mensajes, datos, espacio, ahora: new Date(), pedir }))
  } catch (e) {
    if (e instanceof ErrorSimple) return responder(422, { error: e.message })
    if (e instanceof Anthropic.RateLimitError) return responder(429, { tipo: 'limite', error: 'Llegaste al límite de uso de Claude por ahora. Esperá un rato y probá de nuevo.' })
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) { console.error('Clave de Anthropic inválida', e.status); return responder(500, { error: 'La clave de Claude no está bien configurada. Revisala en los secretos de Supabase.' }) }
    if (e instanceof Anthropic.APIError && e.status === 402) return responder(402, { tipo: 'limite', error: 'Se acabó el saldo de la API de Claude. Recargalo en la consola de Anthropic.' })
    if (e instanceof Anthropic.APIError && e.status === 529) return responder(503, { error: 'Claude está muy ocupado en este momento. Probá en unos minutos.' })
    console.error('Error en el chat:', e instanceof Error ? e.message : e)
    return responder(500, { error: 'No se pudo hablar con Claude. No se guardó nada: probá de nuevo.' })
  }
})
