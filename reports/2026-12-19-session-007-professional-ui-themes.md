# Change Report — Session 007 — 2026-12-19 — Professional UI + theme options

**Task asked by owner:** UI too bubbly/kiddish and emoji-heavy; make it professional and sharper, keep some emojis for tasks, and give theme options instead of the "blue hospital" look.
**Result:** done. Screens only — no server, endpoint or database change.

## Files added
| File | What it does / why it was added |
|---|---|
| `public/theme.js` | Applies the saved theme before the page draws (no colour flash) |
| `reports/2026-12-19-session-007-professional-ui-themes.md` | This report |

## Files changed
| File | What changed and why (simple words) |
|---|---|
| `public/style.css` | Rewritten: flat surfaces, thin borders, 8–10 px corners, no gradients/glows, calmer type. 5 themes: Graphite (default), Paper, Onyx Amber, Plum, Sand. Urgency colours kept (now a coloured bar, dot and label). Theme picker styles |
| `public/common.js` | Line-icon set (`Kaam.ic`), icon placeholders in HTML (`paintIcons`), theme list + `setTheme`; pop-ups use icons instead of emojis; status labels without emoji |
| `public/index.html`, `public/login.js` | Business-style sign-in card; icons for Staff/Admin, keypad, show-password; small dot marks last staff instead of a star |
| `public/staff.html`, `public/staff.js` | Icon buttons (Suno, Padho, Shuru, Ho gaya) with words; filter chips with coloured dots; no decorative emojis. Task pictures kept |
| `public/admin.html`, `public/admin.js` | Icons in tabs, buttons and steps; plain-text messages; theme picker in Settings; task pictures kept in the picker and cards |
| `public/icon.svg`, `public/manifest.json` | Neutral dark app icon and colours |
| `README.md` | Themes and new button names |
| `SECURITY_AUDIT.md` | Session 007 check |
| `sessionsummary.md` | Session 007 entry at the top |
| `PUSH_REPORT.md` | Regenerated before the push |

## Files deleted
None.

## Files only read or touched (not changed)
| File | Why it was opened |
|---|---|
| `sessionsummary.md`, `RULES.md`, `BUILD_MANUAL.md` | Mandatory start-of-session check |
| `test/*.test.js` | Run (28/28) |

## Endpoints added / changed / removed
None.

## New dependencies
None.

## Tests and security audit
- `npm test`: 28 passed / 0 failed
- `npm audit --omit=dev`: 0 vulnerabilities
- `SECURITY_AUDIT.md` updated: yes (CSP unchanged)
- Browser test (phone size): sign-in, staff/groups pop-ups, new task, task list, settings, theme switching; staff screen in all 5 themes. No browser errors.

## Things the owner should know
- Theme is saved per device (each phone/tablet keeps its own). Staff devices use Graphite unless the admin picks a theme on that same device.
