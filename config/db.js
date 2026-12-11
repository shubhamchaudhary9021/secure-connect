// config/db.js
// Connects to MongoDB using the OFFICIAL MongoDB Node.js driver (no Mongoose).
const { MongoClient } = require('mongodb');

let client = null;
let db = null;

async function connectDB() {
  const uri = process.env.MONGODB_URI;
  const dbName = process.env.DB_NAME || 'secure_connect';

  if (!uri) {
    throw new Error('MONGODB_URI is not defined. Check your .env file.');
  }

  // Fail fast (5 seconds) if MongoDB is not running, instead of hanging.
  client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 });
  await client.connect();
  db = client.db(dbName);

  // A unique index makes MongoDB itself reject duplicate emails
  // (a second safety net in addition to our own check in the signup route).
  await db.collection('users').createIndex({ email: 1 }, { unique: true });
  await db.collection('notes').createIndex({ userId: 1 });

  console.log(`[DB] Connected to MongoDB database "${dbName}"`);
  return db;
}

// Other files call getDb() to use the connected database.
function getDb() {
  if (!db) {
    throw new Error('Database is not connected yet.');
  }
  return db;
}

async function closeDB() {
  if (client) {
    await client.close();
    client = null;
    db = null;
  }
}

module.exports = { connectDB, getDb, closeDB };
