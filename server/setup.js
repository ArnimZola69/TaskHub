'use strict';
// First-run setup: while no admin exists, the owner can create the first admin
// from the login page. It needs a one-time setup code that is printed only in
// the server window, so a stranger who opens the page first cannot take admin.
const crypto = require('node:crypto');
const { db } = require('./db');

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O, 1/I lookalikes
let code = null;

function adminExists() {
  return !!db.prepare("SELECT 1 FROM users WHERE role = 'admin'").get();
}

// Makes a new code if setup is needed. Returns the code, or null if an admin exists.
function ensureCode() {
  if (adminExists()) { code = null; return null; }
  if (!code) code = Array.from(crypto.randomBytes(10), (b) => ALPHABET[b % ALPHABET.length]).join('');
  return code;
}

function codeMatches(input) {
  if (!code || typeof input !== 'string') return false;
  const a = Buffer.from(input.trim().toUpperCase().replace(/[\s-]/g, ''));
  const b = Buffer.from(code);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function clearCode() { code = null; }
function printCode() {
  const c = ensureCode();
  if (!c) return;
  const pretty = `${c.slice(0, 5)}-${c.slice(5)}`;
  console.log(`\n  ================================================\n   FIRST-TIME SETUP: no admin yet.\n   Open the app and enter this setup code:\n\n        ${pretty}\n\n   (The code changes every time the server restarts.)\n  ================================================\n`);
}

module.exports = { adminExists, ensureCode, codeMatches, clearCode, printCode, currentCode: () => code };
