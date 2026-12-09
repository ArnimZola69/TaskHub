#!/usr/bin/env node
'use strict';
// Prints the last 15 session summaries from sessionsummary.md (newest first).
// Runs automatically when a Claude Code session starts (see .claude/settings.json),
// and by hand with: npm run summaries
const fs = require('node:fs');
const path = require('node:path');
const COUNT = 15;
const file = path.join(__dirname, '..', 'sessionsummary.md');
const text = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
const parts = text.split(/^(?=## Session )/m).filter((p) => p.startsWith('## Session '));
const hook = process.argv.includes('--hook');
const out = [];
if (hook) out.push('MANDATORY START-OF-SESSION CHECK (from RULES.md): read RULES.md and BUILD_MANUAL.md, then the summaries below, before any work.');
out.push(`=== Last ${Math.min(COUNT, parts.length)} of ${parts.length} session summaries (newest first) ===`);
out.push(parts.length ? parts.slice(0, COUNT).join('\n') : '(no sessions yet)');
console.log(out.join('\n\n'));
