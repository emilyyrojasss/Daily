import { expect, test } from 'vitest'
import type { Actividad } from '../supabase/functions/_shared/tipos.ts'
import { porActividad, porHora, rangoDe, tramos } from '../src/lib/graficos.ts'

const a = (titulo: string, fecha: string, inicio: string | null, fin: string | null): Actividad => ({ id: titulo + fecha, espacio: 'trabajo', titulo, proyecto_id: null, fecha, inicio, fin, nota: '', estado: 'listo', creado: '' })
const HOY = '2026-12-29'

test('periodos y columnas', () => {
  expect(rangoDe('semana', HOY, [], HOY)).toEqual(['2026-12-28', '2027-01-03'])
  expect(rangoDe('mes', '2027-02-10', [], HOY)).toEqual(['2027-02-01', '2027-02-28'])
  expect(rangoDe('todo', HOY, [a('x', '2026-12-01', null, null)], HOY)).toEqual(['2026-12-01', HOY])
  expect(tramos('semana', '2026-12-28', '2027-01-03')).toHaveLength(7)
  const s = tramos('todo', HOY, HOY); expect([s.length, s[0].desde, s[5].desde]).toEqual([6, '2026-11-23', '2026-12-28'])
  const m = tramos('todo', '2026-01-15', HOY); expect([m.length, m[0].desde, m[11].hasta, m[0].tipo]).toEqual([12, '2026-01-01', '2026-12-31', 'mes'])
})
test('reparte por hora y suma lo repetido', () => {
  const l = [a('Uno', '2026-12-28', '09:30', '11:00'), a('uno ', '2026-12-29', '09:00', '10:00'), a('Dos', '2027-01-03', '22:00', '23:59'), a('Tres', HOY, null, null)]
  const h = porHora(l); expect([h[0][9], h[0][10], h[0][11], h[1][9], h[6][23]]).toEqual([30, 60, 0, 60, 59])
  expect(porActividad(l)).toEqual([{ nombre: 'Uno', minutos: 150 }, { nombre: 'Dos', minutos: 119 }])
  expect(porActividad(l, 1)).toEqual([{ nombre: 'Otras 2', minutos: 269 }])
})
