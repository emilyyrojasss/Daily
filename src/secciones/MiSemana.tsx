import type { Pendiente } from '../../supabase/functions/_shared/tipos.ts'
import { sumarDias } from '../../supabase/functions/_shared/fechas.ts'
import { Icono } from '../componentes/Icono.tsx'
import { useApp } from '../lib/contexto.ts'
import { ordenPendientes } from '../lib/horas.ts'
import { eventosEntre } from '../lib/plan.ts'
import { Horario } from './Horario.tsx'
import type { Pestana } from './Menu.tsx'
import { FilaPendiente } from './Pendientes.tsx'
import { ListaCitas } from './Perfil.tsx'

/** Lo primero de la agenda: el horario fijo, lo agendado de los próximos días y lo que falta por hacer. */
export function MiSemana({ ir }: { ir: (p: Pestana) => void }) {
  const { datos, hoy, planear } = useApp()
  const citas = eventosEntre(datos.eventos, hoy, sumarDias(hoy, 6)).slice(0, 5)
  return (
    <div className="resumen">
      <Horario />
      <div className="widgets dos">
        <section className="hoja-blanca proximo" aria-labelledby="i-agenda">
          <div className="panel-cabeza"><h2 id="i-agenda">Próximos días</h2><button className="enlace" onClick={() => planear({ tipo: 'evento', v: { fecha: hoy } })}>+ Evento</button></div>
          {citas.length ? <ListaCitas citas={citas} /> : <p className="vacio">No tenés nada agendado en los próximos 7 días.</p>}
        </section>
        <PorHacer ir={ir} />
      </div>
    </div>
  )
}

/** Lo que sigue: el primero se puede empezar ya con el cronómetro. */
function PorHacer({ ir }: { ir: (p: Pestana) => void }) {
  const { datos, todo, hoy, intentar } = useApp()
  const faltan = datos.pendientes.filter((p) => !p.hecho).sort(ordenPendientes), urgentes = faltan.filter((p) => p.fecha_limite && p.fecha_limite <= hoy).length
  const empezar = (p: Pendiente) => void intentar([{ tabla: 'cronometro', antes: null, despues: { espacio: p.espacio, titulo: p.texto, proyecto_id: p.proyecto_id, inicio: new Date().toISOString() } }], 'Cronómetro andando.', false)
  return (
    <section className="hoja-blanca por-hacer" aria-labelledby="i-sig">
      <div className="panel-cabeza"><h2 id="i-sig">Por hacer{faltan.length > 0 && <span className="gris"> {urgentes ? `${urgentes} para hoy` : faltan.length}</span>}</h2><button className="enlace" onClick={() => ir('pendientes')}>{faltan.length ? 'Ver todo' : 'Agregar'}</button></div>
      {!faltan.length && <p className="vacio">No te queda nada pendiente.</p>}
      <ul className="lista-pend">{faltan.slice(0, 5).map((p, i) => (
        <FilaPendiente key={p.id} p={p}>
          {i === 0 && !todo.cronometro && <button className="empezar c-naranja" title="Empezar cronómetro" aria-label={`Empezar cronómetro: ${p.texto}`} onClick={() => empezar(p)}><Icono nombre="empezar" t={20} /></button>}
        </FilaPendiente>
      ))}</ul>
    </section>
  )
}
