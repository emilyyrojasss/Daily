import { expect, test } from 'vitest'
import type { Actividad, Datos } from '../supabase/functions/_shared/tipos.ts'
import { aplicarCambios, invertir, quitarProyecto, soloEspacio } from '../supabase/functions/_shared/cambios.ts'
import * as f from '../supabase/functions/_shared/fechas.ts'
import { validarActividad, validarProyecto } from '../supabase/functions/_shared/validar.ts'
import { terminar, textoTiempo } from '../src/lib/cronometro.ts'
import { coloresDelDia, enRango, porProyecto, proponerHoras, textoHoras, totalMin } from '../src/lib/horas.ts'
import { ubicar } from '../src/lib/traslapes.ts'

let n = 0
const act = (inicio: string | null, fin: string | null, x: Partial<Actividad> = {}): Actividad =>
  ({ id: `a${++n}`, espacio: 'trabajo', titulo: 't', proyecto_id: null, fecha: '2026-12-28', inicio, fin, nota: '', estado: 'listo', creado: String(n).padStart(4, '0'), ...x })
const P = { id: 'p', espacio: 'trabajo' as const, nombre: 'Uno', color: 'baya' as const, creado: '' }
const datos = (x: Partial<Datos> = {}): Datos => ({ proyectos: [P], actividades: [], pendientes: [], cronometro: null, ...x })

test('horas: suma, texto, proyectos en cero y sin proyecto', () => {
  const l = [act('09:00', '12:00', { proyecto_id: 'p' }), act('13:15', '14:00'), act(null, null)]
  expect(totalMin(l)).toBe(225)
  expect([0, 45, 60, 225].map(textoHoras)).toEqual(['0 h', '45 min', '1 h', '3 h 45 min'])
  expect(porProyecto(l, [P, { ...P, id: 'q', nombre: 'Dos' }]).map((x) => [x.nombre, x.minutos])).toEqual([['Uno', 180], ['Sin proyecto', 45], ['Dos', 0]])
  expect(porProyecto([], [P])).toHaveLength(1)
})

test('semanas que cruzan de mes y de año', () => {
  expect(f.semanaDe('2027-01-01')).toEqual(['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03'])
  expect(f.lunesDe('2026-03-01')).toBe('2026-02-23')
  const s = f.semanaDe('2026-12-31')
  expect(enRango([act('08:00', '09:00', { fecha: '2027-01-02' }), act('08:00', '09:00', { fecha: '2027-01-04' })], s[0], s[6])).toHaveLength(1)
  expect(f.rangoTexto(s[0], s[6])).toBe('28 de diciembre de 2026 al 3 de enero de 2027')
  expect(f.semanasDelMes('2026-12-10').flat()).toEqual(expect.arrayContaining(['2026-11-30', '2027-01-03']))
  expect(f.sumarMeses('2027-01-31', 1)).toBe('2027-02-28')
  expect(f.sumarMeses('2026-12-31', 1)).toBe('2027-01-31')
})

test('«hoy» es la fecha de Costa Rica, no la UTC', () => {
  expect(f.fechaDe(new Date('2026-12-30T04:30:00Z'))).toBe('2026-12-29')
  expect(f.horaDe(new Date('2026-12-30T06:05:00Z'))).toBe('00:05')
})

test('cronómetro: normal, sin título, medianoche y menos de un minuto', () => {
  const c = { espacio: 'trabajo' as const, titulo: 'Diseño', proyecto_id: null, inicio: '2026-12-29T15:00:20Z' }
  expect(terminar(c, new Date('2026-12-29T16:30:00Z'))).toMatchObject({ fecha: '2026-12-29', inicio: '09:00', fin: '10:30', completar: false })
  expect(terminar({ ...c, titulo: ' ' }, new Date('2026-12-29T16:30:00Z')).completar).toBe(true)
  expect(terminar({ ...c, inicio: '2026-12-30T05:00:00Z' }, new Date('2026-12-30T07:00:00Z'))).toMatchObject({ fecha: '2026-12-29', inicio: '23:00', fin: '23:59', completar: true })
  expect(terminar(c, new Date('2026-12-29T15:00:50Z'))).toMatchObject({ inicio: '', completar: true })
  // pasar de medianoche UTC (6 p. m. en Costa Rica) no cuenta como otro día
  expect(terminar({ ...c, inicio: '2026-12-29T23:00:00Z' }, new Date('2026-12-30T01:00:00Z')).completar).toBe(false)
  expect(textoTiempo(3_725_000)).toBe('1:02:05')
})

test('traslapes: cascada, lado a lado y día', () => {
  const a = act('09:00', '12:00'), cerca = act('09:30', '10:00'), lejos = act('10:30', '11:30'), libre = act('12:00', '13:00')
  const s = ubicar([a, cerca, lejos, libre], 'semana')
  expect([s.get(a.id)!.ancho, s.get(cerca.id)!.izquierda]).toEqual([50, 50])
  expect(s.get(lejos.id)!.izquierda).toBeGreaterThan(0)
  expect(s.get(lejos.id)!.ancho).toBeGreaterThan(80)
  expect(s.get(libre.id)).toMatchObject({ izquierda: 0, ancho: 100 })
  const d = ubicar([a, lejos], 'dia')
  expect([d.get(a.id)!.ancho, d.get(lejos.id)!.izquierda]).toEqual([50, 50])
  // 45 minutos exactos ya es cascada
  const x = act('09:00', '11:00'), y = act('09:45', '11:00')
  expect(ubicar([x, y], 'semana').get(x.id)!.ancho).toBe(100)
})

test('colores del día: distintos y el inicial avanza', () => {
  const l = [act('09:00', '10:00'), act('10:00', '11:00'), act(null, null)]
  expect([...coloresDelDia('2026-12-28', l).values()]).toEqual(['naranja', 'frambuesa', 'baya'])
  expect([...coloresDelDia('2026-12-29', l).values()][0]).toBe('frambuesa')
})

test('propone desde lo último hasta ahora, solo para hoy', () => {
  const d = datos({ actividades: [act('09:00', '12:00')] })
  expect(proponerHoras(d, '2026-12-28', '2026-12-28', '15:20')).toEqual({ inicio: '12:00', fin: '15:20' })
  expect(proponerHoras(d, '2026-12-28', '2026-12-28', '11:00').inicio).toBe('')
  expect(proponerHoras(d, '2026-12-27', '2026-12-28', '15:20').inicio).toBe('')
})

test('validación de actividades', () => {
  const v = (x: Partial<Actividad>) => () => validarActividad(act('09:00', '10:00', x), datos())
  expect(v({ fin: null })).toThrow(/dos horas/)
  expect(v({ fin: '09:00' })).toThrow(/después/)
  expect(v({ titulo: ' ' })).toThrow(/qué hiciste/)
  expect(v({ fecha: '2026-02-30' })).toThrow(/fecha/)
  expect(v({ proyecto_id: 'nada' })).toThrow(/proyecto/)
  expect(v({ titulo: ' a ' })().titulo).toBe('a')
})

test('quitar un proyecto se deshace completo', () => {
  const d = datos({ actividades: [act(null, null, { proyecto_id: 'p' })] })
  const c = quitarProyecto(d, 'p'), sin = aplicarCambios(d, c)
  expect(sin.proyectos).toEqual([])
  expect(sin.actividades[0].proyecto_id).toBeNull()
  expect(aplicarCambios(sin, invertir(c))).toEqual(d)
})

test('cada espacio muestra solo lo suyo', () => {
  const Q = { ...P, id: 'q', espacio: 'u' as const }
  const d = datos({ proyectos: [P, Q], actividades: [act('09:00', '10:00'), act('18:00', '20:00', { espacio: 'u' })] })
  expect(soloEspacio(d, 'u').actividades.map((a) => a.inicio)).toEqual(['18:00'])
  expect(soloEspacio(d, 'u').proyectos).toEqual([Q])
  expect(soloEspacio(d, 'personal').actividades).toEqual([])
  expect(validarProyecto({ ...P, id: 'r', espacio: 'personal' }, d).nombre).toBe('Uno') // el nombre se puede repetir en otro espacio
  expect(() => validarProyecto({ ...P, id: 'r' }, d)).toThrow(/Ya tenés/)
  expect(() => validarActividad(act(null, null, { proyecto_id: 'q' }), d)).toThrow(/proyecto/)
})
