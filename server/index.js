'use strict';
// HTTP server: security headers, static files from public/ (whitelisted), /api/*.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { SECURITY_HEADERS, HttpError } = require('./security');
const auth = require('./auth');
const push = require('./push');
const { handleApi, json } = require('./api');
const setup = require('./setup');
const { DATA_DIR } = require('./db');

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '0.0.0.0';
const PUBLIC_DIR = path.join(__dirname, '..', 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png' };

// Build the list of servable files once. Any path not in this map is a 404,
// so "../" tricks can never reach other files.
const STATIC = new Map();
for (const f of fs.readdirSync(PUBLIC_DIR)) {
  const ext = path.extname(f);
  if (TYPES[ext]) STATIC.set('/' + f, { file: path.join(PUBLIC_DIR, f), type: TYPES[ext] });
}
STATIC.set('/', STATIC.get('/index.html'));

function serveStatic(req, res, pathname) {
  const entry = STATIC.get(pathname);
  if (!entry || (req.method !== 'GET' && req.method !== 'HEAD')) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('Not found'); }
  const headers = { 'Content-Type': entry.type, 'Cache-Control': 'no-cache' };
  if (pathname === '/sw.js') headers['Service-Worker-Allowed'] = '/';
  res.writeHead(200, headers);
  if (req.method === 'HEAD') return res.end();
  fs.createReadStream(entry.file).pipe(res);
}

const server = http.createServer(async (req, res) => {
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) res.setHeader(k, v);
  if (process.env.COOKIE_SECURE !== '0') res.setHeader('Strict-Transport-Security', 'max-age=31536000');
  let pathname;
  try { pathname = new URL(req.url, 'http://x').pathname; } catch { res.writeHead(400); return res.end(); }
  try {
    if (pathname.startsWith('/api/')) await handleApi(req, res, pathname);
    else serveStatic(req, res, pathname);
  } catch (e) {
    if (res.headersSent) return res.destroy();
    if (e instanceof HttpError) return json(res, e.status, { error: e.message });
    console.error('[server] error:', e);
    json(res, 500, { error: 'Server error' }); // never leak details
  }
});
server.requestTimeout = 60e3;
server.headersTimeout = 20e3;

function start(port = PORT, host = HOST) {
  push.init();
  setup.printLoginInfo(); // creates the default admin if none exists; warns while its password is unchanged
  push.startWatcher();
  setInterval(auth.purgeExpiredSessions, 3600e3).unref();
  return new Promise((resolve) => server.listen(port, host, () => resolve(server)));
}

if (require.main === module) {
  start().then((s) => {
    const port = s.address().port;
    console.log(`\n  Kaam app chal raha hai / is running:\n    This computer:  http://localhost:${port}`);
    // Addresses other phones/tablets on the same Wi-Fi can open.
    for (const list of Object.values(require('node:os').networkInterfaces()))
      for (const a of list || []) if (a.family === 'IPv4' && !a.internal) console.log(`    Same Wi-Fi:      http://${a.address}:${port}`);
    console.log(`\n  Data folder (password, staff, tasks): ${DATA_DIR}`);
    console.log('\n  Is window ko band mat karo (closing this window stops the app).\n');
  });
}
module.exports = { start, server };
