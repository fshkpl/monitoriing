/* Проверка основных сценариев без браузера и внешних пакетов: node tests/smoke.cjs */
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const { webcrypto } = require('node:crypto');
const { File } = require('node:buffer');

const store = new Map(), handlers = {}, app = { innerHTML: '' };
const nodes = {};
let lastDownload = '';
let lastToast = '';
let focusedComposer = 0;
let played = 0, paused = 0;
class AudioStub {
  constructor(url) { this.src = url; this.paused = true; this.ended = false; this.currentTime = 0; this.duration = 6; this.listeners = {}; }
  addEventListener(name, fn) { this.listeners[name] = fn; }
  async play() { this.paused = false; played++; this.listeners.play?.(); }
  pause() { this.paused = true; paused++; this.listeners.pause?.(); }
}
class RecorderStub {
  constructor() { this.state = 'inactive'; this.mimeType = 'audio/webm'; }
  start() { this.state = 'recording'; }
  stop() {
    this.state = 'inactive';
    setTimeout(() => {
      this.ondataavailable?.({ data: new Blob(['voice bytes'], { type: this.mimeType }) });
      this.onstop?.();
    }, 0);
  }
}
const document = {
  getElementById(id) { return id === 'app' ? app : nodes[id] || null; },
  querySelector(selector) { return selector === '.chat-compose textarea' ? {focus() { focusedComposer++; }} : null; },
  createElement(tag) {
    if (tag === 'canvas') return { width: 0, height: 0, getContext() { return { drawImage() {} }; }, toBlob(done) { done(new Blob(['tiny image'], {type:'image/webp'})); } };
    return { remove() {}, click() { lastDownload = this.download || ''; } };
  },
  documentElement: { classList: { toggle() {} } },
  addEventListener(type, fn) { handlers[type] = fn; },
  querySelectorAll() { return []; },
  body: { append(node) { if (node.id === 'toast') lastToast = node.textContent; } }, hidden: false
};
const sandbox = {
  document, window: { FSHK_CONFIG: {}, MediaRecorder: RecorderStub },
  MediaRecorder: RecorderStub, Audio: AudioStub, Blob, File, Date, URL,
  createImageBitmap: async () => ({ width: 300, height: 250, close() {} }),
  FileReader: class { readAsDataURL() { this.result = 'data:image/webp;base64,YXZhdGFy'; this.onload?.(); } },
  navigator: { mediaDevices: { async getUserMedia() { return { getTracks() { return [{ stop() {} }]; } }; } } },
  localStorage: { getItem: key => store.get(key) ?? null, setItem: (key, value) => store.set(key, value), removeItem: key => store.delete(key) },
  crypto: webcrypto, Intl, console, setTimeout, clearTimeout, setInterval, clearInterval,
  fetch: async url => { if (String(url).startsWith('assets/template.')) return { ok: true, blob: async () => new Blob(['sample template']) }; throw new Error(`Unexpected fetch: ${url}`); },
  FormData: class {
    constructor(form) { this.form = form; }
    get(key) { return this.form.fields?.[key] ?? ''; }
    getAll(key) { return this.form.fields?.[key] ?? []; }
  }
};
sandbox.window.confirm = () => true;
sandbox.window.FSHKOfficeLite = {
  column: n => String.fromCharCode(64+n),
  async open(_file,name) { return name.endsWith('.xlsx') ? {kind:'sheet',sheets:[{name:'Лист',cells:{A1:'Заголовок'},rows:12,cols:8}],sheet:0} : {kind:'word',paragraphs:['Начальный текст'],visible:1}; },
  async save(model) { return new Blob([JSON.stringify(model.kind==='word'?model.paragraphs:model.sheets[0].cells)]); }
};
vm.runInNewContext(fs.readFileSync(require('node:path').join(__dirname, '..', 'app.js'), 'utf8'), sandbox);

async function click(node, kind = 'action') {
  const event = { target: { closest(selector) {
    return selector === (kind === 'nav' ? '[data-nav]' : '[data-action]') ? node : null;
  } } };
  await handlers.click(event);
}
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

(async () => {
  assert.match(app.innerHTML, /Контроль работы колледжа/);
  await click({ dataset: { nav: 'tasks' } }, 'nav');
  assert.match(app.innerHTML, /month-section/);
  const month = app.innerHTML.match(/data-action="month-toggle" data-month="([^"]+)"/)[1];
  await click({ dataset: { action: 'month-toggle', month } });
  assert.match(app.innerHTML, new RegExp(`data-month="${month}" aria-expanded="false"`));
  await handlers.change({ target: { id: 'task-sort', value: 'title' } });
  assert.equal(store.get('fshk-task-sort'), 'title');
  await handlers.change({ target: { id: 'month-basis', value: 'created_at' } });
  assert.match(app.innerHTML, /По месяцу создания/);
  await click({ dataset: { action: 'toggle-month-groups' } });
  assert.equal(store.get('fshk-task-groups'), '0');

  await click({ dataset: { nav: 'analytics' } }, 'nav');
  assert.match(app.innerHTML, /График от всех назначений/);
  assert.match(app.innerHTML, /data-action="chart-task"/);
  await handlers.change({ target: { dataset: { chartGroup: 'trend', chartKey: 'overdue' }, checked: false } });
  assert.match(app.innerHTML, /data-chart-key="overdue"\s*>/);
  await click({ dataset: { action: 'chart-task', id: 't1' } });
  assert.match(app.innerHTML, /Поручил/);
  await click({ dataset: { action: 'close-modal' } });
  await click({ dataset: { nav: 'review' } }, 'nav');
  assert.match(app.innerHTML, /На проверке/);
  assert.match(app.innerHTML, /data-action="review-open" data-id="a3"/);

  await click({ dataset: { action: 'task-detail', id: 't1' } });
  assert.match(app.innerHTML, /Создать общий документ/);
  await click({ dataset: { action: 'office-create', id: 't1', kind: 'docx' } });
  assert.match(app.innerHTML, /Демо-редактор Word/);
  await handlers.input({ target: { dataset: { officeParagraph: '0' }, value: 'Документ обновлён', matches() { return false; } } });
  await click({ dataset: { action: 'office-demo-save' } });
  const shared=JSON.parse(store.get('fshk-demo')).attachments.find(a=>a.context==='task'&&a.file_name.endsWith('.docx'));
  assert.equal(shared.office_version,2);
  assert.match(shared.file_name, /[А-Яа-я]/);
  assert.match(shared.storage_path, /^[a-z0-9-]+\/[a-z0-9-]+\.docx$/i);
  assert.match(app.innerHTML, /Общий документ · версия 2/);
  await click({ dataset: { action: 'office-history', id: shared.id } });
  assert.match(app.innerHTML, /Версия 1/);
  assert.match(app.innerHTML, /Версия 2/);
  await click({ dataset: { action: 'close-modal' } });
  await click({ dataset: { action: 'task-detail', id: 't1' } });
  await click({ dataset: { action: 'office-create', id: 't1', kind: 'xlsx' } });
  assert.match(app.innerHTML, /Демо-редактор Excel/);
  await handlers.input({ target: { dataset: { officeCell: 'A1' }, value: 'Показатель', matches() { return false; } } });
  await click({ dataset: { action: 'office-demo-save' } });
  assert.equal(JSON.parse(store.get('fshk-demo')).attachments.find(a=>a.context==='task'&&a.file_name.endsWith('.xlsx')).office_version,2);

  await click({ dataset: { nav: 'chat' } }, 'nav');
  assert.match(app.innerHTML, /data-action="reaction-picker"/);
  const textarea = {value:'Первая строкаВторая строка',selectionStart:13,selectionEnd:13,matches:selector=>selector==='.chat-compose textarea',
    setRangeText(value,start,end){this.value=this.value.slice(0,start)+value+this.value.slice(end);}};
  let submitByEnter=0;
  textarea.form={dataset:{chatForm:'c1'},fields:{body:''},requestSubmit(){submitByEnter++;this.fields.body=textarea.value;void handlers.submit({target:this,preventDefault(){}});}};
  let prevented=0;
  handlers.keydown({key:'Enter',ctrlKey:true,target:textarea,preventDefault(){prevented++;}});
  assert.equal(textarea.value,'Первая строка\nВторая строка');
  assert.equal(submitByEnter,0);
  handlers.keydown({key:'Enter',target:textarea,preventDefault(){prevented++;}});
  await delay(10);
  assert.equal(prevented,2);
  assert.equal(submitByEnter,1);
  assert.ok(focusedComposer > 0);
  assert.ok(JSON.parse(store.get('fshk-demo')).messages.some(m=>m.body==='Первая строка\nВторая строка'));
  nodes['chat-messages'] = {dataset:{conversation:'c1'},scrollTop:74,scrollHeight:540,clientHeight:260};
  await click({ dataset:{action:'reaction-picker',kind:'message',id:'m1'} });
  assert.equal(nodes['chat-messages'].scrollTop,74);
  delete nodes['chat-messages'];
  await click({ dataset: { action: 'record', target: 'chat' } });
  await click({ dataset: { action: 'toggle-text' } });
  assert.match(app.innerHTML, /voice-record-compact recording/);
  await click({ dataset: { action: 'record', target: 'chat' } });
  await click({ dataset: { action: 'toggle-text' } });
  assert.match(app.innerHTML, /Голосовое сообщение \(0:01\)/);
  await handlers.submit({ target: { dataset: { chatForm: 'c1' }, fields: { body: '' } }, preventDefault() {} });
  assert.match(app.innerHTML, /class="message-tools"/);
  assert.match(app.innerHTML, /data-voice-player=/);
  assert.match(app.innerHTML, /voice-avatar/);
  assert.match(app.innerHTML, /voice-wave/);
  assert.doesNotMatch(app.innerHTML, /Голосовое_1s_/);
  const voice = JSON.parse(store.get('fshk-demo')).attachments.at(-1);
  assert.equal(voice.mime_type, 'audio/webm');
  assert.match(voice.file_name, /^Голосовое_1s_/);
  assert.match(voice.storage_path, /^[a-z0-9-]+\/[a-z0-9-]+\.webm$/i);
  await click({ dataset: { action: 'reaction-set', kind: 'message', id: JSON.parse(store.get('fshk-demo')).messages.at(-1).id, emoji: '👍' } });
  assert.match(app.innerHTML, /reaction-chip chosen[^>]*>👍 <span>1<\/span>/);
  await click({ dataset: { action: 'reaction-set', kind: 'message', id: JSON.parse(store.get('fshk-demo')).messages.at(-1).id, emoji: '🎉' } });
  assert.match(app.innerHTML, /reaction-chip chosen[^>]*>🎉 <span>1<\/span>/);
  await click({ dataset: { action: 'reaction-set', kind: 'message', id: JSON.parse(store.get('fshk-demo')).messages.at(-1).id, emoji: '👍' } });
  await handlers.change({ target: { id: 'demo-role', value: 'd3' } });
  await click({ dataset: { nav: 'chat' } }, 'nav');
  const reactedMessage = JSON.parse(store.get('fshk-demo')).messages.at(-1).id;
  await click({ dataset: { action: 'reaction-set', kind: 'message', id: reactedMessage, emoji: '👍' } });
  assert.match(app.innerHTML, /👍 <span>2<\/span>/);
  await handlers.change({ target: { id: 'demo-role', value: 'd1' } });
  await click({ dataset: { nav: 'chat' } }, 'nav');
  assert.match(app.innerHTML, /👍 <span>2<\/span>/);
  await click({ dataset: { action: 'reaction-set', kind: 'message', id: reactedMessage, emoji: '👍' } });
  assert.match(app.innerHTML, /👍 <span>1<\/span>/);
  const picture = new File(['png'], 'фото.png', {type:'image/png'});
  await handlers.change({ target: {files:[picture],value:'',hasAttribute(name){return name==='data-chat-files';}} });
  await handlers.submit({ target: { dataset: { chatForm: 'c1' }, fields: {body:'Фото: https://example.com/pic?x=1&y=2 <script>alert(1)</script>'} }, preventDefault() {} });
  assert.match(app.innerHTML, /href="https:\/\/example.com\/pic\?x=1&amp;y=2" target="_blank" rel="noopener noreferrer"/);
  assert.doesNotMatch(app.innerHTML, /<script>alert\(1\)<\/script>/);
  const imageFile = JSON.parse(store.get('fshk-demo')).attachments.at(-1);
  assert.match(app.innerHTML, new RegExp(`data-action="preview-file" data-id="${imageFile.id}"`));
  await click({ dataset: { action: 'open-file', id: imageFile.id } });
  assert.equal(lastDownload, 'фото.png');
  await click({ dataset: { nav: 'profile' } }, 'nav');
  await handlers.change({ target: { id: 'avatar-input', files: [picture], value:'' } });
  assert.match(app.innerHTML, /src="data:image\/webp;base64,YXZhdGFy"/);
  await click({ dataset: { action: 'avatar-remove' } });
  assert.doesNotMatch(app.innerHTML, /data:image\/webp;base64,YXZhdGFy/);
  await handlers.change({ target: { id: 'demo-role', value: 'd2' } });
  await click({ dataset: { nav: 'chat' } }, 'nav');
  await handlers.submit({ target: {dataset:{chatForm:'c1'}, fields:{body:'Новое сообщение для директора'}},preventDefault(){} });
  await handlers.change({ target: { id: 'demo-role', value: 'd1' } });
  assert.match(app.innerHTML, /data-nav="chat"[^>]*>[\s\S]*?class="nav-count">1<\/span>/);
  assert.match(app.innerHTML, /mini-launch-count">1<\/span>/);
  await click({ dataset: { nav: 'chat' } }, 'nav');
  assert.doesNotMatch(app.innerHTML, /page-unread">1 новых/);
  await click({ dataset: { action: 'voice-toggle', id: voice.id } });
  await click({ dataset: { action: 'voice-toggle', id: voice.id } });
  assert.equal(played, 1);
  assert.ok(paused > 0);
  const ownMessage=JSON.parse(store.get('fshk-demo')).messages.find(m=>m.id===voice.message_id);
  await click({ dataset: { action: 'message-edit', id: ownMessage.id } });
  await handlers.submit({ target: { id: 'message-edit-form', dataset: {id: ownMessage.id}, fields: {body:'Исправленное сообщение'} }, preventDefault() {} });
  assert.match(app.innerHTML, /Исправленное сообщение/);
  await click({ dataset: { action: 'message-readers', id: ownMessage.id } });
  assert.match(app.innerHTML, /Просмотры сообщения/);
  await click({ dataset: { action: 'close-modal' } });
  sandbox.window.confirm = () => false; // Even when browser confirmations are suppressed.
  await click({ dataset: { action: 'message-delete', id: ownMessage.id } });
  assert.match(app.innerHTML, /Сообщение удалено/);
  await click({ dataset: { nav: 'dashboard' } }, 'nav');
  await click({ dataset: { action: 'mini-chat' } });
  assert.match(app.innerHTML, /class="mini-panel /);
  assert.match(app.innerHTML, /class="mini-launch opened" data-action="mini-chat" aria-label="Свернуть чат" aria-expanded="true"/);
  assert.match(app.innerHTML, /id="chat-search"/);
  assert.match(app.innerHTML, /id="mini-messages"/);
  await click({ dataset: { action: 'mini-expand' } });
  assert.match(app.innerHTML, /class="mini-panel expanded"/);
  await click({ dataset: { action: 'mini-expand' } });
  assert.doesNotMatch(app.innerHTML, /class="mini-panel expanded"/);
  await handlers.input({ target: { id: 'chat-search', value: 'Анна', selectionStart: 4, matches() { return false; } } });
  assert.match(app.innerHTML, /Поиск чата или сотрудника/);
  assert.match(app.innerHTML, /Анна Петрова/);
  await click({ dataset: { action: 'chat-filter', value: 'unread' } });
  assert.match(app.innerHTML, /Непрочитанных диалогов нет/);
  await click({ dataset: { action: 'chat-filter', value: 'all' } });
  await click({ dataset: { nav: 'tasks' } }, 'nav');
  assert.doesNotMatch(app.innerHTML, /class="mini-panel /);
  await click({ dataset: { action: 'mini-chat' } });
  await click({ dataset: { action: 'mini-chat' } });
  assert.doesNotMatch(app.innerHTML, /class="mini-panel /);
  assert.match(app.innerHTML, /class="mini-launch " data-action="mini-chat" aria-label="Открыть чат/);

  await click({ dataset: { action: 'review-open', id: 'a3' } });
  await click({ dataset: { action: 'record', target: 'modal' } });
  await click({ dataset: { action: 'record', target: 'modal' } });
  nodes['review-form'] = { dataset: { id: 'a3' }, fields: { note: '' } };
  await click({ dataset: { action: 'review-decide', decision: 'revision' } });
  const saved = JSON.parse(store.get('fshk-demo'));
  assert.equal(saved.assignments.find(a => a.id === 'a3').status, 'revision');
  assert.ok(saved.attachments.some(a => a.context === 'feedback' && a.assignment_id === 'a3' && a.mime_type === 'audio/webm'));
  await click({ dataset: { action: 'review-open', id: 'a3' } });
  assert.match(app.innerHTML, /Предыдущий комментарий/);
  assert.match(app.innerHTML, /data-voice-player=/);

  await click({ dataset: { action: 'create-task' } });
  await click({ dataset: { action: 'record', target: 'modal' } });
  await click({ dataset: { action: 'close-modal' } });
  await delay(5);
  assert.equal(JSON.parse(store.get('fshk-demo')).attachments.length, saved.attachments.length);
  await click({ dataset: { nav: 'people' } }, 'nav');
  assert.match(app.innerHTML, /data-action="bulk-reset-open"/);
  const directorBefore = JSON.parse(store.get('fshk-demo')).profiles.find(p => p.role === 'director');
  await click({ dataset: { action: 'bulk-reset-open' } });
  assert.match(app.innerHTML, /директора не затрагивает/);
  await handlers.submit({target:{id:'bulk-reset-form',dataset:{},fields:{password:'another-private-password',confirmation:'another-private-password',acknowledge:'yes'}},preventDefault(){}});
  const after = JSON.parse(store.get('fshk-demo')).profiles.find(p => p.role === 'director');
  assert.deepEqual(after, directorBefore);
  assert.ok(app.innerHTML.includes('Демо: реальные пароли в Supabase не менялись'), lastToast || app.innerHTML.slice(-1600));
  await handlers.change({ target: { id: 'demo-role', value: 'd2' } });
  await click({ dataset: { nav: 'people' } }, 'nav');
  assert.doesNotMatch(app.innerHTML, /data-action="bulk-reset-open"/);
  await click({ dataset: { action: 'bulk-reset-open' } });
  assert.doesNotMatch(app.innerHTML, /id="bulk-reset-form"/);
  console.log('PASS: месяцы, графики, очередь проверки, Word/Excel, версии, чат, запись и голосовая доработка');
})().catch(error => { console.error(error); process.exitCode = 1; });
