-- Режим дизайна: применить один раз в SQL Editor после 01_schema.sql.
-- Существующие поручения, сотрудники, посещаемость и файлы не меняются.
begin;

alter table public.app_settings
  add column if not exists ui_design jsonb not null default '{}'::jsonb;

create or replace function public.set_ui_design(p_design jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_director() then
    raise exception 'Только директор может изменять оформление';
  end if;
  if p_design is null or jsonb_typeof(p_design) <> 'object'
     or octet_length(p_design::text) > 32768
     or jsonb_typeof(p_design->'themes') <> 'object'
     or jsonb_typeof(p_design->'layouts') <> 'object' then
    raise exception 'Некорректные настройки оформления';
  end if;
  if exists (select 1 from jsonb_object_keys(p_design) as k(name)
             where name not in ('themes','layouts')) then
    raise exception 'Неизвестный раздел оформления';
  end if;
  if exists (select 1 from jsonb_each(p_design->'themes') as item(scope,theme)
             where scope not in ('all','director','administration','staff','teacher','master','curator')
                or jsonb_typeof(theme) <> 'object')
     or exists (select 1 from jsonb_each(p_design->'layouts') as item(scope,zones)
                where scope not in ('all','director','administration','staff','teacher','master','curator')
                   or jsonb_typeof(zones) <> 'object') then
    raise exception 'Неизвестная роль оформления';
  end if;
  update public.app_settings set ui_design = p_design where id = true;
end $$;

revoke all on function public.set_ui_design(jsonb) from public, anon;
grant execute on function public.set_ui_design(jsonb) to authenticated;

commit;
