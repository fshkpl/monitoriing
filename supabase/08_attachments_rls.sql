-- Исправление для уже установленной базы: владелец видит только что добавленное вложение.
-- Выполнить один раз в SQL Editor Supabase; данные и файлы не удаляются.
drop policy if exists attachments_read on public.attachments;
create policy attachments_read on public.attachments for select to authenticated using (
  public.is_active() and (owner_id = auth.uid() or public.can_view_attachment(id))
);
