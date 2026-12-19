# Session Summaries

Newest session on **top**. Every agent must read the **last 15** before starting
(`npm run summaries`). Format is in `BUILD_MANUAL.md` step 6.

## Session 010 — 2026-12-19 — Phone login, admins, nested menu, motion, 8 themes
**Asked:** Phone-number-based login for staff and admins (more secure), main admin can create admins, smoother transitions/effect, left panel as the main nested menu (themes, settings, admins, staff, groups inside), better themes.
**Done:** Owner chose phone + PIN/password (no SMS) and the nested menu. Migration v4 (phone unique, is_owner, must_change). Staff: phone → 6-digit PIN (old PINs still work). Admin: phone + password; username only before a phone exists. Forced first-login setup enforced server-side. Main admin manages admins (temp password, reset, switch off). Public staff-name list removed. Admin UI rebuilt: nested menu, breadcrumb, pages (new, list, staff, groups, admins, account, theme, notify), phone FAB. Page/card/pop-up animations, ripple. 8 themes with live preview cards.
**Files:** see `reports/2026-12-19-session-010-phone-login-admins-menu.md`
**Tests / audit:** `npm test` 34/34; `npm audit` 0; 23 endpoints audited; R1 fixed, R2/R9 reduced.
**Open problems / next steps:** Existing staff must get phone numbers (UI warns). Optional SMS OTP not built (owner said no for now). Staff screen itself unchanged. HTTPS hosting, real-phone and Windows tests still pending.
**Notes for next agent:** Admin routes need `{ setupOk: true }` to work during forced setup; 'owner' access = main admin. Use `go(page, group)` in admin.js for navigation; menu built in `drawMenu()`. Kaam.api treats 401 as logout — use 403 for wrong passwords. Theme ids: graphite, midnight, gold, plum, emerald, nord, paper, latte (onyx/sand mapped).

## Session 009 — 2026-12-19 — TaskHub name, groups panel, logo
**Asked:** Rename app to TaskHub; groups as a sequential tab on the left near the logo that can be shown/hidden; create a logo.
**Done:** Visible name TaskHub (titles, header, sign-in, manifest, notifications, README). Left groups panel in admin: toggle next to logo, numbered groups in owner order with staff + late counts; selecting filters task list, staff tab and picker; remembered open/closed on desktop, slide-in on phones. Group order: migration v3 `position` + `move: up/down` on PATCH groups, ↑ ↓ in Staff tab. New hub-style logo (`logo` icon + `public/icon.svg`).
**Files:** see `reports/2026-12-19-session-009-taskhub-groups-panel-logo.md`
**Tests / audit:** `npm test` 29/29; `npm audit` 0; 20 endpoints.
**Open problems / next steps:** Internal names (folder `kaam-app`, cookie `kaam_sid`, header `X-Kaam`, `Kaam` JS object) intentionally unchanged. Staff screen has no groups panel (not needed). HTTPS hosting, real-phone and Windows tests pending.
**Notes for next agent:** Group filter state is `currentGroup` in `admin.js` (`'all' | 'none' | id`); `sections()` and `renderTasks()` respect it — new admin views should too. Sidebar is `#sidebar`, desktop collapse = `body.side-closed`, phone drawer = `body.side-open`.

## Session 008 — 2026-12-19 — Keep data in one fixed folder
**Asked:** Owner's changed password went back to Keshav after downloading a new version. Owner approved keeping data in one fixed place.
**Done:** Cause: `data/` lived inside each downloaded app folder. Start files now set `DATA_DIR` to `KaamData` in the user's home folder (copying an old `data` folder there once). Server prints the data path at start. README update/backup notes.
**Files:** see `reports/2026-12-19-session-008-fixed-data-folder.md`
**Tests / audit:** `npm test` 28/28; `npm audit` 0; Mac start file tested for copy + reuse; no endpoint change.
**Open problems / next steps:** Windows .bat still untested on real Windows. HTTPS hosting, real-phone test pending. No automatic backup.
**Notes for next agent:** Never put user data inside the app folder for the double-click flow. `DATA_DIR` env still overrides everything (tests rely on it). Owner updates by downloading the ZIP — keep that path working.

## Session 007 — 2026-12-19 — Professional UI + theme options
**Asked:** Owner found the UI bubbly/kiddish and emoji-heavy; wanted a professional, sharper look, a few emojis only for tasks, and theme options (not the blue look).
**Done:** CSS rewritten flat and sharp; 5 themes (Graphite default, Paper, Onyx Amber, Plum, Sand) chosen in Settings, saved per device via `public/theme.js` + localStorage. Decorative emojis replaced by a small line-icon set (`Kaam.ic`, `<i data-ic>` placeholders). Task pictures kept. Screens only.
**Files:** see `reports/2026-12-19-session-007-professional-ui-themes.md`
**Tests / audit:** `npm test` 28/28; `npm audit` 0; no endpoint change; CSP unchanged.
**Open problems / next steps:** Theme is per device, not shared to staff devices (would need an endpoint — ask owner if wanted). HTTPS hosting, real-phone test, Windows .bat test still pending. Owner should change the Keshav password.
**Notes for next agent:** No decorative emojis in UI text — use `Kaam.ic(name)` / `<i data-ic="name">` (icons listed in `common.js`). Theme colours are CSS variables per `[data-theme]` at the top of `style.css`; urgency colours `--late/--soon/--today/--later/--done` must stay meaningful in every theme. Owner prefers sober, business-like UI.

## Session 006 — 2026-12-18 — Settings, password change, staff groups
**Asked:** Owner wanted in-app settings, proper dialog boxes, password change, and groups to divide staff into sections.
**Done:** ⚙️ Settings tab (password change with current password, notifications, logout, red warning/dot while password is still Keshav). Staff groups: create/rename/delete (staff kept on delete). Staff tab in sections; add/edit staff in pop-up forms (name, group, new PIN, on/off switch). New-task picker grouped; task list filter by group or person. New generic `Kaam.form()` pop-up. DB migration v2.
**Files:** see `reports/2026-12-18-session-006-settings-groups.md`
**Tests / audit:** `npm test` 28/28; `npm audit` 0; 20 endpoints audited (4 new, admin only).
**Open problems / next steps:** Owner should change the Keshav password. Not built (not asked): assigning one task to a whole group at once; staff changing their own PIN. Windows .bat and HTTPS hosting still pending.
**Notes for next agent:** Use `Kaam.form({ fields, submit })` for any new settings/edit screens — errors thrown in `submit` show inside the pop-up. Group colours come from the same palette as staff. `GET /api/staff` now returns `{ staff, groups }`.

## Session 005 — 2026-12-18 — Default admin Keshav / Keshav
**Asked:** Owner couldn't log in and asked for a fixed admin login: Keshav / Keshav.
**Done:** `server/setup.js` now creates admin `keshav` (shown as Keshav) with password `Keshav` when no admin exists; never resets it; warns in the server window while unchanged. Removed the setup-code page and `POST /api/setup` (16 endpoints again). Login page opens Admin login when there are no staff.
**Files:** see `reports/2026-12-18-session-005-default-admin.md`
**Tests / audit:** `npm test` 25/25; `npm audit` 0; risk R9 (known default password) accepted by owner and documented.
**Open problems / next steps:** Owner should change the password (`npm run create-admin -- keshav`, min 10). No in-app "change password" screen yet — good candidate if the owner asks. Windows .bat still untested on real Windows; HTTPS hosting still not set up.
**Notes for next agent:** Default credentials can be overridden with `KAAM_ADMIN_USER` / `KAAM_ADMIN_PASSWORD`. Don't remove the "never reset once an admin exists" rule — it protects a changed password.

## Session 004 — 2026-12-18 — Double-click start files
**Asked:** Owner couldn't find the terminal / setup code and asked me to get it ready for them.
**Done:** No owner computer is attached to the session, so added `START-WINDOWS.bat` and `START-MAC.command`: install/check Node.js, `npm install` first time, start app with `COOKIE_SECURE=0`, open browser. Server now prints local + same-Wi-Fi addresses. README "Easiest start" section. `.gitattributes` for line endings.
**Files:** see `reports/2026-12-18-session-004-double-click-start.md`
**Tests / audit:** `npm test` 27/27; `npm audit` 0; no endpoint changes; Mac script tested on Linux with stub `open`; Windows .bat not runnable here.
**Open problems / next steps:** .bat untested on real Windows. Real hosting with HTTPS for staff phones (push + mic) still not set up — needs a server/domain from the owner. Real-phone test still pending.
**Notes for next agent:** Owner is not technical — give click-by-click steps, avoid terminal where possible. Start files use plain http on purpose (local/private Wi-Fi); keep `npm start` + HTTPS as the real-use path.

## Session 003 — 2026-12-15 — First-time admin setup page
**Asked:** Owner asked for the login username/password; none existed (only throwaway test accounts). Owner chose to create the admin from a setup page in the app.
**Done:** When no admin exists, the server prints a one-time 10-character setup code and the login page shows "Pehli baar setup" (code + username + password twice). New endpoint `POST /api/setup` (first run only, code + lockout + CSRF + transaction); `GET /api/login-staff` now returns `{ staff, setupNeeded }`. `npm run create-admin` stays as the password-reset tool.
**Files:** see `reports/2026-12-15-session-003-first-time-setup.md`
**Tests / audit:** `npm test` 27/27 (7 new in `test/setup.test.js`); `npm audit` 0; `SECURITY_AUDIT.md` now 17 endpoints, new risk R8.
**Open problems / next steps:** Real-phone HTTPS test of push + mic still pending. No password-reset screen in the app (terminal only) — owner hasn't asked for one.
**Notes for next agent:** `Kaam.api()` treats ANY 401 as "logged out" and reloads to `/` — for wrong codes or wrong-input answers on pages that are already public, use 403/400, not 401. The setup code lives only in memory (`server/setup.js`); tests read it via `setup.currentCode()`.

## Session 002 — 2026-12-14 — Dark vibrant UI + proper login page
**Asked:** Easier, more modern screens with a dark, vibrant theme and a proper login page.
**Done:** All screens restyled (dark background, purple→blue brand, bright urgency colours, bigger touch targets). New login page with Staff/Admin switch, ⭐ last staff first, shaking red PIN dots on a wrong PIN, keyboard PIN entry, show-password. Staff: colour chips filter tasks, big Ho gaya button, in-app pop-ups and messages. Admin: bottom tab bar on phones, step cards with ✔, highlighted time chips with the date in words, filters, in-app pop-ups instead of browser alert/confirm/prompt. Screens only.
**Files:** see `reports/2026-12-14-session-002-dark-ui-login.md`
**Tests / audit:** `npm test` 20/20; `npm audit` 0; no endpoint changes; CSP unchanged; `SECURITY_AUDIT.md` updated.
**Open problems / next steps:** Real-phone HTTPS test of push + mic still pending. Open risks R1–R7 unchanged.
**Notes for next agent:** Use `Kaam.toast()` / `Kaam.modal()` from `public/common.js` — never browser alert/confirm/prompt. Colours are CSS variables at the top of `style.css`; `--c` on a card/element = its urgency/staff colour (set with `cssColor` or `style.setProperty`, never `style=""`). Tabbar is fixed at the bottom below 720 px (`body.has-tabbar`).

## Session 001 — 2026-12-09 — First build of the Kaam app
**Asked:** Task app for staff who can't read much: Hinglish helper, voice notes with the task highlighted, colour-coded due alerts, push notifications, phone/tablet first, room for attendance/billing. Plus rules, manual, security audit, accountability reports, no-auto-push hook + push report, session summaries.
**Done:** Whole app built (Node 22 + built-in SQLite, plain HTML/JS, 16 endpoints). Staff: tap name + PIN, colour cards (red/orange/yellow/green/grey), Suno/Padho with card highlight, Shuru, Ho gaya with confirm, notifications. Admin: 4-step new task with Hinglish + icon + quick due times + voice note, task list with filters, staff management. Due watcher sends 🟠/🔴 notifications every minute. Rules/manual/audit/hooks set up.
**Files:** see `reports/2026-12-09-session-001-initial-build.md`
**Tests / audit:** `npm test` 20/20 pass; `npm audit` 0 vulnerabilities; full audit in `SECURITY_AUDIT.md`.
**Open problems / next steps:** Not tested on real phones over HTTPS (push + mic). No git remote yet; nothing committed or pushed — owner to decide. Open risks R1–R7 in `SECURITY_AUDIT.md` (short PINs, no built-in HTTPS, no backups). Offline Hinglish rules are basic — owner edits the text; AI mode needs `ANTHROPIC_API_KEY`.
**Notes for next agent:** All endpoints are in `server/api.js` — keep it that way. CSP blocks inline styles: use `cssColor` in `Kaam.el()` or CSS classes, never `style=""`. DB changes = new entry at end of `MIGRATIONS`. Pushing needs `npm run push-report` committed + owner's yes (`KAAM_PUSH_APPROVED=yes` only after that).
