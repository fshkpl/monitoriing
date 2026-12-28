-- После 13_storage_usage.sql. История студентов и годовая аналитика.
-- Повторный запуск безопасен. Выполнить в SQL Editor под владельцем проекта.
begin;

alter table public.students add column if not exists enrolled_on date;
alter table public.students add column if not exists excluded_since date;
update public.students set enrolled_on=(created_at at time zone 'Asia/Qyzylorda')::date where enrolled_on is null;
update public.students set excluded_since=(now() at time zone 'Asia/Qyzylorda')::date where excluded and excluded_since is null;
alter table public.students alter column enrolled_on set default (now() at time zone 'Asia/Qyzylorda')::date;
alter table public.students alter column enrolled_on set not null;
alter table public.app_settings add column if not exists attendance_risk_rules jsonb not null
 default '{"absentStreak":3,"sickStreak":7,"anyStreak":14,"missedPercent":20,"minMarked":5,"leftEarly":3}'::jsonb;

create table if not exists public.student_events (
 id uuid primary key default gen_random_uuid(),
 student_id uuid not null references public.students(id) on delete restrict,
 group_id uuid not null references public.study_groups(id) on delete restrict,
 event_type text not null check(event_type in ('arrived','imported','departed','restored','renamed','excluded','included')),
 previous_name text,
 new_name text,
 effective_on date not null default (now() at time zone 'Asia/Qyzylorda')::date,
 actor_id uuid references public.profiles(id) on delete set null,
 created_at timestamptz not null default now()
);
create index if not exists student_events_group_date_idx on public.student_events(group_id,effective_on desc);
create table if not exists public.attendance_cases (
 student_id uuid primary key references public.students(id) on delete cascade,
 status text not null check(status in ('active','watching','closed')),
 note text not null default '' check(length(note)<=1500),
 updated_by uuid references public.profiles(id) on delete set null,
 updated_at timestamptz not null default now(),
 closed_at timestamptz
);
alter table public.student_events enable row level security;
alter table public.attendance_cases enable row level security;
revoke all on public.student_events,public.attendance_cases from public,anon,authenticated;
grant select on public.student_events,public.attendance_cases to authenticated;
drop policy if exists student_events_read on public.student_events;
create policy student_events_read on public.student_events for select to authenticated
 using(public.can_view_attendance_group(group_id));
drop policy if exists attendance_cases_read on public.attendance_cases;
create policy attendance_cases_read on public.attendance_cases for select to authenticated
 using(exists(select 1 from public.students s where s.id=student_id and public.can_view_attendance_group(s.group_id)));

-- Both individual creation and CSV import are recorded; promoted students retain their origin.
create or replace function public.log_student_arrival()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.origin_student_id is null then
  insert into public.student_events(student_id,group_id,event_type,new_name,effective_on,actor_id)
  values(new.id,new.group_id,'arrived',new.full_name,new.enrolled_on,auth.uid());
 end if;
 return new;
end $$;
drop trigger if exists students_arrival_event on public.students;
create trigger students_arrival_event after insert on public.students
 for each row execute function public.log_student_arrival();

-- Existing students have reliable creation/removal dates. Record those events once;
-- earlier name changes cannot be reconstructed from the current name.
insert into public.student_events(student_id,group_id,event_type,new_name,effective_on)
select s.id,s.group_id,'arrived',s.full_name,s.enrolled_on
from public.students s where s.origin_student_id is null
 and not exists(select 1 from public.student_events e where e.student_id=s.id and e.event_type='arrived');
insert into public.student_events(student_id,group_id,event_type,previous_name,effective_on)
select s.id,s.group_id,'departed',s.full_name,(s.removed_at at time zone 'Asia/Qyzylorda')::date
from public.students s where s.removed_at is not null
 and not exists(select 1 from public.student_events e where e.student_id=s.id and e.event_type='departed');

create or replace function public.can_admin_students()
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.profiles where id=auth.uid() and active and role in ('director','administration'))
$$;

create or replace function public.set_attendance_risk_rules(p_rules jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare k text; v text;
begin
 if not public.is_director() then raise exception 'Настройка доступна только директору'; end if;
 if jsonb_typeof(p_rules)<>'object' or
  (select count(*) from jsonb_object_keys(p_rules))<>6
 then raise exception 'Проверьте список порогов'; end if;
 for k in select jsonb_object_keys(p_rules) loop
  if k not in ('absentStreak','sickStreak','anyStreak','missedPercent','minMarked','leftEarly')
   then raise exception 'Неизвестный порог'; end if;
  v:=p_rules->>k;
  if v is null or v !~ '^[0-9]{1,3}$' then raise exception 'Порог должен быть целым числом'; end if;
  if v::integer not between 1 and case when k='missedPercent' then 100 else 90 end
   then raise exception 'Порог вне допустимого диапазона'; end if;
 end loop;
 update public.app_settings set attendance_risk_rules=p_rules where id=true;
end $$;

create or replace function public.save_student(p_group uuid,p_student uuid,p_name text,p_excluded boolean default false)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_id uuid; v_old public.students%rowtype; v_name text:=btrim(p_name); v_today date:=(now() at time zone 'Asia/Qyzylorda')::date;
begin
 if not public.can_admin_students() or not exists(select 1 from public.study_groups where id=p_group and active)
  then raise exception 'Добавлять и изменять студентов может директор или администрация активной группы'; end if;
 if length(coalesce(v_name,'')) not between 3 and 180 then raise exception 'Проверьте ФИО'; end if;
 if p_student is null then
  insert into public.students(group_id,full_name,excluded,excluded_since,enrolled_on)
  values(p_group,v_name,coalesce(p_excluded,false),case when p_excluded then v_today end,v_today)
  returning id into v_id;
 else
  select * into v_old from public.students where id=p_student for update;
  if not found or v_old.group_id<>p_group then raise exception 'Студент не найден в выбранной группе'; end if;
  update public.students set full_name=v_name,excluded=coalesce(p_excluded,false),
   excluded_since=case when p_excluded then coalesce(v_old.excluded_since,v_today) else null end,
   removed_at=null,updated_at=now() where id=p_student returning id into v_id;
  if v_old.full_name is distinct from v_name then
   insert into public.student_events(student_id,group_id,event_type,previous_name,new_name,actor_id,effective_on)
   values(v_id,p_group,'renamed',v_old.full_name,v_name,auth.uid(),v_today);
  end if;
  if v_old.excluded is distinct from coalesce(p_excluded,false) then
   insert into public.student_events(student_id,group_id,event_type,actor_id,effective_on)
   values(v_id,p_group,case when p_excluded then 'excluded' else 'included' end,auth.uid(),v_today);
  end if;
  if v_old.removed_at is not null then
   insert into public.student_events(student_id,group_id,event_type,new_name,actor_id,effective_on)
   values(v_id,p_group,'restored',v_name,auth.uid(),v_today);
  end if;
 end if;
 return v_id;
end $$;

create or replace function public.remove_student(p_student uuid)
returns void language plpgsql security definer set search_path='' as $$
declare v_old public.students%rowtype; v_today date:=(now() at time zone 'Asia/Qyzylorda')::date;
begin
 if not public.can_admin_students() then raise exception 'Убирать студентов из списка может директор или администрация'; end if;
 select * into v_old from public.students where id=p_student for update;
 if not found or not exists(select 1 from public.study_groups where id=v_old.group_id and active)
  then raise exception 'Студент не найден в активной группе'; end if;
 if v_old.removed_at is not null then return; end if;
 update public.students set removed_at=now(),updated_at=now() where id=p_student;
 insert into public.student_events(student_id,group_id,event_type,previous_name,actor_id,effective_on)
 values(p_student,v_old.group_id,'departed',v_old.full_name,auth.uid(),v_today);
end $$;

create or replace function public.set_attendance_case(p_student uuid,p_status text,p_note text default '')
returns void language plpgsql security definer set search_path='' as $$
declare v_group uuid;
begin
 select group_id into v_group from public.students where id=p_student;
 if not found or not public.can_manage_attendance_group(v_group) or p_status not in ('active','watching','closed')
  or length(coalesce(p_note,''))>1500 then raise exception 'Недоступен случай посещаемости'; end if;
 insert into public.attendance_cases(student_id,status,note,updated_by,closed_at)
 values(p_student,p_status,coalesce(p_note,''),auth.uid(),case when p_status='closed' then now() end)
 on conflict(student_id) do update set status=excluded.status,note=excluded.note,
  updated_by=excluded.updated_by,updated_at=now(),closed_at=excluded.closed_at;
end $$;

create or replace function public.attendance_year_summary(p_year text)
returns table(group_id uuid,month text,present bigint,absent bigint,sick bigint,left_early bigint)
language sql stable security definer set search_path='' as $$
 select m.group_id,to_char(m.day,'YYYY-MM'),
  count(*) filter(where m.status='present'),count(*) filter(where m.status='absent'),
  count(*) filter(where m.status='sick'),count(*) filter(where m.status='left_early')
 from public.attendance_marks m join public.students s on s.id=m.student_id
 join public.study_groups g on g.id=m.group_id
 where g.academic_year=p_year and public.can_view_attendance_group(g.id)
  and m.day>=s.enrolled_on and (s.excluded_since is null or m.day<=s.excluded_since)
  and (s.removed_at is null or m.day<=(s.removed_at at time zone 'Asia/Qyzylorda')::date)
  and not public.attendance_is_off(m.group_id,m.day)
 group by m.group_id,to_char(m.day,'YYYY-MM') order by 2,1
$$;

-- Отметка текущей ведомости ограничена датой прибытия; пустые дни остаются неизвестными.
create or replace function public.set_attendance_mark(p_student uuid,p_day date,p_status text)
returns void language plpgsql security definer set search_path='' as $$
declare v public.students%rowtype; v_group public.study_groups%rowtype;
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
 on conflict(student_id,day) do nothing;
 get diagnostics v_count = row_count;
 return v_count;
end $$;

-- Снимок за учебный год. Для серии пропусков пустой учебный день прерывает серию,
-- поскольку неизвестную отметку нельзя считать отсутствием.
create or replace function public.attendance_student_snapshot(p_year text)
returns table(student_id uuid,group_id uuid,present bigint,absent bigint,sick bigint,left_early bigint,
 last_attended date,last_marked date,consecutive_any bigint,consecutive_absent bigint,
 consecutive_sick bigint,missed_last_30 bigint,marked_last_30 bigint)
language sql stable security definer set search_path='' as $$
 with eligible as (
  select s.id,s.group_id,s.enrolled_on,s.excluded_since,s.removed_at,g.academic_year
  from public.students s join public.study_groups g on g.id=s.group_id
  where g.academic_year=p_year and public.can_view_attendance_group(g.id)
 ), dates as (
  select e.id,e.group_id,day::date as day
  from eligible e cross join lateral pg_catalog.generate_series(
   greatest(e.enrolled_on,make_date(split_part(p_year,'/',1)::integer,9,1))::timestamp,
   least((now() at time zone 'Asia/Qyzylorda')::date,
    make_date(split_part(p_year,'/',1)::integer+1,9,1)-1,
    coalesce((e.removed_at at time zone 'Asia/Qyzylorda')::date,'infinity'::date),
    coalesce(e.excluded_since,'infinity'::date))::timestamp, interval '1 day') day
  where not public.attendance_is_off(e.group_id,day::date)
 ), diary as (
  select d.id,d.group_id,d.day,m.status from dates d left join public.attendance_marks m
   on m.student_id=d.id and m.day=d.day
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

-- Повторный запуск после длительного простоя последовательно догоняет пропущенные 1 сентября.
create or replace function public.rollover_academic_year()
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_today date:=(now() at time zone 'Asia/Qyzylorda')::date;
 v_current integer:=extract(year from v_today)::integer-case when extract(month from v_today)<9 then 1 else 0 end;
 v_year integer; v_start date; v_previous text; v_new text; v_group public.study_groups%rowtype;
 v_next uuid; v_course integer; v_promoted integer:=0; v_graduated integer:=0;
 v_year_promoted integer; v_year_graduated integer;
begin
 perform pg_catalog.pg_advisory_xact_lock(65419,1);
 select min(split_part(academic_year,'/',1)::integer)+1 into v_year from public.study_groups
  where active and academic_year ~ '^[0-9]{4}/[0-9]{4}$';
 if v_year is null or v_year>v_current then
  return jsonb_build_object('year',v_current,'already_processed',true); end if;
 for v_year in v_year..v_current loop
  v_start:=make_date(v_year,9,1);
  if exists(select 1 from public.attendance_year_runs where year_start=v_start)
   and not exists(select 1 from public.study_groups where active
    and academic_year=format('%s/%s',v_year-1,v_year)) then continue; end if;
  v_year_promoted:=0;v_year_graduated:=0;
  v_previous:=format('%s/%s',v_year-1,v_year);v_new:=format('%s/%s',v_year,v_year+1);
  for v_group in select * from public.study_groups where active and academic_year=v_previous order by name for update loop
   v_course:=substring(v_group.name from '^([1-3])')::integer;
   if v_course is null then continue; end if;
   if v_course=3 then
    update public.study_groups set active=false where id=v_group.id;v_graduated:=v_graduated+1;v_year_graduated:=v_year_graduated+1;continue;
   end if;
   insert into public.study_groups(name,academic_year,course,active,previous_group_id)
   values((v_course+1)::text||substr(v_group.name,2),v_new,v_course+1,true,v_group.id)
   on conflict(name,academic_year) do update set active=true,course=excluded.course,
    previous_group_id=coalesce(public.study_groups.previous_group_id,excluded.previous_group_id)
   returning id into v_next;
   if (select previous_group_id from public.study_groups where id=v_next) is distinct from v_group.id
    then raise exception 'Конфликт перехода группы %: новая группа уже принадлежит другому курсу',v_group.name; end if;
   insert into public.students(group_id,full_name,excluded,excluded_since,enrolled_on,removed_at,origin_student_id)
   select v_next,full_name,excluded,case when excluded then v_start end,v_start,removed_at,id
   from public.students where group_id=v_group.id
    and (removed_at is null or (removed_at at time zone 'Asia/Qyzylorda')::date>=v_start)
   on conflict(origin_student_id) do nothing;
   insert into public.group_curators(group_id,user_id)
   select v_next,user_id from public.group_curators where group_id=v_group.id on conflict do nothing;
   insert into public.student_notes(student_id,author_id,body,created_at,origin_note_id)
   select newer.id,n.author_id,n.body,n.created_at,n.id from public.student_notes n
    join public.students newer on newer.origin_student_id=n.student_id
    where newer.group_id=v_next on conflict(origin_note_id) do nothing;
   update public.study_groups set active=false where id=v_group.id;v_promoted:=v_promoted+1;v_year_promoted:=v_year_promoted+1;
  end loop;
  insert into public.attendance_year_runs(year_start,promoted,graduated)
   values(v_start,v_year_promoted,v_year_graduated)
   on conflict(year_start) do update set promoted=public.attendance_year_runs.promoted+excluded.promoted,
    graduated=public.attendance_year_runs.graduated+excluded.graduated;
 end loop;
 return jsonb_build_object('year',v_current,'promoted',v_promoted,'graduated',v_graduated);
end $$;

revoke all on function public.can_admin_students(),public.set_attendance_risk_rules(jsonb),public.set_attendance_case(uuid,text,text),
 public.attendance_student_snapshot(text),public.rollover_academic_year() from public,anon,authenticated;
grant execute on function public.can_admin_students(),public.set_attendance_risk_rules(jsonb),public.set_attendance_case(uuid,text,text),
 public.attendance_student_snapshot(text) to authenticated;
commit;
