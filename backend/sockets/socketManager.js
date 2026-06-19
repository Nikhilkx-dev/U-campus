'use strict';

/**
 * sockets/socketManager.js — Socket.IO Server Manager
 *
 * Provides real-time order updates across all panels:
 *   - Admin receives all order events
 *   - Vendor receives events for their outlet
 *   - Student receives events for their own orders
 *
 * Events emitted:
 *   order:new           — new order placed
 *   order:updated       — order status/payment changed
 *   order:status-changed — specific status transition
 *   dashboard:refresh   — signal to refresh dashboard stats
 */

const { Server } = require('socket.io');
const jwt        = require('jsonwebtoken');
const User       = require('../models/User');
const logger     = require('../utils/logger');

let _io = null;

/**
 * Initialize Socket.IO on the given HTTP server.
 * @param {http.Server} httpServer
 * @returns {Server} the Socket.IO server instance
 */
const initSocket = (httpServer) => {
  _io = new Server(httpServer, {
    cors: {
      origin: [
        process.env.CLIENT_URL || 'http://localhost:3000',
        'http://localhost:3000',
        'http://localhost:3001',
        'http://localhost:5173',
      ],
      methods: ['GET', 'POST'],
      credentials: true,
    },
    pingTimeout:  60_000,
    pingInterval: 25_000,
  });

  // ── JWT Authentication Middleware ───────────────────────────────────────
  _io.use(async (socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        socket.handshake.headers?.authorization?.replace('Bearer ', '') ||
        null;

      if (!token) {
        return next(new Error('Authentication required'));
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id).select('name email role outletId outletName').lean();

      if (!user) {
        return next(new Error('User not found'));
      }

      // Attach user to socket for room joining
      socket.user = {
        _id:        user._id.toString(),
        name:       user.name,
        email:      user.email,
        role:       user.role,
        outletId:   user.outletId || null,
        outletName: user.outletName || null,
      };

      next();
    } catch (err) {
      logger.warn('[SOCKET] Auth failed:', err.message);
      next(new Error('Invalid or expired token'));
    }
  });

  // ── Connection Handler ─────────────────────────────────────────────────
  _io.on('connection', (socket) => {
    const { _id, role, outletId, name } = socket.user;

    logger.info(`[SOCKET] Connected: ${name} (${role}) — ${socket.id}`);

    // Join role-based rooms
    socket.join(`user:${_id}`);

    if (role === 'admin') {
      socket.join('admin');
      logger.info(`[SOCKET] ${name} joined room: admin`);
    }

    if (role === 'vendor' && outletId) {
      socket.join(`vendor:${outletId}`);
      logger.info(`[SOCKET] ${name} joined room: vendor:${outletId}`);
    }

    // Handle client disconnect
    socket.on('disconnect', (reason) => {
      logger.info(`[SOCKET] Disconnected: ${name} (${role}) — ${reason}`);
    });

    // Allow clients to join specific order rooms for live tracking
    socket.on('join:order', (orderId) => {
      socket.join(`order:${orderId}`);
    });

    socket.on('leave:order', (orderId) => {
      socket.leave(`order:${orderId}`);
    });
  });

  logger.info('[SOCKET] Socket.IO initialized successfully');
  return _io;
};

/**
 * Get the Socket.IO server instance.
 * @returns {Server|null}
 */
const getIO = () => _io;

// ── Event Emitters ─────────────────────────────────────────────────────────

/**
 * Emit when a new order is placed.
 * Notifies: admin room, relevant vendor rooms, user room.
 */
const emitNewOrder = (order) => {
  if (!_io) return;

  const payload = {
    _id:           order._id,
    orderId:       order.orderId,
    userId:        order.userId,
    userName:      order.userName,
    userEmail:     order.userEmail,
    totalAmount:   order.totalAmount,
    status:        order.status,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    outletOrders:  order.outletOrders,
    createdAt:     order.createdAt,
  };

  // Notify admin
  _io.to('admin').emit('order:new', payload);

  // Notify each vendor whose outlet is in this order
  if (order.outletOrders) {
    for (const oo of order.outletOrders) {
      _io.to(`vendor:${oo.outletId}`).emit('order:new', payload);
    }
  }

  // Notify the user who placed the order
  _io.to(`user:${order.userId}`).emit('order:new', payload);

  // Signal dashboard refresh
  _io.to('admin').emit('dashboard:refresh');

  logger.info(`[SOCKET] order:new emitted for ${order.orderId}`);
};

/**
 * Emit when an order is updated (status change, payment confirmed, etc.)
 */
const emitOrderUpdate = (order) => {
  if (!_io) return;

  const payload = {
    _id:           order._id,
    orderId:       order.orderId,
    userId:        order.userId,
    status:        order.status,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    outletOrders:  order.outletOrders,
    updatedAt:     order.updatedAt,
  };

  // Notify all relevant parties
  _io.to('admin').emit('order:updated', payload);
  _io.to(`user:${order.userId}`).emit('order:updated', payload);
  _io.to(`order:${order.orderId}`).emit('order:updated', payload);

  if (order.outletOrders) {
    for (const oo of order.outletOrders) {
      _io.to(`vendor:${oo.outletId}`).emit('order:updated', payload);
    }
  }

  // Signal dashboard refresh
  _io.to('admin').emit('dashboard:refresh');

  logger.info(`[SOCKET] order:updated emitted for ${order.orderId}`);
};

/**
 * Emit when a vendor confirms PAY_AT_COUNTER cash receipt.
 * Sends payment:received + revenue:updated + dashboard:refresh to admin.
 */
const emitCashReceived = (order) => {
  if (!_io) return;

  const payload = {
    _id:              order._id,
    orderId:          order.orderId,
    userId:           order.userId,
    userName:         order.userName,
    totalAmount:      order.totalAmount,
    paymentMethod:    order.paymentMethod,
    paymentStatus:    order.paymentStatus,   // 'PAID'
    cashReceivedAt:   order.cashReceivedAt,
    receivedByVendor: order.receivedByVendor,
    outletOrders:     order.outletOrders,
    updatedAt:        order.updatedAt,
  };

  // Notify admin — payment confirmed
  _io.to('admin').emit('payment:received', payload);
  _io.to('admin').emit('order:updated',    payload);
  _io.to('admin').emit('revenue:updated',  { amount: order.totalAmount, orderId: order.orderId });
  _io.to('admin').emit('dashboard:refresh');

  // Notify the student who placed the order
  _io.to(`user:${order.userId}`).emit('payment:received', payload);
  _io.to(`user:${order.userId}`).emit('order:updated',    payload);

  // Notify each vendor outlet room
  if (order.outletOrders) {
    for (const oo of order.outletOrders) {
      _io.to(`vendor:${oo.outletId}`).emit('payment:received', payload);
      _io.to(`vendor:${oo.outletId}`).emit('order:updated',    payload);
    }
  }

  logger.info(`[SOCKET] payment:received emitted for ${order.orderId} (₹${order.totalAmount})`);
};

module.exports = {
  initSocket,
  getIO,
  emitNewOrder,
  emitOrderUpdate,
  emitCashReceived,
};
