import { expect, test } from 'vitest'
import type { Proyecto } from '../supabase/functions/_shared/tipos.ts'
import { dividir } from '../src/lib/contar.ts'

const P = ['A3Sports', 'Kiriux', 'Vibinet', 'Yellowmaps'].map((nombre): Proyecto => ({ id: nombre, nombre, espacio: 'trabajo', color: 'baya', creado: '' }))
const HOY = '2026-12-29' // martes
const ver = (t: string) => dividir(t, HOY, P).map((x) => [x.titulo, x.inicio && `${x.inicio}-${x.fin}`, x.proyecto_id])

test('divide un dictado sin puntos ni comas', () => {
  expect(ver('hoy de 9 a 12 diseñé los posts de a tres sports y después revisé el front-end de Kirios hasta las 2')).toEqual([
    ['Diseñé los posts de A3Sports', '09:00-12:00', 'A3Sports'], ['Revisé el front-end de Kiriux', '12:00-14:00', 'Kiriux']])
  expect(ver('de 8 a 9 contesté correos de 9 a 10 y media tuve reunión con Vivinet de 2 a 4 hice el calendario')).toEqual([
    ['Contesté correos', '08:00-09:00', null], ['Tuve reunión con Vibinet', '09:00-10:30', 'Vibinet'], ['Hice el calendario', '14:00-16:00', null]])
  expect(ver('contesté correos de 8 a 9 revisé textos de 10 a 11')).toEqual([['Contesté correos', '08:00-09:00', null], ['Revisé textos', '10:00-11:00', null]])
})
test('horas: tarde, noche y mediodía', () => {
  expect(ver('Trabajé de 2 a 5 y fui al gimnasio de 7 a 8. Cené de 8:30 p. m. a 9 p. m.').map((x) => x[1])).toEqual(['14:00-17:00', '19:00-20:00', '20:30-21:00'])
  expect(ver('estudié de 11 a 2 de la tarde')[0][1]).toBe('11:00-14:00')
  expect(ver('De 9 a 11, diseñé posts')).toEqual([['Diseñé posts', '09:00-11:00', null]])
  expect(ver('corrí de 6 a 7 de la mañana, almorcé de mediodía a una')).toEqual([['Corrí', '06:00-07:00', null], ['Almorcé', '12:00-13:00', null]])
})
test('pendientes, estado y fecha', () => {
  const d = dividir('empecé el libro de marca de Yellow Maps y tengo que pagar la luz mañana y tengo que entregar el ensayo el viernes', HOY, P)
  expect(d.map((x) => [x.tipo, x.titulo, x.fecha, x.estado])).toEqual([
    ['actividad', 'Empecé el libro de marca de Yellowmaps', HOY, 'proceso'], ['pendiente', 'Pagar la luz', '2026-12-30', 'listo'], ['pendiente', 'Entregar el ensayo', '2027-01-01', 'listo']])
  expect(dividir('ayer revisé la app', HOY, P)[0]).toMatchObject({ titulo: 'Revisé la app', fecha: '2026-12-28' })
})
test('resume lo largo y guarda el detalle; no parte listas', () => {
  const [a, ...mas] = dividir('diseñé cinco posts para la grilla de enero de A3Sports, historias y reels porque el cliente los pidió para el lunes', HOY, P)
  expect(mas).toEqual([]); expect(a.titulo).toBe('Diseñé cinco posts para la grilla de enero de A3Sports'); expect(a.nota).toContain('reels')
  expect(ver('reunión con el cliente, correos, diseño de posts').map((x) => x[0])).toEqual(['Reunión con el cliente', 'Correos', 'Diseño de posts'])
  expect(ver('  ')).toEqual([])
})
test('«mañana tengo que» empieza un pendiente', () => {
  expect(dividir('de 9 a 11 leí el capítulo 3 y mañana tengo que entregar el ensayo', HOY, P).map((x) => [x.tipo, x.titulo, x.fecha])).toEqual([['actividad', 'Leí el capítulo 3', HOY], ['pendiente', 'Entregar el ensayo', '2026-12-30']])
})

test('tabla copiada con horas y duración, sin el descanso', () => {
  const t = ['Hora\tActividad\tDuración', '12:00 – 13:00\tDescanso, sin nada anotado\t', '13:00 – 13:15\tRevisión (borrador)\t15 min', '13:30 – 13:45\tFotos nuevas en toda la tienda y copia a Drive\t15 min', '14:00 – 16:00\tDiseño del afiche de prueba (en proceso)\t2 h', '16:00 – 17:00\tCalendario de ejemplo (en proceso)\t1 h'].join('\n')
  expect(ver(t)).toEqual([['Revisión (borrador)', '13:00-13:15', null], ['Fotos nuevas en toda la tienda y copia a Drive', '13:30-13:45', null], ['Diseño del afiche de prueba', '14:00-16:00', null], ['Calendario de ejemplo', '16:00-17:00', null]])
  expect(dividir(t, HOY, P).map((x) => x.estado)).toEqual(['listo', 'listo', 'proceso', 'proceso'])
  expect(ver('| Hora | Tarea | Proyecto |\n|---|---|---|\n| 9:00 - 10:00 | Posts | Vibinet |\n| 10:00 - 11:00 | Correos | |')).toEqual([['Posts', '09:00-10:00', 'Vibinet'], ['Correos', '10:00-11:00', null]])
})
test('lista con horas escritas de varias formas', () => {
  expect(ver('- 9-11 diseño de posts, historias y reels\n- 11:00 a 12:30: reunión con Vibinet\n- 1pm - 2:30pm A3Sports: calendario\n- Revisión de textos (3-4)')).toEqual([
    ['Diseño de posts, historias y reels', '09:00-11:00', null], ['Reunión con Vibinet', '11:00-12:30', 'Vibinet'], ['Calendario', '13:00-14:30', 'A3Sports'], ['Revisión de textos', '15:00-16:00', null]])
  expect(ver('9:00 - 10:00 Correos 10:00 - 11:00 Reunión')).toEqual([['Correos', '09:00-10:00', null], ['Reunión', '10:00-11:00', null]])
})
test('solo la hora de inicio, o solo lo que duró', () => {
  const a = dividir('8:00 Correos\n9:30 Diseño de la grilla\n12:00 Descanso\n1:00 Revisión de la app\n5:00 Salida', HOY, P)
  expect(a.map((x) => [x.titulo, x.inicio, x.fin, x.aprox])).toEqual([['Correos', '08:00', '09:30', true], ['Diseño de la grilla', '09:30', '12:00', true], ['Revisión de la app', '13:00', '17:00', true]])
  expect(dividir('Correos 30 min\nDiseño de posts (2h)\nCalendario - 1 hora y media', HOY, P, () => '09:00').map((x) => [x.titulo, x.inicio, x.fin, x.aprox])).toEqual([['Correos', '09:00', '09:30', true], ['Diseño de posts', '09:30', '11:30', true], ['Calendario', '11:30', '13:00', true]])
  expect(ver('a las 9 contesté correos, a las 11 tuve reunión y trabajé en el video de 30 minutos').map((x) => x[0])).toEqual(['Contesté correos', 'Tuve reunión', 'Trabajé en el video de 30 minutos'])
})
test('varios días, proyectos y pendientes en un solo texto', () => {
  const d = dividir('Lunes 28 de diciembre\nA3Sports:\n- Posts de la grilla\n  - cinco para enero\n- Historias\n\nHoy\n09:00-10:00 Correos\n\nPendientes:\n- Pagar la luz el viernes\n[ ] Libro de marca de Kiriux', HOY, P)
  expect(d.map((x) => [x.tipo, x.titulo, x.fecha, x.proyecto_id, x.nota])).toEqual([
    ['actividad', 'Posts de la grilla', '2026-12-28', 'A3Sports', 'Cinco para enero'], ['actividad', 'Historias', '2026-12-28', 'A3Sports', ''], ['actividad', 'Correos', HOY, null, ''],
    ['pendiente', 'Pagar la luz', '2027-01-01', null, ''], ['pendiente', 'Libro de marca de Kiriux', null, 'Kiriux', '']])
  expect(dividir('28/12\nCorreos', '2027-01-02', P)[0].fecha).toBe('2026-12-28')
})
test('no confunde cantidades con horas', () => {
  expect(ver('Leí las páginas 10-20\nDiseñé 3 posts\nRevisé los capítulos 3 a 5')).toEqual([['Leí las páginas 10-20', '', null], ['Diseñé 3 posts', '', null], ['Revisé los capítulos 3 a 5', '', null]])
})
test('bitácora pegada: días con total, una tarea por renglón y el resto en la nota', () => {
  const t = `Lunes 28 de diciembre: 6 horas

9:00 – 12:00 Dibujo de portadas de la revista de Vibinet (en proceso). Se empezó con el bosquejo: 4 opciones, incluidas las de color.
14:00 – 16:00 Lectura completa del manual. Se marcaron dudas, sobre todo del capítulo dos.
16:00 – 17:00 Lista de compras de Vibinet, para ordenar los materiales y ver mejor los gastos.

Martes 29 de diciembre (1 h 45 min)

10:30 – 11:00 Correos y llamadas.
11:30 – 12:00 Taller: repaso de "Color" y "Forma".
13:00 – 13:15 Presentación (borrador): portada, índice y cierre.
Orden del estudio: estantes y cajas.
Correos`
  expect(dividir(t, '2026-12-30', P).map((x) => [x.fecha!.slice(8), x.inicio && `${x.inicio}-${x.fin}`, x.titulo, x.estado, x.nota])).toEqual([
    ['28', '09:00-12:00', 'Dibujo de portadas de la revista de Vibinet', 'proceso', 'Se empezó con el bosquejo: 4 opciones, incluidas las de color.'],
    ['28', '14:00-16:00', 'Lectura completa del manual', 'listo', 'Se marcaron dudas, sobre todo del capítulo dos.'],
    ['28', '16:00-17:00', 'Lista de compras de Vibinet', 'listo', 'Para ordenar los materiales y ver mejor los gastos.'],
    ['29', '10:30-11:00', 'Correos y llamadas', 'listo', ''], ['29', '11:30-12:00', 'Taller', 'listo', 'Repaso de "Color" y "Forma".'],
    ['29', '13:00-13:15', 'Presentación (borrador)', 'listo', 'Portada, índice y cierre.'], ['29', '', 'Orden del estudio', 'listo', 'Estantes y cajas.'], ['29', '', 'Correos', 'listo', '']])
  expect(ver('Lunes\nDiseñé los posts. Revisé la app. Contesté correos.')).toHaveLength(3)
})
test('si solo se nombra un proyecto, lo demás va ahí y se avisa', () => {
  const v = (t: string) => dividir(t, HOY, P).map((x) => [x.proyecto_id, x.supuesto ?? false])
  expect(v('9:00 - 10:00 Portadas de Vibinet\n10:00 - 11:00 Correos\n11:00 - 12:00 Fotos')).toEqual([['Vibinet', false], ['Vibinet', true], ['Vibinet', true]])
  expect(v('9:00 - 10:00 Portadas de Vibinet\n10:00 - 11:00 Correos\n11:00 - 12:00 Fotos de Kiriux')[1]).toEqual([null, false])
})
