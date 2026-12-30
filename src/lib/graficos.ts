import { diaSemana, lunesDe, minutos, rangoMes, sumarDias, sumarMeses } from '../../supabase/functions/_shared/fechas.ts'
import type { Actividad } from '../../supabase/functions/_shared/tipos.ts'
import { duracion } from './horas.ts'

export type Periodo = 'semana' | 'mes' | 'todo'
export interface Tramo { desde: string; hasta: string; tipo: 'dia' | 'semana' | 'mes' }

/** Las fechas de un periodo. «Todo» va de lo primero anotado hasta hoy, o hasta lo último si es futuro. */
export function rangoDe(p: Periodo, ancla: string, l: Actividad[], hoy: string): [string, string] {
  if (p === 'semana') { const d = lunesDe(ancla); return [d, sumarDias(d, 6)] }
  if (p === 'mes') return rangoMes(ancla)
  return l.reduce<[string, string]>(([a, b], x) => [x.fecha < a ? x.fecha : a, x.fecha > b ? x.fecha : b], [hoy, hoy])
}

/** Las columnas de la gráfica: por día en la semana y el mes; en «todo», por semana o, si es mucho tiempo, por mes. */
export function tramos(p: Periodo, desde: string, hasta: string): Tramo[] {
  const r: Tramo[] = []
  if (p !== 'todo') { for (let f = desde; f <= hasta; f = sumarDias(f, 1)) r.push({ desde: f, hasta: f, tipo: 'dia' }); return r }
  const fin = lunesDe(hasta), seis = sumarDias(fin, -35)
  let l = lunesDe(desde)
  if (l > seis) l = seis
  for (; l <= fin; l = sumarDias(l, 7)) r.push({ desde: l, hasta: sumarDias(l, 6), tipo: 'semana' })
  if (r.length <= 16) return r
  const meses: Tramo[] = []
  for (let m = rangoMes(desde)[0]; m <= hasta; m = sumarMeses(m, 1)) meses.push({ desde: m, hasta: rangoMes(m)[1], tipo: 'mes' })
  return meses
}

/** Minutos por día de la semana (0 es lunes) y hora del día. Una actividad de 9:30 a 11 suma 30 a las 9 y 60 a las 10. */
export function porHora(l: Actividad[]): number[][] {
  const t = Array.from({ length: 7 }, () => Array<number>(24).fill(0))
  for (const a of l) {
    if (!a.inicio || !a.fin) continue
    const d = diaSemana(a.fecha), fin = minutos(a.fin)
    for (let m = minutos(a.inicio); m < fin; ) { const h = Math.floor(m / 60), n = Math.min(fin, (h + 1) * 60); t[d][h] += n - m; m = n }
  }
  return t
}

/** En qué se fue el tiempo: lo que tiene el mismo título se suma. */
export function porActividad(l: Actividad[], tope = 7): { nombre: string; minutos: number }[] {
  const g = [...Map.groupBy(l.filter((a) => a.inicio), (a) => a.titulo.trim().toLowerCase()).values()]
    .map((x) => ({ nombre: x[0].titulo, minutos: x.reduce((s, a) => s + duracion(a), 0) })).sort((a, b) => b.minutos - a.minutos)
  if (g.length <= tope) return g
  const resto = g.slice(tope - 1)
  return [...g.slice(0, tope - 1), { nombre: `Otras ${resto.length}`, minutos: resto.reduce((s, a) => s + a.minutos, 0) }]
}
