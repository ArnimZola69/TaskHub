# RULES — read before every build session

This app is used for **real work by real staff**. A bug can mean missed work,
lost money or leaked data. These rules apply to every person and every AI agent
that changes this project. If a rule and a request conflict, **stop and ask the owner**.

Write everything (code comments, reports, summaries) in **simple words**. The
owner must be able to understand every point without a programmer.

---

## 1. Start of every session (mandatory)

1. Read the **last 15 session summaries** in `sessionsummary.md`
   (`npm run summaries` prints them; Claude Code shows them automatically at start).
2. Read this file and `BUILD_MANUAL.md`.
3. Run `npm test`. If anything fails, fix that first or tell the owner.
4. Say in one short line what you understood from the summaries before you start.

No new build, feature or fix starts before steps 1–4.

## 2. What to build (scope rules)

- Build **only** what the owner asked for. No extra features "for later".
- **Limited endpoints.** Every API endpoint lives in `server/api.js`. Add one only
  when a requested feature cannot work without it. No endpoints for unused
  branches, test-only routes, debug routes or "admin tools" nobody asked for.
- **No unnecessary looks or mechanics.** No animations, themes, sounds, charts or
  libraries unless they help staff understand a task. Colour is allowed only
  as meaning (red late, orange due soon, yellow today, green later, grey done).
- Staff screens: big buttons, icons, Hinglish, voice. Never add reading-heavy
  screens or menus for staff.
- New dependencies need a reason written in the change report. Prefer Node.js
  built-ins.
- Future modules (attendance, billing) go through `server/events.js` and new
  migrations in `server/db.js` — see `integrations/README.md`. Do not
  rewrite task code to add them.

## 3. Security layer (mandatory for every change)

Every endpoint must have, in this order:
1. **CSRF check** (`X-Kaam: 1` header + same Origin) for anything that changes data — done centrally in `handleApi`.
2. **Login check** — `access` is `public`, `user` or `admin`. `public` needs a written reason in `SECURITY_AUDIT.md`.
3. **Ownership check** — staff may only see or change their own data (`loadTaskFor`).
4. **Input check** — every field through `server/security.js` helpers (length, type, allowed values). Never pass user text into SQL strings; always `?` placeholders.
5. **Size limit** on every body.
6. **No secret in responses or logs** (no hashes, tokens, stack traces).

Other security rules:
- Secrets (API keys, passwords) only in environment variables. Never in code, git, reports or chat.
- Never weaken the Content-Security-Policy, cookie flags, rate limits or hooks to "make something work". Find another way or ask.
- Never read or copy the real database or audio files in `data/`.

## 4. Security audit after every build (mandatory)

When a build is finished, before the change report:
1. Run `npm test` — all tests must pass. Add a test for every new endpoint or rule.
2. Run `npm audit --omit=dev` — fix or report every finding.
3. Re-check **every endpoint** (not only new ones) against section 3 and update the table in `SECURITY_AUDIT.md` with the date.
4. Write any risk you could not fix under "Open risks" in plain words.

## 5. Accountability layer (mandatory for every finished task)

A task is **not finished** until both exist:

1. **Change report** — new file `reports/YYYY-MM-DD-session-NNN-<short-name>.md`
   made from `reports/CHANGE_REPORT_TEMPLATE.md`. It lists **every file
   added, changed, deleted or only read/touched**, and for each one *what* and
   *why* in one or two simple sentences.
2. **Session summary** — new entry at the **top** of `sessionsummary.md`
   (format in `BUILD_MANUAL.md`), written for the next agent.

A Claude Code hook (`scripts/check-accountability.js`) refuses to let the agent
stop while files are changed and these two are missing. Do not work around it.

## 6. Git and push rules

- **No automatic pushes. Ever.** Every push needs the owner's clear "yes" in
  the conversation for *that* push. Approval for one push is not approval for the next.
- Before asking: run `npm run push-report`, read `PUSH_REPORT.md` (app map +
  what changed), commit it, and show the owner its summary.
- The `pre-push` git hook blocks the push if `PUSH_REPORT.md` is missing or
  out of date, or if `sessionsummary.md` or a `reports/` file is missing from
  the pushed commits. It then asks the owner to type `PUSH`.
- Agents may set `KAAM_PUSH_APPROVED=yes` **only** after the owner said yes;
  Claude Code still shows the owner a permission prompt for every `git push`.
- Never use `--no-verify`, never change `core.hooksPath`, never edit or delete
  `.githooks/` or `.claude/settings.json` without the owner asking.
- Never force-push, never rewrite pushed history.
- Never commit `data/`, `.env`, keys or `node_modules/`.
