import { createContext, use } from 'react'
import type { Actividad, Cambio, Datos, Espacio, EspacioDato, Evento } from '../../supabase/functions/_shared/tipos.ts'
import type { Forma } from '../secciones/FormPlan.tsx'

export interface Aviso { mensaje: string; accion?: string; alTocar?: () => void }
/** Lo que se pasa al formulario de actividad. */
export interface Borrador extends Partial<Omit<Actividad, 'id' | 'creado'>> {
  original?: Actividad
  /** Si se guarda, también se borra el cronómetro. */
  deCronometro?: boolean
  /** Si se guarda, se quita de la agenda. */
  deEvento?: Evento
  aviso?: string
  nuevoProyecto?: string | null
  /** Lo que ya traía escrito al reabrirse después de cerrarlo sin guardar. */
  recuperado?: boolean
}
export interface Contexto {
  espacio: Espacio
  esp: EspacioDato
  /** Lo del espacio abierto. */
  datos: Datos
  /** Lo de todos los espacios. */
  todo: Datos
  /** El espacio libre de la portada, para «EnPortada». */
  portada: HTMLElement | null
  hoy: string
  hora: string
  /** Guarda y, si hay mensaje, avisa (con «Deshacer» salvo que se diga que no). Lanza si falla. */
  guardar: (c: Cambio[], mensaje?: string, deshacer?: boolean) => Promise<void>
  /** Igual que guardar, pero muestra el error como aviso. Devuelve si salió bien. */
  intentar: (c: Cambio[], mensaje?: string, deshacer?: boolean) => Promise<boolean>
  avisar: (a: Aviso) => void
  /** Abre el formulario. Si el borrador es de otro espacio, cambia a ese. */
  anotar: (b?: Borrador) => void
  /** Abre el chat y le manda este texto. */
  verPendiente: (id: string) => void
  /** Abre el formulario de algo del perfil: evento, hábito, meta, movimiento… */
  planear: (f: Forma) => void
  irA: (fecha: string, modo?: 'dia' | 'semana' | 'mes') => void
}
export const ContextoApp = createContext<Contexto>(null!)
export const useApp = () => use(ContextoApp)
