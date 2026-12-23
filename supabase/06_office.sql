-- Обязательное расширение для совместного редактирования Word и Excel.
-- Выполнить после 01_schema.sql, как для новых, так и для существующих проектов.
create or replace function public.can_add_attachment(p_context text,p_task uuid,p_assignment uuid,p_message uuid)
returns boolean language sql stable security definer set search_path=''
as $$ select public.is_active() and (
 (p_context='task' and exists(select 1 from public.tasks t where t.id=p_task and (t.creator_id=auth.uid() or public.is_director()) and t.state in ('active','paused')))
 or (p_context='submission' and exists(select 1 from public.task_assignments a join public.tasks t on t.id=a.task_id
  where a.id=p_assignment and a.user_id=auth.uid() and a.status in ('assigned','revision','submitted') and t.state='active'))
 or (p_context='feedback' and exists(select 1 from public.task_assignments a join public.tasks t on t.id=a.task_id
  where a.id=p_assignment and a.status='submitted' and (t.creator_id=auth.uid() or public.is_director())))
 or (p_context='chat' and exists(select 1 from public.messages m where m.id=p_message and m.sender_id=auth.uid() and m.deleted_at is null))
) $$;

alter table public.attachments add column if not exists office_key text;
alter table public.attachments add column if not exists office_version integer not null default 1;
alter table public.attachments add column if not exists office_saved_at timestamptz;
alter table public.attachments add column if not exists office_last_editor uuid references public.profiles(id) on delete set null;

create table if not exists public.office_revisions (
  id uuid primary key default gen_random_uuid(),
  attachment_id uuid not null references public.attachments(id) on delete cascade,
  version integer not null check(version > 0),
  storage_path text not null,
  editor_id uuid references public.profiles(id) on delete set null,
  saved_at timestamptz not null default now(),
  unique(attachment_id,version)
);
create index if not exists office_revisions_file_idx on public.office_revisions(attachment_id,version desc);
alter table public.office_revisions enable row level security;
revoke all on public.office_revisions from public,anon,authenticated;
grant select on public.office_revisions to authenticated;
drop policy if exists office_revisions_read on public.office_revisions;
create policy office_revisions_read on public.office_revisions for select to authenticated
 using(public.is_active() and exists(select 1 from public.attachments a
  where a.id=attachment_id and a.context='task' and public.can_view_task(a.task_id)));

-- Эти RPC вызываются только серверной функцией с ключом service_role.
create or replace function public.ensure_office_session(p_attachment uuid)
returns text language plpgsql security definer set search_path='' as $$
declare v public.attachments%rowtype;
begin
 select * into v from public.attachments where id=p_attachment and context='task' for update;
 if not found or lower(v.file_name) !~ '\.(docx|xlsx)$'
  then raise exception 'Редактор поддерживает только Word и Excel в поручении'; end if;
 if v.office_key is null then
  update public.attachments set office_key='fshk_'||replace(v.id::text,'-','')||'_'||replace(gen_random_uuid()::text,'-','')
  where id=v.id returning office_key into v.office_key;
 end if;
 insert into public.office_revisions(attachment_id,version,storage_path,editor_id,saved_at)
 values(v.id,1,v.storage_path,v.owner_id,v.created_at) on conflict(attachment_id,version) do nothing;
 return v.office_key;
end $$;

create or replace function public.save_office_revision(
 p_attachment uuid,p_key text,p_path text,p_editor uuid,p_final boolean)
returns integer language plpgsql security definer set search_path='' as $$
declare v public.attachments%rowtype; v_version integer; v_actor uuid;
begin
 select * into v from public.attachments where id=p_attachment and context='task' for update;
 if not found or v.office_key is distinct from p_key then raise exception 'Сессия документа устарела'; end if;
 if p_path is null or p_path not like v.owner_id::text||'/%'
  then raise exception 'Путь документа недопустим'; end if;
 v_actor := case when exists(select 1 from public.profiles where id=p_editor) then p_editor else v.owner_id end;
 v_version:=v.office_version+1;
 update public.attachments set storage_path=p_path,office_version=v_version,
  office_saved_at=now(),office_last_editor=v_actor,
  office_key=case when p_final then null else v.office_key end
 where id=p_attachment;
 insert into public.office_revisions(attachment_id,version,storage_path,editor_id)
 values(p_attachment,v_version,p_path,v_actor);
 insert into public.task_events(task_id,actor_id,kind,body)
 values(v.task_id,v_actor,'document_saved',v.file_name||' · версия '||v_version);
 return v_version;
end $$;

revoke all on function public.ensure_office_session(uuid),
 public.save_office_revision(uuid,text,text,uuid,boolean) from public,anon,authenticated;
grant execute on function public.ensure_office_session(uuid),
 public.save_office_revision(uuid,text,text,uuid,boolean) to service_role;
