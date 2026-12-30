import { useState, type FormEvent, type ReactNode } from 'react'
import { fechaCorta } from '../../supabase/functions/_shared/fechas.ts'
import type { Cambio, Color, Pendiente, Prioridad } from '../../supabase/functions/_shared/tipos.ts'
import { validarPendiente } from '../../supabase/functions/_shared/validar.ts'
import { CampoProyecto, resolverProyecto, type ValorProyecto } from '../componentes/CampoProyecto.tsx'
import { Desplegable } from '../componentes/Desplegable.tsx'
import { Icono, type NombreIcono, Palomita } from '../componentes/Icono.tsx'
import { CampoFecha } from '../componentes/CampoFecha.tsx'
import { Ventana } from '../componentes/Ventana.tsx'
import { explicar } from '../datos/errores.ts'
import { pintura } from '../lib/color.ts'
import { useApp } from '../lib/contexto.ts'
import { cuando, ordenPendientes } from '../lib/horas.ts'

/** Proyecto, fecha y prioridad en una línea. */
export function detallePendiente(p: Pendiente, proyecto: string | undefined, hoy: string) {
  const c = p.fecha_limite && !p.hecho ? cuando(p.fecha_limite, hoy) : null
  return [proyecto, p.fecha_limite && (c === 'atrasado' ? `Atrasado (${fechaCorta(p.fecha_limite)})` : c ?? fechaCorta(p.fecha_limite)), p.prioridad && `Prioridad ${p.prioridad}`].filter(Boolean).join(' · ')
}

export function useMarcar() {
  const { intentar, anotar, avisar } = useApp()
  return async (p: Pendiente) => {
    const ok = await intentar([{ tabla: 'pendientes', antes: p, despues: { ...p, hecho: !p.hecho } }])
    if (ok && !p.hecho) avisar({ mensaje: '¡Listo! ¿Lo anotamos?', accion: 'Pasarlo a la bitácora', alTocar: () => anotar({ espacio: p.espacio, titulo: p.texto, proyecto_id: p.proyecto_id }) })
  }
}

export function FilaPendiente({ p, children }: { p: Pendiente; children?: ReactNode }) {
  const { datos, hoy, verPendiente } = useApp(), marcar = useMarcar()
  const pr = datos.proyectos.find((x) => x.id === p.proyecto_id), detalle = detallePendiente(p, pr?.nombre, hoy)
  return (
    <li className={p.hecho ? 'hecho' : undefined}>
      <button className="marca" role="checkbox" aria-checked={p.hecho} aria-label={`Marcar como listo: ${p.texto}`} onClick={() => void marcar(p)}><span>{p.hecho && <Palomita t={24} />}</span></button>
      <button className="pendiente-texto" onClick={() => verPendiente(p.id)} aria-label={`Editar: ${p.texto}${detalle ? `, ${detalle}` : ''}`}>
        <span>{p.texto}</span>{detalle && <span className="chico">{pr && <i className={`punto mini-punto c-${pr.color}`} style={pintura(pr.color)} aria-hidden="true" />}{detalle}</span>}
      </button>
      {children}
    </li>
  )
}

function Rapido({ alAgregar }: { alAgregar?: () => void }) {
  const { datos, espacio, guardar } = useApp()
  const [texto, setTexto] = useState(''), [error, setError] = useState('')
  async function agregar(e: FormEvent) {
    e.preventDefault()
    try {
      const p = validarPendiente({ espacio, id: crypto.randomUUID(), texto, proyecto_id: null, fecha_limite: null, prioridad: null, hecho: false, creado: new Date().toISOString() }, datos)
      await guardar([{ tabla: 'pendientes', antes: null, despues: p }])
      setTexto(''); setError(''); alAgregar?.()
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

/** Los totales como mosaicos que filtran, y una sola lista repartida según para cuándo es cada cosa. */
export function TableroPendientes() {
  const { datos, hoy } = useApp()
  const [ver, setVer] = useState<string | null>(null)
  const l = [...datos.pendientes].sort(ordenPendientes), f = l.filter((p) => !p.hecho)
  const grupos: { t: string; i: NombreIcono; c: Color; l: Pendiente[]; v: string }[] = [
    { t: 'Para hoy', i: 'campana', c: 'naranja', l: f.filter((p) => p.fecha_limite && p.fecha_limite <= hoy), v: 'Nada para hoy ni atrasado.' },
    { t: 'Con fecha', i: 'calendario', c: 'ocre', l: f.filter((p) => p.fecha_limite && p.fecha_limite > hoy), v: 'Tocá un pendiente y ponele fecha límite para verlo aquí.' },
    { t: 'Sin fecha', i: 'pendientes', c: 'baya', l: f.filter((p) => !p.fecha_limite), v: 'Todo tiene fecha.' },
    { t: 'Listos', i: 'listo', c: 'oliva', l: l.filter((p) => p.hecho), v: 'Lo que marqués como listo aparece aquí.' },
  ]
  // Sin filtro se ve todo lo que falta; los listos solo salen al tocar su mosaico.
  const visibles = ver ? grupos.filter((g) => g.t === ver) : grupos.slice(0, 3).filter((g) => g.l.length)
  return (
    <div className="tablero">
      <div className="mosaicos" role="group" aria-label="Filtrar pendientes">
        {grupos.map((g) => (
          <button key={g.t} className={`mosaico ${!ver || ver === g.t ? `c-${g.c}` : ''}`} aria-pressed={ver === g.t} aria-label={`${g.t}: ${g.l.length}`} onClick={() => setVer(ver === g.t ? null : g.t)}>
            <span className={`mosaico-icono t-${g.c}`}><Icono nombre={g.i} t={30} /></span><span className="numero">{g.l.length}</span><b>{g.t}</b>
          </button>
        ))}
      </div>
      <div className="hoja-blanca tablero-lista">
        <Rapido alAgregar={() => setVer(null)} />
        {!visibles.length && <p className="vacio">{l.length ? 'No te queda nada pendiente.' : 'No hay pendientes. Escribí arriba lo que tengás que hacer.'}</p>}
        {visibles.map((g) => (
          <section key={g.t} aria-label={g.t}>
            <div className="grupo-cabeza"><h2>{g.t}</h2>{ver && <button className="enlace" onClick={() => setVer(null)}>Ver todos</button>}</div>
            {g.l.length ? <ul className="lista-pend">{g.l.slice(0, ver === 'Listos' ? 50 : undefined).map((p) => <FilaPendiente key={p.id} p={p} />)}</ul> : <p className="vacio">{g.v}</p>}
          </section>
        ))}
      </div>
    </div>
  )
}

export function FormPendiente({ pendiente: p, alCerrar }: { pendiente: Pendiente; alCerrar: () => void }) {
  const { datos, hoy, guardar, intentar, avisar } = useApp()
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
    <Ventana titulo="Editar pendiente" alCerrar={() => { if (error) alCerrar(); else void guardarTodo() }} limpia>
      <form className="ventana sin-margen" noValidate onSubmit={(e) => { e.preventDefault(); void guardarTodo() }}>
        <div className="form-texto"><input className="form-titulo" aria-label="Pendiente" placeholder="¿Qué tenés que hacer?" data-foco maxLength={200} value={v.texto} onChange={(e) => { setV({ ...v, texto: e.target.value }); setError('') }} /></div>
        <div className="casillas">
          <CampoProyecto clase="casilla" oculta valor={proyecto} alCambiar={(x) => { setProyecto(x); setError('') }} />
          <div className="casilla"><Desplegable etiqueta="Prioridad" valor={v.prioridad} alCambiar={(x) => setV({ ...v, prioridad: x as Prioridad | '' })} opciones={[['', 'Sin prioridad'], ['alta', 'Prioridad alta'], ['media', 'Prioridad media'], ['baja', 'Prioridad baja']].map(([valor, nombre]) => ({ valor, nombre, icono: 'estrella' as const }))} /></div>
          <CampoFecha etiqueta="Fecha límite" vacia="Sin fecha" hoy={hoy} valor={v.fecha_limite} alCambiar={(f) => { setV({ ...v, fecha_limite: f }); setError('') }} />
          {!p.hecho && <button type="button" className="casilla" disabled={ocupado || !!datos.cronometro} title={datos.cronometro ? 'Ya hay un cronómetro andando' : undefined} onClick={empezar}><Icono nombre="empezar" t={20} /><span>Empezar ahora</span></button>}
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="pie">
          <button className="boton" disabled={ocupado}>Guardar</button>
          <button type="button" className="enlace derecha" onClick={async () => { if (await intentar([{ tabla: 'pendientes', antes: p, despues: null }], 'Pendiente eliminado.')) alCerrar() }}>Eliminar</button>
        </div>
      </form>
    </Ventana>
  )
}
