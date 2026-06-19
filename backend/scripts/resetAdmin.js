// scripts/resetAdmin.js
// Run: node scripts/resetAdmin.js
'use strict';

require('dotenv').config();
const mongoose = require('mongoose');
const User     = require('../models/User');

const ADMIN_EMAIL    = process.env.ADMIN_EMAIL || 'nikhilkr20062@gmail.com';
const ADMIN_PASSWORD = 'Admin@12345'; // plain text — model will hash it once

async function resetAdmin() {
  console.log('Connecting to MongoDB...');
  await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 10000 });
  console.log('Connected!');

  let admin = await User.findOne({ email: ADMIN_EMAIL }).select('+password');

  if (!admin) {
    // Create fresh — pass plain text, pre-save hook will hash it once
    admin = new User({
      name:        'UCampus Admin',
      email:       ADMIN_EMAIL,
      role:        'admin',
      isVerified:  true,
      isActive:    true,
      authMethods: ['password'],
    });
  } else {
    console.log(`Found existing user: ${admin.email} (role: ${admin.role})`);
    // Ensure role is admin and account is unlocked
    admin.role          = 'admin';
    admin.isVerified    = true;
    admin.isActive      = true;
    admin.loginAttempts = 0;
    admin.lockUntil     = null;
  }

  // Set plain text — pre-save hook hashes it ONCE
  admin.password = ADMIN_PASSWORD;
  await admin.save();

  console.log(`\n✅  Admin password reset successfully!`);
  console.log(`   Email:    ${ADMIN_EMAIL}`);
  console.log(`   Password: ${ADMIN_PASSWORD}`);
  console.log(`   Role:     admin\n`);

  await mongoose.disconnect();
}

resetAdmin().catch((err) => {
  console.error('Failed:', err.message);
  process.exit(1);
});
