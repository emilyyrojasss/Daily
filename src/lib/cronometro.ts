import type { Cronometro } from '../../supabase/functions/_shared/tipos.ts'
import { fechaDe, horaDe } from '../../supabase/functions/_shared/fechas.ts'

export function textoTiempo(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000)), dos = (n: number) => String(n).padStart(2, '0')
  return `${Math.floor(s / 3600)}:${dos(Math.floor(s / 60) % 60)}:${dos(s % 60)}`
}

/** Qué anotar al terminar. Si `aviso` o `completar` vienen, hay que abrir el formulario. */
export function terminar(c: Cronometro, ahora: Date) {
  const arranque = new Date(c.inicio)
  const fecha = fechaDe(arranque), inicio = horaDe(arranque), fin = horaDe(ahora)
  if (fecha !== fechaDe(ahora)) {
    return { fecha, inicio, fin: inicio < '23:59' ? '23:59' : '', completar: true, aviso: `El cronómetro pasó de medianoche: empezó a las ${inicio} y son las ${fin}. Revisá la fecha y las horas antes de guardar.` }
  }
  if (fin <= inicio) return { fecha, inicio: '', fin: '', completar: true, aviso: 'Pasó menos de un minuto. Poné las horas a mano o dejalas vacías.' }
  return { fecha, inicio, fin, completar: !c.titulo.trim(), aviso: c.titulo.trim() ? '' : 'Contá qué hiciste para guardarlo.' }
}
