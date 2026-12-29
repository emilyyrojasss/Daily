-- My Daily: tablas, validaciones, seguridad por persona y guardado atómico.

create table public.proyectos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  espacio text not null default 'trabajo' check (espacio in ('trabajo', 'u', 'personal')),
  nombre text not null check (char_length(btrim(nombre)) between 1 and 60),
  color text not null check (color in ('baya', 'frambuesa', 'naranja', 'ocre', 'oliva', 'lavanda')),
  creado timestamptz not null default now(),
  unique (id, user_id, espacio)
);
create unique index proyectos_nombre_unico on public.proyectos (user_id, espacio, lower(nombre));

-- La llave (proyecto_id, user_id, espacio) impide apuntar a un proyecto de otra persona o de otro espacio.
create table public.actividades (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  espacio text not null default 'trabajo' check (espacio in ('trabajo', 'u', 'personal')),
  titulo text not null check (char_length(btrim(titulo)) between 1 and 200),
  proyecto_id uuid,
  fecha date not null,
  inicio time,
  fin time,
  nota text not null default '' check (char_length(nota) <= 5000),
  estado text not null default 'listo' check (estado in ('listo', 'proceso')),
  creado timestamptz not null default now(),
  constraint actividades_horas check ((inicio is null and fin is null) or (inicio is not null and fin is not null and fin > inicio)),
  foreign key (proyecto_id, user_id, espacio) references public.proyectos (id, user_id, espacio) on delete set null (proyecto_id)
);
create index actividades_fecha on public.actividades (user_id, fecha desc);
create index actividades_proyecto on public.actividades (proyecto_id);

create table public.pendientes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  espacio text not null default 'trabajo' check (espacio in ('trabajo', 'u', 'personal')),
  texto text not null check (char_length(btrim(texto)) between 1 and 200),
  proyecto_id uuid,
  fecha_limite date,
  prioridad text check (prioridad in ('alta', 'media', 'baja')),
  hecho boolean not null default false,
  creado timestamptz not null default now(),
  foreign key (proyecto_id, user_id, espacio) references public.proyectos (id, user_id, espacio) on delete set null (proyecto_id)
);
create index pendientes_persona on public.pendientes (user_id);
create index pendientes_proyecto on public.pendientes (proyecto_id);

-- Una fila por persona: solo puede haber un cronómetro andando.
create table public.cronometro (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  espacio text not null default 'trabajo' check (espacio in ('trabajo', 'u', 'personal')),
  titulo text not null default '' check (char_length(titulo) <= 200),
  proyecto_id uuid,
  inicio timestamptz not null default now(),
  foreign key (proyecto_id, user_id, espacio) references public.proyectos (id, user_id, espacio) on delete set null (proyecto_id)
);

-- Computadoras que aceptaron recibir el recordatorio.
create table public.suscripciones (
  endpoint text primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  p256dh text not null,
  auth text not null,
  creado timestamptz not null default now()
);

do $$
declare t text;
begin
  foreach t in array array['proyectos', 'actividades', 'pendientes', 'cronometro', 'suscripciones'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "solo lo propio" on public.%I for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated, service_role', t);
  end loop;
end $$;

alter publication supabase_realtime add table public.proyectos, public.actividades, public.pendientes, public.cronometro;

-- Guarda una lista de cambios: o entran todos o no entra ninguno.
-- Corre con los permisos de quien llama, así que RLS sigue mandando.
create function public.aplicar_cambios(cambios jsonb) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  c jsonb; t text; a jsonb; d jsonb; n integer;
begin
  for c in select value from jsonb_array_elements(cambios) loop
    t := c ->> 'tabla';
    a := nullif(c -> 'antes', 'null'::jsonb);
    d := nullif(c -> 'despues', 'null'::jsonb);
    n := 1;

    if t = 'proyectos' then
      if d is null then
        delete from public.proyectos where id = (a ->> 'id')::uuid;
      elsif a is null then
        insert into public.proyectos (id, espacio, nombre, color, creado)
        select r.id, coalesce(r.espacio, 'trabajo'), r.nombre, r.color, coalesce(r.creado, now()) from jsonb_populate_record(null::public.proyectos, d) r;
      else
        update public.proyectos x set nombre = r.nombre, color = r.color
        from jsonb_populate_record(null::public.proyectos, d) r where x.id = r.id;
      end if;

    elsif t = 'actividades' then
      if d is null then
        delete from public.actividades where id = (a ->> 'id')::uuid;
      elsif a is null then
        insert into public.actividades (id, espacio, titulo, proyecto_id, fecha, inicio, fin, nota, estado, creado)
        select r.id, coalesce(r.espacio, 'trabajo'), r.titulo, r.proyecto_id, r.fecha, r.inicio, r.fin, coalesce(r.nota, ''), r.estado, coalesce(r.creado, now())
        from jsonb_populate_record(null::public.actividades, d) r;
      else
        update public.actividades x set titulo = r.titulo, proyecto_id = r.proyecto_id, fecha = r.fecha,
          inicio = r.inicio, fin = r.fin, nota = coalesce(r.nota, ''), estado = r.estado
        from jsonb_populate_record(null::public.actividades, d) r where x.id = r.id;
      end if;

    elsif t = 'pendientes' then
      if d is null then
        delete from public.pendientes where id = (a ->> 'id')::uuid;
      elsif a is null then
        insert into public.pendientes (id, espacio, texto, proyecto_id, fecha_limite, prioridad, hecho, creado)
        select r.id, coalesce(r.espacio, 'trabajo'), r.texto, r.proyecto_id, r.fecha_limite, r.prioridad, coalesce(r.hecho, false), coalesce(r.creado, now())
        from jsonb_populate_record(null::public.pendientes, d) r;
      else
        update public.pendientes x set texto = r.texto, proyecto_id = r.proyecto_id, fecha_limite = r.fecha_limite,
          prioridad = r.prioridad, hecho = r.hecho
        from jsonb_populate_record(null::public.pendientes, d) r where x.id = r.id;
      end if;

    elsif t = 'cronometro' then
      if d is null then
        delete from public.cronometro where user_id = (select auth.uid()) and inicio = (a ->> 'inicio')::timestamptz;
      elsif a is null then
        insert into public.cronometro (espacio, titulo, proyecto_id, inicio)
        select coalesce(r.espacio, 'trabajo'), coalesce(r.titulo, ''), r.proyecto_id, r.inicio from jsonb_populate_record(null::public.cronometro, d) r;
      else
        update public.cronometro x set titulo = coalesce(r.titulo, ''), proyecto_id = r.proyecto_id, inicio = r.inicio
        from jsonb_populate_record(null::public.cronometro, d) r where x.user_id = (select auth.uid());
      end if;

    else
      raise exception 'Tabla desconocida: %', t using errcode = '22023';
    end if;

    get diagnostics n = row_count;
    if n = 0 then
      raise exception 'Eso ya cambió o se eliminó en otra computadora.' using errcode = 'P0002';
    end if;
  end loop;
end $$;
revoke all on function public.aplicar_cambios(jsonb) from public, anon;
grant execute on function public.aplicar_cambios(jsonb) to authenticated;
