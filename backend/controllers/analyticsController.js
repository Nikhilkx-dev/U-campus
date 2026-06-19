'use strict';

/**
 * analyticsController.js — Phase 4
 *
 * Thin HTTP layer. All logic lives in analyticsService.js.
 *
 * Endpoints:
 *   GET /api/analytics/admin          [admin]
 *   GET /api/analytics/vendor/:outletId  [vendor | admin]
 */

const analyticsService = require('../services/analyticsService');
const AppError         = require('../utils/AppError');
const { HTTP, ERROR_CODES } = require('../constants');

const handle = (fn) => async (req, res, next) => {
  try { await fn(req, res, next); } catch (err) { next(err); }
};

// ── GET /api/analytics/admin ──────────────────────────────────────────────
/**
 * Admin analytics dashboard.
 *
 * Query params (all optional):
 *   from      — "YYYY-MM-DD"  start of date range (inclusive)
 *   to        — "YYYY-MM-DD"  end of date range   (inclusive)
 *   outletId  — filter everything to a single outlet
 *   topN      — how many top-selling items to return (default 5, max 20)
 *
 * Example:
 *   GET /api/analytics/admin?from=2025-01-01&to=2025-03-31&topN=10
 */
exports.getAdminAnalytics = handle(async (req, res) => {
  const { from, to, outletId } = req.query;
  const topN = Math.min(20, Math.max(1, parseInt(req.query.topN || '5', 10)));

  const stats = await analyticsService.getAdminStats({ from, to, outletId, topN });

  res.status(HTTP.OK).json({ success: true, data: stats });
});

// ── GET /api/analytics/vendor/:outletId ───────────────────────────────────
/**
 * Vendor dashboard analytics.
 *
 * Vendors may only query their own outletId.
 * Admins may query any outletId.
 *
 * Query params (all optional):
 *   from  — "YYYY-MM-DD"
 *   to    — "YYYY-MM-DD"
 *   topN  — default 5, max 20
 *
 * Example:
 *   GET /api/analytics/vendor/outlet_123?from=2025-04-01&to=2025-04-30
 */
exports.getVendorAnalytics = handle(async (req, res) => {
  const { outletId }          = req.params;
  const { from, to }          = req.query;
  const topN = Math.min(20, Math.max(1, parseInt(req.query.topN || '5', 10)));

  // Vendors are locked to their own outlet; admins can query any
  if (req.user.role === 'vendor' && req.user.outletId !== outletId) {
    throw new AppError('Access denied.', HTTP.FORBIDDEN, ERROR_CODES.FORBIDDEN);
  }

  const stats = await analyticsService.getVendorStats(outletId, { from, to, topN });

  res.status(HTTP.OK).json({ success: true, data: stats });
});
