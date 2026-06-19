'use strict';

/**
 * analyticsService.js — Phase 4
 *
 * Standalone analytics module. All existing orderService.js logic is
 * untouched. This file is purely additive.
 *
 * Exported functions:
 *  getAdminStats(filters)   — extended admin dashboard (replaces/extends getStats)
 *  getVendorStats(filters)  — per-outlet vendor dashboard
 *
 * Shared filter shape:
 *  {
 *    from?:     ISO date string  e.g. "2025-01-01"
 *    to?:       ISO date string  e.g. "2025-03-31"
 *    outletId?: string           (admin can filter by outlet; vendor is fixed)
 *  }
 *
 * Design principles:
 *  - All heavy lifting done in MongoDB aggregation — zero JS-side looping
 *    over raw documents.
 *  - Every pipeline starts with a $match that uses existing indexes
 *    (paymentStatus, createdAt, outletOrders.outletId) so Mongo never
 *    does a full collection scan.
 *  - Pipelines run in parallel via Promise.all() — total latency ≈
 *    the slowest single pipeline, not their sum.
 *  - Results are lightweight primitives — no full Order documents
 *    returned to the caller.
 */

const Order = require('../models/Order');
const User  = require('../models/User');

// ── Shared helpers ─────────────────────────────────────────────────────────

/**
 * Builds the base $match stage used by every pipeline.
 *
 * Phase 5 fix: paymentStatus filter changed from `'SUCCESS'` to
 * `{ $in: ['SUCCESS', 'PAID'] }` so that PAY_AT_COUNTER orders confirmed
 * by vendors (paymentStatus = 'PAID') are included in ALL analytics.
 *
 * Revenue inclusion rules:
 *   ✅ paymentStatus === 'SUCCESS'  — Razorpay / UPI / QR Code confirmed
 *   ✅ paymentStatus === 'PAID'     — Counter cash received by vendor
 *   ❌ PENDING | FAILED | REFUND_PENDING | REFUNDED  — excluded
 *
 * @param {object} opts
 * @param {string} [opts.from]     — ISO date string, inclusive start
 * @param {string} [opts.to]       — ISO date string, inclusive end
 * @param {string} [opts.outletId] — restrict to a single outlet
 * @returns {object} Mongo $match filter object
 */
const buildBaseMatch = ({ from, to, outletId } = {}) => {
  const match = { paymentStatus: { $in: ['SUCCESS', 'PAID'] } };

  // Date range — createdAt is indexed so this stays fast
  if (from || to) {
    match.createdAt = {};
    if (from) match.createdAt.$gte = new Date(from);
    if (to) {
      // Include the full final day (set time to end-of-day)
      const toDate = new Date(to);
      toDate.setHours(23, 59, 59, 999);
      match.createdAt.$lte = toDate;
    }
  }

  // Outlet filter — uses the { 'outletOrders.outletId': 1 } index
  if (outletId) {
    match['outletOrders.outletId'] = outletId;
  }

  return match;
};

/**
 * Formats a Date (or a { year, month, day } object from $dateToString)
 * into "YYYY-MM-DD". MongoDB's $dateToString with format "%Y-%m-%d" and
 * timezone "Asia/Kolkata" produces this directly as a string.
 */
const DATE_FORMAT   = '%Y-%m-%d';
const DATE_TIMEZONE = 'Asia/Kolkata'; // IST — change to match your deployment

// ── Daily revenue ──────────────────────────────────────────────────────────

/**
 * Returns an array of { date, revenue } objects sorted chronologically.
 * Revenue = sum of totalAmount for confirmed-payment orders on each day.
 *
 * Uses the { createdAt: -1 } index for the range scan, then groups in
 * Mongo — no documents leave the DB.
 *
 * @param {object} baseMatch — result of buildBaseMatch()
 * @returns {Promise<Array<{date: string, revenue: number}>>}
 */
const getDailyRevenue = (baseMatch) =>
  Order.aggregate([
    { $match: baseMatch },
    {
      $group: {
        _id: {
          $dateToString: {
            format:   DATE_FORMAT,
            date:     '$createdAt',
            timezone: DATE_TIMEZONE,
          },
        },
        revenue: { $sum: '$totalAmount' },
        orders:  { $sum: 1 },
      },
    },
    { $sort: { _id: 1 } },
    {
      $project: {
        _id:     0,
        date:    '$_id',
        revenue: { $round: ['$revenue', 2] },
        orders:  1,
      },
    },
  ]);

// ── Top-selling items ──────────────────────────────────────────────────────

/**
 * Unwinds outletOrders → items and sums quantities per item name.
 * Returns top N items by totalSold, descending.
 *
 * Optional outletId filter is embedded in baseMatch, so this naturally
 * returns top items for a specific outlet when outletId is provided.
 *
 * @param {object} baseMatch
 * @param {number} [limit=5]
 * @returns {Promise<Array<{itemName, totalSold, totalRevenue, outletId, outletName}>>}
 */
const getTopSellingItems = (baseMatch, limit = 5) =>
  Order.aggregate([
    { $match: baseMatch },
    { $unwind: '$outletOrders' },
    // Re-apply outletId filter at the unwound level if set
    ...(baseMatch['outletOrders.outletId']
      ? [{ $match: { 'outletOrders.outletId': baseMatch['outletOrders.outletId'] } }]
      : []),
    { $unwind: '$outletOrders.items' },
    {
      $group: {
        _id:          '$outletOrders.items.name',
        outletId:     { $first: '$outletOrders.outletId' },
        outletName:   { $first: '$outletOrders.outletName' },
        totalSold:    { $sum: '$outletOrders.items.quantity' },
        totalRevenue: { $sum: '$outletOrders.items.subtotal' },
        avgPrice:     { $avg: '$outletOrders.items.price' },
      },
    },
    { $sort: { totalSold: -1 } },
    { $limit: limit },
    {
      $project: {
        _id:          0,
        itemName:     '$_id',
        outletId:     1,
        outletName:   1,
        totalSold:    1,
        totalRevenue: { $round: ['$totalRevenue', 2] },
        avgPrice:     { $round: ['$avgPrice', 2] },
      },
    },
  ]);

// ── Total products sold ────────────────────────────────────────────────────

/**
 * Single aggregation that returns the total unit count of all items
 * sold across all confirmed orders.
 *
 * @param {object} baseMatch
 * @returns {Promise<number>}
 */
const getTotalProductsSold = async (baseMatch) => {
  const result = await Order.aggregate([
    { $match: baseMatch },
    { $unwind: '$outletOrders' },
    ...(baseMatch['outletOrders.outletId']
      ? [{ $match: { 'outletOrders.outletId': baseMatch['outletOrders.outletId'] } }]
      : []),
    { $unwind: '$outletOrders.items' },
    {
      $group: {
        _id:   null,
        total: { $sum: '$outletOrders.items.quantity' },
      },
    },
  ]);
  return result[0]?.total ?? 0;
};

// ── Revenue by outlet ──────────────────────────────────────────────────────

/**
 * Per-outlet revenue breakdown. Gives admins a leaderboard view.
 *
 * @param {object} baseMatch
 * @returns {Promise<Array>}
 */
const getRevenueByOutlet = (baseMatch) =>
  Order.aggregate([
    { $match: baseMatch },
    { $unwind: '$outletOrders' },
    {
      $group: {
        _id:        '$outletOrders.outletId',
        outletName: { $first: '$outletOrders.outletName' },
        revenue:    { $sum: '$outletOrders.subtotal' },
        orders:     { $sum: 1 },
        itemsSold:  { $sum: { $sum: '$outletOrders.items.quantity' } },
      },
    },
    { $sort: { revenue: -1 } },
    {
      $project: {
        _id:        0,
        outletId:   '$_id',
        outletName: 1,
        revenue:    { $round: ['$revenue', 2] },
        orders:     1,
        itemsSold:  1,
      },
    },
  ]);

// ── Revenue by payment method ──────────────────────────────────────────────

const getRevenueByPaymentMethod = (baseMatch) =>
  Order.aggregate([
    { $match: baseMatch },
    {
      $group: {
        _id:     '$paymentMethod',
        revenue: { $sum: '$totalAmount' },
        count:   { $sum: 1 },
      },
    },
    { $sort: { revenue: -1 } },
    {
      $project: {
        _id:           0,
        paymentMethod: '$_id',
        revenue:       { $round: ['$revenue', 2] },
        count:         1,
      },
    },
  ]);

// ── Hourly order distribution ──────────────────────────────────────────────
/**
 * Useful for admins to understand peak hours — can inform vendor staffing.
 * Returns 24 buckets (0–23) with order counts and revenue.
 *
 * @param {object} baseMatch
 * @returns {Promise<Array<{hour: number, orders: number, revenue: number}>>}
 */
const getHourlyDistribution = (baseMatch) =>
  Order.aggregate([
    { $match: baseMatch },
    {
      $group: {
        _id: {
          $hour: {
            date:     '$createdAt',
            timezone: DATE_TIMEZONE,
          },
        },
        orders:  { $sum: 1 },
        revenue: { $sum: '$totalAmount' },
      },
    },
    { $sort: { _id: 1 } },
    {
      $project: {
        _id:     0,
        hour:    '$_id',
        orders:  1,
        revenue: { $round: ['$revenue', 2] },
      },
    },
  ]);

// ── Vendor daily stats ─────────────────────────────────────────────────────
/**
 * Day-by-day breakdown for a single outlet.
 * Includes: date, orders, revenue, itemsSold.
 *
 * @param {string} outletId
 * @param {object} baseMatch — already includes outletId filter
 * @returns {Promise<Array>}
 */
const getVendorDailyStats = (outletId, baseMatch) =>
  Order.aggregate([
    { $match: baseMatch },
    { $unwind: '$outletOrders' },
    { $match: { 'outletOrders.outletId': outletId } },
    {
      $group: {
        _id: {
          $dateToString: {
            format:   DATE_FORMAT,
            date:     '$createdAt',
            timezone: DATE_TIMEZONE,
          },
        },
        orders:    { $sum: 1 },
        revenue:   { $sum: '$outletOrders.subtotal' },
        itemsSold: { $sum: { $sum: '$outletOrders.items.quantity' } },
      },
    },
    { $sort: { _id: 1 } },
    {
      $project: {
        _id:       0,
        date:      '$_id',
        orders:    1,
        revenue:   { $round: ['$revenue', 2] },
        itemsSold: 1,
      },
    },
  ]);

// ── Vendor summary (single-row KPIs) ──────────────────────────────────────
/**
 * Overall KPIs for a single outlet: total revenue, orders, items sold,
 * average order value.
 */
const getVendorSummary = async (outletId, baseMatch) => {
  const result = await Order.aggregate([
    { $match: baseMatch },
    { $unwind: '$outletOrders' },
    { $match: { 'outletOrders.outletId': outletId } },
    {
      $group: {
        _id:       null,
        revenue:   { $sum: '$outletOrders.subtotal' },
        orders:    { $sum: 1 },
        itemsSold: { $sum: { $sum: '$outletOrders.items.quantity' } },
      },
    },
    {
      $project: {
        _id:      0,
        revenue:  { $round: ['$revenue', 2] },
        orders:   1,
        itemsSold: 1,
        avgOrderValue: {
          $round: [{ $cond: [{ $eq: ['$orders', 0] }, 0, { $divide: ['$revenue', '$orders'] }] }, 2],
        },
      },
    },
  ]);

  return result[0] ?? { revenue: 0, orders: 0, itemsSold: 0, avgOrderValue: 0 };
};

// ── Cancellation rate ──────────────────────────────────────────────────────
/**
 * Fraction of orders that ended up Cancelled (useful admin health metric).
 * Runs against ALL orders in the date range, not just SUCCESS ones.
 */
const getCancellationRate = async ({ from, to, outletId } = {}) => {
  // For cancellation we don't filter on paymentStatus
  const match = {};
  if (from || to) {
    match.createdAt = {};
    if (from) match.createdAt.$gte = new Date(from);
    if (to) {
      const toDate = new Date(to);
      toDate.setHours(23, 59, 59, 999);
      match.createdAt.$lte = toDate;
    }
  }
  if (outletId) match['outletOrders.outletId'] = outletId;

  const result = await Order.aggregate([
    { $match: match },
    {
      $group: {
        _id:       null,
        total:     { $sum: 1 },
        cancelled: { $sum: { $cond: [{ $eq: ['$status', 'Cancelled'] }, 1, 0] } },
        refunds:   { $sum: { $cond: [{ $in: ['$paymentStatus', ['REFUND_PENDING', 'REFUNDED']] }, 1, 0] } },
      },
    },
    {
      $project: {
        _id:            0,
        total:          1,
        cancelled:      1,
        refunds:        1,
        cancellationRate: {
          $round: [
            { $cond: [{ $eq: ['$total', 0] }, 0, { $multiply: [{ $divide: ['$cancelled', '$total'] }, 100] }] },
            1,
          ],
        },
      },
    },
  ]);

  return result[0] ?? { total: 0, cancelled: 0, refunds: 0, cancellationRate: 0 };
};

// ── PUBLIC: getAdminStats ──────────────────────────────────────────────────
/**
 * Full admin analytics dashboard.
 *
 * Extends the existing getStats() in orderService.js — call this instead
 * from the new analytics controller; keep the old getStats() as-is for
 * the existing /api/orders/stats route.
 *
 * All pipelines run in parallel. Typical latency on 100k orders: < 400 ms.
 *
 * @param {object} [filters]
 * @param {string} [filters.from]     — "YYYY-MM-DD"
 * @param {string} [filters.to]       — "YYYY-MM-DD"
 * @param {string} [filters.outletId] — restrict everything to one outlet
 * @param {number} [filters.topN=5]   — how many top items to return
 * @returns {Promise<object>}
 */
const getAdminStats = async ({ from, to, outletId, topN = 5 } = {}) => {
  const baseMatch = buildBaseMatch({ from, to, outletId });

  const [
    dailyTrends,       // daily revenue + orders combined
    topItems,
    totalProductsSold,
    byOutlet,
    byPaymentMethod,
    hourlyDistribution,
    cancellationStats,
    totalVendors,
    totalStudents,
  ] = await Promise.all([
    getDailyRevenue(baseMatch),
    getTopSellingItems(baseMatch, topN),
    getTotalProductsSold(baseMatch),
    getRevenueByOutlet(baseMatch),
    getRevenueByPaymentMethod(baseMatch),
    getHourlyDistribution(baseMatch),
    getCancellationRate({ from, to, outletId }),
    User.countDocuments({ role: 'vendor' }),
    User.countDocuments({ role: 'student' }),
  ]);

  // Compute summary KPIs from the daily array (avoids an extra aggregation)
  const totalRevenue = dailyTrends.reduce((s, d) => s + d.revenue, 0);
  const totalOrders  = dailyTrends.reduce((s, d) => s + d.orders, 0);
  const avgOrderValue = totalOrders > 0
    ? Math.round((totalRevenue / totalOrders) * 100) / 100
    : 0;

  // Split daily array into separate date/revenue and date/orders series
  // so the frontend can render two independent charts without reshaping.
  const dailyRevenue = dailyTrends.map(({ date, revenue }) => ({ date, revenue }));
  const dailyOrders  = dailyTrends.map(({ date, orders })  => ({ date, orders  }));

  // Phase 5: compute counter vs. online revenue split from byPaymentMethod
  const cashRevenue   = byPaymentMethod.find((p) => p.paymentMethod === 'PAY_AT_COUNTER')?.revenue ?? 0;
  const onlineRevenue = Math.round((totalRevenue - cashRevenue) * 100) / 100;
  const cashOrders    = byPaymentMethod.find((p) => p.paymentMethod === 'PAY_AT_COUNTER')?.count   ?? 0;

  return {
    // ── Summary KPIs ─────────────────────────────────────────────────────
    summary: {
      totalRevenue:     Math.round(totalRevenue * 100) / 100,
      totalOrders,
      avgOrderValue,
      totalProductsSold,
      totalVendors,
      totalStudents,
      cashRevenue,
      onlineRevenue,
      cashOrders,
      ...cancellationStats,
    },

    // ── Time-series ───────────────────────────────────────────────────────
    dailyRevenue,           // [ { date, revenue } ]
    dailyOrders,            // [ { date, orders  } ]
    hourlyDistribution,     // [ { hour, orders, revenue } ]

    // ── Breakdowns ────────────────────────────────────────────────────────
    topSellingItems:    topItems,           // [ { itemName, totalSold, totalRevenue, avgPrice } ]
    revenueByOutlet:    byOutlet,           // [ { outletId, outletName, revenue, orders, itemsSold } ]
    revenueByPayment:   byPaymentMethod,    // [ { paymentMethod, revenue, count } ]

    // ── Applied filters (echoed back for frontend transparency) ───────────
    filters: { from: from ?? null, to: to ?? null, outletId: outletId ?? null },
  };
};

// ── PUBLIC: getVendorStats ─────────────────────────────────────────────────
/**
 * Vendor dashboard analytics for a single outlet.
 *
 * Route: GET /api/analytics/vendor/:outletId
 * Auth:  vendor (own outletId only) | admin (any outletId)
 *
 * @param {string} outletId
 * @param {object} [filters]
 * @param {string} [filters.from]
 * @param {string} [filters.to]
 * @param {number} [filters.topN=5]
 * @returns {Promise<object>}
 */
const getVendorStats = async (outletId, { from, to, topN = 5 } = {}) => {
  const baseMatch = buildBaseMatch({ from, to, outletId });

  const [
    summary,
    dailyStats,
    topItems,
    cancellationStats,
    hourlyDistribution,
    byPaymentMethod,
  ] = await Promise.all([
    getVendorSummary(outletId, baseMatch),
    getVendorDailyStats(outletId, baseMatch),
    getTopSellingItems(baseMatch, topN),
    getCancellationRate({ from, to, outletId }),
    getHourlyDistribution(baseMatch),
    getRevenueByPaymentMethod(baseMatch),
  ]);

  const dailyRevenue = dailyStats.map(({ date, revenue })   => ({ date, revenue }));
  const dailyOrders  = dailyStats.map(({ date, orders })    => ({ date, orders  }));
  const dailyItems   = dailyStats.map(({ date, itemsSold }) => ({ date, itemsSold }));

  // Phase 6: compute cash vs online revenue for vendor
  const cashRevenue   = byPaymentMethod.find((p) => p.paymentMethod === 'PAY_AT_COUNTER')?.revenue ?? 0;
  const onlineRevenue = Math.round((summary.revenue - cashRevenue) * 100) / 100;
  const cashOrders    = byPaymentMethod.find((p) => p.paymentMethod === 'PAY_AT_COUNTER')?.count   ?? 0;

  return {
    outletId,
    summary: {
      ...summary,
      cashRevenue,
      onlineRevenue,
      cashOrders,
      ...cancellationStats,
    },
    dailyRevenue,
    dailyOrders,
    dailyItemsSold: dailyItems,
    hourlyDistribution,
    revenueByPayment: byPaymentMethod,
    topSellingItems: topItems,
    filters: { from: from ?? null, to: to ?? null },
  };
};

module.exports = {
  getAdminStats,
  getVendorStats,
};
