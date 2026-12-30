import type { Actividad } from '../../supabase/functions/_shared/tipos.ts'
import { minutos } from '../../supabase/functions/_shared/fechas.ts'

/** Posición dentro de la columna del día, en porcentaje. */
export interface Lugar { izquierda: number; ancho: number; capa: number }
type ConHoras = Pick<Actividad, 'id' | 'inicio' | 'fin'>
interface Pieza { a: ConHoras; i: number; f: number; columna: number; grupo: Grupo }
interface Grupo { piezas: Pieza[]; nivel: number; columnas: number }

const CERCA = 45, SANGRIA = 14, NIVEL_MAX = 4
const chocan = (x: { i: number; f: number }, y: { i: number; f: number }) => x.i < y.f && y.i < x.f

/**
 * Día: todo lo que se traslapa va lado a lado.
 * Semana: lado a lado si empiezan con menos de 45 min de diferencia; si no, en cascada.
 */
export function ubicar(lista: ConHoras[], modo: 'dia' | 'semana'): Map<string, Lugar> {
  const piezas: Pieza[] = [], grupos: Grupo[] = []
  const orden = lista.filter((a) => a.inicio && a.fin).sort((a, b) => minutos(a.inicio!) - minutos(b.inicio!) || minutos(b.fin!) - minutos(a.fin!))
  for (const a of orden) {
    const p = { a, i: minutos(a.inicio!), f: minutos(a.fin!), columna: 0 } as Pieza
    const antes = piezas.filter((x) => chocan(x, p))
    const vecina = antes.filter((x) => modo === 'dia' || p.i - x.i < CERCA).at(-1)
    let g = vecina?.grupo
    if (!g) {
      g = { piezas: [], nivel: antes.length ? Math.min(NIVEL_MAX, Math.max(...antes.map((x) => x.grupo.nivel)) + 1) : 0, columnas: 1 }
      grupos.push(g)
    }
    while (g.piezas.some((x) => x.columna === p.columna && chocan(x, p))) p.columna++
    g.columnas = Math.max(g.columnas, p.columna + 1)
    p.grupo = g
    g.piezas.push(p)
    piezas.push(p)
  }
  return new Map(piezas.map((p, capa) => {
    const base = p.grupo.nivel * SANGRIA, ancho = (100 - base) / p.grupo.columnas
    return [p.a.id, { izquierda: base + p.columna * ancho, ancho, capa: capa + 1 }]
  }))
}
