// middleware/auth.js
// Module 3 (JWT authentication) and Module 4 (adminOnly / RBAC) middleware.
const jwt = require('jsonwebtoken');

// authenticate: checks the "Authorization: Bearer <token>" header.
function authenticate(req, res, next) {
  const header = req.headers.authorization;

  // 401 = no credentials were supplied at all
  if (!header) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required. Send header: Authorization: Bearer <token>'
    });
  }

  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({
      success: false,
      message: 'Token missing or wrong format. Use: Authorization: Bearer <token>'
    });
  }

  try {
    // jwt.verify checks the signature AND the expiry time.
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = { id: decoded.id, role: decoded.role, name: decoded.name };
    next(); // authentication succeeded -> continue to the route
  } catch (err) {
    // 403 = credentials were supplied but are invalid / expired
    return res.status(403).json({
      success: false,
      message: 'Invalid or expired token'
    });
  }
}

// adminOnly: must be used AFTER authenticate (it relies on req.user).
function adminOnly(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ success: false, message: 'Authentication required' });
  }
  if (req.user.role !== 'admin') {
    return res.status(403).json({
      success: false,
      message: 'Forbidden: admin access only'
    });
  }
  next();
}

module.exports = { authenticate, adminOnly };
