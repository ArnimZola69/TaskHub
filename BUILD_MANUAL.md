# BUILD MANUAL — step by step for every session

Follow these steps in order. Each step is short on purpose.

## Step 0 — Before anything
- [ ] Read the last **15** summaries: `npm run summaries` (shown automatically in Claude Code).
- [ ] Read `RULES.md`.
- [ ] `npm install` (first time) and `npm test` → must be all green.
- [ ] Write one line: "Last sessions did X. Open problems: Y. Today I will: Z."

## Step 1 — Understand the request
- [ ] Repeat the owner's request in one or two simple sentences.
- [ ] If it needs a new endpoint, new dependency or a change to security, hooks
      or rules: **ask the owner first**.

## Step 2 — Build
- [ ] Smallest change that does the job. Follow `RULES.md` section 2 and 3.
- [ ] Endpoints only in `server/api.js`. Inputs only via `server/security.js`.
- [ ] Database changes only as a **new** migration at the end of `MIGRATIONS` in `server/db.js`.
- [ ] Keep a list of every file you open or change (you need it for the report).

## Step 3 — Test
- [ ] Add/adjust tests in `test/` for what you built (who may do it, who may not, bad input).
- [ ] `npm test` → all green.
- [ ] Try it in the browser at phone size if a screen changed.

## Step 4 — Security audit (every endpoint)
- [ ] `npm audit --omit=dev`.
- [ ] Go through the endpoint table in `SECURITY_AUDIT.md`; update every row and the date.
- [ ] Add anything not fixed to "Open risks".

## Step 5 — Change report
- [ ] Copy `reports/CHANGE_REPORT_TEMPLATE.md` to `reports/YYYY-MM-DD-session-NNN-<name>.md`.
- [ ] Fill it: every file added / changed / deleted / read, each with a simple "what and why".

## Step 6 — Session summary
- [ ] Add a new entry at the **top** of `sessionsummary.md` with this format:

```
## Session NNN — YYYY-MM-DD — <short title>
**Asked:** what the owner wanted (simple words)
**Done:** what was built or fixed
**Files:** see reports/<report file name>
**Tests / audit:** result of npm test and npm audit
**Open problems / next steps:** what is left, known risks
**Notes for next agent:** anything surprising
```

## Step 7 — Commit (local) and push (only with permission)
- [ ] Commit locally with a clear message.
- [ ] `npm run push-report` → commit `PUSH_REPORT.md`.
- [ ] Show the owner the push report summary and **ask**: "Push these N files to <remote/branch>?"
- [ ] Only after a clear yes: `KAAM_PUSH_APPROVED=yes git push -u origin <branch>`.
- [ ] No answer or "no" → do not push. Leave it committed locally.
