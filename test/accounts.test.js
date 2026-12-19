'use strict';
// Phone login, forced first-login setup, and main-admin (owner) control of admins.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'kaam-accounts-test-'));
process.env.COOKIE_SECURE = '0';

const { db } = require('../server/db');
const { hashSecret } = require('../server/auth');
const { start, server } = require('../server/index');

let base;
const H = { 'X-Kaam': '1', 'Content-Type': 'application/json' };
async function call(method, url, { body, cookie } = {}) {
  const res = await fetch(base + url, { method, headers: { ...H, ...(cookie ? { Cookie: cookie } : {}) }, body: body !== undefined ? JSON.stringify(body) : undefined });
  let json = null; try { json = await res.json(); } catch {}
  return { status: res.status, json, cookie: (res.headers.get('set-cookie') || '').split(';')[0] };
}

let owner; // cookie of the main admin after setup
test.before(async () => { await start(0, '127.0.0.1'); base = `http://127.0.0.1:${server.address().port}`; });
test.after(() => { server.close(); server.closeAllConnections(); setTimeout(() => process.exit(0), 50); });

test('first login of the default admin: everything blocked until phone + new password are set', async () => {
  const r = await call('POST', '/api/login', { body: { username: 'Keshav', password: 'Keshav' } });
  assert.strictEqual(r.status, 200);
  let c = r.cookie;
  const me = (await call('GET', '/api/me', { cookie: c })).json;
  assert.strictEqual(me.needsSetup, true); assert.strictEqual(me.mustChange, true); assert.strictEqual(me.isOwner, true);
  for (const [m, u] of [['GET', '/api/tasks'], ['GET', '/api/staff'], ['GET', '/api/admins'], ['POST', '/api/groups']])
    assert.strictEqual((await call(m, u, { cookie: c, body: m === 'GET' ? undefined : { name: 'X' } })).status, 403, `${m} ${u} blocked during setup`);
  // phone: wrong current password refused, then set (any common format is accepted)
  assert.strictEqual((await call('POST', '/api/account/phone', { cookie: c, body: { current: 'nope', phone: '9811111111' } })).status, 403);
  assert.strictEqual((await call('POST', '/api/account/phone', { cookie: c, body: { current: 'Keshav', phone: '+91 98111-11111' } })).status, 200);
  assert.strictEqual((await call('GET', '/api/tasks', { cookie: c })).status, 403, 'still blocked: password must be changed');
  const pw = await call('POST', '/api/account/password', { cookie: c, body: { current: 'Keshav', next: 'owner-strong-pass-1' } });
  assert.strictEqual(pw.status, 200); c = pw.cookie;
  assert.strictEqual((await call('GET', '/api/tasks', { cookie: c })).status, 200, 'unblocked after setup');
  // from now on: phone login only
  assert.strictEqual((await call('POST', '/api/login', { body: { username: 'Keshav', password: 'owner-strong-pass-1' } })).status, 401, 'username login stops once a phone is set');
  const byPhone = await call('POST', '/api/login', { body: { phone: '9811111111', password: 'owner-strong-pass-1' } });
  assert.strictEqual(byPhone.status, 200);
  owner = byPhone.cookie;
});

test('main admin creates an admin who must set their own password at first login', async () => {
  assert.strictEqual((await call('POST', '/api/admins', { cookie: owner, body: { name: 'Manager', phone: '9811111111', password: 'temp-pass-123' } })).status, 409, 'phone in use');
  assert.strictEqual((await call('POST', '/api/admins', { cookie: owner, body: { name: 'Manager', phone: '9822222222', password: 'short' } })).status, 400);
  const r = await call('POST', '/api/admins', { cookie: owner, body: { name: 'Manager', phone: '9822222222', password: 'temp-pass-123' } });
  assert.strictEqual(r.status, 201);
  let m = (await call('POST', '/api/login', { body: { phone: '9822222222', password: 'temp-pass-123' } })).cookie;
  const me = (await call('GET', '/api/me', { cookie: m })).json;
  assert.strictEqual(me.needsSetup, true); assert.strictEqual(me.isOwner, false);
  assert.strictEqual((await call('GET', '/api/tasks', { cookie: m })).status, 403);
  m = (await call('POST', '/api/account/password', { cookie: m, body: { current: 'temp-pass-123', next: 'manager-own-pass-1' } })).cookie;
  assert.strictEqual((await call('GET', '/api/tasks', { cookie: m })).status, 200);
  // a normal admin can not manage admins
  assert.strictEqual((await call('GET', '/api/admins', { cookie: m })).status, 403);
  assert.strictEqual((await call('POST', '/api/admins', { cookie: m, body: { name: 'X', phone: '9833333333', password: 'temp-pass-123' } })).status, 403);
  assert.strictEqual((await call('PATCH', `/api/admins/${r.json.id}`, { cookie: m, body: { active: false } })).status, 403);
  // owner sees the list (no password hashes)
  const list = (await call('GET', '/api/admins', { cookie: owner })).json;
  assert.strictEqual(list.length, 2);
  assert.ok(list.every((a) => !('secret_hash' in a)));
});

test('main admin can reset or switch off another admin, never themselves', async () => {
  const list = (await call('GET', '/api/admins', { cookie: owner })).json;
  const ownerId = list.find((a) => a.isOwner).id; const mgr = list.find((a) => !a.isOwner);
  assert.strictEqual((await call('PATCH', `/api/admins/${ownerId}`, { cookie: owner, body: { active: false } })).status, 403);
  let m = (await call('POST', '/api/login', { body: { phone: '9822222222', password: 'manager-own-pass-1' } })).cookie;
  // reset password -> logged out, must change again
  assert.strictEqual((await call('PATCH', `/api/admins/${mgr.id}`, { cookie: owner, body: { password: 'new-temp-pass-9' } })).status, 200);
  assert.strictEqual((await call('GET', '/api/me', { cookie: m })).status, 401);
  m = (await call('POST', '/api/login', { body: { phone: '9822222222', password: 'new-temp-pass-9' } })).cookie;
  assert.strictEqual((await call('GET', '/api/me', { cookie: m })).json.needsSetup, true);
  // switch off -> logged out and can not log in
  assert.strictEqual((await call('PATCH', `/api/admins/${mgr.id}`, { cookie: owner, body: { active: false } })).status, 200);
  assert.strictEqual((await call('GET', '/api/me', { cookie: m })).status, 401);
  assert.strictEqual((await call('POST', '/api/login', { body: { phone: '9822222222', password: 'new-temp-pass-9' } })).status, 401);
  assert.strictEqual((await call('PATCH', `/api/admins/${mgr.id}`, { cookie: owner, body: {} })).status, 400);
});

test('staff log in with phone + PIN; old 4-digit PINs keep working; phone formats normalised', async () => {
  // a staff member from before this update: 4-digit PIN, phone added later by the admin
  const id = Number(db.prepare("INSERT INTO users (name, role, secret_hash, created_at) VALUES ('Old', 'staff', ?, ?)").run(hashSecret('4321'), Date.now()).lastInsertRowid);
  assert.strictEqual((await call('PATCH', `/api/staff/${id}`, { cookie: owner, body: { phone: '098440 12345' } })).status, 200);
  assert.strictEqual((await call('POST', '/api/login', { body: { phone: '9844012345', pin: '4321' } })).status, 200);
  assert.strictEqual((await call('POST', '/api/login', { body: { phone: '+919844012345', pin: '4321' } })).status, 200);
  assert.strictEqual((await call('POST', '/api/login', { body: { phone: '9844012345', pin: '9999' } })).status, 401);
  // a staff phone can not be used to log in as admin, and vice versa
  assert.strictEqual((await call('POST', '/api/login', { body: { phone: '9844012345', password: '4321' } })).status, 401);
  assert.strictEqual((await call('POST', '/api/login', { body: { phone: '9811111111', pin: '4321' } })).status, 401);
});
