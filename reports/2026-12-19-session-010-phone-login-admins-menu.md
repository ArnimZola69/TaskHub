# Change Report — Session 010 — 2026-12-19 — Phone login, admins, full menu, motion, themes

**Task asked by owner:** More secure, "authentic" login linked to phone numbers for staff and admins; main admin can create admins; smoother transitions with an effect; the left panel as the main menu for everything (themes, settings, admins, staff, groups) with groups nested inside; better themes.
**Owner decisions:** phone + PIN/password **without SMS codes**; **nested menu**.
**Result:** done.

## Files added
| File | What it does / why it was added |
|---|---|
| `test/accounts.test.js` | 4 tests: forced first-login setup, main admin creates admin, reset/switch-off rules, staff phone login + old PINs + phone formats |
| `reports/2026-12-19-session-010-phone-login-admins-menu.md` | This report |

## Files changed
| File | What changed and why (simple words) |
|---|---|
| `server/db.js` | Migration v4: `users.phone` (unique), `is_owner` (main admin), `must_change` (temporary password) |
| `server/security.js` | Phone check (10-digit mobile, +91/0 allowed) and new-PIN check (6 digits, no easy patterns) |
| `server/auth.js` | Logged-in user now carries phone, main-admin flag and "setup needed" |
| `server/api.js` | Login by phone; public staff-name list removed; setup lock for admins; own phone change; main-admin-only admin list/add/edit; staff phone + 6-digit PIN |
| `server/setup.js` | Default Keshav is the main admin and must finish setup at first login |
| `server/cli.js` | Password recovery also clears "must change"; first admin made by CLI becomes main admin |
| `server/events.js` | Lists admin events |
| `public/index.html`, `public/login.js` | Staff: phone number → PIN pad (number remembered on that phone, 6-digit auto-submit). Admin: phone + password (username only before a phone is set) |
| `public/admin.html`, `public/admin.js` | Rebuilt around a nested left menu (Tasks / Team / Settings, groups inside Sab kaam and Staff), breadcrumb, separate pages (Groups, Admins, Account, Theme, Notifications), forced setup pop-up, admin management, staff phone numbers + "phone missing" warning, phone "+" button, theme cards with live preview |
| `public/common.js` | 8 themes (old names mapped), pop-up close animation, locked pop-ups, tap ripple, phone formatting |
| `public/theme.js` | Maps old theme names (onyx → gold, sand → latte) |
| `public/style.css` | 8 themes, menu, lists, tags, preview cards, page/card/pop-up animations, ripple, smooth theme change; all motion off with "reduce motion" |
| `test/security.test.js`, `test/default-admin.test.js` | Updated for phone login and 6-digit PINs; new checks for bad phones, used phones, easy PINs, removed name list |
| `README.md` | New login, admins, menu, themes |
| `SECURITY_AUDIT.md` | New 23-endpoint table, Session 010 check, R1 fixed, R2/R9 updated |
| `sessionsummary.md` | Session 010 entry |
| `PUSH_REPORT.md` | Regenerated before the push |

## Files deleted
None.

## Files only read or touched (not changed)
| File | Why it was opened |
|---|---|
| `sessionsummary.md`, `RULES.md`, `BUILD_MANUAL.md` | Mandatory start-of-session check |
| `public/staff.js`, `public/staff.html` | Checked the staff screen still works after phone login (unchanged) |

## Endpoints added / changed / removed
- Added: `POST /api/account/phone`, `GET /api/admins`, `POST /api/admins`, `PATCH /api/admins/:id`.
- Removed: `GET /api/login-staff`.
- Changed: `POST /api/login` (phone), `GET /api/me` (flags), `POST/PATCH /api/staff` (phone, 6-digit PIN), `POST /api/account/password` (clears temporary flag). Total 23.

## New dependencies
None.

## Tests and security audit
- `npm test`: 34 passed / 0 failed
- `npm audit --omit=dev`: 0 vulnerabilities
- `SECURITY_AUDIT.md` updated: yes (full endpoint table rewritten)
- Browser test (desktop 1280px + phone): fresh install → Keshav forced setup (no cancel) → groups, staff with phones, easy PIN refused inside the pop-up, tasks, add admin, menu group filter, theme switch; phone menu drawer; staff login by phone + PIN and remembered number. No browser errors (only the intended 400 for the easy PIN).

## Things the owner should know
- **Every existing staff member needs a mobile number** before they can log in again: Team → Staff shows a warning and "Phone nahi" on each one — tap Edit and add it. Their old PIN keeps working.
- **You (Keshav)** will be asked once for your mobile number (and a new password if you never changed it). After that, log in with your number.
- No SMS check: the app trusts the number you type. Switch on SMS codes later if you want (needs an SMS account).
