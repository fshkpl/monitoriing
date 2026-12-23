/* ONLYOFFICE ↔ закрытое хранилище Supabase. Ключи остаются только на сервере. */
const supabase = Deno.env.get('SUPABASE_URL') || '';
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
const anonKey = Deno.env.get('SUPABASE_ANON_KEY') || '';
const officeUrl = (Deno.env.get('ONLYOFFICE_URL') || '').replace(/\/$/, '');
const publicOfficeUrl = (Deno.env.get('ONLYOFFICE_PUBLIC_URL') || officeUrl).replace(/\/$/, '');
const saveOrigin = Deno.env.get('ONLYOFFICE_DOWNLOAD_ORIGIN') || officeUrl;
const jwtSecret = Deno.env.get('ONLYOFFICE_JWT_SECRET') || '';
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' };
const textEncoder = new TextEncoder();
const MAX_BYTES = 52428800;
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json; charset=utf-8' } });
const path = name => name.split('/').map(encodeURIComponent).join('/');

function base64url(value) {
  let binary = ''; for (const byte of value) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function decodeBase64url(value) {
  const binary = atob(value.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - value.length % 4) % 4));
  return Uint8Array.from(binary, char => char.charCodeAt(0));
}
async function signatureKey() {
  if (!jwtSecret || !officeUrl || !supabase || !serviceKey) throw new Error('Настройте ONLYOFFICE_URL, ONLYOFFICE_JWT_SECRET и Supabase на сервере');
  return crypto.subtle.importKey('raw', textEncoder.encode(jwtSecret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}
async function sign(payload) {
  const message = `${base64url(textEncoder.encode(JSON.stringify({ alg: 'HS256', typ: 'JWT' })))}.${base64url(textEncoder.encode(JSON.stringify(payload)))}`;
  return `${message}.${base64url(new Uint8Array(await crypto.subtle.sign('HMAC', await signatureKey(), textEncoder.encode(message))))}`;
}
async function verify(token) {
  const [header, body, tag, extra] = token.split('.');
  if (!header || !body || !tag || extra) throw new Error('Неверный токен');
  const algorithm = JSON.parse(new TextDecoder().decode(decodeBase64url(header)));
  if (algorithm.alg !== 'HS256') throw new Error('Алгоритм токена не разрешён');
  if (!await crypto.subtle.verify('HMAC', await signatureKey(), decodeBase64url(tag), textEncoder.encode(`${header}.${body}`))) throw new Error('Подпись не совпала');
  const claims = JSON.parse(new TextDecoder().decode(decodeBase64url(body)));
  if (claims.exp && claims.exp < Date.now() / 1000) throw new Error('Срок токена истёк');
  return claims;
}
async function rest(endpoint, init = {}) {
  const response = await fetch(`${supabase}/rest/v1/${endpoint}`, {
    ...init, headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, 'Content-Type': 'application/json', Prefer: 'return=representation', ...init.headers }
  });
  const body = await response.text();
  if (!response.ok) throw new Error(body.slice(0, 400) || `Ошибка базы ${response.status}`);
  return body ? JSON.parse(body) : null;
}
async function userFrom(request) {
  const token = request.headers.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) throw new Error('Войдите в платформу');
  const response = await fetch(`${supabase}/auth/v1/user`, { headers: { apikey: anonKey, Authorization: `Bearer ${token}` } });
  if (!response.ok) throw new Error('Сеанс истёк');
  const user = await response.json();
  const rows = await rest(`profiles?select=id,full_name,role,active&id=eq.${encodeURIComponent(user.id)}`);
  if (!rows[0]?.active) throw new Error('Доступ отключён');
  return rows[0];
}
async function attachmentFor(user, id) {
  const files = await rest(`attachments?select=*&id=eq.${encodeURIComponent(id)}`);
  const file = files[0];
  if (!file || file.context !== 'task' || !/\.(docx|xlsx)$/i.test(file.file_name)) throw new Error('Документ не найден');
  const tasks = await rest(`tasks?select=*&id=eq.${encodeURIComponent(file.task_id)}`);
  const task = tasks[0];
  if (!task || task.state === 'deleted') throw new Error('Поручение недоступно');
  const allowed = user.role === 'director' || task.creator_id === user.id || (await rest(`task_assignments?select=id&task_id=eq.${encodeURIComponent(task.id)}&user_id=eq.${encodeURIComponent(user.id)}&limit=1`)).length > 0;
  if (!allowed) throw new Error('У вас нет доступа к документу');
  return { file, task, editable: task.state === 'active' };
}
async function sourceUrl(attachmentId, storagePath) {
  const token = await sign({ purpose: 'source', attachment_id: attachmentId, storage_path: storagePath, exp: Math.floor(Date.now() / 1000) + 1800 });
  return `${supabase}/functions/v1/office-editor?token=${encodeURIComponent(token)}`;
}
async function source(request) {
  const token = new URL(request.url).searchParams.get('token') || '';
  const claims = await verify(token);
  if (claims.purpose !== 'source' || typeof claims.storage_path !== 'string' || typeof claims.attachment_id !== 'string') throw new Error('Доступ запрещён');
  const response = await fetch(`${supabase}/storage/v1/object/authenticated/college-files/${path(claims.storage_path)}`,
    { headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` } });
  if (!response.ok) throw new Error('Версия документа не найдена');
  return new Response(response.body, { status: 200, headers: { ...cors, 'Content-Type': response.headers.get('content-type') || 'application/octet-stream', 'Cache-Control': 'private, no-store' } });
}
async function editor(request, body) {
  const user = await userFrom(request);
  if (!body.attachment_id || !/^[0-9a-f-]{36}$/i.test(body.attachment_id)) throw new Error('Укажите документ');
  const { file, task, editable } = await attachmentFor(user, body.attachment_id);
  if (body.action === 'revision') {
    const version = Number(body.version);
    if (!Number.isInteger(version) || version < 1) throw new Error('Номер версии недопустим');
    const revisions = await rest(`office_revisions?select=storage_path&attachment_id=eq.${encodeURIComponent(file.id)}&version=eq.${version}`);
    if (!revisions[0]) throw new Error('Версия не найдена');
    return json({ url: await sourceUrl(file.id, revisions[0].storage_path), name: file.file_name });
  }
  if (body.action !== 'open') throw new Error('Действие неизвестно');
  const key = await rest('rpc/ensure_office_session', { method: 'POST', body: JSON.stringify({ p_attachment: file.id }) });
  const current = (await rest(`attachments?select=*&id=eq.${encodeURIComponent(file.id)}`))[0];
  const ext = file.file_name.toLowerCase().endsWith('.xlsx') ? 'xlsx' : 'docx';
  const config = {
    type: 'desktop', documentType: ext === 'xlsx' ? 'cell' : 'word', width: '100%', height: '100%',
    document: { fileType: ext, key, title: file.file_name, url: await sourceUrl(file.id, current.storage_path),
      permissions: { edit: editable, download: true, print: true, comment: editable } },
    editorConfig: { mode: editable ? 'edit' : 'view', lang: 'ru', callbackUrl: `${supabase}/functions/v1/office-editor?attachment=${encodeURIComponent(file.id)}`,
      user: { id: user.id, name: user.full_name.slice(0, 128) }, customization: { forcesave: true, autosave: true } }
  };
  return json({ server: publicOfficeUrl, config: { ...config, token: await sign(config) }, task: task.title, editable });
}
async function callback(request, attachmentId, body) {
  const bearer = request.headers.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];
  const claims = await verify(String(bearer || body.token || ''));
  const signed = claims.payload && typeof claims.payload === 'object' ? claims.payload : claims;
  if (claims.operation && claims.operation !== 'callback') throw new Error('Токен не предназначен для callback');
  if (!body.key || signed.key !== body.key || signed.status !== body.status || (body.url && signed.url !== body.url)) throw new Error('Недостоверный ответ редактора');
  const status = Number(body.status);
  if (status !== 2 && status !== 6) return json({ error: 0 });
  const files = await rest(`attachments?select=*&id=eq.${encodeURIComponent(attachmentId)}`);
  const file = files[0];
  if (!file || file.office_key !== body.key || file.context !== 'task') return json({ error: 0 }); // Повтор старого callback.
  const download = new URL(String(body.url || ''));
  if (download.origin !== new URL(saveOrigin).origin || !['http:', 'https:'].includes(download.protocol)) throw new Error('Неправильный адрес сохранённого файла');
  const response = await fetch(download, { signal: AbortSignal.timeout(25000), redirect: 'error' });
  if (!response.ok || Number(response.headers.get('content-length') || 0) > MAX_BYTES) throw new Error('Не удалось получить документ после правки');
  const bytes = await response.arrayBuffer();
  if (!bytes.byteLength || bytes.byteLength > MAX_BYTES) throw new Error('Размер документа превышает 50 МБ');
  const ext = file.file_name.toLowerCase().endsWith('.xlsx') ? 'xlsx' : 'docx';
  const mime = ext === 'xlsx' ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  const storagePath = `${file.owner_id}/office-${file.id}/${crypto.randomUUID()}.${ext}`;
  const upload = await fetch(`${supabase}/storage/v1/object/college-files/${path(storagePath)}`, {
    method: 'POST', headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, 'Content-Type': mime, 'x-upsert': 'false' }, body: bytes
  });
  if (!upload.ok) throw new Error('Не удалось сохранить изменённый документ');
  const lastUser = Array.isArray(body.users) && /^[0-9a-f-]{36}$/i.test(String(body.users[0])) ? body.users[0] : file.owner_id;
  try {
    await rest('rpc/save_office_revision', { method: 'POST', body: JSON.stringify({ p_attachment: file.id, p_key: body.key, p_path: storagePath, p_editor: lastUser, p_final: status === 2 }) });
  } catch (error) {
    await fetch(`${supabase}/storage/v1/object/college-files/${path(storagePath)}`, { method: 'DELETE', headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` } }).catch(() => undefined);
    throw error;
  }
  return json({ error: 0 });
}

Deno.serve(async request => {
  if (request.method === 'OPTIONS') return new Response(null, { headers: cors });
  try {
    if (request.method === 'GET') return await source(request);
    if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
    const body = await request.json();
    const attachmentId = new URL(request.url).searchParams.get('attachment');
    if (attachmentId) return await callback(request, attachmentId, body);
    return await editor(request, body);
  } catch (error) {
    console.error('office-editor:', error instanceof Error ? error.message : error);
    const isCallback = new URL(request.url).searchParams.has('attachment');
    return isCallback ? json({ error: 1 }, 200) : json({ error: error instanceof Error ? error.message : 'Ошибка редактора' }, 400);
  }
});
