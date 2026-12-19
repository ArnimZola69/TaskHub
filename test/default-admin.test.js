'use strict';
// Default admin (Keshav / Keshav): created only when no admin exists, never reset.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'kaam-admin-test-'));
process.env.COOKIE_SECURE = '0';
delete process.env.KAAM_ADMIN_USER; delete process.env.KAAM_ADMIN_PASSWORD;

const { db } = require('../server/db');
const { hashSecret } = require('../server/auth');
const setup = require('../server/setup');
const { start, server } = require('../server/index');
const { routes } = require('../server/api');

let base;
const H = { 'X-Kaam': '1', 'Content-Type': 'application/json' };
const login = (username, password) => fetch(base + '/api/login', { method: 'POST', headers: H, body: JSON.stringify({ username, password }) });

test.before(async () => { await start(0, '127.0.0.1'); base = `http://127.0.0.1:${server.address().port}`; });
test.after(() => { server.close(); server.closeAllConnections(); setTimeout(() => process.exit(0), 50); });

test('fresh start creates exactly one admin: Keshav / Keshav', async () => {
  assert.strictEqual(db.prepare("SELECT COUNT(*) n FROM users WHERE role = 'admin'").get().n, 1);
  const r = await login('Keshav', 'Keshav');
  assert.strictEqual(r.status, 200);
  assert.strictEqual((await r.json()).role, 'admin');
  assert.strictEqual((await login('keshav', 'Keshav')).status, 200, 'username is not case-sensitive');
});

test('password is case-sensitive and wrong passwords fail', async () => {
  assert.strictEqual((await login('Keshav', 'keshav')).status, 401);
  assert.strictEqual((await login('Keshav', 'wrong')).status, 401);
});

test('restart never re-creates or resets the admin once it exists', () => {
  db.prepare("UPDATE users SET secret_hash = ? WHERE username = 'keshav'").run(hashSecret('a-new-strong-password'));
  assert.strictEqual(setup.ensureDefaultAdmin(), false);
  assert.strictEqual(setup.usingDefaultPassword(), false);
  assert.strictEqual(db.prepare("SELECT COUNT(*) n FROM users WHERE role = 'admin'").get().n, 1);
});

test('the old first-time setup endpoint is gone', async () => {
  assert.ok(!routes.some((r) => r.pattern.test('/api/setup')));
  const r = await fetch(base + '/api/setup', { method: 'POST', headers: H, body: '{}' });
  assert.strictEqual(r.status, 404);
});

test('the public staff-name list is gone (names are no longer shown before login)', async () => {
  assert.strictEqual((await fetch(base + '/api/login-staff')).status, 404);
});

test('default admin is the main admin and must finish setup first', async () => {
  const r = await login('Keshav', 'a-new-strong-password'); // changed by the test above
  const cookie = r.headers.get('set-cookie').split(';')[0];
  const me = await (await fetch(base + '/api/me', { headers: { Cookie: cookie } })).json();
  assert.strictEqual(me.isOwner, true);
  assert.strictEqual(me.needsSetup, true);
});
