-- После создания пользователя в Authentication → Users замените все три значения ниже.
-- Пароль сюда не записывать. Выполнить от имени владельца проекта в SQL Editor.
insert into public.profiles(id,full_name,login,role,position,is_curator,active)
values (
  'ad13d3cf-769a-4ee4-ba07-3dc5a4955c44'::uuid,
  'Баймурзина Сауле Арстановна',
  'baimurzina_sa@fshk.kz',
  'director',
  'Директор',
  false,
  true
);
