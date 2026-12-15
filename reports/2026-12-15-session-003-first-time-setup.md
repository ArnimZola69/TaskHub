# Change Report — Session 003 — 2026-12-15 — First-time admin setup page

**Task asked by owner:** "What is the username and password?" → none existed. Owner chose: create the admin login from a setup page in the app ("as admin").
**Result:** done. On first start the server prints a one-time code; the login page shows a setup form; the owner creates their admin and is logged in.

## Files added
| File | What it does / why it was added |
|---|---|
| `server/setup.js` | Makes and checks the one-time setup code (kept only in server memory, printed in the server window, deleted after use) |
| `test/setup.test.js` | 7 security tests for the setup: CSRF, wrong code, lockout, weak password, success, can never run twice |
| `reports/2026-12-15-session-003-first-time-setup.md` | This report |

## Files changed
| File | What changed and why (simple words) |
|---|---|
| `server/api.js` | New endpoint `POST /api/setup` (only while no admin exists, needs the code, 5 tries per 15 min). `GET /api/login-staff` now also says `setupNeeded` yes/no |
| `server/index.js` | Prints the setup code box at start when there is no admin (replaces the old "run create-admin" message); removed an unused import |
| `public/index.html` | Setup form: code, username, password twice |
| `public/login.js` | Shows only the setup form when no admin exists; checks both passwords match; clear messages; reads the new `login-staff` reply shape |
| `README.md` | New "Create your admin login" steps |
| `SECURITY_AUDIT.md` | Endpoint 17 row, new risk R8, Session 003 check, date |
| `sessionsummary.md` | Session 003 entry at the top |
| `PUSH_REPORT.md` | Regenerated before the push |

## Files deleted
None.

## Files only read or touched (not changed)
| File | Why it was opened |
|---|---|
| `sessionsummary.md`, `RULES.md`, `BUILD_MANUAL.md` | Mandatory start-of-session check |
| `server/cli.js` | Checked: `create-admin` still works as the password-reset tool |
| `test/security.test.js` | Run; still 20/20 |

## Endpoints added / changed / removed
- Added: `POST /api/setup` (public, first run only) — owner approved the setup-page option.
- Changed: `GET /api/login-staff` reply is now `{ staff: [...], setupNeeded }` instead of a plain list.

## New dependencies
None.

## Tests and security audit
- `npm test`: 27 passed / 0 failed (20 old + 7 new)
- `npm audit --omit=dev`: 0 vulnerabilities
- `SECURITY_AUDIT.md` updated: yes
- Browser test (phone size, fresh database): setup form shown, wrong code message shown, right code → logged in as admin, setup form never shown again.
- Fixed during the test: a wrong code first answered 401, which the app treats as "logged out" and reloads the page, hiding the error. Now 403.

## Things the owner should know
- Look at the server window right after `npm start` for the code. If you restart before finishing, use the new code.
- Create the admin straight after the first start (risk R8).
