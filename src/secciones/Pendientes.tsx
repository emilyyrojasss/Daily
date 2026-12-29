import { useState, type FormEvent } from 'react'
import { fechaCorta } from '../../supabase/functions/_shared/fechas.ts'
import type { Cambio, Pendiente, Prioridad } from '../../supabase/functions/_shared/tipos.ts'
import { validarPendiente } from '../../supabase/functions/_shared/validar.ts'
import { CampoProyecto, resolverProyecto, type ValorProyecto } from '../componentes/CampoProyecto.tsx'
import { Ventana } from '../componentes/Ventana.tsx'
import { explicar } from '../datos/errores.ts'
import { useApp } from '../lib/contexto.ts'
import { cuando, ordenPendientes } from '../lib/horas.ts'

export function FilaPendiente({ p }: { p: Pendiente }) {
  const { datos, hoy, intentar, verPendiente, anotar, avisar } = useApp()
  const pr = datos.proyectos.find((x) => x.id === p.proyecto_id), c = p.fecha_limite && !p.hecho ? cuando(p.fecha_limite, hoy) : null
  const detalle = [pr?.nombre, p.fecha_limite && (c === 'atrasado' ? `Atrasado (${fechaCorta(p.fecha_limite)})` : c ?? fechaCorta(p.fecha_limite)), p.prioridad && `Prioridad ${p.prioridad}`].filter(Boolean).join(' · ')
  async function marcar() {
    const ok = await intentar([{ tabla: 'pendientes', antes: p, despues: { ...p, hecho: !p.hecho } }])
    if (ok && !p.hecho) avisar({ mensaje: '¡Listo! ¿Lo anotamos?', accion: 'Pasarlo a la bitácora', alTocar: () => anotar({ espacio: p.espacio, titulo: p.texto, proyecto_id: p.proyecto_id }) })
  }
  return (
    <li className={p.hecho ? 'hecho' : undefined}>
      <button className="marca" role="checkbox" aria-checked={p.hecho} aria-label={`Marcar como listo: ${p.texto}`} onClick={marcar}><span>{p.hecho ? '✓' : ''}</span></button>
      <button className="pendiente-texto" onClick={() => verPendiente(p.id)} aria-label={`Editar: ${p.texto}${detalle ? `, ${detalle}` : ''}`}>
        <span>{p.texto}</span>{detalle && <span className="chico">{pr && <i className={`punto mini-punto c-${pr.color}`} aria-hidden="true" />}{detalle}</span>}
      </button>
    </li>
  )
}

function Rapido() {
  const { datos, espacio, guardar } = useApp()
  const [texto, setTexto] = useState(''), [error, setError] = useState('')
  async function agregar(e: FormEvent) {
    e.preventDefault()
    try {
      const p = validarPendiente({ espacio, id: crypto.randomUUID(), texto, proyecto_id: null, fecha_limite: null, prioridad: null, hecho: false, creado: new Date().toISOString() }, datos)
      await guardar([{ tabla: 'pendientes', antes: null, despues: p }])
      setTexto(''); setError('')
    } catch (x) { setError(explicar(x)) }
  }
  return (
    <>
      <form className="rapido" onSubmit={agregar}>
        <label className="solo-lector" htmlFor="pendiente-nuevo">Nuevo pendiente</label>
        <input id="pendiente-nuevo" maxLength={200} placeholder="Agregar un pendiente" value={texto} onChange={(e) => { setTexto(e.target.value); setError('') }} />
        <button className="boton redondo" aria-label="Agregar pendiente">+</button>
      </form>
      {error && <p className="error" role="alert">{error}</p>}
    </>
  )
}

export function Pendientes() {
  const { datos } = useApp()
  const [verHechos, setVerHechos] = useState(false)
  const lista = [...datos.pendientes].sort(ordenPendientes)
  const faltan = lista.filter((p) => !p.hecho), hechos = lista.filter((p) => p.hecho)
  return (
    <section className="panel pendientes" aria-labelledby="t-pendientes">
      <div className="pendientes-cabeza"><h2 id="t-pendientes">Pendientes</h2><span className="numero" aria-label={`Faltan ${faltan.length}`}>{faltan.length}</span></div>
      <Rapido />
      {!faltan.length && <p className="vacio">{hechos.length ? 'No te queda nada pendiente.' : 'No hay pendientes. Escribí arriba lo que tengás que hacer.'}</p>}
      <ul className="lista-pend">{faltan.map((p) => <FilaPendiente key={p.id} p={p} />)}</ul>
      {hechos.length > 0 && <>
        <button className="enlace" aria-expanded={verHechos} onClick={() => setVerHechos(!verHechos)}>{verHechos ? 'Ocultar listos' : `Ver listos (${hechos.length})`}</button>
        {verHechos && <ul className="lista-pend">{hechos.map((p) => <FilaPendiente key={p.id} p={p} />)}</ul>}
      </>}
    </section>
  )
}

/** Tablero: los pendientes repartidos según para cuándo son. */
export function TableroPendientes() {
  const { datos, hoy } = useApp()
  const l = [...datos.pendientes].sort(ordenPendientes), f = l.filter((p) => !p.hecho)
  const columnas = [
    { t: 'Para hoy', c: 'naranja', l: f.filter((p) => p.fecha_limite && p.fecha_limite <= hoy), v: 'Nada para hoy ni atrasado.' },
    { t: 'Con fecha', c: 'ocre', l: f.filter((p) => p.fecha_limite && p.fecha_limite > hoy), v: 'Tocá un pendiente y ponele fecha límite para verlo aquí.' },
    { t: 'Sin fecha', c: 'baya', l: f.filter((p) => !p.fecha_limite), v: 'Todo tiene fecha.' },
    { t: 'Listos', c: 'oliva', l: l.filter((p) => p.hecho).slice(0, 30), v: 'Lo que marqués como listo aparece aquí.' },
  ]
  return (
    <>
      <section className="panel tablero-nuevo" aria-label="Agregar pendiente"><Rapido /></section>
      <div className="tablero">
        {columnas.map((x) => (
          <section key={x.t} className="panel" aria-label={`${x.t}: ${x.l.length}`}>
            <div className={`columna-cabeza b-${x.c}`}><h2>{x.t}</h2><span className="numero">{x.l.length}</span></div>
            {x.l.length ? <ul className="lista-pend">{x.l.map((p) => <FilaPendiente key={p.id} p={p} />)}</ul> : <p className="vacio">{x.v}</p>}
          </section>
        ))}
      </div>
    </>
  )
}

export function FormPendiente({ pendiente: p, alCerrar }: { pendiente: Pendiente; alCerrar: () => void }) {
  const { datos, guardar, intentar, avisar } = useApp()
  const [v, setV] = useState({ texto: p.texto, fecha_limite: p.fecha_limite ?? '', prioridad: (p.prioridad ?? '') as Prioridad | '' })
  const [proyecto, setProyecto] = useState<ValorProyecto>({ id: p.proyecto_id, nuevo: null })
  const [error, setError] = useState(''), [ocupado, setOcupado] = useState(false)

  function armar(): { cambios: Cambio[]; nuevo: Pendiente } {
    const r = resolverProyecto(proyecto, datos, p.espacio)
    const nuevo = validarPendiente({ ...p, texto: v.texto, fecha_limite: v.fecha_limite || null, prioridad: v.prioridad || null, proyecto_id: r.id }, { proyectos: r.proyectos })
    return { nuevo, cambios: [...r.cambios, { tabla: 'pendientes', antes: p, despues: nuevo }] }
  }
  async function correr(f: () => Promise<void>) {
    if (ocupado) return
    setOcupado(true)
    try { await f(); alCerrar() } catch (x) { setError(explicar(x)); setOcupado(false) }
  }
  // Los cambios se guardan al cerrar, para no perder nada. Si algo no es válido, se explica.
  const guardarTodo = () => correr(async () => {
    const { cambios, nuevo } = armar()
    if (JSON.stringify(nuevo) !== JSON.stringify(p) || cambios.length > 1) await guardar(cambios, 'Pendiente guardado.')
  })
  const empezar = () => correr(async () => {
    const { cambios, nuevo } = armar()
    await guardar([...cambios, { tabla: 'cronometro', antes: null, despues: { espacio: p.espacio, titulo: nuevo.texto, proyecto_id: nuevo.proyecto_id, inicio: new Date().toISOString() } }])
    avisar({ mensaje: 'Cronómetro andando.' })
  })
  return (
    <Ventana titulo="Editar pendiente" alCerrar={() => { if (error) alCerrar(); else void guardarTodo() }}>
      <form className="ventana sin-margen" noValidate onSubmit={(e) => { e.preventDefault(); void guardarTodo() }}>
        <label className="campo"><span>Pendiente</span><input autoFocus maxLength={200} value={v.texto} onChange={(e) => { setV({ ...v, texto: e.target.value }); setError('') }} /></label>
        <CampoProyecto valor={proyecto} alCambiar={(x) => { setProyecto(x); setError('') }} />
        <div className="fila">
          <label className="campo"><span>Fecha límite</span><input type="date" value={v.fecha_limite} onChange={(e) => { setV({ ...v, fecha_limite: e.target.value }); setError('') }} /></label>
          <label className="campo"><span>Prioridad</span>
            <select value={v.prioridad} onChange={(e) => setV({ ...v, prioridad: e.target.value as Prioridad | '' })}>
              <option value="">Sin prioridad</option><option value="alta">Alta</option><option value="media">Media</option><option value="baja">Baja</option>
            </select></label>
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="pie">
          <button className="boton" disabled={ocupado}>Guardar</button>
          {!p.hecho && <button type="button" className="boton naranja" disabled={ocupado || !!datos.cronometro} title={datos.cronometro ? 'Ya hay un cronómetro andando' : undefined} onClick={empezar}>Empezar cronómetro</button>}
          <button type="button" className="enlace derecha" onClick={async () => { if (await intentar([{ tabla: 'pendientes', antes: p, despues: null }], 'Pendiente eliminado.')) alCerrar() }}>Eliminar</button>
        </div>
      </form>
    </Ventana>
  )
}
