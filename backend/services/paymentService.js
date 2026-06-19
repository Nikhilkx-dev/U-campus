'use strict';

/**
 * services/paymentService.js — Razorpay Payment Gateway Integration (Test Mode)
 *
 * Provides:
 *   - createRazorpayOrder   → create a Razorpay order for a pending UCampus order
 *   - verifyAndConfirmPayment → verify HMAC signature and confirm payment
 *   - processWebhook        → handle Razorpay webhook events (payment.captured, refund.processed)
 *   - initiateRefund        → initiate a refund via Razorpay API
 *   - getPaymentStatus      → fetch payment details from Razorpay
 */

const Razorpay = require('razorpay');
const crypto   = require('crypto');
const Order    = require('../models/Order');
const AppError = require('../utils/AppError');
const logger   = require('../utils/logger');
const { HTTP, ERROR_CODES } = require('../constants');
const { emitOrderUpdate } = require('../sockets/socketManager');

// ── Razorpay instance (lazy singleton) ─────────────────────────────────────
let _rzp = null;
const getRazorpay = () => {
  if (_rzp) return _rzp;
  _rzp = new Razorpay({
    key_id:     process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET,
  });
  return _rzp;
};

// ── 1. Create Razorpay Order ───────────────────────────────────────────────
/**
 * Creates a Razorpay order linked to a UCampus order.
 * @param {string} ucampusOrderId — the MongoDB _id of the UCampus order
 * @param {string} userId — the authenticated user who owns the order
 * @returns {{ razorpayOrderId, amount, currency, keyId }}
 */
const createRazorpayOrder = async (ucampusOrderId, userId) => {
  const order = await Order.findById(ucampusOrderId);

  if (!order) {
    throw new AppError('Order not found.', HTTP.NOT_FOUND, ERROR_CODES.NOT_FOUND);
  }

  if (order.userId.toString() !== userId.toString()) {
    throw new AppError('You can only pay for your own orders.', HTTP.FORBIDDEN, ERROR_CODES.FORBIDDEN);
  }

  if (order.paymentStatus === 'SUCCESS') {
    throw new AppError('This order has already been paid.', HTTP.BAD_REQUEST, ERROR_CODES.VALIDATION_ERROR);
  }

  // Amount in paise (Razorpay expects smallest currency unit)
  const amountInPaise = Math.round(order.totalAmount * 100);

  try {
    const rzpOrder = await getRazorpay().orders.create({
      amount:   amountInPaise,
      currency: 'INR',
      receipt:  ucampusOrderId.toString(),
      notes: {
        ucampusOrderId: ucampusOrderId.toString(),
        userId:         userId.toString(),
      },
    });

    // Store Razorpay order ID on the UCampus order for reconciliation
    order.razorpayOrderId = rzpOrder.id;
    await order.save();

    logger.info(`[PAYMENT] Razorpay order created: ${rzpOrder.id} for UCampus order: ${ucampusOrderId}`);

    return {
      razorpayOrderId: rzpOrder.id,
      amount:          amountInPaise,
      currency:        'INR',
      keyId:           process.env.RAZORPAY_KEY_ID,
    };
  } catch (err) {
    const errorMessage = err.error?.description || err.message || JSON.stringify(err);
    logger.error(`[PAYMENT] Razorpay order creation failed: ${errorMessage}`);
    throw new AppError(
      `Failed to create payment order: ${errorMessage}`,
      HTTP.SERVER_ERROR,
      ERROR_CODES.INTERNAL_ERROR
    );
  }
};

// ── 2. Verify & Confirm Payment ────────────────────────────────────────────
/**
 * Verifies the Razorpay HMAC signature and marks the order as PAID.
 * Called after the frontend receives the Razorpay checkout callback.
 *
 * @param {{ razorpayOrderId, razorpayPaymentId, razorpaySignature, ucampusOrderId }}
 */
const verifyAndConfirmPayment = async ({
  razorpayOrderId,
  razorpayPaymentId,
  razorpaySignature,
  ucampusOrderId,
}) => {
  // 1. Verify HMAC signature
  const expectedSignature = crypto
    .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
    .update(`${razorpayOrderId}|${razorpayPaymentId}`)
    .digest('hex');

  if (expectedSignature !== razorpaySignature) {
    logger.securityAlert('Payment signature verification failed', {
      razorpayOrderId,
      razorpayPaymentId,
      ucampusOrderId,
    });
    throw new AppError(
      'Payment verification failed. Invalid signature.',
      HTTP.BAD_REQUEST,
      ERROR_CODES.VALIDATION_ERROR
    );
  }

  // 2. Update UCampus order
  const order = await Order.findById(ucampusOrderId);
  if (!order) {
    throw new AppError('Order not found.', HTTP.NOT_FOUND, ERROR_CODES.NOT_FOUND);
  }

  if (order.paymentStatus === 'SUCCESS') {
    logger.info(`[PAYMENT] Order ${ucampusOrderId} already marked PAID — idempotent skip`);
    return { message: 'Payment already confirmed.', order };
  }

  order.paymentStatus     = 'SUCCESS';
  order.razorpayPaymentId = razorpayPaymentId;
  order.razorpaySignature = razorpaySignature;
  order.status            = 'Preparing';
  order.paidAt            = new Date();
  await order.save();

  logger.info(`[PAYMENT] Payment confirmed for order ${ucampusOrderId} | Razorpay: ${razorpayPaymentId}`);

  try { emitOrderUpdate(order); } catch (e) { logger.warn('[SOCKET] emit failed:', e.message); }

  return { message: 'Payment verified and confirmed.', order };
};

// ── 3. Process Razorpay Webhook ────────────────────────────────────────────
/**
 * Handles incoming Razorpay webhook events.
 * Validates the webhook signature using RAZORPAY_WEBHOOK_SECRET.
 *
 * @param {Buffer|string} rawBody — raw request body (before JSON parsing)
 * @param {string} signature — X-Razorpay-Signature header
 */
const processWebhook = async (rawBody, signature) => {
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;

  if (!webhookSecret) {
    logger.warn('[PAYMENT] RAZORPAY_WEBHOOK_SECRET not set — webhook processing disabled');
    return { message: 'Webhook secret not configured.' };
  }

  // Verify webhook signature
  const expectedSignature = crypto
    .createHmac('sha256', webhookSecret)
    .update(rawBody)
    .digest('hex');

  if (expectedSignature !== signature) {
    logger.securityAlert('Webhook signature verification failed');
    throw new AppError(
      'Invalid webhook signature.',
      HTTP.BAD_REQUEST,
      ERROR_CODES.VALIDATION_ERROR
    );
  }

  const event = JSON.parse(rawBody);
  const eventType = event.event;

  logger.info(`[PAYMENT] Webhook received: ${eventType}`);

  switch (eventType) {
    case 'payment.captured': {
      const payment = event.payload.payment.entity;
      const ucampusOrderId = payment.notes?.ucampusOrderId;

      if (ucampusOrderId) {
        const order = await Order.findById(ucampusOrderId);
        if (order && order.paymentStatus !== 'SUCCESS') {
          order.paymentStatus     = 'SUCCESS';
          order.razorpayPaymentId = payment.id;
          order.status            = 'Preparing';
          order.paidAt            = new Date();
          await order.save();
          logger.info(`[PAYMENT] Webhook: Order ${ucampusOrderId} marked PAID`);
        }
      }
      break;
    }

    case 'payment.failed': {
      const payment = event.payload.payment.entity;
      const ucampusOrderId = payment.notes?.ucampusOrderId;

      if (ucampusOrderId) {
        const order = await Order.findById(ucampusOrderId);
        if (order && order.paymentStatus !== 'SUCCESS') {
          order.paymentStatus = 'FAILED';
          await order.save();
          logger.warn(`[PAYMENT] Webhook: Payment failed for order ${ucampusOrderId}`);
        }
      }
      break;
    }

    case 'refund.processed': {
      const refund = event.payload.refund.entity;
      const payment = event.payload.payment?.entity;
      const ucampusOrderId = payment?.notes?.ucampusOrderId || refund.notes?.ucampusOrderId;

      if (ucampusOrderId) {
        const order = await Order.findById(ucampusOrderId);
        if (order) {
          order.paymentStatus   = 'REFUNDED';
          order.refundId        = refund.id;
          order.refundedAt      = new Date();
          order.refundAmount    = refund.amount / 100; // Convert from paise
          await order.save();
          logger.info(`[PAYMENT] Webhook: Refund processed for order ${ucampusOrderId}`);
        }
      }
      break;
    }

    default:
      logger.info(`[PAYMENT] Webhook: Unhandled event type: ${eventType}`);
  }

  return { message: `Webhook processed: ${eventType}` };
};

// ── 4. Initiate Refund ─────────────────────────────────────────────────────
/**
 * Initiates a refund via Razorpay API for a paid order.
 *
 * @param {string} ucampusOrderId — the MongoDB _id of the order
 * @param {number} [amount] — optional partial refund amount in INR (full refund if omitted)
 */
const initiateRefund = async (ucampusOrderId, amount) => {
  const order = await Order.findById(ucampusOrderId);

  if (!order) {
    throw new AppError('Order not found.', HTTP.NOT_FOUND, ERROR_CODES.NOT_FOUND);
  }

  if (order.paymentStatus !== 'SUCCESS' && order.paymentStatus !== 'REFUND_PENDING') {
    throw new AppError(
      'Only paid orders can be refunded.',
      HTTP.BAD_REQUEST,
      ERROR_CODES.VALIDATION_ERROR
    );
  }

  if (!order.razorpayPaymentId) {
    throw new AppError(
      'No Razorpay payment ID found for this order. Cannot process refund.',
      HTTP.BAD_REQUEST,
      ERROR_CODES.VALIDATION_ERROR
    );
  }

  const refundAmount = amount
    ? Math.round(amount * 100)  // Convert to paise
    : Math.round(order.totalAmount * 100);

  try {
    const refund = await getRazorpay().payments.refund(order.razorpayPaymentId, {
      amount: refundAmount,
      notes: {
        ucampusOrderId: ucampusOrderId.toString(),
        reason: 'Refund initiated by admin',
      },
    });

    order.paymentStatus = 'REFUND_PENDING';
    order.refundId      = refund.id;
    await order.save();

    logger.info(`[PAYMENT] Refund initiated: ${refund.id} for order ${ucampusOrderId} | Amount: ₹${refundAmount / 100}`);

    return {
      message:  'Refund initiated successfully.',
      refundId: refund.id,
      amount:   refundAmount / 100,
      status:   refund.status,
    };
  } catch (err) {
    logger.error(`[PAYMENT] Refund initiation failed: ${err.message}`);
    throw new AppError(
      'Failed to initiate refund. Please try again.',
      HTTP.SERVER_ERROR,
      ERROR_CODES.INTERNAL_ERROR
    );
  }
};

// ── 5. Get Payment Status ──────────────────────────────────────────────────
/**
 * Fetches the current payment status from Razorpay for an order.
 *
 * @param {string} ucampusOrderId
 * @returns {{ paymentStatus, razorpayStatus, amount }}
 */
const getPaymentStatus = async (ucampusOrderId) => {
  const order = await Order.findById(ucampusOrderId);

  if (!order) {
    throw new AppError('Order not found.', HTTP.NOT_FOUND, ERROR_CODES.NOT_FOUND);
  }

  const result = {
    ucampusOrderId,
    paymentStatus: order.paymentStatus,
    totalAmount:   order.totalAmount,
  };

  // If we have a Razorpay payment ID, fetch live status
  if (order.razorpayPaymentId) {
    try {
      const payment = await getRazorpay().payments.fetch(order.razorpayPaymentId);
      result.razorpayStatus = payment.status;
      result.razorpayAmount = payment.amount / 100;
      result.method         = payment.method;
      result.capturedAt     = payment.captured ? new Date(payment.created_at * 1000) : null;
    } catch (err) {
      logger.warn(`[PAYMENT] Could not fetch Razorpay payment status: ${err.message}`);
      result.razorpayStatus = 'unknown';
    }
  }

  return result;
};

module.exports = {
  createRazorpayOrder,
  verifyAndConfirmPayment,
  processWebhook,
  initiateRefund,
  getPaymentStatus,
};