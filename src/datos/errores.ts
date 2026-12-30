import { ErrorSimple } from '../../supabase/functions/_shared/validar.ts'

/** Traduce cualquier error a algo que se entienda. */
export function explicar(e: unknown): string {
  if (e instanceof ErrorSimple) return e.message
  const x = (e ?? {}) as { code?: string; message?: string; details?: string; name?: string }
  const m = x.message ?? ''
  if (!navigator.onLine || /failed to fetch|load failed|networkerror/i.test(m)) return 'No hay conexión a internet. Lo que escribiste sigue aquí: probá de nuevo en un momento.'
  if (x.code === 'P0002') return m
  if (x.code === '23505') return /cronometro/.test(m) ? 'Ya hay un cronómetro andando.' : 'Ya existe uno con ese nombre.'
  if (x.code === '23503') return /espacio/.test(m) ? 'Ese espacio cambió en otra computadora. Recargá la página y probá de nuevo.' : 'Ese proyecto ya no existe. Elegí otro.'
  if (x.code === '23514' || x.code === '22001' || x.code === '22007') return 'Hay un dato que no es válido. Revisá el texto, la fecha y las horas.'
  if (x.code === '42501' || x.code === 'PGRST301' || x.code === 'PGRST303') return 'Tu sesión se venció. Volvé a entrar.'
  return 'No se pudo guardar. Probá de nuevo en un momento.'
}
