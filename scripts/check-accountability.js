#!/usr/bin/env node
'use strict';
// Claude Code Stop hook: the agent may not finish while it has changed files
// without (1) a change report in reports/ and (2) an entry in sessionsummary.md.
const { execSync } = require('node:child_process');
const chunks = [];
process.stdin.on('data', (c) => chunks.push(c));
process.stdin.on('end', () => {
  let input = {};
  try { input = JSON.parse(Buffer.concat(chunks).toString() || '{}'); } catch {}
  if (input.stop_hook_active) return; // already reminded once; avoid loops
  let status;
  try { status = execSync('git status --porcelain --untracked-files=all', { encoding: 'utf8', cwd: process.env.CLAUDE_PROJECT_DIR || process.cwd() }); }
  catch { return; } // not a git repo: nothing to check
  const files = status.split('\n').filter(Boolean).map((l) => l.slice(3).replace(/^.* -> /, ''));
  const work = files.filter((f) => f !== 'sessionsummary.md' && !f.startsWith('reports/') && f !== 'PUSH_REPORT.md');
  if (!work.length) return;
  const missing = [];
  if (!files.includes('sessionsummary.md')) missing.push('add this session to the TOP of sessionsummary.md');
  if (!files.some((f) => f.startsWith('reports/'))) missing.push('write a change report in reports/ (copy reports/CHANGE_REPORT_TEMPLATE.md)');
  if (!missing.length) return;
  process.stderr.write(`ACCOUNTABILITY RULE (RULES.md): you changed ${work.length} file(s) but did not: ${missing.join('; ')}. Do it now, listing every file changed or touched, explained simply.\n`);
  process.exit(2);
});
