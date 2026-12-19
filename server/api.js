'use strict';
// All API endpoints live in this one file so the full list is easy to audit.
// Keep the list short: add an endpoint only for a real, requested need.
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { db, AUDIO_DIR } = require('./db');
const auth = require('./auth');
const sec = require('./security');
const { HttpError } = sec;
const hinglish = require('./hinglish');
const push = require('./push');
const events = require('./events');
const setup = require('./setup');

const AUDIO_MAX = 3 * 1024 * 1024; // ~3 minutes of voice
const COLORS = ['#1e88e5', '#8e24aa', '#00897b', '#f4511e', '#6d4c41', '#3949ab', '#c0ca33', '#d81b60', '#00acc1', '#5e35b1'];
const PUSH_HOSTS = ['fcm.googleapis.com', 'push.services.mozilla.com', 'push.apple.com', 'notify.windows.com'];
const passwordLimiter = sec.makeLimiter({ max: 5, windowMs: 15 * 60e3 });
const translateLimiter = sec.makeLimiter({ max: 30, windowMs: 60e3 });

function json(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Length': Buffer.byteLength(body) });
  res.end(body);
}

const TASK_SELECT = `SELECT t.*, u.name AS staff_name, u.color AS staff_color, u.group_id AS staff_group_id FROM tasks t JOIN users u ON u.id = t.staff_id`;
function taskOut(t, role) {
  const o = {
    id: t.id, staffId: t.staff_id, staffName: t.staff_name, staffColor: t.staff_color,
    textHi: t.text_hi, icon: t.icon, dueAt: t.due_at, status: t.status,
    hasAudio: !!t.audio_file, createdAt: t.created_at, doneAt: t.done_at,
  };
  if (role === 'admin') { o.textEn = t.text_en; o.groupId = t.staff_group_id; }
  return o;
}
function loadTask(id) {
  const t = db.prepare(`${TASK_SELECT} WHERE t.id = ?`).get(id);
  if (!t) throw new HttpError(404, 'Not found');
  return t;
}
// Staff may only touch their own tasks. Same 404 as "missing" so ids can't be probed.
function loadTaskFor(user, id) {
  const t = loadTask(id);
  if (user.role !== 'admin' && t.staff_id !== user.id) throw new HttpError(404, 'Not found');
  return t;
}
// A phone number can belong to only one person (staff or admin).
function phoneFree(ph, exceptId) {
  if (db.prepare('SELECT 1 FROM users WHERE phone = ? AND id != ?').get(ph, exceptId)) throw new HttpError(409, 'Phone number already used');
}
// groupId from a request: null/"" = no group, otherwise must be an existing group.
function groupIdOrNull(v) {
  if (v === null || v === '' || v === undefined) return null;
  const id = sec.intId(v, 'groupId');
  if (!db.prepare('SELECT 1 FROM groups WHERE id = ?').get(id)) throw new HttpError(400, 'groupId invalid');
  return id;
}
function activeStaff(id) {
  const s = db.prepare("SELECT id FROM users WHERE id = ? AND role = 'staff' AND active = 1").get(id);
  if (!s) throw new HttpError(400, 'staffId invalid');
  return s.id;
}
function removeAudioFile(name) {
  if (!name || !/^[a-f0-9]{32}$/.test(name)) return;
  fs.rm(path.join(AUDIO_DIR, name), { force: true }, () => {});
}
// Check the real file bytes, not just the declared type.
function audioLooksValid(buf, mime) {
  const head = buf.subarray(0, 12);
  switch (mime) {
    case 'audio/webm': return head.readUInt32BE(0) === 0x1a45dfa3;
    case 'audio/ogg': return head.toString('ascii', 0, 4) === 'OggS';
    case 'audio/mp4': return head.toString('ascii', 4, 8) === 'ftyp';
    case 'audio/mpeg': return head.toString('ascii', 0, 3) === 'ID3' || (head[0] === 0xff && (head[1] & 0xe0) === 0xe0);
    case 'audio/wav': return head.toString('ascii', 0, 4) === 'RIFF' && head.toString('ascii', 8, 12) === 'WAVE';
    default: return false;
  }
}

const routes = [];
const route = (method, pattern, access, handler, opts = {}) => routes.push({ method, pattern, access, handler, setupOk: !!opts.setupOk });
// access: 'public' | 'user' (any logged-in) | 'admin' | 'owner' (main admin only)
// setupOk: still allowed while an admin must first add a phone / new password.

// ---------- Login ----------
// Login. Staff: phone + PIN. Admin: phone + password. The old username login
// only works for an admin who has not added a phone number yet (first login).
// Every failure gives the same answer, so nobody can find out which numbers exist.
route('POST', /^\/api\/login$/, 'public', async (req, res) => {
  const b = await sec.readJson(req, 2048);
  const ip = sec.clientIp(req);
  let user;
  if (b.pin !== undefined) {
    const ph = sec.phone(b.phone);
    const p = sec.pin(b.pin);
    const row = db.prepare("SELECT * FROM users WHERE phone = ? AND role = 'staff'").get(ph);
    user = auth.attemptLogin(ip, `s:${ph}`, row, p);
  } else if (b.phone !== undefined) {
    const ph = sec.phone(b.phone);
    const password = sec.str(b.password, 'password', 1, 200);
    const row = db.prepare("SELECT * FROM users WHERE phone = ? AND role = 'admin'").get(ph);
    user = auth.attemptLogin(ip, `a:${ph}`, row, password);
  } else {
    const username = sec.str(b.username, 'username', 1, 50).toLowerCase();
    const password = sec.str(b.password, 'password', 1, 200);
    const row = db.prepare("SELECT * FROM users WHERE username = ? AND role = 'admin' AND phone IS NULL").get(username);
    user = auth.attemptLogin(ip, `a:${username}`, row, password);
  }
  auth.createSession(res, user);
  json(res, 200, { id: user.id, name: user.name, role: user.role });
});

route('POST', /^\/api\/logout$/, 'public', (req, res) => {
  auth.destroySession(req, res);
  json(res, 200, { ok: true });
});

route('GET', /^\/api\/me$/, 'user', (req, res, user) => {
  const out = { ...user };
  if (user.role !== 'admin') { delete out.isOwner; delete out.mustChange; delete out.needsSetup; }
  if (user.role === 'admin') {
    // Settings shows a warning while the admin still uses the default password.
    const row = db.prepare('SELECT username, secret_hash FROM users WHERE id = ?').get(user.id);
    out.username = row.username;
    out.defaultPassword = auth.verifySecret(setup.PASSWORD, row.secret_hash);
  }
  json(res, 200, out);
}, { setupOk: true });

// Admin changes own password. Needs the current password; other devices are logged out.
route('POST', /^\/api\/account\/password$/, 'admin', async (req, res, user) => {
  const key = `pw:${user.id}`;
  if (passwordLimiter.blocked(key)) throw new HttpError(429, 'Too many tries. Wait 15 minutes.');
  const b = await sec.readJson(req, 2048);
  const current = sec.str(b.current, 'current', 1, 200);
  const next = sec.str(b.next, 'new password', 10, 200);
  const row = db.prepare('SELECT secret_hash FROM users WHERE id = ?').get(user.id);
  // 403, not 401: the browser app treats 401 as "logged out".
  if (!auth.verifySecret(current, row.secret_hash)) { passwordLimiter.hit(key); throw new HttpError(403, 'Wrong current password'); }
  if (next === current) throw new HttpError(400, 'New password must be different');
  db.prepare('UPDATE users SET secret_hash = ?, must_change = 0 WHERE id = ?').run(auth.hashSecret(next), user.id);
  auth.destroyUserSessions(user.id);
  auth.createSession(res, user); // keep this device logged in
  passwordLimiter.clear(key);
  json(res, 200, { ok: true });
}, { setupOk: true });

// Admin sets / changes own phone number (their login ID). Needs the current password.
route('POST', /^\/api\/account\/phone$/, 'admin', async (req, res, user) => {
  const key = `pw:${user.id}`;
  if (passwordLimiter.blocked(key)) throw new HttpError(429, 'Too many tries. Wait 15 minutes.');
  const b = await sec.readJson(req, 2048);
  const current = sec.str(b.current, 'current', 1, 200);
  const ph = sec.phone(b.phone);
  const row = db.prepare('SELECT secret_hash FROM users WHERE id = ?').get(user.id);
  if (!auth.verifySecret(current, row.secret_hash)) { passwordLimiter.hit(key); throw new HttpError(403, 'Wrong current password'); }
  phoneFree(ph, user.id);
  db.prepare('UPDATE users SET phone = ? WHERE id = ?').run(ph, user.id);
  passwordLimiter.clear(key);
  json(res, 200, { ok: true });
}, { setupOk: true });

// ---------- Admins (main admin only) ----------
route('GET', /^\/api\/admins$/, 'owner', (req, res) => {
  json(res, 200, db.prepare(
    `SELECT id, name, phone, active, is_owner AS isOwner, must_change AS mustChange FROM users
     WHERE role = 'admin' ORDER BY is_owner DESC, active DESC, name`
  ).all().map((a) => ({ ...a, isOwner: !!a.isOwner, mustChange: !!a.mustChange, active: !!a.active })));
});

// New admins get a temporary password and must choose their own at first login.
route('POST', /^\/api\/admins$/, 'owner', async (req, res) => {
  const b = await sec.readJson(req);
  const name = sec.str(b.name, 'name', 1, 40);
  const ph = sec.phone(b.phone);
  const password = sec.str(b.password, 'temporary password', 10, 200);
  phoneFree(ph, 0);
  if (db.prepare("SELECT COUNT(*) n FROM users WHERE role = 'admin'").get().n >= 20) throw new HttpError(400, 'Max 20 admins');
  const r = db.prepare("INSERT INTO users (name, role, phone, secret_hash, must_change, created_at) VALUES (?, 'admin', ?, ?, 1, ?)")
    .run(name, ph, auth.hashSecret(password), Date.now());
  events.emit('admin.created', { adminId: Number(r.lastInsertRowid) });
  json(res, 201, { id: Number(r.lastInsertRowid) });
});

route('PATCH', /^\/api\/admins\/(\d+)$/, 'owner', async (req, res, user, m) => {
  const id = sec.intId(m[1], 'id');
  const row = db.prepare("SELECT id, is_owner FROM users WHERE id = ? AND role = 'admin'").get(id);
  if (!row) throw new HttpError(404, 'Not found');
  if (row.id === user.id || row.is_owner) throw new HttpError(403, 'Change your own account in Settings');
  const b = await sec.readJson(req);
  const changes = {};
  if (b.name !== undefined) { db.prepare('UPDATE users SET name = ? WHERE id = ?').run(sec.str(b.name, 'name', 1, 40), id); changes.name = true; }
  if (b.phone !== undefined) { const ph = sec.phone(b.phone); phoneFree(ph, id); db.prepare('UPDATE users SET phone = ? WHERE id = ?').run(ph, id); changes.phone = true; }
  if (b.password !== undefined) {
    // Reset: temporary password, must change at next login, logged out everywhere.
    db.prepare('UPDATE users SET secret_hash = ?, must_change = 1 WHERE id = ?').run(auth.hashSecret(sec.str(b.password, 'temporary password', 10, 200)), id);
    auth.destroyUserSessions(id); changes.password = true;
  }
  if (b.active !== undefined) {
    if (typeof b.active !== 'boolean') throw new HttpError(400, 'active invalid');
    db.prepare('UPDATE users SET active = ? WHERE id = ?').run(b.active ? 1 : 0, id);
    if (!b.active) { auth.destroyUserSessions(id); db.prepare('DELETE FROM push_subs WHERE user_id = ?').run(id); }
    changes.active = b.active;
  }
  if (!Object.keys(changes).length) throw new HttpError(400, 'Nothing to change');
  events.emit('admin.updated', { adminId: id, changes });
  json(res, 200, { ok: true });
});

// ---------- Groups / sections (admin) ----------
route('POST', /^\/api\/groups$/, 'admin', async (req, res) => {
  const b = await sec.readJson(req);
  const name = sec.str(b.name, 'name', 1, 30);
  if (db.prepare('SELECT 1 FROM groups WHERE name = ?').get(name)) throw new HttpError(409, 'Group already exists');
  if (db.prepare('SELECT COUNT(*) n FROM groups').get().n >= 50) throw new HttpError(400, 'Max 50 groups');
  const count = db.prepare('SELECT COUNT(*) n FROM groups').get().n;
  const pos = db.prepare('SELECT COALESCE(MAX(position), 0) + 1 AS p FROM groups').get().p; // new group goes last
  const r = db.prepare('INSERT INTO groups (name, color, position, created_at) VALUES (?, ?, ?, ?)').run(name, COLORS[(count + 3) % COLORS.length], pos, Date.now());
  events.emit('group.created', { groupId: Number(r.lastInsertRowid) });
  json(res, 201, { id: Number(r.lastInsertRowid) });
});

route('PATCH', /^\/api\/groups\/(\d+)$/, 'admin', async (req, res, user, m) => {
  const id = sec.intId(m[1], 'id');
  if (!db.prepare('SELECT 1 FROM groups WHERE id = ?').get(id)) throw new HttpError(404, 'Not found');
  const b = await sec.readJson(req);
  if (b.name === undefined && b.move === undefined) throw new HttpError(400, 'Nothing to change');
  if (b.name !== undefined) {
    const name = sec.str(b.name, 'name', 1, 30);
    const clash = db.prepare('SELECT id FROM groups WHERE name = ?').get(name);
    if (clash && clash.id !== id) throw new HttpError(409, 'Group already exists');
    db.prepare('UPDATE groups SET name = ? WHERE id = ?').run(name, id);
  }
  if (b.move !== undefined) {
    // Move one step up or down in the order: renumber 1..n, then swap with the neighbour.
    const dir = sec.oneOf(b.move, 'move', ['up', 'down']);
    const ids = db.prepare('SELECT id FROM groups ORDER BY position, id').all().map((g) => g.id);
    const i = ids.indexOf(id); const j = dir === 'up' ? i - 1 : i + 1;
    if (j >= 0 && j < ids.length) {
      [ids[i], ids[j]] = [ids[j], ids[i]];
      db.exec('BEGIN');
      try { ids.forEach((gid, k) => db.prepare('UPDATE groups SET position = ? WHERE id = ?').run(k + 1, gid)); db.exec('COMMIT'); }
      catch (e) { db.exec('ROLLBACK'); throw e; }
    }
  }
  json(res, 200, { ok: true });
});

route('DELETE', /^\/api\/groups\/(\d+)$/, 'admin', (req, res, user, m) => {
  const id = sec.intId(m[1], 'id');
  if (!db.prepare('SELECT 1 FROM groups WHERE id = ?').get(id)) throw new HttpError(404, 'Not found');
  db.prepare('DELETE FROM groups WHERE id = ?').run(id); // staff in it get "no group"
  events.emit('group.deleted', { groupId: id });
  json(res, 200, { ok: true });
});

// ---------- Staff management (admin) ----------
// Staff list plus the groups (sections) they are sorted into.
route('GET', /^\/api\/staff$/, 'admin', (req, res) => {
  json(res, 200, {
    staff: db.prepare(
      `SELECT u.id, u.name, u.color, u.active, u.group_id AS groupId, u.phone,
         (SELECT COUNT(*) FROM tasks t WHERE t.staff_id = u.id AND t.status != 'done') AS openTasks
       FROM users u WHERE u.role = 'staff' ORDER BY u.active DESC, u.name`
    ).all(),
    groups: db.prepare('SELECT id, name, color FROM groups ORDER BY position, id').all(),
  });
});

route('POST', /^\/api\/staff$/, 'admin', async (req, res) => {
  const b = await sec.readJson(req);
  const name = sec.str(b.name, 'name', 1, 40);
  const ph = sec.phone(b.phone);
  const p = sec.newPin(b.pin);
  const groupId = groupIdOrNull(b.groupId);
  phoneFree(ph, 0);
  const count = db.prepare("SELECT COUNT(*) AS n FROM users WHERE role = 'staff'").get().n;
  const r = db.prepare("INSERT INTO users (name, role, phone, secret_hash, color, group_id, created_at) VALUES (?, 'staff', ?, ?, ?, ?, ?)")
    .run(name, ph, auth.hashSecret(p), COLORS[count % COLORS.length], groupId, Date.now());
  events.emit('staff.created', { staffId: Number(r.lastInsertRowid) });
  json(res, 201, { id: Number(r.lastInsertRowid) });
});

route('PATCH', /^\/api\/staff\/(\d+)$/, 'admin', async (req, res, user, m) => {
  const id = sec.intId(m[1], 'id');
  const row = db.prepare("SELECT id FROM users WHERE id = ? AND role = 'staff'").get(id);
  if (!row) throw new HttpError(404, 'Not found');
  const b = await sec.readJson(req);
  const changes = {};
  if (b.name !== undefined) { db.prepare('UPDATE users SET name = ? WHERE id = ?').run(sec.str(b.name, 'name', 1, 40), id); changes.name = true; }
  if (b.groupId !== undefined) { db.prepare('UPDATE users SET group_id = ? WHERE id = ?').run(groupIdOrNull(b.groupId), id); changes.groupId = true; }
  if (b.phone !== undefined) { const ph = sec.phone(b.phone); phoneFree(ph, id); db.prepare('UPDATE users SET phone = ? WHERE id = ?').run(ph, id); changes.phone = true; }
  if (b.pin !== undefined) {
    db.prepare('UPDATE users SET secret_hash = ? WHERE id = ?').run(auth.hashSecret(sec.newPin(b.pin)), id);
    auth.destroyUserSessions(id); changes.pin = true;
  }
  if (b.active !== undefined) {
    if (typeof b.active !== 'boolean') throw new HttpError(400, 'active invalid');
    db.prepare('UPDATE users SET active = ? WHERE id = ?').run(b.active ? 1 : 0, id);
    if (!b.active) { auth.destroyUserSessions(id); db.prepare('DELETE FROM push_subs WHERE user_id = ?').run(id); }
    changes.active = b.active;
  }
  events.emit('staff.updated', { staffId: id, changes });
  json(res, 200, { ok: true });
});

// ---------- Tasks ----------
route('GET', /^\/api\/tasks$/, 'user', (req, res, user) => {
  const since = Date.now() - 3 * 864e5; // done tasks stay visible for 3 days
  const rows = user.role === 'admin'
    ? db.prepare(`${TASK_SELECT} WHERE t.status != 'done' OR t.done_at > ? ORDER BY t.due_at LIMIT 1000`).all(since)
    : db.prepare(`${TASK_SELECT} WHERE t.staff_id = ? AND (t.status != 'done' OR t.done_at > ?) ORDER BY t.due_at LIMIT 300`).all(user.id, since);
  json(res, 200, { now: Date.now(), soonMs: push.SOON_MS, tasks: rows.map((t) => taskOut(t, user.role)) });
});

route('POST', /^\/api\/tasks$/, 'admin', async (req, res, user) => {
  const b = await sec.readJson(req);
  const staffId = activeStaff(sec.intId(b.staffId, 'staffId'));
  const textEn = sec.str(b.textEn, 'textEn', 1, 500);
  const textHi = sec.str(b.textHi, 'textHi', 1, 500);
  const icon = sec.oneOf(b.icon, 'icon', hinglish.ICON_LIST);
  const dueAt = sec.timestamp(b.dueAt, 'dueAt');
  const r = db.prepare(
    'INSERT INTO tasks (staff_id, text_en, text_hi, icon, due_at, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).run(staffId, textEn, textHi, icon, dueAt, user.id, Date.now());
  const task = loadTask(Number(r.lastInsertRowid));
  events.emit('task.created', { task });
  push.notifyNewTask(task).catch(() => {});
  json(res, 201, taskOut(task, 'admin'));
});

route('PATCH', /^\/api\/tasks\/(\d+)$/, 'user', async (req, res, user, m) => {
  const t = loadTaskFor(user, sec.intId(m[1], 'id'));
  const b = await sec.readJson(req);
  const set = {};
  if (user.role !== 'admin') {
    // Staff can only move their task forward: todo -> doing -> done.
    const allowed = Object.keys(b);
    if (allowed.length !== 1 || allowed[0] !== 'status') throw new HttpError(403, 'Forbidden');
    set.status = sec.oneOf(b.status, 'status', ['doing', 'done']);
  } else {
    if (b.status !== undefined) set.status = sec.oneOf(b.status, 'status', ['todo', 'doing', 'done']);
    if (b.textEn !== undefined) set.text_en = sec.str(b.textEn, 'textEn', 1, 500);
    if (b.textHi !== undefined) set.text_hi = sec.str(b.textHi, 'textHi', 1, 500);
    if (b.icon !== undefined) set.icon = sec.oneOf(b.icon, 'icon', hinglish.ICON_LIST);
    if (b.staffId !== undefined) set.staff_id = activeStaff(sec.intId(b.staffId, 'staffId'));
    if (b.dueAt !== undefined) { set.due_at = sec.timestamp(b.dueAt, 'dueAt'); set.notified_soon = 0; set.notified_late = 0; }
  }
  if (!Object.keys(set).length) throw new HttpError(400, 'Nothing to change');
  if (set.status) set.done_at = set.status === 'done' ? Date.now() : null;
  // Column names come only from the fixed keys above, never from user input.
  const cols = Object.keys(set);
  db.prepare(`UPDATE tasks SET ${cols.map((c) => `${c} = ?`).join(', ')} WHERE id = ?`).run(...cols.map((c) => set[c]), t.id);
  const task = loadTask(t.id);
  events.emit('task.updated', { task, changes: set, by: user.id });
  if (set.staff_id && set.staff_id !== t.staff_id) push.notifyNewTask(task).catch(() => {});
  json(res, 200, taskOut(task, user.role));
});

route('DELETE', /^\/api\/tasks\/(\d+)$/, 'admin', (req, res, user, m) => {
  const t = loadTask(sec.intId(m[1], 'id'));
  db.prepare('DELETE FROM tasks WHERE id = ?').run(t.id);
  removeAudioFile(t.audio_file);
  events.emit('task.deleted', { taskId: t.id, by: user.id });
  json(res, 200, { ok: true });
});

// Voice note: raw audio body, max 3 MB, type checked against the file bytes.
route('POST', /^\/api\/tasks\/(\d+)\/audio$/, 'admin', async (req, res, user, m) => {
  const t = loadTask(sec.intId(m[1], 'id'));
  let mime = String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
  if (mime === 'audio/x-wav' || mime === 'audio/wave') mime = 'audio/wav';
  if (mime === 'video/webm') mime = 'audio/webm';
  if (mime === 'audio/aac' || mime === 'audio/x-m4a') mime = 'audio/mp4';
  if (!['audio/webm', 'audio/ogg', 'audio/mp4', 'audio/mpeg', 'audio/wav'].includes(mime)) throw new HttpError(415, 'Audio type not allowed');
  const buf = await sec.readBody(req, AUDIO_MAX);
  if (buf.length < 100 || !audioLooksValid(buf, mime)) throw new HttpError(400, 'Not a valid audio file');
  const name = crypto.randomBytes(16).toString('hex');
  fs.writeFileSync(path.join(AUDIO_DIR, name), buf, { mode: 0o600 });
  db.prepare('UPDATE tasks SET audio_file = ?, audio_mime = ? WHERE id = ?').run(name, mime, t.id);
  removeAudioFile(t.audio_file);
  json(res, 200, { ok: true });
});

route('GET', /^\/api\/tasks\/(\d+)\/audio$/, 'user', (req, res, user, m) => {
  const t = loadTaskFor(user, sec.intId(m[1], 'id'));
  if (!t.audio_file || !/^[a-f0-9]{32}$/.test(t.audio_file)) throw new HttpError(404, 'Not found');
  const file = path.join(AUDIO_DIR, t.audio_file);
  let size;
  try { size = fs.statSync(file).size; } catch { throw new HttpError(404, 'Not found'); }
  res.writeHead(200, { 'Content-Type': t.audio_mime, 'Content-Length': size, 'Cache-Control': 'private, no-store', 'Content-Disposition': 'inline' });
  fs.createReadStream(file).pipe(res);
});

// ---------- Hinglish helper (admin) ----------
route('POST', /^\/api\/translate$/, 'admin', async (req, res, user) => {
  if (!translateLimiter.hit(`t:${user.id}`)) throw new HttpError(429, 'Too many requests');
  const b = await sec.readJson(req);
  const text = sec.str(b.text, 'text', 1, 500);
  json(res, 200, { ...(await hinglish.translate(text)), icons: hinglish.ICON_LIST });
});

// ---------- Push notifications ----------
route('GET', /^\/api\/push\/key$/, 'user', (req, res) => json(res, 200, { key: push.getPublicKey() }));

route('POST', /^\/api\/push\/subscribe$/, 'user', async (req, res, user) => {
  const b = await sec.readJson(req, 4096);
  const endpoint = sec.str(b.endpoint, 'endpoint', 10, 1000);
  let url;
  try { url = new URL(endpoint); } catch { throw new HttpError(400, 'endpoint invalid'); }
  // Only the real browser push services, so the server can never be used to call
  // other (internal) addresses.
  if (url.protocol !== 'https:' || url.port || !PUSH_HOSTS.some((h) => url.hostname === h || url.hostname.endsWith('.' + h))) throw new HttpError(400, 'endpoint invalid');
  const keys = b.keys || {};
  const p256dh = sec.str(keys.p256dh, 'p256dh', 20, 200);
  const authKey = sec.str(keys.auth, 'auth', 8, 100);
  if (!/^[A-Za-z0-9_-]+=*$/.test(p256dh) || !/^[A-Za-z0-9_-]+=*$/.test(authKey)) throw new HttpError(400, 'keys invalid');
  db.prepare('DELETE FROM push_subs WHERE endpoint = ?').run(endpoint);
  db.prepare('INSERT INTO push_subs (user_id, endpoint, p256dh, auth, created_at) VALUES (?, ?, ?, ?, ?)').run(user.id, endpoint, p256dh, authKey, Date.now());
  // Keep at most 5 devices per person.
  db.prepare('DELETE FROM push_subs WHERE user_id = ? AND id NOT IN (SELECT id FROM push_subs WHERE user_id = ? ORDER BY id DESC LIMIT 5)').run(user.id, user.id);
  json(res, 201, { ok: true });
});

async function handleApi(req, res, pathname) {
  const matches = routes.filter((r) => r.pattern.test(pathname));
  if (!matches.length) throw new HttpError(404, 'Not found');
  const r = matches.find((x) => x.method === req.method);
  if (!r) throw new HttpError(405, 'Method not allowed');
  sec.checkCsrf(req);
  let user = null;
  if (r.access !== 'public') {
    user = auth.currentUser(req);
    if (!user) throw new HttpError(401, 'Login required');
    if ((r.access === 'admin' || r.access === 'owner') && user.role !== 'admin') throw new HttpError(403, 'Forbidden');
    if (r.access === 'owner' && !user.isOwner) throw new HttpError(403, 'Only the main admin can do this');
    // Admin with no phone / temporary password: only the account-setup endpoints work.
    if (user.needsSetup && !r.setupOk) throw new HttpError(403, 'Account setup required');
  }
  await r.handler(req, res, user, pathname.match(r.pattern));
}

module.exports = { handleApi, routes, json };
