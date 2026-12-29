// Corre la migración real en un Postgres en memoria y revisa RLS y validaciones.
import { readFileSync } from 'node:fs'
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
  await db.exec(readFileSync('supabase/migrations/20261229000000_inicial.sql', 'utf8'))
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
