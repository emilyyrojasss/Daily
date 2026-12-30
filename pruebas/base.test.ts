// Corre la migración real en un Postgres en memoria y revisa RLS y validaciones.
import { readFileSync, readdirSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { beforeAll, expect, test } from 'vitest'

const A = '00000000-0000-0000-0000-00000000000a', B = '00000000-0000-0000-0000-00000000000b'
const P = '10000000-0000-0000-0000-000000000001', T = '20000000-0000-0000-0000-000000000001'
let db: PGlite
const como = async (u: string) => { await db.exec(`reset role; select set_config('app.uid', '${u}', false); set role authenticated;`) }
const guardar = (cambios: unknown[]) => db.query('select public.aplicar_cambios($1::jsonb)', [JSON.stringify(cambios)])
const act = (x = {}) => ({ id: T, titulo: 'Diseño', proyecto_id: P, fecha: '2026-12-28', inicio: '09:00', fin: '10:00', nota: '', estado: 'listo', creado: '2026-12-28T15:00:00Z', ...x })
const cuenta = async (t: string) => (await db.query<{ n: number }>(`select count(*)::int n from public.${t}`)).rows[0].n

beforeAll(async () => {
  db = new PGlite()
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth; create table auth.users (id uuid primary key, email text);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.uid', true), '')::uuid $$;
    grant usage on schema auth, public to authenticated; create publication supabase_realtime;
    insert into auth.users values ('${A}', 'a@x.com'), ('${B}', 'b@x.com');`)
  for (const f of readdirSync('supabase/migrations').sort()) await db.exec(readFileSync(`supabase/migrations/${f}`, 'utf8'))
  await db.exec('alter table auth.users disable trigger my_daily_una_cuenta') // aquí se necesitan varias personas para probar que no se mezclan
  await como(A)
  await guardar([
    { tabla: 'proyectos', antes: null, despues: { id: P, nombre: 'Uno', color: 'baya' } },
    { tabla: 'actividades', antes: null, despues: act() },
  ])
}, 60000)

test('cada persona ve y cambia solo lo suyo', async () => {
  await como(B)
  expect(await cuenta('actividades')).toBe(0)
  await expect(guardar([{ tabla: 'actividades', antes: act(), despues: act({ titulo: 'x' }) }])).rejects.toThrow(/ya cambió/)
  await expect(guardar([{ tabla: 'actividades', antes: null, despues: act({ id: B }) }])).rejects.toThrow() // proyecto ajeno
  await expect(db.query(`insert into public.pendientes (user_id, texto) values ('${A}', 'x')`)).rejects.toThrow(/row-level security/)
  await como(A)
  expect(await cuenta('actividades')).toBe(1)
})

test('valida horas, título y nombre repetido', async () => {
  const nueva = (x: object) => guardar([{ tabla: 'actividades', antes: null, despues: act({ id: B, ...x }) }])
  await expect(nueva({ fin: null })).rejects.toThrow()
  await expect(nueva({ fin: '09:00' })).rejects.toThrow()
  await expect(nueva({ titulo: '  ' })).rejects.toThrow()
  await expect(guardar([{ tabla: 'proyectos', antes: null, despues: { id: B, nombre: 'UNO', color: 'baya' } }])).rejects.toThrow()
  await expect(guardar([{ tabla: 'proyectos', antes: null, despues: { id: B, nombre: 'Tres', color: '#12' } }])).rejects.toThrow()
})

test('los espacios no se mezclan', async () => {
  const otro = { tabla: 'proyectos', antes: null, despues: { id: B, espacio: 'u', nombre: 'Uno', color: 'baya' } }
  const enU = (proyecto_id: string) => ({ tabla: 'actividades', antes: null, despues: act({ id: B, espacio: 'u', proyecto_id }) })
  await expect(guardar([enU(P)])).rejects.toThrow() // proyecto de Trabajo
  await expect(guardar([{ ...otro, despues: { ...otro.despues, espacio: 'casa' } }])).rejects.toThrow()
  await guardar([otro, enU(B)])
  expect((await db.query('select espacio from public.actividades order by espacio')).rows).toEqual([{ espacio: 'trabajo' }, { espacio: 'u' }])
  await guardar([{ tabla: 'actividades', antes: { id: B }, despues: null }, { tabla: 'proyectos', antes: { id: B }, despues: null }])
})

test('si un cambio falla no se guarda ninguno', async () => {
  await expect(guardar([
    { tabla: 'pendientes', antes: null, despues: { id: B, texto: 'bien', hecho: false } },
    { tabla: 'pendientes', antes: null, despues: { id: T, texto: '', hecho: false } },
  ])).rejects.toThrow()
  expect(await cuenta('pendientes')).toBe(0)
})

test('un solo cronómetro por persona', async () => {
  const c = { titulo: '', proyecto_id: null, inicio: '2026-12-28T15:00:00.123Z' }
  await guardar([{ tabla: 'cronometro', antes: null, despues: c }])
  await expect(guardar([{ tabla: 'cronometro', antes: null, despues: c }])).rejects.toThrow()
  await guardar([{ tabla: 'cronometro', antes: c, despues: null }])
  await expect(guardar([{ tabla: 'cronometro', antes: c, despues: null }])).rejects.toThrow(/ya cambió/)
})

test('quitar un proyecto conserva sus actividades', async () => {
  await db.exec(`delete from public.proyectos where id = '${P}'`)
  const r = await db.query<{ proyecto_id: string | null }>('select proyecto_id from public.actividades')
  expect(r.rows).toEqual([{ proyecto_id: null }])
})

test('los datos iniciales entran una sola vez', async () => {
  await db.exec('reset role')
  const sql = readFileSync('supabase/datos_iniciales.sql', 'utf8').replace('TU_CORREO@ejemplo.com', 'b@x.com')
  await db.exec(sql)
  await expect(db.exec(sql)).rejects.toThrow(/ya tiene datos/)
  await como(B)
  expect([await cuenta('proyectos'), await cuenta('actividades'), await cuenta('pendientes')]).toEqual([4, 3, 7])
})

test('el horario guarda sus días, valida y es de cada persona', async () => {
  const h = (x = {}) => ({ id: B, espacio: 'u', titulo: 'Clase', dias: [0, 2], inicio: '08:00', fin: '10:00', ...x })
  const nuevo = (x = {}) => guardar([{ tabla: 'horario', antes: null, despues: h(x) }])
  await como(A)
  await expect(nuevo({ dias: [] })).rejects.toThrow()
  await expect(nuevo({ dias: [7] })).rejects.toThrow()
  await expect(nuevo({ color: 'baya-medio' })).rejects.toThrow()
  await expect(nuevo({ fin: '08:00' })).rejects.toThrow()
  await nuevo()
  await guardar([{ tabla: 'horario', antes: h(), despues: h({ dias: [1, 4], espacio: 'personal', color: 'oliva-claro' }) }])
  expect((await db.query('select espacio, color, dias from public.horario')).rows).toEqual([{ espacio: 'personal', color: 'oliva-claro', dias: [1, 4] }])
  await como(B)
  expect(await cuenta('horario')).toBe(0)
  await expect(guardar([{ tabla: 'horario', antes: h(), despues: null }])).rejects.toThrow(/ya cambió/)
  await como(A)
  await guardar([{ tabla: 'horario', antes: h(), despues: null }])
  expect(await cuenta('horario')).toBe(0)
})

test('espacios: cada cuenta empieza con tres, se crean y se eliminan con lo suyo', async () => {
  await db.exec(`reset role; insert into auth.users values ('00000000-0000-0000-0000-00000000000c', 'c@x.com')`)
  await como('00000000-0000-0000-0000-00000000000c')
  expect((await db.query('select nombre from public.espacios order by creado')).rows).toEqual([{ nombre: 'Trabajo' }, { nombre: 'Vē' }, { nombre: 'Personal' }])
  await como(A)
  const e = { id: 'casa', nombre: 'Casa', detalle: '', icono: 'casa', color: '#1A73E8', color_horario: null, creado: '2026-12-29T00:00:00Z' }, id = '30000000-0000-0000-0000-000000000009'
  const a = { tabla: 'actividades', antes: null, despues: act({ id, espacio: 'casa', proyecto_id: null }) }
  await guardar([{ tabla: 'espacios', antes: null, despues: e }, a])
  await guardar([{ tabla: 'espacios', antes: e, despues: { ...e, nombre: 'Hogar' } }])
  await expect(guardar([{ tabla: 'espacios', antes: e, despues: null }])).rejects.toThrow() // tiene cosas adentro
  await como(B); expect(await cuenta('espacios')).toBe(3)
  await expect(guardar([{ tabla: 'espacios', antes: e, despues: null }])).rejects.toThrow(/ya cambió/)
  await como(A)
  await guardar([{ ...a, antes: a.despues, despues: null }, { tabla: 'espacios', antes: e, despues: null }])
  expect(await cuenta('espacios')).toBe(3)
  await db.exec(`reset role; delete from auth.users where email = 'c@x.com'`)
})

test('perfil: agenda, hábitos y finanzas se guardan, se cambian y son de cada persona', async () => {
  const uno = (tabla: string, despues: object | null, antes: object | null = null) => guardar([{ tabla, antes, despues }])
  const id = B, e = { id, titulo: 'Dentista', color: 'oliva', fecha: '2027-01-05', inicio: '09:00', fin: null, repite: 'mes', nota: '' }
  const h = { id, nombre: 'Agua', color: '#1A73E8', hechos: ['2026-12-28'] }, m = { id, mes: '2027-01', texto: 'Leer', objetivo: null, avance: 0, hecha: false }
  const g = { id, tipo: 'gasto', monto: 1250.5, categoria: 'Comida', detalle: '', fecha: '2026-12-28' }, s = { id, nombre: 'Viaje', objetivo: 500, ahorrado: 0, fecha_meta: null }
  await como(A)
  await expect(uno('eventos', { ...e, inicio: null, fin: '10:00' })).rejects.toThrow()
  await expect(uno('metas', { ...m, mes: '2027-13' })).rejects.toThrow()
  await expect(uno('movimientos', { ...g, monto: 0 })).rejects.toThrow()
  await guardar([['eventos', e], ['habitos', h], ['metas', m], ['movimientos', g], ['ahorros', s]].map(([tabla, despues]) => ({ tabla, antes: null, despues })))
  await uno('habitos', { ...h, hechos: [...h.hechos, '2026-12-29'] }, h)
  expect((await db.query('select nombre, cardinality(hechos) n, user_id from public.habitos')).rows).toEqual([{ nombre: 'Agua', n: 2, user_id: A }])
  await uno('perfil', { nombre: 'Ana', moneda: 'CRC', presupuesto: null })
  await uno('perfil', { nombre: 'Ana', moneda: 'USD', presupuesto: 900, topes: { Comida: 80000 } }) // desde otra computadora
  expect((await db.query('select moneda, topes from public.perfil')).rows).toEqual([{ moneda: 'USD', topes: { Comida: 80000 } }])
  // Lo nuevo y lo de antes, en el mismo grupo: si uno falla no entra ninguno.
  await expect(guardar([{ tabla: 'metas', antes: m, despues: null }, { tabla: 'pendientes', antes: null, despues: { id, texto: '', hecho: false } }])).rejects.toThrow()
  await como(B)
  for (const t of ['eventos', 'habitos', 'metas', 'movimientos', 'ahorros', 'perfil']) expect(await cuenta(t)).toBe(0)
  await expect(uno('metas', null, m)).rejects.toThrow(/ya cambió/)
  await uno('perfil', null, {})
  await como(A)
  expect([await cuenta('metas'), await cuenta('perfil')]).toEqual([1, 1])
  await guardar(['eventos', 'habitos', 'metas', 'movimientos', 'ahorros'].map((tabla) => ({ tabla, antes: { id }, despues: null })))
  expect(await cuenta('eventos')).toBe(0)
})
