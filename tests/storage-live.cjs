/* Проверяет реальную ветку отправки поручения: сначала Storage, затем рассылка и карточки файлов. */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const { webcrypto } = require('node:crypto');
const { File } = require('node:buffer');

const director = '11111111-1111-4111-8111-111111111111';
const employee = '22222222-2222-4222-8222-222222222222';
const profiles = [
  { id: director, full_name: 'Директор колледжа', login: 'director@example.kz', role: 'director', active: true },
  { id: employee, full_name: 'Тестовый сотрудник', login: 'employee@example.kz', role: 'teacher', active: true },
];
const attachments = [], tasks = [], requests = [], handlers = {}, local = new Map(), elements = new Map(), progressSeen = [];
let failStorage = true;
local.set('fshk-session', JSON.stringify({ user: { id: director }, access_token: 'test', refresh_token: 'test', expires_at: Math.floor(Date.now() / 1000) + 3600 }));
const reply = (payload, status = 200) => ({ ok: status < 400, status, text: async () => JSON.stringify(payload), json: async () => payload });
async function fetchMock(url, init = {}) {
  const target = new URL(url), endpoint = target.pathname, method = init.method || 'GET';
  requests.push({ endpoint, method });
  if (endpoint.startsWith('/storage/v1/object/college-files/')) {
    if (method === 'POST') {
      assert.match(decodeURIComponent(endpoint), /^\/storage\/v1\/object\/college-files\/[0-9a-f-]+\/[0-9a-f-]+\.(docx|webm)$/i);
      return failStorage ? reply({ message: 'Invalid key' }, 400) : reply({ Key: endpoint });
    }
    return reply({});
  }
  if (endpoint === '/rest/v1/rpc/create_task') {
    const payload = JSON.parse(init.body);
    tasks.push({ id: 'task-1', title: payload.p_title, creator_id: director, due_at: payload.p_due_at, state: 'active', created_at: new Date().toISOString() });
    return reply('task-1');
  }
  if (endpoint === '/rest/v1/rpc/analytics_snapshot') return reply([]);
  if (endpoint === '/rest/v1/rpc/ensure_academic_year') return reply(null);
  if (endpoint === '/rest/v1/attachments' && method === 'POST') {
    const record = JSON.parse(init.body);
    attachments.push({ ...record, id: `file-${attachments.length + 1}` });
    return reply([attachments.at(-1)]);
  }
  if (endpoint === '/rest/v1/profiles') return reply(target.searchParams.get('id') ? [profiles[0]] : profiles);
  if (endpoint === '/rest/v1/tasks') return reply(tasks);
  if (endpoint === '/rest/v1/attachments') return reply(attachments);
  if (endpoint === '/rest/v1/app_settings') return reply([{ allow_director_assignments: false, analytics_roles: [] }]);
  if (endpoint.startsWith('/rest/v1/')) return reply([]);
  throw new Error(`Unexpected request: ${url}`);
}
const app = { innerHTML: '' };
const document = {
  getElementById: id => id === 'app' ? app : elements.get(id) || null,
  createElement: () => {
    const element = { id: '', setAttribute() {}, remove() { elements.delete(this.id); }, click() {} };
    Object.defineProperty(element, 'innerHTML', { set(value) { if (this.id === 'upload-progress') progressSeen.push(value); } });
    return element;
  },
  documentElement: { classList: { toggle() {} } },
  addEventListener: (type, listener) => { handlers[type] = listener; },
  querySelectorAll: () => [], body: { append(element) { elements.set(element.id, element); } }, hidden: false,
};
class XHRStub {
  constructor() { this.upload = {}; this.headers = {}; }
  open(method, url) { this.method = method; this.url = url; }
  setRequestHeader(name, value) { this.headers[name] = value; }
  send(file) {
    this.upload.onprogress?.({ lengthComputable: true, loaded: Math.floor(file.size / 2), total: file.size });
    fetchMock(this.url, { method: this.method, headers: this.headers, body: file }).then(async response => {
      this.status = response.status; this.responseText = await response.text(); this.onload();
    }).catch(error => { this.error = error; this.onerror(); });
  }
}
const sandbox = {
  window: { FSHK_CONFIG: { supabaseUrl: 'https://example.supabase.co', publishableKey: 'sb_publishable_test' } },
  document, fetch: fetchMock, XMLHttpRequest: XHRStub, crypto: webcrypto, File, Blob, URL, Date, Intl, console,
  localStorage: { getItem: key => local.get(key) ?? null, setItem: (key, value) => local.set(key, value), removeItem: key => local.delete(key) },
  FormData: class { constructor(form) { this.fields = form.fields; } get(key) { return this.fields[key] ?? ''; } getAll(key) { return this.fields[key] ?? []; } },
  setTimeout: () => 1, clearTimeout() {}, setInterval: () => 1, clearInterval() {},
};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8'), sandbox);

(async () => {
  for (let n = 0; n < 20 && !app.innerHTML.includes('Контроль работы колледжа'); n++) await new Promise(setImmediate);
  assert.match(app.innerHTML, /Контроль работы колледжа/);
  const documentFile = new File(['word'], 'Отчёт_колледжа.docx', { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
  const voiceFile = new File(['voice'], 'Голосовое_15s_1234.webm', { type: 'audio/webm' });
  await handlers.change({ target: { id: 'modal-files', files: [documentFile, voiceFile], value: '' } });
  const form = { id: 'task-form', dataset: { taskId: '' }, fields: { title: 'Подготовить отчёт', description: 'Проверка вложений', days: '3', recipient: [employee], target: [] } };
  await handlers.submit({ target: form, preventDefault() {} });
  assert.equal(tasks.length, 0, 'При ошибке Storage поручение не должно рассылаться');
  assert.equal(attachments.length, 0);
  assert.equal(elements.has('upload-progress'), false, 'При ошибке индикатор загрузки должен закрыться');

  failStorage = false;
  requests.length = 0;
  await handlers.submit({ target: form, preventDefault() {} });
  assert.equal(tasks.length, 1);
  assert.equal(attachments.length, 2);
  assert.deepEqual(attachments.map(x => x.file_name), ['Отчёт_колледжа.docx', 'Голосовое_15s_1234.webm']);
  assert.ok(attachments.every(x => !/[^\x00-\x7F]/.test(x.storage_path)));
  const storageUploads = requests.filter(x => x.endpoint.startsWith('/storage/') && x.method === 'POST');
  const dispatch = requests.findIndex(x => x.endpoint === '/rest/v1/rpc/create_task');
  assert.equal(storageUploads.length, 2);
  assert.ok(dispatch > requests.findIndex(x => x.endpoint === storageUploads[1].endpoint), 'Оба файла должны попасть в Storage до рассылки');
  assert.ok(progressSeen.some(html => html.includes('Загрузка 1 из 2: Отчёт_колледжа.docx')));
  assert.ok(progressSeen.some(html => html.includes('50%')), 'Ход отправки файла должен быть виден');
  assert.ok(progressSeen.some(html => html.includes('Сохраняю вложение 2 из 2')));
  assert.equal(elements.has('upload-progress'), false, 'После отправки индикатор должен закрыться');
  console.log('PASS: Storage принимает кириллические имена через ASCII-путь, сбой загрузки не отправляет поручение');
})().catch(error => { console.error(error); process.exitCode = 1; });
