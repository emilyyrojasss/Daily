// Fechas como texto AAAA-MM-DD y horas como HH:MM, siempre en hora de Costa Rica.
export const ZONA = 'America/Costa_Rica'

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'setiembre', 'octubre', 'noviembre', 'diciembre']
const dos = (n: number) => String(n).padStart(2, '0')

const partes = new Intl.DateTimeFormat('en-US', {
  timeZone: ZONA, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
})
function enZona(d: Date) {
  const p: Record<string, string> = {}
  for (const x of partes.formatToParts(d)) p[x.type] = x.value
  return p
}
export const fechaDe = (d: Date = new Date()) => { const p = enZona(d); return `${p.year}-${p.month}-${p.day}` }
export const horaDe = (d: Date = new Date()) => { const p = enZona(d); return `${p.hour}:${p.minute}` }

const aUTC = (f: string) => { const [a, m, d] = f.split('-').map(Number); return new Date(Date.UTC(a, m - 1, d)) }
const deUTC = (d: Date) => `${String(d.getUTCFullYear()).padStart(4, '0')}-${dos(d.getUTCMonth() + 1)}-${dos(d.getUTCDate())}`

export const esFecha = (f: unknown): f is string => typeof f === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(f) && deUTC(aUTC(f)) === f
export const esHora = (h: unknown): h is string => typeof h === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(h)

export function sumarDias(f: string, n: number) { const d = aUTC(f); d.setUTCDate(d.getUTCDate() + n); return deUTC(d) }
export function sumarMeses(f: string, n: number) {
  const d = aUTC(f), dia = d.getUTCDate()
  d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + n)
  const ultimo = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()
  d.setUTCDate(Math.min(dia, ultimo))
  return deUTC(d)
}
/** Lunes = 0 … domingo = 6 */
export const diaSemana = (f: string) => (aUTC(f).getUTCDay() + 6) % 7
export const lunesDe = (f: string) => sumarDias(f, -diaSemana(f))
export const semanaDe = (f: string) => { const l = lunesDe(f); return Array.from({ length: 7 }, (_, i) => sumarDias(l, i)) }
export function rangoMes(f: string): [string, string] {
  const primero = f.slice(0, 8) + '01'
  return [primero, sumarDias(sumarMeses(primero, 1), -1)]
}
/** Semanas completas que cubren el mes. */
export function semanasDelMes(f: string) {
  const [a, b] = rangoMes(f), filas: string[][] = []
  for (let l = lunesDe(a); l <= b; l = sumarDias(l, 7)) filas.push(semanaDe(l))
  return filas
}

export const dia = (f: string) => Number(f.slice(8))
export const nombreDia = (f: string) => DIAS[aUTC(f).getUTCDay()]
export const nombreMes = (f: string) => MESES[Number(f.slice(5, 7)) - 1]
export const mayuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
/** martes, 29 de diciembre */
export const fechaLarga = (f: string) => `${nombreDia(f)}, ${dia(f)} de ${nombreMes(f)}`
/** 29 dic */
export const fechaCorta = (f: string) => `${dia(f)} ${nombreMes(f).slice(0, 3)}`
export const mesLargo = (f: string) => `${mayuscula(nombreMes(f))} ${f.slice(0, 4)}`
export function rangoTexto(a: string, b: string) {
  if (a === b) return `${fechaLarga(a)} de ${a.slice(0, 4)}`
  if (a.slice(0, 7) === b.slice(0, 7)) return `${dia(a)} al ${dia(b)} de ${nombreMes(b)} de ${b.slice(0, 4)}`
  if (a.slice(0, 4) === b.slice(0, 4)) return `${dia(a)} de ${nombreMes(a)} al ${dia(b)} de ${nombreMes(b)} de ${b.slice(0, 4)}`
  return `${dia(a)} de ${nombreMes(a)} de ${a.slice(0, 4)} al ${dia(b)} de ${nombreMes(b)} de ${b.slice(0, 4)}`
}

export const minutos = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5))
export const aHora = (m: number) => { const x = Math.max(0, Math.min(1439, m)); return `${dos(Math.floor(x / 60))}:${dos(x % 60)}` }
