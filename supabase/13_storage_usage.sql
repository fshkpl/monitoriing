-- Панель хранилища директора. Выполнить после 01_schema.sql.
-- Возвращает только суммарные размеры объектов этого проекта, без имён и путей файлов.
begin;

create or replace function public.storage_usage_snapshot()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_total bigint;
  v_files bigint;
  v_avatars bigint;
  v_objects bigint;
begin
  if not public.is_director() then
    raise exception 'Доступ к сведениям о хранилище есть только у директора' using errcode = '42501';
  end if;

  select
    coalesce(sum((metadata->>'size')::bigint), 0)::bigint,
    coalesce(sum(case when bucket_id = 'college-files' then (metadata->>'size')::bigint else 0 end), 0)::bigint,
    coalesce(sum(case when bucket_id = 'college-avatars' then (metadata->>'size')::bigint else 0 end), 0)::bigint,
    count(*)::bigint
  into v_total, v_files, v_avatars, v_objects
  from storage.objects
  where metadata->>'size' is not null;

  return jsonb_build_object(
    'bytes', v_total,
    'file_bytes', v_files,
    'avatar_bytes', v_avatars,
    'objects', v_objects,
    'checked_at', now()
  );
end $$;

revoke all on function public.storage_usage_snapshot() from public, anon;
grant execute on function public.storage_usage_snapshot() to authenticated;

commit;
