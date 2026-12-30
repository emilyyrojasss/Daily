-- Los espacios: cada persona crea, cambia y elimina los suyos.
create table public.espacios (
  id text not null check (char_length(id) between 1 and 40),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nombre text not null check (char_length(btrim(nombre)) between 1 and 24),
  detalle text not null default '' check (char_length(detalle) <= 60),
  icono text not null default 'estrella' check (icono in ('trabajo', 'u', 'personal', 'libro', 'estrella', 'casa', 'camara', 'dinero')),
  color text not null check (color in ('baya', 'frambuesa', 'naranja', 'ocre', 'oliva', 'lavanda') or color ~ '^#[0-9A-F]{6}$'),
  color_horario text check (color_horario in ('baya', 'frambuesa', 'naranja', 'ocre', 'oliva', 'lavanda')),
  creado timestamptz not null default now(),
  primary key (user_id, id)
);
create unique index espacios_nombre_unico on public.espacios (user_id, lower(nombre));
alter table public.espacios enable row level security;
create policy "solo lo propio" on public.espacios for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.espacios from anon;
grant select, insert, update, delete on public.espacios to authenticated, service_role;
alter publication supabase_realtime add table public.espacios;

-- Toda cuenta empieza con tres.
create function public.espacios_iniciales(persona uuid) returns void language sql security definer set search_path = '' as $$
  insert into public.espacios (user_id, id, nombre, detalle, icono, color, color_horario, creado) values
    (persona, 'trabajo', 'Trabajo', 'Clientes, entregas y proyectos', 'trabajo', 'frambuesa', null, now()),
    (persona, 'u', 'Vē', 'Cursos, tareas y exámenes', 'u', 'lavanda', 'baya', now() + interval '1 ms'),
    (persona, 'personal', 'Personal', 'Tus cosas, metas y vueltas', 'personal', 'oliva', 'naranja', now() + interval '2 ms')
  on conflict do nothing;
$$;
create function public.al_crear_cuenta() returns trigger language plpgsql security definer set search_path = '' as $$
begin perform public.espacios_iniciales(new.id); return new; end $$;
revoke all on function public.espacios_iniciales(uuid), public.al_crear_cuenta() from public, anon, authenticated;
create trigger my_daily_espacios after insert on auth.users for each row execute function public.al_crear_cuenta();
select public.espacios_iniciales(id) from auth.users;

-- Lo anotado siempre es de un espacio que existe: no se puede eliminar uno con cosas adentro sin eliminarlas también.
do $$
declare t text;
begin
  foreach t in array array['proyectos', 'actividades', 'pendientes', 'cronometro'] loop
    execute format('alter table public.%I drop constraint %I', t, t || '_espacio_check');
    execute format('alter table public.%I add constraint %I foreign key (user_id, espacio) references public.espacios (user_id, id)', t, t || '_espacio');
  end loop;
end $$;

-- Un proyecto puede llevar un color de la paleta o un código propio.
alter table public.proyectos drop constraint proyectos_color_check;
alter table public.proyectos add constraint proyectos_color_check check (color in ('baya', 'frambuesa', 'naranja', 'ocre', 'oliva', 'lavanda') or color ~ '^#[0-9A-F]{6}$');

-- El horario semanal: lo que se repite todas las semanas, de todos los espacios juntos.
create table public.horario (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  espacio text not null,
  titulo text not null check (char_length(btrim(titulo)) between 1 and 80),
  color text check (color ~ '^(baya|frambuesa|naranja|ocre|oliva|lavanda)(-claro|-oscuro)?$'), -- vacío: el del espacio
  dias smallint[] not null check (cardinality(dias) between 1 and 7 and dias <@ array[0, 1, 2, 3, 4, 5, 6]::smallint[]),
  inicio time not null,
  fin time not null,
  creado timestamptz not null default now(),
  constraint horario_horas check (fin > inicio),
  constraint horario_espacio foreign key (user_id, espacio) references public.espacios (user_id, id)
);
create index horario_persona on public.horario (user_id);

alter table public.horario enable row level security;
create policy "solo lo propio" on public.horario for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.horario from anon;
grant select, insert, update, delete on public.horario to authenticated, service_role;
alter publication supabase_realtime add table public.horario;

-- La misma función de antes, ahora también con los espacios y el horario.
-- Guarda una lista de cambios: o entran todos o no entra ninguno.
-- Corre con los permisos de quien llama, así que RLS sigue mandando.
create or replace function public.aplicar_cambios(cambios jsonb) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  c jsonb; t text; a jsonb; d jsonb; n integer;
begin
  for c in select value from jsonb_array_elements(cambios) loop
    t := c ->> 'tabla';
    a := nullif(c -> 'antes', 'null'::jsonb);
    d := nullif(c -> 'despues', 'null'::jsonb);
    n := 1;

    if t = 'espacios' then
      if d is null then
        delete from public.espacios where user_id = (select auth.uid()) and id = a ->> 'id';
      elsif a is null then
        insert into public.espacios (id, nombre, detalle, icono, color, color_horario, creado)
        select r.id, r.nombre, coalesce(r.detalle, ''), r.icono, r.color, r.color_horario, coalesce(r.creado, now()) from jsonb_populate_record(null::public.espacios, d) r;
      else
        update public.espacios x set nombre = r.nombre, detalle = coalesce(r.detalle, ''), icono = r.icono, color = r.color, color_horario = r.color_horario
        from jsonb_populate_record(null::public.espacios, d) r where x.user_id = (select auth.uid()) and x.id = r.id;
      end if;

    elsif t = 'proyectos' then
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

    elsif t = 'horario' then
      if d is null then
        delete from public.horario where id = (a ->> 'id')::uuid;
      elsif a is null then
        insert into public.horario (id, espacio, titulo, color, dias, inicio, fin, creado)
        select r.id, r.espacio, r.titulo, r.color, r.dias, r.inicio, r.fin, coalesce(r.creado, now()) from jsonb_populate_record(null::public.horario, d) r;
      else
        update public.horario x set espacio = r.espacio, titulo = r.titulo, color = r.color, dias = r.dias, inicio = r.inicio, fin = r.fin
        from jsonb_populate_record(null::public.horario, d) r where x.id = r.id;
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
