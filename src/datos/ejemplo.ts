// Solo al programar: mientras el horario esté vacío, Inicio muestra uno inventado. Lo inventado nunca se guarda; lo que agregue la persona, sí.
import { aplicarCambios } from '../../supabase/functions/_shared/cambios.ts'
import type { Bloque, Cambio, Datos, Espacio } from '../../supabase/functions/_shared/tipos.ts'
import type { Origen } from './almacen.ts'

const FILAS: [Espacio, string, number[], string, string][] = [
  ['trabajo', 'Trabajo', [0, 2, 4], '08:00', '12:00'],
  ['trabajo', 'Trabajo', [0, 2, 4], '13:00', '16:00'],
  ['personal', 'Almuerzo', [0, 1, 2, 3, 4], '12:00', '13:00'],
  ['u', 'Tipografía', [1], '08:00', '11:00'],
  ['u', 'Diseño editorial', [3], '08:00', '11:00'],
  ['u', 'Taller de marca', [1, 3], '13:00', '16:00'],
  ['personal', 'Gimnasio', [0, 2, 4], '17:00', '18:30'],
  ['u', 'Estudiar', [1, 3], '17:00', '19:00'],
  ['u', 'Proyecto final', [5], '09:00', '12:00'],
  ['personal', 'Vueltas', [5], '13:00', '15:00'],
  ['personal', 'Familia', [6], '11:00', '16:00'],
]

export function conEjemplo(real: Origen): Origen {
  let horario: Bloque[] = FILAS.map(([espacio, titulo, dias, inicio, fin]) => ({ id: `ejemplo-${crypto.randomUUID()}`, espacio, titulo, color: null, dias, inicio, fin, creado: '' }))
  return {
    ...real,
    async cargar() { const d = await real.cargar(); return d.horario.length ? d : { ...d, horario: horario.filter((b) => d.espacios.some((e) => e.id === b.espacio)) } },
    async guardar(cambios) {
      const inventado = (c: Cambio) => c.tabla === 'horario' && (c.antes ?? c.despues)!.id.startsWith('ejemplo-')
      const deHorario = cambios.filter(inventado), resto = cambios.filter((c) => !inventado(c))
      if (resto.length) await real.guardar(resto)
      horario = aplicarCambios({ espacios: [], proyectos: [], actividades: [], pendientes: [], cronometro: null, horario } as Datos, deHorario).horario
    },
  }
}
