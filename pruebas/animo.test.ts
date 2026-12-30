import { expect, test } from 'vitest'
import { sumarDias } from '../supabase/functions/_shared/fechas.ts'
import { fraseDe, versiculoDe } from '../src/lib/animo.ts'

test('la frase es fija en el día y no se repite en 60 días, aunque cambie el año', () => {
  const dias = Array.from({ length: 60 }, (_, i) => sumarDias('2026-12-29', i))
  expect(fraseDe(dias[0])).toBe(fraseDe(dias[0]))
  expect(new Set(dias.map(fraseDe)).size).toBe(60)
})

test('cada día trae un versículo, sin repetir hasta que salgan todos', () => {
  const v = Array.from({ length: 46 }, (_, i) => versiculoDe(sumarDias('2026-12-29', i)))
  expect(new Set(v.map((x) => x.cita)).size).toBe(46)
  for (const x of v) expect(x.cita).toMatch(/^[\p{L}\d ]+ \d+:\d+(-\d+)?$/u)
})
