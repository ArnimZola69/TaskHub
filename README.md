# TaskHub — simple task app for staff

Give tasks to staff who can't read much. Staff see a **big picture**, **short
Hinglish text**, a **colour** for how urgent it is, and can **hear** the task
(your voice note or the phone reading it aloud). Built for phones and tablets.

Clean, professional look with smooth page transitions and 8 themes (Graphite, Midnight Teal, Obsidian Gold, Royal Plum, Emerald, Nord, Paper, Latte) — pick one in Settings → Theme; it is saved on that device. Colours on tasks only mean urgency. Task pictures (🧹 🚚 📞 …) stay so staff who can't read know the task at a glance.

## Login page
- Switch at the top: **Staff** or **Admin**.
- **Staff:** type their **mobile number**, then their **6-digit PIN** on a big number pad. The phone remembers the number, so next time they only type the PIN ("Number badlo" to switch person). A wrong number/PIN shakes the dots red. Staff names are not shown on the login screen.
- **Admin:** **mobile number + password** (show-password button).
- **First login of a new admin (and Keshav on a fresh install):** the app asks for your mobile number and a new password before anything else. Until then nothing else works.

## What staff see
- Stays logged in 30 days.
- Tap a colour chip at the top to see only those tasks (tap again for all).
- One card per task, most urgent first:
  🔴 **Late** (blinking) · 🟠 **Jaldi** (due in 2 hours) · 🟡 **Aaj** (today) · 🟢 **Baad mein** · ✅ **Ho gaya**
- Counter bar at the top shows how many of each colour.
- **Suno** (play icon) plays your voice note — that task card gets an outline, the
  others fade, and a bar shows how much is left. **Padho** (speaker icon) reads the text aloud.
- **✋ Shuru** = started. **✅ Ho gaya** = done (asks "Ho gaya? Haan / Nahi" to stop mistakes).
- **🔔 Alert chalu karo** once → phone notifications: 🟢 new task, 🟠 due soon, 🔴 late.

## What the owner (admin) does
Tabs are at the bottom on phones (easy to reach with a thumb) and at the top on tablets. Every action shows a short message at the top; questions open a big Haan / Nahi box.

**Menu (left):** the button left of the TaskHub logo shows/hides it (on phones it slides in; a round **+** button gives a quick new task).
- **Tasks** → Naya kaam · Sab kaam ▸ (Sab groups, 1 Kitchen, 2 Delivery …, with red late counts)
- **Team** → Staff ▸ (each group) · Groups (order ↑ ↓, rename, delete) · Admins (main admin only)
- **Settings** → Account (phone, password) · Theme (8 themes with preview) · Notifications
Sections open/close with the small arrows; the app remembers this.

1. **Team → Staff**: **Staff jodo** (name, mobile number, 6-digit PIN, group). **Team → Groups**: **Naya group** (e.g. Kitchen, Delivery). Staff are shown in sections by group. Tap a person → pop-up to change name, group, PIN, or switch them off. Groups can be renamed or deleted (their staff move to "Bina group").
2. **Tasks → Naya kaam**: pick the person (listed under their group) → type the task in English →
   **Simple Hinglish banao** (you can edit the result) → pick a picture →
   pick a time (1 ghanta / 3 ghante / Aaj shaam 6 / Kal subah 10 or any time) →
   optional **🎤 voice note** (up to 2 min) → **Kaam bhejo**.
3. **Tasks → Sab kaam**: all tasks, colour-coded, tap a colour chip or pick a group or person to filter, ⏰ +1 hour, ✅ done, 🗑️ delete.
   Red number on the tab = how many are late. You also get a 🔴 notification when a task goes late.
4. **Settings** (menu): **Account** (change phone number or password, logout), **Theme**, **Notifications**.

## Easiest start (no typing)
1. On GitHub click **Code → Download ZIP** and unzip it.
2. Double-click the start file:
   - **Windows:** `START-WINDOWS.bat` (if Windows warns, click **More info → Run anyway**)
   - **Mac:** `START-MAC.command` (first time: right-click → **Open** → **Open**)
3. The first time it installs what it needs (Node.js on Windows; on Mac it opens nodejs.org for you to install). Then a black window opens and the app opens in your browser.
4. The browser shows the Admin login: username **Keshav**, password **Keshav**. Done.
5. Keep the black window open while using the app. Next time just double-click the start file again.

**Where your data lives:** the start files keep your password, staff, groups, tasks and voice notes in one fixed folder, **`KaamData`** in your user folder (Windows: `C:\Users\<you>\KaamData`, Mac: `/Users/<you>/KaamData`). The black window shows the exact path. Downloading a newer version of the app never touches it, so you never lose anything when updating. The first time, if the app folder still has an old `data` folder, it is copied to `KaamData` automatically. **Back up `KaamData`** now and then (copy it to a USB stick or cloud drive).

**Updating to a newer version:** download the new ZIP, unzip it anywhere, double-click its start file. Your data is picked up from `KaamData`.

Phones/tablets on the **same Wi-Fi** can open the "Same Wi-Fi" address shown in the black window (for example `http://192.168.1.5:3000`). Notifications and voice recording need HTTPS (below).

## Setup (manual)
Needs **Node.js 22.13 or newer**.
```sh
npm install
npm start                          # http://localhost:3000
npm run setup-hooks                # once: turns on the "no push without my OK" git hook
```

### Admin login
The first start creates the **main admin** automatically: username `Keshav`, password `Keshav`.
Tap **Admin**, type `Keshav` / `Keshav`. The app then **requires** your mobile number and a new password (min 10 characters). From then on you log in with **your mobile number + your password**; `Keshav/Keshav` stops working.

Forgot your password? In the project folder: `npm run create-admin -- keshav` (sets a new one from the terminal).

### Admins
Only the main admin sees **Team → Admins**: add an admin (name, mobile number, a temporary password the app suggests), edit, switch off, or reset their password. New/reset admins must choose their own password at their next login.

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
| `DATA_DIR` | `./data` (start files: `KaamData` in your user folder) | Database + voice notes. **Back this folder up.** |
| `TRUST_PROXY` | off | Set `1` only behind an HTTPS proxy |
| `COOKIE_SECURE` | on | Set `0` only for testing on plain http |
| `ANTHROPIC_API_KEY` | none | Optional. Turns on better AI Hinglish (via Claude). Without it, built-in word rules are used (free, offline). Task text is sent to Anthropic when on. |
| `VAPID_SUBJECT` | placeholder | `mailto:you@example.com` for push services |

## Project map
| Path | What it is |
|---|---|
| `server/index.js` | Web server, security headers, serves `public/` |
| `server/api.js` | **All** API endpoints (23) |
| `server/setup.js` | Creates the default admin (Keshav) on the first start |
| `public/icon.svg` | TaskHub logo (a check linked to four team members) |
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
