-- Обновление работающей базы после 07_attendance.sql.
-- Сб/Вс выходные по умолчанию, но у группы может быть учебный выходной день.
-- Существующие вручную отмеченные серые дни сохраняются.
begin;

alter table public.attendance_holidays
 add column if not exists is_off boolean not null default true;

create or replace function public.attendance_is_off(p_group uuid,p_day date)
returns boolean language sql stable security definer set search_path='' as $$
 select coalesce(
  (select h.is_off from public.attendance_holidays h where h.group_id=p_group and h.day=p_day),
  extract(isodow from p_day) in (6,7)
 )
$$;

create or replace function public.set_attendance_mark(p_student uuid,p_day date,p_status text)
returns void language plpgsql security definer set search_path='' as $$
declare v public.students%rowtype; v_group public.study_groups%rowtype;
begin
 select * into v from public.students where id=p_student;
 if not found or v.excluded or v.removed_at is not null or not public.can_manage_attendance_group(v.group_id)
  then raise exception 'Студент недоступен для отметки'; end if;
 select * into v_group from public.study_groups where id=v.group_id;
 if not v_group.active or p_day>(now() at time zone 'Asia/Qyzylorda')::date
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
 where s.group_id=p_group and not s.excluded and s.removed_at is null
 on conflict(student_id,day) do nothing;
 get diagnostics v_count = row_count;
 return v_count;
end $$;

create or replace function public.set_attendance_holidays(p_group uuid,p_days date[],p_off boolean)
returns void language plpgsql security definer set search_path='' as $$
declare v_group public.study_groups%rowtype; v_day date;
begin
 if array_length(p_days,1) is null or array_length(p_days,1)>31 or p_off is null
  or not public.can_manage_attendance_group(p_group)
  then raise exception 'Выберите до 31 дня своей группы'; end if;
 select * into v_group from public.study_groups where id=p_group;
 if not found or not v_group.active then raise exception 'Архивную группу нельзя изменить'; end if;
 foreach v_day in array p_days loop
  if v_day is null or v_day<make_date(split_part(v_group.academic_year,'/',1)::integer,9,1)
   or v_day>=make_date(split_part(v_group.academic_year,'/',1)::integer+1,9,1)
   then raise exception 'День вне учебного года'; end if;
 end loop;
 -- Для учебных будней записи не нужно; для учебных Сб/Вс храним явное исключение.
 if not p_off then
  delete from public.attendance_holidays where group_id=p_group and day=any(p_days)
   and extract(isodow from day) between 1 and 5;
 end if;
 insert into public.attendance_holidays(group_id,day,is_off,set_by)
 select p_group,chosen.day,p_off,auth.uid()
 from unnest(p_days) as chosen(day)
 where p_off or extract(isodow from chosen.day) in (6,7)
 on conflict(group_id,day) do update set is_off=excluded.is_off,set_by=excluded.set_by;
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
  and not public.attendance_is_off(m.group_id,m.day)
 group by m.group_id,to_char(m.day,'YYYY-MM') order by 2,1
$$;

-- При импорте принимаем также букву после номера набора: 2ЭГС-9А.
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
  if length(v_label)>80 or v_label !~ '^[1-3][A-Za-zА-Яа-яЁё]+-[0-9]+[A-Za-zА-Яа-яЁё]*$'
   or length(v_name) not between 3 and 180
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

revoke all on function public.attendance_is_off(uuid,date) from public,anon,authenticated;
grant execute on function public.set_attendance_mark(uuid,date,text),
 public.mark_attendance_present(uuid,date),public.set_attendance_holidays(uuid,date[],boolean),
 public.attendance_year_summary(text),public.import_students(jsonb) to authenticated;
commit;
