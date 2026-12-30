import { expect, test } from 'vitest'
import type { Ahorro, Movimiento } from '../supabase/functions/_shared/tipos.ts'
import { consejos, leerMovimientos, porMes, proximoRepaso } from '../src/lib/finanzas.ts'
import { resumenMes } from '../src/lib/plan.ts'

const HOY = '2027-01-04'
const leer = (t: string, antes: Movimiento[] = []) => leerMovimientos(t, antes, 'CRC', HOY)
const corto = (t: string, antes?: Movimiento[]) => leer(t, antes).filas.map((f) => [f.fecha, f.detalle, f.monto, f.categoria])
const mov = (x: Partial<Movimiento>): Movimiento => ({ id: 'm', tipo: 'gasto', monto: 100, categoria: 'Comida', detalle: '', fecha: '2026-12-05', creado: '', ...x })

test('lee lo que exporta una app de gastos, en inglés y con comillas', () => {
  expect(corto('Date,Category,Amount,Note\n2026-12-03,Food & Dining,"12,500.00","Soda ""Tapia"", San José"\n2026-12-02T10:00:00Z,Transportation,3500,Uber\n2026-12-01,Income,650000,')).toEqual([
    ['2026-12-03', 'Soda "Tapia", San José', 12500, 'Comida'], ['2026-12-02', 'Uber', 3500, 'Transporte'], ['2026-12-01', 'Income', 650000, 'Ingreso']])
})
test('lee el estado de cuenta de un banco: datos arriba, punto y coma, débito y crédito', () => {
  expect(corto('Cuenta;CR00\nTitular;Ana\nFecha;Referencia;Descripción;Débito;Crédito\n15/12/2026;1;UBER EATS SJ;8.500,00;\n14/12/2026;2;PLANILLA;0,00;650.000,00\n13/12/2026;3;PAGO TARJETA;50.000,00;')
    .map((x) => [x[0], x[2], x[3]])).toEqual([['2026-12-15', 8500, 'Comida'], ['2026-12-14', 650000, 'Ingreso'], ['2026-12-13', 50000, 'No contar']])
})
test('entiende el signo, sin títulos y con mes primero', () => {
  expect(corto('12/03/2026,Netflix,-5000\n12/20/2026,Depósito,90000\n12/21/2026,Farmacia,-7000')).toEqual([
    ['2026-12-21', 'Farmacia', 7000, 'Salud'], ['2026-12-20', 'Depósito', 90000, 'Ingreso'], ['2026-12-03', 'Netflix', 5000, 'Suscripciones']])
  expect(corto('Fecha,Monto,Detalle\n05/12/2026,1000,Bus')[0][0]).toBe('2026-12-05')
  // En una tarjeta de crédito lo comprado sale positivo.
  expect(corto('Date,Description,Amount\n2026-12-01,Walmart,100\n2026-12-02,Cine,50\n2026-12-03,Algo raro,40\n2026-12-04,Refund,-20').map((x) => x[3])).toEqual(['Ingreso', 'Otros', 'Salidas', 'Comida'])
})
test('no repite lo guardado, pero sí cuenta dos cosas iguales del mismo día', () => {
  const csv = 'Fecha,Detalle,Monto\n2026-12-05,Café,1500\n2026-12-05,Café,1500'
  expect(leer(csv, [mov({ detalle: 'Café', monto: 1500 })])).toMatchObject({ repetidos: 1, filas: [{ monto: 1500 }] })
  expect(leer(csv).filas).toHaveLength(2)
})
test('recuerda la categoría que se corrigió y avisa lo que no puede leer', () => {
  expect(corto('Fecha,Detalle,Monto\n2026-12-09,TIENDITA LUPE,2000', [mov({ detalle: 'Tiendita Lupe', categoria: 'Casa' })])[0][3]).toBe('Casa')
  expect(leer('Fecha,Detalle,Monto,Moneda\n2026-12-09,Amazon,20,USD\n2026-12-08,Bus,500,CRC\nTotal,,500,')).toMatchObject({ otraMoneda: 1, sinLeer: 1, filas: [{ categoria: 'Transporte' }] })
  expect(leer('hola\nesto no es una tabla')).toMatchObject({ filas: [], sinLeer: 2 })
  expect(leer('')).toMatchObject({ filas: [], sinLeer: 0 })
})
test('el repaso es cada 4, sobre el mes anterior', () => {
  const no = () => false
  expect(proximoRepaso('2026-12-29', no)).toEqual({ fecha: '2027-01-04', mes: '2026-12', toca: false })
  expect(proximoRepaso('2027-01-02', no)).toEqual({ fecha: '2027-01-04', mes: '2026-12', toca: false })
  expect(proximoRepaso('2027-01-04', no)).toEqual({ fecha: '2027-01-04', mes: '2026-12', toca: true })
  expect(proximoRepaso('2027-01-04', () => true)).toEqual({ fecha: '2027-02-04', mes: '2027-01', toca: false })
})
test('cuánto apartar por mes', () => {
  const a = (x: Partial<Ahorro>): Ahorro => ({ id: 'a', nombre: 'Viaje', objetivo: 600, ahorrado: 0, fecha_meta: '2027-07-04', creado: '', ...x })
  expect([porMes(a({}), HOY), porMes(a({ fecha_meta: '2026-01-01' }), HOY), porMes(a({ fecha_meta: null }), HOY), porMes(a({ ahorrado: 600 }), HOY)]).toEqual([100, 600, null, null])
})
test('los consejos salen de los números', () => {
  const r = resumenMes([mov({ tipo: 'ingreso', categoria: 'Otros', monto: 1000 }), mov({ monto: 400 }), mov({ categoria: 'Salidas', monto: 200 })], '2026-12'), p = resumenMes([mov({ fecha: '2026-11-05', categoria: 'Salidas', monto: 50 })], '2026-11')
  const c = consejos(r, p, { Comida: 300 }, 500, String, 'noviembre')
  expect(c.map((x) => x.titulo)).toEqual(['Para tus metas faltan 100 al mes', 'Te pasaste en Comida', 'Salidas subió 150', 'Ponele un tope a Salidas'])
  expect(c[3].tope).toEqual({ categoria: 'Salidas', monto: 180 })
  expect(consejos(resumenMes([], '2026-12'), p, {}, 500, String, 'noviembre')).toEqual([])
})
