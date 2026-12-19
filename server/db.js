'use strict';
// Database: one SQLite file in DATA_DIR. Schema is versioned so future modules
// (attendance, billing) can add tables without touching existing ones.
const { DatabaseSync } = require('node:sqlite');
const path = require('node:path');
const fs = require('node:fs');

const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(__dirname, '..', 'data'));
const AUDIO_DIR = path.join(DATA_DIR, 'audio');
fs.mkdirSync(AUDIO_DIR, { recursive: true, mode: 0o700 });

const db = new DatabaseSync(path.join(DATA_DIR, 'kaam.db'));
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');

const MIGRATIONS = [
  // v1: core task app
  `CREATE TABLE users (
     id INTEGER PRIMARY KEY,
     name TEXT NOT NULL,
     role TEXT NOT NULL CHECK (role IN ('admin','staff')),
     username TEXT UNIQUE,              -- admins only
     secret_hash TEXT NOT NULL,         -- password (admin) or PIN (staff), scrypt
     color TEXT NOT NULL DEFAULT '#607d8b',
     active INTEGER NOT NULL DEFAULT 1,
     created_at INTEGER NOT NULL
   );
   CREATE TABLE sessions (
     token_hash TEXT PRIMARY KEY,
     user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     expires_at INTEGER NOT NULL
   );
   CREATE TABLE tasks (
     id INTEGER PRIMARY KEY,
     staff_id INTEGER NOT NULL REFERENCES users(id),
     text_en TEXT NOT NULL,
     text_hi TEXT NOT NULL,
     icon TEXT NOT NULL,
     due_at INTEGER NOT NULL,
     status TEXT NOT NULL DEFAULT 'todo' CHECK (status IN ('todo','doing','done')),
     audio_file TEXT,
     audio_mime TEXT,
     created_by INTEGER NOT NULL REFERENCES users(id),
     created_at INTEGER NOT NULL,
     done_at INTEGER,
     notified_soon INTEGER NOT NULL DEFAULT 0,
     notified_late INTEGER NOT NULL DEFAULT 0
   );
   CREATE INDEX idx_tasks_staff ON tasks(staff_id, status);
   CREATE INDEX idx_tasks_due ON tasks(status, due_at);
   CREATE TABLE push_subs (
     id INTEGER PRIMARY KEY,
     user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     endpoint TEXT NOT NULL UNIQUE,
     p256dh TEXT NOT NULL,
     auth TEXT NOT NULL,
     created_at INTEGER NOT NULL
   );
   CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);`,
  // v2: staff groups / sections (e.g. Kitchen, Delivery). Deleting a group
  // leaves its staff without a group (they are never deleted).
  `CREATE TABLE groups (
     id INTEGER PRIMARY KEY,
     name TEXT NOT NULL UNIQUE COLLATE NOCASE,
     color TEXT NOT NULL,
     created_at INTEGER NOT NULL
   );
   ALTER TABLE users ADD COLUMN group_id INTEGER REFERENCES groups(id) ON DELETE SET NULL;`,
  // v3: owner-controlled order of groups (shown in this order everywhere).
  `ALTER TABLE groups ADD COLUMN position INTEGER NOT NULL DEFAULT 0;
   UPDATE groups SET position = id;`,
  // v4: phone-number login, main admin (owner), forced first-login setup.
  `ALTER TABLE users ADD COLUMN phone TEXT;
   CREATE UNIQUE INDEX idx_users_phone ON users(phone) WHERE phone IS NOT NULL;
   ALTER TABLE users ADD COLUMN is_owner INTEGER NOT NULL DEFAULT 0;
   ALTER TABLE users ADD COLUMN must_change INTEGER NOT NULL DEFAULT 0;
   UPDATE users SET is_owner = 1 WHERE id = (SELECT MIN(id) FROM users WHERE role = 'admin');`,
  // Add new migrations at the END of this list. Never edit an old one.
];

db.exec('CREATE TABLE IF NOT EXISTS schema_version (version INTEGER NOT NULL)');
let row = db.prepare('SELECT version FROM schema_version').get();
if (!row) { db.prepare('INSERT INTO schema_version (version) VALUES (0)').run(); row = { version: 0 }; }
for (let v = row.version; v < MIGRATIONS.length; v++) {
  db.exec('BEGIN');
  try {
    db.exec(MIGRATIONS[v]);
    db.prepare('UPDATE schema_version SET version = ?').run(v + 1);
    db.exec('COMMIT');
  } catch (e) { db.exec('ROLLBACK'); throw e; }
}

function getSetting(key) {
  const r = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
  return r ? r.value : null;
}
function setSetting(key, value) {
  db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, value);
}

module.exports = { db, DATA_DIR, AUDIO_DIR, getSetting, setSetting };
