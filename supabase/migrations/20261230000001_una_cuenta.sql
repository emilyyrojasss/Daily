-- La app es de una sola persona: la primera cuenta se crea desde la app y después no entra nadie más.
create function public.my_daily_una_cuenta() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Sin esto, dos registros a la vez podrían pasar los dos.
  perform pg_catalog.pg_advisory_xact_lock(740219);
  if exists (select 1 from auth.users) then
    raise exception 'my_daily_cerrado' using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke all on function public.my_daily_una_cuenta() from public, anon, authenticated;
create trigger my_daily_una_cuenta before insert on auth.users for each row execute function public.my_daily_una_cuenta();

-- La pantalla de entrada pregunta si todavía se puede crear la cuenta. Solo responde sí o no.
create function public.falta_cuenta() returns boolean
language sql stable security definer set search_path = '' as $$ select not exists (select 1 from auth.users) $$;
revoke all on function public.falta_cuenta() from public;
grant execute on function public.falta_cuenta() to anon, authenticated;
