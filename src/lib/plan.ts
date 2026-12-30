import type { Evento, Moneda, Movimiento } from '../../supabase/functions/_shared/tipos.ts'
import { diaSemana, rangoMes, sumarDias } from '../../supabase/functions/_shared/fechas.ts'

/** Si el evento cae ese día. Los del 29, 30 o 31 pasan al último día en los meses más cortos. */
export function ocurre(e: Evento, f: string) {
  if (f === e.fecha) return true
  if (!e.repite || f < e.fecha) return false
  if (e.repite === 'semana') return diaSemana(f) === diaSemana(e.fecha)
  if (e.repite === 'anio' && f.slice(5, 7) !== e.fecha.slice(5, 7)) return false
  const d = e.fecha.slice(8), ultimo = rangoMes(f)[1].slice(8)
  return f.slice(8) === (d > ultimo ? ultimo : d)
}
export interface Cita { e: Evento; fecha: string }
export function eventosEntre(l: Evento[], desde: string, hasta: string): Cita[] {
  const r: Cita[] = []
  for (let f = desde; f <= hasta; f = sumarDias(f, 1))
    r.push(...l.filter((e) => ocurre(e, f)).sort((a, b) => (a.inicio ?? '').localeCompare(b.inicio ?? '')).map((e) => ({ e, fecha: f })))
  return r
}

/** Días seguidos. Si hoy todavía no se marcó, la racha sigue viva desde ayer. */
export function racha(hechos: string[], hoy: string) {
  const s = new Set(hechos)
  let f = s.has(hoy) ? hoy : sumarDias(hoy, -1), n = 0
  while (s.has(f)) { n++; f = sumarDias(f, -1) }
  return n
}

export const CATEGORIAS = {
  gasto: ['Comida', 'Casa', 'Transporte', 'Estudios', 'Salud', 'Salidas', 'Compras', 'Suscripciones', 'Ahorro', 'Otros'],
  ingreso: ['Salario', 'Freelance', 'Regalo', 'Otros'],
}

/** Lo escrito, como número: acepta 25000, 25.000, 25 000, 12,50 y ₡1.250.000,75. NaN si no se entiende. */
export function leerMonto(t: string): number {
  let s = t.replace(/[₡$\s\u00a0\u202f]/g, '')
  if (!/^\d[\d.,]*$/.test(s)) return NaN
  if (/^\d{1,3}([.,])\d{3}(\1\d{3})*$/.test(s)) return Number(s.replace(/[.,]/g, ''))
  const i = Math.max(s.lastIndexOf('.'), s.lastIndexOf(','))
  if (i >= 0) s = `${s.slice(0, i).replace(/[.,]/g, '')}.${s.slice(i + 1)}`
  return Number(s)
}
export const numeroTexto = (n: number) => {
  const [e, d] = (Math.round(Math.abs(n) * 100) / 100).toString().split('.')
  return `${n < 0 ? '−' : ''}${e.replace(/\B(?=(\d{3})+$)/g, '\u00a0')}${d ? `,${d}` : ''}`
}
export const dinero = (n: number, m: Moneda) => `${n < 0 ? '−' : ''}${m === 'USD' ? '$' : '₡'}${numeroTexto(Math.abs(n))}`

export function resumenMes(l: Movimiento[], mes: string) {
  const lista = l.filter((m) => m.fecha.startsWith(mes)).sort((a, b) => b.fecha.localeCompare(a.fecha) || b.creado.localeCompare(a.creado))
  const suma = (t: Movimiento['tipo']) => lista.filter((m) => m.tipo === t).reduce((s, m) => s + m.monto, 0)
  const por = new Map<string, number>()
  for (const m of lista) if (m.tipo === 'gasto') por.set(m.categoria, (por.get(m.categoria) ?? 0) + m.monto)
  const entro = suma('ingreso'), salio = suma('gasto')
  return { lista, entro, salio, queda: entro - salio, categorias: [...por].map(([nombre, total]) => ({ nombre, total })).sort((a, b) => b.total - a.total) }
}
