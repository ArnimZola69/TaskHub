'use strict';
// Shared security helpers: headers, body limits, CSRF check, input checks, rate limits.

const SECURITY_HEADERS = {
  'Content-Security-Policy':
    "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; " +
    "media-src 'self' blob:; connect-src 'self'; worker-src 'self'; manifest-src 'self'; " +
    "object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'microphone=(self), camera=(), geolocation=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
};

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

function readBody(req, limitBytes) {
  return new Promise((resolve, reject) => {
    const declared = Number(req.headers['content-length'] || 0);
    if (declared > limitBytes) { req.resume(); return reject(new HttpError(413, 'Too large')); }
    const chunks = []; let size = 0; let failed = false;
    req.on('data', (c) => {
      if (failed) return;
      size += c.length;
      if (size > limitBytes) { failed = true; reject(new HttpError(413, 'Too large')); req.resume(); return; }
      chunks.push(c);
    });
    req.on('end', () => { if (!failed) resolve(Buffer.concat(chunks)); });
    req.on('error', (e) => { if (!failed) { failed = true; reject(e); } });
  });
}

async function readJson(req, limitBytes = 16 * 1024) {
  const type = String(req.headers['content-type'] || '').split(';')[0].trim();
  if (type !== 'application/json') throw new HttpError(415, 'JSON only');
  const buf = await readBody(req, limitBytes);
  try {
    const v = JSON.parse(buf.toString('utf8') || '{}');
    if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error('not object');
    return v;
  } catch { throw new HttpError(400, 'Bad JSON'); }
}

// CSRF: every state-changing API call must carry the custom header (a cross-site
// form or <img> cannot set it, and we never enable CORS) and, if the browser sends
// Origin, it must be this same host. Session cookie is also SameSite=Strict.
function checkCsrf(req) {
  if (req.method === 'GET' || req.method === 'HEAD') return;
  if (req.headers['x-kaam'] !== '1') throw new HttpError(403, 'Forbidden');
  const origin = req.headers.origin;
  if (origin) {
    let host;
    try { host = new URL(origin).host; } catch { throw new HttpError(403, 'Forbidden'); }
    if (host !== req.headers.host) throw new HttpError(403, 'Forbidden');
  }
}

function clientIp(req) {
  if (process.env.TRUST_PROXY === '1') {
    const fwd = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
    if (fwd) return fwd;
  }
  return req.socket.remoteAddress || 'unknown';
}

// Input checks. Each returns the clean value or throws 400.
function str(v, name, min, max) {
  if (typeof v !== 'string') throw new HttpError(400, `${name} required`);
  const s = v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim();
  if (s.length < min || s.length > max) throw new HttpError(400, `${name} length ${min}-${max}`);
  return s;
}
function intId(v, name) {
  const n = Number(v);
  if (!Number.isSafeInteger(n) || n < 1) throw new HttpError(400, `${name} invalid`);
  return n;
}
function pin(v) {
  if (typeof v !== 'string' || !/^\d{4,6}$/.test(v)) throw new HttpError(400, 'PIN must be 4-6 digits');
  return v;
}
// Indian mobile number: 10 digits starting 6-9. Accepts +91 / 91 / 0 in front,
// spaces, dashes and brackets. Always stored as the plain 10 digits.
function phone(v) {
  if (typeof v !== 'string' && typeof v !== 'number') throw new HttpError(400, 'Phone number required');
  let d = String(v).replace(/[\s\-().]/g, '');
  if (d.startsWith('+91')) d = d.slice(3);
  else if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
  else if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  if (!/^[6-9]\d{9}$/.test(d)) throw new HttpError(400, 'Phone must be a 10-digit mobile number');
  return d;
}
// New staff PINs: exactly 6 digits, not an easy pattern (111111, 123456, 654321 ...).
// (Older 4-6 digit PINs still work for login until they are changed.)
function newPin(v) {
  if (typeof v !== 'string' || !/^\d{6}$/.test(v)) throw new HttpError(400, 'PIN must be 6 digits');
  if (/^(\d)\1{5}$/.test(v) || '01234567890'.includes(v) || '09876543210'.includes(v)) throw new HttpError(400, 'PIN too easy to guess');
  return v;
}
function timestamp(v, name) {
  const n = Number(v);
  const now = Date.now();
  if (!Number.isSafeInteger(n) || n < now - 366 * 864e5 || n > now + 3 * 366 * 864e5) throw new HttpError(400, `${name} invalid`);
  return n;
}
function oneOf(v, name, list) {
  if (!list.includes(v)) throw new HttpError(400, `${name} invalid`);
  return v;
}

// Small fixed-window rate limiter kept in memory.
function makeLimiter({ max, windowMs }) {
  const hits = new Map();
  setInterval(() => { const now = Date.now(); for (const [k, v] of hits) if (v.reset < now) hits.delete(k); }, windowMs).unref();
  return {
    hit(key) {
      const now = Date.now();
      let e = hits.get(key);
      if (!e || e.reset < now) { e = { count: 0, reset: now + windowMs }; hits.set(key, e); }
      e.count++;
      return e.count <= max;
    },
    blocked(key) { const e = hits.get(key); return !!e && e.reset >= Date.now() && e.count >= max; },
    clear(key) { hits.delete(key); },
  };
}

module.exports = { SECURITY_HEADERS, HttpError, readBody, readJson, checkCsrf, clientIp, str, intId, pin, newPin, phone, timestamp, oneOf, makeLimiter };
