'use strict';

/**
 * models/Order.js — Phase 3 patch
 *
 * Changes vs Phase 2:
 *  • paymentStatus enum extended: REFUND_PENDING | REFUNDED
 *  • refundedAt  — timestamp when refund was confirmed
 *  • cancelledAt — timestamp when order was cancelled
 *  • cancelReason — student-supplied reason on cancellation
 *  • isFlagged   — admin flag for suspicious/review orders
 *  • flagReason  — why the order was flagged
 *  • flaggedAt   — when it was flagged
 *  • Additional indexes for admin queries
 */

const mongoose = require('mongoose');
const { ORDER_STATUSES, PAYMENT_METHODS, PAYMENT_STATUSES } = require('../constants');

const orderItemSchema = new mongoose.Schema(
  {
    name:     { type: String, required: true },
    emoji:    { type: String, default: '🍽️' },
    price:    { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
    subtotal: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const outletOrderSchema = new mongoose.Schema(
  {
    outletId:   { type: String, required: true },
    outletName: { type: String, required: true },
    outletIcon: { type: String, default: '🍽️' },
    items:      { type: [orderItemSchema], required: true },
    subtotal:   { type: Number, required: true, min: 0 },
    status:     { type: String, enum: ORDER_STATUSES, default: 'Preparing' },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    orderId:   { type: String, required: true, unique: true },
    userId:    { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    userEmail: { type: String },
    userName:  { type: String },

    outletOrders: {
      type:     [outletOrderSchema],
      required: true,
      validate: [(v) => v.length > 0, 'Order must have at least one outlet'],
    },
    subtotal: {
      type: Number,
      required: [true, 'Subtotal is required.'],
      min: [0, 'Subtotal cannot be negative.'],
    },
    taxAmount: {
      type: Number,
      default: 0,
      min: [0, 'Tax amount cannot be negative.'],
    },
    platformFee: {
      type: Number,
      default: 0,
      min: [0, 'Platform fee cannot be negative.'],
    },
    totalAmount: { type: Number, required: true, min: 0 },

    status:        { type: String, enum: ORDER_STATUSES, default: 'Payment Pending' },
    paymentMethod: { type: String, enum: PAYMENT_METHODS, required: true },

    // Phase 3: expanded to include REFUND_PENDING and REFUNDED
    paymentStatus: {
      type:    String,
      enum:    PAYMENT_STATUSES,
      default: 'PENDING',
    },

    transactionId: { type: String, default: '' },

    // Duplicate-order detection (Phase 2)
    cartFingerprint: { type: String, default: null },

    // ── Phase 3: Cancellation ────────────────────────────────────────────
    cancelledAt:  { type: Date, default: null },
    cancelReason: { type: String, default: '' },

    // ── Phase 3: Refund ──────────────────────────────────────────────────
    refundedAt:     { type: Date, default: null },
    refundAmount:   { type: Number, default: null },

    // ── Razorpay Integration ─────────────────────────────────────────────
    razorpayOrderId:   { type: String, default: null },
    razorpayPaymentId: { type: String, default: null },
    razorpaySignature: { type: String, default: null },
    refundId:          { type: String, default: null },
    paidAt:            { type: Date, default: null },

    // ── Phase 5: Cash at Counter tracking ────────────────────────────────
    cashReceivedAt:   { type: Date,   default: null },   // when vendor confirmed cash
    receivedByVendor: { type: String, default: null },   // vendor name who collected

    // ── Phase 3: Admin Flag System ───────────────────────────────────────
    isFlagged:  { type: Boolean, default: false },
    flagReason: { type: String, default: '' },
    flaggedAt:  { type: Date, default: null },
  },
  { timestamps: true }
);

// ── Indexes ────────────────────────────────────────────────────────────────
orderSchema.index({ userId: 1, createdAt: -1 });
orderSchema.index({ 'outletOrders.outletId': 1 });
orderSchema.index({ status: 1 });
orderSchema.index({ createdAt: -1 });
orderSchema.index({ paymentStatus: 1 });
orderSchema.index({ isFlagged: 1 });                              // Phase 3: flag queries
orderSchema.index({ userId: 1, status: 1 });                     // Phase 3: filtered history
orderSchema.index({ userId: 1, createdAt: -1, status: 1 });      // Phase 3: filtered + sorted history
orderSchema.index(
  { userId: 1, cartFingerprint: 1, createdAt: -1 },
  { sparse: true }
);
// Phase 5: fast analytics filter for paid orders (both Razorpay SUCCESS + counter PAID)
orderSchema.index({ paymentMethod: 1, paymentStatus: 1, createdAt: -1 });

module.exports = mongoose.model('Order', orderSchema);
