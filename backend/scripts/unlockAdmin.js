// scripts/unlockAdmin.js
// Run: node scripts/unlockAdmin.js
'use strict';

require('dotenv').config();
const mongoose = require('mongoose');

const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'nikhilkr20062@gmail.com';

async function unlockAdmin() {
  console.log('Connecting to MongoDB...');
  await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 10000 });
  console.log('Connected!');

  // Clear all lockout-related fields directly via updateOne (bypasses pre-save hooks)
  const result = await mongoose.connection.collection('users').updateOne(
    { email: ADMIN_EMAIL },
    {
      $set: {
        isActive:       true,
        isVerified:     true,
        role:           'admin',
        loginAttempts:  0,
        failedAttempts: 0,
        lockUntil:      null,
        lockedUntil:    null,
        blockedUntil:   null,
        isLocked:       false,
      }
    }
  );

  if (result.matchedCount === 0) {
    console.log(`\n❌ No user found with email: ${ADMIN_EMAIL}`);
  } else {
    console.log(`\n✅  Account unlocked successfully!`);
    console.log(`   Email: ${ADMIN_EMAIL}`);
    console.log(`   All login lockout fields cleared.\n`);
    console.log(`   You can now log in at: http://localhost:3000/login`);
    console.log(`   Tab: 🛡️ Admin`);
    console.log(`   Password: Admin@12345\n`);
  }

  await mongoose.disconnect();
}

unlockAdmin().catch((err) => {
  console.error('Failed:', err.message);
  process.exit(1);
});
