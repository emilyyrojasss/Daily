import type { Cambio, Datos, Espacio, Proyecto } from '../../supabase/functions/_shared/tipos.ts'
import { colorLibre, validarProyecto } from '../../supabase/functions/_shared/validar.ts'
import { useApp } from '../lib/contexto.ts'

export interface ValorProyecto { id: string | null; nuevo: string | null }

/** Si se escribió un proyecto nuevo, prepara su creación junto con lo que se está guardando. */
export function resolverProyecto(v: ValorProyecto, d: Datos, espacio: Espacio): { id: string | null; cambios: Cambio[]; proyectos: Proyecto[] } {
  if (v.nuevo === null) return { id: v.id, cambios: [], proyectos: d.proyectos }
  const p = validarProyecto({ id: crypto.randomUUID(), espacio, nombre: v.nuevo, color: colorLibre(d.proyectos), creado: new Date().toISOString() }, d)
  return { id: p.id, cambios: [{ tabla: 'proyectos', antes: null, despues: p }], proyectos: [...d.proyectos, p] }
}

export function CampoProyecto({ valor, alCambiar, etiqueta = 'Proyecto', oculta = false }: {
  valor: ValorProyecto; alCambiar: (v: ValorProyecto) => void; etiqueta?: string; oculta?: boolean
}) {
  const { datos } = useApp()
  const existe = datos.proyectos.some((p) => p.id === valor.id)
  return (
    <>
      <label className="campo">
        <span className={oculta ? 'solo-lector' : undefined}>{etiqueta}</span>
        <select value={valor.nuevo !== null ? '+' : existe ? valor.id! : ''}
          onChange={(e) => alCambiar(e.target.value === '+' ? { id: null, nuevo: '' } : { id: e.target.value || null, nuevo: null })}>
          <option value="">Sin proyecto</option>
          {datos.proyectos.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
          <option value="+">Nuevo proyecto…</option>
        </select>
      </label>
      {valor.nuevo !== null && (
        <label className="campo">
          <span className={oculta ? 'solo-lector' : undefined}>Nombre del proyecto nuevo</span>
          <input autoFocus maxLength={60} placeholder="Nombre del proyecto" value={valor.nuevo} onChange={(e) => alCambiar({ id: null, nuevo: e.target.value })} />
        </label>
      )}
    </>
  )
}
