// scripts/resetStudent.js
// Run: node scripts/resetStudent.js
'use strict';

require('dotenv').config();
const mongoose = require('mongoose');
const User     = require('../models/User');

const STUDENT_EMAIL    = 'nikhil7187.ca23@chitkara.edu.in';
const STUDENT_PASSWORD = 'Student@12345'; // Plain text — model pre-save hook will hash it

async function resetStudent() {
  console.log('Connecting to MongoDB...');
  if (!process.env.MONGO_URI) {
    console.error('MONGO_URI is missing from environment variables!');
    process.exit(1);
  }
  await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 10000 });
  console.log('Connected!');

  let student = await User.findOne({ email: STUDENT_EMAIL }).select('+password');

  if (!student) {
    console.log(`Student with email ${STUDENT_EMAIL} not found. Creating a new student account...`);
    student = new User({
      name:        'Nikhil Student',
      email:       STUDENT_EMAIL,
      role:        'student',
      isVerified:  true,
      isActive:    true,
      authMethods: ['password'],
    });
  } else {
    console.log(`Found existing user: ${student.email} (role: ${student.role})`);
    // Ensure account is unlocked, verified, active, and role is student
    student.role          = 'student';
    student.isVerified    = true;
    student.isActive      = true;
    student.loginAttempts = 0;
    student.lockUntil     = null;
  }

  // Set plain text password — pre-save hook will automatically hash it
  student.password = STUDENT_PASSWORD;
  await student.save();

  console.log(`\n✅  Student password reset/created successfully!`);
  console.log(`   Email:    ${STUDENT_EMAIL}`);
  console.log(`   Password: ${STUDENT_PASSWORD}`);
  console.log(`   Role:     student\n`);

  await mongoose.disconnect();
}

resetStudent().catch((err) => {
  console.error('Failed:', err.message);
  process.exit(1);
});
