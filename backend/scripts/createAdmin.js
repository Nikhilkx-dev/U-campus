// scripts/createAdmin.js
// Run: node scripts/createAdmin.js
'use strict';

require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt   = require('bcryptjs');
const User     = require('../models/User');

const ADMIN_EMAIL    = process.env.ADMIN_EMAIL || 'admin@ucampus.in';
const ADMIN_PASSWORD = 'Admin@12345'; // Change this after first login!
const ADMIN_NAME     = 'UCampus Admin';

async function createAdmin() {
  console.log('Connecting to MongoDB...');
  await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 10000 });
  console.log('Connected!');

  const existing = await User.findOne({ email: ADMIN_EMAIL });
  if (existing) {
    console.log(`\n⚠️  Admin user already exists: ${ADMIN_EMAIL}`);
    console.log(`   Role: ${existing.role}`);
    console.log(`   Active: ${existing.isActive}`);
    
    if (existing.role !== 'admin') {
      existing.role = 'admin';
      await existing.save({ validateBeforeSave: false });
      console.log('   ✅ Updated role to admin.');
    }
    await mongoose.disconnect();
    return;
  }

  // const hashed = await bcrypt.hash(ADMIN_PASSWORD, 12); // REMOVED: Model hashes it automatically
  const admin = await User.create({
    name:        ADMIN_NAME,
    email:       ADMIN_EMAIL,
    password:    ADMIN_PASSWORD, // Pass plain text, model hashes it ONCE
    role:        'admin',
    isVerified:  true,
    isActive:    true,
    authMethods: ['password'],
  });

  console.log(`\n✅  Admin user created successfully!`);
  console.log(`   Email:    ${admin.email}`);
  console.log(`   Password: ${ADMIN_PASSWORD}`);
  console.log(`   Role:     ${admin.role}`);
  console.log('\n⚠️  Please change the default password after your first login!\n');

  await mongoose.disconnect();
}

createAdmin().catch((err) => {
  console.error('Failed to create admin:', err.message);
  process.exit(1);
});
