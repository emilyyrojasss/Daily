import { ESPACIOS, NOMBRES_ESPACIO, type Espacio } from '../../supabase/functions/_shared/tipos.ts'
import { Icono, type NombreIcono } from '../componentes/Icono.tsx'
import { supabase } from '../datos/supabase.ts'
import { useApp } from '../lib/contexto.ts'
import { BotonRecordatorio } from './Recordatorio.tsx'

export type Pestana = 'inicio' | 'calendario' | 'pendientes' | 'proyectos' | 'semanas' | 'historial'
export const SECCIONES: { id: Pestana & NombreIcono; nombre: string }[] = [
  { id: 'inicio', nombre: 'Inicio' }, { id: 'calendario', nombre: 'Calendario' }, { id: 'pendientes', nombre: 'Pendientes' },
  { id: 'proyectos', nombre: 'Proyectos' }, { id: 'semanas', nombre: 'Semanas' }, { id: 'historial', nombre: 'Historial' },
]

export function Menu({ actual, ir, elegir }: { actual: Pestana; ir: (p: Pestana) => void; elegir: (e: Espacio | null) => void }) {
  const { datos, espacio } = useApp()
  const faltan = datos.pendientes.filter((p) => !p.hecho).length
  return (
    <header className="menu">
      <button className="menu-marca" title="Elegir espacio" aria-label="My Daily: volver a elegir espacio" onClick={() => elegir(null)}><img src="/icono.svg" alt="" width="36" height="36" /><span className="numero">My Daily</span></button>
      <nav aria-label="Secciones">
        {SECCIONES.map((s) => (
          <button key={s.id} aria-current={actual === s.id ? 'page' : undefined} title={s.nombre} aria-label={s.id === 'pendientes' ? `Pendientes, faltan ${faltan}` : s.nombre} onClick={() => ir(s.id)}>
            <Icono nombre={s.id} t={18} /><span>{s.nombre}</span>
          </button>
        ))}
      </nav>
      <div className="menu-pie">
        <label className={`menu-espacio c-${ESPACIOS[espacio].color}`}><Icono nombre={espacio} t={18} /><span className="solo-lector">Espacio</span>
          <select value={espacio} onChange={(e) => elegir(e.target.value as Espacio)}>{NOMBRES_ESPACIO.map((e) => <option key={e} value={e}>{ESPACIOS[e].nombre}</option>)}</select></label>
        {supabase && <><BotonRecordatorio /><button className="boton borde redondo" title="Salir" aria-label="Salir" onClick={() => void supabase!.auth.signOut({ scope: 'local' })}><Icono nombre="salir" t={20} /></button></>}
      </div>
    </header>
  )
}
