import { useEffect, useRef, useState, type FormEvent } from 'react'
import { invertir } from '../../supabase/functions/_shared/cambios.ts'
import { fechaCorta } from '../../supabase/functions/_shared/fechas.ts'
import { type Cambio, type Espacio } from '../../supabase/functions/_shared/tipos.ts'
import { Icono } from '../componentes/Icono.tsx'
import { explicar } from '../datos/errores.ts'
import { clave, supabase, url } from '../datos/supabase.ts'
import { useApp } from '../lib/contexto.ts'
import { hayDictado, useDictado } from '../lib/dictado.ts'

interface Mensaje { rol: 'yo' | 'claude'; texto: string; cambios?: Cambio[]; deshecho?: boolean }

function describir(c: Cambio): string {
  const verbo = (m: string, f = m) => (!c.antes ? (c.tabla === 'actividades' ? f : m) : '')
  switch (c.tabla) {
    case 'actividades': { const a = (c.despues ?? c.antes)!; return `${!c.antes ? 'Anotada' : c.despues ? 'Cambiada' : 'Eliminada'}: ${a.titulo} (${fechaCorta(a.fecha)}${a.inicio ? `, ${a.inicio}–${a.fin}` : ''}${a.estado === 'proceso' ? ', en proceso' : ''})` }
    case 'pendientes': { const p = (c.despues ?? c.antes)!; return `Pendiente ${!c.antes ? 'nuevo' : !c.despues ? 'eliminado' : c.despues.hecho && !c.antes.hecho ? 'listo' : 'cambiado'}: ${p.texto}${p.fecha_limite ? ` (${fechaCorta(p.fecha_limite)})` : ''}` }
    case 'proyectos': return `Proyecto ${verbo('nuevo') || 'cambiado'}: ${(c.despues ?? c.antes)!.nombre}`
    default: return 'Cronómetro'
  }
}

const EJEMPLO: Record<Espacio, string> = {
  trabajo: '«De 9 a 12 diseñé los posts de A3Sports y después revisé el front-end de Kiriux hasta las 2».',
  u: '«Estudié para el examen de 6 a 8 y tengo que entregar el ensayo el viernes».',
  personal: '«Fui al gimnasio de 6 a 7 y tengo que pagar la luz mañana».',
}

class Falla extends Error {}

async function preguntar(mensajes: Mensaje[], espacio: Espacio, signal: AbortSignal): Promise<{ texto: string; cambios: Cambio[] }> {
  const { data } = await supabase!.auth.getSession()
  const r = await fetch(`${url}/functions/v1/chat`, {
    method: 'POST', signal,
    headers: { 'Content-Type': 'application/json', apikey: clave!, Authorization: `Bearer ${data.session?.access_token ?? ''}` },
    body: JSON.stringify({ espacio, mensajes: mensajes.slice(-20).map(({ rol, texto }) => ({ rol, texto })) }),
  })
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new Falla(j.error ?? (r.status === 404 ? 'El chat todavía no está desplegado en Supabase (ver README).' : 'No se pudo hablar con Claude. No se guardó nada: probá de nuevo.'))
  return j
}

export function Chat() {
  const { guardar, espacio, esp } = useApp()
  const [abierto, setAbierto] = useState(false), [texto, setTexto] = useState(''), [mensajes, setMensajes] = useState<Mensaje[]>([])
  const [pensando, setPensando] = useState(false), [error, setError] = useState('')
  const { oyendo, dictar, parar, cortar } = useDictado(texto, setTexto, setError)
  const corte = useRef<AbortController | null>(null)
  const lista = useRef<HTMLDivElement>(null), caja = useRef<HTMLTextAreaElement>(null), boton = useRef<HTMLButtonElement>(null)

  useEffect(() => { lista.current?.scrollTo({ top: lista.current.scrollHeight }) }, [mensajes, pensando, abierto])
  useEffect(() => { if (abierto) caja.current?.focus() }, [abierto])
  useEffect(() => () => corte.current?.abort(), [])

  const cerrar = () => { parar(); setAbierto(false); setTimeout(() => boton.current?.focus()) }

  async function enviar(e?: FormEvent, t = texto) {
    e?.preventDefault()
    const dicho = t.trim()
    if (!dicho || pensando) return
    cortar()
    const nuevos: Mensaje[] = [...mensajes, { rol: 'yo', texto: dicho }]
    const devolver = () => { setMensajes(mensajes); setTexto((t) => (t.trim() ? `${dicho} ${t}` : dicho)) }
    setMensajes(nuevos); setTexto(''); setError('')
    const c = new AbortController()
    corte.current = c
    setPensando(true)
    try {
      const r = await preguntar(nuevos, espacio, c.signal)
      if (c.signal.aborted) throw new DOMException('', 'AbortError')
      await guardar(r.cambios)
      setMensajes([...nuevos, { rol: 'claude', texto: r.texto, cambios: r.cambios }])
    } catch (x) {
      devolver() // lo escrito vuelve al campo
      if (!c.signal.aborted) setError(x instanceof Falla ? x.message : explicar(x))
    } finally { setPensando(false); corte.current = null }
  }

  async function deshacer(i: number) {
    try {
      await guardar(invertir(mensajes[i].cambios!), 'Quedó como antes.', false)
      setMensajes((l) => l.map((m, j) => (j === i ? { ...m, deshecho: true } : m)))
      setError('')
    } catch (x) { setError(explicar(x)) }
  }

  if (!abierto) return <button ref={boton} className="boton baya chat-boton" title="Contale a Claude" aria-label="Contale a Claude" onClick={() => setAbierto(true)}><Icono nombre="chat" t={26} /></button>
  return (
    <section className="chat" role="dialog" aria-label="Contale a Claude" onKeyDown={(e) => { if (e.key === 'Escape') cerrar() }}>
      <div className="chat-cabeza c-baya"><h2>Contale a Claude</h2><button className="enlace blanco boton redondo baya" aria-label="Cerrar chat" onClick={cerrar}>✕</button></div>
      <div className="chat-lista" ref={lista} aria-live="polite" tabIndex={0} role="log" aria-label="Conversación">
        {!mensajes.length && <p>{supabase ? `Contame qué hiciste hoy y lo anoto en ${esp.nombre}. Por ejemplo: ${EJEMPLO[espacio] ?? EJEMPLO.trabajo}` : 'El chat necesita Supabase y una clave de la API de Claude. Seguí los pasos del README para activarlo.'}</p>}
        {mensajes.map((m, i) => (
          <div key={i} style={{ display: 'contents' }}>
            <p className={`globo ${m.rol}`}><span className="solo-lector">{m.rol === 'yo' ? 'Vos: ' : 'Claude: '}</span>{m.texto}</p>
            {!!m.cambios?.length && (
              <div className="chat-cambios">
                <ul>{m.cambios.map((c, j) => <li key={j}>{describir(c)}</li>)}</ul>
                {m.deshecho ? <b>Deshecho</b> : <button className="enlace" onClick={() => deshacer(i)}>{m.cambios.length > 1 ? 'Deshacer todo' : 'Deshacer'}</button>}
              </div>
            )}
          </div>
        ))}
        {pensando && <p className="globo claude" role="status">Pensando…</p>}
      </div>
      <form className="chat-pie" onSubmit={enviar}>
        {error && <p className="error" role="alert">{error}</p>}
        <label><span className="solo-lector">Mensaje</span>
          <textarea ref={caja} rows={1} maxLength={10000} disabled={!supabase} placeholder={oyendo ? 'Te escucho…' : 'Contame qué hiciste'} value={texto} onChange={(e) => setTexto(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void enviar() } }} /></label>
        {hayDictado && <button type="button" className={`boton redondo ${oyendo ? 'naranja' : 'borde'}`} disabled={!supabase || pensando} aria-pressed={oyendo} aria-label={oyendo ? 'Dejar de dictar' : 'Dictar'} onClick={dictar}>
          <svg width="18" height="22" viewBox="0 0 18 22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><rect x="6" y="1" width="6" height="12" rx="3" /><path d="M2 10a7 7 0 0 0 14 0M9 17v4" /></svg>
        </button>}
        {/* Las llaves evitan que React reutilice el botón y el clic en «Detener» termine enviando. */}
        {pensando ? <button key="detener" type="button" className="boton naranja" onClick={(e) => { e.preventDefault(); corte.current?.abort(); caja.current?.focus() }}>Detener</button> : <button key="enviar" className="boton" disabled={!supabase || !texto.trim()}>Enviar</button>}
      </form>
    </section>
  )
}
