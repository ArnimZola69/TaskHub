'use strict';
// Internal event bus. Future modules (attendance, billing, reports) listen here
// instead of editing task code. See integrations/README.md.
//   task.created   { task }          task.updated  { task, changes, by }
//   task.deleted   { taskId, by }    staff.created { staffId }
//   staff.updated  { staffId, changes }
//   group.created  { groupId }       group.deleted { groupId }
//   admin.created  { adminId }       admin.updated { adminId, changes }
const { EventEmitter } = require('node:events');
const bus = new EventEmitter();
bus.setMaxListeners(50);
// A failing listener must never break the request that emitted the event.
function emit(name, payload) {
  for (const fn of bus.listeners(name)) {
    try { Promise.resolve(fn(payload)).catch((e) => console.error(`[events] ${name} listener failed:`, e.message)); }
    catch (e) { console.error(`[events] ${name} listener failed:`, e.message); }
  }
}
module.exports = { on: bus.on.bind(bus), emit };
