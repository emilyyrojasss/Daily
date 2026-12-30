-- El perfil: agenda, hábitos, metas del mes y finanzas. Es de la persona, no de un espacio.
create table public.eventos (
  id uuid primary key, user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  titulo text not null check (char_length(btrim(titulo)) between 1 and 200),
  color text not null default 'naranja' check (color in ('baya', 'frambuesa', 'naranja', 'ocre', 'oliva', 'lavanda')),
  fecha date not null, inicio time, fin time,
  repite text check (repite in ('semana', 'mes', 'anio')),
  nota text not null default '' check (char_length(nota) <= 5000),
  creado timestamptz not null default now(),
  constraint eventos_horas check (fin is null or (inicio is not null and fin > inicio))
);
create table public.habitos (
  id uuid primary key, user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nombre text not null check (char_length(btrim(nombre)) between 1 and 60),
  color text not null check (color in ('baya', 'frambuesa', 'naranja', 'ocre', 'oliva', 'lavanda') or color ~ '^#[0-9A-F]{6}$'),
  hechos date[] not null default '{}',
  creado timestamptz not null default now()
);
create table public.metas (
  id uuid primary key, user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  mes text not null check (mes ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  texto text not null check (char_length(btrim(texto)) between 1 and 200),
  objetivo numeric(14, 2) check (objetivo > 0), avance numeric(14, 2) not null default 0 check (avance >= 0),
  hecha boolean not null default false,
  creado timestamptz not null default now()
);
create table public.movimientos (
  id uuid primary key, user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  tipo text not null check (tipo in ('gasto', 'ingreso')),
  monto numeric(14, 2) not null check (monto > 0),
  categoria text not null check (char_length(btrim(categoria)) between 1 and 40),
  detalle text not null default '' check (char_length(detalle) <= 200),
  fecha date not null,
  creado timestamptz not null default now()
);
create table public.ahorros (
  id uuid primary key, user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nombre text not null check (char_length(btrim(nombre)) between 1 and 80),
  objetivo numeric(14, 2) not null check (objetivo > 0), ahorrado numeric(14, 2) not null default 0 check (ahorrado >= 0),
  fecha_meta date,
  creado timestamptz not null default now()
);
create table public.perfil (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  nombre text not null default '' check (char_length(nombre) <= 40),
  moneda text not null default 'CRC' check (moneda in ('CRC', 'USD')),
  presupuesto numeric(14, 2) check (presupuesto > 0),
  topes jsonb not null default '{}' check (jsonb_typeof(topes) = 'object')
);
do $$ declare t text; begin
  foreach t in array array['eventos', 'habitos', 'metas', 'movimientos', 'ahorros', 'perfil'] loop
    if t <> 'perfil' then execute format('create index %I on public.%I (user_id)', t || '_persona', t); end if;
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "solo lo propio" on public.%I for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated, service_role', t);
    execute format('alter publication supabase_realtime add table public.%I', t);
  end loop;
end $$;

-- La función de antes sigue haciendo lo suyo; la nueva atiende las tablas del perfil y le pasa el resto, en orden.
-- Corre con los permisos de quien llama, así que RLS sigue mandando. Si algo falla, no entra ninguno.
alter function public.aplicar_cambios(jsonb) rename to aplicar_cambios_base;
create function public.aplicar_cambios(cambios jsonb) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  c jsonb; t text; a jsonb; d jsonb; n integer; columnas text; yo uuid := auth.uid();
begin
  for c in select value from jsonb_array_elements(cambios) loop
    t := c ->> 'tabla';
    a := nullif(c -> 'antes', 'null'::jsonb);
    d := nullif(c -> 'despues', 'null'::jsonb);

    if t = 'perfil' then
      if d is null then
        delete from public.perfil where user_id = yo;
      else
        insert into public.perfil (user_id, nombre, moneda, presupuesto, topes)
        select yo, coalesce(r.nombre, ''), r.moneda, r.presupuesto, coalesce(r.topes, '{}') from jsonb_populate_record(null::public.perfil, d) r
        on conflict (user_id) do update set nombre = excluded.nombre, moneda = excluded.moneda, presupuesto = excluded.presupuesto, topes = excluded.topes;
      end if;

    elsif t in ('eventos', 'habitos', 'metas', 'movimientos', 'ahorros') then
      if d is null then
        execute format('delete from public.%I where id = $1', t) using (a ->> 'id')::uuid;
      elsif a is null then
        execute format('insert into public.%I select * from jsonb_populate_record(null::public.%I, $1)', t, t)
        using jsonb_build_object('creado', now()) || d || jsonb_build_object('user_id', yo);
      else
        select string_agg(format('%I = r.%I', attname, attname), ', ') into columnas from pg_catalog.pg_attribute
        where attrelid = format('public.%I', t)::regclass and attnum > 0 and not attisdropped and attname not in ('id', 'user_id', 'creado');
        execute format('update public.%I x set %s from jsonb_populate_record(null::public.%I, $1) r where x.id = r.id', t, columnas, t) using d;
      end if;
      get diagnostics n = row_count;
      if n = 0 then
        raise exception 'Eso ya cambió o se eliminó en otra computadora.' using errcode = 'P0002';
      end if;

    else
      perform public.aplicar_cambios_base(jsonb_build_array(c));
    end if;
  end loop;
end $$;
revoke all on function public.aplicar_cambios(jsonb) from public, anon;
grant execute on function public.aplicar_cambios(jsonb) to authenticated;
