import type { Cambio, Datos, Espacio, Proyecto } from '../../supabase/functions/_shared/tipos.ts'
import { colorLibre, validarProyecto } from '../../supabase/functions/_shared/validar.ts'
import { useApp } from '../lib/contexto.ts'
import { Desplegable } from './Desplegable.tsx'

export interface ValorProyecto { id: string | null; nuevo: string | null }

/** Si se escribió un proyecto nuevo, prepara su creación junto con lo que se está guardando. */
export function resolverProyecto(v: ValorProyecto, d: Datos, espacio: Espacio): { id: string | null; cambios: Cambio[]; proyectos: Proyecto[] } {
  if (v.nuevo === null) return { id: v.id, cambios: [], proyectos: d.proyectos }
  const p = validarProyecto({ id: crypto.randomUUID(), espacio, nombre: v.nuevo, color: colorLibre(d.proyectos), creado: new Date().toISOString() }, d)
  return { id: p.id, cambios: [{ tabla: 'proyectos', antes: null, despues: p }], proyectos: [...d.proyectos, p] }
}

export function CampoProyecto({ valor, alCambiar, etiqueta = 'Proyecto', oculta = false, clase = 'campo' }: {
  valor: ValorProyecto; alCambiar: (v: ValorProyecto) => void; etiqueta?: string; oculta?: boolean; clase?: string
}) {
  const { datos } = useApp()
  const existe = datos.proyectos.some((p) => p.id === valor.id)
  return (
    <>
      <label className={clase}>
        <span className={oculta ? 'solo-lector' : undefined}>{etiqueta}</span>
        <Desplegable etiqueta={etiqueta} valor={valor.nuevo !== null ? '+' : existe ? valor.id! : ''} alCambiar={(x) => alCambiar(x === '+' ? { id: null, nuevo: '' } : { id: x || null, nuevo: null })}
          opciones={[{ valor: '', nombre: 'Sin proyecto', ...(clase === 'casilla' && { icono: 'proyectos' as const }) }, ...datos.proyectos.map((p) => ({ valor: p.id, nombre: p.nombre, color: p.color })), { valor: '+', nombre: 'Nuevo proyecto…' }]} />
      </label>
      {valor.nuevo !== null && (
        <label className={`${clase} nuevo`}>
          <span className={oculta ? 'solo-lector' : undefined}>Nombre del proyecto nuevo</span>
          <input autoFocus maxLength={60} placeholder="Nombre del proyecto" value={valor.nuevo} onChange={(e) => alCambiar({ id: null, nuevo: e.target.value })} />
        </label>
      )}
    </>
  )
}
