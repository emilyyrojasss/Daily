import { useState } from 'react'
import { fechaLarga, nombreDia, semanaDe, sumarDias } from '../../supabase/functions/_shared/fechas.ts'
import { type Espacio, type Proyecto } from '../../supabase/functions/_shared/tipos.ts'
import { Carpeta } from '../componentes/Carpeta.tsx'
import { Desplegable } from '../componentes/Desplegable.tsx'
import { pintura } from '../lib/color.ts'
import { useApp } from '../lib/contexto.ts'
import { enRango, horasCortas, ordenDia, textoHoras, tituloCorto, totalMin } from '../lib/horas.ts'
import { FormProyecto } from './FormProyecto.tsx'
import type { Pestana } from './Menu.tsx'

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

/** El diario de lo hecho: las horas de la semana, lo de hoy y los proyectos. */
export function Bitacora({ ir, verProyecto }: { ir: (p: Pestana) => void; verProyecto: (id: string) => void }) {
  const { datos, hoy, irA, anotar } = useApp()
  const [nuevo, setNuevo] = useState(false)
  const deHoy = enRango(datos.actividades, hoy, hoy).sort(ordenDia)

  return (
    <div className="resumen">
      <div className="widgets dos">
        <Semana ir={ir} />
        <section className="hoja-blanca tu-dia" aria-labelledby="i-hoy">
          <div className="panel-cabeza"><h2 id="i-hoy">Lo que hiciste hoy{totalMin(deHoy) > 0 && <span className="gris"> {textoHoras(totalMin(deHoy))}</span>}</h2><button className="enlace" onClick={() => irA(hoy, 'dia')}>Ver día</button></div>
          {!deHoy.length && <><p className="vacio gris">Todavía no hay nada anotado.</p><button className="boton borde" onClick={() => anotar()}>Anotar algo</button></>}
          <ul className="dia-lista">{deHoy.map((a) => (
            <li key={a.id}><button onClick={() => anotar({ original: a, ...a })} title={a.titulo} aria-label={`Editar ${a.titulo}`}><span className="chico">{a.inicio ? <>{a.inicio}<br />{a.fin}</> : 'Sin hora'}</span><span className="dia-ficha"><i className={`c-${datos.proyectos.find((p) => p.id === a.proyecto_id)?.color ?? 'ninguno'}`} style={pintura(datos.proyectos.find((p) => p.id === a.proyecto_id)?.color ?? 'ninguno')} aria-hidden="true" /><b>{tituloCorto(a.titulo, datos.proyectos.find((p) => p.id === a.proyecto_id)?.nombre)}</b><span className="chico">{[datos.proyectos.find((p) => p.id === a.proyecto_id)?.nombre ?? 'Sin proyecto', a.estado === 'proceso' && 'En proceso'].filter(Boolean).join(' · ')}</span></span></button></li>
          ))}</ul>
        </section>
      </div>

      <section aria-labelledby="i-carp">
        <div className="panel-cabeza"><h2 id="i-carp">Proyectos<span className="gris"> horas en total</span></h2><button className="boton borde" onClick={() => setNuevo(true)}>+ Proyecto</button></div>
        <Carpetas verProyecto={verProyecto} />
        {nuevo && <FormProyecto original={null} alCerrar={() => setNuevo(false)} />}
      </section>
    </div>
  )
}

function datosProyecto(d: ReturnType<typeof useApp>['datos'], p: Proyecto) {
  const l = d.actividades.filter((a) => a.proyecto_id === p.id)
  return { minutos: totalMin(l), total: l.length, faltan: d.pendientes.filter((x) => x.proyecto_id === p.id && !x.hecho).length }
}

const SIN_PROYECTOS: Record<Espacio, string> = {
  trabajo: 'Todavía no tenés proyectos. Creá uno para agrupar lo que hacés.',
  u: 'Todavía no hay nada aquí. Creá un proyecto por cada curso.',
  personal: 'Todavía no hay nada aquí. Creá un proyecto para cada cosa: casa, ejercicio, viajes…',
}

function Carpetas({ verProyecto }: { verProyecto: (id: string) => void }) {
  const { datos, espacio, intentar } = useApp()
  const sueltas = datos.actividades.filter((a) => !a.proyecto_id)
  const [editar, setEditar] = useState<Proyecto | null>(null)
  if (!datos.proyectos.length) return <p className="vacio">{SIN_PROYECTOS[espacio]}</p>
  return (
    <div className="carpetas">
      {datos.proyectos.map((p) => { const x = datosProyecto(datos, p); return <Carpeta key={p.id} proyecto={p} dato={horasCortas(x.minutos)} detalle={`${x.faltan} ${x.faltan === 1 ? 'pendiente' : 'pendientes'}`} alTocar={() => verProyecto(p.id)} alEditar={() => setEditar(p)} /> })}
      {sueltas.length > 0 && (
        <div className="hoja-blanca carpeta-sueltas">
          <span className="carpeta-arriba"><b>Sin proyecto</b><span className="numero">{horasCortas(totalMin(sueltas))}</span></span>
          <span>{sueltas.length} {sueltas.length === 1 ? 'actividad' : 'actividades'}</span>
          <Desplegable etiqueta="Poner proyecto a las que no tienen" valor="" opciones={[{ valor: '', nombre: sueltas.length === 1 ? 'Ponerle un proyecto' : 'Ponerles un proyecto' }, ...datos.proyectos.map((p) => ({ valor: p.id, nombre: p.nombre, color: p.color }))]}
            alCambiar={(id) => void intentar(sueltas.map((a) => ({ tabla: 'actividades', antes: a, despues: { ...a, proyecto_id: id } })), `${sueltas.length === 1 ? 'Quedó' : `${sueltas.length} quedaron`} en ${datos.proyectos.find((p) => p.id === id)?.nombre}.`)} />
        </div>
      )}
      {editar && <FormProyecto original={editar} alCerrar={() => setEditar(null)} />}
    </div>
  )
}
