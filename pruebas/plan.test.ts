import { expect, test } from 'vitest'
import { aplicarCambios, invertir } from '../supabase/functions/_shared/cambios.ts'
import { ESPACIOS_INICIALES, PLAN_VACIO, type Cambio, type Datos, type Evento, type Movimiento } from '../supabase/functions/_shared/tipos.ts'
import { validarAhorro, validarEvento, validarMeta, validarMovimiento } from '../supabase/functions/_shared/validar.ts'
import { dinero, eventosEntre, leerMonto, racha, resumenMes } from '../src/lib/plan.ts'

const ev = (x: Partial<Evento> = {}): Evento => ({ id: 'e', titulo: 'Cita', color: 'naranja', fecha: '2026-12-31', inicio: '09:00', fin: null, repite: null, nota: '', creado: '', ...x })
const dias = (e: Evento, a: string, b: string) => eventosEntre([e], a, b).map((x) => x.fecha)

test('los eventos se repiten bien, también en meses cortos y al cambiar de año', () => {
  expect(dias(ev(), '2026-12-01', '2027-03-31')).toEqual(['2026-12-31'])
  expect(dias(ev({ repite: 'mes' }), '2026-12-01', '2027-03-31')).toEqual(['2026-12-31', '2027-01-31', '2027-02-28', '2027-03-31'])
  expect(dias(ev({ repite: 'semana' }), '2026-12-28', '2027-01-15')).toEqual(['2026-12-31', '2027-01-07', '2027-01-14'])
  expect(dias(ev({ fecha: '2024-02-29', repite: 'anio' }), '2027-01-01', '2028-12-31')).toEqual(['2027-02-28', '2028-02-29'])
  expect(dias(ev({ repite: 'anio' }), '2026-01-01', '2026-12-30')).toEqual([])
})
test('la racha cuenta días seguidos y no se pierde antes de marcar hoy', () => {
  const l = ['2026-12-26', '2026-12-27', '2026-12-28']
  expect(racha(l, '2026-12-28')).toBe(3)
  expect(racha(l, '2026-12-29')).toBe(3)
  expect(racha(l, '2026-12-30')).toBe(0)
})
test('entiende los montos como se escriben', () => {
  expect(['25000', '25.000', '25 000', '25,000', '12,50', '12.5', '₡1.250.000,75', '$1,250.75'].map(leerMonto)).toEqual([25000, 25000, 25000, 25000, 12.5, 12.5, 1250000.75, 1250.75])
  expect([leerMonto(''), leerMonto('mil'), leerMonto('-5')]).toEqual([NaN, NaN, NaN])
  expect([dinero(1250000, 'CRC'), dinero(-12.5, 'USD')]).toEqual(['₡1\u00a0250\u00a0000', '−$12,5'])
})
test('el resumen del mes suma solo ese mes', () => {
  const m = (x: Partial<Movimiento>): Movimiento => ({ id: 'm', tipo: 'gasto', monto: 100, categoria: 'Comida', detalle: '', fecha: '2026-12-05', creado: '', ...x })
  const r = resumenMes([m({ tipo: 'ingreso', monto: 1000, categoria: 'Salario' }), m({}), m({ monto: 50 }), m({ categoria: 'Casa', monto: 300 }), m({ fecha: '2027-01-01' })], '2026-12')
  expect([r.entro, r.salio, r.queda, r.categorias]).toEqual([1000, 450, 550, [{ nombre: 'Casa', total: 300 }, { nombre: 'Comida', total: 150 }]])
})
test('valida lo del perfil', () => {
  expect(() => validarEvento(ev({ inicio: null, fin: '10:00' }))).toThrow(/empieza/)
  expect(() => validarEvento(ev({ fin: '08:00' }))).toThrow(/después/)
  expect(() => validarMovimiento({ id: 'm', tipo: 'gasto', monto: NaN, categoria: 'Comida', detalle: '', fecha: '2026-12-05', creado: '' })).toThrow(/monto/)
  expect(() => validarAhorro({ id: 'a', nombre: 'Viaje', objetivo: 0, ahorrado: 0, fecha_meta: null, creado: '' })).toThrow(/juntar/)
  expect(validarMeta({ id: 'x', mes: '2027-01', texto: ' Leer ', objetivo: 3, avance: 3, hecha: false, creado: '' })).toMatchObject({ texto: 'Leer', hecha: true })
})
test('deshacer devuelve el perfil y lo agendado', () => {
  const d: Datos = { proyectos: [], actividades: [], pendientes: [], cronometro: null, horario: [], espacios: ESPACIOS_INICIALES, ...PLAN_VACIO }
  const c: Cambio[] = [{ tabla: 'eventos', antes: null, despues: ev() }, { tabla: 'perfil', antes: null, despues: { nombre: 'Ana', moneda: 'CRC', presupuesto: null } }]
  const x = aplicarCambios(d, c)
  expect([x.eventos.length, x.perfil?.nombre]).toEqual([1, 'Ana'])
  expect(aplicarCambios(x, invertir(c))).toEqual(d)
})
