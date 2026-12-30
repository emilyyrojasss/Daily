// Solo cabe una cuenta, y al borrarla se puede volver a crear.
import { readFileSync, readdirSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { expect, test } from 'vitest'

test('se crea una sola cuenta', async () => {
  const db = new PGlite()
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth; create table auth.users (id uuid primary key, email text);
    create function auth.uid() returns uuid language sql stable as $$ select null::uuid $$;
    grant usage on schema auth, public to anon, authenticated; create publication supabase_realtime;`)
  for (const f of readdirSync('supabase/migrations').sort()) await db.exec(readFileSync(`supabase/migrations/${f}`, 'utf8'))
  const falta = async () => { await db.exec('set role anon'); const r = await db.query<{ f: boolean }>('select public.falta_cuenta() f'); await db.exec('reset role'); return r.rows[0].f }
  const crear = (n: number) => db.query(`insert into auth.users values ('00000000-0000-0000-0000-00000000000${n}', 'x${n}@x.com')`)
  expect(await falta()).toBe(true)
  await crear(1)
  expect(await falta()).toBe(false)
  await expect(crear(2)).rejects.toThrow('my_daily_cerrado')
  await db.exec('delete from auth.users')
  expect(await falta()).toBe(true)
  await crear(2)
}, 60000)
