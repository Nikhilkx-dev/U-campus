'use strict';

/**
 * routes/paymentRoutes.js — Razorpay Payment Gateway Routes
 *
 * Routes:
 *   POST /api/payment/:orderId/create   [student]    → create Razorpay order
 *   POST /api/payment/verify            [student]    → verify payment callback
 *   GET  /api/payment/:orderId/status   [protected]  → check payment status
 *   POST /api/payment/:orderId/refund   [admin]      → initiate refund
 *   POST /api/payment/webhook           [public]     → Razorpay webhook (signature verified in service)
 */

const express = require('express');
const router  = express.Router();
const pc      = require('../controllers/paymentController');
const { protect, restrictTo } = require('../middleware/authMiddleware');

// ── Public — Razorpay webhook (no JWT, signature verified in service layer) ─
router.post('/webhook', pc.handleWebhook);

// ── Protected — Student payment flow ────────────────────────────────────────
router.post('/:orderId/create',
  protect, restrictTo('student'),
  pc.createOrder
);

router.post('/verify',
  protect, restrictTo('student'),
  pc.verifyPayment
);

// ── Protected — Payment status (any authenticated user) ─────────────────────
router.get('/:orderId/status',
  protect,
  pc.getPaymentStatus
);

// ── Admin — Refund initiation ───────────────────────────────────────────────
router.post('/:orderId/refund',
  protect, restrictTo('admin'),
  pc.initiateRefund
);

module.exports = router;