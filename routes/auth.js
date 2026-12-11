// routes/auth.js
// Module 1 (Signup) and Module 2 (Login)
const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { getDb } = require('../config/db');
const appEvents = require('../utils/events');

const router = express.Router();
const SALT_ROUNDS = 10;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// POST /api/auth/signup
router.post('/signup', async (req, res) => {
  const { name, email, password } = req.body || {};

  // ---- Validation ----
  if (typeof name !== 'string' || !name.trim() ||
      typeof email !== 'string' || !email.trim() ||
      typeof password !== 'string' || !password) {
    return res.status(400).json({
      success: false,
      message: 'name, email and password are required'
    });
  }
  if (name.trim().length < 2) {
    return res.status(400).json({ success: false, message: 'Name must be at least 2 characters' });
  }
  const cleanEmail = email.trim().toLowerCase();
  if (!EMAIL_REGEX.test(cleanEmail)) {
    return res.status(400).json({ success: false, message: 'Invalid email format' });
  }
  if (password.length < 6 || password.length > 72) {
    // bcrypt only uses the first 72 bytes, so we cap the length
    return res.status(400).json({ success: false, message: 'Password must be 6 to 72 characters' });
  }

  const users = getDb().collection('users');

  // ---- Duplicate email check ----
  const existing = await users.findOne({ email: cleanEmail });
  if (existing) {
    return res.status(409).json({ success: false, message: 'Email is already registered' });
  }

  // ---- Hash password (never store plain text) ----
  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  // ---- Save user. Role is ALWAYS "user": anything sent as "role" in the body is ignored ----
  const newUser = {
    name: name.trim(),
    email: cleanEmail,
    password: passwordHash,
    role: 'user',
    createdAt: new Date()
  };

  try {
    const result = await users.insertOne(newUser);
    const safeUser = {
      id: result.insertedId,
      name: newUser.name,
      email: newUser.email,
      role: newUser.role
    };

    // Module 7: fire the custom event (listener logs the new user's name)
    appEvents.emit('userRegistered', safeUser);

    return res.status(201).json({
      success: true,
      message: 'User registered successfully',
      data: safeUser
    });
  } catch (err) {
    // 11000 = MongoDB duplicate key (two signups with the same email at the same moment)
    if (err.code === 11000) {
      return res.status(409).json({ success: false, message: 'Email is already registered' });
    }
    throw err; // handled by the central error handler -> 500
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  const { email, password } = req.body || {};

  if (typeof email !== 'string' || !email.trim() || typeof password !== 'string' || !password) {
    return res.status(400).json({ success: false, message: 'email and password are required' });
  }

  const user = await getDb().collection('users').findOne({ email: email.trim().toLowerCase() });

  // Same message for "no such user" and "wrong password" so attackers cannot discover which emails exist.
  const invalidMessage = 'Invalid email or password';
  if (!user) {
    return res.status(401).json({ success: false, message: invalidMessage });
  }

  const passwordMatches = await bcrypt.compare(password, user.password);
  if (!passwordMatches) {
    return res.status(401).json({ success: false, message: invalidMessage });
  }

  // JWT payload: user id + role (name is added so the chat can show the sender name).
  const token = jwt.sign(
    { id: user._id.toString(), role: user.role, name: user.name },
    process.env.JWT_SECRET,
    { expiresIn: '1h' }
  );

  return res.status(200).json({
    success: true,
    message: 'Login successful',
    data: {
      token,
      user: { id: user._id, name: user.name, email: user.email, role: user.role }
    }
  });
});

module.exports = router;
