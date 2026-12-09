#!/usr/bin/env node
'use strict';
// Called by .githooks/pre-push with git's ref lines on stdin. Blocks the push
// unless the pushed commits include: an up-to-date PUSH_REPORT.md, an updated
// sessionsummary.md and a change report in reports/.
const { execSync } = require('node:child_process');
const fs = require('node:fs');
const git = (c) => execSync(`git ${c}`, { encoding: 'utf8' }).trim();
const ZERO = /^0+$/;
const lines = fs.readFileSync(0, 'utf8').split('\n').filter(Boolean);
const problems = [];
for (const line of lines) {
  const [, localSha, , remoteSha] = line.split(' ');
  if (ZERO.test(localSha)) continue; // deleting a remote branch
  const range = ZERO.test(remoteSha) ? `${localSha} --not --remotes` : `${remoteSha}..${localSha}`;
  const files = new Set(git(`log --name-only --format= ${range}`).split('\n').filter(Boolean));
  if (!files.has('sessionsummary.md')) problems.push('sessionsummary.md was not updated in these commits');
  if (![...files].some((f) => f.startsWith('reports/'))) problems.push('no change report added in reports/');
  if (!files.has('PUSH_REPORT.md')) { problems.push('PUSH_REPORT.md not updated: run "npm run push-report" and commit it'); continue; }
  const report = git(`show ${localSha}:PUSH_REPORT.md`);
  const base = (report.match(/\*\*Remote base:\*\* (\S+)/) || [])[1];
  const expected = ZERO.test(remoteSha) ? 'new-branch' : remoteSha;
  if (base !== expected) problems.push(`PUSH_REPORT.md is out of date (made for ${base}, remote is ${expected}): run "npm run push-report" and commit it`);
}
if (problems.length) {
  console.error('\nPUSH BLOCKED (RULES.md):\n - ' + [...new Set(problems)].join('\n - ') + '\n');
  process.exit(1);
}
