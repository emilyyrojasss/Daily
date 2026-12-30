import type { Proyecto } from '../../supabase/functions/_shared/tipos.ts'
import { pintura } from '../lib/color.ts'
import { Icono } from './Icono.tsx'

/** Un proyecto como widget de su color: las horas y lo que falta. El lápiz abre la edición. */
export function Carpeta({ proyecto, dato, detalle, alTocar, alEditar }: { proyecto: Proyecto; dato: string; detalle: string; alTocar: () => void; alEditar?: () => void }) {
  return (
    <div className="carpeta-caja">
      <button className={`carpeta hoja-blanca c-${proyecto.color}`} style={pintura(proyecto.color)} onClick={alTocar} aria-label={`${proyecto.nombre}: ${dato}, ${detalle}. Ver sus actividades`}>
        <span className="carpeta-arriba"><Icono nombre="proyectos" t={34} /><span className="numero">{dato}</span></span>
        <span><b>{proyecto.nombre}</b><span>{detalle}</span></span>
      </button>
      {alEditar && <button className="carpeta-editar" style={{ color: pintura(proyecto.color)?.color }} title="Editar nombre y color" aria-label={`Editar ${proyecto.nombre}`} onClick={alEditar}><Icono nombre="editar" t={20} /></button>}
    </div>
  )
}
