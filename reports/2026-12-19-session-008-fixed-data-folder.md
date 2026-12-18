# Change Report — Session 008 — 2026-12-19 — Keep data in one fixed folder

**Task asked by owner:** "I changed my password, but after a new push it was back to the old one." Owner approved the fix: keep data in one fixed place.
**Cause:** data (password, staff, tasks) was saved in a `data` folder inside the app folder. Each new ZIP download is a new folder without it, so the app started empty and re-created Keshav/Keshav. Nothing was ever reset on GitHub.
**Result:** fixed. The start files now keep data in `KaamData` in the user's own folder; new downloads reuse it. Old `data` is copied there automatically the first time.

## Files added
| File | What it does / why it was added |
|---|---|
| `reports/2026-12-19-session-008-fixed-data-folder.md` | This report |

## Files changed
| File | What changed and why (simple words) |
|---|---|
| `START-WINDOWS.bat` | Uses `%USERPROFILE%\KaamData` for data; copies an existing `data` folder there the first time |
| `START-MAC.command` | Same with `~/KaamData` |
| `server/index.js` | Prints the data folder path in the black window at start |
| `README.md` | Where data lives, how to update, back it up |
| `SECURITY_AUDIT.md` | Session 008 check; R7 backup note updated |
| `sessionsummary.md` | Session 008 entry at the top |
| `PUSH_REPORT.md` | Regenerated before the push |

## Files deleted
None.

## Files only read or touched (not changed)
| File | Why it was opened |
|---|---|
| `sessionsummary.md`, `RULES.md`, `BUILD_MANUAL.md` | Mandatory start-of-session check |
| `server/db.js` | Confirmed `DATA_DIR` setting is used for database + voice notes |

## Endpoints added / changed / removed
None.

## New dependencies
None.

## Tests and security audit
- `npm test`: 28 passed / 0 failed
- `npm audit --omit=dev`: 0 vulnerabilities
- `SECURITY_AUDIT.md` updated: yes
- Mac start file tested twice with a fake home folder: (1) old `data` with a changed password + a staff member → copied to `KaamData`, changed password logs in, staff kept; (2) a fresh download with no `data` → used `KaamData`, no default admin re-created, own password logs in.
- Windows .bat: checked line by line (can't run Windows here).

## Things the owner should know
- Before the first run of the new version, put your **old** `data` folder (the one with your own password) into the new app folder; it is then copied to `KaamData` once. If you already started a new copy that made Keshav/Keshav, that one sits in its own `data` folder — replace it with your old `data` folder before starting the updated start file.
- Back up `KaamData` from time to time.
