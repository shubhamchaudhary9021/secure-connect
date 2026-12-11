// middleware/errorHandler.js
// Centralized error handling (Express 5 forwards errors from async routes here automatically).

// 404 handler for unknown routes
function notFound(req, res) {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`
  });
}

// Error handler: must have 4 parameters so Express recognises it.
function errorHandler(err, req, res, next) {
  // Malformed JSON body sent by the client
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ success: false, message: 'Invalid JSON in request body' });
  }

  // Log the real error on the server only; never send internals to the client.
  console.error('[ERROR]', err.message);
  res.status(500).json({ success: false, message: 'Internal server error' });
}

module.exports = { notFound, errorHandler };
