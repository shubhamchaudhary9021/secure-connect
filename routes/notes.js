// routes/notes.js
// Module 5: Secure Notes API (CRUD). Every route needs a valid JWT.
const express = require('express');
const { ObjectId } = require('mongodb');
const { getDb } = require('../config/db');
const { authenticate } = require('../middleware/auth');
const appEvents = require('../utils/events');

const router = express.Router();

// Protect EVERY route in this file
router.use(authenticate);

const notesCollection = () => getDb().collection('notes');
const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/; // a valid MongoDB ObjectId is 24 hex characters

// Validates title/content. requireAll=true for create, false for update.
function validateNoteFields(body, requireAll) {
  const { title, content } = body || {};
  const values = {};

  if (requireAll || title !== undefined) {
    if (typeof title !== 'string' || !title.trim()) {
      return { error: 'title is required and must be a non-empty string' };
    }
    if (title.trim().length > 100) {
      return { error: 'title must be 100 characters or fewer' };
    }
    values.title = title.trim();
  }

  if (requireAll || content !== undefined) {
    if (typeof content !== 'string' || !content.trim()) {
      return { error: 'content is required and must be a non-empty string' };
    }
    if (content.trim().length > 5000) {
      return { error: 'content must be 5000 characters or fewer' };
    }
    values.content = content.trim();
  }

  if (Object.keys(values).length === 0) {
    return { error: 'Provide title and/or content to update' };
  }
  return { values };
}

// Middleware used by GET/PUT/DELETE /:id
// 1) id must be a valid ObjectId -> else 400
// 2) note must exist             -> else 404
// 3) note must belong to caller  -> else 403 (ownership check)
async function loadOwnNote(req, res, next) {
  const { id } = req.params;

  if (!OBJECT_ID_REGEX.test(id)) {
    return res.status(400).json({ success: false, message: 'Invalid note id' });
  }

  const note = await notesCollection().findOne({ _id: new ObjectId(id) });
  if (!note) {
    return res.status(404).json({ success: false, message: 'Note not found' });
  }
  if (note.userId !== req.user.id) {
    return res.status(403).json({ success: false, message: 'Forbidden: you can only access your own notes' });
  }

  req.note = note;
  next();
}

// POST /api/notes - create
router.post('/', async (req, res) => {
  const { error, values } = validateNoteFields(req.body, true);
  if (error) {
    return res.status(400).json({ success: false, message: error });
  }

  const now = new Date();
  const note = {
    title: values.title,
    content: values.content,
    userId: req.user.id, // taken from the verified JWT, NOT from the request body
    createdAt: now,
    updatedAt: now
  };

  const result = await notesCollection().insertOne(note);
  const saved = { _id: result.insertedId, ...note };

  appEvents.emit('noteCreated', saved); // Module 7: extra custom event

  return res.status(201).json({ success: true, message: 'Note created', data: saved });
});

// GET /api/notes - only the logged-in user's notes (newest first)
router.get('/', async (req, res) => {
  const notes = await notesCollection()
    .find({ userId: req.user.id })
    .sort({ createdAt: -1 })
    .toArray();

  return res.status(200).json({ success: true, count: notes.length, data: notes });
});

// GET /api/notes/:id
router.get('/:id', loadOwnNote, (req, res) => {
  return res.status(200).json({ success: true, data: req.note });
});

// PUT /api/notes/:id
router.put('/:id', loadOwnNote, async (req, res) => {
  const { error, values } = validateNoteFields(req.body, false);
  if (error) {
    return res.status(400).json({ success: false, message: error });
  }

  const updatedAt = new Date();
  await notesCollection().updateOne(
    { _id: req.note._id },
    { $set: { ...values, updatedAt } }
  );

  const updated = { ...req.note, ...values, updatedAt };
  return res.status(200).json({ success: true, message: 'Note updated', data: updated });
});

// DELETE /api/notes/:id
router.delete('/:id', loadOwnNote, async (req, res) => {
  await notesCollection().deleteOne({ _id: req.note._id });
  return res.status(200).json({ success: true, message: 'Note deleted' });
});

module.exports = router;
