-- Исправление для уже установленной базы: владелец видит только что добавленное вложение.
-- Выполнить один раз в SQL Editor Supabase; данные и файлы не удаляются.
alter policy attachments_read on public.attachments using (
  public.is_active() and (owner_id = auth.uid() or public.can_view_attachment(id))
);
