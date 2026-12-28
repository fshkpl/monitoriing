// Deploy: supabase functions deploy manage-user
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are supplied by Supabase, never by the browser.
const url = Deno.env.get('SUPABASE_URL') || '';
const secret = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization,apikey,content-type,x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json; charset=utf-8',
};
const response = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: cors });
const roles = new Set(['director', 'administration', 'staff', 'teacher', 'master']);
const randomPassword = () => {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%';
  const bytes = crypto.getRandomValues(new Uint8Array(20));
  return Array.from(bytes, b => alphabet[b % alphabet.length]).join('');
};

async function service(path: string, method: string, payload?: unknown) {
  const res = await fetch(`${url}${path}`, {
    method,
    headers: { apikey: secret, Authorization: `Bearer ${secret}`, 'Content-Type': 'application/json', Prefer: 'return=representation' },
    body: payload === undefined ? undefined : JSON.stringify(payload),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.msg || body.message || body.error_description || body.error || `Supabase: ${res.status}`);
  return body;
}

Deno.serve(async request => {
  if (request.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (request.method !== 'POST') return response({ error: 'Метод недоступен' }, 405);
  try {
    if (!url || !secret) return response({ error: 'Функция не настроена' }, 500);
    const bearer = request.headers.get('Authorization') || '';
    if (!bearer.startsWith('Bearer ')) return response({ error: 'Требуется вход' }, 401);
    const auth = await fetch(`${url}/auth/v1/user`, { headers: { apikey: secret, Authorization: bearer } });
    if (!auth.ok) return response({ error: 'Сеанс истёк' }, 401);
    const user = await auth.json();
    const matches = await service(`/rest/v1/profiles?select=role,active&id=eq.${encodeURIComponent(user.id)}`, 'GET');
    if (matches[0]?.role !== 'director' || !matches[0]?.active) return response({ error: 'Доступ только директору' }, 403);

    const body = await request.json();
    const action = String(body.action || '');
    if (action === 'bulk-reset-passwords') {
      // A director chooses the password in the UI. Never store it in a public file or return it.
      const password = String(body.password || '');
      if (password.length < 10 || password.length > 128)
        return response({ error: 'Пароль должен содержать от 10 до 128 символов' }, 400);
      if (body.confirm !== 'RESET_NON_DIRECTORS')
        return response({ error: 'Подтвердите массовую смену паролей' }, 400);
      const cursor = String(body.cursor || '');
      if (cursor && !/^[0-9a-f-]{36}$/i.test(cursor))
        return response({ error: 'Неверный курсор списка сотрудников' }, 400);
      // Keep an invocation short enough for Edge Functions; the browser requests the next page.
      const limit = 12;
      const rows = await service(`/rest/v1/profiles?select=id,login,role&order=id.asc&limit=${limit}${cursor ? `&id=gt.${encodeURIComponent(cursor)}` : ''}`, 'GET');
      let updated = 0, skipped = 0;
      const failed: { login: string; error: string }[] = [];
      for (const entry of rows) {
        // Check again immediately before writing: even another director's account is excluded.
        const current = await service(`/rest/v1/profiles?select=role,login&id=eq.${encodeURIComponent(entry.id)}`, 'GET');
        if (!current[0]) { failed.push({ login: entry.login, error: 'Аккаунт не найден' }); continue; }
        if (entry.id === user.id || current[0].role === 'director') { skipped++; continue; }
        try {
          await service(`/auth/v1/admin/users/${entry.id}`, 'PUT', { password });
          updated++;
        } catch (error) {
          failed.push({ login: current[0].login || entry.login, error: error instanceof Error ? error.message : 'Ошибка смены пароля' });
        }
      }
      return response({ processed: rows.length, updated, skipped, failed, cursor: rows.at(-1)?.id || cursor, done: rows.length < limit });
    }
    if (action === 'create') {
      const full_name = String(body.full_name || '').trim().slice(0, 180);
      const login = String(body.login || '').trim().toLowerCase();
      const role = String(body.role || '');
      const position = String(body.position || '').trim().slice(0, 180);
      const is_curator = Boolean(body.is_curator);
      const password = body.password ? String(body.password) : randomPassword();
      if (full_name.length < 3 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(login) || !roles.has(role))
        return response({ error: 'Проверьте ФИО, логин и роль' }, 400);
      if (password.length < 10 || password.length > 128) return response({ error: 'Пароль должен содержать не меньше 10 символов' }, 400);
      const created = await service('/auth/v1/admin/users', 'POST', { email: login, password, email_confirm: true });
      const id = created.id || created.user?.id;
      if (!id) throw new Error('Auth не вернул идентификатор пользователя');
      try {
        await service('/rest/v1/profiles', 'POST', { id, full_name, login, role, position, is_curator, active: true });
      } catch (error) {
        await service(`/auth/v1/admin/users/${id}`, 'DELETE').catch(() => undefined);
        throw error;
      }
      return response({ id, login, full_name, password }); // Показывается директору только один раз.
    }
    const id = String(body.id || '');
    if (!/^[0-9a-f-]{36}$/i.test(id)) return response({ error: 'Неверный идентификатор' }, 400);
    if (action === 'update') {
      const full_name = String(body.full_name || '').trim().slice(0, 180);
      const login = String(body.login || '').trim().toLowerCase();
      const role = String(body.role || '');
      const position = String(body.position || '').trim().slice(0, 180);
      if (full_name.length < 3 || !roles.has(role) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(login)) return response({ error: 'Проверьте ФИО, логин и роль' }, 400);
      if (id === user.id && role !== 'director') return response({ error: 'Нельзя снять свою роль директора' }, 400);
      const current = await service(`/rest/v1/profiles?select=login&id=eq.${encodeURIComponent(id)}`, 'GET');
      if (!current[0]) return response({ error: 'Сотрудник не найден' }, 404);
      if (current[0].login !== login) await service(`/auth/v1/admin/users/${id}`, 'PUT', { email: login, email_confirm: true });
      await service(`/rest/v1/profiles?id=eq.${encodeURIComponent(id)}`, 'PATCH', { full_name, login, role, position, is_curator: Boolean(body.is_curator) });
      return response({ ok: true });
    }
    if (action === 'set-active') {
      if (id === user.id) return response({ error: 'Нельзя отключить собственную запись' }, 400);
      await service(`/rest/v1/profiles?id=eq.${encodeURIComponent(id)}`, 'PATCH', { active: Boolean(body.active) });
      return response({ ok: true });
    }
    if (action === 'reset-password') {
      const password = body.password ? String(body.password) : randomPassword();
      if (password.length < 10 || password.length > 128) return response({ error: 'Пароль должен содержать не меньше 10 символов' }, 400);
      await service(`/auth/v1/admin/users/${id}`, 'PUT', { password });
      return response({ password });
    }
    return response({ error: 'Неизвестная операция' }, 400);
  } catch (error) {
    return response({ error: error instanceof Error ? error.message : 'Внутренняя ошибка' }, 400);
  }
});
