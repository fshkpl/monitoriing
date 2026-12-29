-- После 14_attendance_lifecycle.sql. Индивидуальная практика и взрослые освобождённые.
-- Применять целиком в SQL Editor. Повторный запуск сохраняет существующие периоды.
begin;

create table if not exists public.student_practice_periods (
 id uuid primary key default gen_random_uuid(),
 group_id uuid not null references public.study_groups(id) on delete restrict,
 student_id uuid not null references public.students(id) on delete restrict,
 start_on date not null,
 end_on date not null,
 created_by uuid references public.profiles(id) on delete set null,
 updated_by uuid references public.profiles(id) on delete set null,
 deleted_by uuid references public.profiles(id) on delete set null,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 deleted_at timestamptz,
 constraint practice_dates_valid check(end_on>=start_on)
);
create index if not exists practice_group_dates_idx on public.student_practice_periods(group_id,start_on,end_on) where deleted_at is null;
create index if not exists practice_student_dates_idx on public.student_practice_periods(student_id,start_on,end_on) where deleted_at is null;
alter table public.student_practice_periods enable row level security;
revoke all on public.student_practice_periods from public,anon,authenticated;
grant select on public.student_practice_periods to authenticated;
drop policy if exists practice_read on public.student_practice_periods;
create policy practice_read on public.student_practice_periods for select to authenticated
 using(public.can_view_attendance_group(group_id) and deleted_at is null);

create or replace function public.close_student_practice_on_exit()
returns trigger language plpgsql security definer set search_path='' as $$
declare v_today date:=(now() at time zone 'Asia/Qyzylorda')::date;
begin
 if (new.excluded and not old.excluded) or (new.removed_at is not null and old.removed_at is null) then
  update public.student_practice_periods set deleted_at=now(),updated_at=now(),deleted_by=auth.uid()
  where student_id=new.id and deleted_at is null and start_on>=v_today;
  update public.student_practice_periods set end_on=v_today-1,updated_at=now(),updated_by=auth.uid()
  where student_id=new.id and deleted_at is null and start_on<v_today and end_on>=v_today;
 end if;
 return new;
end $$;
drop trigger if exists student_practice_on_exit on public.students;
create trigger student_practice_on_exit after update of excluded,removed_at on public.students
 for each row execute function public.close_student_practice_on_exit();
revoke all on function public.close_student_practice_on_exit() from public,anon,authenticated;

-- Blocking the student row serializes overlapping edits even when two administrators submit together.
create or replace function public.add_student_practice(p_group uuid,p_students uuid[],p_start date,p_end date)
returns integer language plpgsql security definer set search_path='' as $$
declare v_group public.study_groups%rowtype; v_student uuid; v_person public.students%rowtype;
 v_year integer; v_count integer:=0;
begin
 if not public.can_admin_students() then raise exception 'Практику назначают только директор и администрация'; end if;
 select * into v_group from public.study_groups where id=p_group;
 if not found or not v_group.active then raise exception 'Группа не найдена или находится в архиве'; end if;
 v_year:=split_part(v_group.academic_year,'/',1)::integer;
 if p_start is null or p_end is null or p_start>p_end or
   p_start<make_date(v_year,9,1) or p_end>=make_date(v_year+1,9,1)
 then raise exception 'Укажите период внутри учебного года группы'; end if;
 if p_students is null or cardinality(p_students) not between 1 and 500 or array_position(p_students,null) is not null
 then raise exception 'Выберите от 1 до 500 студентов'; end if;
 for v_student in select distinct unnest(p_students) order by 1 loop
  select * into v_person from public.students where id=v_student for update;
  if not found or v_person.group_id<>p_group or v_person.excluded or v_person.removed_at is not null
    or v_person.enrolled_on>p_start then raise exception 'Студент недоступен для этого периода практики'; end if;
  if exists(select 1 from public.student_practice_periods p where p.student_id=v_student
    and p.deleted_at is null and p.start_on<=p_end and p.end_on>=p_start)
  then raise exception 'У студента уже есть практика в выбранные дни'; end if;
  insert into public.student_practice_periods(group_id,student_id,start_on,end_on,created_by,updated_by)
   values(p_group,v_student,p_start,p_end,auth.uid(),auth.uid());
  v_count:=v_count+1;
 end loop;
 return v_count;
end $$;

create or replace function public.edit_student_practice(p_period uuid,p_start date,p_end date)
returns void language plpgsql security definer set search_path='' as $$
declare v public.student_practice_periods%rowtype; s public.students%rowtype;
 g public.study_groups%rowtype; y integer;
begin
 if not public.can_admin_students() then raise exception 'Практику изменяют только директор и администрация'; end if;
 select * into v from public.student_practice_periods where id=p_period and deleted_at is null for update;
 if not found then raise exception 'Период практики не найден'; end if;
 select * into s from public.students where id=v.student_id for update;
 select * into g from public.study_groups where id=v.group_id;
 y:=split_part(g.academic_year,'/',1)::integer;
 if not g.active or s.group_id<>v.group_id or s.excluded or s.removed_at is not null or p_start is null or p_end is null
   or p_start>p_end or p_start<s.enrolled_on or p_start<make_date(y,9,1) or p_end>=make_date(y+1,9,1)
 then raise exception 'Укажите допустимый период для действующего студента'; end if;
 if exists(select 1 from public.student_practice_periods other where other.student_id=v.student_id
   and other.id<>p_period and other.deleted_at is null and other.start_on<=p_end and other.end_on>=p_start)
 then raise exception 'Этот период пересекается с другой практикой студента'; end if;
 update public.student_practice_periods set start_on=p_start,end_on=p_end,updated_by=auth.uid(),updated_at=now()
 where id=p_period;
end $$;

create or replace function public.delete_student_practice(p_period uuid)
returns void language plpgsql security definer set search_path='' as $$
declare v public.student_practice_periods%rowtype;
begin
 if not public.can_admin_students() then raise exception 'Практику удаляют только директор и администрация'; end if;
 select * into v from public.student_practice_periods where id=p_period and deleted_at is null for update;
 if not found or not exists(select 1 from public.study_groups where id=v.group_id and active)
 then raise exception 'Период практики не найден в действующей группе'; end if;
 update public.student_practice_periods set deleted_at=now(),deleted_by=auth.uid(),updated_at=now()
 where id=p_period;
end $$;

-- В период практики ежедневная отметка по умолчанию «На практике».
-- Исключения «Нет» и «Больничный» вносит только директор или администрация.
create or replace function public.set_attendance_mark(p_student uuid,p_day date,p_status text)
returns void language plpgsql security definer set search_path='' as $$
declare v public.students%rowtype; v_group public.study_groups%rowtype; v_practice boolean;
begin
 select * into v from public.students where id=p_student;
 if not found or v.excluded or v.removed_at is not null or not public.can_manage_attendance_group(v.group_id)
  then raise exception 'Студент недоступен для отметки'; end if;
 select * into v_group from public.study_groups where id=v.group_id;
 if not v_group.active or p_day<v.enrolled_on or p_day>(now() at time zone 'Asia/Qyzylorda')::date
  or p_day<make_date(split_part(v_group.academic_year,'/',1)::integer,9,1)
  or p_day>=make_date(split_part(v_group.academic_year,'/',1)::integer+1,9,1)
  or public.attendance_is_off(v.group_id,p_day)
  then raise exception 'Этот день не входит в ведомость группы'; end if;
 select exists(select 1 from public.student_practice_periods p where p.student_id=p_student
  and p.deleted_at is null and p.start_on<=p_day and p.end_on>=p_day) into v_practice;
 if v_practice and (not public.can_admin_students() or
    (p_status is not null and p_status not in ('absent','sick')))
 then raise exception 'Исключения на практике отмечают только директор и администрация'; end if;
 if p_status is null then
  delete from public.attendance_marks where student_id=p_student and day=p_day;
 elsif p_status in ('present','absent','sick','left_early') then
  insert into public.attendance_marks(group_id,student_id,day,status,updated_by)
  values(v.group_id,p_student,p_day,p_status,auth.uid())
  on conflict(student_id,day) do update set status=excluded.status,updated_by=excluded.updated_by,updated_at=now();
 else raise exception 'Недопустимый статус'; end if;
end $$;

create or replace function public.mark_attendance_present(p_group uuid,p_day date)
returns integer language plpgsql security definer set search_path='' as $$
declare v_group public.study_groups%rowtype; v_count integer;
begin
 select * into v_group from public.study_groups where id=p_group;
 if not found or not v_group.active or not public.can_manage_attendance_group(p_group)
  or p_day>(now() at time zone 'Asia/Qyzylorda')::date
  or p_day<make_date(split_part(v_group.academic_year,'/',1)::integer,9,1)
  or p_day>=make_date(split_part(v_group.academic_year,'/',1)::integer+1,9,1)
  or public.attendance_is_off(p_group,p_day)
  then raise exception 'Этот день недоступен для группы'; end if;
 insert into public.attendance_marks(group_id,student_id,day,status,updated_by)
 select p_group,s.id,p_day,'present',auth.uid() from public.students s
 where s.group_id=p_group and not s.excluded and s.removed_at is null and s.enrolled_on<=p_day
  and not exists(select 1 from public.student_practice_periods p where p.student_id=s.id
    and p.deleted_at is null and p.start_on<=p_day and p.end_on>=p_day)
 on conflict(student_id,day) do nothing;
 get diagnostics v_count = row_count;
 return v_count;
end $$;

-- The existing summary keeps its return columns, including practice in "present".
create or replace function public.attendance_year_summary(p_year text)
returns table(group_id uuid,month text,present bigint,absent bigint,sick bigint,left_early bigint)
language sql stable security definer set search_path='' as $$
 with valid_marks as (
  select m.group_id,m.student_id,m.day,m.status from public.attendance_marks m
  join public.students s on s.id=m.student_id join public.study_groups g on g.id=m.group_id
  where g.academic_year=p_year and public.can_view_attendance_group(g.id) and not s.excluded
   and m.day>=s.enrolled_on and (s.removed_at is null or m.day<=(s.removed_at at time zone 'Asia/Qyzylorda')::date)
   and m.day<=(now() at time zone 'Asia/Qyzylorda')::date and not public.attendance_is_off(m.group_id,m.day)
 ), class_days as (
  select m.group_id,m.day,m.status from valid_marks m where not exists(
   select 1 from public.student_practice_periods p where p.student_id=m.student_id
    and p.deleted_at is null and m.day between p.start_on and p.end_on)
 ), practice_days as (
  select p.group_id,pd.practice_day::date as day,
   case when m.status in ('absent','sick') then m.status else 'present' end as status
  from public.student_practice_periods p join public.students s on s.id=p.student_id
  join public.study_groups g on g.id=p.group_id
  cross join lateral pg_catalog.generate_series(p.start_on::timestamp,
   least(p.end_on,(now() at time zone 'Asia/Qyzylorda')::date)::timestamp,interval '1 day') as pd(practice_day)
  left join public.attendance_marks m on m.student_id=p.student_id and m.day=pd.practice_day::date
  where p.deleted_at is null and g.academic_year=p_year and public.can_view_attendance_group(g.id)
   and not s.excluded and pd.practice_day::date>=s.enrolled_on
   and (s.removed_at is null or pd.practice_day::date<=(s.removed_at at time zone 'Asia/Qyzylorda')::date)
   and not public.attendance_is_off(p.group_id,pd.practice_day::date)
 ), all_days as (select * from class_days union all select * from practice_days)
 select d.group_id,to_char(d.day,'YYYY-MM'),
  count(*) filter(where d.status='present'),count(*) filter(where d.status='absent'),
  count(*) filter(where d.status='sick'),count(*) filter(where d.status='left_early')
 from all_days d group by d.group_id,to_char(d.day,'YYYY-MM') order by 2,1
$$;

-- Detailed monthly practice counts support group charts, student lists and Excel exports.
create or replace function public.attendance_practice_summary(p_year text)
returns table(group_id uuid,student_id uuid,month text,attended bigint,absent bigint,sick bigint)
language sql stable security definer set search_path='' as $$
 select p.group_id,p.student_id,to_char(pd.practice_day::date,'YYYY-MM'),
  count(*) filter(where m.status is null or m.status not in ('absent','sick')),
  count(*) filter(where m.status='absent'),count(*) filter(where m.status='sick')
 from public.student_practice_periods p join public.students s on s.id=p.student_id
 join public.study_groups g on g.id=p.group_id
 cross join lateral pg_catalog.generate_series(p.start_on::timestamp,
  least(p.end_on,(now() at time zone 'Asia/Qyzylorda')::date)::timestamp,interval '1 day') as pd(practice_day)
 left join public.attendance_marks m on m.student_id=p.student_id and m.day=pd.practice_day::date
 where p.deleted_at is null and g.academic_year=p_year and public.can_view_attendance_group(g.id)
  and not s.excluded and pd.practice_day::date>=s.enrolled_on
  and (s.removed_at is null or pd.practice_day::date<=(s.removed_at at time zone 'Asia/Qyzylorda')::date)
  and not public.attendance_is_off(p.group_id,pd.practice_day::date)
 group by p.group_id,p.student_id,to_char(pd.practice_day::date,'YYYY-MM') order by 3,1,2
$$;

-- Student risk streaks count practice days as attended, with sick/absent exceptions.
create or replace function public.attendance_student_snapshot(p_year text)
returns table(student_id uuid,group_id uuid,present bigint,absent bigint,sick bigint,left_early bigint,
 last_attended date,last_marked date,consecutive_any bigint,consecutive_absent bigint,
 consecutive_sick bigint,missed_last_30 bigint,marked_last_30 bigint)
language sql stable security definer set search_path='' as $$
 with eligible as (
  select s.id,s.group_id,s.enrolled_on,s.removed_at from public.students s
  join public.study_groups g on g.id=s.group_id
  where g.academic_year=p_year and public.can_view_attendance_group(g.id) and not s.excluded
 ), dates as (
  select e.id,e.group_id,day::date as day
  from eligible e cross join lateral pg_catalog.generate_series(
   greatest(e.enrolled_on,make_date(split_part(p_year,'/',1)::integer,9,1))::timestamp,
   least((now() at time zone 'Asia/Qyzylorda')::date,
    make_date(split_part(p_year,'/',1)::integer+1,9,1)-1,
    coalesce((e.removed_at at time zone 'Asia/Qyzylorda')::date,'infinity'::date))::timestamp, interval '1 day') day
  where not public.attendance_is_off(e.group_id,day::date)
 ), diary as (
  select d.id,d.group_id,d.day,
   case when p.id is not null then case when m.status in ('absent','sick') then m.status else 'present' end
     else m.status end as status
  from dates d left join public.attendance_marks m on m.student_id=d.id and m.day=d.day
  left join public.student_practice_periods p on p.student_id=d.id and p.deleted_at is null
    and d.day between p.start_on and p.end_on
 ), breaks as (
  select id,
   max(day) filter(where status is null or status not in ('absent','sick')) as any_break,
   max(day) filter(where status is null or status<>'absent') as absent_break,
   max(day) filter(where status is null or status<>'sick') as sick_break
  from diary group by id
 )
 select e.id,e.group_id,
  count(*) filter(where d.status='present'),count(*) filter(where d.status='absent'),
  count(*) filter(where d.status='sick'),count(*) filter(where d.status='left_early'),
  max(d.day) filter(where d.status in ('present','left_early')),
  max(d.day) filter(where d.status is not null),
  count(*) filter(where d.day>coalesce(b.any_break,date '1900-01-01') and d.status in ('absent','sick')),
  count(*) filter(where d.day>coalesce(b.absent_break,date '1900-01-01') and d.status='absent'),
  count(*) filter(where d.day>coalesce(b.sick_break,date '1900-01-01') and d.status='sick'),
  count(*) filter(where d.day>least((now() at time zone 'Asia/Qyzylorda')::date,make_date(split_part(p_year,'/',1)::integer+1,9,1)-1)-30 and d.status in ('absent','sick')),
  count(*) filter(where d.day>least((now() at time zone 'Asia/Qyzylorda')::date,make_date(split_part(p_year,'/',1)::integer+1,9,1)-1)-30 and d.status is not null)
 from eligible e left join diary d on d.id=e.id left join breaks b on b.id=e.id
 group by e.id,e.group_id,b.any_break,b.absent_break,b.sick_break
$$;

revoke all on function public.add_student_practice(uuid,uuid[],date,date),
 public.edit_student_practice(uuid,date,date),public.delete_student_practice(uuid),
 public.attendance_practice_summary(text) from public,anon,authenticated;
grant execute on function public.add_student_practice(uuid,uuid[],date,date),
 public.edit_student_practice(uuid,date,date),public.delete_student_practice(uuid),
 public.attendance_practice_summary(text) to authenticated;
commit;
