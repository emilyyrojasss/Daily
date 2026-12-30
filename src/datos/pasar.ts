import { ESPACIOS_INICIALES, type Cambio, type Datos } from '../../supabase/functions/_shared/tipos.ts'

const LISTAS = ['proyectos', 'actividades', 'pendientes', 'horario', 'eventos', 'habitos', 'metas', 'movimientos', 'ahorros'] as const
export const cuantas = (d: Datos) => LISTAS.reduce((n, t) => n + d[t].length, 0)

/** Lo que se anotó en modo de prueba, listo para guardarse en una cuenta que todavía está vacía. */
export function cambiosParaPasar(local: Datos, cuenta: Datos): Cambio[] {
  if (cuantas(cuenta) || !(cuantas(local) || local.perfil)) return []
  const c: Cambio[] = []
  // Primero los espacios y los proyectos: lo demás los menciona.
  for (const e of local.espacios) {
    const antes = cuenta.espacios.find((x) => x.id === e.id) ?? null, inicial = ESPACIOS_INICIALES.find((x) => x.id === e.id)
    if (!antes || !inicial || JSON.stringify(e) !== JSON.stringify(inicial)) c.push({ tabla: 'espacios', antes, despues: e })
  }
  for (const t of LISTAS) for (const x of local[t]) c.push({ tabla: t, antes: null, despues: x } as Cambio)
  if (local.perfil) c.push({ tabla: 'perfil', antes: cuenta.perfil, despues: local.perfil })
  if (local.cronometro && !cuenta.cronometro) c.push({ tabla: 'cronometro', antes: null, despues: local.cronometro })
  for (const e of cuenta.espacios) if (!local.espacios.some((x) => x.id === e.id)) c.push({ tabla: 'espacios', antes: e, despues: null })
  return c
}
