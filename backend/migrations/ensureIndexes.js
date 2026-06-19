'use strict';

/**
 * migrations/ensureIndexes.js
 *
 * Idempotent index creation for all collections.
 * Called once during server startup (after DB connection).
 *
 * Handles compound analytics indexes, TTL indexes for OTP/reset-token
 * cleanup, text search indexes, and explicit background creation so
 * startup is non-blocking.
 *
 * Safe to run repeatedly — MongoDB's createIndex is idempotent.
 */

const mongoose = require('mongoose');
const logger   = require('../utils/logger');

const ensureIndexes = async () => {
  const db = mongoose.connection.db;
  if (!db) {
    logger.warn('[Indexes] DB not connected — skipping index creation.');
    return;
  }

  try {
    // ── Users ─────────────────────────────────────────────────────────────
    const users = db.collection('users');

    // TTL: auto-expire password reset tokens once the expiry date passes
    await users.createIndex(
      { passwordResetExpiry: 1 },
      { expireAfterSeconds: 0, sparse: true, background: true, name: 'ttl_passwordResetExpiry' }
    );

    // Vendor owner lookup
    await users.createIndex(
      { outletId: 1 },
      { sparse: true, background: true, name: 'idx_users_outletId' }
    );

    // Role + active — used by admin user-list queries
    await users.createIndex(
      { role: 1, isActive: 1 },
      { background: true, name: 'idx_users_role_isActive' }
    );

    // ── Orders ────────────────────────────────────────────────────────────
    const orders = db.collection('orders');

    // Analytics: revenue by outlet + time range (most common analytics query)
    await orders.createIndex(
      { 'outletOrders.outletId': 1, createdAt: -1, paymentStatus: 1 },
      { background: true, name: 'idx_orders_outlet_date_payment' }
    );

    // Admin refund queue
    await orders.createIndex(
      { paymentStatus: 1, createdAt: -1 },
      { background: true, name: 'idx_orders_paymentStatus_date' }
    );

    // Admin flag queue
    await orders.createIndex(
      { isFlagged: 1, flaggedAt: -1 },
      { sparse: true, background: true, name: 'idx_orders_flagged_date' }
    );

    // Status dashboard (counts by status)
    await orders.createIndex(
      { status: 1, createdAt: -1 },
      { background: true, name: 'idx_orders_status_date' }
    );

    // ── Menu Items ────────────────────────────────────────────────────────
    const menuItems = db.collection('menuitems');

    // Text search for vendor menu management
    await menuItems.createIndex(
      { name: 'text', description: 'text' },
      { background: true, name: 'text_menuItems_name_desc' }
    );

    // Low-stock alert queries (isUnlimited=false, stock <= threshold)
    await menuItems.createIndex(
      { outletId: 1, isUnlimited: 1, stock: 1 },
      { background: true, name: 'idx_menuItems_outlet_stock' }
    );

    // ── Vendors ───────────────────────────────────────────────────────────
    const vendors = db.collection('vendors');

    // Category browse
    await vendors.createIndex(
      { category: 1, isActive: 1, isOpen: 1 },
      { background: true, name: 'idx_vendors_category_active_open' }
    );

    logger.info('[Indexes] All performance indexes verified ✅');
  } catch (err) {
    // Non-fatal: log and continue
    logger.error(`[Indexes] Index creation error: ${err.message}`);
  }
};

module.exports = ensureIndexes;
