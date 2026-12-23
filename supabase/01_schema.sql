-- ФСХК · Мониторинг. Выполнить целиком в SQL Editor нового проекта Supabase.
-- Учетные записи создаются только через Auth Admin API (Edge Function).
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null check (length(btrim(full_name)) between 3 and 180),
  login text not null unique,
  role text not null check (role in ('director','administration','staff','teacher','master')),
  position text not null default '',
  is_curator boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists public.profile_private (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  birthday date,
  address text not null default '',
  phone text not null default '',
  recovery_email text not null default ''
);
create table if not exists public.app_settings (
  id boolean primary key default true check(id),
  allow_director_assignments boolean not null default false,
  analytics_roles text[] not null default '{}'
);
insert into public.app_settings(id) values (true) on conflict do nothing;

create table if not exists public.study_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  academic_year text not null default '',
  course smallint check (course between 1 and 5),
  active boolean not null default true,
  unique(name,academic_year)
);
create table if not exists public.group_curators (
  group_id uuid not null references public.study_groups(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  primary key(group_id,user_id)
);

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.profiles(id),
  title text not null check(length(btrim(title)) between 3 and 180),
  description text not null default '',
  due_at timestamptz not null,
  state text not null default 'active' check(state in ('active','paused','cancelled','deleted')),
  revision integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists tasks_creator_idx on public.tasks(creator_id,created_at desc);
create table if not exists public.task_assignments (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  user_id uuid not null references public.profiles(id),
  status text not null default 'assigned' check(status in ('assigned','submitted','revision','approved')),
  submission_note text not null default '',
  feedback_note text not null default '',
  submitted_at timestamptz,
  approved_at timestamptz,
  updated_at timestamptz not null default now(),
  unique(task_id,user_id)
);
create index if not exists assignments_user_idx on public.task_assignments(user_id,status);
create table if not exists public.task_events (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  assignment_id uuid references public.task_assignments(id) on delete cascade,
  actor_id uuid not null references public.profiles(id),
  kind text not null,
  body text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  kind text not null check(kind in ('direct','channel')),
  title text not null default '',
  target_role text,
  direct_key text unique,
  created_at timestamptz not null default now(),
  check((kind='direct' and direct_key is not null) or (kind='channel' and direct_key is null))
);
create table if not exists public.conversation_members (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  primary key(conversation_id,user_id)
);
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id),
  body text not null default '',
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  deleted_at timestamptz,
  check(length(body)<=8000)
);
create index if not exists messages_conversation_idx on public.messages(conversation_id,created_at desc);
create table if not exists public.conversation_reads (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  last_seen timestamptz not null default now(),
  primary key(conversation_id,user_id)
);
create table if not exists public.attachments (
  id uuid primary key default gen_random_uuid(),
  context text not null check(context in ('task','submission','feedback','chat')),
  task_id uuid references public.tasks(id) on delete cascade,
  assignment_id uuid references public.task_assignments(id) on delete cascade,
  message_id uuid references public.messages(id) on delete cascade,
  owner_id uuid not null references public.profiles(id),
  storage_path text not null unique,
  file_name text not null,
  mime_type text not null default 'application/octet-stream',
  file_size bigint not null check(file_size between 0 and 52428800),
  created_at timestamptz not null default now(),
  check ((context='task' and task_id is not null and assignment_id is null and message_id is null)
    or (context in ('submission','feedback') and assignment_id is not null and task_id is null and message_id is null)
    or (context='chat' and message_id is not null and task_id is null and assignment_id is null))
);
create index if not exists attachment_task_idx on public.attachments(task_id);
create index if not exists attachment_assignment_idx on public.attachments(assignment_id);
create index if not exists attachment_message_idx on public.attachments(message_id);
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null,
  body text not null,
  task_id uuid references public.tasks(id) on delete cascade,
  conversation_id uuid references public.conversations(id) on delete cascade,
  assignment_id uuid references public.task_assignments(id) on delete cascade,
  day_key date not null default (now() at time zone 'Asia/Qyzylorda')::date,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index if not exists notifications_user_idx on public.notifications(user_id,created_at desc);
create unique index if not exists reminder_once_daily_idx
  on public.notifications(user_id,assignment_id,kind,day_key) where kind in ('deadline_soon','deadline_overdue');

create unique index if not exists channel_unique_idx on public.conversations(coalesce(target_role,'all')) where kind='channel';
insert into public.conversations(kind,title,target_role) values
  ('channel','Общий чат',null),
  ('channel','Администрация','administration'),
  ('channel','Рабочий персонал','staff'),
  ('channel','Преподаватели','teacher'),
  ('channel','Мастера','master'),
  ('channel','Кураторы','curator')
on conflict do nothing;

-- Все функции-проверки выполняются от владельца схемы, чтобы RLS не зацикливалась.
create or replace function public.is_active() returns boolean language sql stable security definer set search_path=''
as $$ select exists(select 1 from public.profiles where id=auth.uid() and active) $$;
create or replace function public.is_director() returns boolean language sql stable security definer set search_path=''
as $$ select exists(select 1 from public.profiles where id=auth.uid() and role='director' and active) $$;
create or replace function public.can_manage_tasks() returns boolean language sql stable security definer set search_path=''
as $$ select exists(select 1 from public.profiles where id=auth.uid() and role in ('director','administration','staff') and active) $$;
create or replace function public.can_analyze() returns boolean language sql stable security definer set search_path=''
as $$ select exists (
 select 1 from public.profiles p cross join public.app_settings s where p.id=auth.uid() and p.active and
 (p.role in ('director','administration','staff') or p.role=any(s.analytics_roles)
  or (p.is_curator and 'curator'=any(s.analytics_roles)))
) $$;
create or replace function public.can_view_task(p_task uuid) returns boolean language sql stable security definer set search_path=''
as $$ select public.is_active() and (public.is_director() or exists (
 select 1 from public.tasks t where t.id=p_task and t.creator_id=auth.uid()) or exists (
 select 1 from public.task_assignments a where a.task_id=p_task and a.user_id=auth.uid())) $$;
create or replace function public.can_access_conversation(p_conversation uuid) returns boolean language sql stable security definer set search_path=''
as $$ select public.is_active() and exists (
 select 1 from public.conversations c join public.profiles p on p.id=auth.uid()
 where c.id=p_conversation and (
  (c.kind='direct' and exists(select 1 from public.conversation_members m where m.conversation_id=c.id and m.user_id=auth.uid()))
  or (c.kind='channel' and (c.target_role is null or p.role in ('director','administration','staff')
   or p.role=c.target_role or (c.target_role='curator' and p.is_curator)))
 )
) $$;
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

alter table public.profiles enable row level security;
alter table public.profile_private enable row level security;
alter table public.app_settings enable row level security;
alter table public.study_groups enable row level security;
alter table public.group_curators enable row level security;
alter table public.tasks enable row level security;
alter table public.task_assignments enable row level security;
alter table public.task_events enable row level security;
alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;
alter table public.conversation_reads enable row level security;
alter table public.attachments enable row level security;
alter table public.notifications enable row level security;

revoke all on all tables in schema public from anon,authenticated;
grant usage on schema public to authenticated;
-- На новых проектах Supabase серверная роль может не получать права на новые таблицы автоматически.
-- manage-user проверяет директора и создаёт профили только с этой ролью.
grant usage on schema public to service_role;
grant select,insert,update on public.profiles to service_role;
grant select on public.profiles,public.app_settings,public.study_groups,public.group_curators,
 public.tasks,public.task_assignments,public.task_events,public.conversations,public.conversation_members,
 public.messages,public.conversation_reads,public.attachments,public.notifications,public.profile_private to authenticated;
grant insert on public.messages,public.attachments,public.study_groups,public.group_curators to authenticated;
grant update on public.study_groups to authenticated;
grant delete on public.attachments,public.study_groups,public.group_curators to authenticated;

create policy profiles_read on public.profiles for select to authenticated using (public.is_active());
create policy private_read on public.profile_private for select to authenticated using (user_id=auth.uid() or public.is_director());
create policy settings_read on public.app_settings for select to authenticated using(public.is_active());
create policy groups_read on public.study_groups for select to authenticated using(public.is_active());
create policy groups_write on public.study_groups for insert to authenticated with check(public.is_director());
create policy groups_edit on public.study_groups for update to authenticated using(public.is_director()) with check(public.is_director());
create policy groups_delete on public.study_groups for delete to authenticated using(public.is_director());
create policy group_curators_read on public.group_curators for select to authenticated using(public.is_active());
create policy group_curators_write on public.group_curators for insert to authenticated with check(public.is_director());
create policy group_curators_delete on public.group_curators for delete to authenticated using(public.is_director());
create policy tasks_read on public.tasks for select to authenticated using(public.can_view_task(id));
create policy assignments_read on public.task_assignments for select to authenticated using(public.can_view_task(task_id));
create policy events_read on public.task_events for select to authenticated using(public.can_view_task(task_id));
create policy conversations_read on public.conversations for select to authenticated using(public.can_access_conversation(id));
create policy members_read on public.conversation_members for select to authenticated using(public.can_access_conversation(conversation_id));
create policy messages_read on public.messages for select to authenticated using(public.can_access_conversation(conversation_id));
create policy messages_write on public.messages for insert to authenticated with check(sender_id=auth.uid() and public.can_access_conversation(conversation_id));
create policy reads_read on public.conversation_reads for select to authenticated using(public.can_access_conversation(conversation_id));
-- INSERT ... RETURNING должен видеть собственную новую строку ещё до следующего SQL-запроса.
-- can_view_attachment(id) читает таблицу повторно и может не увидеть эту строку в том же statement.
create policy attachments_read on public.attachments for select to authenticated using(
 public.is_active() and (owner_id=auth.uid() or public.can_view_attachment(id)));
create policy attachments_write on public.attachments for insert to authenticated with check(
 owner_id=auth.uid() and storage_path like auth.uid()::text||'/%' and
 public.can_add_attachment(context,task_id,assignment_id,message_id));
create policy attachments_delete on public.attachments for delete to authenticated using(
 owner_id=auth.uid() and (context='chat' or public.can_add_attachment(context,task_id,assignment_id,message_id)));
create policy notifications_read on public.notifications for select to authenticated using(user_id=auth.uid());

-- Настоящее удаление объектов Storage делает владелец файла; таблица содержит только ссылку.
insert into storage.buckets(id,name,public,file_size_limit) values ('college-files','college-files',false,52428800)
on conflict(id) do update set public=false,file_size_limit=52428800;
create policy college_file_upload on storage.objects for insert to authenticated
 with check(bucket_id='college-files' and name like auth.uid()::text||'/%' and public.is_active());
create policy college_file_read on storage.objects for select to authenticated
 using(bucket_id='college-files' and public.is_active() and (
  name like auth.uid()::text||'/%' or exists(
   select 1 from public.attachments a where a.storage_path=name and public.can_view_attachment(a.id))));
create policy college_file_delete on storage.objects for delete to authenticated
 using(bucket_id='college-files' and name like auth.uid()::text||'/%' and public.is_active()
  and not exists(select 1 from public.attachments a join public.task_assignments b on b.id=a.assignment_id
   where a.storage_path=name and a.context='submission' and b.status='approved'));

create or replace function public.create_task(p_title text,p_description text,p_due_at timestamptz,p_recipients uuid[],p_roles text[],p_curators boolean default false)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=auth.uid(); v_task uuid; v_count integer;
begin
 if not public.can_manage_tasks() then raise exception 'Нет права создавать поручения'; end if;
 if length(btrim(coalesce(p_title,''))) not between 3 and 180 or length(coalesce(p_description,''))>12000
  or p_due_at<=now() or p_due_at>now()+interval '5 years' then raise exception 'Проверьте название, описание и срок'; end if;
 if exists(select 1 from unnest(coalesce(p_roles,'{}'::text[])) as selected(role) where selected.role not in ('all','administration','staff','teacher','master','director'))
  then raise exception 'Недопустимая категория'; end if;
 insert into public.tasks(creator_id,title,description,due_at)
 values(v_actor,btrim(p_title),coalesce(p_description,''),p_due_at) returning id into v_task;
 insert into public.task_assignments(task_id,user_id)
 select v_task,p.id from public.profiles p cross join public.app_settings s
 where p.active and (p.id=any(coalesce(p_recipients,'{}'::uuid[])) or p.role=any(coalesce(p_roles,'{}'::text[]))
   or 'all'=any(coalesce(p_roles,'{}'::text[])) or (p_curators and p.is_curator))
  and (p.role<>'director' or (s.allow_director_assignments and p.id<>v_actor));
 get diagnostics v_count=row_count;
 if v_count=0 then raise exception 'Выберите хотя бы одного получателя (проверьте настройки директора)'; end if;
 insert into public.task_events(task_id,actor_id,kind,body) values(v_task,v_actor,'created',v_count::text||' получателей');
 insert into public.notifications(user_id,kind,body,task_id,assignment_id)
 select a.user_id,'task_new','Новое поручение: '||btrim(p_title),v_task,a.id
 from public.task_assignments a where a.task_id=v_task;
 return v_task;
end $$;

create or replace function public.edit_task(p_task uuid,p_title text,p_description text,p_due_at timestamptz)
returns void language plpgsql security definer set search_path='' as $$
declare v public.tasks%rowtype;
begin
 select * into v from public.tasks where id=p_task for update;
 if not public.is_active() or not found or not (v.creator_id=auth.uid() or public.is_director()) or v.state not in ('active','paused') then raise exception 'Поручение нельзя изменить'; end if;
 if length(btrim(coalesce(p_title,''))) not between 3 and 180 or length(coalesce(p_description,''))>12000
  or p_due_at<=now() then raise exception 'Проверьте название, описание и срок'; end if;
 update public.tasks set title=btrim(p_title),description=coalesce(p_description,''),due_at=p_due_at,revision=revision+1,updated_at=now() where id=p_task;
 insert into public.task_events(task_id,actor_id,kind,body) values(p_task,auth.uid(),'edited','Изменены данные поручения');
 insert into public.notifications(user_id,kind,body,task_id,assignment_id)
 select a.user_id,'task_edited','Изменено поручение: '||btrim(p_title),p_task,a.id from public.task_assignments a where a.task_id=p_task;
end $$;

create or replace function public.set_task_state(p_task uuid,p_state text)
returns void language plpgsql security definer set search_path='' as $$
declare v public.tasks%rowtype;
begin
 select * into v from public.tasks where id=p_task for update;
 if not public.is_active() or not found or not (v.creator_id=auth.uid() or public.is_director()) or v.state='deleted'
  or p_state not in ('active','paused','cancelled','deleted') then raise exception 'Недоступное действие'; end if;
 update public.tasks set state=p_state,deleted_at=case when p_state='deleted' then now() else null end,updated_at=now() where id=p_task;
 insert into public.task_events(task_id,actor_id,kind,body) values(p_task,auth.uid(),'state',p_state);
 insert into public.notifications(user_id,kind,body,task_id,assignment_id)
 select a.user_id,'task_state','Статус поручения «'||v.title||'»: '||p_state,p_task,a.id
 from public.task_assignments a where a.task_id=p_task;
end $$;

create or replace function public.submit_assignment(p_assignment uuid,p_note text)
returns void language plpgsql security definer set search_path='' as $$
declare v public.task_assignments%rowtype; t public.tasks%rowtype;
begin
 select * into v from public.task_assignments where id=p_assignment for update;
 if not found or v.user_id<>auth.uid() or not public.is_active() or v.status not in ('assigned','revision','submitted')
  then raise exception 'Вы не можете отправить этот результат'; end if;
 select * into t from public.tasks where id=v.task_id;
 if t.state<>'active' then raise exception 'Поручение приостановлено или отменено'; end if;
 if length(coalesce(p_note,''))>5000 then raise exception 'Комментарий слишком длинный'; end if;
 if length(btrim(coalesce(p_note,'')))=0 and not exists(select 1 from public.attachments where assignment_id=v.id and context='submission')
  then raise exception 'Добавьте текст или файл'; end if;
 update public.task_assignments set status='submitted',submission_note=coalesce(p_note,''),feedback_note='',submitted_at=now(),approved_at=null,updated_at=now() where id=v.id;
 insert into public.task_events(task_id,assignment_id,actor_id,kind,body) values(v.task_id,v.id,auth.uid(),'submitted',coalesce(p_note,''));
 insert into public.notifications(user_id,kind,body,task_id,assignment_id)
 values(t.creator_id,'task_submitted','Результат на проверку: '||t.title,v.task_id,v.id);
end $$;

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

create or replace function public.update_my_profile(p_position text,p_birthday date,p_address text,p_phone text,p_recovery_email text)
returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.is_active() then raise exception 'Нет доступа'; end if;
 if length(coalesce(p_position,''))>180 or length(coalesce(p_address,''))>400 or length(coalesce(p_phone,''))>90
  or length(coalesce(p_recovery_email,''))>180 then raise exception 'Одно из полей слишком длинное'; end if;
 update public.profiles set position=coalesce(p_position,'') where id=auth.uid();
 insert into public.profile_private(user_id,birthday,address,phone,recovery_email)
 values(auth.uid(),p_birthday,coalesce(p_address,''),coalesce(p_phone,''),coalesce(p_recovery_email,''))
 on conflict(user_id) do update set birthday=excluded.birthday,address=excluded.address,phone=excluded.phone,recovery_email=excluded.recovery_email;
end $$;

create or replace function public.get_or_create_direct(p_user uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_key text; v_id uuid;
begin
 if not public.is_active() or p_user=auth.uid() or not exists(select 1 from public.profiles where id=p_user and active)
  then raise exception 'Собеседник недоступен'; end if;
 v_key:=least(auth.uid()::text,p_user::text)||':'||greatest(auth.uid()::text,p_user::text);
 insert into public.conversations(kind,direct_key) values('direct',v_key) on conflict(direct_key) do nothing;
 select id into v_id from public.conversations where direct_key=v_key;
 insert into public.conversation_members(conversation_id,user_id) values(v_id,auth.uid()),(v_id,p_user) on conflict do nothing;
 return v_id;
end $$;
create or replace function public.mark_conversation(p_conversation uuid)
returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.can_access_conversation(p_conversation) then raise exception 'Нет доступа'; end if;
 insert into public.conversation_reads(conversation_id,user_id,last_seen) values(p_conversation,auth.uid(),now())
 on conflict(conversation_id,user_id) do update set last_seen=excluded.last_seen;
 update public.notifications set read_at=now() where user_id=auth.uid() and conversation_id=p_conversation and read_at is null;
end $$;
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
create or replace function public.mark_notifications(p_ids uuid[])
returns void language plpgsql security definer set search_path='' as $$
begin update public.notifications set read_at=now() where user_id=auth.uid() and id=any(p_ids); end $$;
create or replace function public.set_analytics_roles(p_roles text[])
returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.is_director() or exists(select 1 from unnest(coalesce(p_roles,'{}'::text[])) as selected(role) where selected.role not in ('teacher','master','curator')) then raise exception 'Нет права изменить настройки'; end if;
 update public.app_settings set analytics_roles=coalesce(p_roles,'{}'::text[]) where id=true;
end $$;
create or replace function public.set_director_assignments(p_enabled boolean)
returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.is_director() then raise exception 'Нет права изменить настройки'; end if;
 update public.app_settings set allow_director_assignments=coalesce(p_enabled,false) where id=true;
end $$;

create or replace function public.notify_chat_message() returns trigger language plpgsql security definer set search_path='' as $$
declare v public.conversations%rowtype;
begin
 select * into v from public.conversations where id=new.conversation_id;
 insert into public.notifications(user_id,kind,body,conversation_id)
 select p.id,'chat_message','Новое сообщение в чате: '||case when v.kind='channel' then v.title else 'личная переписка' end,v.id
 from public.profiles p where p.active and p.id<>new.sender_id and
  ((v.kind='direct' and exists(select 1 from public.conversation_members m where m.conversation_id=v.id and m.user_id=p.id))
   or (v.kind='channel' and (v.target_role is null or p.role='director'
    or p.role=v.target_role or (v.target_role='curator' and p.is_curator))));
 return new;
end $$;
create trigger chat_new_notification after insert on public.messages for each row execute function public.notify_chat_message();

-- Вызывается Supabase Cron ежедневно (02_reminders.sql), без ключей и HTTP.
create or replace function public.generate_deadline_reminders() returns integer language plpgsql security definer set search_path='' as $$
declare v_count integer;
begin
 insert into public.notifications(user_id,kind,body,task_id,assignment_id)
 select a.user_id,case when t.due_at<now() then 'deadline_overdue' else 'deadline_soon' end,
  case when t.due_at<now() then 'Просрочено: ' else 'Скоро срок: ' end||t.title,t.id,a.id
 from public.task_assignments a join public.tasks t on t.id=a.task_id join public.profiles p on p.id=a.user_id
 where t.state='active' and t.due_at<now()+interval '48 hours' and a.status in ('assigned','revision') and p.active
  and not exists(select 1 from public.notifications n where n.user_id=a.user_id and n.assignment_id=a.id
   and n.kind=case when t.due_at<now() then 'deadline_overdue' else 'deadline_soon' end
   and n.day_key=(now() at time zone 'Asia/Qyzylorda')::date)
 on conflict do nothing;
 get diagnostics v_count=row_count;
 return v_count;
end $$;
create or replace function public.analytics_snapshot()
returns table(task_id uuid,creator_id uuid,user_id uuid,status text,due_at timestamptz,created_at timestamptz,approved_at timestamptz,state text)
language plpgsql stable security definer set search_path='' as $$
begin
 if not public.can_analyze() then raise exception 'Нет доступа к аналитике'; end if;
 return query select t.id,t.creator_id,a.user_id,a.status,t.due_at,t.created_at,a.approved_at,t.state
 from public.tasks t join public.task_assignments a on a.task_id=t.id where t.state<>'deleted';
end $$;
revoke all on all functions in schema public from public,anon;
revoke all on function public.generate_deadline_reminders() from authenticated;

-- Функции-проверки не предоставляются роли anon; управление выполняют RPC от authenticated.
grant execute on function public.is_active(),public.is_director(),public.can_manage_tasks(),public.can_analyze() to authenticated;
grant execute on function public.can_view_task(uuid),public.can_access_conversation(uuid),public.can_view_attachment(uuid),public.can_add_attachment(text,uuid,uuid,uuid) to authenticated;
grant execute on function public.create_task(text,text,timestamptz,uuid[],text[],boolean),public.edit_task(uuid,text,text,timestamptz),
 public.set_task_state(uuid,text),public.submit_assignment(uuid,text),public.review_assignment(uuid,text,text),
 public.update_my_profile(text,date,text,text,text),public.get_or_create_direct(uuid),public.mark_conversation(uuid),
 public.mark_notifications(uuid[]),public.edit_message(uuid,text),public.delete_message(uuid),
 public.set_analytics_roles(text[]),public.set_director_assignments(boolean),public.analytics_snapshot() to authenticated;
