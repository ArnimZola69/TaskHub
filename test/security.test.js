'use strict';
// Endpoint security tests. Run: npm test
// Each test name says what an attacker / wrong user tries and what must happen.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'kaam-test-'));
process.env.COOKIE_SECURE = '0';
delete process.env.ANTHROPIC_API_KEY;

const { db } = require('../server/db');
const { hashSecret } = require('../server/auth');
const { start, server } = require('../server/index');
const { routes } = require('../server/api');

let base;
const H = { 'X-Kaam': '1', 'Content-Type': 'application/json' };
async function call(method, url, { body, cookie, headers = H, raw } = {}) {
  const res = await fetch(base + url, {
    method, headers: { ...headers, ...(cookie ? { Cookie: cookie } : {}) },
    body: raw !== undefined ? raw : body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null; try { json = JSON.parse(text); } catch {}
  return { status: res.status, json, text, headers: res.headers };
}
async function login(body) {
  const r = await call('POST', '/api/login', { body });
  assert.strictEqual(r.status, 200, JSON.stringify(r.json));
  return r.headers.get('set-cookie').split(';')[0];
}

let admin, ram, shyam, ramId, shyamId, taskId;
test.before(async () => {
  db.prepare("INSERT INTO users (name, role, username, phone, is_owner, secret_hash, created_at) VALUES ('boss','admin','boss','9000000001',1,?,?)").run(hashSecret('correct-horse-1'), Date.now());
  await start(0, '127.0.0.1');
  base = `http://127.0.0.1:${server.address().port}`;
  admin = await login({ phone: '9000000001', password: 'correct-horse-1' });
  ramId = (await call('POST', '/api/staff', { cookie: admin, body: { name: 'Ram', phone: '9000000011', pin: '482916' } })).json.id;
  shyamId = (await call('POST', '/api/staff', { cookie: admin, body: { name: 'Shyam', phone: '9000000012', pin: '735204' } })).json.id;
  ram = await login({ phone: '9000000011', pin: '482916' });
  shyam = await login({ phone: '9000000012', pin: '735204' });
  const t = await call('POST', '/api/tasks', { cookie: admin, body: { staffId: ramId, textEn: 'Clean floor', textHi: 'Floor saaf karo', icon: '🧹', dueAt: Date.now() + 3600e3 } });
  assert.strictEqual(t.status, 201);
  taskId = t.json.id;
});
test.after(() => { server.close(); server.closeAllConnections(); setTimeout(() => process.exit(0), 50); });

test('every non-public endpoint rejects requests with no login (401)', async () => {
  for (const r of routes.filter((x) => x.access !== 'public')) {
    const url = r.pattern.source.replace(/\\\//g, '/').replace('(\\d+)', String(taskId)).replace(/^\^|\$$/g, '');
    const res = await call(r.method, url, r.method === 'GET' ? {} : { body: {} });
    assert.strictEqual(res.status, 401, `${r.method} ${url}`);
  }
});

test('every admin endpoint rejects a staff login (403)', async () => {
  for (const r of routes.filter((x) => x.access === 'admin')) {
    const url = r.pattern.source.replace(/\\\//g, '/').replace('(\\d+)', String(taskId)).replace(/^\^|\$$/g, '');
    const res = await call(r.method, url, r.method === 'GET' ? { cookie: ram } : { cookie: ram, body: {} });
    assert.strictEqual(res.status, 403, `${r.method} ${url}`);
  }
});

test('state-changing calls without the X-Kaam header are blocked (CSRF)', async () => {
  const r = await call('PATCH', `/api/tasks/${taskId}`, { cookie: ram, headers: { 'Content-Type': 'application/json' }, body: { status: 'done' } });
  assert.strictEqual(r.status, 403);
});

test('cross-site Origin is blocked even with the header', async () => {
  const r = await call('POST', '/api/logout', { cookie: ram, headers: { ...H, Origin: 'https://evil.example' } });
  assert.strictEqual(r.status, 403);
});

test('staff sees only own tasks and never the English admin text', async () => {
  const r = await call('GET', '/api/tasks', { cookie: ram });
  assert.strictEqual(r.json.tasks.length, 1);
  assert.strictEqual(r.json.tasks[0].textEn, undefined);
  const s = await call('GET', '/api/tasks', { cookie: shyam });
  assert.strictEqual(s.json.tasks.length, 0);
});

test('staff cannot change or hear another staff member\'s task (404)', async () => {
  assert.strictEqual((await call('PATCH', `/api/tasks/${taskId}`, { cookie: shyam, body: { status: 'done' } })).status, 404);
  assert.strictEqual((await call('GET', `/api/tasks/${taskId}/audio`, { cookie: shyam })).status, 404);
});

test('staff can only change status, nothing else', async () => {
  assert.strictEqual((await call('PATCH', `/api/tasks/${taskId}`, { cookie: ram, body: { textHi: 'hacked' } })).status, 403);
  assert.strictEqual((await call('PATCH', `/api/tasks/${taskId}`, { cookie: ram, body: { status: 'done', dueAt: 1 } })).status, 403);
  assert.strictEqual((await call('PATCH', `/api/tasks/${taskId}`, { cookie: ram, body: { status: 'todo' } })).status, 400);
  assert.strictEqual((await call('PATCH', `/api/tasks/${taskId}`, { cookie: ram, body: { status: 'doing' } })).status, 200);
});

test('bad input is rejected (400/415)', async () => {
  const bad = [
    { staffId: 'x', textEn: 'a', textHi: 'a', icon: '🧹', dueAt: Date.now() },
    { staffId: ramId, textEn: '', textHi: 'a', icon: '🧹', dueAt: Date.now() },
    { staffId: ramId, textEn: 'a'.repeat(501), textHi: 'a', icon: '🧹', dueAt: Date.now() },
    { staffId: ramId, textEn: 'a', textHi: 'a', icon: '<script>', dueAt: Date.now() },
    { staffId: ramId, textEn: 'a', textHi: 'a', icon: '🧹', dueAt: 'tomorrow' },
    { staffId: 99999, textEn: 'a', textHi: 'a', icon: '🧹', dueAt: Date.now() },
  ];
  for (const b of bad) assert.strictEqual((await call('POST', '/api/tasks', { cookie: admin, body: b })).status, 400, JSON.stringify(b));
  assert.strictEqual((await call('POST', '/api/tasks', { cookie: admin, raw: 'not json' })).status, 400);
  assert.strictEqual((await call('POST', '/api/tasks', { cookie: admin, headers: { 'X-Kaam': '1', 'Content-Type': 'text/plain' }, raw: '{}' })).status, 415);
  assert.strictEqual((await call('POST', '/api/staff', { cookie: admin, body: { name: 'X', phone: '9000000099', pin: '12' } })).status, 400);
  assert.strictEqual((await call('POST', '/api/staff', { cookie: admin, body: { name: 'X', phone: '9000000099', pin: '4829' } })).status, 400, 'new PINs need 6 digits');
  assert.strictEqual((await call('POST', '/api/staff', { cookie: admin, body: { name: 'X', phone: '9000000099', pin: '123456' } })).status, 400, 'easy PIN refused');
  assert.strictEqual((await call('POST', '/api/staff', { cookie: admin, body: { name: 'X', phone: '12345', pin: '482916' } })).status, 400, 'bad phone');
  assert.strictEqual((await call('POST', '/api/staff', { cookie: admin, body: { name: 'X', phone: '9000000011', pin: '482916' } })).status, 409, 'phone already used');
});

test('SQL injection text is stored as plain text', async () => {
  const evil = "x'); DROP TABLE tasks; --";
  const r = await call('POST', '/api/tasks', { cookie: admin, body: { staffId: ramId, textEn: evil, textHi: evil, icon: '📋', dueAt: Date.now() + 1e6 } });
  assert.strictEqual(r.status, 201);
  assert.strictEqual(r.json.textHi, evil);
  assert.ok(db.prepare('SELECT COUNT(*) n FROM tasks').get().n >= 2);
});

test('oversized JSON body is refused (413)', async () => {
  const r = await call('POST', '/api/translate', { cookie: admin, raw: JSON.stringify({ text: 'a'.repeat(20000) }) });
  assert.strictEqual(r.status, 413);
});

test('audio upload: wrong type, fake bytes and huge files are refused; real file works for owner only', async () => {
  const h = (type) => ({ 'X-Kaam': '1', 'Content-Type': type, Cookie: admin });
  assert.strictEqual((await call('POST', `/api/tasks/${taskId}/audio`, { headers: h('text/html'), raw: '<script>' })).status, 415);
  assert.strictEqual((await call('POST', `/api/tasks/${taskId}/audio`, { headers: h('audio/webm'), raw: Buffer.alloc(500, 65) })).status, 400);
  assert.strictEqual((await call('POST', `/api/tasks/${taskId}/audio`, { headers: h('audio/webm'), raw: Buffer.alloc(4 * 1024 * 1024) })).status, 413);
  const webm = Buffer.concat([Buffer.from([0x1a, 0x45, 0xdf, 0xa3]), Buffer.alloc(500)]);
  assert.strictEqual((await call('POST', `/api/tasks/${taskId}/audio`, { headers: h('audio/webm;codecs=opus'), raw: webm })).status, 200);
  const got = await call('GET', `/api/tasks/${taskId}/audio`, { cookie: ram });
  assert.strictEqual(got.status, 200);
  assert.strictEqual(got.headers.get('content-type'), 'audio/webm');
  assert.strictEqual(got.headers.get('x-content-type-options'), 'nosniff');
});

test('wrong PIN 5 times locks the account for this device (429)', async () => {
  for (let i = 0; i < 5; i++) assert.strictEqual((await call('POST', '/api/login', { body: { phone: '9000000012', pin: '000000' } })).status, 401);
  assert.strictEqual((await call('POST', '/api/login', { body: { phone: '9000000012', pin: '735204' } })).status, 429);
});

test('unknown phone number gives the same answer as a wrong password', async () => {
  const a = await call('POST', '/api/login', { body: { phone: '9876501234', password: 'x' } });
  const b = await call('POST', '/api/login', { body: { phone: '9000000001', password: 'wrong' } });
  assert.strictEqual(a.status, 401); assert.deepStrictEqual(a.json, b.json);
});

test('turning a staff member off logs them out immediately', async () => {
  const id = (await call('POST', '/api/staff', { cookie: admin, body: { name: 'Temp', phone: '9000000013', pin: '590317' } })).json.id;
  const c = await login({ phone: '9000000013', pin: '590317' });
  assert.strictEqual((await call('GET', '/api/me', { cookie: c })).status, 200);
  await call('PATCH', `/api/staff/${id}`, { cookie: admin, body: { active: false } });
  assert.strictEqual((await call('GET', '/api/me', { cookie: c })).status, 401);
  assert.strictEqual((await call('POST', '/api/login', { body: { phone: '9000000013', pin: '590317' } })).status, 401);
});

test('logout really ends the session', async () => {
  const c = await login({ phone: '9000000001', password: 'correct-horse-1' });
  await call('POST', '/api/logout', { cookie: c });
  assert.strictEqual((await call('GET', '/api/me', { cookie: c })).status, 401);
});

test('session cookie is HttpOnly and SameSite=Strict; token not stored in plain form', async () => {
  const r = await call('POST', '/api/login', { body: { phone: '9000000001', password: 'correct-horse-1' } });
  const sc = r.headers.get('set-cookie');
  assert.match(sc, /HttpOnly/); assert.match(sc, /SameSite=Strict/);
  const token = sc.split(';')[0].split('=')[1];
  assert.strictEqual(db.prepare('SELECT 1 FROM sessions WHERE token_hash = ?').get(token), undefined);
});

test('push subscribe only accepts real browser push services (no internal/unknown hosts)', async () => {
  const keys = { p256dh: 'B'.repeat(87), auth: 'A'.repeat(22) };
  for (const endpoint of ['http://push.example.com/x', 'https://127.0.0.1/x', 'https://localhost/x', 'https://192.168.1.5/x', 'file:///etc/passwd', 'https://evil.example/x', 'https://fcm.googleapis.com.evil.example/x', 'https://fcm.googleapis.com:8443/x'])
    assert.strictEqual((await call('POST', '/api/push/subscribe', { cookie: ram, body: { endpoint, keys } })).status, 400, endpoint);
  assert.strictEqual((await call('POST', '/api/push/subscribe', { cookie: ram, body: { endpoint: 'https://fcm.googleapis.com/fcm/send/abc', keys } })).status, 201);
});

test('static files: only whitelisted files, no path tricks, security headers present', async () => {
  for (const p of ['/../server/db.js', '/%2e%2e/package.json', '/data/kaam.db', '/server/auth.js', '/.env'])
    assert.strictEqual((await call('GET', p)).status, 404, p);
  const r = await call('GET', '/');
  assert.strictEqual(r.status, 200);
  assert.match(r.headers.get('content-security-policy'), /default-src 'self'/);
  assert.strictEqual(r.headers.get('x-frame-options'), 'DENY');
});

test('translate gives simple Hinglish offline and an allowed icon', async () => {
  const r = await call('POST', '/api/translate', { cookie: admin, body: { text: 'Clean the kitchen floor before 5 pm' } });
  assert.strictEqual(r.status, 200);
  assert.strictEqual(r.json.source, 'offline');
  assert.match(r.json.text, /saaf karo/);
  assert.strictEqual(r.json.icon, '🧹');
});

test('errors never leak stack traces', async () => {
  const r = await call('PATCH', '/api/tasks/abc', { cookie: admin, body: {} });
  assert.ok(!/at .*\.js/.test(r.text));
});

test('groups: create, no duplicates, rename, assign staff, delete leaves staff without group', async () => {
  const g = await call('POST', '/api/groups', { cookie: admin, body: { name: 'Kitchen' } });
  assert.strictEqual(g.status, 201);
  assert.strictEqual((await call('POST', '/api/groups', { cookie: admin, body: { name: 'kitchen' } })).status, 409);
  assert.strictEqual((await call('POST', '/api/groups', { cookie: admin, body: { name: '' } })).status, 400);
  assert.strictEqual((await call('PATCH', `/api/groups/${g.json.id}`, { cookie: admin, body: { name: 'Rasoi' } })).status, 200);
  assert.strictEqual((await call('PATCH', '/api/groups/99999', { cookie: admin, body: { name: 'X' } })).status, 404);
  // assign
  assert.strictEqual((await call('PATCH', `/api/staff/${ramId}`, { cookie: admin, body: { groupId: 99999 } })).status, 400);
  assert.strictEqual((await call('PATCH', `/api/staff/${ramId}`, { cookie: admin, body: { groupId: g.json.id } })).status, 200);
  const n = await call('POST', '/api/staff', { cookie: admin, body: { name: 'Mohan', phone: '9000000014', pin: '602851', groupId: g.json.id } });
  assert.strictEqual(n.status, 201);
  let list = (await call('GET', '/api/staff', { cookie: admin })).json;
  assert.strictEqual(list.groups.find((x) => x.id === g.json.id).name, 'Rasoi');
  assert.strictEqual(list.staff.find((x) => x.id === ramId).groupId, g.json.id);
  // task list tells admin the group, never staff
  assert.ok((await call('GET', '/api/tasks', { cookie: admin })).json.tasks.some((t) => t.groupId === g.json.id));
  assert.ok((await call('GET', '/api/tasks', { cookie: ram })).json.tasks.every((t) => !('groupId' in t)));
  // delete
  assert.strictEqual((await call('DELETE', `/api/groups/${g.json.id}`, { cookie: admin })).status, 200);
  list = (await call('GET', '/api/staff', { cookie: admin })).json;
  assert.strictEqual(list.staff.find((x) => x.id === ramId).groupId, null);
  assert.ok(list.staff.find((x) => x.id === ramId), 'staff is not deleted with the group');
});

test('admin password change: needs current password, min 10, logs out other devices, lockout', async () => {
  db.prepare("INSERT INTO users (name, role, username, phone, secret_hash, created_at) VALUES ('boss2','admin','boss2','9000000002',?,?)").run(hashSecret('first-password-1'), Date.now());
  const phone = await login({ phone: '9000000002', password: 'first-password-1' });
  const laptop = await login({ phone: '9000000002', password: 'first-password-1' });
  assert.strictEqual((await call('POST', '/api/account/password', { cookie: phone, body: { current: 'wrong', next: 'second-password-2' } })).status, 403);
  assert.strictEqual((await call('POST', '/api/account/password', { cookie: phone, body: { current: 'first-password-1', next: 'short' } })).status, 400);
  const ok = await call('POST', '/api/account/password', { cookie: phone, body: { current: 'first-password-1', next: 'second-password-2' } });
  assert.strictEqual(ok.status, 200);
  const phoneNew = ok.headers.get('set-cookie').split(';')[0];
  assert.strictEqual((await call('GET', '/api/me', { cookie: phoneNew })).status, 200, 'this device stays logged in');
  assert.strictEqual((await call('GET', '/api/me', { cookie: laptop })).status, 401, 'other devices logged out');
  assert.strictEqual((await call('POST', '/api/login', { body: { phone: '9000000002', password: 'first-password-1' } })).status, 401);
  assert.strictEqual((await call('POST', '/api/login', { body: { phone: '9000000002', password: 'second-password-2' } })).status, 200);
  for (let i = 0; i < 5; i++) await call('POST', '/api/account/password', { cookie: phoneNew, body: { current: 'nope', next: 'third-password-3' } });
  assert.strictEqual((await call('POST', '/api/account/password', { cookie: phoneNew, body: { current: 'second-password-2', next: 'third-password-3' } })).status, 429);
});

test('/api/me tells an admin when the default password is still used; staff never see it', async () => {
  db.prepare("INSERT INTO users (name, role, username, secret_hash, created_at) VALUES ('Keshav','admin','keshav',?,?)").run(hashSecret('Keshav'), Date.now());
  const k = await login({ username: 'Keshav', password: 'Keshav' });
  assert.strictEqual((await call('GET', '/api/me', { cookie: k })).json.defaultPassword, true);
  assert.strictEqual((await call('GET', '/api/me', { cookie: admin })).json.defaultPassword, false);
  assert.strictEqual((await call('GET', '/api/me', { cookie: ram })).json.defaultPassword, undefined);
});

test('groups keep the order the owner sets (move up / down)', async () => {
  const ids = [];
  for (const name of ['Alpha', 'Beta', 'Gamma']) ids.push((await call('POST', '/api/groups', { cookie: admin, body: { name } })).json.id);
  const order = async () => (await call('GET', '/api/staff', { cookie: admin })).json.groups.map((g) => g.name).filter((n) => ['Alpha', 'Beta', 'Gamma'].includes(n));
  assert.deepStrictEqual(await order(), ['Alpha', 'Beta', 'Gamma'], 'new groups go last, in creation order');
  assert.strictEqual((await call('PATCH', `/api/groups/${ids[2]}`, { cookie: admin, body: { move: 'up' } })).status, 200);
  assert.deepStrictEqual(await order(), ['Alpha', 'Gamma', 'Beta']);
  assert.strictEqual((await call('PATCH', `/api/groups/${ids[0]}`, { cookie: admin, body: { move: 'up' } })).status, 200, 'top group moving up is a no-op');
  assert.deepStrictEqual(await order(), ['Alpha', 'Gamma', 'Beta']);
  assert.strictEqual((await call('PATCH', `/api/groups/${ids[0]}`, { cookie: admin, body: { move: 'sideways' } })).status, 400);
  assert.strictEqual((await call('PATCH', `/api/groups/${ids[0]}`, { cookie: admin, body: {} })).status, 400);
  assert.strictEqual((await call('PATCH', `/api/groups/${ids[0]}`, { cookie: ram, body: { move: 'down' } })).status, 403);
});
