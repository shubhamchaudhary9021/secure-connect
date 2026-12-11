// utils/events.js
// Module 7: a custom Node.js EventEmitter shared by the whole app.
const EventEmitter = require('events');

const appEvents = new EventEmitter();

// Listener 1: runs every time appEvents.emit('userRegistered', user) is called.
appEvents.on('userRegistered', (user) => {
  console.log(`[EVENT] userRegistered -> New user registered: ${user.name} (${user.email})`);
});

// Listener 2 (extra custom event): runs after a note is created.
appEvents.on('noteCreated', (note) => {
  console.log(`[EVENT] noteCreated -> Note "${note.title}" created by user ${note.userId}`);
});

module.exports = appEvents;
