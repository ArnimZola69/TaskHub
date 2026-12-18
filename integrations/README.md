# Future integrations (attendance, billing, …)

Nothing here is built yet — this explains **where** new modules plug in so the
task app never needs a rewrite.

## 1. Same people, same IDs
Every staff member is a row in `users` (`role = 'staff'`), optionally in a `groups` row via `users.group_id`. Attendance and billing
tables should use `users.id` as the staff ID (`REFERENCES users(id)`).

## 2. New tables = new migration
Add a new SQL string at the **end** of `MIGRATIONS` in `server/db.js`
(e.g. `CREATE TABLE attendance (...)`). Never edit an old migration. The app
upgrades the database by itself on next start.

## 3. Listen to events instead of editing task code
`server/events.js` sends these events:

| Event | Data | Example use |
|---|---|---|
| `task.created` | `{ task }` | billing: start a job |
| `task.updated` | `{ task, changes, by }` | billing: bill when `changes.status === 'done'` |
| `task.deleted` | `{ taskId, by }` | |
| `staff.created` | `{ staffId }` | attendance: create profile |
| `staff.updated` | `{ staffId, changes }` | attendance: stop tracking when `active` is false |
| `group.created` | `{ groupId }` | billing: cost centre per group |
| `group.deleted` | `{ groupId }` | |

Example module `server/modules/attendance.js`:
```js
const events = require('../events');
events.on('task.updated', ({ task, changes }) => { /* ... */ });
```
and one `require('./modules/attendance')` line in `server/index.js`.

## 4. New endpoints
Only if the owner asked for the feature. Add them in `server/api.js` with the
same `route(method, pattern, access, handler)` style so they get the same CSRF,
login and audit treatment, then update `SECURITY_AUDIT.md`.
