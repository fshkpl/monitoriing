/* Режим дизайна: права, черновик, сохранение и перестановка на экране. */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const { webcrypto } = require('node:crypto');

const cache = new Map(), handlers = {}, css = {}, app = { innerHTML: '' };
let latestZone = null;
const document = {
  getElementById(id) { return id === 'app' ? app : null; },
  documentElement: { classList: { toggle() {} }, style: { setProperty(key, value) { css[key] = value; } } },
  addEventListener(type, fn) { handlers[type] = fn; },
  querySelector() { return null; },
  querySelectorAll(selector) {
    if (selector !== '[data-ui-zone]' || !app.innerHTML.includes('data-ui-zone="dashboard-management"')) return [];
    const ids = ['overview', 'activity', 'assignments', 'people'];
    latestZone = { dataset: { uiZone: 'dashboard-management' }, children: ids.map(uiBlock => ({ dataset: { uiBlock } })),
      appendChild(node) { this.children.splice(this.children.indexOf(node), 1); this.children.push(node); } };
    return [latestZone];
  },
  createElement() { return { remove() {}, click() {} }; },
  body: { append() {} }, hidden: false
};
const sandbox = { document, window: { FSHK_CONFIG: {}, confirm: () => true }, Date, Intl, Blob, URL, crypto: webcrypto,
  localStorage: { getItem: key => cache.get(key) || null, setItem: (key, value) => cache.set(key, value), removeItem: key => cache.delete(key) },
  setTimeout: () => 1, clearTimeout() {}, setInterval() {}, clearInterval() {}, console };
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8'), sandbox);
async function click(dataset, nav = false) {
  const node = { dataset };
  await handlers.click({ target: { closest: key => key === (nav ? '[data-nav]' : '[data-action]') ? node : null } });
}
async function change(id, value, field) { await handlers.change({ target: { id, value, dataset: field ? { designField: field } : {} } }); }

(async () => {
  assert.match(app.innerHTML, /data-nav="settings"/);
  assert.doesNotMatch(app.innerHTML.match(/<nav class="nav"[^>]*>([\s\S]*?)<\/nav>/)[1], /data-nav="design"/);
  await click({ nav: 'settings' }, true);
  assert.match(app.innerHTML, /Хранилище Supabase/);
  assert.match(app.innerHTML, /Демонстрационный режим/);
  assert.match(app.innerHTML, /data-nav="design"/);
  await change('storage-plan', 'pro');
  assert.equal(cache.get('fshk-storage-plan'), 'pro');
  await click({ nav: 'design' }, true);
  assert.match(app.innerHTML, /Режим дизайна/);
  assert.match(app.innerHTML, /Настройки → Режим дизайна/);
  assert.match(app.innerHTML.match(/<nav class="nav"[^>]*>([\s\S]*?)<\/nav>/)[1], /data-nav="settings" class="active"/);
  await change('design-scope', 'teacher');
  assert.match(app.innerHTML, /data-ui-zone="dashboard-employee"|Обзор исполнителя/);
  await change('', '#80ffde', 'accent');
  await change('', '19', 'fontSize');
  await change('', '0', 'density');
  await change('design-scope', 'all');
  await click({ action: 'design-move', block: 'overview', step: '1' });
  assert.ok(app.innerHTML.indexOf('data-design-block="activity"') < app.innerHTML.indexOf('data-design-block="overview"'));
  await click({ action: 'design-save' });
  const saved = JSON.parse(cache.get('fshk-demo')).settings.ui_design;
  assert.equal(saved.themes.teacher.fontSize, 19);
  assert.equal(saved.themes.teacher.density, 0);
  assert.match(saved.themes.teacher.accent, /^#[a-f0-9]{6}$/);
  assert.notEqual(saved.themes.teacher.accent, '#80ffde'); // Белый текст должен оставаться читаемым.
  assert.deepEqual(Array.from(saved.layouts.all['dashboard-management']), ['activity', 'overview', 'assignments', 'people']);
  await click({ nav: 'dashboard' }, true);
  assert.deepEqual(latestZone.children.map(node => node.dataset.uiBlock), ['activity', 'overview', 'assignments', 'people']);
  await change('demo-role', 'd4');
  assert.doesNotMatch(app.innerHTML.match(/<nav class="nav"[^>]*>([\s\S]*?)<\/nav>/)[1], /data-nav="settings"/);
  assert.equal(css['--ui-font-size'], '19px');
  assert.equal(css['--ui-card-pad'], '10px');
  await click({ nav: 'design' }, true); // Запрос в обход меню не открывает редактор.
  assert.doesNotMatch(app.innerHTML, /<h2>Режим дизайна<\/h2>/);
  await change('demo-role', 'd1');
  await click({ nav: 'design' }, true);
  await change('design-scope', 'teacher');
  await click({ action: 'design-reset' });
  assert.equal(JSON.parse(cache.get('fshk-demo')).settings.ui_design.themes.teacher.fontSize, 19); // Пока только черновик.
  await click({ action: 'design-cancel' });
  assert.match(app.innerHTML, /value="19"/);
  await click({ nav: 'settings' }, true);
  assert.match(app.innerHTML, /Хранилище Supabase/);
  assert.match(app.innerHTML, /Открыть режим дизайна/);
  console.log('PASS: директорский режим, роли, контраст, сохранение, раскладка, отмена и запрет сотруднику');
})().catch(error => { console.error(error); process.exitCode = 1; });
