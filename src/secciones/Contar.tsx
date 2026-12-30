import { Fragment, useState } from 'react'
import { soloEspacio } from '../../supabase/functions/_shared/cambios.ts'
import { fechaCorta, fechaLarga, mayuscula, minutos } from '../../supabase/functions/_shared/fechas.ts'
import type { Cambio } from '../../supabase/functions/_shared/tipos.ts'
import { ErrorSimple, validarActividad, validarPendiente } from '../../supabase/functions/_shared/validar.ts'
import { Desplegable } from '../componentes/Desplegable.tsx'
import { Icono } from '../componentes/Icono.tsx'
import { Ventana } from '../componentes/Ventana.tsx'
import { explicar } from '../datos/errores.ts'
import { dividir, type Tarea } from '../lib/contar.ts'
import { pintura } from '../lib/color.ts'
import { useApp } from '../lib/contexto.ts'
import { textoHoras } from '../lib/horas.ts'
import { hayDictado, useDictado } from '../lib/dictado.ts'

/** Contar todo de una vez, escrito, pegado o hablado: la app lo divide en tareas y se revisan antes de guardar. No usa ningún servicio de IA. */
export function Contar() {
  const { todo, espacio: actual, hoy, guardar } = useApp()
  const [elegido, setElegido] = useState(''), esp = todo.espacios.find((e) => e.id === (elegido || actual)) ?? todo.espacios[0], espacio = esp.id, datos = soloEspacio(todo, espacio)
  const [repetidas, setRepetidas] = useState<Tarea[]>([])
  const [abierto, setAbierto] = useState(false), [texto, setTexto] = useState(''), [tareas, setTareas] = useState<Tarea[] | null>(null)
  const [error, setError] = useState(''), [ocupado, setOcupado] = useState(false), [abierta, setAbierta] = useState<number | null>(null)
  const suma = (l: Tarea[]) => l.reduce((s, t) => s + (t.tipo === 'actividad' && t.inicio && t.fin && t.fin > t.inicio ? minutos(t.fin) - minutos(t.inicio) : 0), 0)
  // Agrupadas por día, sin perder el número de cada una. Lo pendiente va al final.
  const grupos = new Map<string, number[]>()
  tareas?.forEach((t, i) => { const g = t.tipo === 'pendiente' ? 'Por hacer' : t.fecha ?? hoy; grupos.set(g, [...(grupos.get(g) ?? []), i]) })
  const dias = [...grupos].sort(([a], [b]) => a.localeCompare(b)), nDias = dias.filter(([g]) => g !== 'Por hacer').length
  const supuestas = tareas?.filter((t) => t.supuesto) ?? [], supuesto = datos.proyectos.find((p) => p.id === supuestas[0]?.proyecto_id)
  const sinProyecto = tareas?.filter((t) => !t.proyecto_id).length ?? 0
  const { oyendo, dictar, parar, cortar } = useDictado(texto, setTexto, setError)
  const cambiar = (i: number, x: Partial<Tarea>) => { setTareas((l) => l!.map((t, j) => (j === i ? { ...t, ...x } : t))); setError('') }

  function separar() {
    cortar()
    const l = dividir(texto, hoy, datos.proyectos, (f) => datos.actividades.reduce<string | null>((m, a) => (a.fecha === f && a.fin && (!m || a.fin > m) ? a.fin : m), null))
    setAbierta(null)
    const ya = (t: Tarea) => t.tipo === 'actividad' && todo.actividades.some((a) => a.fecha === t.fecha && (t.inicio && t.fin ? a.inicio === t.inicio && a.fin === t.fin : a.titulo.toLowerCase() === t.titulo.toLowerCase()))
    const nuevas = l.filter((t) => !ya(t))
    setRepetidas(l.filter(ya))
    if (l.length) { setTareas(nuevas); setError('') } else setError('No encontré ninguna tarea. Contame qué hiciste, por ejemplo: «De 9 a 11 diseñé los posts».')
  }
  async function guardarTodo() {
    if (ocupado || !tareas?.length) return
    setOcupado(true)
    try {
      const cambios = tareas!.map((t, i): Cambio => {
        const base = { id: crypto.randomUUID(), espacio, creado: new Date(Date.now() + i).toISOString(), proyecto_id: datos.proyectos.some((p) => p.id === t.proyecto_id) ? t.proyecto_id : null }
        try {
          return t.tipo === 'pendiente'
            ? { tabla: 'pendientes', antes: null, despues: validarPendiente({ ...base, texto: t.titulo, fecha_limite: t.fecha || null, prioridad: null, hecho: false }, datos) }
            : { tabla: 'actividades', antes: null, despues: validarActividad({ ...base, titulo: t.titulo, fecha: t.fecha || hoy, inicio: t.inicio || null, fin: t.fin || null, nota: t.nota, estado: t.estado }, datos) }
        } catch (x) { setAbierta(i); throw new ErrorSimple(`Tarea ${i + 1}: ${explicar(x)}`) }
      })
      await guardar(cambios, `${cambios.length === 1 ? 'Guardado' : `Se guardaron ${cambios.length} cosas`} en ${esp.nombre}.`)
      setTexto(''); setTareas(null); setRepetidas([]); setElegido(''); setAbierta(null); setError(''); setAbierto(false)
    } catch (x) { setError(explicar(x)) }
    setOcupado(false)
  }

  // Al cerrar no se borra nada: al volver a abrir sigue ahí.
  const cerrar = () => { parar(); setAbierto(false) }
  return (
    <>
      <button className="boton baya chat-boton" title="Anotar todo junto: escrito o hablado" aria-label="Anotar todo junto" onClick={() => setAbierto(true)}><Icono nombre="microfono" t={26} /></button>
      {abierto && (
        <Ventana titulo={tareas ? 'Así lo acomodé' : '¿Qué hiciste?'} alCerrar={cerrar}>
          {!tareas ? (
            <form className="ventana sin-margen contar" onSubmit={(e) => { e.preventDefault(); separar() }}>
              <label className="campo"><span>Pegá, escribí o dictá todo junto, aunque sean varios días. Yo lo acomodo en tareas.</span>
                <textarea rows={9} maxLength={20000} data-foco value={texto} placeholder={'Lunes 28 de diciembre\n9:00 – 12:00 Diseño de posts. Se empezó la grilla\nReunión con el cliente\n\nMartes 29 de diciembre\n10:00 – 11:00 Correos'} onChange={(e) => { setTexto(e.target.value); setError('') }} /></label>
              {todo.espacios.length > 1 && <div className="contar-donde"><span>Guardar en</span><Desplegable etiqueta="Guardar en" valor={espacio} alCambiar={setElegido} opciones={todo.espacios.map((e) => ({ valor: e.id, nombre: e.nombre, icono: e.icono }))} /></div>}
              {error && <p className="error" role="alert">{error}</p>}
              <div className="pie"><button className="boton" disabled={!texto.trim()}>Acomodar</button>
                {hayDictado && <button type="button" className={`boton contar-micro ${oyendo ? 'naranja' : 'borde'}`} aria-pressed={oyendo} onClick={dictar}><Icono nombre={oyendo ? 'parar' : 'microfono'} t={20} />{oyendo ? 'Te escucho. Tocá para parar' : 'Hablar'}</button>}</div>
            </form>
          ) : (
            <form className="ventana sin-margen contar" noValidate onSubmit={(e) => { e.preventDefault(); void guardarTodo() }}>
              <div className="contar-bot" role="status">
                <p>{tareas.length > 0 ? <>Encontré <b>{tareas.length} {tareas.length === 1 ? 'tarea' : 'tareas'}</b>{nDias > 1 && ` en ${nDias} días`}{suma(tareas) > 0 && `, ${textoHoras(suma(tareas))} en total`}. Van para {esp.nombre}. Si algo no calza, tocalo.</> : 'Todo eso ya estaba anotado, así que no hay nada nuevo.'}{tareas.some((t) => t.aprox) && ' Las horas con «aprox.» las calculé yo.'}</p>
                {repetidas.length > 0 && <p>{tareas.length > 0 && `${repetidas.length === 1 ? 'Otra ya estaba anotada y no la repetí' : `Otras ${repetidas.length} ya estaban anotadas y no las repetí`}. `}<button type="button" className="enlace" onClick={() => { setTareas([...tareas, ...repetidas]); setRepetidas([]); setAbierta(null) }}>{repetidas.length === 1 ? 'Agregarla igual' : 'Agregarlas igual'}</button></p>}
              </div>
              {supuesto && <p>{supuestas.length === 1 ? 'Una no decía el proyecto: le puse' : `${supuestas.length} no decían el proyecto: les puse`} <b>{supuesto.nombre}</b>. <button type="button" className="enlace" onClick={() => setTareas(tareas.map((t) => (t.supuesto ? { ...t, proyecto_id: null, supuesto: false } : t)))}>{supuestas.length === 1 ? 'Dejarla sin proyecto' : 'Dejarlas sin proyecto'}</button></p>}
              {sinProyecto > 1 && datos.proyectos.length > 0 && <div className="contar-donde"><span>{sinProyecto} sin proyecto</span><Desplegable etiqueta="Proyecto para las que no tienen" valor="" alCambiar={(x) => { setTareas(tareas.map((t) => (t.proyecto_id ? t : { ...t, proyecto_id: x || null }))); setError('') }} opciones={[{ valor: '', nombre: 'Ponerles uno' }, ...datos.proyectos.map((p) => ({ valor: p.id, nombre: p.nombre, color: p.color }))]} /></div>}
              {dias.map(([g, indices]) => <Fragment key={g}>
              <h3 className="contar-dia"><span>{g === 'Por hacer' ? g : mayuscula(fechaLarga(g))}</span>{suma(indices.map((i) => tareas[i])) > 0 && <span>{textoHoras(suma(indices.map((i) => tareas[i])))}</span>}</h3>
              <ol className="contar-lista">{indices.map((i) => {
                const t = tareas[i]
                const pr = datos.proyectos.find((p) => p.id === t.proyecto_id), falta = t.tipo === 'actividad' && !t.inicio !== !t.fin
                return (
                  <li key={i} className="hoja-blanca">
                    {abierta !== i ? (
                      <button type="button" className="contar-fila" aria-label={`Cambiar ${t.titulo}`} onClick={() => setAbierta(i)}>
                        <span className="contar-hora">{t.tipo === 'pendiente' ? 'Por hacer' : t.inicio ? <>{t.inicio}{t.fin && `–${t.fin}`}</> : 'Sin hora'}{t.aprox && <span className="chico">aprox.</span>}</span>
                        <span><b>{t.titulo || 'Sin título'}</b><span className="chico">{pr && <i className={`punto c-${pr.color}`} style={pintura(pr.color)} aria-hidden="true" />}{[pr?.nombre, t.estado === 'proceso' && t.tipo === 'actividad' && 'En proceso', t.tipo === 'pendiente' && t.fecha && mayuscula(fechaCorta(t.fecha))].filter(Boolean).join(' · ')}</span>
                          {t.nota && t.tipo === 'actividad' && <span className="chico contar-detalle">{t.nota}</span>}
                          {falta && <span className="chico error">Falta a qué hora {t.inicio ? 'terminó' : 'empezó'}</span>}</span>
                      </button>
                    ) : <>
                      <div className="contar-titulo"><input aria-label={`Tarea ${i + 1}`} maxLength={200} value={t.titulo} onChange={(e) => cambiar(i, { titulo: e.target.value })} />
                        <button type="button" className="enlace" aria-label={`Quitar ${t.titulo}`} onClick={() => { const l = tareas.filter((_, j) => j !== i); setTareas(l.length ? l : null); if (!l.length) setRepetidas([]); setAbierta(null); setError('') }}>Quitar</button></div>
                      <div className="contar-datos">
                        <Desplegable etiqueta="Tipo" valor={t.tipo === 'pendiente' ? 'pendiente' : t.estado} opciones={[{ valor: 'listo', nombre: 'Terminado' }, { valor: 'proceso', nombre: 'En proceso' }, { valor: 'pendiente', nombre: 'Por hacer' }]}
                          alCambiar={(x) => cambiar(i, x === 'pendiente' ? { tipo: 'pendiente', fecha: null } : { tipo: 'actividad', estado: x as Tarea['estado'], fecha: t.tipo === 'pendiente' ? hoy : t.fecha })} />
                        <Desplegable etiqueta="Proyecto" valor={t.proyecto_id ?? ''} alCambiar={(x) => cambiar(i, { proyecto_id: x || null, supuesto: false })} opciones={[{ valor: '', nombre: 'Sin proyecto' }, ...datos.proyectos.map((p) => ({ valor: p.id, nombre: p.nombre, color: p.color }))]} />
                        <input type="date" aria-label={t.tipo === 'pendiente' ? 'Fecha límite' : 'Fecha'} value={t.fecha ?? ''} onChange={(e) => cambiar(i, { fecha: e.target.value || null })} />
                        {t.tipo === 'actividad' && <span className="contar-horas"><input type="time" aria-label="Desde" value={t.inicio} onChange={(e) => cambiar(i, { inicio: e.target.value, aprox: false })} /><span aria-hidden="true">a</span><input type="time" aria-label="Hasta" value={t.fin} onChange={(e) => cambiar(i, { fin: e.target.value, aprox: false })} /></span>}
                      </div>
                      {t.tipo === 'actividad' && <textarea className="contar-nota" aria-label="Nota" placeholder="Agregar una nota" rows={2} maxLength={5000} value={t.nota} onChange={(e) => cambiar(i, { nota: e.target.value })} />}
                      <button type="button" className="enlace contar-listo" onClick={() => setAbierta(null)}>Listo</button>
                    </>}
                  </li>
                )
              })}</ol></Fragment>)}
              {error && <p className="error" role="alert">{error}</p>}
              <div className="pie">{tareas.length > 0 && <button className="boton" disabled={ocupado}>{ocupado ? 'Guardando…' : 'Guardar todo'}</button>}<button type="button" className="boton borde" onClick={() => { setTareas(null); setAbierta(null); setError('') }}>Volver</button></div>
            </form>
          )}
        </Ventana>
      )}
    </>
  )
}
