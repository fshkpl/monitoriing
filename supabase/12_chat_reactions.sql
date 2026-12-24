-- Дополнительные реакции чата. Выполнить после 09_social_chat.sql.
begin;

alter table public.reactions drop constraint if exists reactions_emoji_check;
alter table public.reactions add constraint reactions_emoji_check
  check (emoji in ('👍','❤️','😂','😮','😢','🙏','👏','🎉','🔥','😊','😍','😡'));

create or replace function public.set_reaction(p_message uuid,p_attachment uuid,p_emoji text)
returns void language plpgsql security definer set search_path='' as $$
declare current_emoji text;
begin
 if not public.can_view_reaction_target(p_message,p_attachment) then raise exception 'Нет доступа к сообщению'; end if;
 if p_emoji is not null and p_emoji not in ('👍','❤️','😂','😮','😢','🙏','👏','🎉','🔥','😊','😍','😡') then
   raise exception 'Недоступная реакция';
 end if;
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

revoke all on function public.set_reaction(uuid,uuid,text) from public,anon;
grant execute on function public.set_reaction(uuid,uuid,text) to authenticated;

commit;
