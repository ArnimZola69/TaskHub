# Change Report — Session 005 — 2026-12-18 — Default admin Keshav / Keshav

**Task asked by owner:** "I can't log in yet — make login direct: id Keshav, password Keshav."
**Result:** done. On first start the app creates admin `Keshav` / `Keshav`. The setup-code page is removed. Owner was warned that a fixed password in the code is a security risk (R9) and chose it.

## Files added
| File | What it does / why it was added |
|---|---|
| `test/default-admin.test.js` | 5 tests: Keshav/Keshav works, username any case, password exact, never reset on restart, old setup endpoint gone |
| `reports/2026-12-18-session-005-default-admin.md` | This report |

## Files changed
| File | What changed and why (simple words) |
|---|---|
| `server/setup.js` | Rewritten: creates the default admin when no admin exists; checks if the default password is still used; prints login + warning in the server window |
| `server/api.js` | Removed `POST /api/setup`; `GET /api/login-staff` returns just `{ staff }` |
| `server/index.js` | Calls the default-admin step at start |
| `public/index.html` | Removed the setup-code form |
| `public/login.js` | Removed setup code; opens the Admin login by itself when there are no staff yet |
| `README.md` | Login is now Keshav / Keshav + how to change it |
| `SECURITY_AUDIT.md` | Back to 16 endpoints, Session 005 check, risk R9 replaces R8 |
| `sessionsummary.md` | Session 005 entry at the top |
| `PUSH_REPORT.md` | Regenerated before the push |

## Files deleted
| File | Why |
|---|---|
| `test/setup.test.js` | Tested the removed setup-code endpoint |

## Files only read or touched (not changed)
| File | Why it was opened |
|---|---|
| `sessionsummary.md`, `RULES.md`, `BUILD_MANUAL.md` | Mandatory start-of-session check |
| `server/cli.js` | Confirmed `create-admin` can change Keshav's password |

## Endpoints added / changed / removed
- Removed: `POST /api/setup`. Changed: `GET /api/login-staff` reply shape. Total 16.

## New dependencies
None.

## Tests and security audit
- `npm test`: 25 passed / 0 failed (20 + 5 new; 7 setup tests removed with the feature)
- `npm audit --omit=dev`: 0 vulnerabilities
- `SECURITY_AUDIT.md` updated: yes
- Browser test (phone size, fresh database): Admin login open by default, Keshav/Keshav logs in; restart does not recreate/reset.

## Things the owner should know
- Change the password soon: `npm run create-admin -- keshav`.
- If an admin was already created on your computer earlier (with the setup code), that one stays and Keshav is **not** added. To add Keshav anyway: `npm run create-admin -- keshav` (asks for a password; min 10 characters).
