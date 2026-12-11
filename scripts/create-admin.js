// scripts/create-admin.js
// The signup API can NEVER create admins, so we create one from the command line.
// Usage:  npm run create-admin
//    or:  node scripts/create-admin.js "Admin Name" admin@example.com Admin@123
require('dotenv').config({ quiet: true });
const bcrypt = require('bcrypt');
const { connectDB, getDb, closeDB } = require('../config/db');

async function main() {
  const name = process.argv[2] || 'Admin';
  const email = (process.argv[3] || 'admin@secureconnect.com').trim().toLowerCase();
  const password = process.argv[4] || 'Admin@123';

  await connectDB();
  const users = getDb().collection('users');
  const passwordHash = await bcrypt.hash(password, 10);

  const existing = await users.findOne({ email });
  if (existing) {
    await users.updateOne({ email }, { $set: { role: 'admin', password: passwordHash } });
    console.log(`Existing user ${email} promoted to admin (password reset).`);
  } else {
    await users.insertOne({ name, email, password: passwordHash, role: 'admin', createdAt: new Date() });
    console.log(`Admin created: ${email}`);
  }
  console.log(`Login with  email: ${email}  password: ${password}`);
  await closeDB();
}

main().catch((err) => {
  console.error('Failed to create admin:', err.message);
  process.exit(1);
});
