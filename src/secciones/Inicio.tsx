import { useState } from 'react'
import { fechaLarga, nombreDia, semanaDe, sumarDias } from '../../supabase/functions/_shared/fechas.ts'
import { type Espacio, type Pendiente, type Proyecto } from '../../supabase/functions/_shared/tipos.ts'
import { Carpeta } from '../componentes/Carpeta.tsx'
import { Icono } from '../componentes/Icono.tsx'
import { pintura } from '../lib/color.ts'
import { useApp } from '../lib/contexto.ts'
import { enRango, horasCortas, ordenDia, ordenPendientes, textoHoras, tituloCorto, totalMin } from '../lib/horas.ts'
import { FormProyecto } from './FormProyecto.tsx'
import { Horario } from './Horario.tsx'
import type { Pestana } from './Menu.tsx'
import { FilaPendiente } from './Pendientes.tsx'


/** La semana de un vistazo. */
function Semana({ ir }: { ir: (p: Pestana) => void }) {
  const { datos, hoy, irA } = useApp()
  const s = semanaDe(hoy), acts = datos.actividades
  const total = totalMin(enRango(acts, s[0], s[6])), [n, u] = horasCortas(total).split(' ')
  // Se compara contra los mismos días de la semana pasada, para que sea justo.
  const dif = totalMin(enRango(acts, s[0], hoy)) - totalMin(enRango(acts, sumarDias(s[0], -7), sumarDias(hoy, -7)))
  const dias = s.map((f) => { const l = enRango(acts, f, f); return { f, n: l.length, m: totalMin(l) } }), tope = Math.max(1, ...dias.map((d) => d.m))
  return (
      <section className="semana c-frambuesa" aria-labelledby="i-sem">
        <div>
          <h2 id="i-sem">Esta semana</h2>
          <p className="gigante numero">{n}<small>{u}</small></p>
          <p className="semana-dato">{total === 0 && dif === 0 ? 'Todavía no hay horas anotadas' : `${dif === 0 ? 'Igual que la semana pasada' : `${textoHoras(Math.abs(dif))} ${dif > 0 ? 'más' : 'menos'} que hasta el ${nombreDia(hoy)} pasado`}`}</p>
          <button className="boton blanco" onClick={() => ir('historial')}>Comparar semanas</button>
        </div>
        <div className="barras">
          {dias.map((d) => (
            <button key={d.f} aria-current={d.f === hoy ? 'date' : undefined} onClick={() => irA(d.f, 'dia')} aria-label={`${fechaLarga(d.f)}${d.f === hoy ? ', hoy' : ''}: ${d.n} ${d.n === 1 ? 'actividad' : 'actividades'}, ${textoHoras(d.m)}. Ver día`}>
              <span>{d.m > 0 && horasCortas(d.m)}</span>
              <span className="via"><i style={{ height: `${(d.m / tope) * 100}%` }} /></span>
              <span className="barra-dia">{'LKMJVSD'[s.indexOf(d.f)]}</span>
            </button>
          ))}
        </div>
      </section>
  )
}

export function Inicio({ ir, verProyecto }: { ir: (p: Pestana) => void; verProyecto: (id: string) => void }) {
  const { datos, hoy, irA, anotar } = useApp()
  const faltan = datos.pendientes.filter((p) => !p.hecho).sort(ordenPendientes)
  const urgentes = faltan.filter((p) => p.fecha_limite && p.fecha_limite <= hoy).length
  const deHoy = enRango(datos.actividades, hoy, hoy).sort(ordenDia)

  return (
    <div className="resumen">
      <Horario />
      <div className="widgets">
        <Semana ir={ir} />
        <PorHacer faltan={faltan} urgentes={urgentes} ir={ir} />
        <section className="hoja-blanca tu-dia" aria-labelledby="i-hoy">
          <div className="panel-cabeza"><h2 id="i-hoy">Lo que hiciste hoy</h2><button className="enlace" onClick={() => irA(hoy, 'dia')}>Ver día</button></div>
          {!deHoy.length && <><p className="vacio gris">Todavía no hay nada anotado.</p><button className="boton borde" onClick={() => anotar()}>Anotar algo</button></>}
          <ul className="dia-lista">{deHoy.map((a) => (
            <li key={a.id}><button onClick={() => anotar({ original: a, ...a })} title={a.titulo} aria-label={`Editar ${a.titulo}`}><span className="chico">{a.inicio ? <>{a.inicio}<br />{a.fin}</> : 'Sin hora'}</span><span className="dia-ficha"><i className={`c-${datos.proyectos.find((p) => p.id === a.proyecto_id)?.color ?? 'ninguno'}`} style={pintura(datos.proyectos.find((p) => p.id === a.proyecto_id)?.color ?? 'ninguno')} aria-hidden="true" /><b>{tituloCorto(a.titulo, datos.proyectos.find((p) => p.id === a.proyecto_id)?.nombre)}</b><span className="chico">{[datos.proyectos.find((p) => p.id === a.proyecto_id)?.nombre, a.estado === 'proceso' && 'En proceso'].filter(Boolean).join(' · ')}</span></span></button></li>
          ))}</ul>
        </section>
      </div>

      <section aria-labelledby="i-carp">
        <div className="panel-cabeza"><h2 id="i-carp">Proyectos</h2><button className="enlace" onClick={() => ir('proyectos')}>{datos.proyectos.length ? 'Administrar' : 'Crear proyecto'}</button></div>
        <Carpetas verProyecto={verProyecto} conLapiz />
      </section>
    </div>
  )
}

/** Lo que sigue: el primero se puede empezar ya con el cronómetro. */
function PorHacer({ faltan, urgentes, ir }: { faltan: Pendiente[]; urgentes: number; ir: (p: Pestana) => void }) {
  const { todo, intentar } = useApp()
  const empezar = (p: Pendiente) => void intentar([{ tabla: 'cronometro', antes: null, despues: { espacio: p.espacio, titulo: p.texto, proyecto_id: p.proyecto_id, inicio: new Date().toISOString() } }], 'Cronómetro andando.', false)
  return (
    <section className="hoja-blanca por-hacer" aria-labelledby="i-sig">
      <div className="panel-cabeza"><h2 id="i-sig">Por hacer{faltan.length > 0 && <span className="gris"> {urgentes ? `${urgentes} para hoy` : faltan.length}</span>}</h2><button className="enlace" onClick={() => ir('pendientes')}>{faltan.length ? 'Ver todo' : 'Agregar'}</button></div>
      {!faltan.length && <p className="vacio gris">No te queda nada pendiente.</p>}
      <ul className="lista-pend">{faltan.slice(0, 5).map((p, i) => (
        <FilaPendiente key={p.id} p={p}>
          {i === 0 && !todo.cronometro && <button className="empezar c-naranja" title="Empezar cronómetro" aria-label={`Empezar cronómetro: ${p.texto}`} onClick={() => empezar(p)}><Icono nombre="empezar" t={20} /></button>}
        </FilaPendiente>
      ))}</ul>
    </section>
  )
}

export function datosProyecto(d: ReturnType<typeof useApp>['datos'], p: Proyecto) {
  const l = d.actividades.filter((a) => a.proyecto_id === p.id)
  return { minutos: totalMin(l), total: l.length, faltan: d.pendientes.filter((x) => x.proyecto_id === p.id && !x.hecho).length }
}

const SIN_PROYECTOS: Record<Espacio, string> = {
  trabajo: 'Todavía no tenés proyectos. Creá uno para agrupar lo que hacés.',
  u: 'Todavía no hay nada aquí. Creá un proyecto por cada curso.',
  personal: 'Todavía no hay nada aquí. Creá un proyecto para cada cosa: casa, ejercicio, viajes…',
}

export function Carpetas({ verProyecto, conLapiz }: { verProyecto: (id: string) => void; conLapiz?: boolean }) {
  const { datos, espacio } = useApp()
  const [editar, setEditar] = useState<Proyecto | null>(null)
  if (!datos.proyectos.length) return <p className="vacio">{SIN_PROYECTOS[espacio]}</p>
  return (
    <div className="carpetas">
      {datos.proyectos.map((p) => { const x = datosProyecto(datos, p); return <Carpeta key={p.id} proyecto={p} dato={horasCortas(x.minutos)} detalle={`${x.faltan} ${x.faltan === 1 ? 'pendiente' : 'pendientes'}`} alTocar={() => verProyecto(p.id)} alEditar={conLapiz ? () => setEditar(p) : undefined} /> })}
      {editar && <FormProyecto original={editar} alCerrar={() => setEditar(null)} />}
    </div>
  )
}
