/* Server-side authorization and director exclusion: node tests/manage-user-bulk.cjs */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const { stripTypeScriptTypes } = require('node:module');

const ids = Array.from({ length: 15 }, (_, index) => `00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`);
const profiles = [
  { id: ids[0], login: 'director@example.test', role: 'director', active: true },
  { id: ids[1], login: 'other-director@example.test', role: 'director' },
  { id: ids[2], login: 'staff@example.test', role: 'staff' },
  { id: ids[3], login: 'no-role@example.test', role: null },
  { id: ids[4], login: 'teacher@example.test', role: 'teacher' },
  ...ids.slice(5).map((id, i) => ({ id, login: `employee${i}@example.test`, role: 'staff' })),
];
const updates = [];
let handler;
let currentAuthId = ids[0];
const json = (body, status = 200) => new Response(JSON.stringify(body), { status });
const fetch = async (address, options = {}) => {
  const target = new URL(address);
  if (target.pathname === '/auth/v1/user') return json({ id: currentAuthId });
  if (target.pathname === '/rest/v1/profiles') {
    const id = target.searchParams.get('id');
    if (id?.startsWith('eq.')) return json(profiles.filter(p => p.id === id.slice(3)));
    const start = id?.startsWith('gt.') ? id.slice(3) : '';
    return json(profiles.filter(p => p.id > start).slice(0, Number(target.searchParams.get('limit'))));
  }
  if (target.pathname.startsWith('/auth/v1/admin/users/')) {
    updates.push({ id: target.pathname.split('/').at(-1), password: JSON.parse(options.body).password });
    if (target.pathname.endsWith(ids[4])) return json({ message: 'Password rejected' }, 422);
    return json({ id: target.pathname.split('/').at(-1) });
  }
  throw new Error(`Unexpected endpoint: ${target.pathname}`);
};
const source = fs.readFileSync(path.join(__dirname, '..', 'supabase/functions/manage-user/index.ts'), 'utf8');
vm.runInNewContext(stripTypeScriptTypes(source), {
  Deno: { env: { get: name => name === 'SUPABASE_URL' ? 'https://example.test' : 'server-secret' }, serve: fn => { handler = fn; } },
  crypto, fetch, Response, URL, Uint8Array, encodeURIComponent,
});
const call = body => handler(new Request('https://function.test', {
  method: 'POST', headers: { Authorization: 'Bearer valid-director-session' }, body: JSON.stringify(body),
}));
(async () => {
  currentAuthId = ids[2];
  const forbidden = await call({ action: 'bulk-reset-passwords', password: 'private-test-password', confirm: 'RESET_NON_DIRECTORS' });
  assert.equal(forbidden.status, 403);
  assert.equal(updates.length, 0);
  currentAuthId = ids[0];
  const denied = await call({ action: 'bulk-reset-passwords', password: 'private-test-password' });
  assert.equal(denied.status, 400);
  assert.equal(updates.length, 0);
  const payload = { action: 'bulk-reset-passwords', password: 'private-test-password', confirm: 'RESET_NON_DIRECTORS' };
  const response = await call(payload);
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(result.updated, 9);
  assert.equal(result.skipped, 2);
  assert.equal(result.failed.length, 1);
  assert.equal(result.done, false);
  const remaining = await (await call({ ...payload, cursor: result.cursor })).json();
  assert.equal(remaining.processed, 3);
  assert.equal(remaining.updated, 3);
  assert.equal(remaining.done, true);
  assert.deepEqual(updates.map(x => x.id), ids.slice(2));
  assert.ok(updates.every(x => x.password === 'private-test-password'));
  assert.doesNotMatch(JSON.stringify(result), /private-test-password/);
  console.log('PASS: массовая смена исключает всех директоров и показывает ошибки отдельных аккаунтов');
})().catch(error => { console.error(error); process.exitCode = 1; });
