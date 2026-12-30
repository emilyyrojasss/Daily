import type { Espacio } from '../../supabase/functions/_shared/tipos.ts'
import { Desplegable } from '../componentes/Desplegable.tsx'
import { Icono, type NombreIcono } from '../componentes/Icono.tsx'
import { supabase } from '../datos/supabase.ts'
import { useApp } from '../lib/contexto.ts'
import { BotonRecordatorio } from './Recordatorio.tsx'

export type Pestana = 'inicio' | 'calendario' | 'pendientes' | 'proyectos' | 'historial'
export const SECCIONES: { id: Pestana & NombreIcono; nombre: string }[] = [
  { id: 'inicio', nombre: 'Inicio' }, { id: 'calendario', nombre: 'Calendario' }, { id: 'pendientes', nombre: 'Pendientes' },
  { id: 'proyectos', nombre: 'Proyectos' }, { id: 'historial', nombre: 'Historial' },
]

export function Menu({ actual, ir, elegir, alReporte, alAnotar }: { actual: Pestana; ir: (p: Pestana) => void; elegir: (e: Espacio | null) => void; alReporte: () => void; alAnotar: () => void }) {
  const { datos, espacio, todo } = useApp()
  const faltan = datos.pendientes.filter((p) => !p.hecho).length
  return (
    <header className="menu">
      <button className="menu-marca" title="Elegir espacio" aria-label="My Daily: volver a elegir espacio" onClick={() => elegir(null)}><img src="/marca/isotipo.svg" alt="" width="26" height="26" /><span className="numero">my daily</span></button>
      <nav aria-label="Secciones">
        {SECCIONES.map((s) => (
          <button key={s.id} aria-current={actual === s.id ? 'page' : undefined} title={s.nombre} aria-label={s.id === 'pendientes' ? `Pendientes, faltan ${faltan}` : s.nombre} onClick={() => ir(s.id)}>
            <Icono nombre={s.id} t={20} /><span>{s.nombre}</span>
          </button>
        ))}
      </nav>
      <div className="menu-pie">
        <button className="menu-icono" title="Reporte" aria-label="Reporte" onClick={alReporte}><Icono nombre="reporte" t={20} /></button>
        <Desplegable clase="menu-espacio" etiqueta="Espacio" valor={espacio} opciones={[...todo.espacios.map((e) => ({ valor: e.id, nombre: e.nombre, icono: e.icono })), { valor: '', nombre: 'Editar espacios', icono: 'editar' as const }]} alCambiar={(e) => elegir(e || null)} />
        {supabase && <><BotonRecordatorio /><button className="menu-icono" title="Salir" aria-label="Salir" onClick={() => void supabase!.auth.signOut({ scope: 'local' })}><Icono nombre="salir" t={20} /></button></>}
        <button className="boton naranja" onClick={alAnotar}>+ Anotar</button>
      </div>
    </header>
  )
}
