# Change Report — Session 004 — 2026-12-18 — Double-click start files

**Task asked by owner:** "Do it yourself, get it to me ready" — owner couldn't find the terminal / setup code.
**Result:** done as far as possible from here. No computer of the owner's is connected to this session, so I can't install it on their machine. Instead the app now starts with one double-click and shows the setup code in that window.

## Files added
| File | What it does / why it was added |
|---|---|
| `START-WINDOWS.bat` | Double-click on Windows: installs Node.js with winget if missing, downloads the app's parts the first time, starts the app, opens the browser |
| `START-MAC.command` | Same for Mac (opens nodejs.org if Node.js is missing) |
| `.gitattributes` | Keeps Windows line endings for the .bat and Unix ones for the Mac file and git hook, so both run after downloading |
| `reports/2026-12-18-session-004-double-click-start.md` | This report |

## Files changed
| File | What changed and why (simple words) |
|---|---|
| `server/index.js` | At start, prints the address for this computer and the "Same Wi-Fi" address(es) for phones, plus "don't close this window" |
| `README.md` | New "Easiest start (no typing)" section at the top of setup |
| `SECURITY_AUDIT.md` | Session 004 check: start files use plain http (`COOKIE_SECURE=0`) — fine to try / private Wi-Fi, HTTPS for real use |
| `sessionsummary.md` | Session 004 entry at the top |
| `PUSH_REPORT.md` | Regenerated before the push |

## Files deleted
None.

## Files only read or touched (not changed)
| File | Why it was opened |
|---|---|
| `sessionsummary.md`, `RULES.md`, `BUILD_MANUAL.md` | Mandatory start-of-session check |
| `package.json` | Start scripts reuse `npm start` |

## Endpoints added / changed / removed
None.

## New dependencies
None (Node.js itself is installed on Windows from the official winget package).

## Tests and security audit
- `npm test`: 27 passed / 0 failed
- `npm audit --omit=dev`: 0 vulnerabilities
- `SECURITY_AUDIT.md` updated: yes
- `START-MAC.command` run on a fresh copy (Linux, `open` replaced by a stub): downloaded parts, started, printed setup code and addresses, page loaded, `setupNeeded: true`.
- `START-WINDOWS.bat` could **not** be run here (no Windows); checked line by line.

## Things the owner should know
- Windows may show "Windows protected your PC" → More info → Run anyway. Mac: first time right-click → Open.
- After Windows installs Node.js, double-click the start file a second time.
- Keep the black window open; closing it stops the app.
