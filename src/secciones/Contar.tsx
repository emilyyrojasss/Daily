import { useState } from 'react'
import { fechaCorta, mayuscula, minutos } from '../../supabase/functions/_shared/fechas.ts'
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
  const { datos, espacio, esp, hoy, guardar } = useApp()
  const [abierto, setAbierto] = useState(false), [texto, setTexto] = useState(''), [tareas, setTareas] = useState<Tarea[] | null>(null)
  const [error, setError] = useState(''), [ocupado, setOcupado] = useState(false), [abierta, setAbierta] = useState<number | null>(null)
  const total = (tareas ?? []).reduce((s, t) => s + (t.tipo === 'actividad' && t.inicio && t.fin && t.fin > t.inicio ? minutos(t.fin) - minutos(t.inicio) : 0), 0)
  const { oyendo, dictar, parar, cortar } = useDictado(texto, setTexto, setError)
  const cambiar = (i: number, x: Partial<Tarea>) => { setTareas((l) => l!.map((t, j) => (j === i ? { ...t, ...x } : t))); setError('') }

  function separar() {
    cortar()
    const l = dividir(texto, hoy, datos.proyectos, (f) => datos.actividades.reduce<string | null>((m, a) => (a.fecha === f && a.fin && (!m || a.fin > m) ? a.fin : m), null))
    setAbierta(null)
    if (l.length) { setTareas(l); setError('') } else setError('No encontré ninguna tarea. Contame qué hiciste, por ejemplo: «De 9 a 11 diseñé los posts».')
  }
  async function guardarTodo() {
    if (ocupado) return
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
      await guardar(cambios, cambios.length === 1 ? 'Guardado.' : `Se guardaron ${cambios.length} cosas.`)
      setTexto(''); setTareas(null); setAbierta(null); setError(''); setAbierto(false)
    } catch (x) { setError(explicar(x)) }
    setOcupado(false)
  }

  // Al cerrar no se borra nada: al volver a abrir sigue ahí.
  const cerrar = () => { parar(); setAbierto(false) }
  return (
    <>
      <button className="boton baya chat-boton" title="Anotar todo junto: escrito o hablado" aria-label="Anotar todo junto" onClick={() => setAbierto(true)}><Icono nombre="microfono" t={26} /></button>
      {abierto && (
        <Ventana titulo={tareas ? 'Revisá antes de guardar' : '¿Qué hiciste?'} alCerrar={cerrar}>
          {!tareas ? (
            <form className="ventana sin-margen contar" onSubmit={(e) => { e.preventDefault(); separar() }}>
              <label className="campo"><span>Escribí, pegá o dictá todo junto. Yo lo acomodo en tareas, con sus horas.</span>
                <textarea rows={9} maxLength={20000} data-foco value={texto} placeholder={'9:00 - 11:00 Diseño de posts\n11 a 12 reunión con el cliente\nCorreos 30 min\nMañana tengo que mandar el reporte'} onChange={(e) => { setTexto(e.target.value); setError('') }} /></label>
              {error && <p className="error" role="alert">{error}</p>}
              <div className="pie"><button className="boton" disabled={!texto.trim()}>Acomodar</button>
                {hayDictado && <button type="button" className={`boton contar-micro ${oyendo ? 'naranja' : 'borde'}`} aria-pressed={oyendo} onClick={dictar}><Icono nombre={oyendo ? 'parar' : 'microfono'} t={20} />{oyendo ? 'Te escucho. Tocá para parar' : 'Hablar'}</button>}</div>
            </form>
          ) : (
            <form className="ventana sin-margen contar" noValidate onSubmit={(e) => { e.preventDefault(); void guardarTodo() }}>
              <p>{tareas.length} {tareas.length === 1 ? 'tarea' : 'tareas'}{total > 0 && ` y ${textoHoras(total)}`} para {esp.nombre}. Tocá una para cambiarla.{tareas.some((t) => t.aprox) && ' Las horas con «aprox.» las calculé yo.'}</p>
              <ol className="contar-lista">{tareas.map((t, i) => {
                const pr = datos.proyectos.find((p) => p.id === t.proyecto_id), falta = t.tipo === 'actividad' && !t.inicio !== !t.fin
                return (
                  <li key={i} className="hoja-blanca">
                    {abierta !== i ? (
                      <button type="button" className="contar-fila" aria-label={`Cambiar ${t.titulo}`} onClick={() => setAbierta(i)}>
                        <span className="contar-hora">{t.tipo === 'pendiente' ? 'Por hacer' : t.inicio ? <>{t.inicio}{t.fin && `–${t.fin}`}</> : 'Sin hora'}{t.aprox && <span className="chico">aprox.</span>}</span>
                        <span><b>{t.titulo || 'Sin título'}</b><span className="chico">{pr && <i className={`punto c-${pr.color}`} style={pintura(pr.color)} aria-hidden="true" />}{[pr?.nombre, t.estado === 'proceso' && t.tipo === 'actividad' && 'En proceso', t.fecha && t.fecha !== hoy && mayuscula(fechaCorta(t.fecha))].filter(Boolean).join(' · ')}</span>
                          {falta && <span className="chico error">Falta a qué hora {t.inicio ? 'terminó' : 'empezó'}</span>}</span>
                      </button>
                    ) : <>
                      <div className="contar-titulo"><input aria-label={`Tarea ${i + 1}`} maxLength={200} value={t.titulo} onChange={(e) => cambiar(i, { titulo: e.target.value })} />
                        <button type="button" className="enlace" aria-label={`Quitar ${t.titulo}`} onClick={() => { const l = tareas.filter((_, j) => j !== i); setTareas(l.length ? l : null); setAbierta(null); setError('') }}>Quitar</button></div>
                      <div className="contar-datos">
                        <Desplegable etiqueta="Tipo" valor={t.tipo === 'pendiente' ? 'pendiente' : t.estado} opciones={[{ valor: 'listo', nombre: 'Terminado' }, { valor: 'proceso', nombre: 'En proceso' }, { valor: 'pendiente', nombre: 'Por hacer' }]}
                          alCambiar={(x) => cambiar(i, x === 'pendiente' ? { tipo: 'pendiente', fecha: null } : { tipo: 'actividad', estado: x as Tarea['estado'], fecha: t.tipo === 'pendiente' ? hoy : t.fecha })} />
                        <Desplegable etiqueta="Proyecto" valor={t.proyecto_id ?? ''} alCambiar={(x) => cambiar(i, { proyecto_id: x || null })} opciones={[{ valor: '', nombre: 'Sin proyecto' }, ...datos.proyectos.map((p) => ({ valor: p.id, nombre: p.nombre, color: p.color }))]} />
                        <input type="date" aria-label={t.tipo === 'pendiente' ? 'Fecha límite' : 'Fecha'} value={t.fecha ?? ''} onChange={(e) => cambiar(i, { fecha: e.target.value || null })} />
                        {t.tipo === 'actividad' && <span className="contar-horas"><input type="time" aria-label="Desde" value={t.inicio} onChange={(e) => cambiar(i, { inicio: e.target.value, aprox: false })} /><span aria-hidden="true">a</span><input type="time" aria-label="Hasta" value={t.fin} onChange={(e) => cambiar(i, { fin: e.target.value, aprox: false })} /></span>}
                      </div>
                      {t.tipo === 'actividad' && t.nota && <p className="chico">Nota: {t.nota}</p>}
                      <button type="button" className="enlace contar-listo" onClick={() => setAbierta(null)}>Listo</button>
                    </>}
                  </li>
                )
              })}</ol>
              {error && <p className="error" role="alert">{error}</p>}
              <div className="pie"><button className="boton" disabled={ocupado}>Guardar todo</button><button type="button" className="boton borde" onClick={() => { setTareas(null); setAbierta(null); setError('') }}>Volver</button></div>
            </form>
          )}
        </Ventana>
      )}
    </>
  )
}
