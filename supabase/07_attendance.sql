-- Ведомость посещаемости. Выполнить после 01_schema.sql и 06_office.sql.
-- Здесь нет дат рождения и адресов студентов: хранятся только группа и ФИО.
alter table public.study_groups add column if not exists previous_group_id uuid references public.study_groups(id);
create unique index if not exists study_groups_previous_idx on public.study_groups(previous_group_id) where previous_group_id is not null;

-- Группы, созданные до установки посещаемости, относятся к текущему учебному году.
update public.study_groups set
 academic_year=format('%s/%s',extract(year from now() at time zone 'Asia/Qyzylorda')::integer
  - case when extract(month from now() at time zone 'Asia/Qyzylorda')<9 then 1 else 0 end,
  extract(year from now() at time zone 'Asia/Qyzylorda')::integer
  + case when extract(month from now() at time zone 'Asia/Qyzylorda')<9 then 0 else 1 end),
 course=coalesce(course,substring(name from '^([1-3])')::smallint)
where academic_year='' and not exists(select 1 from public.study_groups other
 where other.name=study_groups.name and other.academic_year<>'');

create table if not exists public.students (
 id uuid primary key default gen_random_uuid(),
 group_id uuid not null references public.study_groups(id) on delete restrict,
 full_name text not null check(length(btrim(full_name)) between 3 and 180),
 excluded boolean not null default false, -- взрослый, не посещает занятия
 removed_at timestamptz,
 origin_student_id uuid unique references public.students(id) on delete set null,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists students_group_idx on public.students(group_id,full_name);

create table if not exists public.attendance_holidays (
 group_id uuid not null references public.study_groups(id) on delete cascade,
 day date not null,
 set_by uuid references public.profiles(id) on delete set null,
 primary key(group_id,day)
);
create table if not exists public.attendance_marks (
 id uuid primary key default gen_random_uuid(),
 group_id uuid not null references public.study_groups(id) on delete restrict,
 student_id uuid not null references public.students(id) on delete restrict,
 day date not null,
 status text not null check(status in ('present','absent','sick','left_early')),
 updated_by uuid references public.profiles(id) on delete set null,
 updated_at timestamptz not null default now(),
 unique(student_id,day)
);
create index if not exists attendance_group_day_idx on public.attendance_marks(group_id,day);

create table if not exists public.student_notes (
 id uuid primary key default gen_random_uuid(),
 student_id uuid not null references public.students(id) on delete restrict,
 author_id uuid not null references public.profiles(id),
 body text not null check(length(btrim(body)) between 1 and 1500),
 created_at timestamptz not null default now(),
 origin_note_id uuid unique references public.student_notes(id) on delete set null
);
create index if not exists student_notes_student_idx on public.student_notes(student_id,created_at desc);
create table if not exists public.attendance_year_runs (
 year_start date primary key,
 processed_at timestamptz not null default now(),
 promoted integer not null default 0,
 graduated integer not null default 0
);

create or replace function public.can_view_attendance_group(p_group uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.profiles p where p.id=auth.uid() and p.active and
  (p.role in ('director','administration','staff') or exists(
   select 1 from public.group_curators gc where gc.group_id=p_group and gc.user_id=p.id)))
$$;
create or replace function public.can_manage_attendance_group(p_group uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.profiles p where p.id=auth.uid() and p.active and
  (p.role in ('director','administration') or exists(
   select 1 from public.group_curators gc where gc.group_id=p_group and gc.user_id=p.id)))
$$;

alter table public.students enable row level security;
alter table public.attendance_holidays enable row level security;
alter table public.attendance_marks enable row level security;
alter table public.student_notes enable row level security;
alter table public.attendance_year_runs enable row level security;
revoke all on public.students,public.attendance_holidays,public.attendance_marks,
 public.student_notes,public.attendance_year_runs from public,anon,authenticated;
grant select on public.students,public.attendance_holidays,public.attendance_marks,public.student_notes to authenticated;
create policy students_read on public.students for select to authenticated
 using(public.can_view_attendance_group(group_id));
create policy holidays_read on public.attendance_holidays for select to authenticated
 using(public.can_view_attendance_group(group_id));
create policy marks_read on public.attendance_marks for select to authenticated
 using(public.can_view_attendance_group(group_id));
create policy student_notes_read on public.student_notes for select to authenticated
 using(exists(select 1 from public.students s where s.id=student_id and public.can_view_attendance_group(s.group_id)));

create or replace function public.save_student(p_group uuid,p_student uuid,p_name text,p_excluded boolean default false)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_id uuid; v_group uuid;
begin
 if not public.can_manage_attendance_group(p_group) or not exists(select 1 from public.study_groups where id=p_group and active)
  then raise exception 'Нет доступа к активной группе'; end if;
 if length(btrim(coalesce(p_name,''))) not between 3 and 180 then raise exception 'Проверьте ФИО'; end if;
 if p_student is null then
  insert into public.students(group_id,full_name,excluded) values(p_group,btrim(p_name),coalesce(p_excluded,false)) returning id into v_id;
 else
  select group_id into v_group from public.students where id=p_student for update;
  if not found or v_group<>p_group then raise exception 'Студент не найден в группе'; end if;
  update public.students set full_name=btrim(p_name),excluded=coalesce(p_excluded,false),removed_at=null,updated_at=now()
  where id=p_student returning id into v_id;
 end if;
 return v_id;
end $$;

create or replace function public.remove_student(p_student uuid)
returns void language plpgsql security definer set search_path='' as $$
declare v_group uuid;
begin
 select group_id into v_group from public.students where id=p_student for update;
 if not found or not public.can_manage_attendance_group(v_group) then raise exception 'Нет права удалить студента'; end if;
 update public.students set removed_at=now(),updated_at=now() where id=p_student;
end $$;

create or replace function public.set_attendance_mark(p_student uuid,p_day date,p_status text)
returns void language plpgsql security definer set search_path='' as $$
declare v public.students%rowtype; v_group public.study_groups%rowtype;
begin
 select * into v from public.students where id=p_student;
 if not found or v.excluded or v.removed_at is not null or not public.can_manage_attendance_group(v.group_id)
  then raise exception 'Студент недоступен для отметки'; end if;
 select * into v_group from public.study_groups where id=v.group_id;
 if not v_group.active or p_day>(now() at time zone 'Asia/Qyzylorda')::date or p_day<make_date(split_part(v_group.academic_year,'/',1)::integer,9,1)
  or p_day>=make_date(split_part(v_group.academic_year,'/',1)::integer+1,9,1)
  or exists(select 1 from public.attendance_holidays where group_id=v.group_id and day=p_day)
  then raise exception 'Этот день не входит в ведомость группы'; end if;
 if p_status is null then
  delete from public.attendance_marks where student_id=p_student and day=p_day;
 elsif p_status in ('present','absent','sick','left_early') then
  insert into public.attendance_marks(group_id,student_id,day,status,updated_by)
  values(v.group_id,p_student,p_day,p_status,auth.uid())
  on conflict(student_id,day) do update set status=excluded.status,updated_by=excluded.updated_by,updated_at=now();
 else raise exception 'Недопустимый статус'; end if;
end $$;

-- Быстрая отметка: только ещё не отмеченные студенты текущей группы.
create or replace function public.mark_attendance_present(p_group uuid,p_day date)
returns integer language plpgsql security definer set search_path='' as $$
declare v_group public.study_groups%rowtype; v_count integer;
begin
 select * into v_group from public.study_groups where id=p_group;
 if not found or not v_group.active or not public.can_manage_attendance_group(p_group)
  or p_day>(now() at time zone 'Asia/Qyzylorda')::date
  or p_day<make_date(split_part(v_group.academic_year,'/',1)::integer,9,1)
  or p_day>=make_date(split_part(v_group.academic_year,'/',1)::integer+1,9,1)
  or exists(select 1 from public.attendance_holidays where group_id=p_group and day=p_day)
  then raise exception 'Этот день недоступен для группы'; end if;
 insert into public.attendance_marks(group_id,student_id,day,status,updated_by)
 select p_group,s.id,p_day,'present',auth.uid() from public.students s
 where s.group_id=p_group and not s.excluded and s.removed_at is null
 on conflict(student_id,day) do nothing;
 get diagnostics v_count = row_count;
 return v_count;
end $$;

create or replace function public.set_attendance_holidays(p_group uuid,p_days date[],p_off boolean)
returns void language plpgsql security definer set search_path='' as $$
declare v_group public.study_groups%rowtype; v_day date;
begin
 if array_length(p_days,1) is null or array_length(p_days,1)>31 or not public.can_manage_attendance_group(p_group)
  then raise exception 'Выберите до 31 дня своей группы'; end if;
 select * into v_group from public.study_groups where id=p_group;
 if not v_group.active then raise exception 'Архивную группу нельзя изменить'; end if;
 foreach v_day in array p_days loop
  if v_day is null or v_day<make_date(split_part(v_group.academic_year,'/',1)::integer,9,1)
   or v_day>=make_date(split_part(v_group.academic_year,'/',1)::integer+1,9,1)
   then raise exception 'День вне учебного года'; end if;
 end loop;
 if p_off then
  insert into public.attendance_holidays(group_id,day,set_by)
  select p_group,unnest(p_days),auth.uid() on conflict(group_id,day) do nothing;
 else
  delete from public.attendance_holidays where group_id=p_group and day=any(p_days);
 end if;
end $$;

create or replace function public.add_student_note(p_student uuid,p_body text)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_group uuid; v_id uuid;
begin
 select group_id into v_group from public.students where id=p_student;
 if not found or not public.can_manage_attendance_group(v_group) or length(btrim(coalesce(p_body,''))) not between 1 and 1500
  then raise exception 'Нельзя добавить примечание'; end if;
 insert into public.student_notes(student_id,author_id,body)
 values(p_student,auth.uid(),btrim(p_body)) returning id into v_id;
 return v_id;
end $$;

create or replace function public.assign_group_curator(p_group uuid,p_user uuid,p_assign boolean)
returns void language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from public.profiles p where p.id=auth.uid() and p.active and p.role in ('director','administration'))
  then raise exception 'Назначить куратора может директор или администрация'; end if;
 if not exists(select 1 from public.study_groups where id=p_group and active)
  or not exists(select 1 from public.profiles where id=p_user and active)
  then raise exception 'Группа или сотрудник недоступны'; end if;
 if p_assign then
  insert into public.group_curators(group_id,user_id) values(p_group,p_user) on conflict do nothing;
  update public.profiles set is_curator=true where id=p_user;
 else
  delete from public.group_curators where group_id=p_group and user_id=p_user;
 end if;
end $$;

create or replace function public.import_students(p_rows jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_row jsonb; v_group public.study_groups%rowtype; v_name text; v_label text;
 v_course integer; v_year text; v_added integer:=0; v_skipped integer:=0; v_groups integer:=0;
begin
 if not exists(select 1 from public.profiles where id=auth.uid() and active and role in ('director','administration'))
  then raise exception 'Импорт доступен директору и администрации'; end if;
 if jsonb_typeof(p_rows)<>'array' or jsonb_array_length(p_rows)>500 or jsonb_array_length(p_rows)=0
  then raise exception 'Загрузите до 500 строк'; end if;
 v_year:=format('%s/%s',extract(year from now() at time zone 'Asia/Qyzylorda')::integer
  - case when extract(month from now() at time zone 'Asia/Qyzylorda')<9 then 1 else 0 end,
  extract(year from now() at time zone 'Asia/Qyzylorda')::integer
  + case when extract(month from now() at time zone 'Asia/Qyzylorda')<9 then 0 else 1 end);
 for v_row in select value from jsonb_array_elements(p_rows) loop
  v_label:=btrim(coalesce(v_row->>'group','')); v_name:=btrim(coalesce(v_row->>'name',''));
  if length(v_label)>80 or v_label !~ '^[1-3][^[:space:]-]+-[0-9]+$' or length(v_name) not between 3 and 180
   then raise exception 'Неверная группа или ФИО в строке: %',left(v_label||' '||v_name,100); end if;
  v_course:=left(v_label,1)::integer;
  insert into public.study_groups(name,academic_year,course,active)
  values(v_label,v_year,v_course,true) on conflict(name,academic_year) do nothing;
  if found then v_groups:=v_groups+1; end if;
  select * into v_group from public.study_groups where name=v_label and academic_year=v_year;
  if not v_group.active then raise exception 'Группа уже находится в архиве'; end if;
  if exists(select 1 from public.students where group_id=v_group.id and lower(full_name)=lower(v_name) and removed_at is null)
   then v_skipped:=v_skipped+1;
  else
   insert into public.students(group_id,full_name) values(v_group.id,v_name);
   v_added:=v_added+1;
  end if;
 end loop;
 return jsonb_build_object('added',v_added,'skipped',v_skipped,'groups',v_groups,'year',v_year);
end $$;

create or replace function public.attendance_year_summary(p_year text)
returns table(group_id uuid,month text,present bigint,absent bigint,sick bigint,left_early bigint)
language sql stable security definer set search_path='' as $$
 select m.group_id,to_char(m.day,'YYYY-MM'),
  count(*) filter(where m.status='present'),count(*) filter(where m.status='absent'),
  count(*) filter(where m.status='sick'),count(*) filter(where m.status='left_early')
 from public.attendance_marks m join public.students s on s.id=m.student_id
 join public.study_groups g on g.id=m.group_id
 where g.academic_year=p_year and public.can_view_attendance_group(g.id) and not s.excluded
  and (s.removed_at is null or m.day <= (s.removed_at at time zone 'Asia/Qyzylorda')::date)
  and not exists(select 1 from public.attendance_holidays h where h.group_id=m.group_id and h.day=m.day)
 group by m.group_id,to_char(m.day,'YYYY-MM') order by 2,1
$$;

-- Идемпотентный переход с 1 сентября. История старых групп и отметок сохраняется.
create or replace function public.rollover_academic_year()
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_start date; v_previous text; v_new text; v_group public.study_groups%rowtype;
 v_next uuid; v_course integer; v_promoted integer:=0; v_graduated integer:=0;
begin
 perform pg_catalog.pg_advisory_xact_lock(65419,1);
 v_start:=make_date(extract(year from now() at time zone 'Asia/Qyzylorda')::integer,9,1);
 if (now() at time zone 'Asia/Qyzylorda')::date<v_start then v_start:=(v_start-interval '1 year')::date; end if;
 if exists(select 1 from public.attendance_year_runs where year_start=v_start) then
  return jsonb_build_object('year',v_start,'already_processed',true); end if;
 v_previous:=format('%s/%s',extract(year from v_start)::integer-1,extract(year from v_start)::integer);
 v_new:=format('%s/%s',extract(year from v_start)::integer,extract(year from v_start)::integer+1);
 for v_group in select * from public.study_groups where active and academic_year=v_previous order by name for update loop
  v_course:=substring(v_group.name from '^([1-3])')::integer;
  if v_course is null then continue; end if;
  if v_course=3 then
   update public.study_groups set active=false where id=v_group.id;
   v_graduated:=v_graduated+1;
   continue;
  end if;
  insert into public.study_groups(name,academic_year,course,active,previous_group_id)
  values((v_course+1)::text||substr(v_group.name,2),v_new,v_course+1,true,v_group.id)
  on conflict(name,academic_year) do update set active=true,course=excluded.course,
   previous_group_id=coalesce(public.study_groups.previous_group_id,excluded.previous_group_id)
  returning id into v_next;
  insert into public.students(group_id,full_name,excluded,origin_student_id)
  select v_next,full_name,excluded,id from public.students where group_id=v_group.id and removed_at is null
  on conflict(origin_student_id) do nothing;
  insert into public.group_curators(group_id,user_id)
  select v_next,user_id from public.group_curators where group_id=v_group.id on conflict do nothing;
  insert into public.student_notes(student_id,author_id,body,created_at,origin_note_id)
  select newer.id,n.author_id,n.body,n.created_at,n.id from public.student_notes n
   join public.students newer on newer.origin_student_id=n.student_id
   where newer.group_id=v_next on conflict(origin_note_id) do nothing;
  update public.study_groups set active=false where id=v_group.id;
  v_promoted:=v_promoted+1;
 end loop;
 insert into public.attendance_year_runs(year_start,promoted,graduated)
 values(v_start,v_promoted,v_graduated);
 return jsonb_build_object('year',v_start,'promoted',v_promoted,'graduated',v_graduated);
end $$;

create or replace function public.ensure_academic_year()
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from public.profiles where id=auth.uid() and active and role in ('director','administration'))
  then raise exception 'Нет права обновить учебный год'; end if;
 return public.rollover_academic_year();
end $$;

revoke all on function public.can_view_attendance_group(uuid),public.can_manage_attendance_group(uuid),
 public.save_student(uuid,uuid,text,boolean),public.remove_student(uuid),
 public.set_attendance_mark(uuid,date,text),public.mark_attendance_present(uuid,date),public.set_attendance_holidays(uuid,date[],boolean),
 public.add_student_note(uuid,text),public.assign_group_curator(uuid,uuid,boolean),
 public.import_students(jsonb),public.attendance_year_summary(text),
 public.rollover_academic_year(),public.ensure_academic_year() from public,anon,authenticated;
grant execute on function public.can_view_attendance_group(uuid),public.can_manage_attendance_group(uuid),
 public.save_student(uuid,uuid,text,boolean),public.remove_student(uuid),
 public.set_attendance_mark(uuid,date,text),public.mark_attendance_present(uuid,date),public.set_attendance_holidays(uuid,date[],boolean),
 public.add_student_note(uuid,text),public.assign_group_curator(uuid,uuid,boolean),
 public.import_students(jsonb),public.attendance_year_summary(text),public.ensure_academic_year() to authenticated;

-- Cron проверяет каждый час: переход произойдёт при первом запуске 1 сентября по времени колледжа.
create extension if not exists pg_cron with schema pg_catalog;
select cron.schedule('fshk-academic-rollover','0 * * * *','select public.rollover_academic_year();');
