-- Programa el recordatorio: lunes a viernes, 5:05 p. m. de Costa Rica (23:05 UTC, sin horario de verano).
-- Cambiá los dos valores marcados y corrélo en el SQL Editor, después de desplegar la función.
-- No guardés este archivo con el secreto real.
create extension if not exists pg_cron;
create extension if not exists pg_net;

select vault.create_secret('https://TU_PROYECTO.supabase.co/functions/v1/recordatorio', 'recordatorio_url'); -- <- cambiá esto
select vault.create_secret('EL_MISMO_VALOR_DE_RECORDATORIO_SECRETO', 'recordatorio_secreto');               -- <- cambiá esto

select cron.schedule('my-daily-recordatorio', '5 23 * * 1-5', $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'recordatorio_url'),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-secreto', (select decrypted_secret from vault.decrypted_secrets where name = 'recordatorio_secreto')),
    body := '{}'::jsonb
  );
$$);
