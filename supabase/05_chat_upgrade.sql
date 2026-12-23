-- Выполнить один раз после 01_schema.sql, если база создана до версии 4.
alter table public.messages add column if not exists edited_at timestamptz;
alter table public.messages add column if not exists deleted_at timestamptz;
drop policy if exists reads_read on public.conversation_reads;
create policy reads_read on public.conversation_reads for select to authenticated
 using(public.can_access_conversation(conversation_id));

create or replace function public.can_view_attachment(p_id uuid) returns boolean language sql stable security definer set search_path=''
as $$ select exists (
 select 1 from public.attachments a where a.id=p_id and public.is_active() and (
  a.owner_id=auth.uid() or
  (a.context='task' and public.can_view_task(a.task_id)) or
  (a.context in ('submission','feedback') and exists(select 1 from public.task_assignments b where b.id=a.assignment_id and public.can_view_task(b.task_id))) or
  (a.context='chat' and exists(select 1 from public.messages m where m.id=a.message_id and m.deleted_at is null and public.can_access_conversation(m.conversation_id)))
 )) $$;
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

create or replace function public.edit_message(p_message uuid,p_body text)
returns void language plpgsql security definer set search_path='' as $$
declare v public.messages%rowtype;
begin
 select * into v from public.messages where id=p_message for update;
 if not found or v.sender_id<>auth.uid() or not public.is_active() or v.deleted_at is not null
  then raise exception 'Это сообщение нельзя изменить'; end if;
 if length(coalesce(p_body,''))>8000 or (length(btrim(coalesce(p_body,'')))=0 and not exists(
   select 1 from public.attachments where message_id=p_message and context='chat'))
  then raise exception 'Добавьте текст или оставьте вложение'; end if;
 update public.messages set body=coalesce(p_body,''),edited_at=now() where id=p_message;
end $$;
create or replace function public.delete_message(p_message uuid)
returns void language plpgsql security definer set search_path='' as $$
declare v public.messages%rowtype;
begin
 select * into v from public.messages where id=p_message for update;
 if not found or v.sender_id<>auth.uid() or not public.is_active() then raise exception 'Вы не можете удалить это сообщение'; end if;
 update public.messages set body='',deleted_at=coalesce(deleted_at,now()) where id=p_message;
end $$;
revoke all on function public.edit_message(uuid,text),public.delete_message(uuid) from public,anon;
grant execute on function public.edit_message(uuid,text),public.delete_message(uuid) to authenticated;
