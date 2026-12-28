-- Run after deploying chat-retention and adding the SAME >=32-character secret
-- both to Edge Function secrets (CHAT_CLEANUP_TOKEN) and Supabase Vault
-- under the name fshk_chat_cleanup_token. Do not put the secret in this file.
begin;
grant select,delete on public.attachments to service_role;
create index if not exists attachments_chat_retention_idx on public.attachments(created_at) where context='chat';
create or replace function public.chat_retention_candidates()
returns table(id uuid,storage_path text) language sql stable security definer set search_path='' as $$
 select a.id,a.storage_path from public.attachments a
 left join public.messages m on m.id=a.message_id
 where a.context='chat' and (a.created_at < now()-interval '2 months' or m.deleted_at is not null)
 order by a.created_at,a.id limit 500
$$;
revoke all on function public.chat_retention_candidates() from public,anon,authenticated;
grant execute on function public.chat_retention_candidates() to service_role;
create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron with schema pg_catalog;
do $$
begin
 if not exists (select 1 from vault.decrypted_secrets
  where name='fshk_chat_cleanup_token' and length(decrypted_secret)>=32)
 then raise exception 'First create fshk_chat_cleanup_token in Supabase Vault (same value as CHAT_CLEANUP_TOKEN in Edge Function secrets)'; end if;
end $$;
select cron.schedule('fshk-chat-retention','0 22 * * *',$job$
 select net.http_post(
  url:='https://rnmkqreoqvynxynznzys.supabase.co/functions/v1/chat-retention',
  headers:=jsonb_build_object('Content-Type','application/json',
    'x-cleanup-token',(select decrypted_secret from vault.decrypted_secrets where name='fshk_chat_cleanup_token')),
  body:='{}'::jsonb
 );
$job$);
commit;
