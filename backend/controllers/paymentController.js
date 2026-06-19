'use strict';

/**
 * controllers/paymentController.js — Payment Gateway HTTP Layer
 *
 * Endpoints:
 *   POST /api/payment/:orderId/create   [student]   → create Razorpay order
 *   POST /api/payment/verify            [student]   → verify payment signature
 *   GET  /api/payment/:orderId/status   [protected] → get payment status
 *   POST /api/payment/:orderId/refund   [admin]     → initiate refund
 *   POST /api/payment/webhook           [public]    → Razorpay webhook handler
 */

const paymentService = require('../services/paymentService');
const { HTTP } = require('../constants');

const handle = (fn) => async (req, res, next) => {
  try { await fn(req, res, next); } catch (err) { next(err); }
};

// POST /api/payment/:orderId/create
exports.createOrder = handle(async (req, res) => {
  const result = await paymentService.createRazorpayOrder(
    req.params.orderId,
    req.user._id
  );
  res.status(HTTP.CREATED).json({ success: true, data: result });
});

// POST /api/payment/verify
exports.verifyPayment = handle(async (req, res) => {
  const result = await paymentService.verifyAndConfirmPayment(req.body);
  res.status(HTTP.OK).json({ success: true, ...result });
});

// GET /api/payment/:orderId/status
exports.getPaymentStatus = handle(async (req, res) => {
  const result = await paymentService.getPaymentStatus(req.params.orderId);
  res.status(HTTP.OK).json({ success: true, data: result });
});

// POST /api/payment/:orderId/refund
exports.initiateRefund = handle(async (req, res) => {
  const amount = req.body.amount || undefined; // Optional partial refund
  const result = await paymentService.initiateRefund(req.params.orderId, amount);
  res.status(HTTP.OK).json({ success: true, ...result });
});

// POST /api/payment/webhook
// NOTE: This endpoint receives raw body (not JSON parsed) for signature verification
exports.handleWebhook = handle(async (req, res) => {
  const signature = req.headers['x-razorpay-signature'];
  const result = await paymentService.processWebhook(req.rawBody, signature);
  res.status(HTTP.OK).json({ success: true, ...result });
});