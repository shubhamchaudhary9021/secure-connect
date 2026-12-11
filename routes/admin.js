// routes/admin.js
// Module 4: admin-only route protected by authenticate + adminOnly.
const express = require('express');
const { getDb } = require('../config/db');
const { authenticate, adminOnly } = require('../middleware/auth');

const router = express.Router();

// GET /api/admin
router.get('/', authenticate, adminOnly, async (req, res) => {
  const db = getDb();
  const totalUsers = await db.collection('users').countDocuments({});
  const totalNotes = await db.collection('notes').countDocuments({});

  return res.status(200).json({
    success: true,
    message: `Welcome, admin ${req.user.name}`,
    data: { totalUsers, totalNotes }
  });
});

module.exports = router;
