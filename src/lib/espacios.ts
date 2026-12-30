import type { ColorProyecto, Datos, Espacio, EspacioDato } from '../../supabase/functions/_shared/tipos.ts'

const PERDIDO: EspacioDato = { id: '', nombre: 'Otro espacio', detalle: '', icono: 'estrella', color: 'baya', color_horario: null, creado: '' }
export const espacioDe = (d: Pick<Datos, 'espacios'>, id: Espacio): EspacioDato => d.espacios.find((e) => e.id === id) ?? PERDIDO
export const colorHorario = (e: EspacioDato): ColorProyecto => e.color_horario ?? e.color
