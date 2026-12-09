'use strict';
// Push notifications (Web Push, works on Android Chrome and installed iOS web apps)
// plus the due-date watcher that sends colour-coded alerts.
const webpush = require('web-push');
const { db, getSetting, setSetting } = require('./db');

const SOON_MS = 2 * 3600e3; // "coming due" = due within 2 hours
let publicKey = null;

function init() {
  let keys = getSetting('vapid');
  if (!keys) {
    keys = JSON.stringify(webpush.generateVAPIDKeys());
    setSetting('vapid', keys);
  }
  const { publicKey: pub, privateKey } = JSON.parse(keys);
  publicKey = pub;
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || 'mailto:owner@kaam-app.invalid', pub, privateKey);
}

function getPublicKey() { return publicKey; }

async function sendToUser(userId, payload) {
  const subs = db.prepare('SELECT id, endpoint, p256dh, auth FROM push_subs WHERE user_id = ?').all(userId);
  const body = JSON.stringify(payload);
  await Promise.all(subs.map(async (s) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, body, { TTL: 3600 });
    } catch (e) {
      if (e.statusCode === 404 || e.statusCode === 410) db.prepare('DELETE FROM push_subs WHERE id = ?').run(s.id);
      else console.warn('[push] send failed:', e.statusCode || e.message);
    }
  }));
}

function sendToAdmins(payload) {
  const admins = db.prepare("SELECT id FROM users WHERE role = 'admin' AND active = 1").all();
  return Promise.all(admins.map((a) => sendToUser(a.id, payload)));
}

// Colour codes in notifications: 🟢 new, 🟠 coming due, 🔴 late.
function notifyNewTask(task) {
  return sendToUser(task.staff_id, { title: `🟢 Naya kaam ${task.icon}`, body: task.text_hi, tag: `task-${task.id}`, url: '/staff.html' });
}

async function checkDue() {
  const now = Date.now();
  const soon = db.prepare(
    `SELECT id, staff_id, text_hi, icon FROM tasks WHERE status != 'done' AND notified_soon = 0 AND due_at > ? AND due_at <= ?`
  ).all(now, now + SOON_MS);
  for (const t of soon) {
    db.prepare('UPDATE tasks SET notified_soon = 1 WHERE id = ?').run(t.id);
    await sendToUser(t.staff_id, { title: `🟠 Jaldi karo ${t.icon}`, body: t.text_hi, tag: `task-${t.id}`, url: '/staff.html' });
  }
  const late = db.prepare(
    `SELECT t.id, t.staff_id, t.text_hi, t.icon, u.name FROM tasks t JOIN users u ON u.id = t.staff_id
     WHERE t.status != 'done' AND t.notified_late = 0 AND t.due_at <= ?`
  ).all(now);
  for (const t of late) {
    db.prepare('UPDATE tasks SET notified_late = 1, notified_soon = 1 WHERE id = ?').run(t.id);
    await sendToUser(t.staff_id, { title: `🔴 Late ho gaya ${t.icon}`, body: t.text_hi, tag: `task-${t.id}`, url: '/staff.html' });
    await sendToAdmins({ title: `🔴 Late: ${t.name}`, body: t.text_hi, tag: `late-${t.id}`, url: '/admin.html' });
  }
}

function startWatcher() {
  const run = () => checkDue().catch((e) => console.error('[push] due check failed:', e.message));
  run();
  return setInterval(run, 60e3).unref();
}

module.exports = { init, getPublicKey, sendToUser, notifyNewTask, startWatcher, checkDue, SOON_MS };
