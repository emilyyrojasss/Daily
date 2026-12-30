import type { Espacio } from '../../supabase/functions/_shared/tipos.ts'
import { Desplegable } from '../componentes/Desplegable.tsx'
import { Icono, type NombreIcono } from '../componentes/Icono.tsx'
import { supabase } from '../datos/supabase.ts'
import { useApp } from '../lib/contexto.ts'
import { BotonRecordatorio } from './Recordatorio.tsx'

export type Pestana = 'perfil' | 'semana' | 'calendario' | 'pendientes' | 'bitacora' | 'hecho' | 'historial' | 'habitos' | 'finanzas'
/** Lo principal del menú. Las que tienen «partes» las muestran como pestañas debajo del título. */
interface Seccion { nombre: string; icono: NombreIcono; deEspacio?: boolean; partes: { id: Pestana; nombre: string }[] }
const PERFIL: Seccion = { nombre: 'Mi perfil', icono: 'personal', partes: [{ id: 'perfil', nombre: 'Mi perfil' }] }
export const SECCIONES: Seccion[] = [
  { nombre: 'Agenda', icono: 'calendario', deEspacio: true, partes: [{ id: 'semana', nombre: 'Mi semana' }, { id: 'calendario', nombre: 'Calendario' }, { id: 'pendientes', nombre: 'Pendientes' }] },
  { nombre: 'Bitácora', icono: 'libro', deEspacio: true, partes: [{ id: 'bitacora', nombre: 'Hoy y proyectos' }, { id: 'hecho', nombre: 'Calendario' }, { id: 'historial', nombre: 'Historial' }] },
  { nombre: 'Hábitos', icono: 'listo', partes: [{ id: 'habitos', nombre: 'Hábitos' }] },
  { nombre: 'Finanzas', icono: 'dinero', partes: [{ id: 'finanzas', nombre: 'Finanzas' }] },
]
export const seccionDe = (p: Pestana) => [PERFIL, ...SECCIONES].find((s) => s.partes.some((x) => x.id === p))!

export function Menu({ actual, ir, alReporte, alAnotar }: { actual: Pestana; ir: (p: Pestana) => void; alReporte: () => void; alAnotar: () => void }) {
  return (
    <header className="menu">
      <button className="menu-marca" title="Mi perfil" aria-current={seccionDe(actual) === PERFIL ? 'page' : undefined} onClick={() => ir('perfil')}><i aria-hidden="true" /><span>Mi perfil</span></button>
      <nav aria-label="Secciones">
        {SECCIONES.map((s) => (
          <button key={s.nombre} aria-current={seccionDe(actual) === s ? 'page' : undefined} title={s.nombre} onClick={() => ir(s.partes[0].id)}>
            <Icono nombre={s.icono} t={20} /><span>{s.nombre}</span>
          </button>
        ))}
      </nav>
      <div className="menu-pie">
        <button className="menu-icono" title="Reporte" aria-label="Reporte" onClick={alReporte}><Icono nombre="reporte" t={20} /></button>
        {supabase && <><BotonRecordatorio /><button className="menu-icono" title="Salir" aria-label="Salir" onClick={() => void supabase!.auth.signOut({ scope: 'local' })}><Icono nombre="salir" t={20} /></button></>}
        <button className="boton naranja" onClick={alAnotar}>+ Anotar</button>
      </div>
    </header>
  )
}

/** El espacio abierto. Va junto al título porque solo cambia la agenda y la bitácora. */
export function MenuEspacio({ elegir }: { elegir: (e: Espacio | null) => void }) {
  const { espacio, todo } = useApp()
  return <Desplegable clase="menu-espacio" etiqueta="Espacio" valor={espacio} opciones={[...todo.espacios.map((e) => ({ valor: e.id, nombre: e.nombre, icono: e.icono })), { valor: '', nombre: 'Editar espacios', icono: 'editar' as const }]} alCambiar={(e) => elegir(e || null)} />
}
