# Security Audit

**Last full audit:** 2026-12-19 (Session 009, TaskHub name, groups panel, logo). Previous: 2026-12-19 (Session 008), 2026-12-19 (Session 007), 2026-12-18 (Session 006), 2026-12-18 (Session 005), 2026-12-18 (Session 004), 2026-12-15 (Session 003), 2026-12-14 (Session 002), 2026-12-09 (Session 001).
**How:** every endpoint read line by line + `npm test` (29 automated security tests in
`test/security.test.js` and `test/default-admin.test.js`, all passing) + `npm audit --omit=dev` (0 vulnerabilities).

## Protections on every request
| Layer | What it does (simple words) | Where |
|---|---|---|
| Security headers | Browser only runs our own scripts; page can't be put inside other sites; files aren't "guessed" as other types | `server/security.js` `SECURITY_HEADERS` |
| HTTPS-only cookie | Login cookie is `HttpOnly` (scripts can't read it), `SameSite=Strict`, `Secure` | `server/auth.js` |
| CSRF block | Changes need the `X-Kaam: 1` header and same Origin, so other websites can't act as you | `checkCsrf` |
| Login lock | 5 wrong tries per account per device → locked 15 min; 20 per device overall | `attemptLogin` |
| Password storage | PINs and passwords stored only as scrypt hashes; session tokens stored only as SHA-256 | `server/auth.js` |
| Input checks | Every field checked for type, length and allowed values; SQL always uses `?` placeholders | `server/security.js`, `server/api.js` |
| Size limits | JSON max 16 KB, audio max 3 MB, request timeouts | `readBody` |
| Static files | Only files that exist in `public/` at start-up can be served; no `../` tricks | `server/index.js` |
| Errors | Users only see short messages, never code details | `server/index.js` |

## Endpoint table (all 20 endpoints)
| # | Endpoint | Who | Checks | Result |
|---|---|---|---|---|
| 1 | `GET /api/login-staff` | public | Returns only id, first name, colour of active staff. Needed for the tap-your-name login. | OK (see risk R1) |
| 2 | `POST /api/login` | public | CSRF, 2 KB limit, input checks, lockout, same error for unknown user and wrong password, constant-time compare | OK (see risk R2) |
| 3 | `POST /api/logout` | public | CSRF; deletes session on server | OK |
| 4 | `GET /api/me` | user | Returns own id, name, role, colour. Admins also get their username and `defaultPassword` yes/no (never the password or hash). | OK |
| 5 | `GET /api/staff` | admin | Staff list + groups. No PIN hashes returned | OK |
| 6 | `POST /api/staff` | admin | CSRF, name 1–40, PIN 4–6 digits, hashed, group must exist | OK |
| 7 | `PATCH /api/staff/:id` | admin | CSRF, staff-only target (cannot edit admins), group must exist or be empty, new PIN or "off" logs staff out everywhere and removes their push devices | OK |
| 8 | `GET /api/tasks` | user | Staff get only their own tasks, without the English owner text; limit 300/1000 rows | OK |
| 9 | `POST /api/tasks` | admin | CSRF, text 1–500, icon from fixed list, due date within sane range, staff must be active | OK |
| 10 | `PATCH /api/tasks/:id` | user | Staff: own task only, may only send `status` = doing/done. Admin: each field checked; column names fixed in code | OK |
| 11 | `DELETE /api/tasks/:id` | admin | CSRF; also deletes the voice file | OK |
| 12 | `POST /api/tasks/:id/audio` | admin | CSRF, 3 MB limit, 5 allowed audio types, real file bytes checked, random file name, file mode 600 | OK |
| 13 | `GET /api/tasks/:id/audio` | user | Own task only (404 otherwise), stored type + `nosniff`, `no-store` cache | OK |
| 14 | `POST /api/translate` | admin | CSRF, 500 chars, 30/min per admin (limits AI cost) | OK (see risk R4) |
| 15 | `GET /api/push/key` | user | Public VAPID key only (private key never leaves server) | OK |
| 17 | `POST /api/account/password` | admin | CSRF, 2 KB, must give the **current** password (wrong → 403, 5 wrong → locked 15 min), new password min 10 and different, scrypt-hashed. Logs out every other device of that admin; this device gets a fresh session. | OK |
| 18 | `POST /api/groups` | admin | CSRF, name 1–30, no duplicate names (any case), max 50 groups | OK |
| 19 | `PATCH /api/groups/:id` | admin | CSRF; rename (no duplicate names) and/or `move: up/down` (fixed values only; order rewritten inside a transaction); 404 if missing; empty body 400 | OK |
| 20 | `DELETE /api/groups/:id` | admin | CSRF; staff in the group are kept and become "no group" (database `ON DELETE SET NULL`) | OK |
| 16 | `POST /api/push/subscribe` | user | CSRF, 4 KB, only https endpoints of real push services (Google, Mozilla, Apple, Microsoft), key format check, max 5 devices/person | OK |


## Session 009 check (TaskHub name, groups panel, logo)
- Endpoint 19 extended with `move` (only `up`/`down` allowed); new test covers order, no-op at the top, bad values, staff 403. Migration v3 adds `groups.position`. All 20 endpoints re-checked.
- Renamed to TaskHub on screens only. Internal names (`kaam_sid` cookie, `X-Kaam` header) kept on purpose so nobody is logged out and the CSRF check is unchanged.
- Panel open/closed state stored in local storage (no personal data). CSP unchanged.

## Session 008 check (start files: fixed data folder)
- No endpoint or app-logic change; all 20 endpoints unchanged. Server prints the data folder path at start.
- Start files now keep data in `KaamData` in the user's own folder (only that user can read it by default on Windows/Mac). Old `data` is **copied**, not moved, so nothing is lost if the copy fails.
- Updating the app no longer resets the admin to Keshav/Keshav (fixes the owner's report).

## Session 007 check (screens only)
- No endpoint or server change; all 20 endpoints re-checked: unchanged.
- New `public/theme.js` (loaded as a file, no inline script — CSP unchanged). Theme choice is stored in the browser's local storage on that device only (a theme name, nothing personal); unknown values fall back to the default.
- Icons are drawn with the browser's SVG API from fixed shapes in `common.js` (no HTML strings, no outside files).

## Session 006 check (settings, password, groups)
- Owner asked for in-app settings, password change and staff groups/sections. 4 new admin-only endpoints (17–20); all 20 endpoints re-checked; 3 new test groups (28 tests total), including the automatic "staff gets 403 / no login gets 401" check on every new endpoint.
- New database table `groups` + `users.group_id` (migration v2, tested on an existing v1 database).
- Pop-up forms show typed text with `textContent` only. Wrong current password answers 403 (not 401) so the page does not log out.
- R9 can now be fixed in the app: ⚙️ Settings → 🔑 Password badlo. Settings shows a red warning while the password is still Keshav.

## Session 005 check (default admin — owner's request)
- **Owner asked** for a fixed admin login `Keshav` / `Keshav`. Done in `server/setup.js`: created only when **no** admin exists; never re-created or reset after; server window warns while the default password is still in use.
- Removed endpoint `POST /api/setup` and the setup-code page (no longer needed) → back to 16 endpoints. `GET /api/login-staff` now returns `{ staff }` only.
- Login is still scrypt-hashed, locked after 5 wrong tries, same as before. All 16 endpoints re-checked: unchanged.
- **Accepted risk R9 (owner decision)** below.

## Session 004 check (start files)
- No endpoint changes; all 17 re-checked, unchanged. Server only prints extra lines (local addresses) at start.
- `START-WINDOWS.bat` / `START-MAC.command` set `COOKIE_SECURE=0` so login works over plain http on the computer and shop Wi-Fi. This is fine for trying it out / a private Wi-Fi, but anyone on that Wi-Fi could read traffic. For real use run behind HTTPS (see R5) and start with `npm start` instead.
- The Windows file installs Node.js only from the official winget package (`OpenJS.NodeJS.LTS`); the app's parts come from `npm install` using the committed lock file.

## Session 003 check (first-time setup)
- New endpoint 17 `POST /api/setup` (owner approved the setup-page approach). Checked against every rule in RULES.md section 3; 7 new tests in `test/setup.test.js`.
- A wrong setup code returns 403 (not 401) so the login page shows the message instead of reloading.
- All other 16 endpoints re-checked: unchanged.

## Session 002 check (screens only)
- No endpoint, server file or security setting changed. All 16 endpoints re-checked against the table above: unchanged, still OK.
- Content-Security-Policy **not** loosened: no inline styles or scripts, no `innerHTML`, no outside fonts or files. Colours are set through the browser's style API, which the policy allows.
- New: the login screen remembers the **last staff id** in the phone's local storage to show "⭐ Pichhli baar" first. It is only a number, no PIN or token; staff names are already public on that screen (R1).
- Browser alert/confirm/prompt boxes replaced by in-app pop-ups; typed text is shown with `textContent` only (no HTML injection).

## Open risks (not fixed — owner decision needed)
- **R1 — Staff names visible before login.** Anyone who can open the app sees staff first names. Needed so staff can tap their name instead of typing. Fix if needed: run the app only on shop Wi-Fi / VPN.
- **R2 — 4-digit PINs are short.** Lockout stops guessing from one device, but an attacker with many devices/IPs could try more. Advice: use 6-digit PINs, keep the app on private network or behind a login proxy.
- **R3 — Lockout memory resets on restart.** Counters are in memory. Small risk; restarting the app clears them.
- **R4 — AI translation sends task text to Anthropic** (only if `ANTHROPIC_API_KEY` is set). Off by default. Don't put private customer data in task text if it's on.
- **R5 — HTTPS is not built in.** (The double-click start files run plain http for easy local use.) Must run behind an HTTPS proxy (e.g. Caddy) for real use; push notifications and the microphone only work on HTTPS. Don't set `COOKIE_SECURE=0` in real use.
- **R6 — `TRUST_PROXY=1`** must only be set when the app is behind a proxy; otherwise people could fake their IP to dodge the login lock.
- **R9 — Known default admin password (owner's choice).** `Keshav` / `Keshav` is written in the code on GitHub and is short. Anyone who can open the app and knows or guesses it gets full admin. Lockout slows guessing, but this password is easy to guess. **Change it** in ⚙️ Settings → 🔑 Password badlo (or `npm run create-admin -- keshav`), min 10 characters, especially before the app is reachable from outside your Wi-Fi.
- **R7 — Backups.** `KaamData` (or `data/` when started with `npm start`) holds the database + voice notes and is not backed up by the app. Copy it regularly.
