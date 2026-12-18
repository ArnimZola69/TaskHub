# Kaam — simple task app for staff

Give tasks to staff who can't read much. Staff see a **big picture**, **short
Hinglish text**, a **colour** for how urgent it is, and can **hear** the task
(your voice note or the phone reading it aloud). Built for phones and tablets.

Dark, high-contrast theme with bright colours that only mean urgency.

## Login page
- Switch at the top: **👷 Staff** or **🔐 Admin**.
- Staff tap their name (the person who logged in last on this phone is shown first with ⭐), then type the PIN on a big number pad. A wrong PIN shakes the dots red. Tablets with a keyboard can type the PIN too.
- Admin: username + password with a 👁 show-password button.

## What staff see
- Stays logged in 30 days.
- Tap a colour chip at the top to see only those tasks (tap again for all).
- One card per task, most urgent first:
  🔴 **Late** (blinking) · 🟠 **Jaldi** (due in 2 hours) · 🟡 **Aaj** (today) · 🟢 **Baad mein** · ✅ **Ho gaya**
- Counter bar at the top shows how many of each colour.
- **▶️ Suno** plays your voice note — that task card lights up blue, the
  others fade, and a bar shows how much is left. **🔊 Padho** reads the text aloud.
- **✋ Shuru** = started. **✅ Ho gaya** = done (asks "Ho gaya? Haan / Nahi" to stop mistakes).
- **🔔 Alert chalu karo** once → phone notifications: 🟢 new task, 🟠 due soon, 🔴 late.

## What the owner (admin) does
Tabs are at the bottom on phones (easy to reach with a thumb) and at the top on tablets. Every action shows a short message at the top; questions open a big Haan / Nahi box.

1. **👥 Staff** tab: add a name + 4–6 digit PIN. Reset a PIN or switch a person off.
2. **➕ Naya Kaam** tab: pick the person → type the task in English →
   **Simple Hinglish banao** (you can edit the result) → pick a picture →
   pick a time (1 ghanta / 3 ghante / Aaj shaam 6 / Kal subah 10 or any time) →
   optional **🎤 voice note** (up to 2 min) → **Kaam bhejo**.
3. **📋 Sab Kaam** tab: all tasks, colour-coded, tap a colour chip or pick a person to filter, ⏰ +1 hour, ✅ done, 🗑️ delete.
   Red number on the tab = how many are late. You also get a 🔴 notification when a task goes late.

## Easiest start (no typing)
1. On GitHub click **Code → Download ZIP** and unzip it.
2. Double-click the start file:
   - **Windows:** `START-WINDOWS.bat` (if Windows warns, click **More info → Run anyway**)
   - **Mac:** `START-MAC.command` (first time: right-click → **Open** → **Open**)
3. The first time it installs what it needs (Node.js on Windows; on Mac it opens nodejs.org for you to install). Then a black window opens and the app opens in your browser.
4. In the black window you'll see **FIRST-TIME SETUP** and a code like `SBEDM-BV36S`. Type it into the browser page, choose your admin username and password. Done.
5. Keep the black window open while using the app. Next time just double-click the start file again.

Phones/tablets on the **same Wi-Fi** can open the "Same Wi-Fi" address shown in the black window (for example `http://192.168.1.5:3000`). Notifications and voice recording need HTTPS (below).

## Setup (manual)
Needs **Node.js 22.13 or newer**.
```sh
npm install
npm start                          # http://localhost:3000
npm run setup-hooks                # once: turns on the "no push without my OK" git hook
```

### Create your admin login (first time only)
1. Start the app. The server window shows a box: **FIRST-TIME SETUP** with a code like `SBEDM-BV36S`.
2. Open the app. Instead of the normal login it shows **🛠️ Pehli baar setup**.
3. Type the code, choose a username and a password (min 10 characters), press **✅ Admin banao**. You are logged in.
4. After that the setup page is gone for good; log in with **🔐 Admin**.

The code changes every time the server restarts. Forgot your password? In the project folder run
`npm run create-admin -- <username>` to set a new one (this also creates extra admins).

### For real use: HTTPS (required for notifications + microphone)
Put the app behind an HTTPS proxy. Easiest is [Caddy](https://caddyserver.com):
```
kaam.your-domain.com {
    reverse_proxy localhost:3000
}
```
then start the app with `TRUST_PROXY=1 npm start`.
On an iPhone, notifications only work after **Share → Add to Home Screen** (iOS 16.4+).
On Android Chrome they work straight away.

### Settings (environment variables)
| Name | Default | Meaning |
|---|---|---|
| `PORT` | 3000 | Port |
| `DATA_DIR` | `./data` | Database + voice notes. **Back this folder up.** |
| `TRUST_PROXY` | off | Set `1` only behind an HTTPS proxy |
| `COOKIE_SECURE` | on | Set `0` only for testing on plain http |
| `ANTHROPIC_API_KEY` | none | Optional. Turns on better AI Hinglish (via Claude). Without it, built-in word rules are used (free, offline). Task text is sent to Anthropic when on. |
| `VAPID_SUBJECT` | placeholder | `mailto:you@example.com` for push services |

## Project map
| Path | What it is |
|---|---|
| `server/index.js` | Web server, security headers, serves `public/` |
| `server/api.js` | **All** API endpoints (16) |
| `server/auth.js` | Login, PIN/password hashing, sessions, lockout |
| `server/security.js` | Input checks, size limits, CSRF, rate limiter |
| `server/db.js` | SQLite database + migrations |
| `server/hinglish.js` | English → simple Hinglish + picture picker |
| `server/push.js` | Push notifications + due-time watcher (every minute) |
| `server/events.js` | Event bus for future attendance / billing modules |
| `server/cli.js` | `create-admin` command |
| `public/` | Screens: `index.html` login, `staff.html`, `admin.html`, `sw.js` notifications |
| `test/` | Security tests (`npm test`) |
| `integrations/` | How to plug in attendance / billing later |
| `RULES.md`, `BUILD_MANUAL.md`, `CLAUDE.md` | Rules + step-by-step manual for every build session |
| `sessionsummary.md` | One entry per session, newest on top |
| `reports/` | Change report for every finished task |
| `SECURITY_AUDIT.md` | Endpoint-by-endpoint audit + open risks |
| `PUSH_REPORT.md` | App map + changes, made before every push (`npm run push-report`) |
| `.githooks/pre-push`, `.claude/settings.json`, `scripts/` | No-auto-push and accountability hooks |
