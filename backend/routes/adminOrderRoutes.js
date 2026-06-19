'use strict';

/**
 * routes/adminOrderRoutes.js — Phase 3
 *
 * Admin-only order management endpoints.
 * Mount in app.js as: app.use('/api/admin/orders', adminOrderRoutes)
 *
 * Routes:
 *   PATCH /api/admin/orders/:orderId/refund  — mark order as REFUNDED
 *   PATCH /api/admin/orders/:orderId/flag    — flag / unflag suspicious order
 */

const express = require('express');
const router  = express.Router();
const oc      = require('../controllers/orderController');
const { protect, restrictTo } = require('../middleware/authMiddleware');

router.use(protect, restrictTo('admin'));

// Mark a REFUND_PENDING order as REFUNDED
router.patch('/:orderId/refund', oc.refundOrder);

// Flag or unflag a suspicious order
// Body: { flag: true|false, reason: "..." }
router.patch('/:orderId/flag', oc.flagOrder);

module.exports = router;
