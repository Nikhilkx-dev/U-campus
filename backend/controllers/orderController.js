'use strict';

/**
 * orderController.js — Phase 3 (Enterprise-ready)
 *
 * New endpoints over Phase 2:
 *  • cancelOrder          PATCH /api/orders/:orderId/cancel          [student]
 *  • triggerPayment       POST  /api/orders/:orderId/trigger-payment  [student]
 *  • streamOrderStatus    GET   /api/orders/:orderId/stream           [student|vendor|admin]
 *  • getOrderReceipt      GET   /api/orders/:orderId/receipt          [student|vendor|admin]
 *  • getMyOrders          GET   /api/orders/my (enhanced with filters)[student]
 *  • refundOrder          PATCH /api/admin/orders/:orderId/refund     [admin]
 *  • flagOrder            PATCH /api/admin/orders/:orderId/flag       [admin]
 *
 * NO business logic lives here — all logic stays in orderService.js.
 */

const orderService = require('../services/orderService');
const Order        = require('../models/Order');
const AppError     = require('../utils/AppError');
const { HTTP, ERROR_CODES } = require('../constants');

/** Async wrapper — removes try/catch boilerplate. */
const handle = (fn) => async (req, res, next) => {
  try {
    await fn(req, res, next);
  } catch (err) {
    next(err);
  }
};

// ── POST /api/orders  [student] ────────────────────────────────────────────
exports.placeOrder = handle(async (req, res) => {
  const order = await orderService.placeOrder(req.user, req.body);
  res.status(HTTP.CREATED).json({ success: true, data: { order } });
});

// ── PATCH /api/orders/:orderId/confirm-payment  [admin | webhook] ──────────
exports.confirmPayment = handle(async (req, res) => {
  const { orderId }      = req.params;
  const { transactionId } = req.body;
  const order = await orderService.confirmPayment(orderId, { transactionId });
  res.status(HTTP.OK).json({ success: true, data: { order } });
});

// ── PATCH /api/orders/:orderId/cancel  [student] ──────────────────────────
exports.cancelOrder = handle(async (req, res) => {
  const { orderId }  = req.params;
  const { reason }   = req.body;
  const order = await orderService.cancelOrder(orderId, req.user._id, { reason });
  res.status(HTTP.OK).json({ success: true, data: { order } });
});

// ── POST /api/orders/:orderId/trigger-payment  [student] ──────────────────
/**
 * Kicks off the simulated UPI/QR payment webhook flow.
 * Returns immediately with { queued: true }; the webhook fires async.
 * Students poll GET /api/orders/:orderId/stream or the receipt endpoint
 * to see when paymentStatus flips to SUCCESS or FAILED.
 */
exports.triggerPaymentWebhook = handle(async (req, res) => {
  const { orderId } = req.params;

  // Verify order belongs to this student and is awaiting payment
  const order = await Order
    .findOne({ orderId, userId: req.user._id })
    .select('orderId paymentMethod paymentStatus')
    .lean();

  if (!order) {
    throw new AppError('Order not found.', HTTP.NOT_FOUND, ERROR_CODES.NOT_FOUND);
  }
  if (order.paymentStatus !== 'PENDING') {
    throw new AppError(
      `Payment is already '${order.paymentStatus}'.`,
      HTTP.BAD_REQUEST,
      ERROR_CODES.VALIDATION_ERROR
    );
  }
  if (order.paymentMethod === 'Cash on Delivery' || order.paymentMethod === 'PAY_AT_COUNTER') {
    throw new AppError(
      'Counter/COD orders do not require a payment webhook.',
      HTTP.BAD_REQUEST,
      ERROR_CODES.VALIDATION_ERROR
    );
  }

  const result = orderService.simulatePaymentWebhook(orderId);

  res.status(HTTP.OK).json({
    success: true,
    message: 'Payment processing initiated. Poll /stream or /receipt to check status.',
    data:    result,
  });
});

// ── GET /api/orders/:orderId/stream  [student|vendor|admin] ───────────────
/**
 * Server-Sent Events endpoint for real-time order status updates.
 *
 * Sends the current state immediately, then polls the DB every 3 seconds
 * and pushes an update whenever status or paymentStatus changes.
 * Automatically closes the stream once the order reaches a terminal state
 * (Picked Up, Cancelled) or after 10 minutes to prevent connection leaks.
 */
exports.streamOrderStatus = handle(async (req, res) => {
  const { orderId } = req.params;
  const user        = req.user;

  // Verify access
  const order = await Order
    .findOne({ orderId })
    .select('orderId status paymentStatus userId outletOrders isFlagged')
    .lean();

  if (!order) throw new AppError('Order not found.', HTTP.NOT_FOUND, ERROR_CODES.NOT_FOUND);

  if (user.role === 'student' && order.userId.toString() !== user._id.toString()) {
    throw new AppError('Access denied.', HTTP.FORBIDDEN, ERROR_CODES.FORBIDDEN);
  }
  if (user.role === 'vendor') {
    const hasOutlet = order.outletOrders.some((oo) => oo.outletId === user.outletId);
    if (!hasOutlet) throw new AppError('Access denied.', HTTP.FORBIDDEN, ERROR_CODES.FORBIDDEN);
  }

  // ── SSE setup ─────────────────────────────────────────────────────────
  res.setHeader('Content-Type',  'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection',    'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no'); // disable Nginx buffering if used
  res.flushHeaders();

  const TERMINAL_STATUSES = ['Picked Up', 'Cancelled'];
  const MAX_STREAM_MS     = 10 * 60 * 1000; // 10 minutes
  const POLL_INTERVAL_MS  = 3_000;

  let lastStatus        = null;
  let lastPaymentStatus = null;

  const sendEvent = (eventName, data) => {
    res.write(`event: ${eventName}\n`);
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  };

  const poll = async () => {
    try {
      const fresh = await Order
        .findOne({ orderId })
        .select('orderId status paymentStatus outletOrders updatedAt')
        .lean();

      if (!fresh) {
        sendEvent('error', { message: 'Order not found.' });
        cleanup();
        return;
      }

      const changed =
        fresh.status        !== lastStatus ||
        fresh.paymentStatus !== lastPaymentStatus;

      if (changed || lastStatus === null) {
        lastStatus        = fresh.status;
        lastPaymentStatus = fresh.paymentStatus;

        sendEvent('status', {
          orderId:       fresh.orderId,
          status:        fresh.status,
          paymentStatus: fresh.paymentStatus,
          outletStatuses: fresh.outletOrders.map((oo) => ({
            outletId:   oo.outletId,
            outletName: oo.outletName,
            status:     oo.status,
          })),
          updatedAt: fresh.updatedAt,
        });
      }

      if (TERMINAL_STATUSES.includes(fresh.status)) {
        sendEvent('done', { message: `Order reached terminal state: ${fresh.status}` });
        cleanup();
      }
    } catch (err) {
      sendEvent('error', { message: 'Stream error. Please refresh.' });
      cleanup();
    }
  };

  const intervalId = setInterval(poll, POLL_INTERVAL_MS);
  const timeoutId  = setTimeout(() => {
    sendEvent('timeout', { message: 'Stream closed after maximum duration.' });
    cleanup();
  }, MAX_STREAM_MS);

  const cleanup = () => {
    clearInterval(intervalId);
    clearTimeout(timeoutId);
    res.end();
  };

  // Client disconnected early (browser tab closed, etc.)
  req.on('close', cleanup);

  // Fire first event immediately without waiting for the first interval
  await poll();
});

// ── GET /api/orders/:orderId/receipt  [student|vendor|admin] ─────────────
exports.getOrderReceipt = handle(async (req, res) => {
  const { orderId } = req.params;
  const receipt = await orderService.getOrderReceipt(orderId, req.user);
  res.status(HTTP.OK).json({ success: true, data: { receipt } });
});

// ── GET /api/orders/my  [student] — enhanced with filters ─────────────────
exports.getMyOrders = handle(async (req, res) => {
  const page     = Math.max(1, parseInt(req.query.page  || '1',  10));
  const limit    = Math.min(50, Math.max(1, parseInt(req.query.limit || '20', 10)));
  const status   = req.query.status   || undefined;
  const from     = req.query.from     || undefined;
  const to       = req.query.to       || undefined;
  const outletId = req.query.outletId || undefined;

  const result = await orderService.getMyOrders(req.user._id, { page, limit, status, from, to, outletId });

  res.status(HTTP.OK).json({ success: true, data: result });
});

// ── GET /api/orders/vendor/:outletId  [vendor|admin] ─────────────────────
exports.getVendorOrders = handle(async (req, res) => {
  const { outletId } = req.params;

  if (req.user.role === 'vendor' && req.user.outletId !== outletId) {
    throw new AppError('Access denied.', HTTP.FORBIDDEN, ERROR_CODES.FORBIDDEN);
  }

  const page  = Math.max(1,   parseInt(req.query.page  || '1',  10));
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit || '50', 10)));
  const { status, paymentStatus, paymentMethod, from, to, search } = req.query;

  const result = await orderService.getVendorOrders(outletId, {
    page, limit, status, paymentStatus, paymentMethod, from, to, search,
  });
  res.status(HTTP.OK).json({ success: true, data: result });
});

// ── GET /api/orders  [admin] ──────────────────────────────────────────────
exports.getAllOrders = handle(async (req, res) => {
  const page   = Math.max(1,   parseInt(req.query.page  || '1',  10));
  const limit  = Math.min(100, Math.max(1, parseInt(req.query.limit || '50', 10)));
  const status = req.query.status || null;

  const result = await orderService.getAllOrders({ page, limit, status });
  res.status(HTTP.OK).json({ success: true, data: result });
});

// ── PATCH /api/orders/:orderId/status  [vendor|admin] ────────────────────
exports.updateOrderStatus = handle(async (req, res) => {
  const { orderId }          = req.params;
  const { status, outletId } = req.body;

  if (req.user.role === 'vendor' && outletId && req.user.outletId !== outletId) {
    throw new AppError('Access denied.', HTTP.FORBIDDEN, ERROR_CODES.FORBIDDEN);
  }

  const order = await orderService.updateOrderStatus(orderId, { status, outletId });
  res.status(HTTP.OK).json({ success: true, data: { order } });
});

// ── GET /api/orders/stats  [admin] ───────────────────────────────────────
exports.getStats = handle(async (req, res) => {
  const stats = await orderService.getStats();
  res.status(HTTP.OK).json({ success: true, data: { stats } });
});

// ── PATCH /api/admin/orders/:orderId/refund  [admin] ─────────────────────
exports.refundOrder = handle(async (req, res) => {
  const { orderId } = req.params;
  const order = await orderService.refundOrder(orderId);
  res.status(HTTP.OK).json({ success: true, data: { order } });
});

// ── PATCH /api/admin/orders/:orderId/flag  [admin] ────────────────────────
exports.flagOrder = handle(async (req, res) => {
  const { orderId }           = req.params;
  const { flag = true, reason } = req.body;
  const order = await orderService.flagOrder(orderId, { flag, reason });
  res.status(HTTP.OK).json({ success: true, data: { order } });
});

// ── PATCH /api/orders/:orderId/cash-received  [vendor] ────────────────────
/**
 * Vendor confirms that cash has been physically received for a PAY_AT_COUNTER order.
 *
 * Validations:
 *  - Order must exist
 *  - Order must belong to the vendor's outlet
 *  - paymentMethod must be PAY_AT_COUNTER
 *  - paymentStatus must be PENDING (not already collected)
 *
 * On success:
 *  - paymentStatus → 'PAID'
 *  - cashReceivedAt → now
 *  - receivedByVendor → vendor name
 *  - Emits payment:received + dashboard:refresh via Socket.IO
 */
exports.markCashReceived = handle(async (req, res) => {
  const { orderId } = req.params;
  const vendor      = req.user;

  // 1. Find order
  const order = await Order.findOne({ orderId });
  if (!order) {
    throw new AppError('Order not found.', HTTP.NOT_FOUND, ERROR_CODES.NOT_FOUND);
  }

  // 2. Verify vendor owns at least one outlet in this order
  const hasOutlet = order.outletOrders.some((oo) => oo.outletId === vendor.outletId);
  if (vendor.role === 'vendor' && !hasOutlet) {
    throw new AppError('Access denied — this order does not belong to your outlet.', HTTP.FORBIDDEN, ERROR_CODES.FORBIDDEN);
  }

  // 3. Must be a counter payment
  if (order.paymentMethod !== 'PAY_AT_COUNTER') {
    throw new AppError(
      'Cash-received confirmation is only for PAY_AT_COUNTER orders.',
      HTTP.BAD_REQUEST,
      ERROR_CODES.VALIDATION_ERROR
    );
  }

  // 4. Must not already be collected
  if (order.paymentStatus === 'PAID') {
    throw new AppError('Cash has already been marked as received for this order.', HTTP.CONFLICT, ERROR_CODES.VALIDATION_ERROR);
  }

  // 5. Update payment fields
  order.paymentStatus    = 'PAID';
  order.cashReceivedAt   = new Date();
  order.receivedByVendor = vendor.name || vendor.email || 'Vendor';
  await order.save();

  // 6. Emit real-time events
  const { emitCashReceived } = require('../sockets/socketManager');
  emitCashReceived(order);

  res.status(HTTP.OK).json({
    success: true,
    message: 'Cash payment confirmed. Revenue analytics updated.',
    data: { order },
  });
});

