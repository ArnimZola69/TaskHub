#!/usr/bin/env node
'use strict';
// Claude Code PreToolUse hook for Bash commands.
//  - any "git push"            -> ASK the owner (never automatic)
//  - skipping/removing git hooks -> DENY
const chunks = [];
process.stdin.on('data', (c) => chunks.push(c));
process.stdin.on('end', () => {
  let cmd = '';
  try { cmd = String(JSON.parse(Buffer.concat(chunks).toString()).tool_input.command || ''); } catch { return; }
  const decide = (permissionDecision, permissionDecisionReason) =>
    console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision, permissionDecisionReason } }));
  if (/\bgit\b[\s\S]*(--no-verify|core\.hookspath|-c\s+core\.hooks)/i.test(cmd) || /\b(rm|mv|chmod)\b[\s\S]*\.githooks/.test(cmd) || /\bgit\s+config\b[\s\S]*hooks/i.test(cmd)) {
    return decide('deny', 'RULES.md: git hooks may never be skipped, moved or switched off by the agent.');
  }
  if (/\bgit\b[\s\S]*\bpush\b/.test(cmd)) {
    return decide('ask', 'RULES.md: every push needs the owner\'s OK. Owner: read PUSH_REPORT.md before approving.');
  }
});
