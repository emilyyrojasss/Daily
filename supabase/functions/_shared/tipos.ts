// Tipos que comparten la app y las Edge Functions.
export const COLORES = {
  baya: '#800244',
  frambuesa: '#C20158',
  naranja: '#E35602',
  ocre: '#E3A73E',
  oliva: '#D4C10F',
  lavanda: '#D2A8DA',
} as const
export type Color = keyof typeof COLORES
export const NOMBRES_COLOR = Object.keys(COLORES) as Color[]

/** Solo para los bloques de Mi horario: cada color con uno más claro y uno más oscuro. */
export const TONOS = {
  'baya-claro': '#AD4A7E', 'frambuesa-claro': '#E5578F', 'naranja-claro': '#F58B4C', 'ocre-claro': '#F3D595', 'oliva-claro': '#EBE17E', 'lavanda-claro': '#EBD6EF',
  ...COLORES,
  'baya-oscuro': '#4A0027', 'frambuesa-oscuro': '#9C0046', 'naranja-oscuro': '#A63E00', 'ocre-oscuro': '#A8741A', 'oliva-oscuro': '#8C7F00', 'lavanda-oscuro': '#97659F',
} as const
export type Tono = keyof typeof TONOS
/** Un proyecto usa un color de la paleta o un código propio, como #1A73E8. */
export type ColorProyecto = Color | `#${string}`
export const NOMBRES_TONO = Object.keys(TONOS) as Tono[]

/** Una parte de la vida que se lleva por separado. La persona las crea, las cambia y las elimina. */
export type Espacio = string
export const ICONOS_ESPACIO = ['trabajo', 'u', 'personal', 'libro', 'estrella', 'casa', 'camara', 'dinero'] as const
export interface EspacioDato {
  id: Espacio
  nombre: string
  detalle: string
  icono: (typeof ICONOS_ESPACIO)[number]
  color: ColorProyecto
  /** El de Mi horario, mientras no se cambie el color. null: el mismo. */
  color_horario: Color | null
  creado: string
}
/** Con los que se empieza. */
export const ESPACIOS_INICIALES: EspacioDato[] = [
  { id: 'trabajo', nombre: 'Trabajo', detalle: 'Clientes, entregas y proyectos', icono: 'trabajo', color: 'frambuesa', color_horario: null, creado: '2026-01-01T00:00:00.000Z' },
  { id: 'u', nombre: 'Vē', detalle: 'Cursos, tareas y exámenes', icono: 'u', color: 'lavanda', color_horario: 'baya', creado: '2026-01-01T00:00:00.001Z' },
  { id: 'personal', nombre: 'Personal', detalle: 'Tus cosas, metas y vueltas', icono: 'personal', color: 'oliva', color_horario: 'naranja', creado: '2026-01-01T00:00:00.002Z' },
]

export type Estado = 'listo' | 'proceso'
export type Prioridad = 'alta' | 'media' | 'baja'

export interface Proyecto { id: string; nombre: string; color: ColorProyecto; espacio: Espacio; creado: string }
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

/** Algo fijo del horario semanal: se repite todas las semanas en esos días. */
export interface Bloque {
  id: string
  espacio: Espacio
  titulo: string
  /** null: el del espacio. */
  color: Tono | null
  dias: number[] // 0 es lunes, 6 es domingo
  inicio: string // HH:MM
  fin: string
  creado: string
}

/** Algo agendado. Es de la persona, no de un espacio. Con `repite`, `fecha` es la primera vez. */
export interface Evento { id: string; titulo: string; color: Color; fecha: string; inicio: string | null; fin: string | null; repite: 'semana' | 'mes' | 'anio' | null; nota: string; creado: string }
export interface Habito { id: string; nombre: string; color: ColorProyecto; hechos: string[]; creado: string }
/** Con `objetivo` se mide con un número; sin él, solo se marca. */
export interface Meta { id: string; mes: string; texto: string; objetivo: number | null; avance: number; hecha: boolean; creado: string }
export interface Movimiento { id: string; tipo: 'gasto' | 'ingreso'; monto: number; categoria: string; detalle: string; fecha: string; creado: string }
export interface Ahorro { id: string; nombre: string; objetivo: number; ahorrado: number; fecha_meta: string | null; creado: string }
export type Moneda = 'CRC' | 'USD'
/** Uno por persona. `topes`: lo máximo al mes en cada categoría. */
export interface Perfil { nombre: string; moneda: Moneda; presupuesto: number | null; topes?: Record<string, number> }

export interface Datos {
  espacios: EspacioDato[]
  proyectos: Proyecto[]
  actividades: Actividad[]
  pendientes: Pendiente[]
  cronometro: Cronometro | null
  horario: Bloque[]
  eventos: Evento[]
  habitos: Habito[]
  metas: Meta[]
  movimientos: Movimiento[]
  ahorros: Ahorro[]
  perfil: Perfil | null
}
export const PLAN_VACIO = { eventos: [], habitos: [], metas: [], movimientos: [], ahorros: [], perfil: null } satisfies Partial<Datos>

/** Un cambio: sin `antes` crea, sin `despues` elimina, con los dos edita. */
export type Cambio =
  | { tabla: 'espacios'; antes: EspacioDato | null; despues: EspacioDato | null }
  | { tabla: 'proyectos'; antes: Proyecto | null; despues: Proyecto | null }
  | { tabla: 'actividades'; antes: Actividad | null; despues: Actividad | null }
  | { tabla: 'pendientes'; antes: Pendiente | null; despues: Pendiente | null }
  | { tabla: 'horario'; antes: Bloque | null; despues: Bloque | null }
  | { tabla: 'eventos'; antes: Evento | null; despues: Evento | null }
  | { tabla: 'habitos'; antes: Habito | null; despues: Habito | null }
  | { tabla: 'metas'; antes: Meta | null; despues: Meta | null }
  | { tabla: 'movimientos'; antes: Movimiento | null; despues: Movimiento | null }
  | { tabla: 'ahorros'; antes: Ahorro | null; despues: Ahorro | null }
  | { tabla: 'perfil'; antes: Perfil | null; despues: Perfil | null }
  | { tabla: 'cronometro'; antes: Cronometro | null; despues: Cronometro | null }
