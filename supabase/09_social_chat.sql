-- ФСХК · Чат: фотографии, присутствие и реакции.
-- Выполнить после 01_schema.sql и 05_chat_upgrade.sql, один раз в SQL Editor.
-- Повторный запуск безопасен; все аватары остаются в закрытом хранилище.

alter table public.profiles add column if not exists avatar_path text;
alter table public.profiles add column if not exists last_seen_at timestamptz;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('college-avatars','college-avatars',false,2097152,array['image/webp','image/jpeg','image/png']::text[])
on conflict(id) do update set public=false,file_size_limit=2097152,
 allowed_mime_types=array['image/webp','image/jpeg','image/png']::text[];

drop policy if exists college_avatar_upload on storage.objects;
create policy college_avatar_upload on storage.objects for insert to authenticated
 with check(bucket_id='college-avatars' and name like auth.uid()::text||'/%' and public.is_active());
drop policy if exists college_avatar_read on storage.objects;
create policy college_avatar_read on storage.objects for select to authenticated
 using(bucket_id='college-avatars' and public.is_active() and (
   name like auth.uid()::text||'/%' or exists(
     select 1 from public.profiles p where p.avatar_path=name and p.active
   )));
drop policy if exists college_avatar_delete on storage.objects;
create policy college_avatar_delete on storage.objects for delete to authenticated
 using(bucket_id='college-avatars' and name like auth.uid()::text||'/%' and public.is_active());

create or replace function public.set_my_avatar(p_path text)
returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.is_active() then raise exception 'Нет доступа'; end if;
 if p_path is not null and (
   p_path not like auth.uid()::text||'/%' or
   not exists(select 1 from storage.objects where bucket_id='college-avatars' and name=p_path)
 ) then raise exception 'Фото не найдено в вашем профиле'; end if;
 update public.profiles set avatar_path=p_path where id=auth.uid();
end $$;

create or replace function public.set_my_presence(p_online boolean)
returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.is_active() then raise exception 'Нет доступа'; end if;
 update public.profiles set last_seen_at=case when coalesce(p_online,false) then now() else null end
 where id=auth.uid();
end $$;

create table if not exists public.reactions (
 id uuid primary key default gen_random_uuid(),
 message_id uuid references public.messages(id) on delete cascade,
 attachment_id uuid references public.attachments(id) on delete cascade,
 user_id uuid not null references public.profiles(id) on delete cascade,
 emoji text not null check(emoji in ('👍','❤️','😂','😡')),
 created_at timestamptz not null default now(),
 check ((message_id is null) <> (attachment_id is null))
);
create unique index if not exists reactions_message_user_idx on public.reactions(message_id,user_id) where message_id is not null;
create unique index if not exists reactions_attachment_user_idx on public.reactions(attachment_id,user_id) where attachment_id is not null;
create index if not exists reactions_attachment_idx on public.reactions(attachment_id) where attachment_id is not null;
alter table public.reactions enable row level security;
revoke all on public.reactions from anon,authenticated;
grant select on public.reactions to authenticated;

create or replace function public.can_view_reaction_target(p_message uuid,p_attachment uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select public.is_active() and (
   (p_message is not null and p_attachment is null and exists (
     select 1 from public.messages m where m.id=p_message and m.deleted_at is null
       and public.can_access_conversation(m.conversation_id)
   )) or
   (p_attachment is not null and p_message is null and exists (
     select 1 from public.attachments a where a.id=p_attachment
       and (a.mime_type like 'audio/%' or a.file_name like 'Голосовое_%')
       and public.can_view_attachment(a.id)
   ))
 )
$$;
drop policy if exists reactions_read on public.reactions;
create policy reactions_read on public.reactions for select to authenticated
 using(public.can_view_reaction_target(message_id,attachment_id));

create or replace function public.set_reaction(p_message uuid,p_attachment uuid,p_emoji text)
returns void language plpgsql security definer set search_path='' as $$
declare current_emoji text;
begin
 if not public.can_view_reaction_target(p_message,p_attachment) then raise exception 'Нет доступа к сообщению'; end if;
 if p_emoji is not null and p_emoji not in ('👍','❤️','😂','😡') then raise exception 'Недоступная реакция'; end if;
 -- Блокировка на пользователя и цель сериализует быстрые повторные нажатия.
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(
   auth.uid()::text||':'||coalesce(p_message,p_attachment)::text, 0));
 select emoji into current_emoji from public.reactions
 where user_id=auth.uid() and message_id is not distinct from p_message
   and attachment_id is not distinct from p_attachment;
 delete from public.reactions where user_id=auth.uid()
   and message_id is not distinct from p_message
   and attachment_id is not distinct from p_attachment;
 if p_emoji is not null and p_emoji is distinct from current_emoji then
   insert into public.reactions(message_id,attachment_id,user_id,emoji)
   values(p_message,p_attachment,auth.uid(),p_emoji);
 end if;
end $$;

revoke all on function public.set_my_avatar(text),public.set_my_presence(boolean),
 public.can_view_reaction_target(uuid,uuid),public.set_reaction(uuid,uuid,text) from public,anon;
grant execute on function public.set_my_avatar(text),public.set_my_presence(boolean),
 public.can_view_reaction_target(uuid,uuid),public.set_reaction(uuid,uuid,text) to authenticated;
