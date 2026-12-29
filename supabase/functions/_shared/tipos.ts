// Tipos que comparten la app y las Edge Functions.
export const COLORES = {
  baya: '#761543',
  frambuesa: '#B12556',
  naranja: '#D25F27',
  ocre: '#DBA952',
  oliva: '#D3C342',
  lavanda: '#B998C5',
} as const
export type Color = keyof typeof COLORES
export const NOMBRES_COLOR = Object.keys(COLORES) as Color[]

/** Las partes de la vida que se llevan por separado. */
export const ESPACIOS = {
  trabajo: { nombre: 'Trabajo', color: 'frambuesa', detalle: 'Clientes, entregas y proyectos' },
  u: { nombre: 'La U', color: 'baya', detalle: 'Cursos, tareas y exámenes' },
  personal: { nombre: 'Personal', color: 'naranja', detalle: 'Tus cosas, metas y vueltas' },
} as const satisfies Record<string, { nombre: string; color: Color; detalle: string }>
export type Espacio = keyof typeof ESPACIOS
export const NOMBRES_ESPACIO = Object.keys(ESPACIOS) as Espacio[]

export type Estado = 'listo' | 'proceso'
export type Prioridad = 'alta' | 'media' | 'baja'

export interface Proyecto { id: string; nombre: string; color: Color; espacio: Espacio; creado: string }
export interface Actividad {
  id: string
  espacio: Espacio
  titulo: string
  proyecto_id: string | null
  fecha: string // AAAA-MM-DD
  inicio: string | null // HH:MM
  fin: string | null
  nota: string
  estado: Estado
  creado: string
}
export interface Pendiente {
  id: string
  espacio: Espacio
  texto: string
  proyecto_id: string | null
  fecha_limite: string | null
  prioridad: Prioridad | null
  hecho: boolean
  creado: string
}
export interface Cronometro { espacio: Espacio; titulo: string; proyecto_id: string | null; inicio: string }

export interface Datos {
  proyectos: Proyecto[]
  actividades: Actividad[]
  pendientes: Pendiente[]
  cronometro: Cronometro | null
}

/** Un cambio: sin `antes` crea, sin `despues` elimina, con los dos edita. */
export type Cambio =
  | { tabla: 'proyectos'; antes: Proyecto | null; despues: Proyecto | null }
  | { tabla: 'actividades'; antes: Actividad | null; despues: Actividad | null }
  | { tabla: 'pendientes'; antes: Pendiente | null; despues: Pendiente | null }
  | { tabla: 'cronometro'; antes: Cronometro | null; despues: Cronometro | null }
