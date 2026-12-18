'use strict';
// Default admin (owner's request): on start, if NO admin exists yet, create
//   username: Keshav   password: Keshav
// It is never re-created or reset once any admin exists, so a changed password
// stays changed. Change it with:  npm run create-admin -- keshav
// (Optional: KAAM_ADMIN_USER / KAAM_ADMIN_PASSWORD override the defaults.)
const { db } = require('./db');
const { hashSecret, verifySecret } = require('./auth');

const USERNAME = String(process.env.KAAM_ADMIN_USER || 'keshav').toLowerCase();
const NAME = process.env.KAAM_ADMIN_USER || 'Keshav';
const PASSWORD = process.env.KAAM_ADMIN_PASSWORD || 'Keshav';

function adminExists() {
  return !!db.prepare("SELECT 1 FROM users WHERE role = 'admin'").get();
}

// Returns true if the default admin was created now.
function ensureDefaultAdmin() {
  if (adminExists()) return false;
  db.prepare("INSERT INTO users (name, role, username, secret_hash, created_at) VALUES (?, 'admin', ?, ?, ?)")
    .run(NAME, USERNAME, hashSecret(PASSWORD), Date.now());
  return true;
}

function usingDefaultPassword() {
  const row = db.prepare("SELECT secret_hash FROM users WHERE username = ? AND role = 'admin'").get(USERNAME);
  return !!row && verifySecret(PASSWORD, row.secret_hash);
}

function printLoginInfo() {
  const created = ensureDefaultAdmin();
  if (!usingDefaultPassword()) return;
  console.log(`\n  ================================================\n   ADMIN LOGIN${created ? ' (just created)' : ''}:\n     Username: ${NAME}\n     Password: ${PASSWORD}\n\n   ⚠ Everyone who knows this password can log in as admin.\n     Change it:  npm run create-admin -- ${USERNAME}\n  ================================================\n`);
}

module.exports = { adminExists, ensureDefaultAdmin, usingDefaultPassword, printLoginInfo, USERNAME, PASSWORD };
