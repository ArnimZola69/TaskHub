'use strict';
// Owner tools run from the terminal (never over the network).
//   npm run create-admin -- <username>     (asks for the password; or set ADMIN_PASSWORD)
// Use it to recover a forgotten admin password. The app then asks for a phone
// number at the next login if that admin has none.
const readline = require('node:readline');
const { db } = require('./db');
const { hashSecret } = require('./auth');

async function ask(q) {
  if (process.env.ADMIN_PASSWORD) return process.env.ADMIN_PASSWORD;
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((r) => rl.question(q, (a) => { rl.close(); r(a); }));
}

(async () => {
  const [cmd, usernameRaw] = process.argv.slice(2);
  if (cmd !== 'create-admin' || !usernameRaw) { console.log('Usage: npm run create-admin -- <username>'); process.exit(1); }
  const username = usernameRaw.toLowerCase();
  if (!/^[a-z0-9._-]{3,50}$/.test(username)) { console.log('Username: 3-50 letters/numbers'); process.exit(1); }
  const password = await ask('Password (min 10 characters): ');
  if (password.length < 10) { console.log('Password too short (min 10).'); process.exit(1); }
  const existing = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
  if (existing) {
    db.prepare('UPDATE users SET secret_hash = ?, must_change = 0 WHERE id = ?').run(hashSecret(password), existing.id);
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(existing.id);
    console.log(`Password changed for ${username}.`);
  } else {
    const first = !db.prepare("SELECT 1 FROM users WHERE role = 'admin'").get();
    db.prepare("INSERT INTO users (name, role, username, secret_hash, is_owner, created_at) VALUES (?, 'admin', ?, ?, ?, ?)").run(username, username, hashSecret(password), first ? 1 : 0, Date.now());
    console.log(`Admin ${username} created.`);
  }
})();
