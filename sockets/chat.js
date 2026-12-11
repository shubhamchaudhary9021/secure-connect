// sockets/chat.js
// Module 6: real-time chat with Socket.IO, secured with JWT.
const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');

const MAX_MESSAGE_LENGTH = 500;

function initChat(httpServer) {
  // Socket.IO is attached to the SAME HTTP server that Express uses.
  const io = new Server(httpServer, { cors: { origin: '*' } });

  // ---- Authentication middleware: runs once for every new connection ----
  io.use((socket, next) => {
    let token = socket.handshake.auth && socket.handshake.auth.token;

    if (!token || typeof token !== 'string') {
      console.log('[CHAT] Connection rejected: token missing');
      return next(new Error('Authentication required: token missing'));
    }
    token = token.replace(/^Bearer\s+/i, ''); // allow "Bearer <token>" too

    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      // Identity comes from the verified token. Client-supplied names are never trusted.
      socket.user = { id: decoded.id, role: decoded.role, name: decoded.name };
      next();
    } catch (err) {
      console.log('[CHAT] Connection rejected: invalid or expired token');
      next(new Error('Authentication failed: invalid or expired token'));
    }
  });

  io.on('connection', (socket) => {
    console.log(`[CHAT] ${socket.user.name} connected (socket ${socket.id}). Online: ${io.engine.clientsCount}`);

    // Client -> Server: "sendMessage"
    socket.on('sendMessage', (payload, ack) => {
      const text = typeof payload === 'string' ? payload : payload && payload.message;

      // ---- Validate ----
      if (typeof text !== 'string' || !text.trim()) {
        socket.emit('messageError', { message: 'Message must be a non-empty string' });
        if (typeof ack === 'function') ack({ success: false });
        return;
      }
      if (text.trim().length > MAX_MESSAGE_LENGTH) {
        socket.emit('messageError', { message: `Message must be ${MAX_MESSAGE_LENGTH} characters or fewer` });
        if (typeof ack === 'function') ack({ success: false });
        return;
      }

      const chatMessage = {
        senderId: socket.user.id,
        senderName: socket.user.name,
        message: text.trim(),
        timestamp: new Date().toISOString()
      };

      console.log(`[CHAT] ${chatMessage.senderName}: ${chatMessage.message}`);

      // Server -> ALL connected clients (including the sender): "receiveMessage"
      io.emit('receiveMessage', chatMessage);
      if (typeof ack === 'function') ack({ success: true });
    });

    socket.on('disconnect', (reason) => {
      console.log(`[CHAT] ${socket.user.name} disconnected (${reason})`);
    });
  });

  return io;
}

module.exports = { initChat };
