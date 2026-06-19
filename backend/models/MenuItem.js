'use strict';

/**
 * models/MenuItem.js — Phase 3 patch
 *
 * Changes vs Phase 2:
 *  • stock: Number       — current available stock (ignored when isUnlimited=true)
 *  • isUnlimited: Boolean — when true, stock is never decremented or checked
 *  • stockUpdatedAt      — tracks last stock mutation for auditing
 *
 * Stock decrement happens INSIDE the order transaction so it is atomic.
 * Race conditions are prevented by using findOneAndUpdate with $inc and a
 * stock >= qty filter — the update fails atomically if stock is insufficient.
 */

const mongoose = require('mongoose');

const menuItemSchema = new mongoose.Schema(
  {
    name:        { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    emoji:       { type: String, default: '🍽️' },
    price:       { type: Number, required: true, min: 0 },
    outletId:    { type: String, required: true },
    isAvailable: { type: Boolean, default: true },

    // ── Categorization & display ────────────────────────────────────────
    type:        { type: String, enum: ['veg', 'nonveg'], default: 'veg' },
    category:    { type: String, default: '', trim: true },
    isPopular:   { type: Boolean, default: false },

    // ── Phase 3: Stock Management ──────────────────────────────────────────
    /**
     * When isUnlimited = true  → stock field is ignored; no decrement.
     * When isUnlimited = false → stock is the real-time count of units left.
     *   - stock = 0 means out of stock; order placement will be rejected.
     *   - Decremented atomically inside the placeOrder transaction.
     */
    isUnlimited:    { type: Boolean, default: true },
    stock:          { type: Number, default: 0, min: 0 },
    stockUpdatedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

// ── Indexes ────────────────────────────────────────────────────────────────
menuItemSchema.index({ outletId: 1, isAvailable: 1 });
menuItemSchema.index({ isAvailable: 1, isUnlimited: 1, stock: 1 }); // Phase 3: stock queries

module.exports = mongoose.model('MenuItem', menuItemSchema);
