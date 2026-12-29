import type { Proyecto } from '../../supabase/functions/_shared/tipos.ts'

/** Un proyecto como carpeta: asoma una hoja por cada actividad, hasta tres. */
export function Carpeta({ proyecto, dato, detalle, hojas, alTocar }: { proyecto: Proyecto; dato: string; detalle: string; hojas: number; alTocar: () => void }) {
  return (
    <button className="carpeta" onClick={alTocar} aria-label={`${proyecto.nombre}: ${dato}, ${detalle}. Ver sus actividades`}>
      <span className="hojas" aria-hidden="true">{Array.from({ length: hojas }, (_, i) => <span key={i} className="hoja" />)}</span>
      <span className={`carpeta-lengua c-${proyecto.color}`} aria-hidden="true" />
      <span className={`carpeta-frente c-${proyecto.color}`}><b>{proyecto.nombre}</b><span className="numero">{dato}</span><span className="chico">{detalle}</span></span>
    </button>
  )
}
