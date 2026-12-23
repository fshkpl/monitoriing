-- Выполнить после 01_schema.sql. При необходимости включить расширение pg_cron
-- в Dashboard → Database → Extensions, затем выполнить этот файл заново.
create extension if not exists pg_cron with schema pg_catalog;
select cron.schedule(
  'fshk-deadline-reminders',
  '0 3 * * *',
  $$select public.generate_deadline_reminders();$$
);
