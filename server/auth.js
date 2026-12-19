'use strict';
// Authentication: scrypt-hashed secrets, random session tokens (only their SHA-256
// is stored), HttpOnly + SameSite=Strict cookies, login lockout.
const crypto = require('node:crypto');
const { db } = require('./db');
const { HttpError, makeLimiter } = require('./security');

const COOKIE = 'kaam_sid';
const ADMIN_TTL = 12 * 3600e3;        // admin: 12 hours
const STAFF_TTL = 30 * 24 * 3600e3;   // staff: 30 days (so they rarely type PIN)
const COOKIE_SECURE = process.env.COOKIE_SECURE !== '0';

// 5 wrong tries per account+device per 15 min, 20 per device overall.
const accountLimiter = makeLimiter({ max: 5, windowMs: 15 * 60e3 });
const ipLimiter = makeLimiter({ max: 20, windowMs: 15 * 60e3 });

function hashSecret(secret) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(secret, salt, 32, { N: 16384, r: 8, p: 1 });
  return `scrypt$${salt.toString('hex')}$${hash.toString('hex')}`;
}
function verifySecret(secret, stored) {
  const [alg, saltHex, hashHex] = String(stored).split('$');
  if (alg !== 'scrypt' || !saltHex || !hashHex) return false;
  const hash = crypto.scryptSync(secret, Buffer.from(saltHex, 'hex'), 32, { N: 16384, r: 8, p: 1 });
  return crypto.timingSafeEqual(hash, Buffer.from(hashHex, 'hex'));
}
// Used when the account does not exist, so timing does not reveal valid usernames.
const DUMMY_HASH = hashSecret(crypto.randomBytes(8).toString('hex'));

const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');

function parseCookies(req) {
  const out = {};
  for (const part of String(req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = part.slice(i + 1).trim();
  }
  return out;
}

function setSessionCookie(res, token, ttl) {
  const attrs = [`${COOKIE}=${token}`, 'Path=/', 'HttpOnly', 'SameSite=Strict', `Max-Age=${Math.floor(ttl / 1000)}`];
  if (COOKIE_SECURE) attrs.push('Secure');
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function createSession(res, user) {
  const token = crypto.randomBytes(32).toString('base64url');
  const ttl = user.role === 'admin' ? ADMIN_TTL : STAFF_TTL;
  db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)').run(sha256(token), user.id, Date.now() + ttl);
  setSessionCookie(res, token, ttl);
}

function currentUser(req) {
  const token = parseCookies(req)[COOKIE];
  if (!token || token.length > 100) return null;
  const u = db.prepare(
    `SELECT u.id, u.name, u.role, u.color, u.phone, u.is_owner, u.must_change FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND s.expires_at > ? AND u.active = 1`
  ).get(sha256(token), Date.now());
  if (!u) return null;
  return {
    id: u.id, name: u.name, role: u.role, color: u.color, phone: u.phone,
    isOwner: u.role === 'admin' && u.is_owner === 1,
    mustChange: u.must_change === 1,
    // Admins must add a phone number and (if told to) a new password before anything else.
    needsSetup: u.role === 'admin' && (u.must_change === 1 || !u.phone),
  };
}

function destroySession(req, res) {
  const token = parseCookies(req)[COOKIE];
  if (token) db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha256(token));
  setSessionCookie(res, '', 0);
}

function destroyUserSessions(userId) {
  db.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);
}

// Returns the user row on success, throws 401/429 otherwise.
function attemptLogin(ip, accountKey, userRow, secret) {
  const key = `${ip}|${accountKey}`;
  if (ipLimiter.blocked(ip) || accountLimiter.blocked(key)) throw new HttpError(429, 'Too many tries. Wait 15 minutes.');
  const ok = verifySecret(secret, userRow ? userRow.secret_hash : DUMMY_HASH) && userRow && userRow.active === 1;
  if (!ok) {
    accountLimiter.hit(key); ipLimiter.hit(ip);
    throw new HttpError(401, 'Wrong login');
  }
  accountLimiter.clear(key);
  return userRow;
}

function purgeExpiredSessions() {
  db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(Date.now());
}

module.exports = { hashSecret, verifySecret, createSession, currentUser, destroySession, destroyUserSessions, attemptLogin, purgeExpiredSessions };
