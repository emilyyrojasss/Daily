import { minutos, sumarDias } from './fechas.ts'
import type { Actividad, Pendiente } from './tipos.ts'

/** Texto del recordatorio de las 5:05 p. m. */
export function textoRecordatorio(hoy: string, actividades: Pick<Actividad, 'inicio' | 'fin'>[], pendientes: Pick<Pendiente, 'fecha_limite'>[]): { titulo: string; cuerpo: string } {
  const m = actividades.reduce((s, a) => s + (a.inicio && a.fin ? minutos(a.fin) - minutos(a.inicio) : 0), 0)
  const h = Math.floor(m / 60), r = m % 60, horas = [h && `${h} h`, r && `${r} min`].filter(Boolean).join(' ')
  const n = actividades.length, manana = sumarDias(hoy, 1)
  const cuenta = (f: (x: string) => boolean) => pendientes.filter((p) => p.fecha_limite && f(p.fecha_limite)).length
  const partes = [[cuenta((x) => x < hoy), 'atrasado'], [cuenta((x) => x === hoy), 'para hoy'], [cuenta((x) => x === manana), 'para mañana']]
    .filter(([c]) => c).map(([c, t]) => `${c} ${t === 'atrasado' && c !== 1 ? 'atrasados' : t}`)
  const total = pendientes.filter((p) => p.fecha_limite && p.fecha_limite <= manana).length
  return {
    titulo: n ? 'Así va tu día' : '¿Qué hiciste hoy?',
    cuerpo: (n ? `Llevás ${n} ${n === 1 ? 'actividad' : 'actividades'}${horas ? ` y ${horas}` : ''}.` : 'Todavía no anotaste nada. Tomate un minuto para dejarlo listo.')
      + (partes.length ? ` ${total === 1 ? 'Pendiente' : 'Pendientes'}: ${partes.join(', ')}.` : ''),
  }
}
