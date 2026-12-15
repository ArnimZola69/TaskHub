'use strict';
// First-time setup (POST /api/setup) security tests. Fresh database with NO admin.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'kaam-setup-test-'));
process.env.COOKIE_SECURE = '0';
process.env.TRUST_PROXY = '1'; // lets one test act as a different device

const { start, server } = require('../server/index');
const setup = require('../server/setup');

let base;
const H = { 'X-Kaam': '1', 'Content-Type': 'application/json' };
async function call(method, url, { body, headers = H } = {}) {
  const res = await fetch(base + url, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
  let json = null; try { json = await res.json(); } catch {}
  return { status: res.status, json, headers: res.headers };
}
const good = () => ({ code: setup.currentCode(), username: 'Owner', password: 'long-password-1' });

test.before(async () => { await start(0, '127.0.0.1'); base = `http://127.0.0.1:${server.address().port}`; });
test.after(() => { server.close(); server.closeAllConnections(); setTimeout(() => process.exit(0), 50); });

test('login page is told setup is needed while no admin exists', async () => {
  const r = await call('GET', '/api/login-staff');
  assert.strictEqual(r.json.setupNeeded, true);
  assert.deepStrictEqual(r.json.staff, []);
  assert.match(setup.currentCode(), /^[A-Z2-9]{10}$/);
});

test('setup without the X-Kaam header is blocked (CSRF)', async () => {
  assert.strictEqual((await call('POST', '/api/setup', { headers: { 'Content-Type': 'application/json' }, body: good() })).status, 403);
});

test('wrong setup code is refused (403)', async () => {
  assert.strictEqual((await call('POST', '/api/setup', { body: { ...good(), code: 'AAAAAAAAAA' } })).status, 403);
  assert.strictEqual((await call('POST', '/api/setup', { body: { ...good(), code: '' } })).status, 403);
});

test('5 wrong codes lock that device for 15 minutes, even with the right code (429)', async () => {
  const h = { ...H, 'X-Forwarded-For': '203.0.113.9' };
  for (let i = 0; i < 5; i++) assert.strictEqual((await call('POST', '/api/setup', { headers: h, body: { ...good(), code: 'WRONGCODE2' } })).status, 403);
  assert.strictEqual((await call('POST', '/api/setup', { headers: h, body: good() })).status, 429);
});

test('weak password or bad username is refused (400)', async () => {
  assert.strictEqual((await call('POST', '/api/setup', { body: { ...good(), password: 'short' } })).status, 400);
  assert.strictEqual((await call('POST', '/api/setup', { body: { ...good(), username: 'a b<script>' } })).status, 400);
});

test('right code creates the admin and logs them in; code works with dash and lowercase', async () => {
  const c = setup.currentCode();
  const r = await call('POST', '/api/setup', { body: { ...good(), code: `${c.slice(0, 5)}-${c.slice(5)}`.toLowerCase() } });
  assert.strictEqual(r.status, 201);
  assert.strictEqual(r.json.role, 'admin');
  const cookie = r.headers.get('set-cookie').split(';')[0];
  const me = await call('GET', '/api/me', { headers: { Cookie: cookie } });
  assert.strictEqual(me.json.role, 'admin');
  const login = await call('POST', '/api/login', { body: { username: 'owner', password: 'long-password-1' } });
  assert.strictEqual(login.status, 200);
});

test('after setup, the code is gone and setup can never run again (409)', async () => {
  assert.strictEqual(setup.currentCode(), null);
  assert.strictEqual((await call('POST', '/api/setup', { body: { code: 'ANYTHING12', username: 'hacker', password: 'long-password-2' } })).status, 409);
  assert.strictEqual((await call('GET', '/api/login-staff')).json.setupNeeded, false);
});
