'use strict';

/**
 * routes/orderRoutes.js — Phase 3 patch
 *
 * New routes added:
 *   PATCH /api/orders/:orderId/cancel              [student]
 *   POST  /api/orders/:orderId/trigger-payment     [student]
 *   GET   /api/orders/:orderId/stream              [student|vendor|admin]  SSE
 *   GET   /api/orders/:orderId/receipt             [student|vendor|admin]
 *
 * Existing routes are UNCHANGED.
 * Admin refund/flag routes are registered in adminOrderRoutes.js (see below).
 */

const express  = require('express');
const router   = express.Router();
const oc       = require('../controllers/orderController');
const { protect, restrictTo } = require('../middleware/authMiddleware');
const validate = require('../middleware/validate');
const { placeOrderSchema, updateOrderStatusSchema } = require('../validators/orderValidator');

router.use(protect);

// ── Student routes ──────────────────────────────────────────────────────────

// Place order
router.post('/',
  restrictTo('student'),
  validate(placeOrderSchema),
  oc.placeOrder
);

// View own orders (enhanced: supports ?status, ?from, ?to, ?outletId)
router.get('/my', restrictTo('student'), oc.getMyOrders);

// Cancel an order (within 5-min window)
router.patch('/:orderId/cancel', restrictTo('student'), oc.cancelOrder);

// Trigger simulated payment webhook (UPI / QR Code only)
router.post('/:orderId/trigger-payment', restrictTo('student'), oc.triggerPaymentWebhook);

// ── Shared routes (SSE + receipt) ───────────────────────────────────────────

// Real-time order status stream (SSE)
router.get('/:orderId/stream',
  restrictTo('student', 'vendor', 'admin'),
  oc.streamOrderStatus
);

// Order receipt
router.get('/:orderId/receipt',
  restrictTo('student', 'vendor', 'admin'),
  oc.getOrderReceipt
);

// ── Admin routes ────────────────────────────────────────────────────────────

// Admin dashboard stats
router.get('/stats', restrictTo('admin'), oc.getStats);

// Admin views all orders (optionally filtered by ?status=)
router.get('/', restrictTo('admin'), oc.getAllOrders);

// Admin / webhook confirms payment → moves order to Preparing
router.patch('/:orderId/confirm-payment', restrictTo('admin'), oc.confirmPayment);

// ── Vendor / admin routes ────────────────────────────────────────────────────

// Vendor / admin views orders for a specific outlet
router.get('/vendor/:outletId', restrictTo('vendor', 'admin'), oc.getVendorOrders);

// Vendor / admin updates order/outlet status
router.patch('/:orderId/status',
  restrictTo('vendor', 'admin'),
  validate(updateOrderStatusSchema),
  oc.updateOrderStatus
);

// ── Phase 5: Cash at Counter ──────────────────────────────────────────────────
// Vendor confirms physical cash received → paymentStatus PENDING → PAID
router.patch('/:orderId/cash-received',
  restrictTo('vendor', 'admin'),
  oc.markCashReceived
);

module.exports = router;
