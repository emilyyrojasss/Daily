import type { Actividad, Bloque, Color, ColorProyecto, Datos, Pendiente, Prioridad, Proyecto } from '../../supabase/functions/_shared/tipos.ts'
import { aHora, diaSemana, minutos, sumarDias } from '../../supabase/functions/_shared/fechas.ts'

export const duracion = (a: Pick<Actividad, 'inicio' | 'fin'>) => (a.inicio && a.fin ? minutos(a.fin) - minutos(a.inicio) : 0)
export const enRango = <T extends { fecha: string }>(l: T[], desde: string, hasta: string) => l.filter((a) => a.fecha >= desde && a.fecha <= hasta)
export const totalMin = (l: Actividad[]) => l.reduce((s, a) => s + duracion(a), 0)

/** 150 → «2 h 30 min» */
export function textoHoras(m: number) {
  const h = Math.floor(m / 60), r = m % 60
  return h && r ? `${h} h ${r} min` : r ? `${r} min` : `${h} h`
}
/** 150 → «2,5 h» */
export const horasCortas = (m: number) => `${(Math.round((m / 60) * 10) / 10).toString().replace('.', ',')} h`

export interface FilaProyecto { id: string | null; nombre: string; color: ColorProyecto | 'ninguno'; minutos: number }
/** Todos los proyectos, aunque estén en 0. «Sin proyecto» sale solo si tiene horas. */
export function porProyecto(l: Actividad[], proyectos: Proyecto[]): FilaProyecto[] {
  const suma = new Map<string | null, number>()
  const existe = new Set(proyectos.map((p) => p.id))
  for (const a of l) { const k = a.proyecto_id && existe.has(a.proyecto_id) ? a.proyecto_id : null; suma.set(k, (suma.get(k) ?? 0) + duracion(a)) }
  const filas: FilaProyecto[] = proyectos.map((p) => ({ id: p.id, nombre: p.nombre, color: p.color, minutos: suma.get(p.id) ?? 0 }))
  if (suma.get(null)) filas.push({ id: null, nombre: 'Sin proyecto', color: 'ninguno', minutos: suma.get(null)! })
  return filas.sort((a, b) => b.minutos - a.minutos || Number(!a.id) - Number(!b.id) || a.nombre.localeCompare(b.nombre, 'es'))
}

export function sinProyecto(titulo: string, proyecto?: string) {
  const t = titulo.trim()
  if (!proyecto || t.slice(-proyecto.length).toLowerCase() !== proyecto.toLowerCase()) return t
  const resto = t.slice(0, -proyecto.length), corto = resto.replace(/\s+(de|para|en|con)\s+$/i, '')
  return corto !== resto && corto.trim() ? corto.trim() : t
}

const NEXOS = /^(a|al|con|de|del|desde|e|en|hasta|incluyendo|o|para|pero|por|que|según|sin|sobre|u|y)$/i
const LARGO = 28, ESTRECHO = 16
/** El título resumido para el calendario: sin el proyecto, sin paréntesis y, si es largo, solo la idea principal. No cambia lo guardado. */
export function tituloCorto(titulo: string, proyecto?: string, estrecho = false): string {
  const sin = sinProyecto(titulo, proyecto), t = sin.replace(/\s*\([^)]*\)/g, '').trim() || sin
  const largo = estrecho ? ESTRECHO : LARGO
  if (t.length <= largo) return t
  const palabras = t.split(/\s+/)
  let corto = ''
  // Se corta donde empieza un complemento, nunca a media idea: «Íconos nuevos | en toda la app».
  for (let i = 1; i < palabras.length; i++) {
    const antes = palabras.slice(0, i).join(' ')
    if (antes.length > largo) break
    if ((NEXOS.test(palabras[i]) && !NEXOS.test(palabras[i - 1])) || /[,;:.]$/.test(palabras[i - 1])) corto = antes
  }
  return corto.replace(/[,;:.]$/, '') || (estrecho ? tituloCorto(titulo, proyecto) : t)
}

export const ordenDia = (a: Actividad, b: Actividad) =>
  (a.inicio ?? '99') < (b.inicio ?? '99') ? -1 : (a.inicio ?? '99') > (b.inicio ?? '99') ? 1 : a.creado < b.creado ? -1 : a.creado > b.creado ? 1 : 0

const RUEDA: Color[] = ['naranja', 'frambuesa', 'baya', 'lavanda', 'ocre', 'oliva']
/** Un color distinto por actividad del día; el inicial avanza uno por cada día de la semana. */
export function coloresDelDia(fecha: string, delDia: Actividad[]): Map<string, Color> {
  return new Map([...delDia].sort(ordenDia).map((a, i) => [a.id, RUEDA[(diaSemana(fecha) + i) % RUEDA.length]]))
}

const PESO: Record<Prioridad, number> = { alta: 0, media: 1, baja: 2 }
export const ordenPendientes = (a: Pendiente, b: Pendiente) =>
  Number(a.hecho) - Number(b.hecho)
  || (a.fecha_limite ?? '9999').localeCompare(b.fecha_limite ?? '9999')
  || (a.prioridad ? PESO[a.prioridad] : 3) - (b.prioridad ? PESO[b.prioridad] : 3)
  || b.creado.localeCompare(a.creado)

export function cuando(fecha: string, hoy: string) {
  return fecha < hoy ? 'atrasado' : fecha === hoy ? 'hoy' : fecha === sumarDias(hoy, 1) ? 'mañana' : null
}

/** Para algo de hoy: desde donde terminó lo último hasta ahora. */
/** Al tocar «Agregar hora»: una hora de punto de partida, para corregirla en lugar de escribirla desde cero. */
export function sugerirHoras(d: Datos, fecha: string, hoy: string, ahora: string): { inicio: string; fin: string } {
  const p = proponerHoras(d, fecha, hoy, ahora)
  if (p.inicio) return p
  const ultimo = d.actividades.filter((a) => a.fecha === fecha && a.fin).map((a) => a.fin!).sort().at(-1), m = minutos(ahora)
  if (fecha === hoy && m >= 60) return { inicio: aHora(m - 60), fin: ahora }
  return ultimo && ultimo < '22:59' ? { inicio: ultimo, fin: aHora(minutos(ultimo) + 60) } : { inicio: '09:00', fin: '10:00' }
}
export function proponerHoras(d: Datos, fecha: string, hoy: string, ahora: string): { inicio: string; fin: string } {
  const ultimo = fecha === hoy ? d.actividades.filter((a) => a.fecha === hoy && a.fin).map((a) => a.fin!).sort().at(-1) : undefined
  return ultimo && ultimo < ahora ? { inicio: ultimo, fin: ahora } : { inicio: '', fin: '' }
}

/** Horario semanal: lo de un día, en orden. */
export const delDia = (h: Bloque[], dia: number) => h.filter((b) => b.dias.includes(dia)).sort((a, b) => a.inicio.localeCompare(b.inicio))
/** Minutos por semana, contando cada día en que se repite. */
export const minutosHorario = (h: Bloque[]) => h.reduce((s, b) => s + (minutos(b.fin) - minutos(b.inicio)) * b.dias.length, 0)
/** Lo que está pasando ahora según el horario, y lo que sigue hoy. */
export function ahoraYSigue(h: Bloque[], dia: number, hora: string) {
  const l = delDia(h, dia)
  return { ahora: l.find((b) => b.inicio <= hora && hora < b.fin), sigue: l.find((b) => b.inicio > hora) }
}
