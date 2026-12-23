-- Выполните этот файл один раз, если 01_schema.sql был запущен до обновления голосовых.
-- Разрешает отправить на доработку с одним голосовым или файлом, без обязательного текста.
create or replace function public.review_assignment(p_assignment uuid,p_action text,p_note text default '')
returns void language plpgsql security definer set search_path='' as $$
declare v public.task_assignments%rowtype; t public.tasks%rowtype;
begin
 select * into v from public.task_assignments where id=p_assignment for update;
 if not found or v.status<>'submitted' then raise exception 'Нет результата для проверки'; end if;
 select * into t from public.tasks where id=v.task_id;
 if not public.is_active() or t.state<>'active' or not (t.creator_id=auth.uid() or public.is_director()) then raise exception 'Нет права проверки'; end if;
 if p_action not in ('approved','revision') or length(coalesce(p_note,''))>5000
  or (p_action='revision' and length(btrim(coalesce(p_note,'')))=0 and not exists(
    select 1 from public.attachments where assignment_id=v.id and context='feedback' and owner_id=auth.uid()
  )) then raise exception 'Добавьте текст, голосовое или файл с замечаниями'; end if;
 update public.task_assignments set status=p_action,feedback_note=coalesce(p_note,''),approved_at=case when p_action='approved' then now() else null end,updated_at=now() where id=v.id;
 insert into public.task_events(task_id,assignment_id,actor_id,kind,body) values(v.task_id,v.id,auth.uid(),p_action,coalesce(p_note,''));
 insert into public.notifications(user_id,kind,body,task_id,assignment_id)
 values(v.user_id,'task_'||p_action,case when p_action='revision' then 'Вернули на доработку: ' else 'Приняли результат: ' end||t.title,v.task_id,v.id);
end $$;
revoke all on function public.review_assignment(uuid,text,text) from public,anon;
grant execute on function public.review_assignment(uuid,text,text) to authenticated;
