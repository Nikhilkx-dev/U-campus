/**
 * migrations/addStockToMenuItems.js — Phase 3
 *
 * One-time migration: sets isUnlimited=true and stock=0 on all existing
 * MenuItem documents that don't yet have the stock fields.
 *
 * Run once before deploying Phase 3:
 *   node migrations/addStockToMenuItems.js
 *
 * Safe to re-run — updateMany with $exists:false is idempotent.
 */

'use strict';

const mongoose  = require('mongoose');
const MenuItem  = require('../models/MenuItem');
require('dotenv').config();

async function migrate() {
  await mongoose.connect(process.env.MONGO_URI);
  console.log('Connected to MongoDB');

  // Set all existing items to unlimited (preserves existing behavior)
  const result = await MenuItem.updateMany(
    { isUnlimited: { $exists: false } },
    { $set: { isUnlimited: true, stock: 0, stockUpdatedAt: new Date() } }
  );

  console.log(`Migration complete: ${result.modifiedCount} documents updated`);
  await mongoose.disconnect();
}

migrate().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
