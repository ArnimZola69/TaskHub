# Security Audit

**Last full audit:** 2026-12-19 (Session 010, phone login, main admin + admins, new menu). Previous: 2026-12-19 (Session 009), 2026-12-19 (Session 008), 2026-12-19 (Session 007), 2026-12-18 (Session 006), 2026-12-18 (Session 005), 2026-12-18 (Session 004), 2026-12-15 (Session 003), 2026-12-14 (Session 002), 2026-12-09 (Session 001).
**How:** every endpoint read line by line + `npm test` (34 automated security tests in
`test/security.test.js`, `test/default-admin.test.js` and `test/accounts.test.js`, all passing) + `npm audit --omit=dev` (0 vulnerabilities).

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

## Endpoint table (all 23 endpoints)
Access: public · user (any login) · admin · owner (main admin only). Every admin endpoint except the 4 marked "setup" is **blocked (403) while an admin still has to add a phone number or replace a temporary password**.

| # | Endpoint | Who | Checks | Result |
|---|---|---|---|---|
| 1 | `POST /api/login` | public | CSRF, 2 KB, phone format check; staff = phone + PIN, admin = phone + password; username only for an admin with no phone yet (first login); same error for unknown number / wrong secret; lockout 5 per account+device, 20 per device; constant-time compare | OK (R2) |
| 2 | `POST /api/logout` | public | CSRF; deletes session on server | OK |
| 3 | `GET /api/me` | user, setup | Own data only (name, role, colour, phone). Admins also get main-admin flag, setup flags, username, `defaultPassword` yes/no. Never hashes | OK |
| 4 | `POST /api/account/password` | admin, setup | Current password required (403 wrong, 5 wrong → 15 min lock), new ≥10 and different, clears "must change", logs out other devices | OK |
| 5 | `POST /api/account/phone` | admin, setup | Current password required (same lock), phone format, phone unique across all users | OK |
| 6 | `GET /api/admins` | owner | List without hashes | OK |
| 7 | `POST /api/admins` | owner | CSRF, name 1–40, phone format + unique, temporary password ≥10, new admin must change it at first login, max 20 admins | OK |
| 8 | `PATCH /api/admins/:id` | owner | Not self, not the main admin (403). Name, phone (unique), switch off (logs out + removes push), reset password (temporary, must change, logs out) | OK |
| 9 | `GET /api/staff` | admin | Staff (with phone) + groups, no hashes | OK |
| 10 | `POST /api/staff` | admin | CSRF, name 1–40, phone format + unique, **6-digit PIN, easy PINs refused**, group must exist | OK |
| 11 | `PATCH /api/staff/:id` | admin | Staff-only target, phone unique, new PIN 6 digits (logs out), switch off (logs out + removes push), group exists | OK |
| 12 | `POST /api/groups` | admin | CSRF, name 1–30, no duplicates, max 50, added last in order | OK |
| 13 | `PATCH /api/groups/:id` | admin | Rename (no duplicates) and/or `move: up/down` (fixed values, transaction) | OK |
| 14 | `DELETE /api/groups/:id` | admin | Staff kept, become "no group" | OK |
| 15 | `GET /api/tasks` | user | Staff: own tasks only, no English owner text, no group. Admin: all. Row limits | OK |
| 16 | `POST /api/tasks` | admin | Text 1–500, icon from fixed list, sane due date, active staff | OK |
| 17 | `PATCH /api/tasks/:id` | user | Staff: own task, only `status` doing/done. Admin: each field checked, fixed column names | OK |
| 18 | `DELETE /api/tasks/:id` | admin | Also deletes the voice file | OK |
| 19 | `POST /api/tasks/:id/audio` | admin | 3 MB, 5 audio types, real bytes checked, random name, mode 600 | OK |
| 20 | `GET /api/tasks/:id/audio` | user | Own task only (404 otherwise), stored type + `nosniff`, `no-store` | OK |
| 21 | `POST /api/translate` | admin | 500 chars, 30/min per admin | OK (R4) |
| 22 | `GET /api/push/key` | user | Public VAPID key only | OK |
| 23 | `POST /api/push/subscribe` | user | Only real push services' https hosts, key format, max 5 devices | OK |

Removed in Session 010: `GET /api/login-staff` (public list of staff names).

## Session 010 check (phone login, main admin, admins, new menu)
- Owner chose phone + PIN/password without SMS codes. Login IDs are now phone numbers; the public staff-name list is removed (**R1 fixed**). New staff PINs must be 6 digits and not easy patterns (older 4-digit PINs still work until changed).
- Main admin (owner) role: only they can list/add/edit/switch off/reset admins; they can not lock themselves out through the admin endpoints.
- First login (default Keshav, or any admin with a temporary password / no phone) is **forced** to add a phone and choose a new password; the server blocks all other admin endpoints until then (**R9 much reduced**: the default password only works once, for setup).
- Username login stops working as soon as that admin has a phone number.
- 4 new endpoints, 1 removed, migration v4 (`phone` unique, `is_owner`, `must_change`). 34 tests incl. 4 new account tests. Screens only otherwise; CSP unchanged.
- Phone numbers are personal data: stored only in the local database (`KaamData`), shown only to admins (staff see none). Back-ups of `KaamData` contain them — keep back-ups private.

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
- **R1 — (fixed in Session 010)** Staff names are no longer shown before login.
- **R2 — PIN guessing.** Login now needs the right phone number *and* PIN; new PINs are 6 digits; lockout per number and per device. Someone who knows a staff member's number and tries from many devices could still guess slowly. Keep the app on private Wi-Fi / behind HTTPS.
- **R3 — Lockout memory resets on restart.** Counters are in memory. Small risk; restarting the app clears them.
- **R4 — AI translation sends task text to Anthropic** (only if `ANTHROPIC_API_KEY` is set). Off by default. Don't put private customer data in task text if it's on.
- **R5 — HTTPS is not built in.** (The double-click start files run plain http for easy local use.) Must run behind an HTTPS proxy (e.g. Caddy) for real use; push notifications and the microphone only work on HTTPS. Don't set `COOKIE_SECURE=0` in real use.
- **R6 — `TRUST_PROXY=1`** must only be set when the app is behind a proxy; otherwise people could fake their IP to dodge the login lock.
- **R9 — Default admin password (reduced).** `Keshav` / `Keshav` only works for the very first login, which is forced to set a phone number and a new password before anything else is allowed. Set it up straight after installing.
- **R7 — Backups.** `KaamData` (or `data/` when started with `npm start`) holds the database + voice notes and is not backed up by the app. Copy it regularly.
