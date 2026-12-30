// Lo anotado en modo de prueba entra completo a una cuenta nueva, con las reglas reales de la base.
import { readFileSync, readdirSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { expect, test } from 'vitest'
import { cambiosParaPasar } from '../src/datos/pasar.ts'
import { ESPACIOS_INICIALES, PLAN_VACIO, type Datos } from '../supabase/functions/_shared/tipos.ts'

const id = (n: number) => `30000000-0000-0000-0000-${String(n).padStart(12, '0')}`, creado = '2026-12-28T15:00:00Z'
const vacia: Datos = { espacios: ESPACIOS_INICIALES, proyectos: [], actividades: [], pendientes: [], cronometro: null, horario: [], ...PLAN_VACIO }
const [trabajo, u] = ESPACIOS_INICIALES
const local: Datos = {
  ...vacia,
  espacios: [trabajo, { ...u, nombre: 'Vē 2027' }, { ...u, id: id(1), nombre: 'Casa', creado }], // sin Personal
  proyectos: [{ id: id(2), espacio: 'trabajo', nombre: 'Uno', color: '#1A73E8', creado }],
  actividades: [{ id: id(3), espacio: 'trabajo', titulo: 'Diseño', proyecto_id: id(2), fecha: '2026-12-28', inicio: '09:00', fin: '10:00', nota: 'x', estado: 'proceso', creado }],
  pendientes: [{ id: id(4), espacio: id(1), texto: 'Limpiar', proyecto_id: null, fecha_limite: null, prioridad: null, hecho: false, creado }],
  horario: [{ id: id(5), espacio: 'u', titulo: 'Clase', color: 'baya-claro', dias: [1, 3], inicio: '08:00', fin: '11:00', creado }],
  eventos: [{ id: id(6), titulo: 'Cita', color: 'naranja', fecha: '2027-01-04', inicio: null, fin: null, repite: null, nota: '', creado }],
  habitos: [{ id: id(7), nombre: 'Leer', color: 'oliva', hechos: ['2026-12-27', '2026-12-28'], creado }],
  metas: [{ id: id(8), mes: '2026-12', texto: 'Leer', objetivo: 4, avance: 1, hecha: false, creado }],
  movimientos: [{ id: id(9), tipo: 'gasto', monto: 1500, categoria: 'Comida', detalle: '', fecha: '2026-12-28', creado }],
  ahorros: [{ id: id(10), nombre: 'Viaje', objetivo: 1000, ahorrado: 10, fecha_meta: null, creado }],
  perfil: { nombre: 'Ana', moneda: 'CRC', presupuesto: null, topes: { Comida: 50000 } },
  cronometro: { espacio: 'trabajo', titulo: 'Algo', proyecto_id: id(2), inicio: creado },
}

test('pasa todo a una cuenta nueva', async () => {
  const db = new PGlite(), A = id(99)
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth; create table auth.users (id uuid primary key, email text);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.uid', true), '')::uuid $$;
    grant usage on schema auth, public to authenticated; create publication supabase_realtime;`)
  for (const f of readdirSync('supabase/migrations').sort()) await db.exec(readFileSync(`supabase/migrations/${f}`, 'utf8'))
  await db.exec(`insert into auth.users values ('${A}', 'a@x.com'); select set_config('app.uid', '${A}', false); set role authenticated;`)
  await db.query('select public.aplicar_cambios($1::jsonb)', [JSON.stringify(cambiosParaPasar(local, vacia))])
  for (const t of ['proyectos', 'actividades', 'pendientes', 'horario', 'eventos', 'habitos', 'metas', 'movimientos', 'ahorros', 'perfil', 'cronometro'])
    expect([t, (await db.query<{ n: number }>(`select count(*)::int n from public.${t}`)).rows[0].n]).toEqual([t, 1])
  const e = (await db.query<{ nombre: string }>('select nombre from public.espacios order by nombre')).rows.map((x) => x.nombre)
  expect(e.sort()).toEqual(['Casa', 'Trabajo', 'Vē 2027'])
}, 60000)

test('no repite nada si la cuenta ya tiene datos, ni ofrece pasar un navegador vacío', () => {
  expect(cambiosParaPasar(local, local)).toEqual([])
  expect(cambiosParaPasar(vacia, vacia)).toEqual([])
})
