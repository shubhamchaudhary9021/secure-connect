// tests/socket-client.js - simple Socket.IO test client (no frontend needed)
//
// Interactive chat:   node tests/socket-client.js <JWT_TOKEN>
// Send one message:   node tests/socket-client.js <JWT_TOKEN> "Hello everyone"
// No-token test:      node tests/socket-client.js --no-token
// (the token can also be given with the TOKEN environment variable)
require('dotenv').config({ quiet: true });
const readline = require('readline');
const { io } = require('socket.io-client');

const url = process.env.SERVER_URL || `http://localhost:${process.env.PORT || 5000}`;
const arg = process.argv[2];
const noTokenTest = arg === '--no-token';
const token = noTokenTest ? undefined : arg || process.env.TOKEN;
const oneShotMessage = process.argv[3];

if (!noTokenTest && !token) {
  console.log('Usage: node tests/socket-client.js <JWT_TOKEN> ["message"]');
  console.log('       node tests/socket-client.js --no-token');
  process.exit(1);
}

const socket = io(url, {
  auth: token ? { token } : {},
  reconnection: false // do not retry, so a rejected connection ends clearly
});

socket.on('connect', () => {
  console.log(`[CLIENT] Connected to ${url} (id: ${socket.id})`);

  if (oneShotMessage) {
    socket.emit('sendMessage', { message: oneShotMessage });
    setTimeout(() => socket.disconnect(), 1500); // wait for the reply, then leave
  } else {
    console.log('[CLIENT] Type a message and press Enter. Press Ctrl+C to quit.');
  }
});

socket.on('connect_error', (err) => {
  console.log(`[CLIENT] Connection rejected: ${err.message}`);
  process.exit(0);
});

socket.on('receiveMessage', (msg) => {
  console.log(`[CHAT] ${msg.timestamp} | ${msg.senderName} (${msg.senderId}): ${msg.message}`);
});

socket.on('messageError', (err) => {
  console.log(`[CLIENT] Message rejected: ${err.message}`);
});

socket.on('disconnect', (reason) => {
  console.log(`[CLIENT] Disconnected (${reason})`);
  process.exit(0);
});

// Interactive mode: every typed line is sent as a chat message
if (!noTokenTest && !oneShotMessage) {
  const rl = readline.createInterface({ input: process.stdin });
  rl.on('line', (line) => socket.emit('sendMessage', { message: line }));
}
