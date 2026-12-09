# Instructions for AI agents (Claude Code loads this automatically)

**Before any work:** read `RULES.md`, `BUILD_MANUAL.md` and the **last 15 session
summaries** in `sessionsummary.md`. This is mandatory for every new session and
every new build. Then follow `BUILD_MANUAL.md` step by step.

Short version of the rules:
- Real work depends on this app: build only what was asked, keep endpoints few,
  no decoration, explain everything simply.
- Security audit of **every** endpoint after each build → `SECURITY_AUDIT.md`.
- Every finished task needs a change report in `reports/` (every file changed or
  touched, explained simply) and a new entry at the top of `sessionsummary.md`.
- **Never push without the owner's explicit yes** for that push, and only after
  `npm run push-report`. Never skip or edit git hooks.

Project map: `README.md` (what the app is and how to run it).
