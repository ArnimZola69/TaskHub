# Change Report — Session 001 — 2026-12-09 — First build

**Task asked by owner:** Build a simple task app for staff who can't read much:
Hinglish helper, voice notes with the task highlighted, colour-coded due alerts,
push notifications, works on phones/tablets, room for attendance/billing later.
Plus rules, build manual, security audit, accountability reports, no-auto-push
hook with push report, and session summaries.
**Result:** done. Not pushed anywhere (no remote set up, and pushes need the owner's OK).

## Files added
| File | What it does / why it was added |
|---|---|
| `package.json`, `package-lock.json` | Project info, start/test commands, 2 dependencies (locked versions) |
| `.gitignore` | Keeps database, voice notes, secrets and `node_modules` out of git |
| `server/index.js` | Web server: security headers, serves only known screen files, sends `/api` calls to `api.js`, hides error details |
| `server/api.js` | All 16 API endpoints in one place (login, staff, tasks, voice notes, Hinglish, push) |
| `server/auth.js` | PIN/password hashing (scrypt), login sessions, wrong-PIN lockout |
| `server/security.js` | Input checks, body size limits, CSRF check, rate limiter, security headers |
| `server/db.js` | SQLite database (built into Node) with numbered migrations for future tables |
| `server/hinglish.js` | Turns English into short Hinglish (offline rules; Claude AI only if a key is set) and picks a picture |
| `server/push.js` | Phone notifications: 🟢 new task, 🟠 due within 2 h, 🔴 late (staff + admins); checks every minute |
| `server/events.js` | Event bus so attendance/billing can plug in later without touching task code |
| `server/cli.js` | `npm run create-admin` — make an admin or change the password from the terminal only |
| `public/index.html`, `public/login.js` | Login: tap your name + big PIN pad; small admin login link |
| `public/staff.html`, `public/staff.js` | Staff screen: colour cards, Suno (voice note, card highlighted), Padho (read aloud), Shuru, Ho gaya with confirm |
| `public/admin.html`, `public/admin.js` | Owner screen: new task in 4 steps, all tasks with colours/filters, staff list |
| `public/common.js` | Shared screen code: API calls, colour rules, read-aloud, notification sign-up |
| `public/style.css` | Big touch-friendly layout; colours used only for urgency meaning |
| `public/sw.js` | Shows push notifications; tap opens the app |
| `public/manifest.json`, `public/icon.svg` | Lets the app be added to the home screen (needed for iPhone notifications) |
| `test/security.test.js` | 20 automated security tests covering every endpoint |
| `RULES.md` | The rules for every build session (scope, security, audit, accountability, push) |
| `BUILD_MANUAL.md` | Step-by-step checklist for every session |
| `CLAUDE.md` | Auto-loaded by Claude Code; points agents to the rules and summaries |
| `SECURITY_AUDIT.md` | Endpoint-by-endpoint audit and open risks |
| `README.md` | How the app works and how to set it up |
| `integrations/README.md` | Where attendance / billing modules will plug in |
| `reports/CHANGE_REPORT_TEMPLATE.md` | Template for these reports |
| `reports/2026-12-09-session-001-initial-build.md` | This report |
| `sessionsummary.md` | Session log for the next agent (newest on top) |
| `.githooks/pre-push` | Git hook: blocks every push unless report files are there and the owner types `PUSH` / approves |
| `scripts/pre-push-check.js` | Checks the pushed commits contain an up-to-date `PUSH_REPORT.md`, a session summary and a change report |
| `scripts/push-report.js` | Writes `PUSH_REPORT.md`: commits, changed files, list of endpoints, file map |
| `scripts/setup-hooks.sh` | Turns the git hook on (`npm run setup-hooks`) |
| `scripts/last-summaries.js` | Prints the last 15 session summaries (runs at every Claude Code session start) |
| `scripts/claude-guard.js` | Claude Code hook: every `git push` asks the owner; skipping hooks is refused |
| `scripts/check-accountability.js` | Claude Code hook: agent can't finish with changed files but no report/summary |
| `.claude/settings.json` | Turns on the three Claude Code hooks and permission rules (push = ask) |

## Files changed
None (new project).

## Files deleted
None.

## Files only read or touched (not changed)
| File | Why it was opened |
|---|---|
| Owner's build prompt (uploaded text file) | The request |
| Claude API skill docs (outside the project) | Correct model name and request format for the optional AI Hinglish |
| `node_modules/@anthropic-ai/sdk/package.json` | Check installed version to pin it |

## Endpoints added
16, all listed in `SECURITY_AUDIT.md` and `PUSH_REPORT.md`.

## New dependencies
- `web-push` 3.6.7 — sends phone notifications (encryption the push services require; not safe to hand-write).
- `@anthropic-ai/sdk` 1.18.x — only used if `ANTHROPIC_API_KEY` is set, for better Hinglish.
Everything else uses Node.js built-ins (including the database).

## Tests and security audit
- `npm test`: 20 passed / 0 failed
- `npm audit --omit=dev`: 0 vulnerabilities
- `SECURITY_AUDIT.md` updated: yes (first full audit)
- Hand test in a browser at iPad and Pixel 7 sizes: login, add staff, create tasks, Hinglish, staff view, highlight, done-confirm all worked; no console errors except the expected "not logged in" check on the login page.
- Fixed during the check: staff colours were blocked by the strict Content-Security-Policy; now set in a CSP-safe way (policy not weakened).
- Hardened during the audit: push sign-up now only accepts the real push services (Google, Mozilla, Apple, Microsoft).

## Things the owner should know
- Real use needs HTTPS (see README) — notifications and voice recording don't work on plain http except on `localhost`.
- Use 6-digit PINs if the app is reachable from the internet (risk R2).
- Back up the `data/` folder.
- Phone read-aloud quality depends on the phone having a Hindi voice installed.
- Push notifications and voice recording were not tested on a real phone (needs HTTPS + real device).
