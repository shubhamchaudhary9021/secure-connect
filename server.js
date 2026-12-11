// server.js - entry point of Secure Connect
require('dotenv').config({ quiet: true }); // load variables from .env into process.env

const http = require('http');
const express = require('express');
const { connectDB, closeDB } = require('./config/db');
const authRoutes = require('./routes/auth');
const notesRoutes = require('./routes/notes');
const adminRoutes = require('./routes/admin');
const { initChat } = require('./sockets/chat');
const { notFound, errorHandler } = require('./middleware/errorHandler');
require('./utils/events'); // makes sure the EventEmitter listeners are registered

const app = express();
app.use(express.json()); // parse JSON request bodies

app.get('/', (req, res) => {
  res.status(200).json({ success: true, message: 'Secure Connect API is running' });
});

app.use('/api/auth', authRoutes);
app.use('/api/notes', notesRoutes);
app.use('/api/admin', adminRoutes);

app.use(notFound);      // unknown routes -> 404
app.use(errorHandler);  // any thrown error -> 500 (or 400 for bad JSON)

async function start() {
  if (!process.env.JWT_SECRET) {
    console.error('[FATAL] JWT_SECRET is missing. Copy .env.example to .env and set it.');
    process.exit(1);
  }

  try {
    await connectDB();
  } catch (err) {
    console.error('[FATAL] Could not connect to MongoDB:', err.message);
    console.error('        Is MongoDB running and is MONGODB_URI correct?');
    process.exit(1);
  }

  const server = http.createServer(app); // Express + Socket.IO share this server
  initChat(server);

  const PORT = process.env.PORT || 5000;
  server.listen(PORT, () => {
    console.log(`[SERVER] Running on http://localhost:${PORT}`);
    console.log('[SERVER] Socket.IO chat is ready');
  });

  // Close the database cleanly on Ctrl+C
  process.on('SIGINT', async () => {
    console.log('\n[SERVER] Shutting down...');
    await closeDB();
    process.exit(0);
  });
}

start();
